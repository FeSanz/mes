import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, closeOutline, contractOutline, removeOutline } from 'ionicons/icons';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 8;

/**
 * Zoom alrededor de un punto (coordenadas relativas al centro del área): el punto bajo el cursor queda en su lugar.
 * Con transform `translate(tx, ty) scale(s)` y origen al centro. Exportada para pruebas.
 */
export function zoomAt(view: { s: number; tx: number; ty: number }, ns: number, px: number, py: number) {
  const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, ns));
  if (s === MIN_ZOOM) return { s, tx: 0, ty: 0 };
  const k = s / view.s;
  return { s, tx: px - (px - view.tx) * k, ty: py - (py - view.ty) * k };
}

/** Visor de imagen con zoom (rueda, pellizco, doble clic, botones, teclas + − 0) y arrastre (2026-12-04). */
@Component({
  selector: 'app-image-viewer',
  standalone: true,
  imports: [CommonModule, IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="iv">
      <div class="iv-bar">
        <strong class="iv-title">{{ title }}</strong>
        <div class="iv-tools">
          <button type="button" (click)="step(1 / 1.5)" [disabled]="view.s <= 1" aria-label="Alejar" title="Alejar (−)"><ion-icon name="remove-outline"></ion-icon></button>
          <span class="iv-pct">{{ view.s * 100 | number:'1.0-0' }}%</span>
          <button type="button" (click)="step(1.5)" [disabled]="view.s >= max" aria-label="Acercar" title="Acercar (+)"><ion-icon name="add-outline"></ion-icon></button>
          <button type="button" (click)="reset()" [disabled]="view.s === 1" aria-label="Ajustar" title="Ajustar (0)"><ion-icon name="contract-outline"></ion-icon></button>
          <button type="button" class="iv-close" (click)="close.emit()" aria-label="Cerrar" title="Cerrar (Esc)"><ion-icon name="close-outline"></ion-icon></button>
        </div>
      </div>
      <div #stage class="iv-stage" [class.zoomed]="view.s > 1" [class.dragging]="dragging"
        (wheel)="onWheel($event)" (pointerdown)="onDown($event)" (pointermove)="onMove($event)"
        (pointerup)="onUp($event)" (pointercancel)="onUp($event)" (dblclick)="onDbl($event)">
        <img [src]="src" [alt]="alt" draggable="false"
          [style.transform]="'translate(' + view.tx + 'px,' + view.ty + 'px) scale(' + view.s + ')'">
      </div>
      <div class="iv-hint" *ngIf="view.s === 1"><span class="iv-mouse">Rueda o doble clic para acercar · arrastra para mover</span><span class="iv-touch">Pellizca o toca dos veces para acercar</span></div>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .iv { position: relative; display: flex; flex-direction: column; height: 100%; background: #0d0f13; color: #e5e7eb; }
    .iv-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px 10px 18px;
      background: rgba(255, 255, 255, .04); border-bottom: 1px solid rgba(255, 255, 255, .08); }
    .iv-title { font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .iv-tools { display: flex; align-items: center; gap: 4px; }
    .iv-tools button { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; padding: 0;
      border: 0; border-radius: 10px; background: rgba(255, 255, 255, .07); color: inherit; font-size: 19px; cursor: pointer; }
    .iv-tools button:hover:not(:disabled) { background: rgba(255, 255, 255, .16); }
    .iv-tools button:disabled { opacity: .35; cursor: default; }
    .iv-tools .iv-close { margin-left: 8px; background: rgba(255, 255, 255, .12); }
    .iv-pct { min-width: 50px; text-align: center; font-size: 13px; font-variant-numeric: tabular-nums; opacity: .85; }
    .iv-stage { position: relative; flex: 1; overflow: hidden; touch-action: none; cursor: zoom-in; user-select: none; }
    .iv-stage.zoomed { cursor: grab; }
    .iv-stage.dragging { cursor: grabbing; }
    .iv-stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; transform-origin: center;
      transition: transform .12s ease-out; pointer-events: none; }
    .iv-stage.dragging img { transition: none; }
    .iv-hint { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); padding: 6px 12px; border-radius: 999px;
      background: rgba(0, 0, 0, .55); font-size: 12px; pointer-events: none; white-space: nowrap; }
    .iv-touch { display: none; }
    @media (hover: none) { .iv-mouse { display: none; } .iv-touch { display: inline; } }
  `],
})
export class ImageViewerComponent {
  @Input() src = '';
  @Input() alt = '';
  @Input() title = '';
  @Output() close = new EventEmitter<void>();
  @ViewChild('stage', { static: true }) stage!: ElementRef<HTMLDivElement>;

  readonly max = MAX_ZOOM;
  view = { s: 1, tx: 0, ty: 0 };
  dragging = false;
  private pointers = new Map<number, { x: number; y: number }>();
  private last: { x: number; y: number } | null = null;
  private pinchDist = 0;

  constructor(private cdr: ChangeDetectorRef) { addIcons({ addOutline, closeOutline, contractOutline, removeOutline }); }

  /** Punto relativo al centro del área. */
  private rel(x: number, y: number) {
    const r = this.stage.nativeElement.getBoundingClientRect();
    return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 };
  }
  /** Sin arrastrar la imagen fuera de la vista: el desplazamiento no pasa de lo que sobra al ampliar. */
  private set(v: { s: number; tx: number; ty: number }) {
    const r = this.stage.nativeElement.getBoundingClientRect();
    const mx = (r.width * (v.s - 1)) / 2, my = (r.height * (v.s - 1)) / 2;
    this.view = { s: v.s, tx: Math.max(-mx, Math.min(mx, v.tx)), ty: Math.max(-my, Math.min(my, v.ty)) };
    this.cdr.markForCheck();
  }

  step(f: number) { this.set(zoomAt(this.view, this.view.s * f, 0, 0)); }
  reset() { this.set({ s: 1, tx: 0, ty: 0 }); }

  onWheel(e: WheelEvent) {
    e.preventDefault();
    const p = this.rel(e.clientX, e.clientY);
    this.set(zoomAt(this.view, this.view.s * Math.exp(-e.deltaY * 0.0015), p.x, p.y));
  }
  onDbl(e: MouseEvent) {
    const p = this.rel(e.clientX, e.clientY);
    this.set(this.view.s > 1 ? { s: 1, tx: 0, ty: 0 } : zoomAt(this.view, 2.5, p.x, p.y));
  }
  onDown(e: PointerEvent) {
    try { this.stage.nativeElement.setPointerCapture(e.pointerId); } catch { }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) this.pinchDist = this.dist();
    this.last = { x: e.clientX, y: e.clientY };
    this.dragging = this.view.s > 1 || this.pointers.size === 2;
  }
  onMove(e: PointerEvent) {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      const d = this.dist(), [a, b] = [...this.pointers.values()];
      const p = this.rel((a.x + b.x) / 2, (a.y + b.y) / 2);
      if (this.pinchDist) this.set(zoomAt(this.view, this.view.s * d / this.pinchDist, p.x, p.y));
      this.pinchDist = d;
      return;
    }
    if (this.view.s > 1 && this.last) {
      this.set({ ...this.view, tx: this.view.tx + e.clientX - this.last.x, ty: this.view.ty + e.clientY - this.last.y });
      this.last = { x: e.clientX, y: e.clientY };
    }
  }
  onUp(e: PointerEvent) {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinchDist = 0;
    const rest = [...this.pointers.values()][0];
    this.last = rest ? { ...rest } : null;
    this.dragging = this.pointers.size > 0 && this.view.s > 1;
    this.cdr.markForCheck();
  }
  private dist() {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    if (e.key === '+' || e.key === '=') this.step(1.5);
    else if (e.key === '-') this.step(1 / 1.5);
    else if (e.key === '0') this.reset();
  }
}
