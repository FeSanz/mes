import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonFooter, IonButtons, IonButton, IonIcon, IonItem, IonCard, IonToggle, IonSpinner,
  RefresherCustomEvent, IonRefresher, IonRefresherContent, IonMenuButton, IonPopover, IonList, IonModal, IonInput, IonSelect, IonSelectOption
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  add, addCircleOutline, analyticsOutline, businessOutline, calculatorOutline, checkmark, checkmarkOutline, closeOutline, copyOutline, createOutline,
  documentOutline, hardwareChipOutline, searchOutline, speedometerOutline, timeOutline, trashOutline, ellipsisVertical, pencilOutline, menuOutline,
  addOutline, closeCircleOutline, openOutline, keyOutline, eyeOutline, eyeOffOutline, chevronDownOutline, downloadOutline, cloudUploadOutline,
  alertCircleOutline, checkmarkCircleOutline, codeSlashOutline, appsOutline, backspaceOutline, flaskOutline, imageOutline, locationOutline,
  colorPaletteOutline, mapOutline
} from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { Clipboard } from '@capacitor/clipboard';
import { PermissionsService } from 'src/app/services/permissions.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ToggleMenu } from 'src/app/models/design';
import { CustomTooltipDirective } from 'app-tooltip.directive';
import { DragDropModule, CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { WebSocketService } from 'src/app/services/web-socket.service';

import { LocationFieldComponent, LatLng } from 'src/app/components/map-picker/location-field.component';
import { parseCoordinates } from 'src/app/settings/users/org-map.component';
import { resizeImageFile } from 'src/app/models/image-resize';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';
import { PickOption, PickSelectComponent } from 'src/app/components/pick-select/pick-select.component';
import { SENSOR_ICONS, SENSOR_ICON_GROUPS, SensorIcon, SensorKind, norm, sensorIconLabel, sensorKind, suggestSensorIcon } from 'src/app/models/sensor-icons';
import {
  FORMULA_FN_GROUPS, FORMULA_FUNCTIONS, FORMULA_OPERATORS, FormulaFn, FormulaIssue, FormulaToken, checkFormula, cleanVarInput, exportSensors,
  parseSensorImport, slugVar, tokenLabel, tokenizeFormula, tokensToFormula, uniqueVar
} from 'src/app/models/sensor-formula';

type DeviceStatusKey = 'online' | 'nosignal' | 'off';

import { DevicesMapComponent, DeviceMapPoint } from './devices-map.component';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { gridOutline, listOutline } from 'ionicons/icons';

@Component({
  selector: 'app-devices',
  templateUrl: './devices.page.html',
  styleUrls: ['./devices.page.scss'],
  standalone: true,
  imports: [PickSelectComponent, DevicesMapComponent, LocationFieldComponent, ThemeToggleComponent, CommonModule, FormsModule, IonContent, IonHeader, IonTitle, IonToolbar, IonFooter, IonButtons, IonButton, IonIcon, IonItem, IonToggle,
    CustomTooltipDirective, DragDropModule, IonSpinner, IonRefresher, IonRefresherContent, IonCard, IonMenuButton, IonPopover, IonList, IonModal, IonInput, IonSelect, IonSelectOption],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DevicesPage implements OnInit {
  /** Vista de la lista: cuadrícula, lista o mapa (se recuerda en el equipo). */
  viewMode: 'grid' | 'list' | 'map' = (['grid', 'list', 'map'].includes(localStorage.getItem('devicesView') || '') ? localStorage.getItem('devicesView') : 'grid') as any;
  readonly viewModes: { value: 'grid' | 'list' | 'map'; label: string; icon: string }[] = [
    { value: 'grid', label: 'Cuadrícula', icon: 'grid-outline' },
    { value: 'list', label: 'Lista', icon: 'list-outline' },
    { value: 'map', label: 'Mapa', icon: 'map-outline' },
  ];
  /** Lista: los primeros sensores de la fila. */
  firstSensors(m: any): any[] { return (m?.sensors || []).slice(0, 4); }
  mapPoints: DeviceMapPoint[] = [];
  mapMissing = 0;
  setView(v: 'grid' | 'list' | 'map') { this.viewMode = v; localStorage.setItem('devicesView', v); }
  openFromMap(id: number) {
    for (const org of this.visibleOrgs) {
      const m = org.devices.find((d: any) => d.machine_id === id);
      if (m) { m.sensors?.length ? this.openSensors(m) : this.openAsEditMachine(m); return; }
    }
  }
  organizations: any = []
  /** Organizaciones filtradas por búsqueda y estado (lo que se pinta). */
  visibleOrgs: any[] = [];
  loaded = false;
  search = '';
  statusFilter: DeviceStatusKey | 'all' = 'all';
  /** Organización elegida (null = todas). Aplica a cuadrícula, lista y mapa; se recuerda en este equipo. */
  orgFilter: number | null = (() => { const v = parseInt(localStorage.getItem('devicesOrg') || '', 10); return Number.isInteger(v) ? v : null; })();
  stats: Record<string, number> = { all: 0, online: 0, nosignal: 0, off: 0 };
  readonly statusFilters: { value: DeviceStatusKey | 'all'; label: string }[] = [
    { value: 'all', label: 'Todos' }, { value: 'online', label: 'En línea' },
    { value: 'nosignal', label: 'Sin señal' }, { value: 'off', label: 'Desactivados' },
  ];
  isModalOpen = false;
  saving = false;
  private activatedRoute = inject(ActivatedRoute);
  private router = inject(Router);
  machine: any = { isNew: true, machine_name: '', organization_id: '', sensors: [] };
  /** Todos los sensores de un dispositivo (se abre con "+N" en la tarjeta). */
  sensorsModal: { open: boolean; machine: any; search: string } = { open: false, machine: null, search: '' };

  // ---- editor
  showToken = false;
  sensorSearch = '';
  /** Sensor con el selector de iconos abierto. */
  iconFor: any = null;
  iconSearch = '';
  readonly iconGroups = SENSOR_ICON_GROUPS;
  /** Sensor con la paleta de funciones abierta y su grupo. */
  fnGroup = FORMULA_FN_GROUPS[0];
  readonly fnGroups = FORMULA_FN_GROUPS;
  readonly operators = FORMULA_OPERATORS;
  /** Bloque numérico en edición (índice en fx.tokens). */
  editTok: { index: number; value: string } | null = null;
  /**
   * Editor de fórmula (modal aparte). Trabaja sobre una copia: solo «Aplicar» la pasa al sensor.
   * `values` es la paleta de valores (estable: no se recrea en cada ciclo, así los tooltips no se quedan pegados).
   */
  fx: {
    open: boolean; sensor: any; tokens: FormulaToken[]; text: string; mode: 'blocks' | 'text';
    issue: FormulaIssue | null; values: { v: string; l: string; hint: string; k: string }[]; vars: string[];
    test: { value: any; out: any; busy: boolean };
  } = { open: false, sensor: null, tokens: [], text: '', mode: 'blocks', issue: null, values: [], vars: [], test: { value: 100, out: null, busy: false } };
  /** Qué parte de la apariencia del dispositivo está abierta en el editor. */
  lookPanel: '' | 'icon' | 'map' = '';
  deviceIconSearch = '';
  /** Sensor con el selector de color abierto. */
  colorFor: any = null;
  readonly sensorColors = ['#3b82f6', '#06b6d4', '#10b981', '#84cc16', '#f59e0b', '#f97316', '#ef4444', '#ec4899', '#8b5cf6', '#64748b'];
  private changesSub?: Subscription;
  readonly tokenLabel = tokenLabel;
  readonly iconLabel = sensorIconLabel;

  user: any = {}
  private dataSvc = inject(DashboardDataService);
  constructor(
    private api: ApiService,
    private alerts: AlertsService,
    public permissions: PermissionsService,
    private changeDetector: ChangeDetectorRef,
    private ws: WebSocketService) {
    addIcons({
      add, analyticsOutline, businessOutline, calculatorOutline, closeOutline, createOutline, searchOutline, timeOutline, openOutline, closeCircleOutline,
      menuOutline, hardwareChipOutline, ellipsisVertical, addCircleOutline, pencilOutline, trashOutline, copyOutline, addOutline, checkmarkOutline, checkmark,
      documentOutline, speedometerOutline, keyOutline, eyeOutline, eyeOffOutline, chevronDownOutline, downloadOutline, cloudUploadOutline, alertCircleOutline,
      checkmarkCircleOutline, codeSlashOutline, appsOutline, backspaceOutline, flaskOutline, imageOutline, locationOutline, colorPaletteOutline, mapOutline, gridOutline, listOutline
    });
    this.user = JSON.parse(String(localStorage.getItem("userData")))
  }

  get canEdit(): boolean { return this.permissions.canDo('devices', 'edit', !this.permissions.isViewer()); }
  get canAdmin(): boolean { return this.permissions.canDo('devices', 'admin', this.permissions.isSuperAdmin()); }

  handleRefresh(event: RefresherCustomEvent) {
    setTimeout(() => {
      this.user = JSON.parse(String(localStorage.getItem("userData")))
      this.ionViewDidEnter()
      event.target.complete();
    }, 10);
  }
  ngOnInit() {
    this.wideMq.addEventListener('change', this.onWide);
  }
  ionViewDidEnter() {
    this.getMachines()
    // Otro cliente guardó un dispositivo: se recarga la lista (si no se está editando)
    this.changesSub?.unsubscribe();
    this.changesSub = this.ws.changes$('devices').subscribe(() => { if (!this.isModalOpen) this.getMachines(true); });
  }
  ionViewWillLeave() { this.changesSub?.unsubscribe(); this.changesSub = undefined; }
  getMachines(quiet = false) {
    const orgsIds = this.user.Company.Organizations.map((org: any) => org.OrganizationId).join(',');//IDs separados por coma (,)
    this.api.GetRequestRender('machinesAndSensorsByOrganizations?organizations=' + orgsIds, !quiet).then((response: any) => {
      if (!response?.items) return;

      const orgMap = this.user.Company.Organizations.reduce((acc: any, org: any) => {
        acc[org.OrganizationId] = org.Name;
        return acc;
      }, {});

      this.organizations = Object.values(
        response.items.reduce((acc: any, machine: any) => {
          const orgId = parseInt(machine.organization_id); // aseguramos tipo número
          if (!acc[orgId]) {
            acc[orgId] = {
              organization_id: orgId,
              organization_name: orgMap[orgId] || `Org ${orgId}`,
              devices: []
            };
          }
          acc[orgId].devices.push(machine);
          return acc;
        }, {})
      ).sort((a: any, b: any) => a.organization_name.localeCompare(b.organization_name));
      this.loaded = true;
      this.applyFilter();
      // La respuesta puede llegar fuera de la zona de Angular: sin esto, el dispositivo nuevo no se veía hasta recargar
      this.changeDetector.detectChanges();
    })
  }
  /** Opciones del selector: «Todas» y cada organización con su número de dispositivos. */
  // Se arma una vez por lista de organizaciones: un arreglo nuevo en cada ciclo rehace el desplegable sin parar.
  private orgOptsSrc: any = null;
  private orgOpts: PickOption[] = [];
  get orgOptions(): PickOption[] {
    if (this.orgOptsSrc !== this.organizations) {
      this.orgOptsSrc = this.organizations;
      const orgs = this.organizations || [];
      const total = orgs.reduce((a: number, o: any) => a + o.devices.length, 0);
      this.orgOpts = [{ value: null, label: 'Todas las organizaciones', sub: String(total) } as PickOption]
        .concat(orgs.map((o: any) => ({ value: o.organization_id, label: o.organization_name, sub: String(o.devices.length) })));
    }
    return this.orgOpts;
  }
  setOrgFilter(v: number | null) {
    this.orgFilter = v;
    if (v === null) localStorage.removeItem('devicesOrg'); else localStorage.setItem('devicesOrg', String(v));
    this.applyFilter();
  }
  setStatusFilter(v: DeviceStatusKey | 'all') {
    this.statusFilter = this.statusFilter === v ? 'all' : v;
    this.applyFilter();
  }
  /** Recalcula conteos y lista visible (búsqueda por nombre, código, token o sensor). */
  applyFilter() {
    const q = this.search.trim().toLowerCase();
    const stats: Record<string, number> = { all: 0, online: 0, nosignal: 0, off: 0 };
    const matches = (m: any) => !q || [m.machine_name, m.machine_code, m.token, ...(m.sensors || []).flatMap((s: any) => [s.sensor_name, s.sensor_var])]
      .some((t: any) => String(t ?? '').toLowerCase().includes(q));
    // Si la organización guardada ya no existe (otro usuario, se borró), se vuelve a «todas»
    if (this.orgFilter !== null && !(this.organizations || []).some((o: any) => o.organization_id === this.orgFilter)) this.orgFilter = null;
    this.visibleOrgs = (this.organizations || []).filter((org: any) => this.orgFilter === null || org.organization_id === this.orgFilter).map((org: any) => {
      const devices = org.devices.filter((m: any) => {
        const k = this.deviceStatus(m).key;
        stats['all']++; stats[k]++;
        return matches(m) && (this.statusFilter === 'all' || this.statusFilter === k);
      });
      return { ...org, devices };
    }).filter((org: any) => org.devices.length);
    this.stats = stats;
    // puntos del mapa: solo los dispositivos visibles que tienen ubicación
    const colors: Record<string, string> = { online: '#22c55e', nosignal: '#f59e0b', off: '#9ca3af' };
    const all = ([] as any[]).concat(...this.visibleOrgs.map((o: any) => o.devices.map((m: any) => ({ m, org: o.organization_name }))));
    const located = all.filter((x: any) => Number.isFinite(parseFloat(x.m.latitude)) && Number.isFinite(parseFloat(x.m.longitude)));
    this.mapMissing = all.length - located.length;
    this.mapPoints = located.map((x: any) => {
      const st = this.deviceStatus(x.m);
      return { id: x.m.machine_id, name: x.m.machine_name, sub: `${st.label} · ${x.org}`, lat: parseFloat(x.m.latitude), lng: parseFloat(x.m.longitude), color: colors[st.key] };
    });
  }
  trackOrg = (_: number, o: any) => o.organization_id;
  trackMachine = (_: number, m: any) => m.machine_id;
  /** Último valor con máximo 2 decimales. */
  fmt(v: any): string {
    if (v === null || v === undefined || v === '') return '—';
    const n = Number(v);
    return Number.isFinite(n) ? n.toLocaleString('es-MX', { maximumFractionDigits: 2 }) : String(v);
  }
  /**
   * Sensores de la tarjeta: todas las tarjetas miden lo mismo, así que con más sensores se hacen más chicos
   * (hasta 6 grandes, hasta 12 medianos); si aún no caben se muestran 11 y un "+N" que abre la lista completa.
   */
  tileLayout(machine: any): { size: 'lg' | 'md'; items: any[]; more: number; rows: number } {
    const all: any[] = machine.sensors || [];
    if (all.length <= 6) return { size: 'lg', items: all, more: 0, rows: 2 };
    if (all.length <= 12) return { size: 'md', items: all, more: 0, rows: Math.ceil(all.length / 4) };
    return { size: 'md', items: all.slice(0, 11), more: all.length - 11, rows: 3 };
  }
  private layouts = new WeakMap<any, { n: number; v: any }>();
  /** Igual que tileLayout pero sin crear objetos nuevos en cada ciclo de detección. */
  /** Color de la insignia del icono (2026-12-12): el del sensor o, si no tiene, el de su tipo de medición. */
  private static readonly KIND_COLORS: Partial<Record<SensorKind, string>> = {
    temperature: '#f97316', humidity: '#0ea5e9', pressure: '#6366f1', level: '#0891b2', flow: '#06b6d4', energy: '#eab308',
    power: '#f59e0b', voltage: '#eab308', current: '#f59e0b', frequency: '#a855f7', speed: '#10b981', vibration: '#14b8a6',
    weight: '#64748b', counter: '#3b82f6', onoff: '#22c55e', alarm: '#ef4444', light: '#f59e0b', gas: '#84cc16', sound: '#8b5cf6',
    position: '#ec4899', distance: '#d946ef', time: '#6366f1', battery: '#22c55e', signal: '#0ea5e9', percent: '#3b82f6',
  };
  private tileColors = new Map<string, string>();
  tileColor(sensor: any): string {
    if (sensor.sensor_color) return sensor.sensor_color;
    const key = `${sensor.sensor_icon}|${sensor.sensor_name}|${sensor.sensor_var}`;
    let c = this.tileColors.get(key);
    if (!c) { c = DevicesPage.KIND_COLORS[sensorKind(sensor)] || 'var(--ion-color-primary)'; this.tileColors.set(key, c); }
    return c;
  }
  tiles(machine: any) {
    const n = machine.sensors?.length || 0, c = this.layouts.get(machine);
    if (c && c.n === n) return c.v;
    const v = this.tileLayout(machine);
    this.layouts.set(machine, { n, v });
    return v;
  }
  openSensors(machine: any) { this.sensorsModal = { open: true, machine, search: '' }; }
  get modalSensors(): any[] {
    const q = norm(this.sensorsModal.search);
    const list: any[] = this.sensorsModal.machine?.sensors || [];
    return q ? list.filter(s => norm(s.sensor_name).includes(q) || norm(s.sensor_var).includes(q)) : list;
  }
  goHistoryFromModal(sensor: any) {
    const m = this.sensorsModal.machine;
    this.sensorsModal.open = false;
    setTimeout(() => this.goHistory(m, sensor), 150);
  }
  /**
   * Abre el histórico con el dispositivo ya elegido. Con sensor: solo ese; sin sensor (botón «Histórico»):
   * el histórico marca los primeros 10 sensores del dispositivo (2026-12-12).
   */
  goHistory(machine: any, sensor?: any) {
    if (!machine.sensors?.length) return;
    const queryParams: any = { org: machine.organization_id, machine: machine.machine_id };
    if (sensor?.sensor_id) queryParams.sensor = sensor.sensor_id;
    this.router.navigate(['/historical-details'], { queryParams });
  }
  async copyToken(machine: any) {
    await Clipboard.write({ string: machine.token });
    this.alerts.Success('Token copiado');
  }
  getLastSeen(machine: any): number | null {
    if (!machine.sensors?.length) return null;
    const times = machine.sensors
      .map((sensor: any) => sensor.last_date_time ? new Date(sensor.last_date_time).getTime() : null)
      .filter((time: number | null): time is number => time !== null && !isNaN(time));
    return times.length ? Math.max(...times) : null;
  }
  deviceStatus(machine: any): { key: DeviceStatusKey, label: string, color: string, pulse: boolean } {
    if (machine.is_active === 'N') {
      return { key: 'off', label: 'Desactivado', color: 'medium', pulse: false };
    }
    const lastSeen = this.getLastSeen(machine);
    if (lastSeen !== null && (Date.now() - lastSeen) < 10 * 60 * 1000) {
      return { key: 'online', label: 'En línea', color: 'success', pulse: true };
    }
    return { key: 'nosignal', label: 'Sin señal', color: 'warning', pulse: false };
  }
  // ================================================================ Editor de dispositivo
  generateToken(): string {
    const c: any = (globalThis as any).crypto;
    if (c?.randomUUID) return c.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
      const r = Math.random() * 16 | 0;
      return (ch === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }
  /** Token con el centro oculto: se ven los primeros 4 y los últimos 4. */
  get maskedToken(): string {
    const t = String(this.machine?.token || '');
    return this.showToken || t.length < 10 ? t : t.slice(0, 4) + '••••••••••••' + t.slice(-4);
  }
  private resetEditor() {
    this.showToken = false; this.sensorSearch = ''; this.iconFor = null; this.iconSearch = ''; this.editTok = null; this.saving = false;
    this.lookPanel = ''; this.deviceIconSearch = ''; this.colorFor = null; this.fx.open = false;
  }
  openAsNewMachine() {
    this.resetEditor();
    this.machine = {
      isNew: true, machine_name: '', machine_code: '', token: this.generateToken(), machine_icon: null, machine_image: null, latitude: null, longitude: null,
      organization_id: this.user.Company.Organizations[0].OrganizationId, sensors: [],
    };
    this.isModalOpen = true;
  }
  openAsEditMachine(machine: any) {
    this.resetEditor();
    this.machine = JSON.parse(JSON.stringify(machine));
    this.machine.isNew = false;
    this.machine.organization_id = Number(this.machine.organization_id);
    this.machine.sensors = (this.machine.sensors || []).map((s: any) => this.prepareSensor(s));
    this.isModalOpen = true;
  }
  /** Campos de trabajo del editor (los que empiezan con _ no se guardan). */
  private prepareSensor(s: any, open = false): any {
    return {
      // La fórmula empieza apagada: solo cuenta como activa si ya hay una guardada y habilitada
      ...s, formula: s.formula || '', formula_enabled: !!String(s.formula || '').trim() && s.formula_enabled !== false,
      sensor_color: s.sensor_color || null,
      _open: open, _varTouched: !!s.sensor_id, _iconTouched: !!s.sensor_id,
    };
  }
  addNewSensor() {
    const s = this.prepareSensor({ sensor_icon: 'pulse-outline', sensor_var: '', sensor_name: '', formula: '' }, true);
    this.machine.sensors.push(s);
    this.sensorSearch = '';
    this.changeDetector.detectChanges();
    setTimeout(() => document.querySelector('.dv-modal .ed-sensor:last-of-type')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  }
  get editorSensors(): any[] {
    const q = norm(this.sensorSearch);
    const list: any[] = this.machine.sensors || [];
    return q ? list.filter(s => norm(s.sensor_name).includes(q) || norm(s.sensor_var).includes(q)) : list;
  }
  trackSensor = (i: number, s: any) => s.sensor_id ?? s;
  private otherVars(sensor: any): string[] {
    return (this.machine.sensors || []).filter((x: any) => x !== sensor).map((x: any) => x.sensor_var).filter(Boolean);
  }
  /** Al escribir el nombre de un sensor nuevo se arma su variable (minúsculas) y se propone el icono. */
  onSensorName(sensor: any, value: any) {
    sensor.sensor_name = String(value ?? '');
    if (!sensor._varTouched) sensor.sensor_var = uniqueVar(slugVar(sensor.sensor_name), this.otherVars(sensor));
    if (!sensor._iconTouched) sensor.sensor_icon = suggestSensorIcon(sensor.sensor_name) || 'pulse-outline';
  }
  onSensorVar(sensor: any, ev: any) {
    const clean = cleanVarInput(ev?.target?.value ?? ev?.detail?.value ?? '');
    sensor.sensor_var = clean;
    sensor._varTouched = true;
    if (ev?.target && ev.target.value !== clean) ev.target.value = clean;
  }
  varError(sensor: any): string {
    if (!sensor.sensor_var) return 'Falta la variable';
    return this.otherVars(sensor).includes(sensor.sensor_var) ? 'Variable repetida' : '';
  }

  // ---- iconos
  toggleIcons(sensor: any) { this.iconFor = this.iconFor === sensor ? null : sensor; this.iconSearch = ''; }
  iconsOf(group: string): SensorIcon[] {
    const q = norm(this.iconSearch);
    return SENSOR_ICONS.filter(i => i.group === group && (!q || norm(i.label).includes(q) || i.kw.some(k => k.includes(q))));
  }
  selectIcon(sensor: any, icon: string) { sensor.sensor_icon = icon; sensor._iconTouched = true; this.iconFor = null; }

  // ---- apariencia del dispositivo: icono, imagen y ubicación
  toggleLook(panel: 'icon' | 'map') { this.lookPanel = this.lookPanel === panel ? '' : panel; this.deviceIconSearch = ''; }
  deviceIconsOf(group: string): SensorIcon[] {
    const q = norm(this.deviceIconSearch);
    return SENSOR_ICONS.filter(i => i.group === group && (!q || norm(i.label).includes(q) || i.kw.some(k => k.includes(q))));
  }
  selectDeviceIcon(icon: string) { this.machine.machine_icon = icon; this.machine.machine_image = null; this.lookPanel = ''; }
  async onDeviceImage(ev: any) {
    const file: File | undefined = ev?.target?.files?.[0];
    if (ev?.target) ev.target.value = '';
    if (!file) return;
    try { this.machine.machine_image = await resizeImageFile(file, 256); this.lookPanel = ''; }
    catch (e: any) { this.alerts.Error(e?.message || 'No se pudo usar la imagen'); }
    this.changeDetector.detectChanges();
  }
  setLocation(lat: any, lng: any) {
    const a = lat === '' || lat === null || lat === undefined ? null : Number(lat), b = lng === '' || lng === null || lng === undefined ? null : Number(lng);
    this.machine.latitude = a !== null && Number.isFinite(a) ? a : null;
    this.machine.longitude = b !== null && Number.isFinite(b) ? b : null;
  }

  /** Mapa del editor abierto o cerrado (se recuerda). */
  showMap = localStorage.getItem('deviceMapOpen') !== '0';
  toggleMap() { this.showMap = !this.showMap; localStorage.setItem('deviceMapOpen', this.showMap ? '1' : '0'); }
  /** Pantalla ancha: el mapa va en una columna a la derecha del editor, a todo lo alto. */
  private wideMq = window.matchMedia('(min-width: 1000px)');
  wideEditor = this.wideMq.matches;
  private onWide = (e: MediaQueryListEvent) => { this.wideEditor = e.matches; this.changeDetector.detectChanges(); };
  get splitMap(): boolean { return this.showMap && this.wideEditor; }
  ngOnDestroy() { this.wideMq.removeEventListener('change', this.onWide); }
  /** Mismo objeto mientras no cambie el punto (el campo de ubicación no se reinicia en cada ciclo). */
  private locMemo: { key: string; v: LatLng | null } = { key: '', v: null };
  get locValue(): LatLng | null {
    const key = this.hasLocation ? this.machine.latitude + ',' + this.machine.longitude : '';
    if (key !== this.locMemo.key) this.locMemo = { key, v: key ? { lat: Number(this.machine.latitude), lng: Number(this.machine.longitude) } : null };
    return this.locMemo.v;
  }
  /** Planta del dispositivo como referencia en el mapa. */
  private refMemo: { id: any; v: { point: LatLng | null; label: string } } = { id: undefined, v: { point: null, label: '' } };
  get orgRef(): { point: LatLng | null; label: string } {
    const id = this.machine?.organization_id;
    if (id !== this.refMemo.id) {
      const o = (this.user?.Company?.Organizations || []).find((x: any) => x.OrganizationId === id);
      this.refMemo = { id, v: { point: parseCoordinates(o?.Coordinates), label: o?.Name || '' } };
    }
    return this.refMemo.v;
  }
  get hasLocation(): boolean { return this.machine.latitude !== null && this.machine.latitude !== undefined && this.machine.longitude !== null && this.machine.longitude !== undefined; }

  // ---- color del sensor (null = color del tema)
  setSensorColor(sensor: any, color: string | null) { sensor.sensor_color = color || null; }

  // ---- fórmula (modal aparte)
  fnsOf(group: string): FormulaFn[] { return FORMULA_FUNCTIONS.filter(f => f.group === group); }
  private fnCache = new Map<string, FormulaFn[]>();
  /** Lista estable por grupo (para arrastrar desde la paleta). */
  fnList(group: string): FormulaFn[] {
    if (!this.fnCache.has(group)) this.fnCache.set(group, this.fnsOf(group));
    return this.fnCache.get(group)!;
  }
  /** Interruptor de la fila del sensor: al prender sin fórmula se abre el editor. */
  toggleFormula(sensor: any, on: boolean) {
    sensor.formula_enabled = on;
    if (on && !String(sensor.formula || '').trim()) this.openFx(sensor);
  }
  openFx(sensor: any) {
    const others = (this.machine.sensors || []).filter((x: any) => x !== sensor && x.sensor_var);
    this.editTok = null;
    this.fx = {
      open: true, sensor, tokens: tokenizeFormula(sensor.formula), text: sensor.formula || '', mode: 'blocks', issue: null,
      values: [
        { v: 'sensor_value', l: 'Valor', hint: 'Valor que envía el equipo', k: 'k-value' },
        { v: 'prev', l: 'Anterior', hint: 'Último valor guardado de este sensor', k: 'k-var' },
        ...others.map((x: any) => ({ v: x.sensor_var, l: x.sensor_var, hint: 'Último valor de ' + (x.sensor_name || x.sensor_var), k: 'k-var' })),
      ],
      vars: others.map((x: any) => x.sensor_var),
      test: { value: sensor.last_value ?? 100, out: null, busy: false },
    };
    this.fxCheck();
    if (this.fx.text) this.queueTest();
  }
  /** Cierra sin aplicar; si el sensor se quedó sin fórmula, el interruptor vuelve a apagado. */
  closeFx() {
    const s = this.fx.sensor;
    this.fx.open = false;
    if (s && !String(s.formula || '').trim()) s.formula_enabled = false;
  }
  applyFx() {
    this.commitEdit();
    this.fxCheck();
    if (this.fx.issue) { this.alerts.Warning(this.fx.issue.message); return; }
    if (this.fx.test.out && this.fx.test.out.ok === false && this.fx.text.trim()) { this.alerts.Warning(this.fx.test.out.error); return; }
    const s = this.fx.sensor;
    s.formula = this.fx.text.trim();
    s.formula_enabled = !!s.formula;
    this.fx.open = false;
  }
  private fxCheck() { this.fx.issue = checkFormula(this.fx.tokens, { vars: this.fx.vars }); }
  private fxSync() {
    this.fx.text = tokensToFormula(this.fx.tokens);
    this.editTok = null;
    this.fxCheck();
    this.queueTest();
  }
  /**
   * Agrega bloques en `index` (o al final) solo si la fórmula sigue teniendo sentido hasta ahí
   * (reglas de calculadora: sin dos valores u operadores seguidos, sin paréntesis vacíos, etc.).
   */
  private fxInsert(tokens: FormulaToken[], index?: number): boolean {
    const at = index === undefined || index === null ? this.fx.tokens.length : Math.max(0, Math.min(index, this.fx.tokens.length));
    const next = [...this.fx.tokens.slice(0, at), ...tokens, ...this.fx.tokens.slice(at)];
    // Al final se tolera lo incompleto; en medio debe quedar una fórmula entera
    const issue = checkFormula(at === this.fx.tokens.length ? next : next.slice(0, at + tokens.length), { partial: true, vars: this.fx.vars });
    if (issue) { this.alerts.Info(issue.message); return false; }
    this.fx.tokens = next;
    this.fxSync();
    return true;
  }
  insertFormula(text: string, index?: number) { this.fxInsert(tokenizeFormula(text), index); }
  /**
   * Agrega una función. Con clic: si ya hay una fórmula completa la envuelve (`rnd(<lo que había>, 2)`);
   * si termina en operador, paréntesis abierto o coma (o se soltó en un lugar), la agrega tal cual.
   */
  insertFn(fn: FormulaFn, index?: number) {
    const toks = this.fx.tokens;
    const last = toks[toks.length - 1];
    const open = !last || last.type === 'op' || last.type === 'sep' || last.value === '(';
    if (index !== undefined || open || !fn.insert.includes('sensor_value')) { this.fxInsert(tokenizeFormula(fn.insert), index); return; }
    if (checkFormula(toks, { vars: this.fx.vars })) { this.alerts.Info('Completa la fórmula antes de envolverla en una función'); return; }
    this.fx.tokens = tokenizeFormula(fn.insert.replace('sensor_value', tokensToFormula(toks)));
    this.fxSync();
  }
  setFormulaText(text: any) {
    this.fx.text = String(text ?? '').slice(0, 500);
    this.fx.tokens = tokenizeFormula(this.fx.text);
    this.fxCheck();
    this.queueTest();
  }
  /** Soltar en el panel: mover un bloque o agregar lo arrastrado desde la paleta. */
  dropToken(ev: CdkDragDrop<any>) {
    if (ev.previousContainer === ev.container) {
      moveItemInArray(this.fx.tokens, ev.previousIndex, ev.currentIndex);
      this.fxSync();
      return;
    }
    const d = ev.item.data;
    if (d?.fn) this.insertFn(d.fn, ev.currentIndex);
    else if (d?.text) this.insertFormula(d.text, ev.currentIndex);
  }
  /** La paleta no recibe bloques. */
  readonly noDrop = () => false;
  removeToken(i: number) { this.fx.tokens.splice(i, 1); this.fxSync(); }
  backspace() { this.fx.tokens.pop(); this.fxSync(); }
  clearFormula() { this.fx.tokens = []; this.fxSync(); }
  startEdit(i: number) {
    const t: FormulaToken = this.fx.tokens[i];
    if (t.type === 'num') this.editTok = { index: i, value: t.value };
  }
  commitEdit() {
    const e = this.editTok;
    if (!e) return;
    const n = Number(e.value);
    if (e.value !== '' && Number.isFinite(n) && this.fx.tokens[e.index]) this.fx.tokens[e.index].value = String(Math.abs(n));
    this.fxSync();
  }
  private testTimer: any = null;
  queueTest() {
    clearTimeout(this.testTimer);
    this.testTimer = setTimeout(() => this.testFormula(), 350);
  }
  /** Prueba la fórmula en el servidor (mismo motor que la ingesta) con el valor de ejemplo. */
  async testFormula() {
    const t = this.fx.test, formula = this.fx.text, sensor = this.fx.sensor;
    if (!formula.trim() || this.fx.issue) { t.out = null; t.busy = false; return; }
    t.busy = true;
    const vars: Record<string, number> = {};
    for (const x of this.machine.sensors || []) if (x !== sensor && x.sensor_var) vars[x.sensor_var] = Number(x.last_value ?? 0) || 0;
    const r = await this.api.PostRequestRenderQuiet('sensors/formula/test', { formula, value: Number(t.value) || 0, prev: sensor?.last_value ?? undefined, vars });
    if (formula !== this.fx.text) return; // llegó tarde: ya cambió
    t.busy = false;
    t.out = r?.status === 200 ? r.data?.items : { ok: false, error: 'Sin conexión para probar' };
    this.changeDetector.detectChanges();
  }
  trackTok = (_: number, t: FormulaToken) => t.id;

  // ---- exportar / importar sensores (JSON)
  exportJson() {
    const data = { device: this.machine.machine_name, sensors: exportSensors(this.machine.sensors) };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (slugVar(this.machine.machine_name) || 'dispositivo') + '-sensores.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async importJson(ev: any) {
    const file: File | undefined = ev?.target?.files?.[0];
    if (ev?.target) ev.target.value = '';
    if (!file) return;
    try {
      const list = parseSensorImport(await file.text());
      let added = 0, updated = 0;
      for (const it of list) {
        const cur = (this.machine.sensors || []).find((s: any) => s.sensor_var === it.var);
        if (cur) {
          cur.sensor_name = it.name || cur.sensor_name; cur.sensor_icon = it.icon; cur.formula = it.formula; cur.formula_enabled = !!it.formula && it.formula_enabled;
          if (it.color) cur.sensor_color = it.color;
          updated++;
        } else {
          const s = this.prepareSensor({ sensor_name: it.name, sensor_var: it.var, sensor_icon: it.icon, formula: it.formula, formula_enabled: it.formula_enabled, sensor_color: it.color || null });
          s._varTouched = true; s._iconTouched = true;
          this.machine.sensors.push(s); added++;
        }
      }
      this.alerts.Success(`Importado: ${added} nuevos, ${updated} actualizados`);
    } catch (e: any) {
      this.alerts.Error(e?.message || 'No se pudo importar');
    }
    this.changeDetector.detectChanges();
  }

  // ---- guardar
  private validate(): string {
    // Basta el nombre o el código (2026-12-07): sin nombre se usa el código
    if (!String(this.machine.machine_name || '').trim()) this.machine.machine_name = String(this.machine.machine_code || '').trim();
    if (!String(this.machine.machine_name || '').trim()) return 'Escribe el nombre o el código del dispositivo';
    for (const s of this.machine.sensors || []) {
      if (!String(s.sensor_name || '').trim()) { s._open = true; return 'Hay un sensor sin nombre'; }
      const e = this.varError(s);
      if (e) { s._open = true; return `${e}: ${s.sensor_name}`; }
      if (s.formula_enabled && s.formula?.trim()) {
        const issue = checkFormula(tokenizeFormula(s.formula), { vars: this.otherVars(s) });
        if (issue) { s._open = true; return `Fórmula de «${s.sensor_name}»: ${issue.message}`; }
      }
    }
    return '';
  }
  private sensorBody(s: any) {
    return {
      ...(s.sensor_id ? { sensor_id: s.sensor_id } : {}),
      sensor_name: String(s.sensor_name).trim(), sensor_icon: s.sensor_icon, sensor_var: s.sensor_var,
      formula: String(s.formula || '').trim(), formula_enabled: !!s.formula_enabled && !!String(s.formula || '').trim(),
      sensor_color: s.sensor_color || null,
    };
  }
  async save() {
    if (this.saving) return;
    const err = this.validate();
    if (err) { this.alerts.Warning(err); return; }
    this.saving = true;
    const sensors = (this.machine.sensors || []).map((s: any) => this.sensorBody(s));
    const look = {
      machine_icon: this.machine.machine_icon || null, machine_image: this.machine.machine_image || null,
      latitude: this.machine.latitude ?? null, longitude: this.machine.longitude ?? null,
    };
    let r: any;
    if (this.machine.isNew) {
      r = await this.api.PostRequestRenderQuiet('machines', {
        organization_id: this.machine.organization_id, code: this.machine.machine_code, token: this.machine.token,
        name: String(this.machine.machine_name).trim(), is_active: 'Y', work_center_id: 5, work_center: 'Centro de Mecanizado', machine_class: 'A1', ...look,
      });
      const id = r?.data?.result?.machine_id;
      if (id && sensors.length) {
        r = await this.api.PostRequestRenderQuiet('sensors/' + id, {
          items: sensors.map((s: any) => ({ ...s, created_by: this.user.UserId, updated_by: this.user.UserId })),
        });
      }
    } else {
      r = await this.api.PutRequestRenderQuiet('machines/' + this.machine.machine_id, {
        machine_id: this.machine.machine_id, machine_name: String(this.machine.machine_name).trim(), machine_code: this.machine.machine_code,
        organization_id: this.machine.organization_id, is_active: this.machine.is_active, sensors, ...look,
      });
    }
    this.saving = false;
    if (r && r.status < 300 && !r.data?.errorsExistFlag && !r.data?.error) {
      this.alerts.Success('Dispositivo guardado');
      this.isModalOpen = false;
      // Los editores de widgets guardan el catálogo 60 s: el dispositivo nuevo debe aparecer ya
      this.dataSvc.invalidateCatalog();
      this.getMachines();
    } else {
      this.alerts.Error(r?.data?.message || r?.data?.error || 'No se pudo guardar');
    }
    this.changeDetector.detectChanges();
  }
  async copyFromInputToken() {
    await Clipboard.write({ string: this.machine.token });
    this.alerts.Success('Token copiado');
  }
  async deleteMachine(machine_id: number = 0) {
    if (await this.alerts.ShowAlert("¿Deseas eliminar esta máquina?", "Alerta", "Atrás", "Eliminar")) {
      this.api.DeleteRequestRender('machines/' + (machine_id ? machine_id : this.machine.machine_id)).then((response: any) => {
        if (response.errorsExistFlag) {
          this.alerts.Info(response.message);
        } else {
          this.alerts.Success(response.message);
          this.getMachines()
          this.isModalOpen = false
          this.changeDetector.detectChanges()
        }
      })
    }
  }
  async removeSensor(sensor: any) {
    if (!sensor.sensor_id) {
      this.machine.sensors = this.machine.sensors.filter((se: any) => se !== sensor);
      this.changeDetector.detectChanges();
    } else
      if (await this.alerts.ShowAlert("¿Deseas eliminar este sensor?", "Alerta", "Atrás", "Eliminar")) {
        this.api.DeleteRequestRender('sensors/' + sensor.sensor_id).then((response: any) => {
          //console.log(response);
          this.machine.sensors = this.machine.sensors.filter((se: any) => se !== sensor);
          this.getMachines()
          this.changeDetector.detectChanges()
        })
      }
  }
  DeactiveDev(event: any, machine: any) {
    const isChecked = event.detail.checked;
    machine.is_active = isChecked ? 'Y' : 'N'
    this.api.PutRequestRender('updateMachineStatus/' + machine.machine_id, { is_active: isChecked ? 'Y' : 'N' }).then((response: any) => {
      //console.log(response);
      if (response.errorsExistFlag) {
        this.alerts.Info(response.message);
      } else {
        this.alerts.Success(response.message);
        this.getMachines()
        this.isModalOpen = false;
      }
    })
  }
  protected readonly ToggleMenu = ToggleMenu;
}
