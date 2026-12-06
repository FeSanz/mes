import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, ViewChild, inject } from '@angular/core';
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
        <div class="hg-grid" [class.picking]="picked.size > 0" [class.no-pick]="!selectable" [appWidgetTip]="tip" [style.grid-template-rows]="'auto repeat(' + grid.rows.length + ', minmax(0, 1fr))'"
          (mouseleave)="hover = null">
          <span class="hg-corner"></span>
          <span class="hg-hour" *ngFor="let h of hours" [class.sel]="hourOn(h)" (click)="pickHour(h)" [title]="selectable ? 'Elegir las ' + h + ':00 de todos los días' : ''">{{ h % 3 === 0 ? h : '' }}</span>
          <ng-container *ngFor="let r of grid.rows; trackBy: trackRow">
            <span class="hg-day" [class.today]="r.key === todayKey" [class.sel]="dayOn(r)" (click)="pickDay(r)" [title]="selectable ? 'Elegir todo el día' : ''">{{ r.label }}</span>
            <i *ngFor="let c of r.cells; trackBy: trackCell; let ci = index" class="hg-cell" [class.none]="c.value === null && !c.future"
              [class.future]="c.future" [class.on]="hover?.cell === c" [class.sel]="picked.has(r.key + '|' + c.hour)" (click)="pick(r, c, $event)"
              [style.background]="c.color" [style.color]="c.color ? text(c.color) : null"
              (mouseenter)="hover = { row: r, cell: c }">{{ c.value !== null && data['showValues'] === 'Y' ? (c.value | number: numberFormat) : '' }}<span
                class="hg-pin" *ngIf="picked.has(r.key + '|' + c.hour)" [class.below]="r === grid.rows[0]" [class.left]="ci < 3" [class.right]="ci > 20"
                [class.mini]="picked.size > 8"><small>{{ r.date | date: 'EEE d' }} · {{ c.hour }}:00</small><b>{{ c.value === null ? 'sin datos' : (c.value | number: numberFormat) }}<em *ngIf="c.value !== null && uom"> {{ uom }}</em></b></span></i>
          </ng-container>
        </div>
        <div class="hg-foot">
          <span class="hg-info">
            <ng-container *ngIf="sel as s; else hovering">
              <button type="button" class="hg-clear" (click)="clearPick()" title="Quitar selección" aria-label="Quitar selección">✕</button>
              <ng-container *ngIf="one as o; else many">
                {{ o.row.date | date: 'EEE d MMM' }}, {{ o.cell.hour }}:00 ·
                <b>{{ o.cell.value === null ? 'sin datos' : (o.cell.value | number: numberFormat) }}</b> {{ o.cell.value !== null ? uom : '' }}
              </ng-container>
              <ng-template #many>
              <b>{{ s.n }}</b> {{ s.n === 1 ? 'hora' : 'horas' }} · Prom <b>{{ s.avg | number: numberFormat }}</b>
              · Mín <b>{{ s.min | number: numberFormat }}</b> · Máx <b>{{ s.max | number: numberFormat }}</b>
              <ng-container *ngIf="summable"> · Suma <b>{{ s.sum | number: numberFormat }}</b></ng-container> {{ uom }}
              </ng-template>
            </ng-container>
            <ng-template #hovering>
            <ng-container *ngIf="hover; else summary">
              {{ hover.row.date | date: 'EEE d MMM' }}, {{ hover.cell.hour }}:00 ·
              <b>{{ hover.cell.value === null ? (hover.cell.future ? '—' : 'sin datos') : (hover.cell.value | number: numberFormat) }}</b>
              {{ hover.cell.value !== null ? uom : '' }}
            </ng-container>
            <ng-template #summary>{{ aggLabel }}{{ sensor?.sensor_name ? ' · ' + sensor.sensor_name : '' }}{{ selectable ? ' · toca celdas para comparar' : '' }}</ng-template>
            </ng-template>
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
    .hg-cell:not(.future) { cursor: pointer; }
    .hg-cell.sel { box-shadow: 0 0 0 2px var(--wa-text, var(--ion-text-color, #111)); position: relative; z-index: 1; overflow: visible; }
    .hg-cell.sel:hover { z-index: 4; }
    /* Globo fijo de cada celda elegida: se quita al deseleccionarla */
    .hg-pin { position: absolute; left: 50%; bottom: calc(100% + 5px); transform: translateX(-50%); z-index: 3; pointer-events: none;
      display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 3px 7px; border-radius: 6px; white-space: nowrap;
      background: #1f2328; color: #fff; outline: 1px solid rgba(255,255,255,.22);
      font-size: 11px; line-height: 1.15; font-weight: 500; box-shadow: 0 2px 8px rgba(0,0,0,.28); }
    .hg-pin::after { content: ''; position: absolute; top: 100%; left: 50%; margin-left: -4px; border: 4px solid transparent; border-top-color: #1f2328; }
    .hg-pin small { font-size: 9.5px; opacity: .75; text-transform: capitalize; }
    .hg-pin b { font-weight: 700; } .hg-pin em { font-style: normal; font-weight: 500; opacity: .8; }
    .hg-pin.mini small { display: none; }
    .hg-pin.below { bottom: auto; top: calc(100% + 5px); }
    .hg-pin.below::after { top: auto; bottom: 100%; border-top-color: transparent; border-bottom-color: #1f2328; }
    .hg-pin.left { left: 0; transform: none; } .hg-pin.left::after { left: 8px; margin-left: 0; }
    .hg-pin.right { left: auto; right: 0; transform: none; } .hg-pin.right::after { left: auto; right: 8px; }
    .hg-grid.no-pick .hg-cell, .hg-grid.no-pick .hg-hour, .hg-grid.no-pick .hg-day { cursor: default; }
    .hg-grid.picking .hg-cell:not(.sel):not(.on) { opacity: .45; }
    .hg-hour, .hg-day { cursor: pointer; border-radius: 3px; }
    .hg-hour.sel, .hg-day.sel { color: var(--wa-text, var(--ion-text-color)); font-weight: 800; }
    .hg-clear { border: 0; background: color-mix(in srgb, var(--wa-muted, #888) 22%, transparent); color: inherit; border-radius: 50%; width: 18px; height: 18px;
      font-size: 10px; line-height: 18px; padding: 0; margin-right: 4px; cursor: pointer; }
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

  // ---- Selección de celdas (clic): se acumulan para comparar horas, días o turnos. Clic en un día o en una hora elige la fila o columna.
  /** Celdas elegidas, por «día|hora» (sobrevive a la recarga en vivo). */
  picked = new Set<string>();
  /** Resumen de lo elegido (solo celdas con dato); null = nada elegido. */
  sel: { n: number; sum: number; avg: number; min: number; max: number } | null = null;
  /** Sumar solo tiene sentido si cada celda es una suma o un conteo. */
  get summable(): boolean { return ['sum', 'count'].includes(this.data?.['aggregation']); }
  private k(r: HeatRow, c: HeatCell) { return r.key + '|' + c.hour; }
  @ViewChild(WidgetTipDirective) private tipDir?: WidgetTipDirective;
  /** Con una sola celda elegida se muestra su valor (no un promedio de una). */
  one: { row: HeatRow; cell: HeatCell } | null = null;
  /** «Desactivar selección» en los ajustes del widget: el clic solo enseña el globo de la celda. */
  get selectable(): boolean { return this.data?.['noSelect'] !== 'Y'; }
  pick(r: HeatRow, c: HeatCell, ev?: MouseEvent) {
    if (c.future || this.preview) return;
    if (!this.selectable) {
      // Sin selección: su globo queda unos segundos (en pantalla táctil no hay «pasar el puntero»)
      this.hover = { row: r, cell: c };
      this.cdr.detectChanges();
      if (ev) this.tipDir?.pin(ev.clientX, ev.clientY);
      return;
    }
    // Cada celda elegida lleva su globo fijo (.hg-pin); al quitarla se va con ella
    const key = this.k(r, c);
    this.picked.has(key) ? this.picked.delete(key) : this.picked.add(key);
    this.hover = null;
    this.tipDir?.hide();
    this.summarize();
  }
  /** Todo el día: si ya está completo se quita. */
  pickDay(r: HeatRow) { this.toggleMany(r.cells.filter(c => !c.future).map(c => this.k(r, c))); }
  /** La misma hora de todos los días. */
  pickHour(h: number) { this.toggleMany(this.grid.rows.filter(r => r.cells[h] && !r.cells[h].future).map(r => this.k(r, r.cells[h]))); }
  dayOn(r: HeatRow) { const ks = r.cells.filter(c => !c.future); return ks.length > 0 && ks.every(c => this.picked.has(this.k(r, c))); }
  hourOn(h: number) { const rs = this.grid.rows.filter(r => r.cells[h] && !r.cells[h].future); return rs.length > 0 && rs.every(r => this.picked.has(r.key + '|' + h)); }
  clearPick() { this.picked.clear(); this.summarize(); }
  private toggleMany(keys: string[]) {
    if (this.preview || !keys.length || !this.selectable) return;
    const all = keys.every(x => this.picked.has(x));
    keys.forEach(x => all ? this.picked.delete(x) : this.picked.add(x));
    this.summarize();
  }
  private summarize() {
    const vals: number[] = [];
    const live = new Set<string>();
    for (const r of this.grid.rows) for (const c of r.cells) {
      const key = this.k(r, c);
      if (!this.picked.has(key)) continue;
      live.add(key);
      if (c.value !== null) vals.push(c.value);
    }
    this.picked = live;   // se descartan las que ya no están en el periodo
    this.one = null;
    if (live.size === 1) for (const r of this.grid.rows) for (const c of r.cells) if (live.has(this.k(r, c))) this.one = { row: r, cell: c };
    const sum = vals.reduce((a, b) => a + b, 0);
    this.sel = live.size ? { n: vals.length, sum, avg: vals.length ? sum / vals.length : 0, min: vals.length ? Math.min(...vals) : 0, max: vals.length ? Math.max(...vals) : 0 } : null;
    this.cdr.markForCheck();
  }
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
    if (ch['data'] && !this.selectable && this.picked.size) this.clearPick();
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
    this.summarize();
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
