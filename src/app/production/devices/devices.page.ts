import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit } from '@angular/core';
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
  alertCircleOutline, checkmarkCircleOutline, codeSlashOutline, appsOutline, backspaceOutline, flaskOutline
} from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { Clipboard } from '@capacitor/clipboard';
import { PermissionsService } from 'src/app/services/permissions.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ToggleMenu } from 'src/app/models/design';
import { CustomTooltipDirective } from 'app-tooltip.directive';
import { DragDropModule, CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';
import { SENSOR_ICONS, SENSOR_ICON_GROUPS, SensorIcon, norm, sensorIconLabel, suggestSensorIcon } from 'src/app/models/sensor-icons';
import {
  FORMULA_FN_GROUPS, FORMULA_FUNCTIONS, FORMULA_OPERATORS, FormulaFn, FormulaToken, cleanVarInput, exportSensors, parseSensorImport, slugVar,
  tokenLabel, tokenizeFormula, tokensToFormula, uniqueVar
} from 'src/app/models/sensor-formula';

type DeviceStatusKey = 'online' | 'nosignal' | 'off';

@Component({
  selector: 'app-devices',
  templateUrl: './devices.page.html',
  styleUrls: ['./devices.page.scss'],
  standalone: true,
  imports: [ThemeToggleComponent, CommonModule, FormsModule, IonContent, IonHeader, IonTitle, IonToolbar, IonFooter, IonButtons, IonButton, IonIcon, IonItem, IonToggle,
    CustomTooltipDirective, DragDropModule, IonSpinner, IonRefresher, IonRefresherContent, IonCard, IonMenuButton, IonPopover, IonList, IonModal, IonInput, IonSelect, IonSelectOption],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DevicesPage implements OnInit {
  organizations: any = []
  /** Organizaciones filtradas por búsqueda y estado (lo que se pinta). */
  visibleOrgs: any[] = [];
  loaded = false;
  search = '';
  statusFilter: DeviceStatusKey | 'all' = 'all';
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
  /** Bloque numérico en edición: sensor + índice. */
  editTok: { sensor: any; index: number; value: string } | null = null;
  readonly tokenLabel = tokenLabel;
  readonly iconLabel = sensorIconLabel;

  user: any = {}
  constructor(
    private api: ApiService,
    private alerts: AlertsService,
    public permissions: PermissionsService,
    private changeDetector: ChangeDetectorRef) {
    addIcons({
      add, analyticsOutline, businessOutline, calculatorOutline, closeOutline, createOutline, searchOutline, timeOutline, openOutline, closeCircleOutline,
      menuOutline, hardwareChipOutline, ellipsisVertical, addCircleOutline, pencilOutline, trashOutline, copyOutline, addOutline, checkmarkOutline, checkmark,
      documentOutline, speedometerOutline, keyOutline, eyeOutline, eyeOffOutline, chevronDownOutline, downloadOutline, cloudUploadOutline, alertCircleOutline,
      checkmarkCircleOutline, codeSlashOutline, appsOutline, backspaceOutline, flaskOutline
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
  }
  ionViewDidEnter() {
    this.getMachines()
  }
  getMachines() {
    const orgsIds = this.user.Company.Organizations.map((org: any) => org.OrganizationId).join(',');//IDs separados por coma (,)
    this.api.GetRequestRender('machinesAndSensorsByOrganizations?organizations=' + orgsIds).then((response: any) => {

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
    })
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
    this.visibleOrgs = (this.organizations || []).map((org: any) => {
      const devices = org.devices.filter((m: any) => {
        const k = this.deviceStatus(m).key;
        stats['all']++; stats[k]++;
        return matches(m) && (this.statusFilter === 'all' || this.statusFilter === k);
      });
      return { ...org, devices };
    }).filter((org: any) => org.devices.length);
    this.stats = stats;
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
  /** Abre el histórico con el dispositivo (y sensor) ya elegidos. */
  goHistory(machine: any, sensor?: any) {
    const sensorId = sensor?.sensor_id ?? machine.sensors?.[0]?.sensor_id;
    if (!sensorId) return;
    this.router.navigate(['/historical-details'], {
      queryParams: { org: machine.organization_id, machine: machine.machine_id, sensor: sensorId },
    });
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
  }
  openAsNewMachine() {
    this.resetEditor();
    this.machine = {
      isNew: true, machine_name: '', machine_code: '', token: this.generateToken(),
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
      ...s, formula: s.formula || '', formula_enabled: s.formula_enabled !== false,
      _tokens: tokenizeFormula(s.formula), _open: open, _varTouched: !!s.sensor_id, _iconTouched: !!s.sensor_id,
      _test: { value: s.last_value ?? 100, out: null as any, busy: false }, _mode: 'blocks',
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

  // ---- fórmula
  /** Otras variables del dispositivo que la fórmula puede usar. */
  formulaVarsFor(sensor: any): { v: string; l: string }[] {
    return (this.machine.sensors || []).filter((x: any) => x !== sensor && x.sensor_var).map((x: any) => ({ v: x.sensor_var, l: x.sensor_name || x.sensor_var }));
  }
  fnsOf(group: string): FormulaFn[] { return FORMULA_FUNCTIONS.filter(f => f.group === group); }
  private syncFormula(sensor: any) {
    sensor.formula = tokensToFormula(sensor._tokens);
    this.editTok = null;
    this.queueTest(sensor);
  }
  insertFormula(sensor: any, text: string) {
    sensor._tokens = [...(sensor._tokens || []), ...tokenizeFormula(text)];
    this.syncFormula(sensor);
  }
  /**
   * Agrega una función. Si ya hay una fórmula completa la envuelve (`rnd(<lo que había>, 2)`);
   * si termina en operador, paréntesis abierto o coma, la agrega al final.
   */
  insertFn(sensor: any, fn: FormulaFn) {
    const toks: FormulaToken[] = sensor._tokens || [];
    const last = toks[toks.length - 1];
    const open = !last || last.type === 'op' || last.type === 'sep' || last.value === '(';
    if (open || !fn.insert.includes('sensor_value')) sensor._tokens = [...toks, ...tokenizeFormula(fn.insert)];
    else sensor._tokens = tokenizeFormula(fn.insert.replace('sensor_value', tokensToFormula(toks)));
    this.syncFormula(sensor);
  }
  setFormulaText(sensor: any, text: any) {
    sensor.formula = String(text ?? '').slice(0, 500);
    sensor._tokens = tokenizeFormula(sensor.formula);
    this.queueTest(sensor);
  }
  dropToken(ev: CdkDragDrop<any[]>, sensor: any) {
    moveItemInArray(sensor._tokens, ev.previousIndex, ev.currentIndex);
    this.syncFormula(sensor);
  }
  removeToken(sensor: any, i: number) { sensor._tokens.splice(i, 1); this.syncFormula(sensor); }
  backspace(sensor: any) { sensor._tokens.pop(); this.syncFormula(sensor); }
  clearFormula(sensor: any) { sensor._tokens = []; this.syncFormula(sensor); }
  startEdit(sensor: any, i: number) {
    const t: FormulaToken = sensor._tokens[i];
    if (t.type === 'num') this.editTok = { sensor, index: i, value: t.value };
  }
  commitEdit() {
    const e = this.editTok;
    if (!e) return;
    const n = Number(e.value);
    if (e.value !== '' && Number.isFinite(n)) e.sensor._tokens[e.index].value = String(n);
    this.syncFormula(e.sensor);
  }
  private testTimers = new WeakMap<any, any>();
  queueTest(sensor: any) {
    clearTimeout(this.testTimers.get(sensor));
    this.testTimers.set(sensor, setTimeout(() => this.testFormula(sensor), 350));
  }
  /** Prueba la fórmula en el servidor (mismo motor que la ingesta) con el valor de ejemplo. */
  async testFormula(sensor: any) {
    const t = sensor._test;
    if (!sensor.formula?.trim()) { t.out = null; return; }
    t.busy = true;
    const vars: Record<string, number> = {};
    for (const x of this.machine.sensors || []) if (x !== sensor && x.sensor_var) vars[x.sensor_var] = Number(x.last_value ?? 0) || 0;
    const formula = sensor.formula;
    const r = await this.api.PostRequestRenderQuiet('sensors/formula/test', { formula, value: Number(t.value) || 0, prev: sensor.last_value ?? undefined, vars });
    if (formula !== sensor.formula) return; // llegó tarde: ya cambió
    t.busy = false;
    t.out = r?.status === 200 ? r.data?.items : { ok: false, error: 'Sin conexión para probar' };
    this.changeDetector.detectChanges();
  }
  openFormula(sensor: any) { if (sensor.formula && !sensor._test.out) this.queueTest(sensor); }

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
          cur.sensor_name = it.name || cur.sensor_name; cur.sensor_icon = it.icon; cur.formula = it.formula; cur.formula_enabled = it.formula_enabled;
          cur._tokens = tokenizeFormula(it.formula); cur._test.out = null; updated++;
        } else {
          const s = this.prepareSensor({ sensor_name: it.name, sensor_var: it.var, sensor_icon: it.icon, formula: it.formula, formula_enabled: it.formula_enabled });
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
    if (!String(this.machine.machine_name || '').trim()) return 'Falta el nombre del dispositivo';
    for (const s of this.machine.sensors || []) {
      if (!String(s.sensor_name || '').trim()) { s._open = true; return 'Hay un sensor sin nombre'; }
      const e = this.varError(s);
      if (e) { s._open = true; return `${e}: ${s.sensor_name}`; }
      if (s.formula_enabled && s._test?.out && s._test.out.ok === false && s.formula?.trim()) { s._open = true; return `Fórmula de «${s.sensor_name}»: ${s._test.out.error}`; }
    }
    return '';
  }
  private sensorBody(s: any) {
    return {
      ...(s.sensor_id ? { sensor_id: s.sensor_id } : {}),
      sensor_name: String(s.sensor_name).trim(), sensor_icon: s.sensor_icon, sensor_var: s.sensor_var,
      formula: String(s.formula || '').trim(), formula_enabled: s.formula_enabled !== false,
    };
  }
  async save() {
    if (this.saving) return;
    this.commitEdit();
    const err = this.validate();
    if (err) { this.alerts.Warning(err); return; }
    this.saving = true;
    const sensors = (this.machine.sensors || []).map((s: any) => this.sensorBody(s));
    let r: any;
    if (this.machine.isNew) {
      r = await this.api.PostRequestRenderQuiet('machines', {
        organization_id: this.machine.organization_id, code: this.machine.machine_code, token: this.machine.token,
        name: String(this.machine.machine_name).trim(), is_active: 'Y', work_center_id: 5, work_center: 'Centro de Mecanizado', machine_class: 'A1',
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
        organization_id: this.machine.organization_id, is_active: this.machine.is_active, sensors,
      });
    }
    this.saving = false;
    if (r && r.status < 300 && !r.data?.errorsExistFlag && !r.data?.error) {
      this.alerts.Success('Dispositivo guardado');
      this.isModalOpen = false;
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
