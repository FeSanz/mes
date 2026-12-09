import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { menuOutline, refreshOutline, searchOutline, lockClosedOutline, businessOutline, calendarOutline, checkmarkOutline } from 'ionicons/icons';
import { ToggleMenu } from 'src/app/models/design';
import { ApiService } from 'src/app/services/api.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

type Tab = 'organizations' | 'devices' | 'sensors' | 'dashboards' | 'users' | 'tables';
type Preset = 'today' | '7d' | '30d' | '90d' | 'custom';
interface Col { key: string; label: string; kind?: 'text' | 'num' | 'bytes' | 'date'; }

/** Bytes legibles: 1,2 GB · 340 MB · 12 kB. */
export function formatBytes(n: number): string {
  const v = Number(n) || 0;
  if (v < 1000) return Math.round(v) + ' B';
  const units = ['kB', 'MB', 'GB', 'TB'];
  let x = v / 1000, i = 0;
  while (x >= 1000 && i < units.length - 1) { x /= 1000; i++; }
  return x.toLocaleString('es-MX', { maximumFractionDigits: x < 10 ? 2 : x < 100 ? 1 : 0 }) + ' ' + units[i];
}

/** Número corto: 1,2 M · 340 k. */
export function formatCount(n: number): string {
  const v = Number(n) || 0;
  if (v < 10000) return Math.round(v).toLocaleString('es-MX');
  if (v < 1e6) return (v / 1e3).toLocaleString('es-MX', { maximumFractionDigits: v < 1e5 ? 1 : 0 }) + ' k';
  return (v / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 2 }) + ' M';
}

const PALETTE = ['#2563eb', '#16a34a', '#f59e0b', '#db2777', '#7c3aed', '#0891b2', '#dc2626', '#65a30d', '#ea580c', '#475569'];
const VIEW_KEY = 'usageView';
const localYmd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shiftDays = (ymd: string, n: number) => { const d = new Date(ymd + 'T12:00:00'); d.setDate(d.getDate() + n); return localYmd(d); };

interface Bar { x: number; w: number; segs: { y: number; h: number; color: string }[]; total: number; label: string; }

/**
 * Consumo de datos (2026-12-05; tablero 2026-12-08), solo Super Administrador.
 * - Resumen y pesos: `GET admin/usage` (estimación, el servidor la guarda 30 min).
 * - Tráfico por periodo: `GET admin/usage/traffic` (lecturas por día u hora y planta; los días cerrados se guardan en el servidor).
 * - Filtros: empresa (solo la plataforma), plantas (varias) y periodo. Se recuerdan en este equipo.
 */
@Component({
  selector: 'app-usage',
  templateUrl: './usage.page.html',
  styleUrls: ['./usage.page.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [ThemeToggleComponent, CommonModule, FormsModule, IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonButton, IonIcon,
    IonMenuButton, IonSpinner],
})
export class UsagePage {
  ToggleMenu = ToggleMenu;
  fmt = formatBytes;
  cnt = formatCount;
  data: any = null;
  loading = false;
  error = '';

  // filtros
  companyId: number | null = null;
  selected = new Set<number>();          // plantas elegidas; vacío = todas
  preset: Preset = '7d';
  from = '';
  to = '';

  // tráfico
  traffic: any = null;
  trafficLoading = false;
  trafficError = '';
  private trafficSeq = 0;

  // gráfica
  readonly CW = 1000; readonly CH = 220; readonly PAD_L = 46; readonly PAD_B = 24;
  bars: Bar[] = [];
  ticks: { y: number; v: string }[] = [];
  xLabels: { x: number; t: string }[] = [];
  avgY: number | null = null;
  hover: number | null = null;

  // detalle
  tab: Tab = 'organizations';
  search = '';
  sortKey = 'bytes';
  sortDir: 1 | -1 = -1;
  limit = 50;

