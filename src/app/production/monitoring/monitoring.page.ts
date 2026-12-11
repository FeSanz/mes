import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { rememberDashboard } from 'src/app/guards/session-start.guard';
import { dashNumericId, dashPublicId, learnDashIds } from 'src/app/models/dashboard-ids';
import { SHARE_DEFAULTS, ShareOptions, isShareToken } from 'src/app/models/share-link';
import { DashboardShareComponent } from 'src/app/widgets/dashboard-share/dashboard-share.component';
import { FormsModule } from '@angular/forms';
import { CommonModule, Location } from '@angular/common';
import {
  IonContent, IonHeader, IonFooter, IonTitle, IonToolbar, IonButtons, IonMenuButton, IonIcon, IonFab, IonFabButton, IonItem, IonButton, IonSelectOption, IonAccordion, IonAccordionGroup,
  IonText, IonModal, IonInput, IonSelect, IonLoading, IonRippleEffect, IonToggle, IonSegment, IonSegmentButton, IonLabel,
  IonPopover, IonList, IonCheckbox, IonSpinner, IonActionSheet
} from '@ionic/angular/standalone';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { AiService } from 'src/app/services/ai.service';
import { DashboardRestructureComponent } from 'src/app/widgets/dashboard-ai/dashboard-restructure.component';
import { AiSetupComponent } from 'src/app/widgets/dashboard-ai/ai-setup.component';
import { ChartsComponent } from 'src/app/components/charts/charts.component';
import { NgxColorsModule } from 'ngx-colors';
import { addIcons } from 'ionicons';
import { linkOutline, addCircleOutline, addOutline, checkmark, contractOutline, expandOutline, menuOutline, trashOutline, pencilOutline, duplicateOutline, gridOutline, moveOutline, add, settingsOutline,
  calendarOutline, ellipsisVertical, tvOutline, imageOutline, documentOutline, downloadOutline, cloudUploadOutline, copyOutline, closeOutline,
  scanOutline, albumsOutline, pulseOutline, calculatorOutline, chevronDownOutline, eyeOffOutline, chevronForwardOutline, colorPaletteOutline, hardwareChipOutline, arrowUpOutline, arrowDownOutline,
  speedometerOutline, flashOutline, thermometerOutline, waterOutline, constructOutline, cubeOutline, statsChartOutline, alertCircleOutline,
  swapVerticalOutline, refreshOutline, layersOutline, resizeOutline, pauseOutline, playOutline, syncOutline, sparklesOutline } from 'ionicons/icons';
import { ActivatedRoute, Router } from '@angular/router';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { PermissionsService } from 'src/app/services/permissions.service';
import { ResizeEvent, ResizableModule } from 'angular-resizable-element';
import { ToggleMenu } from 'src/app/models/design';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { WidgetHostComponent } from 'src/app/widgets/widget-host/widget-host.component';
import { WidgetEditorComponent } from 'src/app/widgets/widget-editor/widget-editor.component';
import {
  WidgetDraft, normalizeLegacy, draftFromWidget, buildCreateBody, buildUpdateBody, applyDraftToJsonParams,
} from 'src/app/widgets/widget-config';
import { DashboardGridComponent, GridLayoutItem } from 'src/app/widgets/dashboard-grid/dashboard-grid.component';
import { GRID_COLUMNS, PreviewBox, defaultWidth, nextFreeLayout, readLayout, sameLayout } from 'src/app/widgets/widget-layout';

/**
 * Ajustes de organización y de tablero ya consultados (memoria de la sesión): al volver a un tablero se
 * pintan al instante con el último valor y se actualizan en segundo plano. Evita ver los widgets primero
 * sin estilo y luego con estilo.
 */
const SETTINGS_CACHE = new Map<string, { ok: boolean; available?: boolean; settings?: any; brand?: any }>();

/** Ancho inicial (de 12) de los widgets de contenido al crearlos. */
import { OrgDashboardSettings, resolveTheme, withOrgDefaults } from 'src/app/widgets/widget-appearance';
import { ThemeService } from 'src/app/services/theme.service';
import { RealtimeService } from 'src/app/services/realtime.service';
import { setChangeScope } from 'src/app/models/change-origin';
import { Subscription, skip } from 'rxjs';
import { DASHBOARD_THEMES, DashboardTheme, SHAPE_PRESETS, ShapePreset, ThemePreview, ThemeTint, applyShape, currentTint, matchShape, matchTheme, pickStyle, shapeOnly, stylePreview, themePreview, tintTheme } from 'src/app/widgets/dashboard-themes';
import { WidgetStyle, pageBackground, sanitizeStyle } from 'src/app/widgets/widget-style';
import { StyleEditorComponent } from 'src/app/widgets/style-editor/style-editor.component';
import { DASHBOARD_RANGES, isDashboardRange, supportsDashboardRange } from 'src/app/widgets/dashboard-range';
import {
  DashboardExport, TransferRef, applyMapping, bottomOf, buildExport, collectRefs, fileSafe, initialMapping, parseExport,
} from 'src/app/widgets/dashboard-transfer';
import { captureBlocks, captureElement, downloadCanvas, downloadDataUrl, downloadText, snapshotToPdf } from 'src/app/widgets/dashboard-snapshot';
import { WIDGET_PNG_EVENT, WidgetPngRequest } from 'src/app/widgets/widget-png';
import {
  DENSITY_OPTIONS, DashboardView, FIT_OPTIONS, REFRESH_OPTIONS, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP, compactAppearance, densityMargin, mergeAppearance, sanitizeView,
} from 'src/app/widgets/dashboard-settings';
import { DASHBOARD_TEMPLATES, DashboardTemplate, autoAssign, deviceTemplate } from 'src/app/widgets/dashboard-templates';
import { AppearanceFieldsComponent } from 'src/app/widgets/appearance-fields/appearance-fields.component';
import {
  DashSection, SECTION_COLORS, SECTION_ICONS, groupBySection, layoutInSection, moveItem, sortSections,
} from 'src/app/widgets/dashboard-sections';
import { GRID_CELL_HEIGHT, resolveLayouts } from 'src/app/widgets/widget-layout';
import { responsiveCellHeight, scaleValue } from 'src/app/widgets/widget-scale';

import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

export interface SensorData {
  [key: string]: any;
}

