/**
 * Desplazamiento automático al arrastrar o redimensionar un widget cerca del borde superior o inferior.
 *
 * gridstack ya trae auto-scroll, pero busca el contenedor subiendo por `parentElement` y en Ionic el que se
 * desplaza es `.inner-scroll`, dentro del shadow DOM de `ion-content`: nunca lo encuentra. Aquí se toma
 * `ion-content.getScrollElement()`, se desplaza mientras el puntero esté en la franja del borde (más rápido
 * cuanto más cerca o fuera del borde) y se reenvía un `mousemove` para que gridstack recoloque el widget.
 */

/** Franja (px) junto a cada borde donde empieza a desplazarse. */
export const EDGE_PX = 80;
/** Máximo de px por cuadro (~60 por segundo). */
export const MAX_STEP = 24;

/**
 * Px a desplazar en este cuadro: negativo = hacia arriba, positivo = hacia abajo, 0 = nada.
 * `y` es la posición del puntero; `top`/`bottom`, los bordes visibles del contenedor.
 */
export function edgeStep(y: number, top: number, bottom: number, edge = EDGE_PX, max = MAX_STEP): number {
  if (!(bottom > top)) return 0;
  const band = Math.min(edge, (bottom - top) / 3);
  if (y < top + band) {
    const k = Math.min(1, (top + band - y) / band);
    return -Math.max(1, Math.round(max * k * k));
  }
  if (y > bottom - band) {
    const k = Math.min(1, (y - (bottom - band)) / band);
    return Math.max(1, Math.round(max * k * k));
  }
  return 0;
}

const SYNTHETIC = '__mesAutoScroll';

export class EdgeAutoScroll {
  private scrollEl: HTMLElement | null = null;
  private x = 0;
  private y = 0;
  private has = false;
  private raf = 0;
  private active = false;

  private onMove = (e: MouseEvent | PointerEvent) => {
    if ((e as any)[SYNTHETIC]) return;
    this.x = e.clientX; this.y = e.clientY; this.has = true;
  };
  private onTouch = (e: TouchEvent) => {
    const t = e.touches[0];
    if (t) { this.x = t.clientX; this.y = t.clientY; this.has = true; }
  };

  async start(from: HTMLElement) {
    if (this.active) return;
    this.active = true;
    this.has = false;
    const content = from.closest('ion-content') as any;
    try {
      this.scrollEl = content?.getScrollElement ? await content.getScrollElement() : null;
    } catch { this.scrollEl = null; }
    if (!this.scrollEl) this.scrollEl = (document.scrollingElement as HTMLElement) || document.documentElement;
    if (!this.active) return; // se soltó antes de terminar
    document.addEventListener('mousemove', this.onMove, { capture: true, passive: true });
    document.addEventListener('pointermove', this.onMove, { capture: true, passive: true });
    document.addEventListener('touchmove', this.onTouch, { capture: true, passive: true });
    this.loop();
  }

  stop() {
    this.active = false;
    cancelAnimationFrame(this.raf);
    document.removeEventListener('mousemove', this.onMove, { capture: true } as any);
    document.removeEventListener('pointermove', this.onMove, { capture: true } as any);
    document.removeEventListener('touchmove', this.onTouch, { capture: true } as any);
    this.scrollEl = null;
  }

  private loop = () => {
    if (!this.active) return;
    const el = this.scrollEl;
    if (el && this.has) {
      const r = el.getBoundingClientRect();
      const top = el === document.scrollingElement ? 0 : r.top;
      const bottom = el === document.scrollingElement ? window.innerHeight : r.bottom;
      const step = edgeStep(this.y, top, bottom);
      if (step) {
        const before = el.scrollTop;
        el.scrollTop = before + step;
        if (el.scrollTop !== before) {
          // gridstack recalcula la posición del widget con el siguiente mousemove
          const ev = new MouseEvent('mousemove', { clientX: this.x, clientY: this.y, bubbles: true, cancelable: true, buttons: 1 });
          (ev as any)[SYNTHETIC] = true;
          document.dispatchEvent(ev);
        }
      }
    }
    this.raf = requestAnimationFrame(this.loop);
  };
}