  readonly presets: { v: Preset; l: string }[] = [
    { v: 'today', l: 'Hoy' }, { v: '7d', l: '7 días' }, { v: '30d', l: '30 días' }, { v: '90d', l: '90 días' }, { v: 'custom', l: 'Fechas' },
  ];
  readonly tabs: { v: Tab; l: string }[] = [
    { v: 'organizations', l: 'Plantas' }, { v: 'devices', l: 'Dispositivos' }, { v: 'sensors', l: 'Sensores' },
    { v: 'dashboards', l: 'Tableros' }, { v: 'users', l: 'Usuarios' }, { v: 'tables', l: 'Tablas' },
  ];
  private readonly columns: Record<Tab, Col[]> = {
    organizations: [{ key: 'name', label: 'Planta' }, { key: 'devices', label: 'Dispositivos', kind: 'num' }, { key: 'sensors', label: 'Sensores', kind: 'num' },
      { key: 'dashboards', label: 'Tableros', kind: 'num' }, { key: 'period', label: 'En el periodo', kind: 'num' }, { key: 'readings', label: 'Lecturas', kind: 'num' },
      { key: 'last', label: 'Último dato', kind: 'date' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
    devices: [{ key: 'name', label: 'Dispositivo' }, { key: 'organization', label: 'Planta' }, { key: 'sensors', label: 'Sensores', kind: 'num' },
      { key: 'period', label: 'En el periodo', kind: 'num' }, { key: 'readings', label: 'Lecturas', kind: 'num' }, { key: 'readings_24h', label: '24 h', kind: 'num' },
      { key: 'last', label: 'Último dato', kind: 'date' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
    sensors: [{ key: 'name', label: 'Sensor' }, { key: 'machine', label: 'Dispositivo' }, { key: 'period', label: 'En el periodo', kind: 'num' },
      { key: 'readings', label: 'Lecturas', kind: 'num' }, { key: 'readings_24h', label: '24 h', kind: 'num' }, { key: 'first', label: 'Primer dato', kind: 'date' },
      { key: 'last', label: 'Último dato', kind: 'date' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
    dashboards: [{ key: 'name', label: 'Tablero' }, { key: 'organization', label: 'Planta' }, { key: 'created_by', label: 'Creó' },
      { key: 'widgets', label: 'Widgets', kind: 'num' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
    users: [{ key: 'name', label: 'Usuario' }, { key: 'role', label: 'Rol' }, { key: 'dashboards', label: 'Tableros', kind: 'num' },
      { key: 'widgets', label: 'Widgets', kind: 'num' }, { key: 'commands', label: 'Comandos', kind: 'num' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
    tables: [{ key: 'name', label: 'Tabla' }, { key: 'rows', label: 'Filas (aprox.)', kind: 'num' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
  };

  constructor(private api: ApiService, public permissions: PermissionsService, private cdr: ChangeDetectorRef) {
    addIcons({ menuOutline, refreshOutline, searchOutline, lockClosedOutline, businessOutline, calendarOutline, checkmarkOutline });
    this.restoreView();
  }

  get allowed(): boolean { return this.permissions.isSuperAdmin(); }
  get cols(): Col[] { return this.columns[this.tab]; }
  get companies(): any[] { return this.data?.companies || []; }
  get orgs(): any[] { return this.data?.organizations || []; }
  get today(): string { return localYmd(new Date()); }

  ionViewWillEnter() { if (this.allowed && !this.data) { this.load(false); this.loadTraffic(); } }

  // ---------------------------------------------------------------- carga

  private q(extra = ''): string {
    const p: string[] = [];
    if (this.companyId) p.push('company_id=' + this.companyId);
    if (extra) p.push(extra);
    return p.length ? '?' + p.join('&') : '';
  }

  async load(refresh: boolean) {
    if (this.loading) return;
    this.loading = true; this.error = '';
    const r = await this.api.GetRequestRenderQuiet('admin/usage' + this.q(refresh ? 'refresh=1' : ''));
    this.loading = false;
    if (r && r.status === 200 && r.data && !r.data.errorsExistFlag) {
      this.data = this.decorate(r.data);
      if (r.data.company_id && !this.companyId) this.companyId = r.data.company_id;
      // plantas recordadas que ya no existen
      const ids = new Set(this.orgs.map((o: any) => o.id));
      [...this.selected].forEach(id => { if (!ids.has(id)) this.selected.delete(id); });
      this.applyTraffic();
    } else this.error = r?.data?.message || 'No se pudo calcular el consumo';
    if (refresh) this.loadTraffic();
    this.cdr.markForCheck();
  }

  async loadTraffic() {
    const { from, to } = this.range();
    const seq = ++this.trafficSeq;
    this.trafficLoading = true; this.trafficError = '';
    this.cdr.markForCheck();
    const r = await this.api.GetRequestRenderQuiet('admin/usage/traffic' + this.q(`from=${from}&to=${to}&tz=${new Date().getTimezoneOffset()}`));
    if (seq !== this.trafficSeq) return;
    this.trafficLoading = false;
    if (r && r.status === 200 && r.data && !r.data.errorsExistFlag) { this.traffic = r.data; this.applyTraffic(); }
    else this.trafficError = r?.data?.message || 'No se pudo calcular el tráfico';
    this.cdr.markForCheck();
  }

  /** Nombre de planta en dispositivos y color por planta. */
  private decorate(d: any) {
    const org = new Map<number, string>((d.organizations || []).map((o: any) => [o.id, o.name]));
    (d.organizations || []).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name), 'es'))
      .forEach((o: any, i: number) => o.color = PALETTE[i % PALETTE.length]);
    (d.devices || []).forEach((m: any) => m.organization = org.get(m.organization_id) || '');
    d.tables = d.database?.tables || [];
    return d;
  }

  /** Copia los totales del periodo a plantas, dispositivos y sensores, y rehace la gráfica. */
  private applyTraffic() {
    if (!this.data) return;
    const t = this.traffic;
    const by = (list: any[]) => new Map<number, number>((list || []).map((x: any) => [x.id, x.total]));
    const o = by(t?.organizations), d = by(t?.devices), s = by(t?.sensors);
    this.data.organizations.forEach((x: any) => x.period = o.get(x.id) || 0);
    this.data.devices.forEach((x: any) => x.period = d.get(x.id) || 0);
    this.data.sensors.forEach((x: any) => x.period = s.get(x.id) || 0);
    this.buildChart();
  }

  // ---------------------------------------------------------------- filtros

  pickCompany(id: any) {
    this.companyId = Number(id) || null;
    this.selected.clear();
    this.data = null; this.traffic = null;
    this.saveView();
    this.load(false); this.loadTraffic();
  }

  isOn(id: number) { return this.selected.size === 0 || this.selected.has(id); }
  toggleOrg(id: number) {
    if (this.selected.size === 0) this.selected = new Set([id]);            // de «todas» a solo esta
    else if (this.selected.has(id)) this.selected.delete(id);
    else this.selected.add(id);
    if (this.selected.size === this.orgs.length) this.selected.clear();
    this.selected = new Set(this.selected);
    this.afterFilter();
  }
  allOrgs() { this.selected = new Set(); this.afterFilter(); }
  private afterFilter() { this.limit = 50; this.saveView(); this.buildChart(); this.cdr.markForCheck(); }

  setPreset(p: Preset) {
    this.preset = p;
    if (p === 'custom' && (!this.from || !this.to)) { this.to = this.today; this.from = shiftDays(this.today, -13); }
    this.saveView();
    this.loadTraffic();
  }
  setDates() {
    if (!this.from || !this.to) return;
    if (this.from > this.to) [this.from, this.to] = [this.to, this.from];
    if (this.to > this.today) this.to = this.today;
    if (shiftDays(this.from, 91) < this.to) this.from = shiftDays(this.to, -91);   // máx. 92 días
    this.saveView();
    this.loadTraffic();
  }

  range(): { from: string; to: string } {
    const t = this.today;
    switch (this.preset) {
      case 'today': return { from: t, to: t };
      case '30d': return { from: shiftDays(t, -29), to: t };
      case '90d': return { from: shiftDays(t, -89), to: t };
      case 'custom': return { from: this.from || shiftDays(t, -6), to: this.to || t };
      default: return { from: shiftDays(t, -6), to: t };
    }
  }

  private restoreView() {
    try {
      const v = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}');
      if (v.preset) this.preset = v.preset;
      if (v.from) this.from = v.from;
      if (v.to) this.to = v.to;
      if (Array.isArray(v.orgs)) this.selected = new Set(v.orgs.map(Number));
      if (v.company) this.companyId = Number(v.company) || null;
    } catch { }
  }
  private saveView() {
    localStorage.setItem(VIEW_KEY, JSON.stringify({ preset: this.preset, from: this.from, to: this.to, orgs: [...this.selected], company: this.companyId }));
  }

  // ---------------------------------------------------------------- vistas

  get visibleOrgs(): any[] { return this.orgs.filter((o: any) => this.isOn(o.id)); }
  private inOrgs = (orgId: any) => this.selected.size === 0 || this.selected.has(Number(orgId));

  get periodTotal(): number { return this.visibleOrgs.reduce((a, o) => a + (o.period || 0), 0); }
  get periodBytes(): number { return this.periodTotal * (this.traffic?.row_bytes || this.data?.database?.row_bytes || 0); }
  get bucketCount(): number { return this.traffic?.labels?.length || 1; }
  get perBucket(): number { return this.periodTotal / this.bucketCount; }
  get unitLabel(): string { return this.traffic?.unit === 'hour' ? 'hora' : 'día'; }
  get stored(): number { return this.visibleOrgs.reduce((a, o) => a + (o.bytes || 0), 0); }
  get storedReadings(): number { return this.visibleOrgs.reduce((a, o) => a + (o.readings || 0), 0); }
  get sensorsActive(): number { return (this.data?.sensors || []).filter((s: any) => this.inOrgs(s.organization_id) && s.period > 0).length; }
  get sensorsTotal(): number { return (this.data?.sensors || []).filter((s: any) => this.inOrgs(s.organization_id)).length; }
  get devicesTotal(): number { return this.visibleOrgs.reduce((a, o) => a + (o.devices || 0), 0); }
  get boardsTotal(): number { return this.visibleOrgs.reduce((a, o) => a + (o.dashboards || 0), 0); }
  get lastData(): string | null {
    return this.visibleOrgs.reduce((m: string | null, o: any) => (o.last && (!m || o.last > m) ? o.last : m), null);
  }
  get rangeText(): string {
    const { from, to } = this.range();
    const f = (s: string) => new Date(s + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
    return from === to ? f(from) : `${f(from)} – ${f(to)}`;
  }

  topDevices(n = 8): any[] {
    return (this.data?.devices || []).filter((d: any) => this.inOrgs(d.organization_id) && d.period > 0)
      .sort((a: any, b: any) => b.period - a.period).slice(0, n);
  }
  topSensors(n = 8): any[] {
    return (this.data?.sensors || []).filter((s: any) => this.inOrgs(s.organization_id) && s.period > 0)
      .sort((a: any, b: any) => b.period - a.period).slice(0, n);
  }
  pct(v: number, list: any[]): number { const max = list[0]?.period || 0; return max ? Math.max(2, v / max * 100) : 0; }
  orgColor(id: any): string { return this.orgs.find((o: any) => o.id === Number(id))?.color || PALETTE[9]; }
  orgName(id: any): string { return this.orgs.find((o: any) => o.id === Number(id))?.name || ''; }

  /** Serie del periodo de una planta (para la mini gráfica de su tarjeta). */
  orgSeries(id: number): number[] { return this.traffic?.organizations?.find((o: any) => o.id === id)?.series || []; }
  spark(id: number): string {
    const s = this.orgSeries(id);
    if (s.length < 2) return '';
    const max = Math.max(...s, 1);
    const step = 100 / (s.length - 1);
    return 'M' + s.map((v, i) => `${(i * step).toFixed(2)},${(30 - (v / max) * 28).toFixed(2)}`).join(' L');
  }

  // ---------------------------------------------------------------- gráfica de tráfico (SVG propio, sin librerías)

  private buildChart() {
    const t = this.traffic;
    this.bars = []; this.ticks = []; this.xLabels = []; this.avgY = null; this.hover = null;
    if (!t?.labels?.length) return;
    const orgs = this.visibleOrgs.map(o => ({ color: o.color, series: this.orgSeries(o.id) }));
    const n = t.labels.length;
    const totals = t.labels.map((_: string, i: number) => orgs.reduce((a, o) => a + (o.series[i] || 0), 0));
    const max = niceMax(Math.max(...totals, 1));
    const W = this.CW - this.PAD_L, H = this.CH - this.PAD_B;
    const slot = W / n, w = Math.max(1, slot * 0.72);
    this.bars = totals.map((total: number, i: number) => {
      let y = H;
      const segs = orgs.filter(o => o.series[i]).map(o => {
        const h = (o.series[i] / max) * H;
        y -= h;
        return { y, h, color: o.color };
      });
      return { x: this.PAD_L + i * slot + (slot - w) / 2, w, segs, total, label: t.labels[i] };
    });
    for (let k = 0; k <= 4; k++) this.ticks.push({ y: H - (H * k) / 4, v: formatCount((max * k) / 4) });
    const every = Math.ceil(n / (t.unit === 'hour' ? 12 : 10));
    t.labels.forEach((l: string, i: number) => {
      if (i % every) return;
      this.xLabels.push({ x: this.PAD_L + i * slot + slot / 2, t: this.labelText(l, true) });
    });
    const avg = totals.reduce((a: number, b: number) => a + b, 0) / n;
    if (avg > 0) this.avgY = H - (avg / max) * H;
  }

  labelText(l: string, short = false): string {
    if (l.includes('T')) {
      const [d, h] = l.split('T');
      return short ? h + ' h' : new Date(d + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + h + ':00';
    }
    return new Date(l + 'T12:00:00').toLocaleDateString('es-MX', short ? { day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long' });
  }
  hoverRows(i: number): { name: string; color: string; v: number }[] {
    return this.visibleOrgs.map(o => ({ name: o.name, color: o.color, v: this.orgSeries(o.id)[i] || 0 })).filter(r => r.v > 0).sort((a, b) => b.v - a.v);
  }
  get hoverLeft(): number { return this.hover === null ? 0 : ((this.bars[this.hover].x + this.bars[this.hover].w / 2) / this.CW) * 100; }

  // ---------------------------------------------------------------- detalle (tabla)

  setTab(t: Tab) { this.tab = t; this.search = ''; this.sortKey = 'bytes'; this.sortDir = -1; this.limit = 50; }
  sortBy(c: Col) {
    if (this.sortKey === c.key) this.sortDir = this.sortDir === 1 ? -1 : 1;
    else { this.sortKey = c.key; this.sortDir = c.kind && c.kind !== 'text' ? -1 : 1; }
  }
  /** Filas de la pestaña dentro de las plantas elegidas (usuarios y tablas no dependen de la planta). */
  get all(): any[] {
    const list = this.data?.[this.tab] || [];
    if (this.tab === 'users' || this.tab === 'tables' || this.selected.size === 0) return list;
    if (this.tab === 'organizations') return list.filter((o: any) => this.selected.has(o.id));
    return list.filter((x: any) => this.inOrgs(x.organization_id));
  }
  count(t: Tab): number {
    const list = this.data?.[t] || [];
    if (t === 'users' || t === 'tables' || this.selected.size === 0) return list.length;
    if (t === 'organizations') return this.selected.size;
    return list.filter((x: any) => this.inOrgs(x.organization_id)).length;
  }
  get rows(): any[] {
    const q = this.search.trim().toLowerCase();
    const k = this.sortKey, dir = this.sortDir;
    const list = !q ? [...this.all] : this.all.filter(r => this.cols.some(c => (!c.kind || c.kind === 'text') && String(r[c.key] ?? '').toLowerCase().includes(q)));
    return list.sort((a, b) => {
      const x = a[k], y = b[k];
      if (typeof x === 'number' || typeof y === 'number') return ((Number(x) || 0) - (Number(y) || 0)) * dir;
      return String(x ?? '').localeCompare(String(y ?? ''), 'es', { numeric: true }) * dir;
    });
  }
  share(r: any): number {
    const max = this.all.reduce((m, x) => Math.max(m, Number(x.bytes) || 0), 0);
    return max ? Math.max(1.5, (Number(r.bytes) || 0) / max * 100) : 0;
  }
  trackRow = (_: number, r: any) => r.id ?? r.name;
  trackId = (_: number, r: any) => r.id;
}

/** Máximo «redondo» para el eje Y. */
function niceMax(v: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}
