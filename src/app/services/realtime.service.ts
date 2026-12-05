import { DestroyRef, Injectable } from '@angular/core';
import { WebSocketService } from './web-socket.service';

export type SensorMessageHandler = (msg: any) => void;

/**
 * Tiempo real de sensores con UN solo WebSocket compartido (multiplexado) para toda la app.
 *
 * - Usa el protocolo aditivo del backend: `{ typews: 'sensor-subscribe' | 'sensor-unsubscribe', sensors: [...] }`.
 * - Los mensajes llegan con la misma forma de siempre (`{ data: { sensorId, sensor_var, value, time } }`)
 *   y se reparten por `data.sensorId`, así que los callbacks de los widgets no cambian.
 * - Reconexión automática con backoff y re-suscripción de todos los sensores activos.
 * - Conteo de referencias: varios widgets con el mismo sensor comparten la suscripción.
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

  constructor(private legacyWs: WebSocketService) {
    // Al volver la red o la pestaña, si el socket quedó colgado se reabre de inmediato (sin esperar el reintento)
    const wake = () => {
      if (document.visibilityState === 'hidden' || !this.listeners.size) return;
      const s = this.socket;
      if (!s || s.readyState > WebSocket.OPEN) { this.reconnectAttempts = 0; this.ensureConnected(); }
      else if (s.readyState === WebSocket.OPEN && this.lastSeen && Date.now() - this.lastSeen > 75000) { try { s.close(); } catch { } }
    };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
  }

  setPaused(v: boolean) { this.paused = v; }

  /** Crea un grupo de suscripciones que se libera solo al destruirse el componente. */
  scope(destroyRef: DestroyRef): RealtimeScope {
    const scope = new RealtimeScope(this);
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
        if (Date.now() - this.lastSeen > 75000) { try { socket.close(); } catch { } return; }
        this.send({ typews: 'ping' });
      }, 25000);
    };

    socket.onmessage = (event) => {
      let msg: any;
      this.lastSeen = Date.now();
      try { msg = JSON.parse(event.data); } catch { return; }
      if (this.paused) return;
      const sensorId = msg?.data?.sensorId;
      if (sensorId === undefined || sensorId === null) return;
      const handlers = this.listeners.get(String(sensorId));
      if (!handlers) return;
      for (const handler of [...handlers]) {
        try { handler(msg); } catch (e) { console.error('Error en callback de sensor', sensorId, e); }
      }
    };

    socket.onerror = () => { /* el cierre que sigue programa el reintento */ };

    socket.onclose = () => {
      clearInterval(this.pingTimer);
      if (this.socket !== socket) return;
      this.socket = null;
      if (this.listeners.size > 0) {
        const delay = Math.min(30000, 1000 * Math.pow(2, this.reconnectAttempts++));
        this.reconnectTimer = setTimeout(() => this.ensureConnected(), delay);
      }
    };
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

  constructor(private realtime: RealtimeService) { }

  sensor(sensorId: any, handler: SensorMessageHandler): void {
    this.unsubs.push(this.realtime.subscribeSensor(sensorId, handler));
  }

  clear(): void {
    const list = this.unsubs;
    this.unsubs = [];
    list.forEach(unsub => unsub());
  }
}
