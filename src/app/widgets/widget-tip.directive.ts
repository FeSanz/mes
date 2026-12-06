import { Directive, ElementRef, HostListener, Input, NgZone, OnChanges, OnDestroy } from '@angular/core';

/** Contenido del globo: título y renglones «etiqueta · valor». */
export interface WidgetTip {
  title?: string | null;
  /** Color del punto junto al título (el del sensor o del estado). */
  color?: string | null;
  rows?: ([string, string | number | null | undefined] | null | undefined | false)[];
}

/**
 * Interacción común de los widgets (2026-12-04): al pasar el puntero el dibujo se resalta y aparece un globo
 * con el valor y sus datos, que sigue al cursor. En pantallas táctiles se muestra al tocar y se quita solo.
 *
 *   <div class="ix" [appWidgetTip]="tip">…</div>
 *
 * El globo va en `document.body` (no lo recorta el widget ni lo afecta su zoom) y usa los colores del tema
 * (estilos `.widget-tip` en global.scss). Todo se escribe con `textContent`.
 */
@Directive({ selector: '[appWidgetTip]', standalone: true })
export class WidgetTipDirective implements OnChanges, OnDestroy {
  @Input('appWidgetTip') tip: WidgetTip | null = null;

  private box: HTMLElement | null = null;
  private last = { x: 0, y: 0 };
  private hideTimer: any = null;
  private readonly onScroll = () => this.hide();
  private readonly onMove = (e: MouseEvent) => { this.last = { x: e.clientX, y: e.clientY }; this.place(); };

  constructor(private el: ElementRef<HTMLElement>, private zone: NgZone) {
    this.el.nativeElement.classList.add('wt-host');
  }

  /** El puntero está sobre el anfitrión (el contenido puede aparecer después: SCADA cambia de símbolo). */
  private inside = false;

  ngOnChanges() {   // el valor cambia en vivo con el globo abierto
    if (this.box) this.render();
    else if (this.inside) this.show(this.last.x, this.last.y);
  }

  @HostListener('mouseenter', ['$event']) enter(e: MouseEvent) {
    if (e && (e as any).sourceCapabilities?.firesTouchEvents) return;   // el toque llega por touchstart
    this.inside = true;
    this.last = { x: e.clientX, y: e.clientY };
    this.zone.runOutsideAngular(() => this.el.nativeElement.addEventListener('mousemove', this.onMove, { passive: true }));
    this.show(e.clientX, e.clientY);
  }
  @HostListener('mouseleave') leave() {
    this.inside = false;
    this.el.nativeElement.removeEventListener('mousemove', this.onMove);
    this.hide();
  }

  @HostListener('touchstart', ['$event']) touch(e: TouchEvent) {
    const t = e.touches[0];
    if (!t) return;
    this.show(t.clientX, t.clientY);
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.hide(), 3500);
  }

  private show(x: number, y: number) {
    if (!this.hasContent()) return;
    this.closeBox();
    this.last = { x, y };
    const box = document.createElement('div');
    box.className = 'widget-tip';
    box.setAttribute('role', 'tooltip');
    document.body.appendChild(box);
    this.box = box;
    this.el.nativeElement.classList.add('wt-on');
    this.render();
    // fuera de Angular: mover el puntero no dispara detección de cambios
    this.zone.runOutsideAngular(() => window.addEventListener('scroll', this.onScroll, true));
  }

  private hasContent(): boolean {
    const t = this.tip;
    return !!t && (!!t.title || !!(t.rows || []).some(r => r && r[1] !== null && r[1] !== undefined && r[1] !== ''));
  }

  private render() {
    const box = this.box;
    if (!box) return;
    if (!this.hasContent()) { this.closeBox(); return; }
    const t = this.tip!;
    box.replaceChildren();
    if (t.title) {
      const head = document.createElement('div');
      head.className = 'wt-title';
      if (t.color) {
        const dot = document.createElement('i');
        dot.style.background = t.color;
        head.appendChild(dot);
      }
      head.appendChild(document.createTextNode(String(t.title)));
      box.appendChild(head);
    }
    for (const r of t.rows || []) {
      if (!r || r[1] === null || r[1] === undefined || r[1] === '') continue;
      const row = document.createElement('div');
      row.className = 'wt-row';
      const k = document.createElement('span'); k.textContent = r[0];
      const v = document.createElement('b'); v.textContent = String(r[1]);
      row.append(k, v);
      box.appendChild(row);
    }
    this.place();
  }

  /** Junto al cursor, sin salirse de la ventana. */
  private place() {
    const box = this.box;
    if (!box) return;
    const w = box.offsetWidth, h = box.offsetHeight, pad = 8, gap = 16;
    let x = this.last.x + gap, y = this.last.y + gap;
    if (x + w + pad > window.innerWidth) x = this.last.x - w - gap;
    if (y + h + pad > window.innerHeight) y = this.last.y - h - gap;
    box.style.left = Math.max(pad, x) + 'px';
    box.style.top = Math.max(pad, y) + 'px';
  }

  /** Al soltar el dedo el globo se quita de inmediato (no queda encima del menú). */
  @HostListener('touchend') @HostListener('touchcancel') release() { if (!this.pinned) this.hide(); }

  private pinned = false;
  /** Fija el globo en un punto unos segundos (clic o toque sobre una pieza: su valor queda a la vista). */
  pin(x: number, y: number, ms = 3500) {
    this.pinned = true;
    this.show(x, y);
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.hide(), ms);
  }

  @HostListener('mousedown') press() { /* se conserva al hacer clic: el valor sigue a la vista */ }

  hide() { this.pinned = false; this.closeBox(); }

  private closeBox() {
    clearTimeout(this.hideTimer);
    this.el.nativeElement.classList.remove('wt-on');
    window.removeEventListener('scroll', this.onScroll, true);
    this.box?.remove();
    this.box = null;
  }

  ngOnDestroy() { this.el.nativeElement.removeEventListener('mousemove', this.onMove); this.hide(); }
}

/** «hh:mm» de hoy o «dd/mm hh:mm» de otro día, para el renglón «Actualizado». */
export function tipTime(time: string | number | Date | null | undefined): string | null {
  if (!time) return null;
  const d = new Date(time);
  if (isNaN(d.getTime())) return null;
  const p = (n: number) => String(n).padStart(2, '0');
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  const now = new Date();
  return d.toDateString() === now.toDateString() ? hm : `${p(d.getDate())}/${p(d.getMonth() + 1)} ${hm}`;
}
