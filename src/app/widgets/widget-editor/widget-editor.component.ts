import { ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output, SimpleChanges, CUSTOM_ELEMENTS_SCHEMA, ViewChild } from '@angular/core';
import { PreviewBox, defaultHeight, defaultWidth } from '../widget-layout';
import { canFit, contentZoom } from '../widget-scale';
import { observeSize } from '../size-observer';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EquipArtComponent } from '../onoff-art/equip-art.component';
import {
  IonHeader, IonFooter, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonSegment, IonSegmentButton, IonLabel,
  IonItem, IonInput, IonTextarea, IonSelect, IonSelectOption, IonToggle, IonRange, IonIcon, IonSearchbar, IonNote, IonBadge, IonSpinner, IonModal,
} from '@ionic/angular/standalone';
import { NgxColorsModule } from 'ngx-colors';
import { MapPickerComponent } from 'src/app/components/map-picker/map-picker.component';
import { addIcons } from 'ionicons';
import { addOutline, trashOutline, arrowBackOutline, checkmark, closeOutline, eyeOutline, cloudUploadOutline, downloadOutline, createOutline, gitNetworkOutline, pulseOutline, colorPaletteOutline } from 'ionicons/icons';
import { registerSensorIcons } from 'src/app/models/sensor-icons';
import { ScadaEditorComponent } from '../scada/scada-editor.component';
import { ImageCropComponent } from '../content/image-crop.component';
import { CropRect } from 'src/app/services/assets.service';
import { ScadaModel, normalizeScada } from '../scada/scada-model';
import { AssetsService } from 'src/app/services/assets.service';
import { CATEGORY_LABELS, ConfigField, EditorTab, WidgetDefinition, WidgetPreset } from '../widget-types';
import { getWidgetDefinition, widgetsByCategory } from '../widget-registry';
import {
  WidgetDraft, applyDraftToJsonParams, applyPreset, changeDraftType, createDraft, firstFreeSensor, matchPreset, newSensor, randomColor, sensorConfig, validateDraft,
} from '../widget-config';
import { WidgetHostComponent } from '../widget-host/widget-host.component';
import { INHERIT, OrgDashboardSettings, withOrgDefaults } from '../widget-appearance';
import { WidgetStyle } from '../widget-style';
import { StyleEditorComponent } from '../style-editor/style-editor.component';
import { PresetThumbComponent } from './preset-thumb.component';
import { SCALE_PRESETS, SINGLE_SCALE, guessScalePreset, normStops, scalePresetCss, stopSegments, stopsFromPreset } from '../color-scale';
import { contrastText } from '../widget-shell/widget-shell.component';
import { CHART_PALETTES } from '../chart-style';

/**
 * Editor genérico de widgets (alta y edición). Todo se genera desde el catálogo:
 *  - paso 1 (solo alta): galería de tipos por categoría con icono y búsqueda,
 *  - paso 2: formulario por pestañas (Datos / Apariencia / Avanzado) + vista previa en vivo.
 * Emite `save` con el borrador; la página hace la llamada al backend.
 */
