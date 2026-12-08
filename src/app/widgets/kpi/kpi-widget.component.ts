import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, inject } from '@angular/core';
import { WIDGET_LIVE } from 'src/app/widgets/widget-live';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { ApiService } from 'src/app/services/api.service';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { WidgetTip, WidgetTipDirective } from '../widget-tip.directive';
import { KpiPeriodId, bucketLabel, fmtDuration, fmtPct, periodRange } from 'src/app/integrations/modules/kpis/kpi-format';

export type KpiId = 'availability' | 'mtbf' | 'mttr' | 'mtta' | 'stops' | 'down';

export const KPI_OPTIONS: { value: KpiId; label: string }[] = [
  { value: 'availability', label: 'Disponibilidad' }, { value: 'mtbf', label: 'MTBF (entre fallas)' }, { value: 'mttr', label: 'MTTR (reparación)' },
  { value: 'mtta', label: 'MTTA (respuesta)' }, { value: 'stops', label: 'Paros' }, { value: 'down', label: 'Tiempo de paro' },
];
export const KPI_WINDOWS: { value: KpiPeriodId; label: string }[] = [
  { value: 'today', label: 'Hoy' }, { value: '24h', label: '24 h' }, { value: '7d', label: '7 días' }, { value: '30d', label: '30 días' }, { value: 'month', label: 'Este mes' },
];

/** Valor del indicador (en su unidad base: 0–1, minutos o veces) a partir de un bloque de `/kpis/summary`. */
export function kpiValue(id: KpiId, t: any): number | null {
  if (!t) return null;
  const v = id === 'availability' ? t.availability : id === 'mtbf' ? t.mtbf_min : id === 'mttr' ? t.mttr_min : id === 'mtta' ? t.mtta_min
    : id === 'stops' ? t.stops : t.unplanned_down_min;
  return v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v);
}
/** En disponibilidad y MTBF más es mejor; en el resto, menos. */
export const kpiHigherIsBetter = (id: KpiId) => id === 'availability' || id === 'mtbf';
/** Meta en la unidad que escribe la persona (%, minutos, veces) → unidad base. */
export const kpiGoalBase = (id: KpiId, goal: any): number | null => {
  const g = Number(goal);
  if (goal === '' || goal === null || goal === undefined || !Number.isFinite(g)) return null;
  return id === 'availability' ? g / 100 : g;
};
/** 'ok' | 'warn' | 'bad' contra la meta (sin meta: disponibilidad usa 90 / 75 %; el resto queda neutro). */
export function kpiLevel(id: KpiId, value: number | null, goal: number | null): 'ok' | 'warn' | 'bad' | 'none' {
  if (value === null) return 'none';
  if (goal === null) {
    if (id !== 'availability') return 'none';
    return value >= 0.9 ? 'ok' : value >= 0.75 ? 'warn' : 'bad';
  }
  if (kpiHigherIsBetter(id)) return value >= goal ? 'ok' : value >= goal * 0.9 ? 'warn' : 'bad';
  return value <= goal ? 'ok' : value <= goal * 1.25 ? 'warn' : 'bad';
}
export function kpiFormat(id: KpiId, v: number | null): string {
  if (v === null) return '—';
  return id === 'availability' ? fmtPct(v) : id === 'stops' ? String(Math.round(v)) : fmtDuration(v);
}

const COLORS = { ok: '#16a34a', warn: '#d97706', bad: '#dc2626', none: 'var(--ion-color-primary)' };

/**
 * KPI de paros para tableros (2026-12-05): un indicador de `GET /kpis/summary` (toda la organización o una máquina),
 * con meta opcional (color por cumplimiento) y mini-tendencia por lapso.
 */
