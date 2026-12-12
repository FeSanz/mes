import { ChangeDetectorRef, Component, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonMenuButton, IonIcon, IonButton, IonList, IonItem, IonSelectOption, IonSelect,
  IonModal, IonPopover, IonFooter, IonSpinner
} from '@ionic/angular/standalone';
import { ActivatedRoute } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  menuOutline, trashOutline, closeOutline, documentOutline, documentTextOutline, downloadOutline, businessOutline, refreshOutline, searchOutline,
  calendarOutline, layersOutline, checkmark, addOutline, imageOutline, gridOutline, analyticsOutline, reorderFourOutline, pulseOutline,
  trendingUpOutline, barChartOutline, statsChartOutline, hardwareChipOutline, chevronDownOutline, eyeOffOutline, swapVerticalOutline, listOutline,
  checkboxOutline, squareOutline, timeOutline, removeCircleOutline
} from 'ionicons/icons';
import { TableModule } from 'primeng/table';
import { Select } from 'primeng/select';
import { NgApexchartsModule } from 'ng-apexcharts';
import ApexCharts from 'apexcharts';
import { ToggleMenu } from 'src/app/models/design';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { CustomTooltipDirective } from 'app-tooltip.directive';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';
import { norm } from 'src/app/models/sensor-icons';
import { ChartNavigatorComponent } from 'src/app/widgets/chart-navigator/chart-navigator.component';
import { NavRange, NavSeries, extent } from 'src/app/widgets/chart-navigator/chart-navigator';

/** Sensor elegido para ver su histórico. */
interface Picked {
  id: number; name: string; machine: string; machineId: number; icon: string; color: string; hidden: boolean;
  stats?: { count: number; min: number | null; max: number | null; avg: number | null; last: number | null; first_time?: string; last_time?: string };
}
/** Lectura (o lapso) de un sensor. */
interface Point { t: number; v: number; id?: number | null; end?: number | null; comment?: string | null; }

type Grouping = 'auto' | 'raw' | 'minute' | '5_minutes' | '15_minutes' | '30_minutes' | 'hour' | '5_hours' | 'day';
type ChartKind = 'line' | 'area' | 'bar' | 'step';

