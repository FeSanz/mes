import { InjectionToken, signal } from '@angular/core';

/**
 * Tiempo real de UN widget (2026-12-05). Lo provee `WidgetHostComponent`; los widgets lo reciben sin saberlo:
 * `RealtimeService.scope()` y `WebSocketService.SuscribeById(..., live)` dejan de entregar mensajes en pausa.
 * Al reanudar, el host vuelve a crear el widget y así carga lo último.
 * `paused` lee una señal: las plantillas que lo muestran se repintan solas.
 */
export class WidgetLive {
  private state = signal(false);
  /** Hora en que se pausó. */
  since: Date | null = null;
  get paused(): boolean { return this.state(); }
  set(paused: boolean) { this.since = paused ? new Date() : null; this.state.set(paused); }
}
export const WIDGET_LIVE = new InjectionToken<WidgetLive>('WIDGET_LIVE');