@Component({
  selector: 'app-widget-editor',
  standalone: true,
  templateUrl: './widget-editor.component.html',
  styleUrls: ['./widget-editor.component.scss'],
  host: { class: 'ion-page' },
  imports: [CommonModule, FormsModule, NgxColorsModule, ImageCropComponent, WidgetHostComponent, StyleEditorComponent, EquipArtComponent, PresetThumbComponent,
    IonHeader, IonFooter, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonSegment, IonSegmentButton, IonLabel,
    IonItem, IonInput, IonTextarea, IonSelect, IonSelectOption, IonToggle, IonRange, IonIcon, IonSearchbar, IonNote, IonBadge, IonSpinner, IonModal,
    ScadaEditorComponent, MapPickerComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class WidgetEditorComponent implements OnChanges, OnDestroy {
  @Input() mode: 'create' | 'edit' = 'create';
  /** Borrador inicial en modo edición (draftFromWidget). */
  @Input() initialDraft: WidgetDraft | null = null;
  /** Catálogo machinesAndSensorsByOrganizations. */
  @Input() machines: any[] = [];
  @Input() existingCount = 0;
  @Input() organizationId: any = null;
  @Input() saving = false;
  /** Ajustes generales de la organización (para la vista previa y la opción "Como la organización"). */
  @Input() orgSettings: OrgDashboardSettings | null = null;
  /** Estilo del tablero (vista previa con lo que el widget hereda). */
  @Input() dashboardStyle: WidgetStyle | null = null;
  /** Medidas del tablero: la vista previa toma el tamaño real del widget (null = vista libre). */
  @Input() previewBox: PreviewBox | null = null;

  pvBox: { w: number; h: number } | null = null;
  pvScale = 1;
  pvZoom = 1;
  private pvFit = 1;
  private pvFitTimers: any[] = [];
  private stopPvObserve: () => void = () => { };
  @ViewChild('pvFrame') set pvFrameRef(ref: ElementRef<HTMLElement> | undefined) {
    this.stopPvObserve();
    this.stopPvObserve = ref ? observeSize(ref.nativeElement, this.zone, () => this.zone.run(() => this.updatePvScale())) : () => { };
  }

  @Output() save = new EventEmitter<WidgetDraft>();
  @Output() cancel = new EventEmitter<void>();

  readonly categories = widgetsByCategory();
  readonly categoryLabels = CATEGORY_LABELS;
  step: 'gallery' | 'form' = 'gallery';
  tab: EditorTab = 'datos';
  search = '';
  categoryFilter: string = 'all';
  draft: WidgetDraft | null = null;
  def: WidgetDefinition | undefined;
  validationError: string | null = null;
  previewParams: Record<string, any> | null = null;
  private previewTimer: any = null;

  constructor(private cdr: ChangeDetectorRef, private assets: AssetsService, private zone: NgZone, private host: ElementRef<HTMLElement>) {
    addIcons({ addOutline, trashOutline, arrowBackOutline, checkmark, closeOutline, eyeOutline, cloudUploadOutline, downloadOutline, createOutline, gitNetworkOutline, pulseOutline, colorPaletteOutline });
    registerSensorIcons();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['mode'] || changes['initialDraft']) {
      if (this.mode === 'edit' && this.initialDraft) {
        this.setDraft(this.initialDraft);
        this.step = 'form';
      } else if (this.mode === 'create') {
        this.draft = null;
        this.def = undefined;
        this.step = 'gallery';
      }
    }
  }

  ngOnDestroy() { clearTimeout(this.previewTimer); this.pvFitTimers.forEach(clearTimeout); this.stopPvObserve(); }

  // ------------------------------------------------------------- vista previa a tamaño real (2026-12-07)
  /** Tamaño del widget en el tablero: el medido si se edita sin cambiar de tipo; si no, el de un widget nuevo. */
  private computePvBox(): { w: number; h: number } | null {
    const b = this.previewBox, d = this.draft;
    if (!b || !d) return null;
    if (b.w && b.h && b.type === d.type) return { w: b.w, h: b.h };
    const cols = b.colW * 12 < 768 ? 1 : defaultWidth(d.type);
    return { w: Math.max(120, Math.round(cols * b.colW - b.margin)), h: Math.max(60, Math.round(defaultHeight(d.type) * b.cell - b.margin)) };
  }
  private updatePvScale() {
    const frame = this.host.nativeElement.querySelector('.preview-frame') as HTMLElement | null;
    if (!this.pvBox || !frame) return;
    const avail = frame.clientWidth - 20;                    // padding del marco
    const scale = avail > 0 ? Math.min(1, Math.floor(avail / this.pvBox.w * 100) / 100) : 1;
    if (scale !== this.pvScale) { this.pvScale = scale; this.cdr.markForCheck(); }
  }
  /** Igual que la cuadrícula: si el contenido no cabe, se reduce (hasta 50 %). */
  private schedulePvFit() {
    this.pvFitTimers.forEach(clearTimeout);
    this.pvFit = 1;
    this.applyPvZoom();
    this.pvFitTimers = [250, 700, 1500, 3000].map(ms => setTimeout(() => this.runPvFit(), ms));
  }
  private applyPvZoom() {
    const z = contentZoom(this.draft?.type, this.draft?.params?.['contentScale'], this.previewBox?.cell || 0) * this.pvFit;
    this.pvZoom = Math.round(z * 100) / 100;
    this.cdr.markForCheck();
  }
  private runPvFit(round = 0) {
    if (!this.pvBox || !canFit(this.draft?.type)) return;
    const content = this.host.nativeElement.querySelector('.pv-sim > .grid-stack-item-content');
    const body = content?.querySelector<HTMLElement>('ion-card.shell > .shell-body')
      || content?.querySelector<HTMLElement>(':scope > app-widget-host > .wa > * > ion-card > :not(ion-toolbar):not(ion-modal):not(ion-popover)');
    if (!body?.clientHeight || !body.clientWidth) return;
    if (body.scrollHeight <= body.clientHeight + 1 && body.scrollWidth <= body.clientWidth + 1) return;
    const ratio = Math.min(body.clientHeight / body.scrollHeight, body.clientWidth / body.scrollWidth);
    const next = Math.max(0.5, Math.floor(this.pvFit * ratio * 100) / 100);
    if (next >= this.pvFit) return;
    this.pvFit = next;
    this.applyPvZoom();
    if (round < 4) setTimeout(() => this.runPvFit(round + 1), 150);
  }

  // ------------------------------------------------------------- SCADA (2026-12-04)
  scadaOpen = false;
  @ViewChild(ScadaEditorComponent) scadaEditor?: ScadaEditorComponent;
  /** Cerrar con Esc o fuera del modal: el editor pregunta si hay cambios (sus botones ya lo resolvieron). */
  private scadaClosing = false;
  scadaCanDismiss = async () => {
    if (this.scadaClosing || !this.scadaEditor?.dirty) { this.scadaClosing = false; return true; }
    return window.confirm('¿Cerrar el editor sin aplicar los cambios?');
  };
  get scadaSummary() {
    const m = normalizeScada(this.draft?.params['scada']);
    return `${m.nodes.length} símbolos · ${m.links.length} tuberías`;
  }
  applyScada(m: ScadaModel) {
    if (this.draft) { this.draft.params['scada'] = m; this.changed(); }
    this.closeScada();
  }
  closeScada() {
    this.scadaClosing = true;
    this.scadaOpen = false;
    this.cdr.markForCheck();
  }

  // ------------------------------------------------------------- galería

  /**
   * Lista filtrada en caché. Antes era un getter que devolvía arreglos nuevos en cada ciclo de
   * detección de cambios: ngFor destruía y recreaba las tarjetas (ion-icon) sin parar y la
   * pantalla se congelaba.
   */
  filteredCategories = this.computeGallery();

  setCategory(category: string) {
    this.categoryFilter = category;
    this.refreshGallery();
  }

  refreshGallery() {
    this.filteredCategories = this.computeGallery();
  }

  private computeGallery() {
    const q = (this.search || '').trim().toLowerCase();
    return widgetsByCategory()
      .filter(g => this.categoryFilter === 'all' || g.category === this.categoryFilter)
      .map(g => ({
        ...g,
        items: g.items.filter(d => !q || d.label.toLowerCase().includes(q) || d.description.toLowerCase().includes(q)),
      }))
      .filter(g => g.items.length > 0);
  }

  pickType(def: WidgetDefinition) {
    const draft = this.draft ? changeDraftType(this.draft, def.type) : createDraft(def.type, this.machines, this.existingCount);
    // la ventana del tipo anterior puede no existir en el nuevo (p. ej. "Última hora" en el mapa de calor)
    if (def.dateRangeOptions && !def.dateRangeOptions.some(o => o.value === draft.dateRange)) {
      draft.dateRange = def.defaultDateRange || def.dateRangeOptions[0].value;
    }
    this.setDraft(draft);
    this.step = 'form';
    this.tab = 'datos';
  }

  backToGallery() {
    this.step = 'gallery';
    this.previewParams = null;
  }

  // ------------------------------------------------------------- formulario

  private setDraft(draft: WidgetDraft) {
    this.draft = draft;
    this.def = getWidgetDefinition(draft.type);
    // On/Off anteriores guardaban el color encendido junto al sensor: se muestra en Apariencia
    if (draft.type === 'onoff' && !draft.params['onColor']) draft.params['onColor'] = draft.params['sensors']?.[0]?.maxColor || '#22c55e';
    this.fieldsByTab = {};
    for (const f of this.def?.fields || []) (this.fieldsByTab[f.tab] ||= []).push(f);
    this.initAutoScale();
    this.syncScale();
    this.validationError = null;
    this.presetId = matchPreset(draft.params, this.def?.presets);
    this.colorPresetId = matchPreset(draft.params, this.def?.colorPresets);
    this.schedulePreview(0);
  }

  /** Campos por pestaña en caché (mismo motivo que filteredCategories: referencias estables). */
  private fieldsByTab: Record<string, ConfigField[]> = {};
  readonly noFields: ConfigField[] = [];
  fieldsFor(tab: EditorTab): ConfigField[] {
    return this.fieldsByTab[tab] || [];
  }

  /** `showWhen`: el campo solo aplica con ciertos valores de otro parámetro (p. ej. el icono no aplica al piloto). */
  isVisible(f: ConfigField): boolean {
    const w = f.showWhen;
    return !w || !this.draft || w.in.includes(this.draft.params[w.key]);
  }

  hasTab(tab: EditorTab): boolean {
    // Datos (nombre) y Apariencia (color/borde) siempre tienen campos comunes.
    return tab !== 'avanzado' || this.fieldsFor('avanzado').length > 0;
  }

  /** Llamar tras cualquier cambio del formulario. */
  changed() {
    this.validationError = null;
    const p = this.draft?.params;
    // "Por reglas" sin reglas: arranca con las de la primera plantilla con reglas (semáforo)
    if (p && p['colorMode'] === 'rules' && !(p['rules'] || []).length) {
      const withRules = this.def?.presets?.find(x => x.params['colorMode'] === 'rules');
      if (withRules) p['rules'] = JSON.parse(JSON.stringify(withRules.params['rules']));
    }
    this.syncScale();
    this.presetId = matchPreset(p || {}, this.def?.presets);
    this.colorPresetId = matchPreset(p || {}, this.def?.colorPresets);
    this.schedulePreview();
  }

  // plantillas
  presetId: string | null = null;
  colorPresetId: string | null = null;
  /** Fondo de la muestra de color: estilo (reloj), fondo del banner o color de línea (separador). */
  presetBg(p: WidgetPreset): string | null {
    const st = p.params['style'], q = p.params;
    if ('chartPalette' in q) {
      // franjas con los colores de la paleta (o los de los sensores del widget)
      const cols = (CHART_PALETTES[q['chartPalette']]?.colors || this.sensors.map(x => x.color).filter(Boolean)).slice(0, 5);
      const list = cols.length ? cols : ['#2563eb'];
      return 'linear-gradient(90deg, ' + list.map((c: string, i: number) => `${c} ${i * 100 / list.length}%, ${c} ${(i + 1) * 100 / list.length}%`).join(', ') + ')';
    }
    if (st?.bg) return st.bg2 ? `linear-gradient(${st.bgAngle ?? 135}deg, ${st.bg}, ${st.bg2})` : st.bg;
    if (q['bgColor']) return q['bgType'] === 'gradient' ? `linear-gradient(${q['angle'] ?? 120}deg, ${q['bgColor']}, ${q['bgColor2']})` : q['bgColor'];
    return q['lineColor'] || null;
  }
  presetFg(p: WidgetPreset): string | null {
    if ('chartPalette' in p.params) return '#ffffff';
    if (p.params['style']?.textColor) return p.params['style'].textColor;
    const c = p.params['bgColor'] || p.params['lineColor'];
    return c ? (contrastText(c) === 'white' ? '#ffffff' : '#111827') : null;
  }
  pickPreset(p: WidgetPreset) {
    if (!this.draft) return;
    this.draft.params = applyPreset(this.draft.params, p);
    this.changed();
    this.schedulePreview(0);
  }

  toggleValue(key: string, checked: boolean) {
    if (!this.draft) return;
    this.draft.params[key] = checked ? 'Y' : 'N';
    this.changed();
  }

  // sensores
  get sensorsCfg() { return sensorConfig(this.def); }
  get sensors(): any[] { return this.draft?.params['sensors'] || []; }
  sensorsForMachine(machineId: any): any[] {
    return this.machines.find(m => m.machine_id == machineId)?.sensors || [];
  }
  /** Un mismo sensor no se repite en el widget: en las demás filas sale deshabilitado. */
  isSensorTaken(row: any, sensorId: any): boolean {
    return this.sensors.some(o => o !== row && o.sensor_id !== '' && o.sensor_id == sensorId);
  }
  /** Icono del sensor elegido (el que se le puso en Dispositivos). */
  sensorIconOf(row: any): string {
    return this.sensorsForMachine(row.machine_id).find((x: any) => x.sensor_id == row.sensor_id)?.sensor_icon || 'pulse-outline';
  }
  /** Quedan sensores sin usar (si no, «Agregar sensor» se apaga). */
  get canAddSensor(): boolean {
    return !!firstFreeSensor(this.machines, this.sensors.map(x => x.sensor_id));
  }
  /** Al elegir un sensor: su nombre y, si tiene color propio, se propone (se puede cambiar). */
  private adoptSensor(row: any, s: any) {
    row.sensor_id = s?.sensor_id ?? '';
    row.sensor_name = s?.sensor_name ?? '';
    if (s?.sensor_color && this.sensorsCfg?.color) row.color = s.sensor_color;
  }
  onMachineChange(sensor: any) {
    const others = this.sensors.filter(o => o !== sensor).map(o => o.sensor_id);
    const list = this.sensorsForMachine(sensor.machine_id);
    this.adoptSensor(sensor, list.find((x: any) => !others.some(id => id == x.sensor_id)) ?? null);
    this.changed();
  }
  onSensorChange(sensor: any) {
    this.adoptSensor(sensor, this.sensorsForMachine(sensor.machine_id).find((x: any) => x.sensor_id == sensor.sensor_id));
    this.changed();
  }
  addSensor() {
    if (!this.draft) return;
    const last = this.sensors[this.sensors.length - 1];
    this.draft.params['sensors'] = [...this.sensors, newSensor(this.machines, this.sensors.map(x => x.sensor_id), last?.machine_id)];
    this.changed();
  }
  removeSensor(index: number) {
    if (!this.draft || this.sensors.length <= 1) return;
    this.draft.params['sensors'] = this.sensors.filter((_, i) => i !== index);
    this.changed();
  }

  // máquina (availability)
  onWidgetMachineChange() {
    if (!this.draft) return;
    const m = this.machines.find(x => x.machine_id == this.draft!.params['machine_id']);
    this.draft.params['machine_name'] = m?.machine_name ?? '';
    this.changed();
  }

  // estados (alerts)
  hasStatus(value: string): boolean { return (this.draft?.params['statuses'] || []).includes(value); }
  toggleStatus(value: string, checked: boolean) {
    if (!this.draft) return;
    const set = new Set<string>(this.draft.params['statuses'] || []);
    checked ? set.add(value) : set.delete(value);
    this.draft.params['statuses'] = [...set];
    this.changed();
  }

  // reglas (heatmap) — misma lógica que el modal anterior
  get rules(): any[] { return this.draft?.params['rules'] || []; }
  addRule() {
    if (!this.draft) return;
    const last = this.rules[this.rules.length - 1];
    const from = last ? Number(last.to) : 0;
    this.draft.params['rules'] = [...this.rules, { from, to: from + 20, name: 'Regla ' + (this.rules.length + 1), color: randomColor() }];
    this.changed();
  }
  removeRule(index: number) {
    if (!this.draft || index === 0) return;
    const rules = this.rules.filter((_, i) => i !== index);
    for (let i = 1; i < rules.length; i++) rules[i].from = rules[i - 1].to;
    this.draft.params['rules'] = rules;
    this.changed();
  }
  /** Ancho relativo de la regla en la barra (mínimo para que se lea). */
  ruleWidth(r: any): number {
    const all = this.rules, span = Math.abs(Number(all[all.length - 1]?.to) - Number(all[0]?.from)) || 1;
    return Math.max(0.12, Math.abs(Number(r.to) - Number(r.from)) / span);
  }
  onRuleToChange(index: number) {
    const rules = this.rules;
    const rule = rules[index];
    if (Number(rule.to) <= Number(rule.from)) rule.to = Number(rule.from) + 1;
    if (index < rules.length - 1) rules[index + 1].from = Number(rule.to);
    this.changed();
  }

  // escala de color por valor (indicadores, 2026-12-04)
  readonly scalePresets = Object.keys(SCALE_PRESETS).map(id => ({ id, label: SCALE_PRESETS[id].label, css: scalePresetCss(id) }));
  get stops(): { value: number; color: string }[] { return this.draft?.params['colorStops'] || []; }
  get uom(): string { return this.draft?.params['sensors']?.[0]?.uom || ''; }
  /** ON/OFF: 'bin' = señal 0/1 (encendido con 1); 'thr' = encendido desde un umbral propio. */
  onOffMode(s: any): 'bin' | 'thr' {
    const v = s?.max;
    return v === null || v === undefined || v === '' || Number(v) === 0.5 ? 'bin' : 'thr';
  }
  setOnOffMode(s: any, mode: 'bin' | 'thr') {
    if (mode === this.onOffMode(s)) return;
    s.max = mode === 'bin' ? null : 1;
    this.changed();
  }
  /** Mín. y máx. del sensor (la barra cubre ese rango). */
  get scaleRange(): [number, number] {
    const s = this.draft?.params['sensors']?.[0] || {};
    const n = (v: any, d: number) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? d : Number(v));
    let a = n(s.min, 0), b = n(s.max, 100);
    if (b < a) [a, b] = [b, a];
    return [a, b === a ? a + 1 : b];
  }
  get scalePresetId(): string | null {
    if (this.stops.length === 1) return SINGLE_SCALE;
    const cols = this.stops.map(s => String(s.color).toLowerCase()).join();
    return Object.keys(SCALE_PRESETS).find(id => SCALE_PRESETS[id].colors.join().toLowerCase() === cols) || null;
  }
  get scaleCss(): string {
    const [a, b] = this.scaleRange;
    const segs = stopSegments(normStops(this.stops), a, b, this.draft?.params['scaleBlend'] === 'smooth' ? 'smooth' : 'steps');
    return segs.length ? `linear-gradient(90deg, ${segs.map(x => `${x.color} ${x.from * 100}% ${x.to * 100}%`).join(', ')})` : 'transparent';
  }
  scalePos(v: number): number {
    const [a, b] = this.scaleRange;
    return Math.max(0, Math.min(1, (Number(v) - a) / (b - a)));
  }
  /** Rango con el que se generó la escala automática (para rehacerla si cambian mín./máx. o el sensor). */
  private autoScale: { id: string; range: string; picked?: boolean } | null = null;
  private presetStopsEqual(id: string, range: string): boolean {
    const [a, b] = range.split(',').map(Number);
    return JSON.stringify(normStops(this.draft?.params['colorStops'])) === JSON.stringify(normStops(stopsFromPreset(id, a, b)));
  }
  /**
   * Widgets con escala de color (2026-12-07): siempre «Escala». Sin tramos (o venía de Degradado / Por zonas)
   * arranca con la escala que corresponde al dato (temperatura por defecto). Si la escala sigue siendo la
   * automática, se rehace al cambiar el sensor, el mínimo o el máximo.
   */
  private syncScale() {
    const p = this.draft?.params;
    if (!p || !this.def?.fields.some(f => f.kind === 'colorScale')) return;
    const s = this.sensors[0] || {};
    const guess = guessScalePreset(s.sensor_name, s.uom);
    const range = this.scaleRange.join();
    const stops = normStops(p['colorStops']);
    const legacy = p['colorMode'] !== 'scale';
    const auto = this.autoScale;
    // sin tocar a mano: los tramos siguen siendo los de la plantilla en el rango con que se generaron
    const stillAuto = !!auto && this.presetStopsEqual(auto.id, auto.range);
    p['colorMode'] = 'scale';
    p['scaleBlend'] ||= 'steps';
    if (!stops.length || legacy) {
      p['colorStops'] = stopsFromPreset(guess, ...this.scaleRange);
      this.autoScale = { id: guess, range };
    } else if (stillAuto) {
      const id = auto!.picked ? auto!.id : guess;
      if (auto!.range !== range || auto!.id !== id) {
        p['colorStops'] = stopsFromPreset(id, ...this.scaleRange);
        this.autoScale = { id, range, picked: auto!.picked };
      }
    }
  }
  /** Al abrir: si los tramos guardados son una plantilla en el rango actual, se tratan como automáticos. */
  private initAutoScale() {
    this.autoScale = null;
    const id = this.scalePresetId, range = this.scaleRange.join();
    if (id && this.presetStopsEqual(id, range)) {
      const s = this.sensors[0] || {};
      this.autoScale = { id, range, picked: id !== guessScalePreset(s.sensor_name, s.uom) };
    }
  }
  pickScale(id: string) {
    if (!this.draft) return;
    this.draft.params['colorStops'] = stopsFromPreset(id, ...this.scaleRange);
    this.draft.params['scaleBlend'] ||= 'steps';
    this.autoScale = { id, range: this.scaleRange.join(), picked: true };
    this.changed();
  }
  private scaleStep(): number {
    const [a, b] = this.scaleRange, span = b - a;
    return span >= 50 ? 1 : span >= 5 ? 0.5 : span >= 1 ? 0.1 : 0.01;
  }
  addStop() {
    if (!this.draft) return;
    const st = [...this.stops].sort((x, y) => x.value - y.value);
    const [a, b] = this.scaleRange;
    const last = st[st.length - 1];
    // con un solo color, el segundo entra a la mitad del rango
    const value = !last ? a : st.length === 1 ? a + (b - a) / 2 : Math.min(b, Number(last.value) + (b - a) / 10);
    this.draft.params['colorStops'] = [...st, { value: +value.toFixed(4), color: randomColor() }];
    this.changed();
  }
  removeStop(i: number) {
    if (!this.draft || this.stops.length <= 1) return;
    this.draft.params['colorStops'] = this.stops.filter((_, k) => k !== i);
    this.changed();
  }
  sortStops() {
    if (!this.draft) return;
    const st = this.stops.filter(s => Number.isFinite(Number(s.value)));
    st.sort((x, y) => Number(x.value) - Number(y.value));
    this.draft.params['colorStops'] = st.map(s => ({ value: Number(s.value), color: s.color }));
    this.changed();
  }
  /** Arrastrar un corte: queda entre sus vecinos y se redondea al paso de la escala. */
  dragStop(e: PointerEvent, i: number, bar: HTMLElement) {
    if (!this.draft || i === 0) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture?.(e.pointerId);
    const [a, b] = this.scaleRange, step = this.scaleStep();
    const move = (ev: PointerEvent) => {
      const r = bar.getBoundingClientRect();
      const st = this.stops;
      const lo = Number(st[i - 1]?.value ?? a), hi = Number(st[i + 1]?.value ?? b);
      let v = a + ((ev.clientX - r.left) / r.width) * (b - a);
      v = Math.round(v / step) * step;
      st[i].value = +Math.max(lo, Math.min(hi, v)).toFixed(4);
      this.changed();
      this.cdr.markForCheck();
    };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  // anotaciones (chart)
  get annotations(): any[] { return this.draft?.params['annotations'] || []; }
  addAnnotation() {
    if (!this.draft) return;
    const last = this.annotations[this.annotations.length - 1];
    this.draft.params['annotations'] = [...this.annotations, {
      text: 'Anotación ' + (this.annotations.length + 1), y: last ? Number(last.y) + 100 : 1000, y2: null, borderColor: randomColor(),
    }];
    this.changed();
  }
  removeAnnotation(index: number) {
    if (!this.draft) return;
    this.draft.params['annotations'] = this.annotations.filter((_, i) => i !== index);
    this.changed();
  }

  // imágenes (Banner, Imagen): se suben al elegirlas; en parameters solo queda la clave
  uploadingKey: string | null = null;
  uploadError: Record<string, string> = {};
  /** Aviso de reducción (2026-12-07): «Reducida de 3,4 MB a 610 KB». */
  uploadNote: Record<string, string> = {};
  imageUrl(key: string): string | null { return this.assets.url(this.draft?.params[key]); }

  /** Imagen elegida: primero el recorte (o "Subir" tal cual); al subir se reduce el peso. */
  crop: { key: string; file: File } | null = null;
  onImagePicked(key: string, event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.draft) return;
    delete this.uploadError[key];
    delete this.uploadNote[key];
    // GIF animado sin recortar: se sube tal cual (si pesa ≤ 2 MB)
    if (file.type === 'image/gif') { this.uploadImage(key, file, null); return; }
    this.crop = { key, file };
  }
  uploadCropped(rect: CropRect | null) {
    const c = this.crop;
    this.crop = null;
    if (c) this.uploadImage(c.key, c.file, rect);
  }
  private async uploadImage(key: string, file: File, rect: CropRect | null) {
    if (!this.draft) return;
    this.uploadingKey = key;
    this.cdr.markForCheck();
    const res = await this.assets.upload(file, this.organizationId, rect);
    this.uploadingKey = null;
    if (res.asset && this.draft) {
      this.draft.params[key] = res.asset.key;
      const size = (b: number) => b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
      if (res.asset.size && file.size > res.asset.size * 1.15) this.uploadNote[key] = `Reducida de ${size(file.size)} a ${size(res.asset.size)}`;
      this.changed();
    } else {
      this.uploadError[key] = res.error || 'No se pudo subir';
    }
    this.cdr.markForCheck();
  }

  removeImage(key: string) {
    if (!this.draft) return;
    delete this.draft.params[key];
    this.changed();
  }

  downloadImage(key: string) {
    const k = this.draft?.params[key];
    if (k) this.assets.download(k, this.draft?.name || 'imagen');
  }

  // ------------------------------------------------------------- vista previa / guardar

  /** La vista previa sigue al formulario casi al instante (solo se agrupan las teclas seguidas). */
  private schedulePreview(delay = 120) {
    clearTimeout(this.previewTimer);
    this.previewTimer = setTimeout(() => {
      if (!this.draft) { this.previewParams = null; return; }
      const dateRange = this.mode === 'create' && !this.def?.dateRangeOptions ? 'last7days' : this.draft.dateRange;
      // Nueva referencia → el host recrea el widget con la configuración actual.
      this.previewParams = applyDraftToJsonParams(
        { dashboard_id: -1, organization_id: this.organizationId },
        { ...this.draft, dateRange });
      this.pvBox = this.computePvBox();
      this.cdr.markForCheck();
      if (this.pvBox) { setTimeout(() => this.updatePvScale()); this.schedulePvFit(); }
    }, delay);
  }

  submit() {
    if (!this.draft) return;
    this.validationError = validateDraft(this.draft);
    if (this.validationError) return;
    this.save.emit(this.draft);
  }

  // ------------------------------------------------------------- apariencia (común a todos los tipos)
  readonly radiusOptions = [
    { value: '0', label: 'Rectas' }, { value: '8', label: 'Redondeadas (8 px)' }, { value: '20', label: 'Muy redondeadas (20 px)' },
  ];

  /** Valor actual (string) de una clave de apariencia del widget; 'inherit' si no la define. */
  appearance(key: 'headerStyle' | 'titleAlign' | 'cardRadius'): string {
    const v = this.draft?.params[key];
    return v === undefined || v === null || v === '' ? INHERIT : String(v);
  }

  setAppearance(key: 'headerStyle' | 'titleAlign' | 'cardRadius', value: string) {
    if (!this.draft) return;
    if (value === INHERIT) delete this.draft.params[key];
    else this.draft.params[key] = key === 'cardRadius' ? Number(value) : value;
    this.changed();
  }

  orgLabel(key: 'headerStyle' | 'titleAlign' | 'cardRadius'): string {
    const o = withOrgDefaults(this.orgSettings);
    if (key === 'headerStyle') return o.headerStyle === 'none' ? 'sin color' : 'con color';
    if (key === 'titleAlign') return o.titleAlign === 'center' ? 'centrado' : 'a la izquierda';
    return o.cardRadius === 0 ? 'rectas' : o.cardRadius + ' px';
  }

  /** Estilo propio del widget (parameters.style); vacío = hereda el del tablero. */
  get widgetStyle(): WidgetStyle { return this.draft?.params['style'] || {}; }
  setWidgetStyle(style: WidgetStyle) {
    if (!this.draft) return;
    if (Object.keys(style).length) this.draft.params['style'] = style;
    else delete this.draft.params['style'];
    this.changed();
  }

  trackByIndex(i: number) { return i; }
  trackByCategory(_: number, g: { category: string }) { return g.category; }
  trackByType(_: number, d: WidgetDefinition) { return d.type; }
  // ---------------------------------------------------------------- Puntos del mapa
  mapPointIndex = 0;
  get mapPoints(): any[] { return Array.isArray(this.draft?.params['points']) ? this.draft!.params['points'] : []; }
  addMapPoint() {
    if (!this.draft) return;
    const last = this.mapPoints[this.mapPoints.length - 1];
    const palette = ['#3880ff', '#eb445a', '#2dd36f', '#ffc409', '#8b5cf6', '#06b6d4'];
    // Junto al anterior (o sin lugar: el mapa abre en su vista general hasta que se toque)
    const p = { label: 'Punto ' + (this.mapPoints.length + 1), lat: last?.lat != null ? Number(last.lat) + 0.0004 : null, lng: last?.lng != null ? Number(last.lng) + 0.0004 : null,
      color: palette[this.mapPoints.length % palette.length] };
    this.draft.params['points'] = [...this.mapPoints, p];
    this.mapPointIndex = this.mapPoints.length - 1;
    this.changed();
  }
  removeMapPoint(i: number) {
    if (!this.draft) return;
    this.draft.params['points'] = this.mapPoints.filter((_, k) => k !== i);
    this.mapPointIndex = Math.max(0, Math.min(this.mapPointIndex, this.mapPoints.length - 1));
    this.changed();
  }
  moveMapPoint(lat: number, lng: number) {
    const p = this.mapPoints[this.mapPointIndex];
    if (!p) return;
    p.lat = Math.round(lat * 1e6) / 1e6; p.lng = Math.round(lng * 1e6) / 1e6;
    this.changed();
  }

  trackByKey(i: number, f: ConfigField) { return f.kind + ':' + ((f as any).key ?? i) + ':' + ((f as any).label ?? ''); }
}
