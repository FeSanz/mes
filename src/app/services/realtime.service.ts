import { DestroyRef, Injectable, inject } from '@angular/core';
import { WIDGET_LIVE, WidgetLive } from '../widgets/widget-live';
import { WebSocketService } from './web-socket.service';
import { DashboardDataService } from './dashboard-data.service';

export type SensorMessageHandler = (msg: any) => void;

const HOLD_MAX = 120;        // mensajes guardados con la pestaña oculta (más que eso: se recarga)
const HOLD_MS = 20000;       // ausencia a partir de la cual mejor se recargan los datos

/**
 * Tiempo real de sensores con UN solo WebSocket compartido (multiplexado) para toda la app.
 *
 * - Usa el protocolo aditivo del backend: `{ typews: 'sensor-subscribe' | 'sensor-unsubscribe', sensors: [...] }`.
 * - Los mensajes llegan con la misma forma de siempre (`{ data: { sensorId, sensor_var, value, time } }`)
 *   y se reparten por `data.sensorId`, así que los callbacks de los widgets no cambian.
 * - Reconexión automática con backoff y re-suscripción de todos los sensores activos.
 * - Conteo de referencias: varios widgets con el mismo sensor comparten la suscripción.
 * - Reposición (2026-12-05): al reconectar, al volver a la pestaña y cada 3 min se pide el último valor de los
 *   sensores activos y se entrega lo que no llegó por el socket, para que ningún widget se quede viejo.
 *
 * - Pestaña oculta (2026-12-08): los datos NO se entregan a los widgets (cada uno redibujaba gráficas animadas que el
 *   navegador acumula en segundo plano y al volver se trababa). Se guardan hasta HOLD_MAX mensajes y al volver se
 *   entregan de una vez; si fue más de HOLD_MS, se llenó, o la conexión estuvo caída más de HOLD_MS (pestaña
 *   congelada), se avisa `realtime:stale` y el tablero recarga sus datos una sola vez.
 *
 * Interruptor de emergencia: `localStorage.realtimeMode = 'legacy'` vuelve al esquema anterior
 * (un WebSocket por sensor vía WebSocketService.SuscribeById), p.ej. si el backend aún no tiene
 * 'sensor-subscribe'.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private socket: WebSocket | null = null;
  private listeners = new Map<string, Set<SensorMessageHandler>>();
  private pendingSubscribe = new Set<string>();
  private pendingUnsubscribe = new Set<string>();
  private flushTimer: any = null;
  private reconnectTimer: any = null;
  private idleCloseTimer: any = null;
  private pingTimer: any = null;
  private reconnectAttempts = 0;

  /** Pausa: se siguen recibiendo los datos pero no se entregan a los widgets (botón «Pausar» del tablero). */
  paused = false;
  private lastSeen = 0;
  /** Hora (del servidor) de la última lectura entregada por sensor, y desde cuándo se le sigue (reloj local). */
  private lastTime = new Map<string, number>();
  private since = new Map<string, number>();
  private hiddenAt = 0;
  private resyncTimer: any = null;
  private resyncing = false;
  /** Mensajes recibidos con la pestaña oculta (se entregan al volver). */
  private held: any[] = [];
  private heldOverflow = false;

  constructor(private legacyWs: WebSocketService, private dataSvc: DashboardDataService) {
    // Al volver la red o la pestaña, si el socket quedó colgado se reabre de inmediato (sin esperar el reintento)
    const wake = () => {
      if (document.visibilityState === 'hidden') { if (!this.hiddenAt) this.hiddenAt = Date.now(); return; }
      const away = this.hiddenAt ? Date.now() - this.hiddenAt : 0;
      this.hiddenAt = 0;
      if (this.staleWaiting) { const w = this.staleWaiting; this.staleWaiting = 0; this.held = []; this.heldOverflow = false; this.markStale(w); }
      else this.releaseHeld(away);
      if (!this.listeners.size) return;
      const s = this.socket;
      if (!s || s.readyState > WebSocket.OPEN) { this.reconnectAttempts = 0; this.ensureConnected(); }
      else if (s.readyState === WebSocket.OPEN && this.lastSeen && Date.now() - this.lastSeen > 75000) this.drop(s);
      else if (away > 30000) this.resync();
    };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
  }

  setPaused(v: boolean) { const was = this.paused; this.paused = v; if (was && !v) this.resync(); }

  /** Crea un grupo de suscripciones que se libera solo al destruirse el componente. */
  scope(destroyRef: DestroyRef): RealtimeScope {
    // Se llama al crear el widget (contexto de inyección): toma la pausa propia del widget, si la hay
    let live: WidgetLive | null = null;
    try { live = inject(WIDGET_LIVE, { optional: true }); } catch { live = null; }
    const scope = new RealtimeScope(this, live);
    destroyRef.onDestroy(() => scope.clear());
    return scope;
  }

  /** Suscribe un callback a un sensor. Devuelve la función para desuscribirse. */
  subscribeSensor(sensorId: any, handler: SensorMessageHandler): () => void {
    if (sensorId === null || sensorId === undefined || sensorId === '') return () => { };
    if (this.isLegacyMode()) return this.subscribeLegacy(sensorId, handler);

    const key = String(sensorId);
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set();
      this.listeners.set(key, set);
      this.since.set(key, Date.now());
      this.pendingUnsubscribe.delete(key);
      this.pendingSubscribe.add(key);
      this.scheduleFlush();
    }
    set.add(handler);
    clearTimeout(this.idleCloseTimer);
    this.ensureConnected();

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      const current = this.listeners.get(key);
      if (!current) return;
      current.delete(handler);
      if (current.size === 0) {
        this.listeners.delete(key);
        this.lastTime.delete(key);
        this.since.delete(key);
        this.pendingSubscribe.delete(key);
        this.pendingUnsubscribe.add(key);
        this.scheduleFlush();
        if (this.listeners.size === 0) this.scheduleIdleClose();
      }
    };
  }

  // ---------------------------------------------------------------- internos

  private isLegacyMode(): boolean {
    return localStorage.getItem('realtimeMode') === 'legacy';
  }

  private serverUrl(): string {
    const remoteServer = localStorage.getItem('remoteServer') == 'false' ? false : true;
    return remoteServer ? 'wss://iot-services-rd-ww45.onrender.com' : 'ws://localhost:3000';
  }

  private subscribeLegacy(sensorId: any, handler: SensorMessageHandler): () => void {
    let closed = false;
    let handle: { unsubscribe: () => void } | null = null;
    this.legacyWs.SuscribeById({ sensor_id: sensorId }, 'sensor', handler)
      .then(h => { if (closed) h.unsubscribe(); else handle = h; })
      .catch(err => console.error('Error suscribiendo a sensor', sensorId, err));
    return () => { closed = true; handle?.unsubscribe(); };
  }

  private ensureConnected() {
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) return;
    clearTimeout(this.reconnectTimer);

    const socket = new WebSocket(this.serverUrl());
    this.socket = socket;

    socket.onopen = () => {
      const again = this.reconnectAttempts > 0 || this.everOpen;
      const gap = this.lastSeen ? Date.now() - this.lastSeen : 0;
      this.everOpen = true;
      this.reconnectAttempts = 0;
      this.lastSeen = Date.now();
      // Al (re)conectar, el servidor no recuerda nada: suscribir todo lo activo.
      this.pendingUnsubscribe.clear();
      this.pendingSubscribe.clear();
      const all = [...this.listeners.keys()];
      if (all.length) this.send({ typews: 'sensor-subscribe', sensors: all });
      clearInterval(this.pingTimer);
      // Latido: mantiene viva la conexión detrás de proxies; el servidor contesta `pong`.
      // Si no llega nada en 75 s la conexión se da por muerta y se reabre.
      this.pingTimer = setInterval(() => {
        if (Date.now() - this.lastSeen > 75000) return this.drop(socket);
        this.send({ typews: 'ping' });
      }, 25000);
      clearInterval(this.resyncTimer);
      this.resyncTimer = setInterval(() => { if (document.visibilityState !== 'hidden') this.resync(); }, 180000);
      // Lo que se haya publicado mientras no había conexión no vuelve a llegar por el socket: si fue poco se pide
      // el último valor; si estuvo caída mucho (p. ej. pestaña congelada), mejor recargar los datos del tablero.
      if (again) {
        if (gap > HOLD_MS) this.markStale(gap);
        else this.resync();
      }
    };

    socket.onmessage = (event) => {
      let msg: any;
      this.lastSeen = Date.now();
      try { msg = JSON.parse(event.data); } catch { return; }
      if (this.paused) return;
      const sensorId = msg?.data?.sensorId;
      if (sensorId === undefined || sensorId === null) return;
      if (document.visibilityState === 'hidden') {
        if (this.held.length < HOLD_MAX) this.held.push(msg); else this.heldOverflow = true;
        return;
      }
      this.deliver(msg);
    };

    socket.onerror = () => { /* el cierre que sigue programa el reintento */ };
    socket.onclose = () => this.onClosed(socket);
  }

  /** Entrega un mensaje de sensor a sus widgets y anota su hora. */
  private deliver(msg: any) {
    const sensorId = msg.data.sensorId;
    const at = new Date(msg.data.time).getTime();
    if (Number.isFinite(at)) this.lastTime.set(String(sensorId), Math.max(at, this.lastTime.get(String(sensorId)) || 0));
    const handlers = this.listeners.get(String(sensorId));
    if (!handlers) return;
    for (const handler of [...handlers]) {
      try { handler(msg); } catch (e) { console.error('Error en callback de sensor', sensorId, e); }
    }
  }

  /** Al volver a la pestaña: entrega lo guardado o, si fue mucho, pide recargar los datos del tablero. */
  private releaseHeld(away: number) {
    const held = this.held, overflow = this.heldOverflow;
    this.held = [];
    this.heldOverflow = false;
    if (!held.length && !overflow) return;
    if (overflow || away > HOLD_MS) { this.markStale(away); return; }
    if (this.paused) return;
    for (const msg of held) this.deliver(msg);
  }

  /** Avisa que los widgets se quedaron viejos (el tablero recarga sus datos). Si la pestaña está oculta, al volver. */
  private staleWaiting = 0;
  private markStale(away: number) {
    if (document.visibilityState === 'hidden') { this.staleWaiting = Math.max(this.staleWaiting, away || 1); return; }
    window.dispatchEvent(new CustomEvent('realtime:stale', { detail: { away } }));
  }

  private onClosed(socket: WebSocket) {
    if (this.socket !== socket) return;
    clearInterval(this.pingTimer);
    clearInterval(this.resyncTimer);
    this.socket = null;
    if (this.listeners.size > 0) {
      const delay = Math.min(30000, 1000 * Math.pow(2, this.reconnectAttempts++));
      this.reconnectTimer = setTimeout(() => this.ensureConnected(), delay);
    }
  }

  private everOpen = false;

  /** Conexión colgada: no se espera a que cierre (puede tardar minutos); se suelta y se abre otra ya. */
  private drop(socket: WebSocket) {
    if (this.socket !== socket) return;
    clearInterval(this.pingTimer);
    clearInterval(this.resyncTimer);
    socket.onclose = null; socket.onmessage = null; socket.onerror = null; socket.onopen = null;
    try { socket.close(); } catch { }
    this.socket = null;
    this.reconnectAttempts = 1;
    if (this.listeners.size) this.ensureConnected();
  }

  /** Pide el último valor de los sensores activos y entrega solo lo que es más nuevo que lo ya entregado. */
  private async resync() {
    if (this.resyncing || this.paused || !this.listeners.size || document.visibilityState === 'hidden') return;
    this.resyncing = true;
    try {
      const keys = [...this.listeners.keys()];
      const res: any = await this.dataSvc.latestMany(keys);
      for (const row of res?.items || []) {
        const key = String(row.sensor_id);
        const handlers = this.listeners.get(key);
        const at = new Date(row.date_time).getTime();
        if (!handlers || !Number.isFinite(at) || this.paused) continue;
        if (at <= (this.lastTime.get(key) ?? this.since.get(key) ?? 0)) continue;
        this.lastTime.set(key, at);
        const msg = { data: { sensorId: row.sensor_id, sensor_var: row.sensor_var, value: row.value, time: row.date_time }, resync: true };
        for (const handler of [...handlers]) {
          try { handler(msg); } catch (e) { console.error('Error en callback de sensor', key, e); }
        }
      }
    } catch { /* sin red: el siguiente intento lo repone */ }
    this.resyncing = false;
  }

  private scheduleFlush() {
    if (this.flushTimer) return;
    // Agrupa las suscripciones de todos los widgets que se crean en el mismo ciclo.
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return; // onopen suscribe todo
      if (this.pendingSubscribe.size) this.send({ typews: 'sensor-subscribe', sensors: [...this.pendingSubscribe] });
      if (this.pendingUnsubscribe.size) this.send({ typews: 'sensor-unsubscribe', sensors: [...this.pendingUnsubscribe] });
      this.pendingSubscribe.clear();
      this.pendingUnsubscribe.clear();
    }, 0);
  }

  private scheduleIdleClose() {
    clearTimeout(this.idleCloseTimer);
    // Si nadie se vuelve a suscribir pronto (p.ej. salió del dashboard), cerrar el socket.
    this.idleCloseTimer = setTimeout(() => {
      if (this.listeners.size === 0 && this.socket) {
        const s = this.socket;
        this.socket = null;
        clearInterval(this.pingTimer);
        clearInterval(this.resyncTimer);
        s.close();
      }
    }, 10000);
  }

  private send(payload: any) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(payload));
    }
  }
}

/** Grupo de suscripciones de un componente (se libera con clear() o al destruirse). */
export class RealtimeScope {
  private unsubs: Array<() => void> = [];

  constructor(private realtime: RealtimeService, private live: WidgetLive | null = null) { }

  sensor(sensorId: any, handler: SensorMessageHandler): void {
    const live = this.live;
    // Widget en pausa: el mensaje llega pero no se entrega
    const guarded: SensorMessageHandler = live ? ((...a: any[]) => { if (!live.paused) (handler as any)(...a); }) as any : handler;
    this.unsubs.push(this.realtime.subscribeSensor(sensorId, guarded));
  }

  clear(): void {
    const list = this.unsubs;
    this.unsubs = [];
    list.forEach(unsub => unsub());
  }
}
