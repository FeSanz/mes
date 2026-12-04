import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, OnChanges, Output, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavRange, NavSeries, clampRange, extent, isFull, seriesPaths } from './chart-navigator';

const H = 28;
type Mode = 'new' | 'move' | 'l' | 'r';

/**
 * Barra de navegación bajo una gráfica de tiempo (estilo Ubidots, 2026-12-03):
 * - arrastrar la ventana: mover el periodo; arrastrar sus orillas: estirar/recortar;
 * - arrastrar fuera de la ventana: elegir un periodo nuevo; clic: centrar la ventana ahí;
 * - doble clic o "Ver todo": quitar el acercamiento.
 * Emite `rangeChange` (null = todo) mientras se arrastra, como máximo una vez por cuadro.
 */
@Component({
  selector: 'app-chart-navigator',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="nav" #box [class.dragging]="mode" (pointerdown)="down($event, 'new')" (dblclick)="reset()"
      title="Arrastra para acercar o recortar el tiempo · doble clic: ver todo">
      <svg [attr.viewBox]="'0 0 100 ' + h" preserveAspectRatio="none" aria-hidden="true">
        <ng-container *ngFor="let p of paths">
          <path [attr.d]="p.area" [attr.fill]="p.color" fill-opacity="0.18"></path>
          <path [attr.d]="p.line" fill="none" [attr.stroke]="p.color" stroke-width="1.6" stroke-opacity="0.95" vector-effect="non-scaling-stroke"></path>
        </ng-container>
      </svg>
      <ng-container *ngIf="ext">
        <div class="shade" [style.left.%]="0" [style.width.%]="left"></div>
        <div class="shade" [style.left.%]="right" [style.width.%]="100 - right"></div>
        <div class="win" [class.full]="!zoomed" [style.left.%]="left" [style.width.%]="right - left" (pointerdown)="down($event, 'move')">
          <span class="grip l" (pointerdown)="down($event, 'l')"><i></i></span>
          <span class="grip r" (pointerdown)="down($event, 'r')"><i></i></span>
        </div>
        <button type="button" class="nav-reset" [class.at-left]="left + right > 100" *ngIf="zoomed && !mode" (pointerdown)="$event.stopPropagation()" (click)="reset()">
          {{ cur.min | date: fmt }} – {{ cur.max | date: fmt }} · Ver todo
        </button>
      </ng-container>
    </div>
  `,
  styles: [`
    :host { display: block; flex: 0 0 auto; padding-top: 8px; }
    /* Marco propio (2026-12-04): que no se confunda con la gráfica cuando esta es baja */
    .nav { position: relative; height: ${H}px; border-radius: 6px; overflow: hidden; touch-action: none; user-select: none; cursor: crosshair;
      box-sizing: border-box; border: 1px solid color-mix(in srgb, var(--wa-muted, #888) 40%, transparent);
      background: repeating-linear-gradient(90deg, transparent 0 24px, color-mix(in srgb, var(--wa-muted, #888) 10%, transparent) 24px 25px),
        color-mix(in srgb, var(--wa-muted, #888) 12%, transparent);
      box-shadow: inset 0 1px 3px rgba(0, 0, 0, .18); }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    .shade { position: absolute; top: 0; bottom: 0; background: color-mix(in srgb, var(--wa-text, #000) 22%, transparent); pointer-events: none; }
    .win { position: absolute; top: 0; bottom: 0; cursor: grab; box-sizing: border-box;
      border: 1px solid color-mix(in srgb, var(--ion-color-primary) 75%, transparent);
      background: color-mix(in srgb, var(--ion-color-primary) 10%, transparent); border-radius: 6px; }
    .win.full { border-color: color-mix(in srgb, var(--wa-muted, #888) 35%, transparent); background: transparent; cursor: crosshair; }
    .dragging .win { cursor: grabbing; }
    .grip { position: absolute; top: 0; bottom: 0; width: 12px; cursor: ew-resize; display: flex; align-items: center; justify-content: center; }
    .grip.l { left: -6px; } .grip.r { right: -6px; }
    .grip i { width: 5px; height: 14px; border-radius: 3px; background: var(--ion-color-primary); box-shadow: 0 1px 3px rgba(0,0,0,.3); }
    .nav-reset { position: absolute; top: 3px; right: 4px; border: 0; border-radius: 10px; padding: 1px 8px; font: inherit; font-size: 10px; line-height: 16px;
      cursor: pointer; color: var(--wa-text, var(--ion-text-color)); background: color-mix(in srgb, var(--wa-bg, var(--ion-background-color, #fff)) 82%, transparent);
      box-shadow: 0 1px 3px rgba(0,0,0,.2); }
    .nav-reset.at-left { right: auto; left: 4px; }
    .nav-reset:hover { color: var(--ion-color-primary); }
  `],
})
export class ChartNavigatorComponent implements OnChanges {
  @Input() series: NavSeries[] | null = [];
  /** Cambia cuando cambian los datos (las series se modifican en su lugar). */
  @Input() version = 0;
  /** Ventana actual de la gráfica (null = todo). */
  @Input() range: NavRange | null = null;
  @Output() rangeChange = new EventEmitter<NavRange | null>();
  @ViewChild('box', { static: true }) box!: ElementRef<HTMLElement>;

  private cdr = inject(ChangeDetectorRef);
  readonly h = H;
  paths: { color: string; line: string; area: string }[] = [];
  ext: { x0: number; x1: number } | null = null;
  cur: NavRange = { min: 0, max: 0 };
  mode: Mode | null = null;
  private start = { px: 0, range: { min: 0, max: 0 }, moved: false };
  private frame = 0;

  get left(): number { return this.pct(this.cur.min); }
  get right(): number { return this.pct(this.cur.max); }
  get zoomed(): boolean { return !!this.ext && !isFull(this.cur, this.ext.x0, this.ext.x1); }
  /** Formato de las fechas según lo que abarca la serie. */
  get fmt(): string { return this.ext && this.ext.x1 - this.ext.x0 > 36 * 3600e3 ? 'dd/MM HH:mm' : 'HH:mm'; }

  ngOnChanges() {
    const e = extent(this.series);
    this.ext = e ? { x0: e.x0, x1: e.x1 } : null;
    this.paths = seriesPaths(this.series, H);
    if (!this.mode && this.ext) {
      this.cur = this.range ? clampRange(this.range, this.ext.x0, this.ext.x1, this.minSpan) : { min: this.ext.x0, max: this.ext.x1 };
    }
  }

  private get minSpan(): number { return this.ext ? Math.max((this.ext.x1 - this.ext.x0) / 200, 30_000) : 0; }
  private pct(x: number): number {
    if (!this.ext) return 0;
    const span = this.ext.x1 - this.ext.x0 || 1;
    return Math.max(0, Math.min(100, ((x - this.ext.x0) / span) * 100));
  }
  private timeAt(clientX: number): number {
    const r = this.box.nativeElement.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (clientX - r.left) / (r.width || 1)));
    return this.ext!.x0 + f * (this.ext!.x1 - this.ext!.x0);
  }

  down(ev: PointerEvent, mode: Mode) {
    if (!this.ext || ev.button !== 0) return;
    ev.stopPropagation();
    ev.preventDefault();
    // sin acercamiento la ventana cubre todo: arrastrar sobre ella elige un periodo nuevo
    this.mode = mode === 'move' && !this.zoomed ? 'new' : mode;
    this.start = { px: ev.clientX, range: { ...this.cur }, moved: false };
    const el = this.box.nativeElement;
    el.setPointerCapture?.(ev.pointerId);
    const move = (e: PointerEvent) => this.drag(e);
    const up = (e: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      this.finish(e);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    this.cdr.markForCheck();
  }

  private drag(e: PointerEvent) {
    if (!this.mode || !this.ext) return;
    if (Math.abs(e.clientX - this.start.px) > 3) this.start.moved = true;
    if (!this.start.moved) return;
    const { x0, x1 } = this.ext;
    const s = this.start.range;
    const t = this.timeAt(e.clientX), t0 = this.timeAt(this.start.px);
    let r: NavRange;
    switch (this.mode) {
      case 'move': r = clampRange({ min: s.min + (t - t0), max: s.max + (t - t0) }, x0, x1, this.minSpan); break;
      case 'l': r = clampRange({ min: Math.min(t, s.max - this.minSpan), max: s.max }, x0, x1, this.minSpan); break;
      case 'r': r = clampRange({ min: s.min, max: Math.max(t, s.min + this.minSpan) }, x0, x1, this.minSpan); break;
      default: r = clampRange({ min: Math.min(t, t0), max: Math.max(t, t0) }, x0, x1, this.minSpan);
    }
    this.cur = r;
    this.emitSoon();
    this.cdr.markForCheck();
  }

  private finish(e: PointerEvent) {
    const wasClick = !this.start.moved;
    const mode = this.mode;
    this.mode = null;
    if (wasClick && mode === 'new' && this.ext) {
      // clic fuera de la ventana: la centra ahí con el mismo ancho
      const w = this.cur.max - this.cur.min, t = this.timeAt(e.clientX);
      if (this.zoomed) this.cur = clampRange({ min: t - w / 2, max: t + w / 2 }, this.ext.x0, this.ext.x1, this.minSpan);
    }
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.emit();
    this.cdr.markForCheck();
  }

  reset() {
    if (!this.ext) return;
    this.cur = { min: this.ext.x0, max: this.ext.x1 };
    this.emit();
    this.cdr.markForCheck();
  }

  private emitSoon() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => { this.frame = 0; this.emit(); });
  }

  private emit() {
    this.rangeChange.emit(this.zoomed ? { ...this.cur } : null);
  }
}
