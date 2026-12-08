import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Input, NgZone, OnDestroy, OnInit, Output, inject } from '@angular/core';
import { observeSize } from '../size-observer';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowUpOutline, arrowDownOutline, removeOutline } from 'ionicons/icons';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { rangeFromOption } from '../widget-time';
import { WidgetTip, WidgetTipDirective, tipTime } from '../widget-tip.directive';

const TREND_POINTS = 60;

/**
 * Métrica: valor actual + unidad, variación contra el inicio de la ventana y mini-tendencia.
 * Unifica la idea de "Número", "Contador" y "Sparkline" con un flujo de datos simple:
 * 1 petición en lote (serie agrupada a 60 puntos + último valor) y tiempo real compartido.
 */
@Component({
  selector: 'app-metric-widget',
  standalone: true,
  imports: [CommonModule, IonIcon, WidgetShellComponent, WidgetTipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [title]="data['name']" [color]="data['color']" [borderFlag]="data['borderFlag']"
      [loading]="loading" [error]="error" [empty]="!loading && value === null" emptyText="Sin lecturas del sensor"
      [footer]="lastTime ? 'Última actualización: ' + (lastTime | date: 'hh:mm a dd/MM/yyyy') : null"
      [showActions]="!preview" (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])"
      (remove)="remove.emit(data['dashboard_id'])">
      <div [class]="'metric m-' + size + (inGrid ? ' m-grid' : '')" [appWidgetTip]="tip">
        <div class="metric-label" *ngIf="size === 'lg'">{{ sensor?.sensor_name }}</div>
        <div class="metric-value" [style.color]="sensor?.color" [style.font-size.px]="fontPx">
          {{ value | number: numberFormat }}<span class="metric-uom" *ngIf="sensor?.uom"> {{ sensor.uom }}</span>
        </div>
        <div class="metric-delta" *ngIf="size !== 'xs' && data['showDelta'] !== 'N' && delta !== null" [class.up]="delta > 0" [class.down]="delta < 0">
          <ion-icon [name]="delta > 0 ? 'arrow-up-outline' : delta < 0 ? 'arrow-down-outline' : 'remove-outline'"></ion-icon>
          {{ delta | number: numberFormat }}<span *ngIf="deltaPct !== null"> ({{ deltaPct | number: '1.0-1' }}%)</span>
          <span class="metric-window" *ngIf="size !== 'sm'">{{ windowLabel }}</span>
        </div>
        <svg *ngIf="(size === 'md' || size === 'lg') && data['showTrend'] !== 'N' && trendPath" class="metric-trend" viewBox="0 0 100 30" preserveAspectRatio="none">
          <path [attr.d]="trendArea" [attr.fill]="sensor?.color || '#198bfd'" fill-opacity="0.12"></path>
          <path [attr.d]="trendPath" fill="none" [attr.stroke]="sensor?.color || '#198bfd'" stroke-width="1.5"
            vector-effect="non-scaling-stroke"></path>
        </svg>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .metric { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; width: 100%;
      flex: 1 1 auto; min-height: 0; }
    .metric-value { white-space: nowrap; }
    .metric-label { color: var(--ion-color-medium); font-size: 13px; font-weight: 600; }
    .metric-value { font-size: clamp(28px, 6vw, 48px); font-weight: 700; line-height: 1.1; }
    .metric-uom { font-size: 0.45em; font-weight: 600; color: var(--ion-color-medium); }
    .metric-delta { display: flex; align-items: center; gap: 4px; font-size: 13px; color: var(--ion-color-medium); }
    .metric-delta.up { color: var(--ion-color-success); }
    .metric-delta.down { color: var(--ion-color-danger); }
    .metric-window { color: var(--ion-color-medium); margin-left: 4px; }
    .metric-trend { width: 100%; height: 48px; margin-top: 6px; flex: 0 0 auto; }
    /* Adaptable (2026-12-07): en la cuadrícula la tendencia ocupa lo que sobra; en celdas bajas se quitan partes. */
    .m-grid .metric-trend { flex: 1 1 0; height: auto; min-height: 14px; max-height: 72px; margin-top: 2px; }
    .m-sm, .m-xs { gap: 2px; }
    .m-xs .metric-value { line-height: 1; }
  `],
})
export class MetricWidgetComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() data: Record<string, any> = {};
  /** Modo vista previa (editor): sin menú. */
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  private dataSvc = inject(DashboardDataService);
  private cdr = inject(ChangeDetectorRef);
  private zone = inject(NgZone);
  private host = inject(ElementRef<HTMLElement>);
  private stopObserving: () => void = () => { };

  /** Qué se muestra según el alto: xs solo valor · sm + variación · md + tendencia · lg + nombre del sensor. */
  size: 'xs' | 'sm' | 'md' | 'lg' = 'lg';
  inGrid = false;
  fontPx: number | null = null;
  private box = { w: 0, h: 0 };

  loading = true;
  error: string | null = null;
  value: number | null = null;
  lastTime: string | null = null;
  baseline: number | null = null;
  points: number[] = [];

  constructor() { addIcons({ arrowUpOutline, arrowDownOutline, removeOutline }); }

  get sensor(): any { return this.data?.['sensors']?.[0]; }
  get numberFormat(): string {
    const d = Math.max(0, Math.min(6, Number(this.data?.['decimals'] ?? 1) || 0));
    return `1.${d}-${d}`;
  }
  /** Globo al pasar el puntero: valor, variación en la ventana y hora de la lectura. */
  get tip(): WidgetTip | null {
    if (this.value === null || this.value === undefined) return null;
    const n = (v: number) => String(Math.round(v * 1000) / 1000);
    const uom = this.sensor?.uom ? ' ' + this.sensor.uom : '';
    const d = this.delta;
    return {
      title: this.sensor?.sensor_name || this.data?.['name'], color: this.sensor?.color,
      rows: [
        ['Valor', n(Number(this.value)) + uom],
        d !== null && d !== undefined ? ['Variación', (d > 0 ? '+' : '') + n(d) + uom + (this.deltaPct !== null ? ' (' + n(Math.round(this.deltaPct * 10) / 10) + ' %)' : '')] : null,
        d !== null && d !== undefined ? ['Ventana', this.windowLabel] : null,
        ['Lectura', tipTime(this.lastTime)],
      ],
    };
  }

  get windowLabel(): string {
    return ({ last1h: 'última hora', today: 'hoy', last24h: '24h', last7days: '7 días' } as any)[this.data?.['windowRange']] || '';
  }
  get delta(): number | null {
    return this.value !== null && this.baseline !== null ? this.value - this.baseline : null;
  }
  get deltaPct(): number | null {
    return this.delta !== null && this.baseline ? (this.delta / Math.abs(this.baseline)) * 100 : null;
  }
  get trendPath(): string | null { return this.buildPath(false); }
  get trendArea(): string | null { return this.buildPath(true); }

  ngOnInit() { this.load(); }
  ngAfterViewInit() { this.stopObserving = observeSize(this.host.nativeElement, this.zone, (w, h) => this.resize(w, h)); }
  ngOnDestroy() { this.stopObserving(); }

  /** Fuera de la cuadrícula (lista anterior) se queda como siempre; dentro, se ajusta a la celda. */
  private resize(w: number, h: number) {
    if (!this.host.nativeElement.closest('.dashboard-grid')) return;
    this.box = { w, h };
    const body = h - 52;                                   // encabezado + márgenes del cuerpo
    const size = body < 58 ? 'xs' : body < 96 ? 'sm' : body < 150 ? 'md' : 'lg';
    this.zone.run(() => { this.inGrid = true; this.size = size; this.layoutText(); this.cdr.markForCheck(); });
  }
  private layoutText() {
    const { w, h } = this.box;
    if (!w || !h) { this.fontPx = null; return; }
    const body = h - 52;
    const share = this.size === 'xs' ? 0.8 : this.size === 'sm' ? 0.5 : this.size === 'md' ? 0.34 : 0.28;
    const text = (this.value === null ? '0' : String(Math.round(this.value * 100) / 100)) + (this.sensor?.uom ? '   ' : '');
    const byWidth = (w - 28) / (0.62 * Math.max(text.length, 1) + (this.sensor?.uom ? 0.45 * String(this.sensor.uom).length * 0.6 : 0));
    this.fontPx = Math.round(Math.max(16, Math.min(64, body * share, byWidth)));
  }

  private async load() {
    const sensorId = this.sensor?.sensor_id;
    if (sensorId === undefined || sensorId === null || sensorId === '') {
      this.loading = false;
      this.cdr.markForCheck();
      return;
    }
    const { start, end } = rangeFromOption(this.data?.['windowRange'] || 'last24h');
    try {
      // El número se muestra en cuanto llega el último valor; la tendencia llega después
      const seriesP = this.dataSvc.series([sensorId], start.toISOString(), end.toISOString(), { maxPoints: TREND_POINTS });
      seriesP.catch(() => { });
      const latest = await this.dataSvc.latestOne(sensorId);
      const row = latest?.items?.data?.[0];
      if (row) { this.value = Number(row.value); this.lastTime = row.time; this.layoutText(); }
      this.loading = false;
      this.cdr.markForCheck();
      const series = await seriesP.catch(() => null);   // sin tendencia no es error: el número ya está
      const pts = (series?.items?.[0]?.data || []).map((p: any) => Number(p.value)).reverse(); // viene DESC
      this.points = pts.slice(-TREND_POINTS);
      this.baseline = this.points.length ? this.points[0] : null;
    } catch (e) {
      this.error = 'No se pudieron cargar los datos';
    }
    this.loading = false;
    this.cdr.markForCheck();

    this.rt.clear();
    this.rt.sensor(sensorId, (msg) => {
      this.value = Number(msg.data.value);
      this.lastTime = msg.data.time;
      this.points = [...this.points, this.value].slice(-TREND_POINTS);
      if (this.baseline === null) this.baseline = this.value;
      this.cdr.markForCheck();
    });
  }

  private buildPath(area: boolean): string | null {
    const pts = this.points.filter(v => isFinite(v));
    if (pts.length < 2) return null;
    const min = Math.min(...pts), max = Math.max(...pts);
    const span = max - min || 1;
    const step = 100 / (pts.length - 1);
    const coords = pts.map((v, i) => `${(i * step).toFixed(2)},${(28 - ((v - min) / span) * 26).toFixed(2)}`);
    const line = 'M' + coords.join(' L');
    return area ? `${line} L100,30 L0,30 Z` : line;
  }
}