export type ChartOptions = {
  series: ApexAxisChartSeries;
  chart: ApexChart;
  xaxis: ApexXAxis;
  yaxis: ApexYAxis;
  stroke: ApexStroke;
  tooltip: ApexTooltip;
  dataLabels: ApexDataLabels;
};
@Component({
  selector: 'app-monitoring',
  templateUrl: './monitoring.page.html',
  styleUrls: ['./monitoring.page.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [DashboardShareComponent, DashboardRestructureComponent, AiSetupComponent, ThemeToggleComponent, CommonModule, FormsModule, WidgetHostComponent, WidgetEditorComponent, DashboardGridComponent, NgxColorsModule, StyleEditorComponent, AppearanceFieldsComponent,
    IonContent, IonHeader, IonFooter, IonTitle, IonToolbar, IonButtons, IonMenuButton, IonIcon, IonFab, IonFabButton, IonAccordion, IonAccordionGroup,
    IonItem, IonButton, IonSelectOption, IonText, IonModal, IonInput, IonSelect, IonLoading, DragDropModule, ResizableModule, IonRippleEffect, IonToggle, IonSegment, IonSegmentButton, IonLabel,
    IonPopover, IonList, IonCheckbox, IonSpinner, IonActionSheet]
})
export class MonitoringPage {
  sensorData: SensorData[] = [];
  general = {
    color: "#198bfd",
    borderFlag: 'N',
    sensorColor: "#c2185b"
  }
  isGeneralModalOpen = false
  isModalOpen = false;
  isDragging = false;
  newWidgetData: any = {
    name: "",
    color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0'),
    font_size: "100px",
    enabledFlag: 'Y',
    sensors: [
      {
        machine_id: "",
        sensor_name: "",
        sensor_id: "",
        color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0'),
        min: 0,
        uom: "",
        max: 100,
        minColor: '#ff8300',
        maxColor: '#198bfd'
      }
    ],
    rules: [{
      from: 0,
      to: 100,
      name: "Regla 1",
      color: "#003699ff"
    }],
    widgetType: "",
    chartType: "",
    border: 'Y',
    radius: 0,
    aggregation: 'avg',
    showNumber: 'N',
    shades: 'N',
    yMax: '',
    yMin: ''
  }
  user: any = {}
  private _widgets: any[] = [];
  /** Widgets del tablero; al reemplazar la lista se reparten en secciones (Fase 4). */
  get widgets(): any { return this._widgets; }
  set widgets(v: any) { this._widgets = v || []; this.regroup(); }
  machines: any = []
  dashboardData: any = {
    group_name: "",
    organization_name: ""
  }
  shouldRefresh = false;
  /** Editor genérico (Fase 2). `localStorage.widgetEditor = 'legacy'` vuelve a los modales anteriores. */
  useNewEditor = localStorage.getItem('widgetEditor') !== 'legacy';
  editor: { open: boolean; mode: 'create' | 'edit'; draft: WidgetDraft | null; widget: any; saving: boolean } =
    { open: false, mode: 'create', draft: null, widget: null, saving: false };
  /** Cuadrícula 2D (Fase 3). `localStorage.dashboardLayout = 'legacy'` vuelve a la fila CDK anterior. */
  useGrid = localStorage.getItem('dashboardLayout') !== 'legacy';
  editLayout = false;
  layoutStatus = '';
  dashboardLoaded = false;
  @ViewChild('grid') gridCmp?: DashboardGridComponent;
  private pendingLayout: GridLayoutItem[] | null = null;
  private layoutTimer: any = null;
  private layoutBatchUnavailable = false;
  /** Apariencia general de la organización (guardada) y borrador del modal general (vista previa en vivo). */
  orgSettings: OrgDashboardSettings = {};
  private savedOrgSettings: OrgDashboardSettings = {};
  orgSettingsDraft = withOrgDefaults(null);
  orgSettingsAvailable = true;
  /** Nombre y logo de la organización del tablero (encabezado y PDF), 2026-12-08. */
  orgBrand: { name: string; image?: string | null; icon?: string | null } | null = null;
  savingOrgSettings = false;
  id: any = null
  availableIcons = [
    { name: 'motor', file: 'motor.png' },
    { name: 'pump', file: 'pump.png' },
    { name: 'idea', file: 'idea.png' }
  ];
  // El tipo "asistente" del catalogo. No es un widget: no crea fila en
  // mes_dashboards ni tarjeta en el tablero -- guarda la llave del LLM y
  // enciende AI_FLAG para TODA la compañia; el chat sigue siendo la burbuja.
  aiProviders: any[] = [];
  aiCredenciales: any[] = [];
  aiForm = { provider: 'groq', api_key: '', model: '', base_url: '' };
  constructor(
    private api: ApiService,
    private router: Router,
    private route: ActivatedRoute,
    private alerts: AlertsService,
    private ai: AiService,
    public permissions: PermissionsService,
    private changeDetector: ChangeDetectorRef,
    private dataSvc: DashboardDataService,
    private location: Location,
    private hostEl: ElementRef<HTMLElement>,
    private theme: ThemeService,
    private wsChanges: WebSocketService,
    private realtime: RealtimeService) {
    window.addEventListener(WIDGET_PNG_EVENT, this.onWidgetPng);
    window.addEventListener('realtime:stale', this.onStale);
    addIcons({ sparklesOutline, linkOutline, pauseOutline, playOutline, syncOutline, menuOutline, pencilOutline, addCircleOutline, trashOutline, checkmark, addOutline, contractOutline, expandOutline, duplicateOutline, gridOutline, moveOutline, add, settingsOutline,
      calendarOutline, ellipsisVertical, tvOutline, imageOutline, documentOutline, downloadOutline, cloudUploadOutline, copyOutline, closeOutline,
      scanOutline, albumsOutline, pulseOutline, calculatorOutline, chevronDownOutline, eyeOffOutline, chevronForwardOutline, colorPaletteOutline, hardwareChipOutline, arrowUpOutline, arrowDownOutline,
      speedometerOutline, flashOutline, thermometerOutline, waterOutline, constructOutline, cubeOutline, statsChartOutline, alertCircleOutline,
      swapVerticalOutline, refreshOutline, layersOutline, resizeOutline });
    this.user = JSON.parse(String(localStorage.getItem("userData")))
    const nav = this.router.getCurrentNavigation();
    const state: any = nav?.extras?.state;

    this.id = dashNumericId(this.route.snapshot.paramMap.get('groupId'));
    // Enlace compartido (/dashboard/<uuid>): solo lectura, sin sesión; el id real llega con el tablero
    if (isShareToken(this.id)) { this.shared = true; this.shareToken = String(this.id).toLowerCase(); this.id = null; }
    this.readKioskParams();
    this.dashRange = this.initialRange();
    this.watchAppTheme();
    // Preferencia del usuario: tableros con su estilo o con el tema general (Perfil → Apariencia)
    this.themeSub = this.theme.state$.pipe(skip(1)).subscribe(() => this.applyStyleVariant());
    // Si Angular reutiliza la página al cambiar de tablero (/dashboard/:id), se recarga aquí.
    this.route.paramMap.subscribe(pm => {
      const gid = dashNumericId(pm.get('groupId'));
      if (!this.shared && gid && this.id && gid !== String(this.id)) this.switchDashboard(gid, false);
    });
    // Tablero recién creado desde el menú con plantilla (?tpl=machine): se abre la plantilla al cargar.
    this.route.queryParamMap.subscribe(q => { const t = q.get('tpl'); if (t) this.pendingTemplate = t; });
    this.general.color = '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0')
    this.general.sensorColor = '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0')
    this.general.borderFlag = 'N'
    //this.activatedRoute.snapshot.paramMap.get('id') as string;
    /*if (state?.dash) {
      this.dashboardData = state?.dash
      console.log(this.dashboardData);

      localStorage.setItem('dashData', JSON.stringify(state?.dash))
    } else {
      const id = this.route.snapshot.paramMap.get('groupId');
      this.dashboardData = JSON.parse(localStorage.getItem('dashData') || '{}');
    }*/
    /*
    this.sensorData = [];
    this.isModalOpen = false;
    this.isDragging = false;
    this.newWidgetData = {
      name: "",
      color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0'),
      sensors: [
        {
          machine_id: "",
          sensor_name: "",
          sensor_id: "",
          color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0'),
          min: 0,
          max: 100,
          minColor: '#ff8300',
          maxColor: '#198bfd'
        }
      ],
      widgetType: "",
      chartType: ""
    }
    this.widgets = []
    this.machines = []
    this.shouldRefresh = false;*/
  }
  private viewActive = false;

  // ---- Tablero compartido por enlace, solo lectura (2026-12-05) ----
  /** Se abrió con /dashboard/<uuid>: no se edita nada y solo se ofrece lo que permite el enlace. */
  shared = false;
  shareToken: string | null = null;
  /** Lo que permite el enlace abierto (en un tablero normal todo está permitido). */
  shareOptions: ShareOptions = { live: true, fullscreen: true, theme: true, range: true, hideBar: true, png: true, pdf: true, widget: true, tv: true };
  /** El enlace no existe o se dejó de compartir. */
  shareError = false;
  allows(k: keyof ShareOptions): boolean { return !this.shared || !!this.shareOptions[k]; }
  get shareHasMore(): boolean { return (['hideBar', 'tv', 'png', 'pdf', 'widget'] as (keyof ShareOptions)[]).some(k => this.shareOptions[k]); }
  /** Dirección de este tablero (con el uuid si es un enlace compartido). */
  private basePath(): string { return '/dashboard/' + (this.shareToken || dashPublicId(this.id) || this.id); }

  private async loadShared() {
    const res = await this.api.GetRequestRenderQuiet('public/dashboards/' + this.shareToken);
    if (!this.okRes(res) || !res!.data?.dashboardData) {
      this.shareError = true;
      this.changeDetector.detectChanges();
      return;
    }
    const d = res!.data;
    this.shareError = false;
    this.shareOptions = { ...SHARE_DEFAULTS, ...(d.options || {}) };
    this.id = String(d.dashboardData.dashboard_group_id);
    this.dashboardData = d.dashboardData;
    this.dashboardSettingsAvailable = false;
    this.savedDashboardSettings = this.parseGroupSettings(d.settings);
    this.resetDashboardSettings();
    this.savedOrgSettings = d.orgSettings || {};
    this.orgBrand = { name: d.dashboardData.organization_name || '', image: d.dashboardData.organization_image || null, icon: d.dashboardData.organization_icon || null };
    this.resetOrgSettingsDraft();
    this.sectionsAvailable = false;                      // sin edición de secciones
    this.sections = sortSections(d.sections || []);
    this.migration = { available: false, version: Number(d.version) || 1, current: 2, backups: [] };
    if (this.migration.version >= 2) this.useGrid = true;
    this.widgets = (d.items || []).map((item: any, index: number) => normalizeLegacy(item, index));
    this.regroup();
    this.dashboardLoaded = true;
    if (!this.useGrid) setTimeout(() => this.simulateResizeForAllWidgets(), 100);
    this.changeDetector.detectChanges();
  }

  // ---- Tiempo real: cambios hechos por otros clientes + pausa de datos (2026-12-04) ----
  /** Otro cliente cambió este tablero mientras aquí se editaba: se ofrece actualizar. */
  remotePending = false;
  /** Pausa la llegada de datos en vivo (los widgets conservan lo último que mostraron). */
  livePaused = false;
  private changesSub?: Subscription;
  private remoteTimer: any = null;

  private get isBusyEditing(): boolean {
    return this.editLayout || this.editor?.open || this.isGeneralModalOpen || this.isModalOpen || !!this.pendingLayout?.length;
  }
  private watchRemoteChanges() {
    this.changesSub?.unsubscribe();
    setChangeScope(this.id);
    this.changesSub = this.wsChanges.changes$('dashboards', () => this.id).subscribe((e) => {
      // Reconexión del canal (p. ej. al volver de otra pestaña): no se sabe si hubo cambios; se compara antes de rehacer todo
      if (e.resync) { this.checkRemoteChanges(); return; }
      clearTimeout(this.remoteTimer);
      // Se agrupan los avisos seguidos (mover varios widgets genera varios guardados)
      this.remoteTimer = setTimeout(() => {
        if (!this.viewActive) return;
        if (this.isBusyEditing) { this.remotePending = true; this.changeDetector.detectChanges(); }
        else this.applyRemoteChanges();
      }, 700);
    });
  }
  /** Huella de los widgets guardados: si no cambia, no hace falta reconstruir el tablero. */
  private widgetsSig = '';
  private sigOf(items: any[]): string {
    return JSON.stringify((items || []).map((i: any) => [i.dashboard_id, i.index, i.col_size, i.section_id, i.name, i.parameters]));
  }
  /** Tras reconectar: pide el tablero y solo lo rehace si cambió; si no, basta con refrescar los datos. */
  private async checkRemoteChanges() {
    if (!this.viewActive || this.shared || !this.dashboardLoaded) return;
    const id = String(this.id);
    const r = await this.api.GetRequestRenderQuiet('dashboards/group/' + this.id + '?user_id=' + this.user?.UserId);
    if (!this.viewActive || String(this.id) !== id || !r || r.status !== 200 || r.data?.errorsExistFlag) return;
    if (this.sigOf(r.data?.items) === this.widgetsSig) return;
    if (this.isBusyEditing) { this.remotePending = true; this.changeDetector.detectChanges(); }
    else this.applyRemoteChanges();
  }

  /** Los datos en vivo se quedaron viejos (pestaña oculta mucho tiempo o conexión caída): se refrescan una vez. */
  private staleTimer: any = null;
  private onStale = () => {
    clearTimeout(this.staleTimer);
    this.staleTimer = setTimeout(() => {
      if (!this.viewActive || this.livePaused || !this.dashboardLoaded) return;
      if (this.isBusyEditing) return;                 // al terminar de editar se guarda y recarga por su cuenta
      this.reloadKey++;
      this.changeDetector.detectChanges();
    }, 300);
  };

  /** Recarga el tablero con lo que guardó el otro cliente. */
  applyRemoteChanges() {
    this.remotePending = false;
    this.GetDasboards();
  }
  toggleLive() {
    this.livePaused = !this.livePaused;
    this.realtime.setPaused(this.livePaused);
    if (!this.livePaused) { this.reloadKey++; }   // al reanudar se piden los datos que faltaron
    this.changeDetector.detectChanges();
  }

  ionViewDidEnter() {
    this.viewActive = true;
    document.body.classList.toggle('dash-shared', this.shared);
    if (!this.shared) { this.watchRemoteChanges(); rememberDashboard(this.id); }
    this.GetDasboards()
    if (this.kioskFromUrl && !this.kiosk) this.enterKiosk(false);
  }
  GetDasboards() {
    if (this.shared) { this.loadShared(); return; }
    const id = String(this.id);
    // Los ajustes del tablero se piden en paralelo; los widgets se muestran cuando ya hay estilo (sin parpadeo).
    const dashSettings = this.loadDashboardSettings();
    const sections = this.loadSections();
    this.loadMigration();
    this.api.GetRequestRender('dashboards/group/' + this.id + '?user_id=' + this.user?.UserId, false).then(async (response: any) => {
      if (response.errorsExistFlag === true) {
        this.api.LogOut()
        return
      }
      if (String(this.id) !== id) return;            // se cambió de tablero mientras cargaba
      this.dashboardData = response.dashboardData
      learnDashIds([this.dashboardData]);
      await Promise.all([dashSettings, sections, this.loadOrgSettings(this.dashboardData?.organization_id)]);
      if (String(this.id) !== id) return;
      this.widgets = (response?.items || []).map((item: any, index: number) => normalizeLegacy(item, index));
      this.widgetsSig = this.sigOf(response?.items);
      this.dashboardLoaded = true;
      if (this.pendingTemplate) this.openPendingTemplate();
      // La cuadrícula 2D no necesita el resize simulado (gridstack calcula los anchos).
      if (!this.useGrid) setTimeout(() => this.simulateResizeForAllWidgets(), 100);
      this.changeDetector.detectChanges()
      // Al entrar al dashboard se refresca el catálogo; los modales de edición de widgets reusan la caché.
      this.dataSvc.invalidateCatalog(this.dashboardData.organization_id)
      this.dataSvc.catalog(this.dashboardData.organization_id, false).then((response: any) => {
        if (response.items.length > 0) {
          this.machines = response.items
          this.newWidgetData.machine = response.items[0].machineId + ""
        }
      })
    })
  }
  private simulateResizeForAllWidgets(): void {
    this.widgets.forEach((widget: any, index: any) => {
      // Simular el evento de resize
      const row = document.querySelector('.drag-row');
      const gridWidth = row ? row.clientWidth : window.innerWidth;
      const colUnit = gridWidth / 12;
      const currentWidth = (widget.colSize || 4) * colUnit;

      // Crear un evento de resize simulado
      const simulatedEvent: any = {
        rectangle: {
          width: currentWidth,
          height: 200 // altura por defecto
        }
      };

      // Llamar a onResizing
      this.onResizing(simulatedEvent, widget);

      // Inmediatamente llamar a onResizeEnd
      setTimeout(() => {
        this.onResizeEnd(null, widget);
      }, 10);
    });
  }
  // ---------------------------------------------------------------- Editor genérico (Fase 2)
  /** Medidas de la cuadrícula (y del widget, si se edita) para que la vista previa tenga su tamaño real. */
  editorBox: PreviewBox | null = null;
  private measureBox(widget?: any): PreviewBox | null {
    const grid = this.hostEl.nativeElement.querySelector('.dashboard-grid') as HTMLElement | null;
    if (!this.useGrid || !grid?.clientWidth) return null;
    const cols = grid.clientWidth < 768 ? 1 : GRID_COLUMNS;   // mismo corte que la cuadrícula
    const box: PreviewBox = { colW: grid.clientWidth / cols, cell: this.gridCellHeight, margin: this.gridMargin };
    if (widget) {
      const el = this.hostEl.nativeElement.querySelector('.grid-stack-item[gs-id="' + String(widget.id).replace(/[^\w-]/g, '') + '"] > .grid-stack-item-content') as HTMLElement | null;
      if (el?.offsetWidth) { box.type = widget.jsonParams?.widgetType || null; box.w = el.offsetWidth; box.h = el.offsetHeight; }
    }
    return box;
  }
  async openCreator() {
    await this.ensureCatalog();
    this.editorBox = this.measureBox();
    this.editor = { open: true, mode: 'create', draft: null, widget: null, saving: false };
    this.changeDetector.detectChanges();
  }
  async openEditor(widget: any) {
    await this.ensureCatalog();
    this.editorBox = this.measureBox(widget);
    this.editor = { open: true, mode: 'edit', draft: draftFromWidget(widget.jsonParams), widget, saving: false };
    this.changeDetector.detectChanges();
  }
  closeEditor() {
    if (!this.editor.open) return;
    this.editor = { open: false, mode: 'create', draft: null, widget: null, saving: false };
    this.changeDetector.detectChanges();
  }
  private async ensureCatalog() {
    if (this.machines?.length || !this.dashboardData?.organization_id) return;
    const response: any = await this.dataSvc.catalog(this.dashboardData.organization_id, false);
    if (response?.items?.length) this.machines = response.items;
  }
  async saveEditor(draft: WidgetDraft) {
    if (this.editor.saving) return;
    this.editor.saving = true;
    try {
      if (this.editor.mode === 'create') {
        if (this.useGrid) {
          // El widget nuevo nace con su lugar en la cuadrícula (debajo de todo).
          const existing = (this.gridCmp?.snapshot() || []).map(({ x, y, w, h }) => ({ x, y, w, h }));
          draft = { ...draft, params: { ...draft.params, layout: nextFreeLayout(existing, draft.type, defaultWidth(draft.type)) } };
        }
        const body = buildCreateBody(draft, { groupId: this.id, userId: this.user.UserId, index: Number(this.widgets.length) + 1 });
        const response: any = await this.api.PostRequestRender('dashboards', body);
        if (!response || response.errorsExistFlag || response.existError || response.error) {
          this.alerts.Error(response?.message || response?.error || 'No se pudo crear el widget');
          return;
        }
        this.closeEditor();
        this.alerts.Success('Widget agregado');
        this.GetDasboards();
      } else {
        const widget = this.editor.widget;
        const response: any = await this.api.PutRequestRender('dashboards/' + widget.id, buildUpdateBody(draft, this.user.UserId));
        if (!response || response.errorsExistFlag || response.existError || response.error) {
          this.alerts.Error(response?.message || response?.error || 'No se pudo guardar el widget');
          return;
        }
        if (draft.dateRange !== widget.jsonParams.dateRange && widget.jsonParams.dateRange !== undefined) {
          await this.api.PutRequestRender('dashboards/dateRange', { dashboard_id: widget.id, dateRange: draft.dateRange }, false);
        }
        // Nueva referencia → el host recrea el widget con la configuración guardada.
        widget.jsonParams = applyDraftToJsonParams(widget.jsonParams, draft);
        widget.name = draft.name;
        this.closeEditor();
        this.alerts.Success('Widget actualizado');
      }
    } finally {
      this.editor.saving = false;
      this.changeDetector.detectChanges();
    }
  }
  // ---------------------------------------------------------------- Cuadrícula 2D (Fase 3)
  get canEditLayout(): boolean {
    return !this.shared && this.permissions.can('dashboards', 'edit');
  }
  /** Mover y redimensionar al pasar el mouse (sin «Organizar»): con mouse y cuadrícula de 12 columnas. (2026-12-11) */
  private hoverMq = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 769px)');
  get hoverEdit(): boolean {
    return this.useGrid && this.canEditLayout && !this.kiosk && !this.picking && this.hoverMq.matches;
  }
  toggleEditLayout() {
    this.editLayout = !this.editLayout;
    if (!this.editLayout) this.flushLayout().then(() => this.saveBackup());
    if (!this.editLayout && this.remotePending) setTimeout(() => { if (!this.isBusyEditing) this.applyRemoteChanges(); }, 1200);
    this.layoutStatus = '';
  }
  ionViewWillLeave() {
    this.viewActive = false;
    document.body.classList.remove('dash-shared');
    this.changesSub?.unsubscribe(); this.changesSub = undefined;
    clearTimeout(this.remoteTimer);
    setChangeScope(null);
    if (this.livePaused) { this.livePaused = false; this.realtime.setPaused(false); }
    this.flushLayout();
    this.editLayout = false;
    if (this.kiosk) this.exitKiosk(false);
    clearInterval(this.refreshTimer);
    this.refreshTimer = null;
    this.cancelPick();
  }
  /** La cuadrícula avisa en cada cambio; se guarda con un pequeño retraso para agrupar movimientos. */
  onLayoutChange(items: GridLayoutItem[]) {
    // Con secciones hay varias cuadrículas: se juntan los cambios de todas.
    const merged = new Map<number, GridLayoutItem>((this.pendingLayout || []).map(i => [i.dashboard_id, i]));
    items.forEach(i => merged.set(i.dashboard_id, i));
    this.pendingLayout = [...merged.values()];
    this.layoutStatus = 'Cambios sin guardar…';
    clearTimeout(this.layoutTimer);
    this.layoutTimer = setTimeout(() => this.flushLayout(), 800);
  }
  async flushLayout() {
    clearTimeout(this.layoutTimer);
    const items = this.pendingLayout;
    this.pendingLayout = null;
    if (!items?.length) return;
    // Solo los que cambiaron respecto a lo guardado (los migrados sin layout siempre cuentan).
    const byId = new Map<number, any>(this.widgets.map((w: any) => [w.id, w]));
    const changed = items.filter(i => byId.has(i.dashboard_id) && !sameLayout(readLayout(byId.get(i.dashboard_id).jsonParams), i));
    if (!changed.length) { this.layoutStatus = 'Guardado'; return; }
    this.layoutStatus = 'Guardando…';
    const ok = await this.saveLayout(changed, byId);
    this.layoutStatus = ok ? 'Guardado' : 'No se pudo guardar el acomodo';
    if (!ok) this.alerts.Error('No se pudo guardar el acomodo de los widgets, intente más tarde.');
    this.changeDetector.detectChanges();
  }
  private async saveLayout(changed: GridLayoutItem[], byId: Map<number, any>): Promise<boolean> {
    const apply = (i: GridLayoutItem) => {
      // Se actualiza en sitio (sin nueva referencia) para no recrear el widget.
      const w = byId.get(i.dashboard_id);
      if (w) { w.jsonParams.layout = { x: i.x, y: i.y, w: i.w, h: i.h }; w.colSize = i.w; }
    };
    if (!this.layoutBatchUnavailable) {
      const res = await this.api.PutRequestRenderQuiet('dashboards/layout', { dashboard_group_id: Number(this.id), items: changed });
      if (res && res.status >= 200 && res.status < 300 && !res.data?.errorsExistFlag) {
        changed.forEach(apply);
        return true;
      }
      // Backend sin el endpoint nuevo todavía → guardar widget por widget con el PUT de siempre.
      // (En el backend anterior la URL cae en PUT /dashboards/:id con id='layout' → 500 sin modificar nada.)
      const legacyBackend = res?.status === 404 || (res?.status === 500 && res.data?.error === 'Error al actualizar dashboard');
      if (legacyBackend) this.layoutBatchUnavailable = true;
      else return false;
    }
    let allOk = true;
    for (const i of changed) {
      const w = byId.get(i.dashboard_id);
      if (!w) continue;
      const draft = draftFromWidget(w.jsonParams);
      draft.params['layout'] = { x: i.x, y: i.y, w: i.w, h: i.h };
      const res = await this.api.PutRequestRenderQuiet('dashboards/' + w.id, buildUpdateBody(draft, this.user.UserId));
      if (res && res.status >= 200 && res.status < 300 && !res.data?.errorsExistFlag) apply(i);
      else allOk = false;
    }
    return allOk;
  }
  // ---------------------------------------------------------------- Secciones (Fase 4)
  sections: DashSection[] = [];
  sectionsAvailable = false;
  mainWidgets: any[] = [];

  // ------------------------------------------------------------ barra oculta + encabezados fijos (2026-12-04)
  /** Sin la barra del tablero, los banners, imágenes y separadores se quedan arriba al desplazarse. */
  /** Celular: la barra se parte en dos filas (nombre arriba, acciones abajo). */
  narrow = window.innerWidth <= 576;
  @HostListener('window:resize') onNarrowResize() { this.narrow = window.innerWidth <= 576; }
  /** Celular: el rango de fechas se elige en una hoja (el selector no cabe en la barra). */
  rangeSheetOpen = false;
  get dashRangeLabel(): string { return this.dashboardRanges.find((r: any) => r.value === this.dashRange)?.label || ''; }
  get rangeSheetButtons(): any[] {
    if (!this.rangeSheetOpen) return this.rangeButtonsCache;
    return this.rangeButtonsCache = this.rangeButtonsCache.length ? this.rangeButtonsCache : [
      ...this.dashboardRanges.map((r: any) => ({ text: r.label, handler: () => { this.setDashRange(r.value); } })),
      { text: 'Cancelar', role: 'cancel' },
    ];
  }
  private rangeButtonsCache: any[] = [];
  toolbarHidden = localStorage.getItem('dashToolbarHidden') === 'Y';
  /** Encabezado fijo: el banner/imagen/separador y los widgets de su misma fila (mismo arriba y abajo). */
  sticky: { items: { widget: any; left: number; width: number }[]; height: number } | null = null;
  private stickyFrame = 0;
  static readonly STICKY_TYPES = ['banner', 'image', 'separator'];

  setToolbarHidden(hidden: boolean) {
    if (hidden && this.moreOpen) {
      // el menú vive en la barra: se cierra antes de quitarla
      this.moreOpen = false;
      this.changeDetector.detectChanges();
      setTimeout(() => this.setToolbarHidden(true), 250);
      return;
    }
    this.toolbarHidden = hidden;
    localStorage.setItem('dashToolbarHidden', hidden ? 'Y' : 'N');
    this.sticky = null;
    this.changeDetector.detectChanges();
    if (hidden) setTimeout(() => this.updateSticky(), 50);
  }

  onContentScroll() {
    if (this.stickyFrame) return;
    this.stickyFrame = requestAnimationFrame(() => { this.stickyFrame = 0; this.updateSticky(); });
  }

  /**
   * El último banner/imagen/separador que ya pasó por arriba se muestra fijo hasta que llega el siguiente,
   * junto con los widgets de su misma fila que empiezan y terminan a la misma altura (p. ej. un reloj al lado).
   */
  private updateSticky() {
    const content = this.hostEl.nativeElement.querySelector('ion-content') as HTMLElement | null;
    let next: typeof this.sticky = null;
    if (this.toolbarHidden && !this.editLayout && !this.kiosk && content) {
      const top = content.getBoundingClientRect().top;
      let pick: { el: HTMLElement; r: DOMRect } | null = null;
      content.querySelectorAll<HTMLElement>('.grid-stack-item[data-sticky]').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.height && r.top < top - 1 && (!pick || r.top >= pick.r.top)) pick = { el, r };
      });
      if (pick) {
        const { el, r } = pick as { el: HTMLElement; r: DOMRect };
        const cr = content.getBoundingClientRect();
        const row = Array.from(el.parentElement?.querySelectorAll<HTMLElement>(':scope > .grid-stack-item') || [])
          .map(x => ({ x, b: x.getBoundingClientRect() }))
          .filter(({ b }) => Math.abs(b.top - r.top) < 3 && Math.abs(b.bottom - r.bottom) < 3)
          .sort((p, q) => p.b.left - q.b.left);
        const items = row.map(({ x, b }) => {
          const w = this._widgets.find((v: any) => v.id === Number(x.getAttribute('gs-id')));
          return w ? { widget: w.jsonParams, left: b.left - cr.left, width: b.width } : null;
        }).filter((v): v is { widget: any; left: number; width: number } => !!v);
        if (items.length) next = { items, height: r.height };
      }
    }
    const same = (a: typeof next, b: typeof next) => !a || !b ? a === b
      : a.height === b.height && a.items.length === b.items.length
        && a.items.every((it, i) => it.widget === b.items[i].widget && it.left === b.items[i].left && it.width === b.items[i].width);
    if (!same(next, this.sticky)) { this.sticky = next; this.changeDetector.detectChanges(); }
  }
  trackSticky = (_: number, it: { widget: any }) => it.widget;

  sectionWidgets = new Map<number, any[]>();
  moveTargets: { id: number | null; name: string }[] = [];
  readonly sectionIcons = SECTION_ICONS;
  readonly sectionColors = SECTION_COLORS;
  readonly noWidgets: any[] = [];

  private async loadSections(): Promise<void> {
    if (!this.id) return;
    const id = String(this.id);
    const res = await this.api.GetRequestRenderQuiet('dashboards/sections?dashboard_group_id=' + id);
    if (String(this.id) !== id) return;
    const ok = !!res && res.status === 200 && !res.data?.errorsExistFlag;
    this.sectionsAvailable = ok && res!.data.available !== false;
    this.sections = ok ? sortSections(res!.data.items) : [];
    this.regroup();
  }

  /** Reparte los widgets entre la sección principal y las demás (solo aquí se crean listas nuevas). */
  regroup() {
    if (!this.sections?.length) {
      this.mainWidgets = this._widgets; this.sectionWidgets = new Map(); this.moveTargets = [];
      return;
    }
    const g = groupBySection(this._widgets, this.sections);
    this.mainWidgets = g.main;
    this.sectionWidgets = g.by;
    this.moveTargets = [{ id: null, name: 'Principal' }, ...this.sections.map(s => ({ id: s.section_id, name: s.name || 'Sección' }))];
  }

  trackSection(_: number, s: DashSection) { return s.section_id; }

  private okRes(res: { status: number; data: any } | null): boolean {
    return !!res && res.status >= 200 && res.status < 300 && !res.data?.errorsExistFlag;
  }

  async addSection() {
    const res = await this.api.PostRequestRenderQuiet('dashboards/sections', {
      dashboard_group_id: Number(this.id), name: 'Sección ' + (this.sections.length + 1),
      settings: { color: SECTION_COLORS[this.sections.length % SECTION_COLORS.length] },
    });
    if (!this.okRes(res)) { this.alerts.Error(res?.data?.message || 'No se pudo crear la sección'); return; }
    this.sections = sortSections([...this.sections, res!.data.item]);
    this.regroup();
    this.changeDetector.detectChanges();
  }

  /** Guarda cambios de una sección (nombre, colapsada, color, icono). */
  async updateSection(s: DashSection, patch: Partial<Pick<DashSection, 'name' | 'collapsed' | 'settings'>>) {
    const prev = { ...s, settings: { ...s.settings } };
    Object.assign(s, patch);
    this.regroup();
    this.changeDetector.detectChanges();
    if (!this.canEditLayout) return;           // colapsar sin permiso: solo en esta vista
    const res = await this.api.PutRequestRenderQuiet('dashboards/sections/' + s.section_id, patch);
    if (!this.okRes(res)) {
      Object.assign(s, prev);
      this.regroup();
      this.alerts.Error(res?.data?.message || 'No se pudo guardar la sección');
      this.changeDetector.detectChanges();
    }
  }

  renameSection(s: DashSection, name: string) {
    const n = (name || '').trim();
    if (n && n !== s.name) this.updateSection(s, { name: n });
  }

  async moveSection(index: number, dir: -1 | 1) {
    const next = moveItem(this.sections, index, dir);
    if (next === this.sections) return;
    const prev = this.sections;
    this.sections = next.map((s, i) => ({ ...s, index: i }));
    this.regroup();
    const res = await this.api.PutRequestRenderQuiet('dashboards/sections/order', {
      dashboard_group_id: Number(this.id), ids: this.sections.map(s => s.section_id),
    });
    if (!this.okRes(res)) { this.sections = prev; this.regroup(); this.alerts.Error('No se pudo ordenar'); }
    this.changeDetector.detectChanges();
  }

  async deleteSection(s: DashSection) {
    const n = this.sectionWidgets.get(s.section_id)?.length || 0;
    const msg = n ? `Sus ${n} widgets pasan a la sección principal.` : 'La sección está vacía.';
    if (!(await this.alerts.ShowAlert(msg, `Eliminar "${s.name}"`, 'Cancelar', 'Eliminar'))) return;
    const res = await this.api.DeleteRequestRenderQuiet('dashboards/sections/' + s.section_id);
    if (!this.okRes(res)) { this.alerts.Error(res?.data?.message || 'No se pudo eliminar'); return; }
    this.sections = this.sections.filter(x => x.section_id !== s.section_id);
    this.GetDasboards();                          // los widgets regresan con su nueva posición
  }

  /** Mueve un widget a otra sección: queda debajo de lo que ya hay, con su mismo tamaño. */
  async moveToSection(ev: { widget: any; sectionId: number | null; layout: { x: number; y: number; w: number; h: number } }) {
    await this.flushLayout();
    const target = ev.sectionId === null ? this.mainWidgets : (this.sectionWidgets.get(ev.sectionId) || []);
    const layout = layoutInSection(target.filter((w: any) => w.id !== ev.widget.id), ev.layout, ev.widget.jsonParams?.widgetType);
    const res = await this.api.PutRequestRenderQuiet('dashboards/sections/assign', {
      dashboard_group_id: Number(this.id), dashboard_id: ev.widget.id, section_id: ev.sectionId, layout,
    });
    if (!this.okRes(res)) { this.alerts.Error(res?.data?.message || 'No se pudo mover el widget'); this.regroup(); this.changeDetector.detectChanges(); return; }
    ev.widget.sectionId = ev.sectionId;
    ev.widget.jsonParams.layout = layout;
    ev.widget.colSize = layout.w;
    const target2 = ev.sectionId === null ? null : this.sections.find(x => x.section_id === ev.sectionId);
    if (target2?.collapsed) target2.collapsed = false;
    this.regroup();
    this.changeDetector.detectChanges();
  }

  // ---------------------------------------------------------------- Migración y respaldos (Fase 7)
  migration: { available: boolean; version: number; current: number; backups: any[] } = { available: false, version: 1, current: 2, backups: [] };

  private async loadMigration() {
    if (!this.id) return;
    const id = String(this.id);
    const res = await this.api.GetRequestRenderQuiet('dashboardsGroup/' + id + '/migration');
    if (String(this.id) !== id) return;
    this.migration = this.okRes(res)
      ? { available: res!.data.available !== false, version: Number(res!.data.version) || 1, current: Number(res!.data.current) || 2, backups: res!.data.backups || [] }
      : { available: false, version: 1, current: 2, backups: [] };
    // Un tablero ya migrado siempre usa la cuadrícula nueva.
    if (this.migration.version >= 2 && !this.useGrid) { this.useGrid = true; this.changeDetector.detectChanges(); }
  }

  get canMigrate(): boolean {
    return this.canEditLayout && this.migration.available && this.migration.version < this.migration.current && this.dashboardLoaded;
  }

  /** Guarda el acomodo de todos los widgets (por sección) y marca el tablero como formato nuevo, con respaldo. */
  async migrateDashboard() {
    const msg = 'Se guarda la posición de cada widget en el formato nuevo. Se crea un respaldo para regresar.';
    if (!(await this.alerts.ShowAlert(msg, 'Migrar a nuevo formato', 'Cancelar', 'Migrar'))) return;
    await this.flushLayout();
    const groups = [this.mainWidgets, ...this.sections.map(s => this.sectionWidgets.get(s.section_id) || [])];
    const items: GridLayoutItem[] = [];
    for (const list of groups) resolveLayouts(list).layouts.forEach((l, id) => items.push({ dashboard_id: id, ...l }));
    const res = await this.api.PostRequestRenderQuiet('dashboardsGroup/' + this.id + '/migrate', { items });
    if (!this.okRes(res)) { this.alerts.Error(res?.data?.message || 'No se pudo migrar'); return; }
    this.alerts.Success(`Tablero migrado (respaldo #${res!.data.backup_id})`);
    this.GetDasboards();
  }

  /** Al salir de edición se respalda lo guardado (el servidor no duplica si nada cambió). */
  private async saveBackup() {
    if (!this.id || !this.canEditLayout || !this.migration.available) return;
    const res = await this.api.PostRequestRenderQuiet('dashboardsGroup/' + this.id + '/backups', { reason: 'edit' });
    if (this.okRes(res) && !res!.data.skipped) this.loadMigration();
  }

  static readonly BACKUP_REASONS: Record<string, string> = { 'edit': 'Guardado', 'before-restore': 'Antes de restaurar', 'migrate-v2': 'Antes de migrar', 'manual': 'Manual' };
  backupSheetOpen = false;
  backupSheetButtons: any[] = [];

  /** Lista los respaldos (el más reciente primero) para elegir cuál restaurar. */
  async restoreBackup() {
    await this.loadMigration();
    if (!this.migration.backups.length) { this.alerts.Info('Sin respaldos', 'Respaldos', 3000); return; }
    this.backupSheetButtons = [
      ...this.migration.backups.map((b: any) => ({
        text: `${MonitoringPage.BACKUP_REASONS[b.reason] || 'Respaldo'} · ${new Date(b.created_date).toLocaleString()} · ${b.widgets ?? 0} widgets`,
        handler: () => { setTimeout(() => this.confirmRestore(b), 150); },
      })),
      { text: 'Cancelar', role: 'cancel' },
    ];
    this.backupSheetOpen = true;
    this.changeDetector.detectChanges();
  }

  private async confirmRestore(b: any) {
    const when = new Date(b.created_date).toLocaleString();
    if (!(await this.alerts.ShowAlert(`Los widgets regresan a como estaban el ${when}. El estado actual queda respaldado.`, 'Restaurar respaldo', 'Cancelar', 'Restaurar'))) return;
    await this.flushLayout();
    const res = await this.api.PostRequestRenderQuiet('dashboardsGroup/' + this.id + '/backups/' + b.backup_id + '/restore', {});
    if (!this.okRes(res)) { this.alerts.Error(res?.data?.message || 'No se pudo restaurar'); return; }
    this.alerts.Success('Respaldo restaurado');
    await this.loadMigration();
    this.GetDasboards();
  }

  // ---------------------------------------------------------------- Apariencia de la organización
  get dashboardBackground(): string | null {
    const page = pageBackground(this.dashboardStyleDraft);
    if (page) return page;
    const o = withOrgDefaults(this.pageAppearance);
    return o.dashboardBg || (o.theme === 'dark' ? '#15181d' : null);
  }

  // ---------------------------------------------------------------- Estilo del tablero (mes_dashboards_group.settings)
  /** Estilo que heredan los widgets (sin las claves de página). */
  dashboardStyle: WidgetStyle = {};
  /** Borrador del editor (incluye fondo de página); vista previa en vivo. */
  dashboardStyleDraft: WidgetStyle = {};
  dashboardSettingsAvailable = true;
  savingDashboardSettings = false;
  savedDashboardSettings: { appearance: OrgDashboardSettings; style: WidgetStyle; styleDark: WidgetStyle; view: DashboardView } = { appearance: {}, style: {}, styleDark: {}, view: {} };
  /** Borradores de estilo: claro (settings.style) y oscuro (settings.styleDark, vacío = usa el claro). */
  styleDrafts: { light: WidgetStyle; dark: WidgetStyle } = { light: {}, dark: {} };
  /** Variante que se muestra/edita; sigue el modo de la app salvo que se elija otra en Estilo. */
  styleVariant: 'light' | 'dark' = document.body.classList.contains('dark') ? 'dark' : 'light';
  readonly dashboardThemes = DASHBOARD_THEMES;
  /** Miniaturas de los temas: modo claro y oscuro lado a lado. */
  readonly themePreviews: { t: DashboardTheme; modes: ThemePreview[] }[] =
    DASHBOARD_THEMES.map(t => ({ t, modes: [themePreview(t, false), themePreview(t, true)] }));
  private themeObserver?: MutationObserver;
  /** Apariencia propia del tablero (borrador; claves ausentes = como la organización). */
  dashAppearanceDraft: OrgDashboardSettings = {};
  /** Densidad y recarga (borrador con vista previa). */
  dashViewDraft: DashboardView = {};
  /** Organización + tablero: lo que reciben los widgets. */
  pageAppearance: OrgDashboardSettings = {};
  readonly densityOptions = DENSITY_OPTIONS;
  readonly refreshOptions = REFRESH_OPTIONS;
  readonly fitOptions = FIT_OPTIONS;
  gridMargin = densityMargin(undefined);
  /** Alto de fila: se ajusta a la pantalla salvo que el tablero diga 'fixed'. */
  gridCellHeight = responsiveCellHeight(window.innerHeight);
  private resizeCellTimer: any = null;
  reloadKey = 0;
  private refreshTimer: any = null;
  settingsTab: 'general' | 'board' | 'org' | 'bulk' | 'share' | 'ai' = 'general';
  /** Nombre del tablero (borrador del modal). */
  dashNameDraft = '';
  /** Ajuste fino del estilo (formas y colores uno por uno): plegado por defecto. */
  styleAdvanced = false;

  private recomputeAppearance() {
    const merged: Record<string, any> = mergeAppearance(this.orgSettings, this.dashAppearanceDraft);
    // Tablero que sigue el modo de la app ('auto') o «Tema general»: los fondos fijos heredados de la organización
    // no aplican (un fondo claro fijo dejaba el tablero claro con la app en oscuro). Los que el tablero define sí.
    const follow = !!this.theme?.followOnDashboards && !this.isGeneralModalOpen;
    if (merged['theme'] === 'auto' || follow) {
      const own: Record<string, any> = this.dashAppearanceDraft || {};
      for (const k of ['widgetBg', 'dashboardBg']) if (follow || !own[k]) delete merged[k];
      if (follow) merged['theme'] = 'auto';
    }
    this.pageAppearance = resolveTheme(merged, this.styleVariant === 'dark');
  }

  /** Sigue el modo claro/oscuro de la app (clase dark del body). */
  private watchAppTheme() {
    this.themeObserver = new MutationObserver(() => {
      const v = document.body.classList.contains('dark') ? 'dark' : 'light';
      if (v !== this.styleVariant) this.setStyleVariant(v);
    });
    this.themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  private themeSub?: Subscription;
  ngOnDestroy() {
    window.removeEventListener(WIDGET_PNG_EVENT, this.onWidgetPng);
    window.removeEventListener('realtime:stale', this.onStale);
    clearTimeout(this.staleTimer);
    this.themeObserver?.disconnect();
    this.themeSub?.unsubscribe();
  }

  /** Muestra (y edita) el estilo claro u oscuro. */
  setStyleVariant(v: 'light' | 'dark') {
    this.styleVariant = v;
    this.recomputeAppearance();
    this.applyStyleVariant();
  }

  /** Abre Configuración del tablero (con «Tema general» activo, el editor muestra el estilo propio del tablero). */
  /** «Reorganizar con IA»: solo en la cuadrícula nueva, con permiso de edición y el asistente encendido. */
  get canRestructure(): boolean { return this.useGrid && this.canEditLayout && !this.shared; }
  /** Asistente encendido para la compañía (si no, la pestaña ofrece configurarlo al SuperAdmin). */
  get aiOn(): boolean { return this.ai.habilitado(); }
  onAiSetupSaved() { this.changeDetector.detectChanges(); }
  /** El asistente reorganizó (o deshizo): se vuelve a pedir el tablero, y los ajustes si cambió el tema. */
  onRestructured(e: { settings: boolean }) {
    if (e.settings) SETTINGS_CACHE.delete('dash:' + this.id);
    this.GetDasboards();
  }
  openGeneralSettings(tab: 'general' | 'ai' = 'general') {
    this.settingsTab = tab;
    this.styleAdvanced = false;
    this.dashNameDraft = this.dashboardData?.group_name || '';
    this.isGeneralModalOpen = true;
    this.applyStyleVariant();
  }

  private applyStyleVariant() {
    this.recomputeAppearance();
    const own = pickStyle(this.styleDrafts.light, this.styleDrafts.dark, this.styleVariant === 'dark');
    // «Tema general»: solo la forma de los recuadros; colores y fondo de página los da el tema de la app
    const s = this.theme?.followOnDashboards && !this.isGeneralModalOpen ? shapeOnly(own) : own;
    this.dashboardStyleDraft = s;
    this.dashboardStyle = sanitizeStyle(s, 'widget').style; // sin pageBg*: eso solo pinta el fondo de la página
    this.changeDetector.detectChanges();
  }

  /** Tema predefinido que coincide con los borradores (null = personalizado). */
  get currentThemeId(): string | null {
    return matchTheme(this.styleDrafts.light, this.styleDrafts.dark);
  }

  /** Plantilla elegida (por su presentación; null = personalizada). */
  get currentTheme(): DashboardTheme | null {
    const id = this.currentThemeId;
    return id ? DASHBOARD_THEMES.find(t => t.id === id) || null : null;
  }
  get currentTintColor(): string | null { return currentTint(this.styleDrafts.light); }
  private tintCache = { key: '', index: -1 };
  /** Cuál de los colores propuestos es el que se ve (-1 = otro). */
  get currentTintIndex(): number {
    const t = this.currentTheme;
    if (!t?.tint || !t.tints) return -1;
    const norm = (o: any) => JSON.stringify(Object.keys(o || {}).sort().map(k => [k, String(o[k])]));
    const key = t.id + norm(this.styleDrafts.light);
    if (this.tintCache.key !== key) {
      const cur = norm(this.styleDrafts.light);
      this.tintCache = { key, index: t.tints.findIndex(c => norm(tintTheme(t, c).light) === cur) };
    }
    return this.tintCache.index;
  }

  /** Aplica una plantilla: forma, encabezado, separación y sus colores de origen (ambos modos). */
  applyDashboardTheme(t: DashboardTheme) {
    const original = t.id === 'original';
    this.styleDrafts = { light: { ...t.light }, dark: { ...t.dark } };
    this.dashAppearanceDraft = compactAppearance({ ...this.dashAppearanceDraft, theme: original ? '' : 'auto', headerStyle: original ? '' : (t.appearance?.headerStyle || 'none'),
      titleAlign: original ? '' : (t.appearance?.titleAlign || '') });
    this.dashViewDraft = sanitizeView({ ...this.dashViewDraft, density: t.density || 'normal' });
    this.recomputeAppearance();
    this.applyView();
    this.applyStyleVariant();
  }

  /** Cambia solo el color de la plantilla actual. */
  applyTint(tint: ThemeTint) {
    const t = this.currentTheme;
    if (!t?.tint) return;
    this.styleDrafts = tintTheme(t, tint);
    this.applyStyleVariant();
  }
  applyCustomTint(color: string) {
    if (/^#[0-9a-f]{6}/i.test(color || '')) this.applyTint({ label: 'Propio', color: color.slice(0, 7) });
  }

  // ---------------------------------------------------------------- formas de los recuadros (2026-12-04)
  readonly shapePresets = SHAPE_PRESETS;

  /** Cambia solo la forma (bordes, esquinas, sombra, relleno, encabezado); los colores se conservan. */
  applyShapePreset(sh: ShapePreset) {
    const d = this.styleDrafts;
    this.styleDrafts = { light: applyShape(d.light, sh), dark: Object.keys(d.dark || {}).length ? applyShape(d.dark, sh) : {} };
    this.dashAppearanceDraft = compactAppearance({ ...this.dashAppearanceDraft, headerStyle: sh.headerStyle, titleAlign: sh.titleAlign,
      theme: this.dashAppearanceDraft.theme || 'auto' });
    this.recomputeAppearance();
    this.applyStyleVariant();
  }

  /** Oculta o muestra el recuadro de todos los widgets (forma «Sin recuadro» / «Tarjeta suave»). */
  setInvisibleCards(on: boolean) {
    const shape = SHAPE_PRESETS.find(s => s.id === (on ? 'sin-recuadro' : 'suave'));
    if (shape) this.applyShapePreset(shape);
  }

  get currentShapeId(): string | null {
    return matchShape(this.dashboardStyleDraft, this.pageAppearance.headerStyle);
  }

  private shapeCache = { key: '', list: [] as { s: ShapePreset; p: ThemePreview }[] };
  /** Miniaturas de las formas con los colores que se están viendo. */
  get shapePreviews() {
    const dark = this.styleVariant === 'dark';
    const key = dark + JSON.stringify(this.dashboardStyleDraft);
    if (this.shapeCache.key !== key) {
      this.shapeCache = { key, list: SHAPE_PRESETS.map(s => ({ s, p: stylePreview(applyShape(this.dashboardStyleDraft, s), dark, s.headerStyle === 'color') })) };
    }
    return this.shapeCache.list;
  }


  private parseGroupSettings(s: any) {
    return { appearance: compactAppearance(s?.appearance), style: s?.style || {}, styleDark: s?.styleDark || {}, view: sanitizeView(s?.view) };
  }

  setDashAppearance(a: OrgDashboardSettings) {
    this.dashAppearanceDraft = compactAppearance(a);
    this.recomputeAppearance();
    this.changeDetector.detectChanges();
  }

  setDashView(key: keyof DashboardView, value: any) {
    this.dashViewDraft = sanitizeView({ ...this.dashViewDraft, [key]: value });
    this.applyView();
  }

  /** Aplica densidad y recarga periódica (del borrador). */
  private applyView() {
    this.gridMargin = densityMargin(this.dashViewDraft.density);
    this.updateCellHeight();
    clearInterval(this.refreshTimer);
    this.refreshTimer = null;
    const sec = this.dashViewDraft.refreshSec || 0;
    if (sec > 0) {
      this.refreshTimer = setInterval(() => {
        // no recargar mientras se edita o si la pestaña no está visible
        if (document.hidden || this.livePaused || this.editLayout || this.editor.open || this.isGeneralModalOpen) return;
        this.reloadKey++;
        this.changeDetector.detectChanges();
      }, sec * 1000);
    }
    this.changeDetector.detectChanges();
  }

  /** Descarta los borradores de tablero (estilo, apariencia y vista). */
  resetDashboardSettings() {
    this.styleVariant = document.body.classList.contains('dark') ? 'dark' : 'light';
    this.dashAppearanceDraft = { ...this.savedDashboardSettings.appearance };
    this.dashViewDraft = { ...this.savedDashboardSettings.view };
    this.recomputeAppearance();
    this.applyView();
    this.resetDashboardStyle();
  }

  /** GET con memoria: si hay valor guardado se usa ya y se refresca en segundo plano (re-aplica solo si cambió). */
  private async cachedSettings(key: string, url: string, apply: (v: { ok: boolean; available?: boolean; settings?: any; brand?: any }) => void) {
    const fetched = this.api.GetRequestRenderQuiet(url).then(res => {
      const v = res && res.status === 200 && !res.data?.errorsExistFlag
        ? { ok: true, available: res.data.available !== false, settings: res.data.settings, brand: res.data.brand }
        : { ok: false };
      if (v.ok) SETTINGS_CACHE.set(key, v);
      return v;
    });
    const cached = SETTINGS_CACHE.get(key);
    if (cached) {
      apply(cached);
      fetched.then(v => {
        if (v.ok && JSON.stringify(v) !== JSON.stringify(cached) && !this.isGeneralModalOpen) { apply(v); this.changeDetector.detectChanges(); }
      });
      return;
    }
    apply(await fetched);
  }

  private async loadDashboardSettings() {
    if (!this.id) return;
    const id = String(this.id);
    await this.cachedSettings('dash:' + id, 'dashboardsGroup/' + id + '/settings', v => {
      if (String(this.id) !== id) return;
      // sin el endpoint (backend viejo): solo vista previa
      this.dashboardSettingsAvailable = v.ok && v.available !== false;
      this.savedDashboardSettings = this.parseGroupSettings(v.ok ? v.settings : null);
      this.resetDashboardSettings();
    });
  }

  setDashboardStyle(style: WidgetStyle) {
    this.styleDrafts = { ...this.styleDrafts, [this.styleVariant]: style };
    this.applyStyleVariant();
  }

  resetDashboardStyle() {
    const saved = this.savedDashboardSettings;
    this.styleDrafts = { light: sanitizeStyle(saved.style, 'dashboard').style, dark: sanitizeStyle(saved.styleDark, 'dashboard').style };
    this.applyStyleVariant();
  }

  async saveDashboardSettings() {
    if (!this.id || this.savingDashboardSettings) return;
    this.savingDashboardSettings = true;
    try {
      const name = (this.dashNameDraft || '').trim().slice(0, 200);
      if (name && this.dashboardData && name !== this.dashboardData.group_name) {
        const r = await this.api.PutRequestRenderQuiet('dashboardsGroup/' + this.id, { group_name: name, description: this.dashboardData.description || '' });
        if (r && r.status === 200 && !r.data?.errorsExistFlag) {
          this.dashboardData = { ...this.dashboardData, group_name: name };
          window.dispatchEvent(new Event('dashboards:changed'));   // el menú vuelve a leer la lista
        } else { this.alerts.Error('No se pudo cambiar el nombre'); }
      }
      const settings = { appearance: this.dashAppearanceDraft, style: this.styleDrafts.light, styleDark: this.styleDrafts.dark, view: this.dashViewDraft };
      const res = await this.api.PutRequestRenderQuiet('dashboardsGroup/' + this.id + '/settings', { settings });
      if (res && res.status === 200 && !res.data?.errorsExistFlag) {
        this.savedDashboardSettings = this.parseGroupSettings(res.data.settings);
        SETTINGS_CACHE.set('dash:' + this.id, { ok: true, available: true, settings: res.data.settings });
        this.resetDashboardSettings();
        this.isGeneralModalOpen = false; // guardar cierra el modal
        this.alerts.Success('Tablero guardado');
      } else {
        if (res?.status === 409 || res?.status === 404) this.dashboardSettingsAvailable = false;
        this.alerts.Error(res?.data?.message || 'No se pudo guardar el tablero');
      }
    } finally {
      this.savingDashboardSettings = false;
      this.changeDetector.detectChanges();
    }
  }
  private async loadOrgSettings(orgId: any) {
    if (!orgId) return;
    await this.cachedSettings('org:' + orgId, 'organizations/' + orgId + '/dashboard-settings', v => {
      // Backend sin el endpoint (no desplegado) → valores por defecto, sin guardar.
      this.orgSettingsAvailable = v.ok && v.available !== false;
      this.savedOrgSettings = (v.ok && v.settings) || {};
      this.orgBrand = (v.ok && v.brand) || null;
      this.resetOrgSettingsDraft();
    });
  }
  setOrgSettings(a: OrgDashboardSettings) {
    this.orgSettingsDraft = withOrgDefaults({ ...this.orgSettingsDraft, ...a });
    this.orgSettings = { ...this.orgSettingsDraft };
    this.recomputeAppearance();
    this.changeDetector.detectChanges();
  }
  setOrgSetting(key: keyof OrgDashboardSettings, value: any) {
    (this.orgSettingsDraft as any)[key] = key === 'cardRadius' ? Number(value) : value ?? '';
    this.orgSettings = { ...this.orgSettingsDraft }; // nueva referencia → los widgets se actualizan al momento
    this.recomputeAppearance();
    this.changeDetector.detectChanges();
  }
  resetOrgSettingsDraft() {
    this.orgSettingsDraft = withOrgDefaults(this.savedOrgSettings);
    this.orgSettings = { ...this.savedOrgSettings };
    this.recomputeAppearance();
    this.changeDetector.detectChanges();
  }
  async saveOrgSettings() {
    const orgId = this.dashboardData?.organization_id;
    if (!orgId || this.savingOrgSettings) return;
    this.savingOrgSettings = true;
    try {
      const res = await this.api.PutRequestRenderQuiet('organizations/' + orgId + '/dashboard-settings', { settings: this.orgSettingsDraft });
      if (res && res.status === 200 && !res.data?.errorsExistFlag) {
        this.savedOrgSettings = res.data.settings || { ...this.orgSettingsDraft };
        SETTINGS_CACHE.set('org:' + orgId, { ok: true, available: true, settings: this.savedOrgSettings });
        this.resetOrgSettingsDraft();
        this.isGeneralModalOpen = false;
        this.alerts.Success('Apariencia guardada');
      } else {
        if (res?.status === 409) this.orgSettingsAvailable = false;
        this.alerts.Error(res?.data?.message || 'No se pudo guardar la apariencia');
      }
    } finally {
      this.savingOrgSettings = false;
      this.changeDetector.detectChanges();
    }
  }
  pulseRefresh() {
    this.shouldRefresh = true;
    setTimeout(() => { this.shouldRefresh = false; this.changeDetector.detectChanges(); }, 100);
    this.changeDetector.detectChanges();
  }
  setOpen(isOpen: boolean) {
    this.isModalOpen = isOpen;
    if (isOpen) {
      this.newWidgetData.name = "Widget " + (this.widgets.length + 1)
      this.newWidgetData.widgetType = "chart"
      this.newWidgetData.chartType = "area"
      this.newWidgetData.borderFlag = "Y"
      this.newWidgetData.border = 'Y'
      this.newWidgetData.radius = 0
      this.newWidgetData.annotations = []
      this.newWidgetData.aggregation = 'avg'
      this.newWidgetData.selectedIcon = 'motor'
      this.newWidgetData.showNumber = 'N'
      this.newWidgetData.shades = 'N'
      this.newWidgetData.yMax = ''
      this.newWidgetData.yMin = ''
      this.newWidgetData.orientation = 'horizontal'
      this.newWidgetData.statuses = ['open', 'attending', 'assigned', 'in_progress']
      this.newWidgetData.limit = 8
      this.newWidgetData.dateRange = 'last1h'
      this.newWidgetData.windowRange = 'today'
      this.newWidgetData.machine_id = this.machines[0]?.machine_id
      this.newWidgetData.machine_name = this.machines[0]?.machine_name
      this.newWidgetData.rules = [{
        from: 0,
        to: 100,
        name: "Regla 1",
        color: "#003699ff"
      }]

      this.newWidgetData.sensors[0].machine_id = this.machines[0]?.machine_id
      this.newWidgetData.sensors[0].sensor_id = this.machines[0]?.sensors?.[0]?.sensor_id
      this.aiForm = { provider: this.aiForm.provider, api_key: '', model: '', base_url: '' }
    } else {
      setTimeout(() => {
        this.newWidgetData.name = "Widget " + (this.widgets.length + 1)
        this.newWidgetData.widgetType = "chart"
        this.newWidgetData.chartType = "area"
        this.newWidgetData.borderFlag = "Y"
        this.newWidgetData.border = 'Y'
        this.newWidgetData.radius = 0
        this.newWidgetData.selectedIcon = 'motor'
        this.newWidgetData.aggregation = 'avg'
        this.newWidgetData.showNumber = 'N'
        this.newWidgetData.shades = 'N'
        this.newWidgetData.yMax = ''
        this.newWidgetData.yMin = ''
        this.newWidgetData.orientation = 'horizontal'
        this.newWidgetData.statuses = ['open', 'attending', 'assigned', 'in_progress']
        this.newWidgetData.limit = 8
        this.newWidgetData.dateRange = 'last1h'
        this.newWidgetData.windowRange = 'today'
        this.newWidgetData.machine_id = this.machines[0]?.machine_id
        this.newWidgetData.machine_name = this.machines[0]?.machine_name
        this.newWidgetData.sensors[0].machine_id = this.machines[0]?.machine_id
        this.newWidgetData.sensors[0].sensor_id = this.machines[0]?.sensors?.[0]?.sensor_id
        this.newWidgetData.rules = [{
          from: 0,
          to: 100,
          name: "Regla 1",
          color: "#003699ff"
        }]
      }, 500);
    }

  }
  getColSize(widget: any): number {
    const val = Number(widget.colSize);
    return isNaN(val) ? 4 : Math.min(Math.max(val, 1), 12);
  }
  getSensorsForMachine(machine_id: number) {
    const machine = this.machines.find((d: any) => d.machine_id === machine_id);
    return machine ? machine.sensors : [];
  }
  async addNewWidget() {
    if (this.newWidgetData.widgetType == 'asistente') { await this.guardarAsistente(); return; }
    const body: any = {
      "user_id": this.user.UserId,
      "color": this.newWidgetData.color,
      "index": Number(this.widgets.length) + 1,
      "name": this.newWidgetData.name,
      "border_flag": this.newWidgetData.borderFlag,
      "dateRange": this.newWidgetData.widgetType == 'sparkline' ? this.newWidgetData.dateRange : 'last7days',
      "dashboard_group_id": this.id,
      "parameters": {
        "widgetType": this.newWidgetData.widgetType,
        "chartType": this.newWidgetData.chartType,
        size: this.newWidgetData.font_size,
        ...(this.newWidgetData.widgetType == 'heatmap' ? { rules: this.newWidgetData.rules } : {}),
        "sensors": this.newWidgetData.sensors,
        border: this.newWidgetData.border,
        radius: this.newWidgetData.radius,
        annotations: this.newWidgetData.annotations,
        aggregation: this.newWidgetData.aggregation,
        shades: this.newWidgetData.shades,
        yMax: this.newWidgetData.yMax,
        yMin: this.newWidgetData.yMin,
        selectedIcon: this.newWidgetData.selectedIcon,
        showNumber: this.newWidgetData.showNumber,
        orientation: this.newWidgetData.orientation,
        statuses: this.newWidgetData.statuses,
        limit: this.newWidgetData.limit,
        windowRange: this.newWidgetData.windowRange,
        machine_id: this.newWidgetData.machine_id,
        machine_name: this.newWidgetData.machine_name
      },
      "created_by": this.user.UserId,
      "updated_by": this.user.UserId
    }
    /*} else if (this.newWidgetData.widgetType == 'chart') {
      body = {
        "user_id": this.user.UserId,
        "color": this.newWidgetData.color,
        "index": Number(this.widgets.length) + 1,
        "name": this.newWidgetData.name,
        "dateRange": 'today',
        "dashboard_group_id": this.id,
        "parameters": {
          "widgetType": this.newWidgetData.widgetType,
          "chartType": this.newWidgetData.chartType,
          "sensors": this.newWidgetData.sensors,
        },
        "created_by": this.user.UserId,
        "updated_by": this.user.UserId
      }
    } else if (this.newWidgetData.widgetType == 'heatmap') {
      body = {
        "user_id": this.user.UserId,
        "index": Number(this.widgets.length) + 1,
        "name": this.newWidgetData.name,
        "dashboard_group_id": this.id,
        "color": this.newWidgetData.color,
        "parameters": {
          "widgetType": this.newWidgetData.widgetType
        },
        "created_by": this.user.UserId,
        "updated_by": this.user.UserId
      }
    }*/
    this.api.PostRequestRender('dashboards', body).then((response: any) => {

      this.setOpen(false)
      this.GetDasboards()
      this.newWidgetData = {
        name: "",
        size: "",
        enabledFlag: 'Y',
        color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0'),
        rules: [{
          min: 0,
          max: 100,
          color: "#003699ff"
        }],
        sensors: [
          {
            machine_id: null,
            sensor_id: null,
            sensor_name: "",
            color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0'),
            min: 0,
            max: 100,
            oum: "",
            minColor: '#ff8300',
            maxColor: '#198bfd'
          }
        ],
        widgetType: "",
        chartType: ""
      }
      this.changeDetector.detectChanges()
    })
  }
  ChangeSensor(sensor: any) {
    const selectedSensor = this.getSensorsForMachine(sensor.machine_id).find((s: any) => s.sensor_id === sensor.sensor_id);
    sensor.sensor_name = selectedSensor.sensor_name;
  }
  // Al elegir "Asistente IA" en el catalogo: proveedores y credencial actual,
  // una sola vez por sesion de pagina (dos GET chicos, no hace falta spinner).
  async onWidgetTypeChange() {
    if (this.newWidgetData.widgetType != 'asistente' || this.aiProviders.length) return;
    const companyId = this.user?.Company?.CompanyId;
    [this.aiProviders, this.aiCredenciales] = await Promise.all([
      this.ai.proveedores(),
      this.ai.credenciales(companyId)
    ]);
    const activa = this.aiCredenciales[0];
    if (activa) this.aiForm.provider = activa.provider;
    this.changeDetector.detectChanges();
  }
  credencialDe(provider: string) {
    return this.aiCredenciales.find((c: any) => c.provider === provider);
  }
  // El "guardar" del tipo asistente: llave a la boveda (si se capturo) y
  // AI_FLAG encendido. NO crea widget: el chat es la burbuja de siempre.
  async guardarAsistente() {
    const companyId = this.user?.Company?.CompanyId;
    const llave = this.aiForm.api_key.trim();
    const previa = this.credencialDe(this.aiForm.provider);
    if (!llave && !previa) {
      // Encender sin credencial deja un chat que solo sabe dar error.
      this.alerts.Error('Captura la llave del proveedor antes de encender el asistente');
      return;
    }
    if (llave) {   // llave vacia + credencial previa = conservar la que hay
      const error = await this.ai.guardarCredencial({
        company_id: companyId,
        provider: this.aiForm.provider,
        api_key: llave,
        model: this.aiForm.model.trim() || undefined,
        // groq y openai resuelven su URL en el servidor; solo ollama la manda
        base_url: this.aiForm.provider === 'ollama' ? (this.aiForm.base_url.trim() || undefined) : undefined,
      });
      if (error) { this.alerts.Error(error); return; }   // el modal queda abierto
      this.aiCredenciales = await this.ai.credenciales(companyId);
    }
    const error = await this.ai.encender(companyId);
    if (error) { this.alerts.Error(error); return; }
    this.alerts.Success('Asistente habilitado para la compañía');
    this.setOpen(false);
  }
  ChangeAvailabilityMachine(event: any) {
    const selectedMachine = this.machines.find((m: any) => m.machine_id === event.detail.value);
    this.newWidgetData.machine_name = selectedMachine ? selectedMachine.machine_name : '';
  }
  toggleNewWidgetStatus(status: string, checked: boolean) {
    if (checked) {
      if (!this.newWidgetData.statuses.includes(status)) this.newWidgetData.statuses.push(status)
    } else {
      this.newWidgetData.statuses = this.newWidgetData.statuses.filter((s: string) => s != status)
    }
  }
  async removeWidget(id: number) {//Eliminar widget
    if (await this.alerts.ShowAlert("¿Deseas eliminar este dashboard?", "Alerta", "Atrás", "Eliminar")) {
      this.api.DeleteRequestRender('dashboards/' + id).then((response: any) => {
        if (!response.errorsExistFlag) {
          this.widgets = this.widgets.filter((w: any) => w.jsonParams.dashboard_id !== id);
          this.changeDetector.detectChanges()
          this.alerts.Success("Dashboard eliminado")
        } else {
          this.alerts.Error(response.error)
        }
      })
    }
  }
  // ---------------------------------------------------------------- Duplicar (2026-12-04)
  /** Duplicar un widget: aquí (por defecto) o copiar/mover a otro tablero de la organización. */
  dupModal = {
    open: false, widget: null as any, target: 'here' as 'here' | 'other', groups: [] as any[], groupId: null as any,
    move: false, saving: false, error: '',
  };

  async duplicateWidget(id: number) {
    const widget = this.widgets.find((w: any) => w.jsonParams?.dashboard_id === id);
    if (!widget) return;
    this.dupModal = { open: true, widget, target: 'here', groups: [], groupId: null, move: false, saving: false, error: '' };
    this.changeDetector.detectChanges();
    const orgId = this.dashboardData?.organization_id;
    const res: any = await this.api.GetRequestRenderQuiet('dashboardsGroup/byOrganizations?organizations=' + orgId);
    const groups = (res?.data?.items || []).filter((g: any) => String(g.dashboard_group_id) !== String(this.id));
    this.dupModal.groups = groups;
    this.dupModal.groupId = groups[0]?.dashboard_group_id ?? null;
    this.changeDetector.detectChanges();
  }

  get dupAction(): string {
    const m = this.dupModal;
    return m.target === 'here' ? 'Duplicar' : m.move ? 'Mover' : 'Copiar';
  }

  async confirmDuplicate() {
    const m = this.dupModal;
    const id = m.widget?.jsonParams?.dashboard_id;
    if (!id || m.saving) return;
    m.saving = true;
    m.error = '';
    try {
      if (m.target === 'here') {
        const response: any = await this.api.PostRequestRender('dashboardsDuplicate/' + id, {});
        if (response?.existError) throw new Error(response.message || 'Error al duplicar');
        m.open = false;
        this.alerts.Success('Widget duplicado');
        this.GetDasboards();
        return;
      }
      if (!m.groupId) throw new Error('Elige un tablero');
      // Mismo formato que exportar/importar; queda al final del tablero destino con su tamaño.
      const item = buildExport('', [m.widget], null, this.layoutFn).widgets[0];
      const l = item.parameters['layout'];
      item.parameters['layout'] = { x: 0, y: 4999, w: l?.w ?? 4, h: l?.h ?? 9 };
      const res: any = await this.api.PostRequestRenderQuiet('dashboardsGroup/' + m.groupId + '/import', { widgets: [item] });
      if (res?.status !== 201) throw new Error(res?.data?.message || 'No se pudo copiar');
      const dest = m.groups.find((g: any) => String(g.dashboard_group_id) === String(m.groupId))?.group_name || 'el tablero';
      if (m.move) {
        const del: any = await this.api.DeleteRequestRender('dashboards/' + id);
        if (del?.errorsExistFlag) throw new Error('Se copió, pero no se pudo quitar de aquí');
        this.widgets = this.widgets.filter((w: any) => w.jsonParams.dashboard_id !== id);
        this.GetDasboards();
      }
      m.open = false;
      this.alerts.Success(`${m.move ? 'Movido' : 'Copiado'} a ${dest}`);
    } catch (e: any) {
      m.error = e?.message || 'Error de conexión';
    } finally {
      m.saving = false;
      this.changeDetector.detectChanges();
    }
  }

  async addNewSensor() {
    this.newWidgetData.sensors.push({
      machine_id: "",
      sensor_name: "",
      color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0'),
      uom: "",
      min: 0,
      max: 100,
      minColor: '#ff8300',
      maxColor: '#198bfd'
    })
  }
  async removeSensor(sensor: any) {
    this.newWidgetData.sensors = this.newWidgetData.sensors.filter((se: any) => se !== sensor);
    this.changeDetector.detectChanges()
  }
  async removeRule(rule: any, index: number) {
    this.newWidgetData.rules = this.newWidgetData.rules.filter((ru: any) => ru !== rule);
    // Reajustar los valores min después de eliminar una regla
    this.recalculateRules();

    this.changeDetector.detectChanges();
  }
  async addNewRule() {
    let newMin = 0;
    // Si hay reglas anteriores, tomar el máximo de la última regla
    if (this.newWidgetData.rules.length > 0) {
      const lastRule = this.newWidgetData.rules[this.newWidgetData.rules.length - 1];
      newMin = Number(lastRule.to);
    }
    this.newWidgetData.rules.push({
      from: newMin,
      to: newMin + 20, // O el valor que prefieras por defecto
      name: "Regla " + Number(this.newWidgetData.rules.length + 1),
      color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0')
    });
  }
  onMaxChange(rule: any, index: number) {
    // Actualizar el min de la siguiente regla si existe
    if (index < this.newWidgetData.rules.length - 1) {
      this.newWidgetData.rules[index + 1].from = Number(rule.to);
    }
    if (Number(rule.to) <= Number(rule.from)) {
      rule.to = Number(rule.from) + 1;
      this.newWidgetData.rules[index + 1].from = Number(rule.from) + 1
    }

    this.changeDetector.detectChanges();
  }
  recalculateRules() {
    for (let i = 1; i < this.newWidgetData.rules.length; i++) {
      this.newWidgetData.rules[i].from = this.newWidgetData.rules[i - 1].to;
    }
  }
  saveWidgetOrder() {
    const body = this.widgets.map((item: any) => ({
      dashboard_id: item.id,
      index: item.index
    }))
    //console.log(body);
    this.api.PutRequestRender('dashboards/order', { "items": body }, false).then((response: any) => {
      if (!response.errorsExistFlag) {
        //this.alerts.Success("Dashboard eliminado")
      } else {
        this.alerts.Error("Error al reordenar los widgets, intente más tarde.")
      }
    })
  }
  onDrop(event: CdkDragDrop<any[]>) {
    if (event.previousIndex !== event.currentIndex) {
      moveItemInArray(this.widgets, event.previousIndex, event.currentIndex);
      this.widgets.forEach((widget: any, i: any) => {
        widget.index = i;
      });
      this.saveWidgetOrder();
    }
  }
  trackByWidget(index: number, widget: any): any {
    return widget.jsonParams.dashboard_id;
  }
  validateResize = ({ rectangle }: any): boolean => {
    const minWidth = 200;
    const maxWidth = 800;
    return rectangle.width >= minWidth && rectangle.width <= maxWidth;
  }
  onResizeEnd(event: any, widget: any): void {
    widget.colSize = widget.colSizePreview;
    widget.previewWidth = undefined;
    delete widget.colSizePreview;
    this.changeDetector.detectChanges();
    if (event != null) {
      this.api.PutRequestRender('dashboards/size', { "dashboard_id": widget.id, "colSize": widget.colSize }, false).then((response: any) => {
        if (!response.errorsExistFlag) {
          //this.alerts.Success("Dashboard")
        } else {
          this.alerts.Error("Error al reordenar los widgets, intente más tarde.")
        }
      })
    }
    this.shouldRefresh = true;
    // Reiniciar bandera para permitir futuros refresh
    setTimeout(() => this.shouldRefresh = false, 100);

  }

  // Agregar una nueva anotación por defecto
  async addNewAnnotation() {
    // Obtenemos una posición base (puedes basarte en el último valor si existe)
    const lastY = this.newWidgetData.annotations?.length > 0
      ? this.newWidgetData.annotations[this.newWidgetData.annotations.length - 1].y + 100
      : 1000;

    this.newWidgetData.annotations.push({
      text: "Anotación " + (this.newWidgetData.annotations.length + 1),
      y: lastY,
      y2: null, // Si es null o undefined, el guardado lo interpretará como línea
      borderColor: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0')
    });
  }
  private prepareAnnotations(annotations: any[]) {
    return annotations.map(a => {
      const isRange = a.y2 != null && a.y2 > a.y;

      // Objeto limpio siguiendo la estructura que SÍ funciona
      const annot: any = {
        y: a.y,
        borderColor: a.borderColor,
        label: {
          text: a.text,
          borderColor: a.borderColor,
          style: {
            color: '#fff',
            background: a.borderColor
          }
        }
      };

      // Solo añadimos y2 si realmente existe
      if (isRange) {
        annot.y2 = a.y2;
        annot.fillColor = a.borderColor;
        annot.opacity = 0.2;
      }

      return annot;
    });
  }
  // Eliminar una anotación
  async removeAnnotation(index: number) {
    this.newWidgetData.annotations.splice(index, 1);
    this.changeDetector.detectChanges();
  }
  onResizing(event: ResizeEvent, widget: any): void {
    const row = document.querySelector('.drag-row');
    const gridWidth = row ? row.clientWidth : window.innerWidth;

    if (event.rectangle.width) {
      const colUnit = gridWidth / 12;

      // Permitir pasos de 0.5
      let rawSize = event.rectangle.width / colUnit;

      // Redondear al múltiplo más cercano de 0.5
      let step = 0.5;
      let colSize = Math.round(rawSize / step) * step;

      // Limitar entre 1 y 12
      colSize = Math.min(Math.max(colSize, 1), 12);

      widget.previewWidth = event.rectangle.width;
      widget.colSizePreview = colSize;

      this.changeDetector.detectChanges();
    }
  }
  onResizeStart(event: ResizeEvent, widget: any): void {
    //(JSON.parse(JSON.stringify(widget)));
    this.onResizing(event, widget)
  }
  // Obtener ancho por defecto basado en breakpoints
  getDefaultWidth(): number {
    const screenWidth = window.innerWidth;

    if (screenWidth >= 1200) {
      return 400; // xl
    } else if (screenWidth >= 992) {
      return 500; // lg
    } else if (screenWidth >= 768) {
      return 350; // md
    } else {
      return screenWidth - 40; // sm/xs con padding
    }
  }
  getResponsiveSize(widget: any): number {
    const screenWidth = window.innerWidth;
    // En pantallas pequeñas, usar 12 columnas
    if (screenWidth < 768) {
      return 12;
    }
    return widget.colSizePreview || widget.colSize;
  }
  getPageWidth(): number {
    return window.innerWidth;
  }
  toggleMenu() {
    const SIZE_TO_MEDIA: any = {
      'xs': '(min-width: 0px)',
      'sm': '(min-width: 576px)',
      'md': '(min-width: 768px)',
      'lg': '(min-width: 992px)',
      'xl': '(min-width: 1200px)'
    };
    const splitPane: any = document.querySelector('ion-split-pane') as HTMLIonSplitPaneElement;
    if (!splitPane) return;

    const media = SIZE_TO_MEDIA[splitPane.when] || splitPane.when;

    if (window.matchMedia(media).matches) {
      splitPane.classList.toggle('split-pane-visible');
    }

    this.shouldRefresh = true;
    // Reiniciar bandera para permitir futuros refresh
    setTimeout(() => this.shouldRefresh = false, 100);
  }
  isFullscreen = false;
  /** El ícono (isFullscreen) lo actualiza el evento fullscreenchange: así refleja el estado real. */
  enterFullScreen() {
    const el = document.documentElement;

    if (el.requestFullscreen) el.requestFullscreen().catch(() => { });
    else if ((el as any).webkitRequestFullscreen) (el as any).webkitRequestFullscreen();
    else if ((el as any).mozRequestFullScreen) (el as any).mozRequestFullScreen();
    else if ((el as any).msRequestFullscreen) (el as any).msRequestFullscreen();
  }
  exitFullScreen() {

    if (document.exitFullscreen) document.exitFullscreen();
    else if ((document as any).webkitExitFullscreen) (document as any).webkitExitFullscreen();
    else if ((document as any).mozCancelFullScreen) (document as any).mozCancelFullScreen();
    else if ((document as any).msExitFullscreen) (document as any).msExitFullscreen();
  }
  toggleFullscreen() {
    // Si el navegador ya está en pantalla completa (F11 nativo), el botón no puede salir: se avisa.
    if (!document.fullscreenElement && this.browserFullscreen()) {
      this.alerts.Info('Pulsa F11 para salir.', 'Pantalla completa', 4000);
      return;
    }
    if (!document.fullscreenElement) {
      this.enterFullScreen();
    } else {
      this.exitFullScreen();
    }
  }
  /** Colores masivos: confirma porque reescribe color y borde de todos los widgets. */
  async applyBulkColors() {
    const ok = await this.alerts.ShowAlert(`Se cambiará el color de los ${this.widgets.length} widgets.`, 'Colores masivos', 'Cancelar', 'Aplicar');
    if (ok) this.UpdateAllColors();
  }
  UpdateAllColors() {
    this.widgets.forEach((widget: any) => {
      // Color para cada widget
      widget.jsonParams.color = this.general.color;
      // BorderFlag
      widget.jsonParams.borderFlag = this.general.borderFlag;
      // Si existen sensores, recorrerlos
      if (widget.jsonParams.sensors && Array.isArray(widget.jsonParams.sensors)) {
        widget.jsonParams.sensors.forEach((sensor: any) => {
          sensor.color = this.general.sensorColor; // Color para cada sensor
          sensor.minColor = this.general.sensorColor; // Color para cada sensor
          sensor.maxColor = this.general.sensorColor; // Color para cada sensor
        });
      }
    });
    const body = {
      updated_by: this.user.UserId,
      widgets: this.widgets.map((w: any) => ({
        dashboard_id: w.id, // o w.jsonParams.dashboard_id si quieres ese
        color: this.general.color,   // aquí puedes poner estático o venir de w.jsonParams.color
        border_flag: this.general.borderFlag,   // estático
        parameters: w.jsonParams // puedes enviar todo el objeto jsonParams o un subset
      }))
    }

    this.api.PutRequestRender('dashboards/multiple', body, false).then((response: any) => {
      if (!response.errorsExistFlag) {
        this.isGeneralModalOpen = false
        this.changeDetector.detectChanges()
        this.alerts.Success("Actualizado")
      } else {
        this.alerts.Error("Error al reordenar los widgets, intente más tarde.")
      }
    })
  }
  // ---------------------------------------------------------------- Rango global (Fase 6)
  readonly dashboardRanges = DASHBOARD_RANGES;
  /** '' = cada widget usa su rango. Se recuerda por tablero en este equipo. */
  dashRange = '';
  private urlRange: string | null = null;

  private initialRange(): string {
    if (this.urlRange !== null) return this.urlRange;
    const saved = localStorage.getItem('dashRange:' + this.id) || '';
    return isDashboardRange(saved) ? saved : '';
  }

  get hasRangeWidgets(): boolean {
    return (this.widgets || []).some((w: any) => supportsDashboardRange(w.jsonParams?.widgetType));
  }

  setDashRange(value: string) {
    this.dashRange = isDashboardRange(value) ? value : '';
    if (this.dashRange) localStorage.setItem('dashRange:' + this.id, this.dashRange);
    else localStorage.removeItem('dashRange:' + this.id);
    if (this.kiosk) this.updateKioskUrl();
  }

  /** Cambia de tablero sin salir de la página (rotación del modo TV, duplicar). */
  switchDashboard(id: any, updateUrl = true) {
    this.flushLayout();
    this.id = String(id);
    this.remotePending = false;
    if (this.viewActive) this.watchRemoteChanges();
    this.widgets = [];
    this.dashboardLoaded = false;
    this.dashboardStyle = {};
    this.dashboardStyleDraft = {};
    this.styleDrafts = { light: {}, dark: {} };
    if (!this.kiosk) this.dashRange = this.initialRange();
    this.GetDasboards();
    if (updateUrl) this.kiosk ? this.updateKioskUrl() : this.location.replaceState(this.basePath());
  }

  // ---------------------------------------------------------------- Exportar / importar / duplicar (Fase 6)
  busy = '';
  moreOpen = false;
  moreEvent: any = null;

  private get layoutFn() {
    return this.gridCmp ? (w: any) => this.gridCmp!.layoutOf(w) : undefined;
  }

  exportJson() {
    const data = buildExport(this.dashboardData?.group_name, this.widgets, this.dashboardStyle, this.layoutFn);
    downloadText(JSON.stringify(data, null, 2), fileSafe(this.dashboardData?.group_name) + '.json');
  }

  importState: {
    open: boolean; fileName: string; data: DashboardExport | null; refs: TransferRef[]; mapping: Record<string, string>;
    target: 'append' | 'new'; newName: string; error: string; saving: boolean; source: 'file' | 'template'; templateId: string;
  } = { open: false, fileName: '', data: null, refs: [], mapping: {}, target: 'append', newName: '', error: '', saving: false, source: 'file', templateId: '' };
  readonly templates = DASHBOARD_TEMPLATES;

  openImport(source: 'file' | 'template' = 'file') {
    this.importState = { open: true, fileName: '', data: null, refs: [], mapping: {}, target: source === 'template' ? 'new' : 'append',
      newName: '', error: '', saving: false, source, templateId: '' };
    this.sensorOptions = this.buildSensorOptions();
  }

  /** Desde el tablero vacío: plantillas para agregar aquí mismo. */
  async openTemplatePicker() {
    await this.ensureCatalog();
    this.openImport('template');
    this.importState.target = 'append';
    this.changeDetector.detectChanges();
  }
  private pendingTemplate = '';
  /** Plantilla elegida al crear el tablero desde el menú: se aplica aquí mismo (los sensores se eligen en el modal). */
  private async openPendingTemplate() {
    const pending = this.pendingTemplate;
    const t = this.templates.find(x => x.id === pending);
    this.pendingTemplate = '';
    this.location.replaceState(this.basePath());
    if ((!t && pending !== 'device') || !this.canEditLayout) return;
    await this.ensureCatalog();
    this.openImport('template');
    this.importState.target = 'append';
    if (t) this.useTemplate(t); else this.pickDeviceTemplate();
    this.changeDetector.detectChanges();
  }

  /** «Desde un dispositivo»: primero se elige el equipo. */
  pickDeviceTemplate() {
    const st = this.importState;
    st.templateId = 'device';
    st.data = null; st.refs = []; st.mapping = {}; st.error = '';
    // con un solo dispositivo no hay nada que elegir
    const withSensors = (this.machines || []).filter((m: any) => m.sensors?.length);
    if (withSensors.length === 1) this.useDevice(withSensors[0]);
    this.changeDetector.detectChanges();
  }
  /** Arma el tablero con los sensores del dispositivo (un widget por sensor y una gráfica). */
  useDevice(m: any) {
    const st = this.importState;
    const data = deviceTemplate(m);
    st.templateId = 'device:' + m.machine_id;
    st.error = '';
    st.data = data;
    st.newName = data.name;
    st.refs = collectRefs(data.widgets);
    st.mapping = autoAssign(st.refs, this.machines);
    this.changeDetector.detectChanges();
  }

  /** Carga una plantilla como si fuera un archivo; los sensores se asignan en orden del catálogo. */
  useTemplate(t: DashboardTemplate) {
    const st = this.importState;
    const data = t.build();
    st.templateId = t.id;
    st.error = '';
    st.data = data;
    st.newName = data.name;
    st.refs = collectRefs(data.widgets);
    st.mapping = autoAssign(st.refs, this.machines);
  }

  async onImportFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const st = this.importState;
    st.fileName = file.name;
    st.error = '';
    st.data = null;
    if (file.size > 2 * 1024 * 1024) { st.error = 'Archivo muy grande (máx. 2 MB)'; return; }
    const { data, error } = parseExport(await file.text());
    if (!data) { st.error = error || 'Archivo inválido'; return; }
    st.data = data;
    st.newName = data.name;
    st.refs = collectRefs(data.widgets);
    st.mapping = initialMapping(st.refs, this.machines);
    this.sensorOptions = this.buildSensorOptions();
    this.changeDetector.detectChanges();
  }

  get importPending(): number {
    return this.importState.refs.filter(r => !this.importState.mapping[r.kind + ':' + r.id]).length;
  }

  /** Opciones de sensores del catálogo: "Máquina · Sensor". */
  sensorOptions: { value: string; label: string }[] = [];
  private buildSensorOptions(): { value: string; label: string }[] {
    const out: { value: string; label: string }[] = [];
    for (const m of this.machines || []) for (const s of m.sensors || []) out.push({ value: String(s.sensor_id), label: `${m.machine_name} · ${s.sensor_name}` });
    return out;
  }

  async runImport() {
    const st = this.importState;
    if (!st.data || st.saving) return;
    st.saving = true;
    st.error = '';
    try {
      let groupId = this.id;
      let offset = 0;
      if (st.target === 'new') {
        const created: any = await this.api.PostRequestRenderQuiet('dashboardsGroup', {
          group_name: (st.newName || st.data.name).slice(0, 200), description: '', created_by: this.user.UserId,
          organization_id: this.dashboardData.organization_id,
        });
        groupId = created?.data?.items?.dashboard_group_id;
        if (!groupId) throw new Error('No se pudo crear el tablero');
      } else {
        offset = bottomOf(this.widgets.map((w: any) => this.gridCmp?.layoutOf(w)));
      }
      const widgets = applyMapping(st.data.widgets, st.mapping, this.machines, offset);
      const res: any = await this.api.PostRequestRenderQuiet('dashboardsGroup/' + groupId + '/import', { widgets });
      if (res?.status !== 201) throw new Error(res?.data?.message || 'No se pudo importar');
      if (st.target === 'new' && st.data.style && this.isAdmin) {
        await this.api.PutRequestRenderQuiet('dashboardsGroup/' + groupId + '/settings', { settings: { style: st.data.style } });
      }
      st.open = false;
      this.alerts.Success(`${res.data.created} widgets importados`);
      if (st.target === 'new') {
        window.dispatchEvent(new CustomEvent('dashboards:changed'));
        this.router.navigateByUrl('/dashboard/' + groupId);
      } else {
        this.GetDasboards();
      }
    } catch (e: any) {
      st.error = e?.message || 'No se pudo importar';
    } finally {
      st.saving = false;
      this.changeDetector.detectChanges();
    }
  }

  get isAdmin(): boolean {
    return this.permissions.can('dashboards', 'edit');
  }

  async duplicateDashboard() {
    const ok = await this.alerts.ShowAlert('Se creará una copia con todos sus widgets.', 'Duplicar tablero', 'Cancelar', 'Duplicar');
    if (!ok) return;
    this.busy = 'duplicate';
    const res: any = await this.api.PostRequestRenderQuiet('dashboardsGroup/' + this.id + '/duplicate', {});
    this.busy = '';
    const newId = res?.data?.group?.dashboard_group_id;
    if (res?.status !== 201 || !newId) { this.alerts.Error(res?.data?.message || 'No se pudo duplicar'); return; }
    this.alerts.Success('Tablero duplicado');
    window.dispatchEvent(new CustomEvent('dashboards:changed'));
    this.router.navigateByUrl('/dashboard/' + newId);
  }

  // ---------------------------------------------------------------- PNG / PDF (Fase 6)
  /** Avance de la descarga PNG/PDF (0–100). */
  exportProgress = 0;

  async exportImage(kind: 'png' | 'pdf') {
    if (this.busy) return;
    this.busy = kind;
    this.exportProgress = 0;
    const wasEditing = this.editLayout;
    this.editLayout = false;
    this.changeDetector.detectChanges();
    await new Promise(r => setTimeout(r, 300));   // que la cuadrícula salga del modo edición
    try {
      // Dentro de esta página (Ionic puede conservar otro tablero oculto): widgets y encabezados de sección, en orden.
      const blocks = Array.from(this.hostEl.nativeElement.querySelectorAll(
        'app-dashboard-grid .grid-stack-item > .grid-stack-item-content, .dash-section > .sec-head')) as HTMLElement[];
      const snap = await captureBlocks(blocks, this.captureBackground(), (done, total) => {
        this.exportProgress = Math.round(done / total * (kind === 'pdf' ? 90 : 95));
        this.changeDetector.detectChanges();
      });
      const name = `${fileSafe(this.dashboardData?.group_name)}_${new Date().toISOString().slice(0, 10)}`;
      if (kind === 'png') await downloadCanvas(snap.canvas!, name + '.png');
      else await snapshotToPdf(snap, name + '.pdf', {
        title: this.dashboardData?.group_name || 'Tablero',
        org: this.orgBrand?.name || this.dashboardData?.organization_name || '',
        logo: this.orgBrand?.image || null,
        date: new Date().toLocaleString(),
      });
      this.exportProgress = 100;
    } catch (e) {
      console.error('[export]', e);
      this.alerts.Error('No se pudo generar el archivo');
    } finally {
      this.busy = '';
      this.editLayout = wasEditing;
      this.changeDetector.detectChanges();
    }
  }

  /** Fondo para las capturas: el del tablero o el de la app. */
  private captureBackground(): string {
    return this.dashboardBackground
      || getComputedStyle(document.body).getPropertyValue('--ion-background-color').trim() || '#ffffff';
  }

  // ---------------------------------------------------------------- PNG de un widget (Fase 6b)
  picking = false;
  private pickHandler: ((e: Event) => void) | null = null;
  private pickGrid: HTMLElement | null = null;

  /** Modo selección: el siguiente clic sobre un widget lo descarga como PNG (funciona con todos los tipos). */
  startPick() {
    const grid = this.hostEl.nativeElement.querySelector('.dashboard-grid') as HTMLElement | null;
    if (!grid || this.busy) return;
    this.cancelPick();
    this.editLayout = false;
    this.picking = true;
    this.pickGrid = grid;
    this.pickHandler = (e: Event) => {
      const item = (e.target as HTMLElement)?.closest?.('.grid-stack-item') as HTMLElement | null;
      e.preventDefault();
      e.stopPropagation();
      if (item) this.captureWidget(item);
    };
    // fase de captura: el clic no llega a los menús/botones del widget
    setTimeout(() => grid.addEventListener('click', this.pickHandler!, true));
    this.changeDetector.detectChanges();
  }

  cancelPick() {
    if (this.pickGrid && this.pickHandler) this.pickGrid.removeEventListener('click', this.pickHandler, true);
    this.pickGrid = null;
    this.pickHandler = null;
    if (this.picking) { this.picking = false; this.changeDetector.detectChanges(); }
  }

  /** «Descargar PNG» del menú de un widget (ver widgets/widget-png.ts). */
  private onWidgetPng = (e: Event) => {
    const req = (e as CustomEvent<WidgetPngRequest>).detail || {};
    const grid = this.hostEl.nativeElement.querySelector('.dashboard-grid') as HTMLElement | null;
    if (!grid || this.busy) return;
    const item = (req.el?.closest?.('.grid-stack-item') as HTMLElement | null)
      || (req.id !== null && req.id !== undefined ? grid.querySelector('.grid-stack-item[gs-id="' + String(req.id).replace(/[^\w-]/g, '') + '"]') as HTMLElement | null : null);
    // Solo el tablero que lo contiene (Ionic puede tener otro oculto en el DOM)
    if (item && grid.contains(item)) this.captureWidget(item);
  };

  private async captureWidget(item: HTMLElement) {
    const content = item.querySelector('.grid-stack-item-content') as HTMLElement | null;
    const id = item.getAttribute('gs-id');
    const w = this.widgets.find((x: any) => String(x.id) === id);
    this.cancelPick();
    if (!content) return;
    this.busy = 'png';
    this.changeDetector.detectChanges();
    try {
      const snap = await captureElement(content, this.captureBackground());
      downloadDataUrl(snap.dataUrl, `${fileSafe(w?.jsonParams?.name || 'widget')}_${new Date().toISOString().slice(0, 10)}.png`);
    } catch (e) {
      console.error('[export]', e);
      this.alerts.Error('No se pudo generar el archivo');
    } finally {
      this.busy = '';
      this.changeDetector.detectChanges();
    }
  }

  // ---------------------------------------------------------------- Modo TV / kiosco (Fase 6)
  kiosk = false;
  kioskIds: string[] = [];
  kioskSeconds = 60;
  kioskModal = { open: false, groups: [] as any[], selected: {} as Record<string, boolean>, rotate: true, seconds: 60 };
  readonly kioskIntervals = [{ value: 30, label: '30 s' }, { value: 60, label: '1 min' }, { value: 120, label: '2 min' }, { value: 300, label: '5 min' }];
  private kioskFromUrl = false;
  private kioskTimer: any = null;
  private kioskFullscreen = false;

  /** /dashboard/7?kiosk=1&rotate=60&ids=7,8,9&range=today — se puede guardar como favorito en la TV. */
  private readKioskParams() {
    const q = this.route.snapshot.queryParamMap;
    this.kioskFromUrl = q.get('kiosk') === '1';
    const range = q.get('range');
    this.urlRange = range !== null && isDashboardRange(range) ? range : null;
    if (!this.kioskFromUrl) return;
    this.kioskIds = (q.get('ids') || '').split(',').map(v => dashNumericId(v) || '').filter(v => /^\d+$/.test(v));
    const sec = Number(q.get('rotate'));
    this.kioskSeconds = Number.isFinite(sec) && sec >= 10 ? Math.min(sec, 3600) : 60;
  }

  async openKioskModal() {
    if (this.shared) { this.kioskIds = []; this.enterKiosk(true); return; }   // enlace compartido: solo este tablero
    const orgId = this.dashboardData?.organization_id;
    const res: any = await this.api.GetRequestRenderQuiet('dashboardsGroup/byOrganizations?organizations=' + orgId);
    const groups = res?.data?.items || [];
    learnDashIds(groups);
    const selected: Record<string, boolean> = {};
    groups.forEach((g: any) => selected[g.dashboard_group_id] = String(g.dashboard_group_id) === String(this.id));
    this.kioskModal = { open: true, groups, selected, rotate: groups.length > 1, seconds: this.kioskSeconds };
    this.changeDetector.detectChanges();
  }

  startKiosk() {
    const m = this.kioskModal;
    const ids = m.rotate ? m.groups.map((g: any) => String(g.dashboard_group_id)).filter((id: string) => m.selected[id]) : [];
    if (!ids.includes(String(this.id))) ids.unshift(String(this.id));
    this.kioskIds = ids.length > 1 ? ids : [];
    this.kioskSeconds = m.seconds;
    m.open = false;
    this.enterKiosk(true);
  }

  enterKiosk(fullscreen: boolean) {
    this.kiosk = true;
    this.editLayout = false;
    document.body.classList.add('kiosk-mode');
    if (fullscreen && !document.fullscreenElement) { this.kioskFullscreen = true; this.enterFullScreen(); }
    this.updateKioskUrl();
    this.scheduleRotation();
    setTimeout(() => this.pulseRefresh(), 300);
  }

  exitKiosk(updateUrl = true) {
    this.kiosk = false;
    this.kioskFromUrl = false;
    clearTimeout(this.kioskTimer);
    this.kioskTimer = null;
    document.body.classList.remove('kiosk-mode');
    if (document.fullscreenElement) this.exitFullScreen();
    this.kioskFullscreen = false;
    if (updateUrl) this.location.replaceState(this.basePath());
    setTimeout(() => this.pulseRefresh(), 300);
  }

  private scheduleRotation() {
    clearTimeout(this.kioskTimer);
    if (!this.kiosk || this.kioskIds.length < 2) return;
    this.kioskTimer = setTimeout(() => {
      const i = this.kioskIds.indexOf(String(this.id));
      this.switchDashboard(this.kioskIds[(i + 1) % this.kioskIds.length]);
      this.scheduleRotation();
    }, this.kioskSeconds * 1000);
  }

  private updateKioskUrl() {
    const q = ['kiosk=1'];
    if (this.kioskIds.length > 1) q.push('rotate=' + this.kioskSeconds, 'ids=' + this.kioskIds.map(id => dashPublicId(id) || id).join(','));
    if (this.dashRange) q.push('range=' + this.dashRange);
    this.location.replaceState(this.basePath(), q.join('&'));
  }

  private updateCellHeight() {
    const base = this.dashViewDraft.fit === 'fixed' ? GRID_CELL_HEIGHT : responsiveCellHeight(window.innerHeight);
    this.gridCellHeight = Math.max(16, Math.round(base * (this.dashViewDraft.zoom || 100) / 100));
  }

  // ---------------------------------------------------------------- Tamaño de todos los widgets (modo Organizar)
  readonly zoomMin = ZOOM_MIN;
  readonly zoomMax = ZOOM_MAX;
  readonly zoomStep = ZOOM_STEP;
  /** Marcas del control (cada paso). */
  readonly zoomTicks = Array.from({ length: (ZOOM_MAX - ZOOM_MIN) / ZOOM_STEP + 1 }, (_, i) => ZOOM_MIN + i * ZOOM_STEP);
  private zoomTimer: any = null;
  get zoom(): number { return this.dashViewDraft.zoom || 100; }

  /** Cambia el alto de fila de todo el tablero (vista previa al instante, se guarda poco después). */
  setZoom(value: any) {
    // por pasos de 10 % (50, 60 … 150): el control no deja valores intermedios
    const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(Number(value) / ZOOM_STEP) * ZOOM_STEP));
    if (z === this.zoom) return;
    this.setDashView('zoom', z);
    clearTimeout(this.zoomTimer);
    this.zoomTimer = setTimeout(() => this.saveViewQuiet(), 700);
  }

  /** Guarda solo la vista (sin tocar los borradores de estilo/apariencia del modal de configuración). */
  private async saveViewQuiet() {
    if (!this.id || !this.dashboardSettingsAvailable || !this.canEditLayout) return;
    const saved = this.savedDashboardSettings;
    const settings = { appearance: saved.appearance, style: saved.style, styleDark: saved.styleDark, view: this.dashViewDraft };
    const res = await this.api.PutRequestRenderQuiet('dashboardsGroup/' + this.id + '/settings', { settings });
    if (res && res.status === 200 && !res.data?.errorsExistFlag) {
      this.savedDashboardSettings = { ...saved, view: sanitizeView(res.data.settings?.view) };
      SETTINGS_CACHE.set('dash:' + this.id, { ok: true, available: true, settings: res.data.settings });
    } else {
      this.alerts.Error(res?.data?.message || 'No se pudo guardar el tamaño');
    }
  }

  @HostListener('window:resize')
  onWindowResize() {
    this.isFullscreen = !!document.fullscreenElement || this.browserFullscreen();
    clearTimeout(this.resizeCellTimer);
    this.resizeCellTimer = setTimeout(() => {
      const before = this.gridCellHeight;
      this.updateCellHeight();
      if (before !== this.gridCellHeight) this.changeDetector.detectChanges();
    }, 200);
  }

  // ---------------------------------------------------------------- Tamaño del contenido por widget
  private scaleTimers = new Map<number, any>();

  /** Botones −/+ del modo edición: se ve al instante y se guarda poco después (un PUT por widget). */
  onScaleChange(ev: { widget: any; scale: number }) {
    const w = ev.widget;
    w.jsonParams.contentScale = scaleValue(ev.scale);   // en sitio: no recrea el widget
    this.changeDetector.detectChanges();
    clearTimeout(this.scaleTimers.get(w.id));
    this.scaleTimers.set(w.id, setTimeout(async () => {
      this.scaleTimers.delete(w.id);
      const draft = draftFromWidget(w.jsonParams);
      const res = await this.api.PutRequestRenderQuiet('dashboards/' + w.id, buildUpdateBody(draft, this.user.UserId));
      if (!this.okRes(res)) this.alerts.Error('No se pudo guardar el tamaño del widget');
    }, 700));
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.picking) this.cancelPick();
    else if (this.kiosk) this.exitKiosk();
  }

  /** F11 hace lo mismo que el botón de pantalla completa (2026-12-03), solo con este tablero en pantalla. */
  @HostListener('document:keydown', ['$event'])
  onKeydown(ev: KeyboardEvent) {
    if (!this.viewActive || this.kiosk) return;
    if (ev.key === 'F11') {
      if (!this.allows('fullscreen')) return;
      ev.preventDefault();
      this.toggleFullscreen();
    } else if (ev.key === 'F9' && !ev.ctrlKey && !ev.altKey && !ev.metaKey && this.allows('hideBar')) {
      // F9: ocultar/mostrar la barra del tablero (libre en Chrome y Firefox)
      ev.preventDefault();
      this.setToolbarHidden(!this.toolbarHidden);
    }
  }

  /** Pantalla completa del navegador (F11 sin pasar por la app, p. ej. con el foco fuera de la página). */
  private browserFullscreen(): boolean {
    return window.matchMedia('(display-mode: fullscreen)').matches
      || (window.innerHeight >= screen.height - 1 && window.innerWidth >= screen.width - 1);
  }

  @HostListener('document:fullscreenchange')
  onFullscreenChange() {
    this.isFullscreen = !!document.fullscreenElement;
    // Salir de pantalla completa (Esc del navegador) también termina el modo TV que la abrió.
    if (!document.fullscreenElement && this.kiosk && this.kioskFullscreen) this.exitKiosk();
  }

  protected readonly ToggleMenu = ToggleMenu;
}