const MAX_SENSORS = 12;
/** Sensores que se marcan solos al llegar desde un dispositivo (luego se pueden agregar más a mano). */
const FROM_DEVICE = 10;
const RAW_LIMIT = 5000;
/** Colores para las series que no tienen color propio (distinguibles en claro y oscuro). */
const PALETTE = ['#3b82f6', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#14b8a6', '#6366f1', '#a3a3a3'];
const PREFS_KEY = 'hx.v2';

/**
 * Histórico de datos (2026-12-04): varios sensores a la vez (o todo un dispositivo), juntos o separados,
 * estadísticas exactas del periodo, tabla y exportación (Excel, CSV, PDF, imagen).
 */
@Component({
  selector: 'app-historical-details',
  templateUrl: './historical-details.page.html',
  styleUrls: ['./historical-details.page.scss'],
  standalone: true,
  imports: [ThemeToggleComponent, NgApexchartsModule, CommonModule, FormsModule, IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonMenuButton,
    IonIcon, IonButton, IonList, IonItem, IonSelectOption, IonSelect, IonModal, IonPopover, IonFooter, IonSpinner, TableModule, Select, CustomTooltipDirective, ChartNavigatorComponent]
})
export class HistoricalDetailsPage implements OnDestroy {
  userData: any = {};
  organizationSelected: any;
  machines: any[] = [];
  loadingCatalog = true;
  loading = false;

  /** Sensores que se están viendo. */
  picked: Picked[] = [];
  private series = new Map<number, Point[]>();

  // ---- selector de sensores (modal)
  picker = { open: false, search: '', ids: new Set<number>(), openMachines: new Set<number>() };
  readonly maxSensors = MAX_SENSORS;

  // ---- controles
  period = 'today';
  customStart = '';
  customEnd = '';
  grouping: Grouping = 'auto';
  aggregation = 'avg';
  view: 'together' | 'split' = 'together';
  chartKind: ChartKind = 'line';
  ownAxes = false;
  /** Rango realmente consultado (para títulos y exportación). */
  range: { start: Date; end: Date } = { start: new Date(), end: new Date() };
  bucketLabel = '';

  readonly periods = [
    { value: 'last_hour', label: 'Última hora' }, { value: 'last_6_hours', label: 'Últimas 6 horas' }, { value: 'today', label: 'Hoy' },
    { value: 'yesterday', label: 'Ayer' }, { value: 'last_24_hours', label: 'Últimas 24 horas' }, { value: 'this_week', label: 'Esta semana' },
    { value: 'last_7_days', label: 'Últimos 7 días' }, { value: 'this_month', label: 'Este mes' }, { value: 'last_30_days', label: 'Últimos 30 días' },
    { value: 'last_month_calendar', label: 'Mes pasado' }, { value: 'last_6_months', label: 'Últimos 6 meses' }, { value: 'custom', label: 'Personalizado' },
  ];
  readonly groupings: { value: Grouping; label: string }[] = [
    { value: 'auto', label: 'Automático' }, { value: 'raw', label: 'Cada lectura (dato crudo)' }, { value: 'minute', label: '1 minuto' }, { value: '5_minutes', label: '5 minutos' },
    { value: '15_minutes', label: '15 minutos' }, { value: '30_minutes', label: '30 minutos' }, { value: 'hour', label: '1 hora' },
    { value: '5_hours', label: '5 horas' }, { value: 'day', label: '1 día' },
  ];
  readonly aggregations = [
    { value: 'avg', label: 'Promedio' }, { value: 'max', label: 'Máximo' }, { value: 'min', label: 'Mínimo' },
    { value: 'median', label: 'Mediana' }, { value: 'sum', label: 'Suma' }, { value: 'count', label: 'Conteo' },
  ];
  readonly chartKinds: { value: ChartKind; label: string; icon: string }[] = [
    { value: 'line', label: 'Línea', icon: 'pulse-outline' }, { value: 'area', label: 'Área', icon: 'trending-up-outline' },
    { value: 'bar', label: 'Barras', icon: 'bar-chart-outline' }, { value: 'step', label: 'Escalón', icon: 'stats-chart-outline' },
  ];

  // ---- lo que se pinta
  mainChart: any = null;
  splitCharts: { id: number; options: any }[] = [];
  // ------------------------------------------------ barra de navegación (2026-12-12), como en los tableros
  /** Ventana visible (null = todo el periodo). */
  zoomRange: NavRange | null = null;
  navSeries: NavSeries[] = [];
  navVersion = 0;
  tableCols: { field: string; header: string; color?: string }[] = [];
  tableRows: any[] = [];
  /** La tabla muestra lecturas sueltas (se pueden borrar) o lapsos. */
  tableRaw = false;
  truncated = false;

  private themeObserver?: MutationObserver;
  private dark = false;

  constructor(
    private api: ApiService,
    public alerts: AlertsService,
    public permissions: PermissionsService,
    private changeDetector: ChangeDetectorRef,
    private route: ActivatedRoute,
  ) {
    this.userData = JSON.parse(String(localStorage.getItem('userData') || '{}'));
    this.organizationSelected = localStorage.getItem('organizationSelected')
      ? JSON.parse(localStorage.getItem('organizationSelected')!) : this.userData.Company?.Organizations?.[0];
    addIcons({
      menuOutline, trashOutline, closeOutline, documentOutline, documentTextOutline, downloadOutline, businessOutline, refreshOutline, searchOutline,
      calendarOutline, layersOutline, checkmark, addOutline, imageOutline, gridOutline, analyticsOutline, reorderFourOutline, pulseOutline,
      trendingUpOutline, barChartOutline, statsChartOutline, hardwareChipOutline, chevronDownOutline, eyeOffOutline, swapVerticalOutline, listOutline,
      checkboxOutline, squareOutline, timeOutline, removeCircleOutline
    });
    this.loadPrefs();
    this.dark = document.body.classList.contains('dark');
    // Al cambiar claro/oscuro se repintan las gráficas con los colores del tema
    this.themeObserver = new MutationObserver(() => {
      const d = document.body.classList.contains('dark');
      if (d !== this.dark) { this.dark = d; this.render(); }
    });
    this.themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  ngOnDestroy() { this.themeObserver?.disconnect(); }

  get canDelete(): boolean { return this.permissions.canDo('history', 'admin', !this.permissions.isViewer()); }
  protected readonly ToggleMenu = ToggleMenu;

  ionViewDidEnter() {
    // Desde Dispositivos: ?org=&machine=&sensor= llegan ya elegidos
    const q = this.route.snapshot.queryParamMap;
    const org = this.userData.Company?.Organizations?.find((o: any) => String(o.OrganizationId) === q.get('org'));
    if (org) this.organizationSelected = org;
    this.loadCatalog(q.get('machine'), q.get('sensor'));
  }

  // ================================================================ catálogo y selección
  async loadCatalog(machineId?: string | null, sensorId?: string | null) {
    if (!this.organizationSelected) { this.loadingCatalog = false; return; }
    localStorage.setItem('organizationSelected', JSON.stringify(this.organizationSelected));
    this.loadingCatalog = true;
    const res: any = await this.api.GetRequestRender(`machinesAndSensorsByOrganizations?organizations=${this.organizationSelected.OrganizationId}`, false);
    this.machines = (res?.items || []).filter((m: any) => m.sensors?.length);
    this.loadingCatalog = false;

    const all = this.allSensors();
    let ids: number[] = [];
    if (sensorId) ids = [Number(sensorId)];
    else if (machineId) ids = (this.machines.find(m => String(m.machine_id) === String(machineId))?.sensors || []).slice(0, FROM_DEVICE).map((s: any) => s.sensor_id);
    if (!ids.length) ids = (this.prefs().orgs?.[this.organizationSelected.OrganizationId] || []).filter((id: number) => all.has(id));
    if (!ids.length && this.machines.length) ids = this.machines[0].sensors.slice(0, Math.min(4, MAX_SENSORS)).map((s: any) => s.sensor_id);
    this.setPicked(ids.filter(id => all.has(id)));
    this.load();
  }
  private allSensors(): Map<number, { s: any; m: any }> {
    const map = new Map<number, { s: any; m: any }>();
    for (const m of this.machines) for (const s of m.sensors || []) map.set(Number(s.sensor_id), { s, m });
    return map;
  }
  private setPicked(ids: number[]) {
    const all = this.allSensors();
    const before = new Map(this.picked.map(p => [p.id, p]));
    const used = new Set<string>();
    this.picked = ids.slice(0, MAX_SENSORS).map(id => {
      const { s, m } = all.get(id)!;
      const own = s.sensor_color || before.get(id)?.color;
      return { id, name: s.sensor_name || s.sensor_var, machine: m.machine_name, machineId: m.machine_id, icon: s.sensor_icon || 'pulse-outline', color: own || '', hidden: false };
    });
    // Color propio del sensor; si no tiene (o se repite), el siguiente libre de la paleta
    for (const p of this.picked) { if (p.color && !used.has(p.color)) used.add(p.color); else p.color = ''; }
    for (const p of this.picked) if (!p.color) { p.color = PALETTE.find(c => !used.has(c)) || PALETTE[0]; used.add(p.color); }
  }

  openPicker() {
    this.picker = { open: true, search: '', ids: new Set(this.picked.map(p => p.id)), openMachines: new Set(this.picked.map(p => p.machineId)) };
    if (!this.picker.openMachines.size && this.machines[0]) this.picker.openMachines.add(this.machines[0].machine_id);
  }
  get pickerMachines(): any[] {
    const q = norm(this.picker.search);
    if (!q) return this.machines;
    return this.machines.map(m => norm(m.machine_name).includes(q) ? m
      : { ...m, sensors: m.sensors.filter((s: any) => norm(s.sensor_name).includes(q) || norm(s.sensor_var).includes(q)) }).filter(m => m.sensors.length);
  }
  toggleMachineOpen(id: number) { this.picker.openMachines.has(id) ? this.picker.openMachines.delete(id) : this.picker.openMachines.add(id); }
  isMachineOpen(m: any): boolean { return !!this.picker.search || this.picker.openMachines.has(m.machine_id); }
  machineState(m: any): 'all' | 'some' | 'none' {
    const n = m.sensors.filter((s: any) => this.picker.ids.has(s.sensor_id)).length;
    return n === 0 ? 'none' : n === m.sensors.length ? 'all' : 'some';
  }
  toggleSensor(id: number) {
    if (this.picker.ids.has(id)) this.picker.ids.delete(id);
    else if (this.picker.ids.size < MAX_SENSORS) this.picker.ids.add(id);
    else this.alerts.Info(`Máximo ${MAX_SENSORS} sensores a la vez`);
  }
  /**
   * Casilla del dispositivo: sin ninguno marcado → marca hasta el máximo; con alguno → los quita todos.
   * (2026-12-07: antes, con «algunos» volvía a rellenar hasta 12 y no se podía desmarcar.)
   */
  toggleMachine(m: any, ev?: Event) {
    ev?.stopPropagation();
    if (this.machineState(m) !== 'none') { m.sensors.forEach((s: any) => this.picker.ids.delete(s.sensor_id)); return; }
    for (const s of m.sensors) {
      if (this.picker.ids.size >= MAX_SENSORS) { this.alerts.Info(`Máximo ${MAX_SENSORS} sensores a la vez`); break; }
      this.picker.ids.add(s.sensor_id);
    }
    this.picker.openMachines.add(m.machine_id);
  }
  applyPicker() {
    this.picker.open = false;
    // Se conserva el orden en que ya estaban; los nuevos van al final
    const keep = this.picked.map(p => p.id).filter(id => this.picker.ids.has(id));
    const add = [...this.picker.ids].filter(id => !keep.includes(id));
    this.setPicked([...keep, ...add]);
    this.load();
  }
  removePicked(p: Picked, ev?: Event) {
    ev?.stopPropagation();
    this.setPicked(this.picked.filter(x => x !== p).map(x => x.id));
    this.series.delete(p.id);
    this.savePrefs();
    this.render();
  }
  toggleHidden(p: Picked) { p.hidden = !p.hidden; this.render(); }

  // ================================================================ preferencias
  private prefs(): any { try { return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {}; } catch { return {}; } }
  private loadPrefs() {
    const p = this.prefs();
    if (this.periods.some(x => x.value === p.period) && p.period !== 'custom') this.period = p.period;
    if (this.groupings.some(x => x.value === p.grouping)) this.grouping = p.grouping;
    if (this.aggregations.some(x => x.value === p.aggregation)) this.aggregation = p.aggregation;
    if (p.view === 'split' || p.view === 'together') this.view = p.view;
    if (this.chartKinds.some(x => x.value === p.chartKind)) this.chartKind = p.chartKind;
    this.ownAxes = !!p.ownAxes;
  }
  private savePrefs() {
    const p = this.prefs();
    const orgs = { ...(p.orgs || {}) };
    if (this.organizationSelected) orgs[this.organizationSelected.OrganizationId] = this.picked.map(x => x.id);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ orgs, period: this.period, grouping: this.grouping, aggregation: this.aggregation, view: this.view, chartKind: this.chartKind, ownAxes: this.ownAxes }));
    } catch { }
  }

  // ================================================================ periodo
  private computeRange(): { start: Date; end: Date } | null {
    const now = new Date();
    const start = new Date(now), end = new Date(now);
    const midnight = (d: Date) => d.setHours(0, 0, 0, 0);
    switch (this.period) {
      case 'last_hour': start.setHours(now.getHours() - 1); break;
      case 'last_6_hours': start.setHours(now.getHours() - 6); break;
      case 'last_24_hours': start.setDate(now.getDate() - 1); break;
      case 'today': midnight(start); break;
      case 'yesterday': start.setDate(now.getDate() - 1); midnight(start); midnight(end); end.setMilliseconds(-1); break;
      case 'this_week': start.setDate(now.getDate() - ((now.getDay() + 6) % 7)); midnight(start); break;
      case 'last_7_days': start.setDate(now.getDate() - 7); break;
      case 'this_month': start.setDate(1); midnight(start); break;
      case 'last_30_days': start.setDate(now.getDate() - 30); break;
      case 'last_month_calendar': start.setMonth(now.getMonth() - 1, 1); midnight(start); end.setDate(1); midnight(end); end.setMilliseconds(-1); break;
      case 'last_6_months': start.setMonth(now.getMonth() - 6); break;
      case 'custom': {
        const a = new Date(this.customStart), b = new Date(this.customEnd);
        if (isNaN(a.getTime()) || isNaN(b.getTime()) || b <= a) return null;
        return { start: a, end: b };
      }
    }
    return { start, end };
  }
  onPeriodChange() {
    if (this.period === 'custom' && (!this.customStart || !this.customEnd)) {
      // Se parte del rango que se estaba viendo
      this.customStart = this.localInput(this.range.start);
      this.customEnd = this.localInput(this.range.end);
    }
    this.load();
  }
  /** Valor para <input type="datetime-local"> en hora local. */
  private localInput(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  get periodLabel(): string {
    if (this.period !== 'custom') return this.periods.find(p => p.value === this.period)?.label || '';
    return `${this.fmtDate(this.range.start)} – ${this.fmtDate(this.range.end)}`;
  }
  get aggregationLabel(): string { return this.aggregations.find(a => a.value === this.aggregation)?.label || ''; }
  /** Con «Cada lectura» no hay cálculo. */
  get usesAggregation(): boolean { return this.grouping !== 'raw'; }
  /** Qué hace la opción de «Agrupar» elegida (2026-12-07). */
  get groupingHint(): string {
    if (this.grouping === 'auto') return `Junta las lecturas en lapsos según el periodo${this.bucketLabel ? ' (ahora ' + this.bucketLabel + ')' : ''}, para que la gráfica sea ligera.`;
    if (this.grouping === 'raw') return `Cada lectura sin agrupar; hasta ${RAW_LIMIT.toLocaleString('es-MX')} más recientes por sensor.`;
    return 'Junta las lecturas en lapsos fijos.';
  }

  // ================================================================ datos
  private loadSeq = 0;
  async load() {
    this.savePrefs();
    const range = this.computeRange();
    if (!range) { this.alerts.Info('Revisa las fechas: «Hasta» debe ser posterior a «Desde»'); return; }
    this.range = range;
    this.zoomRange = null;
    if (!this.picked.length) { this.series.clear(); this.render(); return; }
    const seq = ++this.loadSeq;
    this.loading = true;
    const ids = this.picked.map(p => p.id).join(',');
    const base = `sensors=${ids}&start=${range.start.toISOString()}&end=${range.end.toISOString()}`;
    let url = `sensorsData?${base}`;
    if (this.grouping === 'auto') url += `&maxPoints=${Math.max(200, Math.min(1500, Math.floor(4000 / this.picked.length)))}&aggregation=${this.aggregation}`;
    else if (this.grouping === 'raw') url += `&limit=${RAW_LIMIT}`;
    else url += `&period=${this.grouping}&aggregation=${this.aggregation}`;

    const [data, stats]: any[] = await Promise.all([
      this.api.GetRequestRender(url, false),
      this.api.GetRequestRenderQuiet(`sensorsData/stats?${base}`),
    ]);
    if (seq !== this.loadSeq) return; // llegó tarde: ya se pidió otra cosa
    this.loading = false;

    this.series.clear();
    this.truncated = false;
    for (const item of data?.items || []) {
      const pts: Point[] = (item.data || []).map((d: any) => ({
        t: new Date(d.time).getTime(), v: Number(d.value), id: d.id ?? null,
        end: d.date_time_end ? new Date(d.date_time_end).getTime() : null, comment: d.comment ?? null,
      })).filter((p: Point) => Number.isFinite(p.t) && Number.isFinite(p.v)).sort((a: Point, b: Point) => a.t - b.t);
      if (this.grouping === 'raw' && pts.length >= RAW_LIMIT) this.truncated = true;
      this.series.set(Number(item.sensor_id), pts);
    }
    const secs = data?.downsampling?.bucketSeconds;
    this.bucketLabel = this.grouping === 'auto' && secs ? this.secondsLabel(secs) : '';

    const exact = new Map<number, any>((stats?.status === 200 ? stats.data?.items || [] : []).map((s: any) => [Number(s.sensor_id), s]));
    for (const p of this.picked) p.stats = exact.get(p.id) || this.localStats(this.series.get(p.id) || []);
    this.render();
  }
  /** Respaldo si el servidor aún no tiene /sensorsData/stats: se calcula con lo que llegó. */
  private localStats(pts: Point[]): Picked['stats'] {
    if (!pts.length) return { count: 0, min: null, max: null, avg: null, last: null };
    let min = Infinity, max = -Infinity, sum = 0;
    for (const p of pts) { if (p.v < min) min = p.v; if (p.v > max) max = p.v; sum += p.v; }
    return { count: pts.length, min, max, avg: sum / pts.length, last: pts[pts.length - 1].v };
  }
  private secondsLabel(s: number): string {
    if (s < 60) return `${s} s`;
    if (s < 3600) return `${Math.round(s / 60)} min`;
    if (s < 86400) return `${Math.round(s / 3600)} h`;
    return `${Math.round(s / 86400)} d`;
  }
  get totalPoints(): number { let n = 0; this.series.forEach(p => n += p.length); return n; }
  get hasData(): boolean { return this.totalPoints > 0; }

  // ================================================================ gráficas y tabla
  setView(v: 'together' | 'split') { this.view = v; this.savePrefs(); this.render(); }
  setChartKind(k: ChartKind) { this.chartKind = k; this.savePrefs(); this.render(); }
  toggleAxes() { this.ownAxes = !this.ownAxes; this.savePrefs(); this.render(); }

  fmt(v: any): string {
    if (v === null || v === undefined || v === '') return '—';
    const n = Number(v);
    return Number.isFinite(n) ? n.toLocaleString('es-MX', { maximumFractionDigits: 2 }) : String(v);
  }
  fmtDate(d: Date | number | string | null | undefined): string {
    if (d === null || d === undefined || d === '') return '—';
    return new Date(d).toLocaleString('es-MX', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  }

  /** Alto de la gráfica principal según la pantalla (ApexCharts no resuelve bien un 100 %). */
  private mainHeight(): number {
    const h = window.innerHeight, w = window.innerWidth;
    if (w <= 640) return 300;
    return Math.round(Math.max(340, Math.min(h * (w >= 2200 ? 0.5 : 0.46), w >= 2200 ? 820 : 620)));
  }

  private baseOptions(height: number | string): any {
    const text = this.dark ? '#e5e7eb' : '#374151';
    const grid = this.dark ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.08)';
    const kind = this.chartKind;
    return {
      chart: {
        type: kind === 'step' ? 'line' : kind, height, background: 'transparent', foreColor: text, fontFamily: 'inherit',
        animations: { enabled: false }, zoom: { enabled: true, type: 'x', autoScaleYaxis: true },
        // La barra de navegación sigue al zoom/desplazamiento de la gráfica (y al botón de inicio)
        events: { zoomed: (_c: any, e: any) => this.onChartZoom(e?.xaxis) },
        toolbar: { show: true, autoSelected: 'zoom', tools: { download: false, selection: true, zoom: true, zoomin: true, zoomout: true, pan: true, reset: true } },
      },
      theme: { mode: this.dark ? 'dark' : 'light' },
      stroke: { curve: kind === 'step' ? 'stepline' : 'smooth', width: kind === 'bar' ? 0 : 2 },
      fill: kind === 'area' ? { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: .35, opacityTo: .03, stops: [0, 95] } } : { type: 'solid', opacity: 1 },
      dataLabels: { enabled: false },
      markers: { size: 0, hover: { size: 5 } },
      grid: { borderColor: grid, strokeDashArray: 3, padding: { left: 8, right: 12 } },
      xaxis: { type: 'datetime', labels: { datetimeUTC: false }, axisBorder: { color: grid }, axisTicks: { color: grid }, tooltip: { enabled: false } },
      tooltip: {
        theme: this.dark ? 'dark' : 'light', shared: true, intersect: false, x: { format: 'dd MMM yyyy · HH:mm:ss' },
        y: { formatter: (v: number) => this.fmt(v) },
      },
      legend: { show: false },
      plotOptions: { bar: { columnWidth: '70%', borderRadius: 2 } },
      noData: { text: this.loading ? 'Cargando…' : 'Sin datos en este periodo', style: { color: text, fontSize: '14px' } },
    };
  }
  private seriesOf(p: Picked) { return { name: `${p.name} · ${p.machine}`, data: (this.series.get(p.id) || []).map(x => [x.t, x.v]) }; }

  /** Arma las gráficas y la tabla con lo que hay cargado. */
  render() {
    const shown = this.picked.filter(p => !p.hidden);
    const axisLabel = { formatter: (v: number) => this.fmt(v), minWidth: 44 };
    if (this.view === 'together') {
      const o = this.baseOptions(this.mainHeight());
      o.chart.id = 'hx-main';
      o.series = shown.map(p => this.seriesOf(p));
      o.colors = shown.map(p => p.color);
      // Un eje por sensor: útil cuando las escalas son muy distintas (solo se rotulan los dos primeros)
      o.yaxis = this.ownAxes && shown.length > 1
        ? shown.map((p, i) => ({ seriesName: `${p.name} · ${p.machine}`, show: i < 2, opposite: i === 1, labels: { ...axisLabel, style: { colors: p.color } }, axisBorder: { show: i < 2, color: p.color } }))
        : { labels: axisLabel };
      this.mainChart = o;
      this.splitCharts = [];
    } else {
      this.mainChart = null;
      this.splitCharts = shown.map(p => {
        const o = this.baseOptions(190);
        o.chart.id = 'hx-' + p.id;
        o.chart.group = 'hx-sync';             // zoom y cursor sincronizados entre todas
        o.chart.toolbar.show = p === shown[0];
        o.series = [this.seriesOf(p)];
        o.colors = [p.color];
        o.yaxis = { labels: axisLabel };
        return { id: p.id, options: o };
      });
    }
    this.navSeries = shown.map(p => ({ color: p.color, data: (this.series.get(p.id) || []).map(x => ({ x: x.t, y: x.v })) }));
    this.navVersion++;
    // Las gráficas se rehacen: se conserva el acercamiento elegido
    if (this.zoomRange) setTimeout(() => this.applyZoom(), 80);
    this.buildTable();
    this.changeDetector.detectChanges();
  }

  onNavigatorRange(r: NavRange | null) { this.zoomRange = r; this.applyZoom(); }
  private applyZoom() {
    const e = extent(this.navSeries);
    if (!e) return;
    const r = this.zoomRange;
    const ids = this.view === 'together' ? ['hx-main'] : this.splitCharts.map(c => 'hx-' + c.id);
    for (const id of ids) { try { ApexCharts.exec(id, 'zoomX', r ? r.min : e.x0, r ? r.max : e.x1); } catch { } }
  }
  private onChartZoom(x: { min?: number; max?: number } | null) {
    const e = extent(this.navSeries);
    const r = x && Number.isFinite(x.min) && Number.isFinite(x.max) ? { min: x.min!, max: x.max! } : null;
    const next = r && e && (r.min > e.x0 || r.max < e.x1) ? r : null;
    if (next?.min === this.zoomRange?.min && next?.max === this.zoomRange?.max) return;
    this.zoomRange = next;
    this.changeDetector.detectChanges();
  }

  private buildTable() {
    const shown = this.picked.filter(p => !p.hidden);
    this.tableRaw = this.grouping === 'raw';
    if (this.tableRaw) {
      // Una fila por lectura
      this.tableCols = [];
      const rows: any[] = [];
      for (const p of shown) for (const x of this.series.get(p.id) || []) rows.push({ t: x.t, sensor: p.name, machine: p.machine, color: p.color, value: x.v, comment: x.comment, id: x.id, sid: p.id });
      this.tableRows = rows.sort((a, b) => b.t - a.t);
      return;
    }
    // Una fila por lapso y una columna por sensor
    this.tableCols = shown.map(p => ({ field: 's' + p.id, header: shown.some(o => o !== p && o.name === p.name) ? `${p.name} · ${p.machine}` : p.name, color: p.color }));
    const byTime = new Map<number, any>();
    for (const p of shown) for (const x of this.series.get(p.id) || []) {
      let row = byTime.get(x.t);
      if (!row) { row = { t: x.t, end: x.end }; byTime.set(x.t, row); }
      row['s' + p.id] = x.v;
    }
    this.tableRows = [...byTime.values()].sort((a, b) => b.t - a.t);
  }

  async deleteReading(row: any) {
    if (!row?.id || !this.canDelete) return;
    if (!(await this.alerts.ShowAlert(`¿Eliminar la lectura ${this.fmt(row.value)} de ${row.sensor}?`, 'Histórico', 'Atrás', 'Eliminar'))) return;
    const r: any = await this.api.DeleteRequestRender('sensorData/' + row.id);
    if (r?.errorsExistFlag) { this.alerts.Info(r.error || r.message || 'No se pudo eliminar'); return; }
    this.series.set(row.sid, (this.series.get(row.sid) || []).filter(x => x.id !== row.id));
    this.alerts.Success('Lectura eliminada');
    this.render();
  }

  // ================================================================ exportar
  private fileBase(): string {
    const p = (n: number) => String(n).padStart(2, '0');
    const d = (x: Date) => `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}-${p(x.getHours())}${p(x.getMinutes())}`;
    const who = this.picked.length === 1 ? this.picked[0].name : `${this.picked.length}_sensores`;
    return `Historico_${who.replace(/[^a-z0-9]+/gi, '_')}_${d(this.range.start)}_${d(this.range.end)}`;
  }
  private download(data: Blob | string, name: string, mime: string) {
    let blob: Blob;
    if (typeof data === 'string') {
      const bin = atob(data), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      blob = new Blob([bytes], { type: mime });
    } else blob = data;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  /** Excel desde el servidor: hoja Resumen + hoja Datos (lapsos en columnas, o lecturas una por fila). */
  async exportExcel() {
    const ids = this.picked.filter(p => !p.hidden).map(p => p.id).join(',');
    if (!ids) return;
    let url = `sensorsData/exportMulti?sensors=${ids}&start=${this.range.start.toISOString()}&end=${this.range.end.toISOString()}&tz=${-new Date().getTimezoneOffset()}`;
    if (this.grouping !== 'auto' && this.grouping !== 'raw') url += `&period=${this.grouping}&aggregation=${this.aggregation}`;
    const data = await this.api.GetRequestExport(url);
    if (!data || (data as any)?.errorsExistFlag) { this.alerts.Error('No se pudo generar el Excel'); return; }
    this.download(data, this.fileBase() + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  /** CSV con lo que muestra la tabla. */
  exportCsv() {
    const esc = (v: any) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const iso = (t: number) => { const d = new Date(t); return new Date(t - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', ' '); };
    const lines: string[] = [];
    if (this.tableRaw) {
      lines.push(['Fecha', 'Dispositivo', 'Sensor', 'Valor', 'Comentario'].join(','));
      for (const r of this.tableRows) lines.push([iso(r.t), r.machine, r.sensor, r.value, r.comment].map(esc).join(','));
    } else {
      lines.push(['Fecha', ...this.tableCols.map(c => c.header)].map(esc).join(','));
      for (const r of this.tableRows) lines.push([iso(r.t), ...this.tableCols.map(c => r[c.field] ?? '')].map(esc).join(','));
    }
    this.download(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), this.fileBase() + '.csv', 'text/csv');
  }
  private async chartImages(): Promise<string[]> {
    const ids = this.view === 'together' ? ['hx-main'] : this.splitCharts.map(c => 'hx-' + c.id);
    const out: string[] = [];
    for (const id of ids) {
      try { const r: any = await (ApexCharts as any).exec(id, 'dataURI', { scale: 2 }); if (r?.imgURI) out.push(r.imgURI); } catch { }
    }
    return out;
  }
  async exportImage() {
    const imgs = await this.chartImages();
    if (!imgs.length) { this.alerts.Info('No hay gráfica para descargar'); return; }
    imgs.forEach((uri, i) => {
      const a = document.createElement('a');
      a.href = uri; a.download = `${this.fileBase()}${imgs.length > 1 ? '_' + (i + 1) : ''}.png`;
      document.body.appendChild(a); a.click(); a.remove();
    });
  }
  /** PDF: encabezado, resumen por sensor y las gráficas. */
  async exportPdf() {
    const shown = this.picked.filter(p => !p.hidden);
    if (!shown.length) return;
    await this.alerts.ShowLoading();
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'letter' });
      const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text('Histórico de datos', M, 16);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(90);
      doc.text(`${this.organizationSelected?.Name || ''} · ${this.fmtDate(this.range.start)} – ${this.fmtDate(this.range.end)} · ${this.groupingText()}`, M, 22);
      // Resumen
      const cols = ['Sensor', 'Dispositivo', 'Registros', 'Último', 'Mínimo', 'Promedio', 'Máximo'];
      const widths = [62, 58, 24, 26, 26, 26, 26];
      let y = 30;
      const rowLine = (cells: string[], bold = false, color?: string) => {
        doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(9); doc.setTextColor(bold ? 255 : 30);
        if (bold) { doc.setFillColor(31, 58, 95); doc.rect(M, y - 4.2, W - M * 2, 6, 'F'); }
        let x = M + 2;
        cells.forEach((c, i) => {
          if (i === 0 && color) { doc.setFillColor(color); doc.circle(x + 1, y - 1.2, 1.2, 'F'); }
          const text = doc.splitTextToSize(String(c), widths[i] - (i === 0 && color ? 6 : 2))[0] || '';
          doc.text(text, x + (i === 0 && color ? 4 : 0) + (i > 1 ? widths[i] - 4 : 0), y, { align: i > 1 ? 'right' : 'left' });
          x += widths[i];
        });
        y += 6;
      };
      rowLine(cols, true);
      for (const p of shown) {
        if (y > H - 14) { doc.addPage(); y = 16; rowLine(cols, true); }
        const s = p.stats;
        rowLine([p.name, p.machine, (s?.count ?? 0).toLocaleString('es-MX'), this.fmt(s?.last), this.fmt(s?.min), this.fmt(s?.avg), this.fmt(s?.max)], false, p.color);
      }
      // Gráficas
      for (const uri of await this.chartImages()) {
        const props = doc.getImageProperties(uri);
        const w = W - M * 2, h = Math.min(w * props.height / props.width, H - 28);
        if (y + h > H - 8) { doc.addPage(); y = 14; }
        doc.addImage(uri, 'PNG', M, y, w, h);
        y += h + 6;
      }
      doc.save(this.fileBase() + '.pdf');
    } catch (e) {
      console.error(e);
      this.alerts.Error('No se pudo generar el PDF');
    } finally {
      await this.alerts.HideLoading();
    }
  }
  groupingText(): string {
    if (this.grouping === 'raw') return 'Cada lectura';
    const g = this.grouping === 'auto' ? (this.bucketLabel ? `lapsos de ${this.bucketLabel}` : 'automático') : this.groupings.find(x => x.value === this.grouping)?.label;
    return `${this.aggregationLabel} · ${g}`;
  }

  trackPicked = (_: number, p: Picked) => p.id;
  trackChart = (_: number, c: { id: number }) => c.id;
  trackMachine = (_: number, m: any) => m.machine_id;
}
