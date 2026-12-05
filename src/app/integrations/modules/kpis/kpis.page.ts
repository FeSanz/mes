import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline, buildOutline, businessOutline, calendarOutline, checkmarkCircleOutline, constructOutline, hourglassOutline, menuOutline,
  pulseOutline, refreshOutline, speedometerOutline, stopwatchOutline, timeOutline, warningOutline, hardwareChipOutline,
} from 'ionicons/icons';
import { ToggleMenu } from 'src/app/models/design';
import { ApiService } from 'src/app/services/api.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';
import { KPI_PERIODS, KpiPeriodId, bucketLabel, fmtDuration, fmtPct, levelColor, periodRange } from './kpi-format';

interface Machine { machine_id: number; name: string; code: string; status: string | null; [k: string]: any }

/**
 * KPIs de paros (rediseño 2026-12-05): plantilla fija. Organización, periodo y máquinas arriba; después
 * disponibilidad y OEE, tiempos (MTBF, MTTR, MTTA), tendencia, fallas, áreas, línea de tiempo y tabla por máquina.
 * Todo sale de `GET /kpis/summary` (definiciones en `iot-services-rd/lib/kpis.js`).
 */
@Component({
  selector: 'app-kpis',
  templateUrl: './kpis.page.html',
  styleUrls: ['./kpis.page.scss'],
  standalone: true,
  imports: [ThemeToggleComponent, CommonModule, FormsModule, IonContent, IonHeader, IonTitle, IonToolbar, IonMenuButton, IonButton, IonButtons, IonIcon],
})
export class KpisPage {
  protected readonly ToggleMenu = ToggleMenu;
  readonly periods = KPI_PERIODS;
  readonly fmtDuration = fmtDuration;
  readonly fmtPct = fmtPct;
  readonly levelColor = levelColor;

  organizations: any[] = [];
  orgId: number | null = null;
  period: KpiPeriodId = '7d';
  from = '';
  to = '';

  /** Máquinas de la organización (para elegir) y las elegidas (vacío = todas). */
  allMachines: Machine[] = [];
  picked = new Set<number>();

  loading = false;
  error = '';
  data: any = null;
  failureMode: 'minutes' | 'count' = 'minutes';
  updatedAt: Date | null = null;

  private wsSub: { unsubscribe: () => void } | null = null;
  private reloadTimer: any = null;
  private seq = 0;

  constructor(private api: ApiService, private ws: WebSocketService, public permissions: PermissionsService, private cd: ChangeDetectorRef) {
    addIcons({
      alertCircleOutline, buildOutline, businessOutline, calendarOutline, checkmarkCircleOutline, constructOutline, hourglassOutline, menuOutline,
      pulseOutline, refreshOutline, speedometerOutline, stopwatchOutline, timeOutline, warningOutline, hardwareChipOutline,
    });
  }

