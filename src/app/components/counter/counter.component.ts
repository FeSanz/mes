import {
  AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Input, NgZone,
  OnDestroy, OnInit, Output, inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from 'src/app/widgets/widget-shell/widget-shell.component';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { rangeFromOption } from 'src/app/widgets/widget-time';
import { observeSize } from 'src/app/widgets/size-observer';
import { Bucket, CountMode, cumulativeBuckets, formatCount, realtimeIncrement, sumBuckets, toBuckets } from './counter-math';
import { WidgetTip, WidgetTipDirective, tipTime } from 'src/app/widgets/widget-tip.directive';

export interface CounterData { [key: string]: any; }

const BARS = 40;
const WINDOW_LABELS: Record<string, string> = {
  last1h: 'Última hora', today: 'Hoy', last24h: 'Últimas 24 h', thisWeek: 'Esta semana',
  last7days: 'Últimos 7 días', last30days: 'Últimos 30 días', thisMonth: 'Este mes',
};
/** Ventanas de calendario: se recarga cuando cambia su inicio (medianoche, lunes, día 1). */
const CALENDAR = new Set(['today', 'thisWeek', 'thisMonth']);
const ROLLING_RELOAD_MS = 5 * 60 * 1000;

/**
 * Contador de producción: total de la ventana (hoy, esta semana...), ritmo por hora, meta opcional
 * y barras por intervalo. El total lo calcula el backend (SUM o MIN/MAX por bucket) en una sola
 * petición en lote; el tiempo real suma encima. Se ajusta al tamaño de la celda.
 *
 * Parámetros (los anteriores siguen igual): `sensors[0]` (sensor, uom, color), columna `date_range`
 * (ventana; 'current'/'custom' de la versión anterior se leen como 'today') y opcionales nuevos:
 * `countMode` ('sum' | 'cumulative' | 'count'), `goal`, `decimals`, `showRate`, `showBars`.
 */
@Component({
  selector: 'app-counter',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent, WidgetTipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [title]="data['name']" [color]="data['color']" [borderFlag]="data['borderFlag']"
      [loading]="loading" [error]="error" [showActions]="!preview"
      [footer]="lastTime && size !== 'xs' ? 'Última lectura: ' + (lastTime | date: 'hh:mm a dd/MM') : null"
      (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])" (remove)="remove.emit(data['dashboard_id'])">
      <div [class]="'ct ct-' + size" [style.--ct-color]="color" [appWidgetTip]="tip">
        <div class="ct-head" *ngIf="size !== 'xs'">{{ windowLabel }}<span *ngIf="sensorName"> · {{ sensorName }}</span></div>
        <div class="ct-main">
          <span class="ct-value" [style.font-size.px]="fontPx">{{ valueText }}</span>
          <span class="ct-uom" *ngIf="uom">{{ uom }}</span>
        </div>
        <div class="ct-meta" *ngIf="size !== 'xs' && (showRate || goal)">
          <span *ngIf="showRate && rate !== null">≈ {{ rate | number: '1.0-1' }}{{ uom ? ' ' + uom : '' }}/h</span>
          <span *ngIf="goal">{{ progress | number: '1.0-0' }}% de {{ goal | number: '1.0-0' }}</span>
        </div>
        <div class="ct-goal" *ngIf="goal && size !== 'xs'" role="progressbar" [attr.aria-valuenow]="progress" aria-valuemin="0" aria-valuemax="100">
          <div class="ct-goal-fill" [style.width.%]="progress > 100 ? 100 : progress" [class.done]="progress >= 100"></div>
        </div>
        <svg class="ct-bars" *ngIf="showBars && size === 'lg' && bars.length > 1" [attr.viewBox]="'0 0 ' + bars.length * 10 + ' 40'"
          preserveAspectRatio="none" aria-hidden="true">
          <rect *ngFor="let b of barRects; let i = index" [attr.x]="i * 10 + 1.5" [attr.y]="40 - b" width="7" [attr.height]="b" rx="1.5"></rect>
        </svg>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .ct { flex: 1; width: 100%; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 6px; --ct-color: #198bfd; overflow: hidden; }
    .ct-head { color: var(--wa-muted, var(--ion-color-medium)); font-size: 13px; font-weight: 600; text-align: center;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    .ct-main { display: flex; align-items: baseline; gap: 6px; max-width: 100%; }
    .ct-value { font-weight: 800; line-height: 1; color: var(--ct-color); font-variant-numeric: tabular-nums; letter-spacing: -.02em;
      white-space: nowrap; }
    .ct-uom { font-size: 15px; font-weight: 600; color: var(--wa-muted, var(--ion-color-medium)); }
    .ct-meta { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; font-size: 13px;
      color: var(--wa-muted, var(--ion-color-medium)); }
    .ct-goal { width: min(100%, 320px); height: 6px; border-radius: 3px; background: rgba(127,127,127,.18); overflow: hidden; }
    .ct-goal-fill { height: 100%; background: var(--ct-color); border-radius: 3px; transition: width .4s; }
    .ct-goal-fill.done { background: var(--ion-color-success, #2dd36f); }
    .ct-bars { width: 100%; height: 56px; margin-top: 4px; flex-shrink: 0; }
    .ct-bars rect { fill: var(--ct-color); opacity: .55; }
    .ct-bars rect:last-child { opacity: 1; }
    .ct-xs { flex-direction: row; gap: 8px; }
  `],
})
export class CounterComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() data: CounterData = {};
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
  private timer: any = null;

  loading = true;
  error: string | null = null;
  total = 0;
  bars: Bucket[] = [];
  barRects: number[] = [];
  lastTime: string | null = null;
  rate: number | null = null;

  windowKey = 'today';
  windowLabel = '';
  mode: CountMode = 'sum';
  goal = 0;
  decimals = 0;
  showRate = true;
  showBars = true;
  color = '#198bfd';
  uom = '';
  sensorName = '';

  size: 'xs' | 'sm' | 'md' | 'lg' = 'md';
  fontPx = 48;
  valueText = '0';
  exactText = '0';
  private width = 300;
  private start = new Date();
  private bucketMs = 0;
  private lastRaw: number | null = null;
  private loadedAt = 0;
  private loadToken = 0;

  get progress(): number { return this.goal > 0 ? (this.total / this.goal) * 100 : 0; }
  /** Globo al pasar el puntero: total exacto, ritmo, meta y hora de la última lectura. */
  get tip(): WidgetTip | null {
    if (this.loading || this.error) return null;
    const u = this.uom ? ' ' + this.uom : '';
    return {
      title: this.sensorName || this.data?.['name'], color: this.color,
      rows: [
        [this.windowLabel || 'Total', this.exactText + u],
        this.rate !== null && this.rate !== undefined ? ['Ritmo', Math.round(Number(this.rate) * 10) / 10 + u + '/h'] : null,
        this.goal ? ['Meta', Math.round(this.progress) + ' % de ' + this.goal.toLocaleString('es-MX') + u] : null,
        ['Lectura', tipTime(this.lastTime)],
      ],
    };
  }

  private get sensor(): any { return this.data?.['sensors']?.[0]; }

  ngOnInit() {
    const d = this.data || {};
    this.windowKey = WINDOW_LABELS[d['dateRange']] ? d['dateRange'] : 'today';
    this.windowLabel = WINDOW_LABELS[this.windowKey];
    this.mode = d['countMode'] === 'cumulative' || d['countMode'] === 'count' ? d['countMode'] : 'sum';
    this.goal = Math.max(0, Number(d['goal']) || 0);
    this.decimals = Math.min(3, Math.max(0, Number(d['decimals']) || 0));
    this.showRate = d['showRate'] !== 'N';
    this.showBars = d['showBars'] !== 'N';
    this.color = /^#[0-9a-f]{3,8}$/i.test(this.sensor?.color || '') ? this.sensor.color : '#198bfd';
    this.uom = this.sensor?.uom || '';
    this.sensorName = this.sensor?.sensor_name || '';
    this.load(true);
    // Recargas periódicas fuera de la zona (no disparan detección de cambios de la página).
    this.zone.runOutsideAngular(() => { this.timer = setInterval(() => this.tick(), 60 * 1000); });
  }

  ngAfterViewInit() {
    this.stopObserving = observeSize(this.host.nativeElement, this.zone, (w, h) => this.resize(w, h));
  }

  ngOnDestroy() {
    clearInterval(this.timer);
    this.stopObserving();
  }

  private async load(subscribe: boolean) {
    const id = this.sensor?.sensor_id;
    if (id === undefined || id === null || id === '') { this.fail('Sin sensor'); return; }
    const token = ++this.loadToken;
    const { start, end } = rangeFromOption(this.windowKey);
    this.start = start;
    const s = start.toISOString(), e = end.toISOString();
    // Hora real de la última lectura (los buckets solo dan el inicio del intervalo).
    this.dataSvc.latestOne(id).then((r: any) => {
      const t = r?.items?.data?.[0]?.time;
      if (t && token === this.loadToken) { this.lastTime = t; this.cdr.markForCheck(); }
    }).catch(() => { });
    try {
      let buckets: Bucket[];
      if (this.mode === 'cumulative') {
        const [mn, mx]: any[] = await Promise.all([
          this.dataSvc.series([id], s, e, { maxPoints: BARS, aggregation: 'min' }),
          this.dataSvc.series([id], s, e, { maxPoints: BARS, aggregation: 'max' }),
        ]);
        const maxs = toBuckets(mx?.items?.[0]?.data);
        buckets = cumulativeBuckets(toBuckets(mn?.items?.[0]?.data), maxs);
        this.lastRaw = maxs.length ? maxs[maxs.length - 1].value : null;
      } else {
        const res: any = await this.dataSvc.series([id], s, e, { maxPoints: BARS, aggregation: this.mode === 'count' ? 'count' : 'sum' });
        buckets = toBuckets(res?.items?.[0]?.data);
      }
      if (token !== this.loadToken) return;
      this.bars = buckets;
      this.bucketMs = buckets.length > 1 ? buckets[1].t - buckets[0].t : 60 * 60 * 1000;
      this.total = sumBuckets(buckets);
      this.loadedAt = Date.now();
      this.error = null;
    } catch {
      if (token !== this.loadToken) return;
      this.error = 'No se pudo leer el sensor';
    }
    this.loading = false;
    this.refreshView();
    if (subscribe) this.rt.sensor(id, (msg: any) => this.onReading(msg?.data?.value, msg?.data?.time));
  }

  private onReading(raw: any, time: any) {
    const v = Number(raw);
    if (!Number.isFinite(v)) return;
    const inc = realtimeIncrement(this.mode, v, this.lastRaw);
    if (this.mode === 'cumulative') this.lastRaw = v;
    const t = time ? new Date(time).getTime() : Date.now();
    if (!Number.isFinite(t) || t < this.start.getTime()) return;
    this.total += inc;
    const last = this.bars[this.bars.length - 1];
    if (last && t < last.t + this.bucketMs) last.value += inc;
    else this.bars = [...this.bars, { t: last ? last.t + this.bucketMs * Math.max(1, Math.floor((t - last.t) / this.bucketMs)) : t, value: inc }].slice(-BARS);
    this.lastTime = new Date(t).toISOString();
    this.refreshView();
  }

  private tick() {
    const { start } = rangeFromOption(this.windowKey);
    const calendarChanged = CALENDAR.has(this.windowKey) && start.getTime() !== this.start.getTime();
    const rollingStale = !CALENDAR.has(this.windowKey) && Date.now() - this.loadedAt > ROLLING_RELOAD_MS;
    if (calendarChanged || rollingStale) this.zone.run(() => this.load(false));
    else this.zone.run(() => this.refreshView()); // el ritmo por hora cambia con el tiempo
  }

  private fail(msg: string) {
    this.loading = false;
    this.error = msg;
    this.cdr.markForCheck();
  }

  private refreshView() {
    const hours = Math.max((Date.now() - this.start.getTime()) / 3600000, 1 / 60);
    this.rate = this.total / hours;
    const maxBar = Math.max(...this.bars.map(b => b.value), 0);
    this.barRects = this.bars.map(b => (maxBar > 0 ? Math.max(1.5, (b.value / maxBar) * 38) : 1.5));
    this.exactText = new Intl.NumberFormat('es-MX', { maximumFractionDigits: this.decimals }).format(this.total);
    this.layoutText();
    this.cdr.markForCheck();
  }

  /** Tamaño de letra y formato (completo / compacto) según el ancho disponible. */
  private layoutText() {
    const avail = this.width - 24 - (this.uom ? this.uom.length * 9 + 6 : 0);
    const maxPx = this.size === 'lg' ? 96 : this.size === 'md' ? 72 : this.size === 'sm' ? 48 : 30;
    let text = this.exactText;
    // ≈ 0.6 em por carácter con cifras tabulares
    let px = Math.min(maxPx, avail / (0.6 * Math.max(text.length, 1)));
    if (px < 22) {
      text = formatCount(this.total, this.decimals, 0);
      px = Math.min(maxPx, avail / (0.6 * Math.max(text.length, 1)));
    }
    this.valueText = text;
    this.fontPx = Math.max(16, Math.floor(px));
  }

  private resize(w: number, h: number) {
    const inGrid = !!this.host.nativeElement.closest('.dashboard-grid');
    const bodyH = inGrid ? h - 64 : 300;
    const size = bodyH < 70 ? 'xs' : bodyH < 130 ? 'sm' : bodyH < 220 ? 'md' : 'lg';
    this.zone.run(() => {
      this.width = w;
      this.size = size;
      this.layoutText();
      this.cdr.markForCheck();
    });
  }
}
