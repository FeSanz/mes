import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { filter } from 'rxjs/operators';
import { CLIENT_ID, currentCompanyId } from 'src/app/models/change-origin';

/** Aviso de que alguien más cambió configuración (ver middleware/changeNotifier.js del backend). */
export interface ChangeEvent {
  typews: 'change';
  area: 'dashboards' | 'devices' | 'users' | 'organizations' | 'failures' | string;
  scope: string | null;
  action: 'new' | 'update' | 'delete';
  origin: string | null;
  /** Aviso sintético al reconectar el canal: pudo perderse algún cambio (conviene comprobar). */
  resync?: boolean;
}

export interface WsSubscription { ws: WebSocket; unsubscribe: () => void; }

const REMOTE = 'wss://iot-services-rd-ww45.onrender.com';
const LOCAL = 'ws://localhost:3000';
const PING_MS = 25000;       // latido: mantiene viva la conexión detrás de proxys
const SILENCE_MS = 70000;    // sin nada del servidor en este tiempo → se da por muerta y se reabre
const MAX_BACKOFF_MS = 30000;

/**
 * Conexión persistente: se reabre sola (1 s, 2 s, 4 s… hasta 30 s), vuelve a mandar la suscripción,
 * manda latido y reacciona cuando el equipo recupera red o la pestaña vuelve a verse.
 */
class PersistentSocket {
  ws!: WebSocket;
  private closed = false;
  private attempts = 0;
  private retryTimer: any = null;
  private pingTimer: any = null;
  private lastSeen = Date.now();
  private readonly wake = () => {
    if (this.closed || document.visibilityState === 'hidden') return;
    if (!this.ws || this.ws.readyState > WebSocket.OPEN || Date.now() - this.lastSeen > SILENCE_MS) this.reopen();
  };

  constructor(private url: () => string, private hello: () => any, private onMessage: (data: any) => void, private onOpen?: (reconnected: boolean) => void) {
    window.addEventListener('online', this.wake);
    document.addEventListener('visibilitychange', this.wake);
    this.open();
  }

  private open() {
    if (this.closed) return;
    clearTimeout(this.retryTimer);
    let ws: WebSocket;
    try { ws = new WebSocket(this.url()); } catch { this.schedule(); return; }
    this.ws = ws;
    ws.onopen = () => {
      if (ws !== this.ws) return;
      const reconnected = this.attempts > 0;
      this.attempts = 0;
      this.lastSeen = Date.now();
      try { ws.send(JSON.stringify(this.hello())); } catch { }
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (Date.now() - this.lastSeen > SILENCE_MS) return this.reopen();
        if (ws.readyState === WebSocket.OPEN) { try { ws.send('{"typews":"ping"}'); } catch { } }
      }, PING_MS);
      this.onOpen?.(reconnected);
    };
    ws.onmessage = (event) => {
      this.lastSeen = Date.now();
      let msg: any;
      try { msg = JSON.parse(event.data); } catch { return; }
      if (msg?.typews === 'pong') return;
      try { this.onMessage(msg); } catch (e) { console.error('WebSocket: error al procesar el mensaje', e); }
    };
    ws.onerror = () => { /* el cierre que sigue programa el reintento */ };
    ws.onclose = () => { if (ws === this.ws) { clearInterval(this.pingTimer); this.schedule(); } };
  }

  private schedule() {
    if (this.closed) return;
    clearTimeout(this.retryTimer);
    const delay = Math.min(MAX_BACKOFF_MS, 1000 * Math.pow(2, this.attempts++)) + Math.random() * 400;
    this.retryTimer = setTimeout(() => this.open(), delay);
  }

  private reopen() {
    const old = this.ws;
    clearInterval(this.pingTimer);
    if (old) { old.onclose = null; old.onmessage = null; old.onerror = null; try { old.close(); } catch { } }
    this.attempts = Math.max(this.attempts, 1);
    this.open();
  }

  send(data: any) { if (this.ws?.readyState === WebSocket.OPEN) { try { this.ws.send(JSON.stringify(data)); } catch { } } }

  close() {
    this.closed = true;
    clearTimeout(this.retryTimer);
    clearInterval(this.pingTimer);
    window.removeEventListener('online', this.wake);
    document.removeEventListener('visibilitychange', this.wake);
    const ws = this.ws;
    if (ws) { ws.onclose = null; ws.onmessage = null; ws.onerror = null; try { ws.close(); } catch { } }
  }
}

@Injectable({
  providedIn: 'root'
})
export class WebSocketService {
  webSocketServer = REMOTE;

  private changes = new Subject<ChangeEvent>();
  private changesSocket: PersistentSocket | null = null;
  private changesUsers = 0;
  /** Se emite cuando el canal de cambios se reconecta: conviene recargar por si se perdió algún aviso. */
  private reconnected = new Subject<void>();

  constructor() {
    this.setSocketServer(localStorage.getItem('remoteServer') == 'false' ? false : true);
  }

  /**
   * Suscripción por organización / sensor (`typews`: alerts, events, sensor, workorders-new…).
   * La conexión es persistente: si se cae, se reabre y se vuelve a suscribir. Llamar `unsubscribe()` al salir.
   */
  SuscribeById(id: any, typews: string, onMessage: (data: any) => void, live?: { paused: boolean } | null): Promise<WsSubscription> {
    // `live`: pausa propia del widget (WIDGET_LIVE); en pausa el mensaje no se entrega
    const deliver = live ? (data: any) => { if (!live.paused) onMessage(data); } : onMessage;
    const socket = new PersistentSocket(() => this.webSocketServer, () => ({ ...id, typews }), deliver);
    const sub: WsSubscription = { get ws() { return socket.ws; }, unsubscribe: () => socket.close() } as WsSubscription;
    return Promise.resolve(sub);
  }

  /**
   * Cambios de configuración hechos por OTROS clientes de la empresa (tableros, dispositivos, usuarios…).
   * Un solo socket compartido; se abre con el primer suscriptor y se cierra con el último.
   *   this.ws.changes$('devices').subscribe(() => this.reload())
   */
  changes$(area?: string, scope?: () => string | number | null | undefined): Observable<ChangeEvent> {
    return new Observable<ChangeEvent>((observer) => {
      this.changesUsers++;
      if (!this.changesSocket) {
        this.changesSocket = new PersistentSocket(
          () => this.webSocketServer,
          () => ({ typews: 'changes', company_id: currentCompanyId(), client_id: CLIENT_ID }),
          (msg) => { if (msg?.typews === 'change' && msg.origin !== CLIENT_ID) this.changes.next(msg); },
          (again) => { if (again) this.reconnected.next(); });
      }
      const sub = this.changes.pipe(filter(e => {
        if (area && e.area !== area) return false;
        const mine = scope?.();
        // Sin alcance en el aviso (o sin alcance propio) se acepta: más vale recargar de más que quedarse viejo
        return !(e.scope && mine !== null && mine !== undefined && mine !== '' && String(mine) !== String(e.scope));
      })).subscribe(observer);
      const re = this.reconnected.subscribe(() => observer.next({ typews: 'change', area: area || '', scope: null, action: 'update', origin: null, resync: true }));
      return () => {
        sub.unsubscribe(); re.unsubscribe();
        if (--this.changesUsers <= 0) { this.changesUsers = 0; this.changesSocket?.close(); this.changesSocket = null; }
      };
    });
  }

  setSocketServer(remoteServer: boolean) {
    this.webSocketServer = remoteServer ? REMOTE : LOCAL;
  }
}
