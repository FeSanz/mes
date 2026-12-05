import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { rangeFromOption } from '../widget-time';
import { HeatCell, HeatGrid, HeatRow, HeatRule, buildHeatGrid, normRules, paletteGradient, textOn } from './heatgrid';
import { WidgetTip, WidgetTipDirective, tipTime } from '../widget-tip.directive';

/** Mínimo entre recargas por datos en vivo (el agregado por hora no cambia más rápido que esto). */
const LIVE_RELOAD_MS = 60_000;

/**
 * Mapa de calor día × hora (2026-12-03). Reemplaza en la galería al heatmap anterior (ApexCharts):
 * cuadrícula CSS que llena el widget sin scroll, escala de color con leyenda, días sin datos en gris
 * y detalle de la celda al pasar el cursor.
 */
@Component({
  selector: 'app-heatgrid-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent, WidgetTipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [title]="data['name']" [color]="data['color']" [borderFlag]="data['borderFlag']"
      [loading]="loading" [previewWhileLoading]="grid.rows.length > 0" [error]="error"
      [empty]="!loading && !error && grid.count === 0" emptyText="Sin lecturas en el periodo"
      [showActions]="!preview" (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])"
      (remove)="remove.emit(data['dashboard_id'])">
      <div class="hg" [class.hg-values]="data['showValues'] === 'Y'" [style.--hg-r.px]="radius">
        <div class="hg-grid" [appWidgetTip]="tip" [style.grid-template-rows]="'auto repeat(' + grid.rows.length + ', minmax(0, 1fr))'"
          (mouseleave)="hover = null">
          <span class="hg-corner"></span>
          <span class="hg-hour" *ngFor="let h of hours">{{ h % 3 === 0 ? h : '' }}</span>
          <ng-container *ngFor="let r of grid.rows; trackBy: trackRow">
            <span class="hg-day" [class.today]="r.key === todayKey">{{ r.label }}</span>
            <i *ngFor="let c of r.cells; trackBy: trackCell" class="hg-cell" [class.none]="c.value === null && !c.future"
              [class.future]="c.future" [class.on]="hover?.cell === c"
              [style.background]="c.color" [style.color]="c.color ? text(c.color) : null"
              (mouseenter)="hover = { row: r, cell: c }">{{ c.value !== null && data['showValues'] === 'Y' ? (c.value | number: numberFormat) : '' }}</i>
          </ng-container>
        </div>
        <div class="hg-foot">
          <span class="hg-info">
            <ng-container *ngIf="hover; else summary">
              {{ hover.row.date | date: 'EEE d MMM' }}, {{ hover.cell.hour }}:00 ·
              <b>{{ hover.cell.value === null ? (hover.cell.future ? '—' : 'sin datos') : (hover.cell.value | number: numberFormat) }}</b>
              {{ hover.cell.value !== null ? uom : '' }}
            </ng-container>
            <ng-template #summary>{{ aggLabel }}{{ sensor?.sensor_name ? ' · ' + sensor.sensor_name : '' }}</ng-template>
          </span>
          <span class="hg-rules" *ngIf="rules.length; else scale">
            <span *ngFor="let r of rules" [title]="r.from + ' – ' + r.to"><b [style.background]="r.color"></b>{{ r.name || (r.from + '–' + r.to) }}</span>
          </span>
          <ng-template #scale>
          <span class="hg-legend" *ngIf="grid.min !== null">
            <small>{{ grid.min | number: numberFormat }}</small><b [style.background]="gradient"></b><small>{{ grid.max | number: numberFormat }} {{ uom }}</small>
          </span>
          </ng-template>
        </div>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .hg { flex: 1; min-height: 0; height: 100%; container-type: inline-size; display: flex; flex-direction: column; gap: 6px; }
    .hg-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: auto repeat(24, minmax(0, 1fr)); gap: 2px; }
    .hg-corner { min-width: 0; }
    .hg-hour { font-size: 10px; line-height: 1; color: var(--wa-muted, var(--ion-color-medium)); text-align: left; padding-bottom: 2px; white-space: nowrap; }
    .hg-day { font-size: 11px; line-height: 1; color: var(--wa-muted, var(--ion-color-medium)); padding-right: 6px; display: flex; align-items: center;
      white-space: nowrap; text-transform: capitalize; }
    .hg-day.today { color: var(--wa-text, var(--ion-text-color)); font-weight: 700; }
    .hg-cell { min-height: 4px; border-radius: var(--hg-r, 3px); font-style: normal; font-size: 9px; font-weight: 600; display: flex;
      align-items: center; justify-content: center; overflow: hidden; cursor: default; transition: transform .12s, box-shadow .12s; }
    .hg-cell.none { background: color-mix(in srgb, var(--wa-muted, #888) 14%, transparent); }
    .hg-cell.future { background: transparent; outline: 1px dashed color-mix(in srgb, var(--wa-muted, #888) 25%, transparent); outline-offset: -1px; }
    .hg-cell.on { transform: scale(1.18); box-shadow: 0 2px 8px rgba(0,0,0,.25); position: relative; z-index: 1; }
    .hg-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 12px; min-height: 18px;
      color: var(--wa-muted, var(--ion-color-medium)); }
    .hg-info { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    .hg-info b { color: var(--wa-text, var(--ion-text-color)); }
    .hg-rules { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px 10px; font-size: 11px; color: var(--wa-muted, var(--ion-color-medium)); min-width: 0; }
    .hg-rules span { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
    .hg-rules b { width: 10px; height: 10px; border-radius: 3px; }
    .hg-legend { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
    .hg-legend b { width: 90px; height: 8px; border-radius: 4px; }
    .hg-legend small { font-size: 11px; white-space: nowrap; }
    @container (max-width: 360px) { .hg-legend b { width: 50px; } }
  `],
})
export class HeatgridWidgetComponent implements OnInit, OnChanges {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Input() fillHeight = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  private dataSvc = inject(DashboardDataService);
  private cdr = inject(ChangeDetectorRef);

  readonly hours = Array.from({ length: 24 }, (_, i) => i);
  loading = true;
  error: string | null = null;
  grid: HeatGrid = { rows: [], min: null, max: null, count: 0 };
  hover: { row: HeatRow; cell: HeatCell } | null = null;
  /** Globo de la celda bajo el puntero: día, hora y valor. */
  get tip(): WidgetTip | null {
    const h = this.hover;
    if (!h) return null;
    const d = new Date(h.row.date);
    const day = isNaN(d.getTime()) ? h.row.label : d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
    const v = h.cell.value;
    return {
      title: this.sensor?.sensor_name || this.data?.['name'], color: h.cell.color || null,
      rows: [['Día', day], ['Hora', h.cell.hour + ':00 – ' + h.cell.hour + ':59'],
        ['Valor', v === null ? (h.cell.future ? '—' : 'Sin datos') : (Math.round(v * 100) / 100) + (this.uom ? ' ' + this.uom : '')], v !== null ? ['Cálculo', this.aggLabel] : null],
    };
  }
  todayKey = '';
  private lastLoad = 0;
  private pending: any = null;
  private reqSeq = 0;

  get sensor(): any { return this.data?.['sensors']?.[0]; }
  get uom(): string { return this.sensor?.uom || ''; }
  get radius(): number { const r = Number(this.data?.['cellRadius']); return Number.isFinite(r) ? Math.max(0, Math.min(12, r)) : 3; }
  /** Reglas de color (solo con "Colores: por reglas"). */
  get rules(): HeatRule[] {
    if (this.rulesFor !== this.data) {
      this.rulesFor = this.data;
      this.rulesCache = this.data?.['colorMode'] === 'rules' ? normRules(this.data?.['rules']) : [];
    }
    return this.rulesCache;
  }
  private rulesFor: any = null;
  private rulesCache: HeatRule[] = [];
  get gradient(): string { return paletteGradient(this.data?.['palette']); }
  get numberFormat(): string {
    const d = Math.max(0, Math.min(4, Number(this.data?.['decimals'] ?? 1) || 0));
    return `1.${d}-${d}`;
  }
  get aggLabel(): string {
    return ({ avg: 'Promedio por hora', max: 'Máximo por hora', min: 'Mínimo por hora', median: 'Mediana por hora',
      sum: 'Suma por hora', count: 'Lecturas por hora' } as any)[this.data?.['aggregation'] || 'avg'] || 'Por hora';
  }
  text(bg: string) { return textOn(bg); }
  trackRow = (_: number, r: HeatRow) => r.key;
  trackCell = (_: number, c: HeatCell) => c.hour;

  ngOnInit() { this.load(); }

  ngOnChanges(ch: SimpleChanges) {
    if (ch['data'] && !ch['data'].firstChange) this.load();
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.pending));
  }

  private async load() {
    clearTimeout(this.pending);
    this.pending = null;
    const sensorId = this.sensor?.sensor_id;
    if (sensorId === undefined || sensorId === null || sensorId === '') {
      this.loading = false;
      this.cdr.markForCheck();
      return;
    }
    const seq = ++this.reqSeq;
    this.loading = true;
    this.cdr.markForCheck();
    const { start, end } = rangeFromOption(this.data?.['dateRange'] || 'last7days');
    try {
      const res = await this.dataSvc.heatmap([sensorId], start.toISOString(), end.toISOString(), this.data?.['aggregation'] || 'avg');
      if (seq !== this.reqSeq) return;
      this.grid = buildHeatGrid(res?.items?.[0]?.data, start, end,
        { palette: this.data?.['palette'], min: this.data?.['scaleMin'], max: this.data?.['scaleMax'], rules: this.rules });
      this.error = null;
    } catch {
      if (seq !== this.reqSeq) return;
      this.error = 'No se pudieron cargar los datos';
    }
    this.todayKey = this.grid.rows.length ? this.grid.rows[this.grid.rows.length - 1].key : '';
    this.lastLoad = Date.now();
    this.loading = false;
    this.hover = null;
    this.cdr.markForCheck();

    // En vivo: el agregado se vuelve a pedir como máximo una vez por minuto.
    this.rt.clear();
    this.rt.sensor(sensorId, () => {
      if (this.pending) return;
      const wait = Math.max(0, LIVE_RELOAD_MS - (Date.now() - this.lastLoad));
      this.pending = setTimeout(() => { this.pending = null; this.load(); }, wait);
    });
  }
}
