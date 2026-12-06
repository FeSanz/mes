/**
 * «Descargar PNG» del menú de cada widget (2026-12-05). El widget solo avisa; la página del tablero
 * hace la captura (misma rutina que «Descargar un widget»). Se identifica por su id o por un elemento suyo.
 */
export const WIDGET_PNG_EVENT = 'widget:png';
export interface WidgetPngRequest { id?: number | string | null; el?: HTMLElement | null; }

export function requestWidgetPng(req: WidgetPngRequest) {
  // Tras cerrarse el menú: que no salga en la captura
  setTimeout(() => window.dispatchEvent(new CustomEvent<WidgetPngRequest>(WIDGET_PNG_EVENT, { detail: req })), 250);
}
