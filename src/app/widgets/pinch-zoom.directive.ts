import { Directive, ElementRef, NgZone, OnDestroy } from '@angular/core';
import { zoomAt } from './content/image-viewer.component';

/**
 * Zoom con dos dedos (pellizco), rueda y doble toque sobre el primer hijo del elemento; con zoom, un dedo lo mueve.
 * No captura el puntero hasta que hay gesto, así los toques y clics del contenido siguen funcionando. (2026-12-06)
 */
@Directive({ selector: '[appPinchZoom]', standalone: true })
export class PinchZoomDirective implements OnDestroy {
  private view = { s: 1, tx: 0, ty: 0 };
  private pointers = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  private moved = false;
  private lastTap = { t: 0, x: 0, y: 0 };
  private off: Array<() => void> = [];

  constructor(private el: ElementRef<HTMLElement>, zone: NgZone) {
    const h = el.nativeElement;
    h.style.touchAction = 'none';
    h.style.overflow = 'hidden';
    zone.runOutsideAngular(() => {
      const on = (name: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
        h.addEventListener(name, fn, opts);
        this.off.push(() => h.removeEventListener(name, fn, opts));
      };
      on('wheel', e => this.onWheel(e), { passive: false });
      on('pointerdown', e => this.onDown(e));
      on('pointermove', e => this.onMove(e));
      on('pointerup', e => this.onUp(e));
      on('pointercancel', e => this.onUp(e));
    });
  }

  ngOnDestroy() { this.off.forEach(f => f()); }

  private rel(x: number, y: number) {
    const r = this.el.nativeElement.getBoundingClientRect();
    return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 };
  }
  private set(v: { s: number; tx: number; ty: number }, animate = false) {
    const r = this.el.nativeElement.getBoundingClientRect();
    const mx = (r.width * (v.s - 1)) / 2, my = (r.height * (v.s - 1)) / 2;
    this.view = { s: v.s, tx: Math.max(-mx, Math.min(mx, v.tx)), ty: Math.max(-my, Math.min(my, v.ty)) };
    const t = this.el.nativeElement.firstElementChild as HTMLElement | null;
    if (!t) return;
    t.style.transformOrigin = 'center';
    t.style.transition = animate ? 'transform .15s ease-out' : 'none';
    t.style.transform = this.view.s === 1 ? '' : `translate(${this.view.tx}px,${this.view.ty}px) scale(${this.view.s})`;
  }
  private dist() {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }
  private capture(id: number) { try { this.el.nativeElement.setPointerCapture(id); } catch { } }

  private onWheel(e: WheelEvent) {
    e.preventDefault();
    const p = this.rel(e.clientX, e.clientY);
    this.set(zoomAt(this.view, this.view.s * Math.exp(-e.deltaY * 0.0015), p.x, p.y));
  }
  private onDown(e: PointerEvent) {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.moved = false;
    if (this.pointers.size === 2) {
      this.pinchDist = this.dist();
      this.pointers.forEach((_, id) => this.capture(id));
    }
  }
  private onMove(e: PointerEvent) {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    if (this.pointers.size === 2) {
      this.pointers.set(e.pointerId, cur);
      const d = this.dist(), [a, b] = [...this.pointers.values()];
      const p = this.rel((a.x + b.x) / 2, (a.y + b.y) / 2);
      if (this.pinchDist) this.set(zoomAt(this.view, this.view.s * d / this.pinchDist, p.x, p.y));
      this.pinchDist = d;
      this.moved = true;
      return;
    }
    if (this.view.s > 1) {
      if (!this.moved && Math.hypot(cur.x - prev.x, cur.y - prev.y) < 6) return;
      if (!this.moved) this.capture(e.pointerId);
      this.moved = true;
      this.pointers.set(e.pointerId, cur);
      this.set({ ...this.view, tx: this.view.tx + cur.x - prev.x, ty: this.view.ty + cur.y - prev.y });
    }
  }
  private onUp(e: PointerEvent) {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.pointers.size < 2) this.pinchDist = 0;
    if (this.pointers.size || this.moved || e.type !== 'pointerup') return;
    // Doble toque: acerca en ese punto o vuelve a ajustar
    const now = Date.now();
    if (now - this.lastTap.t < 320 && Math.hypot(e.clientX - this.lastTap.x, e.clientY - this.lastTap.y) < 30) {
      const p = this.rel(e.clientX, e.clientY);
      this.set(this.view.s > 1 ? { s: 1, tx: 0, ty: 0 } : zoomAt(this.view, 2.5, p.x, p.y), true);
      this.lastTap.t = 0;
    } else this.lastTap = { t: now, x: e.clientX, y: e.clientY };
  }
}