  // ---------------------------------------------------------------- ciclo de vida
  ionViewDidEnter() {
    let user: any = {};
    try { user = JSON.parse(String(localStorage.getItem('userData'))) || {}; } catch { /* sin sesión */ }
    this.organizations = user?.Company?.Organizations || [];
    let saved: any = null;
    try { saved = JSON.parse(localStorage.getItem('organizationSelected') || 'null'); } catch { /* nada guardado */ }
    const id = Number(saved?.OrganizationId);
    this.orgId = this.organizations.some(o => Number(o.OrganizationId) === id) ? id : Number(this.organizations[0]?.OrganizationId) || null;
    try {
      const f = JSON.parse(localStorage.getItem('kpiFilters') || '{}');
      if (KPI_PERIODS.some(p => p.id === f.period)) this.period = f.period;
      this.from = f.from || ''; this.to = f.to || '';
    } catch { /* filtros por defecto */ }
    if (!this.from || !this.to) {
      const d = new Date(), p = (n: number) => String(n).padStart(2, '0');
      const iso = (x: Date) => `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
      this.to = iso(d); this.from = iso(new Date(d.getTime() - 6 * 86400000));
    }
    this.onOrg(false);
  }

  ionViewWillLeave() {
    this.wsSub?.unsubscribe();
    this.wsSub = null;
    clearTimeout(this.reloadTimer);
  }

  // ---------------------------------------------------------------- filtros
  onOrg(save = true) {
    const org = this.organizations.find(o => Number(o.OrganizationId) === Number(this.orgId));
    if (save && org) localStorage.setItem('organizationSelected', JSON.stringify(org));
    this.picked = new Set(this.savedMachines());
    this.allMachines = [];
    this.data = null;
    this.subscribe();
    this.load();
  }

  setPeriod(id: KpiPeriodId) { this.period = id; this.saveFilters(); this.load(); }
  onDates() { if (this.from && this.to) { this.saveFilters(); this.load(); } }
  private saveFilters() { localStorage.setItem('kpiFilters', JSON.stringify({ period: this.period, from: this.from, to: this.to })); }

  private savedMachines(): number[] {
    try { return (JSON.parse(localStorage.getItem('kpiMachines') || '{}')[String(this.orgId)] || []).map(Number); } catch { return []; }
  }
  private saveMachines() {
    let all: any = {};
    try { all = JSON.parse(localStorage.getItem('kpiMachines') || '{}'); } catch { all = {}; }
    all[String(this.orgId)] = [...this.picked];
    localStorage.setItem('kpiMachines', JSON.stringify(all));
  }
  isPicked(id: number) { return this.picked.has(id); }
  toggleMachine(id: number) {
    const next = new Set(this.picked);
    next.has(id) ? next.delete(id) : next.add(id);
    if (next.size === this.allMachines.length) next.clear();   // todas = sin filtro
    this.picked = next;
    this.saveMachines();
    this.load();
  }
  allPicked() { this.picked = new Set(); this.saveMachines(); this.load(); }
  onlyMachine(id: number) { this.picked = this.picked.size === 1 && this.picked.has(id) ? new Set() : new Set([id]); this.saveMachines(); this.load(); }

  // ---------------------------------------------------------------- datos
  get range() { return periodRange(this.period, new Date(), this.from, this.to); }

  async load() {
    if (!this.orgId) return;
    const my = ++this.seq;
    this.loading = true;
    this.error = '';
    const { start, end } = this.range;
    const q = new URLSearchParams({ organization: String(this.orgId), start: start.toISOString(), end: end.toISOString(), tz: String(new Date().getTimezoneOffset()) });
    // La lista de máquinas sale de la misma consulta sin filtro (una sola vez por organización)
    const [all, sel] = await Promise.all([
      this.allMachines.length ? null : this.api.GetRequestRenderQuiet('kpis/summary?' + q.toString()),
      this.picked.size ? this.api.GetRequestRenderQuiet('kpis/summary?' + q.toString() + '&machines=' + [...this.picked].join(',')) : null,
    ]);
    if (my !== this.seq) return;
    const main = this.picked.size ? sel : (all ?? await this.api.GetRequestRenderQuiet('kpis/summary?' + q.toString()));
    if (my !== this.seq) return;
    if (all?.status === 200 && !all.data?.errorsExistFlag) {
      this.allMachines = [...(all.data.machines || [])].sort((a: Machine, b: Machine) => a.name.localeCompare(b.name));
      // quita del filtro lo que ya no existe
      const ids = new Set(this.allMachines.map(m => m.machine_id));
      const kept = [...this.picked].filter(id => ids.has(id));
      if (kept.length !== this.picked.size) { this.picked = new Set(kept); this.saveMachines(); }
    }
    this.loading = false;
    if (main?.status === 200 && !main.data?.errorsExistFlag) {
      this.data = main.data;
      this.updatedAt = new Date();
    } else {
      this.data = null;
      this.error = main?.data?.message || 'No se pudieron cargar los indicadores';
    }
    this.cd.detectChanges();
  }

  /** Un paro nuevo o reparado cambia los números: se recarga (agrupando avisos seguidos). */
  private subscribe() {
    this.wsSub?.unsubscribe();
    this.wsSub = null;
    if (!this.orgId) return;
    this.ws.SuscribeById({ organization_id: this.orgId }, 'alerts', () => {
      clearTimeout(this.reloadTimer);
      this.reloadTimer = setTimeout(() => this.load(), 1200);
    }).then(sub => (this.wsSub = sub)).catch(() => { /* sin tiempo real: queda el botón de actualizar */ });
  }

  // ---------------------------------------------------------------- vista
  get total(): any { return this.data?.total || null; }
  get machines(): Machine[] { return this.data?.machines || []; }
  /** Con muchas máquinas la tabla enseña primero las peores (ya vienen ordenadas) y la línea de tiempo solo las que pararon. */
  showAll = false;
  readonly maxRows = 12;
  get tableMachines(): Machine[] { return this.showAll ? this.machines : this.machines.slice(0, this.maxRows); }
  get timelineMachines(): Machine[] {
    if (this.machines.length <= this.maxRows) return this.machines;
    const withStops = this.machines.filter(m => (m['timeline'] || []).length);
    return withStops.length ? withStops : this.machines.slice(0, this.maxRows);
  }
  get hasStops(): boolean { return !!this.total && (this.total.stops > 0 || this.total.unplanned_down_min > 0 || this.total.planned_down_min > 0); }

  /** Anillo: longitud del arco para un valor 0–1 (radio 42). */
  ring(v: number | null | undefined): string {
    const c = 2 * Math.PI * 42;
    const k = Math.max(0, Math.min(1, v ?? 0));
    return `${k * c} ${c}`;
  }

  get failures(): any[] {
    const list = [...(this.data?.failures || [])];
    const key = this.failureMode;
    list.sort((a, b) => b[key] - a[key]);
    const top = list.slice(0, 8);
    const max = Math.max(1, ...top.map(x => x[key]));
    const sum = list.reduce((a, x) => a + x[key], 0) || 1;
    let acc = 0;
    return top.map(x => { acc += x[key]; return { ...x, w: (x[key] / max) * 100, cum: acc / sum }; });
  }
  get areas(): any[] {
    const list = this.data?.areas || [];
    const sum = list.reduce((a: number, x: any) => a + x.minutes, 0) || 1;
    return list.map((x: any) => ({ ...x, w: (x.minutes / sum) * 100 }));
  }
  readonly areaColors = ['#3b82f6', '#f59e0b', '#8b5cf6', '#14b8a6', '#ef4444', '#64748b', '#ec4899'];

  /** Tendencia: barras de paro por lapso (no programado + programado) y línea de disponibilidad. */
  get trend() {
    const t: any[] = this.data?.trend || [];
    if (!t.length) return null;
    const W = 1000, H = 220, padL = 4, padR = 4, top = 14, base = H - 26;
    const step = (W - padL - padR) / t.length;
    const bw = Math.max(2, Math.min(34, step * 0.62));
    const maxDown = Math.max(1, ...t.map(x => x.down_min + x.planned_min));
    const minA = Math.min(1, ...t.map(x => x.availability ?? 1));
    const lo = Math.max(0, Math.min(0.9, Math.floor(minA * 10) / 10 - 0.05));   // la línea usa el alto disponible
    const y = (a: number) => top + (1 - (a - lo) / (1 - lo)) * (base - top);
    const every = Math.max(1, Math.ceil(t.length / 14));
    const bars = t.map((x, i) => {
      const cx = padL + step * i + step / 2;
      const hu = (x.down_min / maxDown) * (base - top) * 0.92, hp = (x.planned_min / maxDown) * (base - top) * 0.92;
      return {
        x: cx - bw / 2, cx, w: bw, hu, hp, yu: base - hu, yp: base - hu - hp, ya: x.availability == null ? null : y(x.availability),
        label: i % every === 0 ? bucketLabel(x.t, this.data.period.bucket) : '',
        tip: `${bucketLabel(x.t, this.data.period.bucket)} · ${fmtPct(x.availability)} · paro ${fmtDuration(x.down_min)}` + (x.planned_min ? ` · programado ${fmtDuration(x.planned_min)}` : '') + (x.stops ? ` · ${x.stops} paro${x.stops === 1 ? '' : 's'}` : ''),
      };
    });
    const line = bars.filter(b => b.ya !== null).map((b, i) => `${i ? 'L' : 'M'}${b.cx.toFixed(1)} ${b.ya!.toFixed(1)}`).join(' ');
    return { W, H, base, bars, line, lo: fmtPct(lo), maxDown: fmtDuration(maxDown) };
  }

  /** Línea de tiempo: posición de cada paro en % del periodo. */
  segments(m: Machine): any[] {
    const s0 = new Date(this.data.period.start).getTime(), e0 = new Date(this.data.period.end).getTime(), span = Math.max(1, e0 - s0);
    return (m['timeline'] || []).map((x: any) => {
      const s = new Date(x.s).getTime(), e = new Date(x.e).getTime();
      return {
        left: ((s - s0) / span) * 100, width: Math.max(0.25, ((e - s) / span) * 100), k: x.k,
        tip: `${x.name || 'Paro'} · ${fmtDuration((e - s) / 60000)} · ${new Date(x.s).toLocaleString('es-MX', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` + (x.open ? ' · abierto' : ''),
      };
    });
  }
  get axis(): string[] {
    if (!this.data) return [];
    const s = new Date(this.data.period.start), e = new Date(this.data.period.end);
    const long = e.getTime() - s.getTime() > 36 * 3600000;
    const f = (d: Date) => long ? d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }) : d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    return [0, 0.25, 0.5, 0.75, 1].map(k => f(new Date(s.getTime() + (e.getTime() - s.getTime()) * k)));
  }
  isDown(m: Machine): boolean { return String(m.status || '').toLowerCase() === 'downtime'; }
  get periodText(): string {
    if (!this.data) return '';
    const o: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' };
    return new Date(this.data.period.start).toLocaleString('es-MX', o) + ' → ' + new Date(this.data.period.end).toLocaleString('es-MX', o);
  }
  trackId(_: number, m: Machine) { return m.machine_id; }
}