@Component({
  selector: 'app-kpi-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent, WidgetTipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [title]="data['name']" [color]="data['color']" [borderFlag]="data['borderFlag']"
      [loading]="loading" [error]="error" [empty]="!loading && !error && value === null" emptyText="Sin datos en el periodo"
      [footer]="footer" [showActions]="!preview" (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])"
      (remove)="remove.emit(data['dashboard_id'])">
      <div class="kw" [appWidgetTip]="tip">
        <div class="kw-label">{{ label }}</div>
        <div class="kw-row">
          <svg *ngIf="kpi === 'availability'" class="kw-ring" viewBox="0 0 40 40" aria-hidden="true">
            <circle class="bg" cx="20" cy="20" r="16"></circle>
            <circle class="fg" cx="20" cy="20" r="16" [attr.stroke]="color" [attr.stroke-dasharray]="ring"></circle>
          </svg>
          <div class="kw-value" [style.color]="color">{{ text }}</div>
        </div>
        <div class="kw-goal" *ngIf="goalText">Meta {{ goalText }}</div>
        <svg *ngIf="data['showTrend'] !== 'N' && bars.length > 1" class="kw-trend" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
          <rect *ngFor="let b of bars" [attr.x]="b.x" [attr.y]="30 - b.h" [attr.width]="b.w" [attr.height]="b.h" [attr.fill]="color" [attr.opacity]="b.o" rx=".6"></rect>
        </svg>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .kw { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 100%; }
    .kw-label { color: var(--ion-color-medium); font-size: 13px; font-weight: 600; text-align: center; }
    .kw-row { display: flex; align-items: center; gap: 10px; }
    .kw-value { font-size: clamp(26px, 5vw, 44px); font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .kw-ring { width: clamp(34px, 5vw, 52px); flex: none; }
    .kw-ring circle { fill: none; stroke-width: 5; }
    .kw-ring .bg { stroke: rgba(var(--ion-text-color-rgb, 0, 0, 0), .12); }
    .kw-ring .fg { stroke-linecap: round; transform: rotate(-90deg); transform-origin: 50% 50%; transition: stroke-dasharray .5s ease; }
    .kw-goal { font-size: 12px; color: var(--ion-color-medium); }
    .kw-trend { width: 100%; height: 40px; margin-top: 6px; }
  `],
})
export class KpiWidgetComponent implements OnInit, OnChanges, OnDestroy {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  private api = inject(ApiService);
  private ws = inject(WebSocketService);
  live = inject(WIDGET_LIVE, { optional: true });
  private cdr = inject(ChangeDetectorRef);

  loading = true;
  error: string | null = null;
  value: number | null = null;
  total: any = null;
  trend: any[] = [];
  bucket = 'day';
  updatedAt: Date | null = null;

  private timer: any = null;
  private reloadTimer: any = null;
  private wsSub: { unsubscribe: () => void } | null = null;
  private seq = 0;
  private key = '';

  get kpi(): KpiId { const k = this.data?.['kpi']; return KPI_OPTIONS.some(o => o.value === k) ? k : 'availability'; }
  get period(): KpiPeriodId { const p = this.data?.['windowRange']; return KPI_WINDOWS.some(o => o.value === p) ? p : '7d'; }
  get machineId(): number | null { const m = Number(this.data?.['machine_id']); return Number.isFinite(m) && m > 0 ? m : null; }
  get goal(): number | null { return kpiGoalBase(this.kpi, this.data?.['goal']); }
  get label(): string {
    const k = KPI_OPTIONS.find(o => o.value === this.kpi)!.label.replace(/\s*\(.*\)$/, '');
    return this.machineId && this.data?.['machine_name'] ? `${k} · ${this.data['machine_name']}` : k;
  }
  get text(): string { return kpiFormat(this.kpi, this.value); }
  get goalText(): string { return this.goal === null ? '' : (kpiHigherIsBetter(this.kpi) ? '≥ ' : '≤ ') + kpiFormat(this.kpi, this.goal); }
  get color(): string { return COLORS[kpiLevel(this.kpi, this.value, this.goal)]; }
  get ring(): string { const c = 2 * Math.PI * 16, v = Math.max(0, Math.min(1, this.value ?? 0)); return `${(c * v).toFixed(2)} ${c.toFixed(2)}`; }
  get footer(): string | null {
    const p = KPI_WINDOWS.find(o => o.value === this.period)!.label;
    return this.updatedAt ? (this.machineId ? p : `${p} · todas las máquinas`) : null;
  }

  /** Barras de la tendencia (valor del indicador por lapso). */
  get bars(): { x: number; w: number; h: number; o: number }[] {
    const vals = this.trend.map(t => this.kpi === 'availability' ? t.availability : this.kpi === 'stops' ? t.stops : t.down_min).map(v => (Number.isFinite(Number(v)) ? Number(v) : 0));
    if (vals.length < 2 || this.kpi === 'mtbf' || this.kpi === 'mttr' || this.kpi === 'mtta') return [];
    const max = this.kpi === 'availability' ? 1 : Math.max(...vals, 0);
    if (max <= 0) return [];
    const step = 100 / vals.length;
    return vals.map((v, i) => ({ x: +(i * step + step * 0.12).toFixed(2), w: +(step * 0.76).toFixed(2), h: Math.max(0.6, +((v / max) * 28).toFixed(2)), o: i === vals.length - 1 ? 1 : 0.55 }));
  }

  get tip(): WidgetTip | null {
    const t = this.total;
    if (!t) return null;
    const last = this.trend[this.trend.length - 1];
    return {
      title: this.label, color: this.color,
      rows: [
        ['Disponibilidad', fmtPct(t.availability)],
        ['Paros', String(t.stops ?? 0)],
        ['Tiempo de paro', fmtDuration(t.unplanned_down_min)],
        ['MTBF', fmtDuration(t.mtbf_min)],
        ['MTTR', fmtDuration(t.mttr_min)],
        this.goalText ? ['Meta', this.goalText] : null,
        last ? ['Último lapso', bucketLabel(last.t, this.bucket)] : null,
      ],
    };
  }

  ngOnInit() {
    this.key = this.configKey();
    this.load();
    if (!this.preview) {
      this.timer = setInterval(() => { if (!this.live?.paused && !document.hidden) this.load(); }, 60000);
      const org = Number(this.data?.['organization_id']);
      if (org) {
        this.ws.SuscribeById({ organization_id: org }, 'alerts', () => {
          clearTimeout(this.reloadTimer);
          this.reloadTimer = setTimeout(() => this.load(), 800);
        }, this.live).then((sub: any) => { this.wsSub = sub; }).catch(() => { /* sin tiempo real: queda el refresco por minuto */ });
      }
    }
  }
  ngOnChanges() {
    const k = this.configKey();
    if (this.key && k !== this.key) { this.key = k; this.load(); }
  }
  ngOnDestroy() {
    clearInterval(this.timer);
    clearTimeout(this.reloadTimer);
    this.wsSub?.unsubscribe();
  }
  private configKey() { return [this.data?.['organization_id'], this.kpi, this.period, this.machineId].join('|'); }

  private async load() {
    const org = Number(this.data?.['organization_id']);
    if (!org) { this.loading = false; this.error = 'Sin organización'; this.cdr.markForCheck(); return; }
    const seq = ++this.seq;
    const { start, end } = periodRange(this.period);
    const q = `kpis/summary?organization=${org}&start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`
      + `&tz=${new Date().getTimezoneOffset()}` + (this.machineId ? `&machines=${this.machineId}` : '');
    const r = await this.api.GetRequestRenderQuiet(q);
    if (seq !== this.seq) return;
    this.loading = false;
    if (!r || r.status !== 200 || r.data?.errorsExistFlag) {
      this.error = r?.data?.message || 'No se pudieron cargar los KPIs';
    } else {
      this.error = null;
      this.total = r.data.total || null;
      this.trend = r.data.trend || [];
      this.bucket = r.data.period?.bucket || 'day';
      this.value = kpiValue(this.kpi, this.total);
      this.updatedAt = new Date();
    }
    this.cdr.markForCheck();
  }
}
