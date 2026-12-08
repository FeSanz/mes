import { SESSION_CHANGED, SessionSyncService } from './services/session-sync.service';
import { DashboardShareComponent } from './widgets/dashboard-share/dashboard-share.component';
import { DashboardAiComponent } from './widgets/dashboard-ai/dashboard-ai.component';
import { AiSetupComponent } from './widgets/dashboard-ai/ai-setup.component';
import { sparklesOutline, appsOutline, personAddOutline } from 'ionicons/icons';
import { DashboardListService } from './services/dashboard-list.service';
import { refreshOutline, shareSocialOutline } from 'ionicons/icons';
import { dashNumericId, dashPath, learnDashIds } from './models/dashboard-ids';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, HostListener, OnInit, inject } from '@angular/core';
import { shareTokenFromUrl } from './models/share-link';
import { ThemeService } from './services/theme.service';
import { ClientDeviceService } from './services/client-device.service';
import { isLocalDev } from './models/env';
import { NgZone } from '@angular/core';
import { addIcons } from 'ionicons';
import {
  IonAccordion,
  IonAccordionGroup,
  IonApp,
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonMenu,
  IonMenuToggle,
  IonNote,
  IonPopover,
  IonRouterOutlet,
  IonTitle,
  IonToolbar,
  IonModal,
  IonInput,
  IonTextarea,
  IonSelect,
  IonSelectOption,
  IonSplitPane,
  IonRouterLink,
  IonReorder,
  IonReorderGroup,
  ItemReorderEventDetail,
  IonText,
  MenuController,
} from '@ionic/angular/standalone';

import { NavController } from '@ionic/angular';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from "@angular/router";
import { forgetDashboard } from './guards/session-start.guard';
import { EdgeToEdge } from '@capawesome/capacitor-android-edge-to-edge-support';
import {
  person, ellipsisVerticalOutline, personOutline, settingsOutline, powerOutline, homeOutline, cubeOutline,
  statsChartOutline, hardwareChipOutline, hammerOutline, warningOutline, timeOutline, peopleOutline, podiumOutline,
  serverOutline, gitNetworkOutline, closeOutline, barChartOutline, pieChartOutline, addOutline, checkmark, pencilOutline, trashOutline,
  reorderThreeOutline, reorderTwoOutline, analyticsOutline, radioOutline, trendingUpOutline, documentTextOutline,
  cashOutline, notificationsOutline, calendarOutline, buildOutline, addCircleOutline, createOutline, albumsOutline,
  layersOutline, cloudUploadOutline, barcodeOutline, pricetagOutline, businessOutline, flashOutline,
  searchOutline, chevronBackOutline, chevronForwardOutline
} from 'ionicons/icons';

import { FormsModule } from '@angular/forms';
import { ApiService } from './services/api.service';
import { EndpointsService } from './services/endpoints.service';
import { AiService } from './services/ai.service';
import { AiChatComponent } from './components/ai-chat/ai-chat.component';
import { CommonModule } from '@angular/common';
import { PermissionsService } from './services/permissions.service';

import { Toast } from 'primeng/toast';
import { AlertsService } from "./services/alerts.service";
import { ActionPerformed, PushNotificationSchema, PushNotifications, Token, } from '@capacitor/push-notifications';
import { Platform } from '@ionic/angular';
import { WebSocketService } from './services/web-socket.service';
import { ToggleMenu } from "./models/design";
import { filterByText, Page, pageSizeFor, paginate } from './models/list-pager';
import { ConfirmDialog } from "primeng/confirmdialog";
import { Device } from '@capacitor/device';
import { DashboardTemplatePickerComponent } from './widgets/dashboard-template-picker.component';
import { ProfilePanelComponent, initialsOf } from './settings/user/profile-panel.component';
import { DashboardStylePickerComponent } from './widgets/dashboard-style-picker.component';
import { DashboardIconPickerComponent } from './widgets/dashboard-icon-picker.component';
import { DASHBOARD_THEMES, themeSettings } from './widgets/dashboard-themes';
import { addIcons as addDgIcons } from 'ionicons';
import { colorPaletteOutline } from 'ionicons/icons';
addDgIcons({ colorPaletteOutline });
@Component({
  selector: 'app-root',
  styleUrls: ['app.component.scss'],
  templateUrl: 'app.component.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [IonApp, RouterLink, IonMenu, IonToolbar, IonHeader, IonTitle, IonItem, IonIcon, IonLabel,
    IonButtons, IonButton, IonPopover, IonContent, IonList, IonMenuToggle, IonAccordionGroup, IonSplitPane, IonReorder, IonReorderGroup,
    IonAccordion, IonFooter, IonNote, RouterLinkActive, IonRouterOutlet, FormsModule, CommonModule, IonModal, IonInput, IonTextarea, IonText, IonSelect, IonSelectOption, IonRouterLink, Toast, ConfirmDialog, DashboardShareComponent, DashboardAiComponent, AiSetupComponent, DashboardTemplatePickerComponent, DashboardStylePickerComponent, DashboardIconPickerComponent, ProfilePanelComponent, AiChatComponent]
})
export class AppComponent implements OnInit {
  remoteServer = true
  username = "Inicie sesión"
  /** Lista del menú; la vista general (/dashboards) la lee de DashboardListService. */
  private _dashboardGroups: any = []
  get dashboardGroups(): any { return this._dashboardGroups }
  set dashboardGroups(v: any) { this._dashboardGroups = v; this.dashList.set(v) }
  /** Tablero cuyo modal «Compartir» está abierto (menú → tres puntos). */
  shareDash: any = null
  /** Modal «Crear con IA». */
  aiDashOpen = false
  /** Organización elegida en «Nuevo tablero», para generar ahí mismo. */
  aiDashOrg: any = null
  /** Desde «Nuevo tablero»: cierra ese modal y abre el de generar con IA. */
  openAiDash() {
    this.aiDashOrg = this.dashboardGroupData?.organization_id ?? null
    this.isModalOpen = false
    this.aiDashOpen = true
  }
  /** Dentro del modal: llave del proveedor y encendido (solo SuperAdmin). */
  aiSetupOpen = false
  onAiSetupSaved() {
    this.aiSetupOpen = false
    this.aiHabilitado = this.ai.habilitado()
    this.changeDetector.detectChanges()
  }
  async onAiDashCreated(ids: number[]) {
    this.aiDashOpen = false
    await this.GetDashGroup()
    if (ids?.[0]) this.router.navigate(['/dashboard', ids[0]])
  }
  dashboardGroupData: any = {
    group_name: "",
    description: "",
    organization_id: "",
    created_by: "",
    isNew: true
  }
  accordeon = ['dash']
  private openSections = new Set<string>(['dash']);
  /** Al desplegar una sección del menú se desliza hasta que su contenido quede a la vista. */
  accordionChanged(ev: any) {
    const group = ev?.target as HTMLElement;
    if (!group || group.tagName !== 'ION-ACCORDION-GROUP') return;
    const now = new Set<string>([].concat(ev.detail?.value ?? []) as string[]);
    const opened = [...now].find(v => !this.openSections.has(v));
    this.openSections = now;
    if (!opened) return;
    const acc = group.querySelector(`ion-accordion[value="${opened}"]`) as HTMLElement | null;
    setTimeout(() => acc?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 330); // tras la animación de apertura
  }
  isModalOpen = false
  /** Plantilla elegida al crear un tablero ('' = en blanco); se aplica en el tablero recién creado. */
  newDashTemplate = ''
  /** Estilo del tablero nuevo: 'current' (copiar el del tablero abierto) o id de tema. */
  newDashStyle = 'original'
  /** Icono del tablero en el menú ('' = el de siempre); se guarda en settings.icon. */
  dashIcon = ''
  /** Tablero abierto (/dashboard/:id) del que se puede copiar el estilo. */
  get currentDashId(): string | null {
    const id = dashNumericId(/^\/dashboard\/([^/?#]+)/.exec(this.router.url)?.[1]);
    return id && /^\d+$/.test(id) ? id : null
  }
  user: any = {}
  showMenu = false;
  /** Solicitudes de acceso pendientes (2026-12-08). null = no es de la plataforma (no ve la opción). */
  accessPending: number | null = null;
  private accessCheckedAt = 0;
  /** Cuenta las pendientes (como mucho cada minuto, salvo `force`) y avisa si llegaron nuevas. */
  async refreshAccessRequests(force = false) {
    if (localStorage.getItem('isLogged') !== 'true' || !this.permissions.isSuperAdmin() || this.sharedView) { this.accessPending = null; return; }
    if (!force && Date.now() - this.accessCheckedAt < 60000) return;
    this.accessCheckedAt = Date.now();
    const r = await this.api.GetRequestRenderQuiet('admin/access-requests/count');
    const before = this.accessPending;
    this.accessPending = r && r.status === 200 ? Number(r.data?.pending) || 0 : null;
    if (before !== null && this.accessPending !== null && this.accessPending > before) {
      this.alerts.Info(this.accessPending - before === 1 ? 'Nueva solicitud de acceso' : (this.accessPending - before) + ' solicitudes de acceso nuevas');
    }
    this.changeDetector.detectChanges();
  }
  sharedView = false;
  // Interruptor por compañia del asistente IA (mes_settings -> AI_FLAG).
  // Se recalcula al navegar, que es cuando puede haber cambiado la sesion.
  aiHabilitado = false;
  editDashOrder = false
  /** Menú de tableros: búsqueda y paginación (la lista ocupa como máximo ~50 % del alto de la ventana). */
  dashSearch = ''
  dashPage = 0
  dashPageSize = pageSizeFor(window.innerHeight)
  constructor(
    private router: Router,
    private api: ApiService,
    private platform: Platform,
    private ws: WebSocketService,
    public alerts: AlertsService,
    private navCtrl: NavController,
    public permissions: PermissionsService,
    private changeDetector: ChangeDetectorRef,
    private ai: AiService,
    private theme: ThemeService,
    private clientDevice: ClientDeviceService,
    private session: SessionSyncService,
    private dashList: DashboardListService,
  ) {
    addIcons({ personAddOutline, shareSocialOutline, refreshOutline, sparklesOutline, appsOutline,
      serverOutline, ellipsisVerticalOutline, settingsOutline, powerOutline, pieChartOutline, pencilOutline, closeOutline, statsChartOutline,
      reorderTwoOutline, trashOutline, addOutline, cubeOutline, hardwareChipOutline, hammerOutline, warningOutline, podiumOutline,
      timeOutline, peopleOutline, gitNetworkOutline, checkmark, reorderThreeOutline, personOutline, barChartOutline,
      person, homeOutline, analyticsOutline, radioOutline, trendingUpOutline, documentTextOutline, cashOutline, notificationsOutline, calendarOutline,
      buildOutline, addCircleOutline, createOutline, albumsOutline, layersOutline, cloudUploadOutline, barcodeOutline,
      pricetagOutline, businessOutline, flashOutline, searchOutline, chevronBackOutline, chevronForwardOutline
    });

    const isLogged = localStorage.getItem('isLogged') == 'true' ? true : false
    // Servidor: corriendo en local se usa el backend local salvo que en el login se elija «Servidor remoto»
    // (Render no acepta llamadas desde localhost); desplegado o en el celular siempre el remoto. 2026-12-04
    this.remoteServer = isLocalDev() ? localStorage.getItem('remoteServer') === 'true' : true
    localStorage.setItem('remoteServer', String(this.remoteServer))
    this.api.setUrlRender(this.remoteServer)
    this.ws.setSocketServer(this.remoteServer)
    //console.log(isLogged);
    const rawData = localStorage.getItem("userData");
    try {
      this.user = rawData ? JSON.parse(rawData) : {};
      this.accordeon = permissions.can('dashboards') ? ['dash'] : ['mtto']
    } catch (e) {
      this.user = {};
    }

    this.aiHabilitado = this.ai.habilitado();
    isLogged ? this.username = String(localStorage.getItem('user') || "No user") : "Inicie sesión"
    // Tema general (plantilla + claro/oscuro, por usuario): services/theme.service.ts. 2026-12-04
    this.theme.init();
    this.theme.applyPreferences(this.user?.Preferences);

    isLogged && this.GetDashGroup()
    // Con sesión guardada se entra directo al último tablero (sin login): las notificaciones se registran aquí
    if (isLogged && this.user?.UserId && this.platform.is('capacitor')) this.initPush(this.user.UserId)
    // Equipo de este usuario (auditoría, 2026-12-07)
    if (isLogged) this.clientDevice.report(false)
    // Otras páginas avisan cuando crean tableros (duplicar / importar en monitoring.page)
    window.addEventListener('dashboards:changed', () => this.GetDashGroup());
    // La vista general pide abrir «Nuevo tablero» (o directo «Generar con IA»)
    window.addEventListener('dashboards:new', (e: any) => {
      this.setOpen(true)
      if (e?.detail?.ai) this.openAiDash()
      this.changeDetector.detectChanges()
    });
    // Opciones de un tablero desde la vista general (/dashboards): mismas acciones que el ⋮ del menú
    window.addEventListener('dashboards:action', (e: any) => {
      const { action, dash } = e?.detail || {}
      if (!dash) return
      if (action === 'edit' && this.permissions.can('dashboards', 'edit')) this.editDashGroup(dash)
      else if (action === 'share' && this.permissions.can('dashboards', 'edit')) this.shareDash = dash
      else if (action === 'delete' && this.permissions.canDeleteDashboard()) this.deleteDashGroup(dash.dashboard_group_id)
      this.changeDetector.detectChanges()
    });
    // Rol, permisos, tableros u organizaciones cambiados por un administrador: se aplican sin volver a entrar
    this.session.start();
    window.addEventListener(SESSION_CHANGED, () => this.onSessionChanged());
    this.router.events.subscribe(event => {
      if (event instanceof NavigationEnd) {
        // Tablero compartido por enlace (/dashboard/<uuid>): sin menú ni asistente
        this.sharedView = !!shareTokenFromUrl(event.url);
        this.showMenu = !event.url.includes('login') && !event.url.includes('reset-password') && !event.url.includes('solicitar-acceso') && !this.sharedView;
        if (this.sharedView) { this.aiHabilitado = false; return; }
        this.aiHabilitado = this.ai.habilitado();
        // Y se le pregunta al servidor, que es el que sabe: AI_FLAG puede
        // encenderse DESPUES del login, y userData.Company.Settings se queda
        // con la foto de entonces. refrescar() se limita sola (una peticion
        // cada pocos minutos), asi que esto no es una peticion por pantalla.
        this.ai.refrescar().then((si) => {
          if (si === this.aiHabilitado) return;
          this.aiHabilitado = si;
          this.changeDetector.detectChanges();
        });
        if (this.showMenu) this.refreshAccessRequests();
      }
    });
    window.addEventListener('access-requests:changed', () => this.refreshAccessRequests(true));
    setInterval(() => this.refreshAccessRequests(true), 120000);
    // Encender desde "Agregar widget" no navega: el aviso llega por aqui para
    // que la burbuja aparezca sin recargar ni cambiar de pantalla.
    this.ai.cambio.subscribe((si) => {
      this.aiHabilitado = si;
      this.changeDetector.detectChanges();
    });
    this.initializeApp()
    if (this.platform.is('capacitor')) {
      PushNotifications.requestPermissions().then(async result => {
        if (result.receive === 'granted') {
          // Register with Apple / Google to receive push via APNS/FCM
          PushNotifications.register();
        } else {
          // Show some error
        }
      });
    }
  }

  async initializeApp() {
    this.platform.ready().then(async () => {
      if (this.platform.is('capacitor')) {
        await EdgeToEdge.enable();
        await this.theme.syncSystemBars(); // barras del sistema del color de la pantalla (claro/oscuro)
      }
    });
  }
  private pushReady = false
  initPush(user_id: any) {
    if (this.pushReady) return; // una sola vez: al entrar con sesión guardada ya no se pasa por el login
    this.pushReady = true
    // On success, we should be able to receive notifications
    PushNotifications.addListener('registration',
      async (token: Token) => {
        const info = await Device.getInfo();
        const body = {
          user_id: user_id,
          token: token.value,
          model: info.model
        }
        this.api.PostRequestRender('registerPushToken', body, false).then((response: any) => {
          //console.log(response);
          if (!response.errorsExistFlag) {
            this.changeDetector.detectChanges()
          } else {
            //this.alerts.Info(response.error)
          }
        })
      }
    );

    // Some issue with our setup and push will not work
    PushNotifications.addListener('registrationError',
      (error: any) => {
        console.log(error);
      }
    );

    // Show us the notification payload if the app is open on our device
    PushNotifications.addListener('pushNotificationReceived',
      (notification: PushNotificationSchema) => {
        const data = notification.data;
        // Con la app abierta: los eventos solo avisan (no sacan al usuario de lo que hace); las alertas de paro sí abren su pantalla
        if (data?.route === '/events') {
          this.alerts.Info([notification.title, notification.body].filter(Boolean).join(' — '));
          return;
        }
        if (data?.route) {
          this.router.navigateByUrl(data.route);
        }
        //alert('Push received: ' + JSON.stringify(notification));
      }
    );

    // Method called when tapping on a notification
    PushNotifications.addListener('pushNotificationActionPerformed',
      (notification: ActionPerformed) => {
        const data = notification.notification.data;
        if (data?.route) {
          this.router.navigateByUrl(data.route);
        }
      }
    );
  }
  /** Perfil en modal (2026-12-04): se abre desde el usuario del menú. */
  profileOpen = false
  get userInitials(): string { return initialsOf(this.username) }
  OpenProfile() { this.profileOpen = true; this.changeDetector.detectChanges() }
  CloseProfile() { if (!this.profileOpen) return; this.profileOpen = false; this.changeDetector.detectChanges() }

  LogOut() {//cierra sesión, resetea la ruta y reasiga el nombre de usuario
    // La sesión también se cierra en el servidor (2026-12-07): deja de verse en «Sesiones abiertas»
    if (localStorage.getItem('isLogged') === 'true') this.api.PostRequestRenderQuiet('session/logout', {}).catch(() => { })
    this.profileOpen = false
    this.username = "Inicie sesión"
    localStorage.setItem("isLogged", "false")
    forgetDashboard()
    this.navCtrl.navigateRoot('/login');
    this.permissions.reloadUserData()
    this.changeDetector.detectChanges()
  }

  Reorder(event: Event, state: boolean) {
    event.stopPropagation();//detener la propagación de clicks
    this.editDashOrder = state
    this.changeDetector.detectChanges()
  }

  HandleClick(event: Event) {
    event.stopPropagation(); // Detiene la propagación del click
    event.preventDefault();   // Previene el comportamiento por defecto
  }

  handleReorder(event: CustomEvent<ItemReorderEventDetail>) {
    const from = event.detail.from;
    const to = event.detail.to;
    const movedItem = this.dashboardGroups.splice(from, 1)[0];
    this.dashboardGroups.splice(to, 0, movedItem);
    // Actualizar índices después del reordenamiento
    this.dashboardGroups = this.dashboardGroups.map((item: any, index: any) => ({
      ...item,
      index: index
    }));
    event.detail.complete();
    this.saveDashboardOrder()
  }

  @HostListener('window:resize')
  onMenuResize() {
    this.dashPageSize = pageSizeFor(window.innerHeight);
  }
  /** Grupos visibles en el menú. Al reordenar se muestran todos (sin filtro ni páginas) para mover con los índices reales. */
  get dashView(): Page<any> {
    const all = this.dashboardGroups || [];
    if (this.editDashOrder) return { items: all, page: 0, pages: 1, total: all.length };
    const found = filterByText<any>(all, this.dashSearch, ['group_name', 'organization_name', 'description']);
    return paginate(found, this.dashPage, this.dashPageSize);
  }
  onDashSearch(value: string) {
    this.dashSearch = value || '';
    this.dashPage = 0;
  }
  dashGoPage(event: Event, delta: number) {
    event.stopPropagation();
    this.dashPage = this.dashView.page + delta;
  }
  trackByGroup(index: number, item: any): number {
    return item.dashboard_group_id;
  }
  saveDashboardOrder() {
    const body = this.dashboardGroups.map((group: any) => ({
      dashboard_group_id: group.dashboard_group_id,
      index: group.index
    }));
    //console.log(body);

    this.api.PutRequestRender('dashboardsGroup/order', { items: body }, false).then(response => {
      if (!response.errorsExistFlag) {
        //this.alerts.Success("Dashboard eliminado")
      } else {
        this.alerts.Error("Error al reordenar la lista, intente más tarde.");
      }
    });
  }
  GoToDashboards(dash: any) {//navega hacia los tableros y manda los parámetros necesarios
    this.router.navigate([dashPath(dash.dashboard_group_id)], {
      state: {
        dash: dash
      },
      replaceUrl: true
    });
  }
  setOpen(isOpen: boolean) {//abrir modal para nuevo grupo de tableros
    this.isModalOpen = isOpen
    this.newDashTemplate = ''
    this.newDashStyle = this.currentDashId ? 'current' : 'original'
    this.dashIcon = ''
    this.dashboardGroupData = {
      group_name: "Dashboard " + (Number(this.dashboardGroups.length) + 1),
      description: "",
      organization_id: this.user.Company.Organizations[0].OrganizationId,
      created_by: this.user.UserId,
      isNew: true
    }
  }
  addNewWidgetGroup() {//llamada a la api para crear el grupo de tableros
    this.dashboardGroupData.created_by = this.user.UserId
    this.dashboardGroupData.index = Number(this.dashboardGroups.length) + 1
    this.api.PostRequestRender('dashboardsGroup', this.dashboardGroupData).then(async (response: any) => {
      if (!response.errorsExistFlag) {
        await this.applyNewDashStyle(response?.items?.dashboard_group_id)
        this.alerts.Success("Tablero creado")
        this.isModalOpen = false
        // Con plantilla: se abre el tablero nuevo y él muestra la plantilla para asignar sensores
        const newId = response?.items?.dashboard_group_id
        if (newId) this.router.navigate(['/dashboard', newId], this.newDashTemplate ? { queryParams: { tpl: this.newDashTemplate } } : {})
        this.newDashTemplate = ''
        this.dashboardGroupData = {
          group_name: "",
          description: "",
          organization_id: "",
          created_by: "",
          isNew: true
        }
        this.GetDashGroup()
        this.changeDetector.detectChanges()
      } else {
        this.alerts.Info(response.error)
      }
    })
  }
  /** Cambia solo el icono: se leen los ajustes del tablero y se vuelven a guardar con el icono nuevo. */
  private async saveDashIcon(id: any) {
    const cur: any = await this.api.GetRequestRenderQuiet('dashboardsGroup/' + id + '/settings')
    const settings = cur?.status === 200 && cur.data?.settings ? cur.data.settings : {}
    const res: any = await this.api.PutRequestRenderQuiet('dashboardsGroup/' + id + '/settings', { settings: { ...settings, icon: this.dashIcon } })
    if (!res || res.status !== 200) this.alerts.Info('No se pudo guardar el icono')
  }
  /** Guarda en el tablero recién creado el estilo elegido (copia del tablero abierto o un tema). */
  private async applyNewDashStyle(newId: any) {
    if (!newId || (this.newDashStyle === 'original' && !this.dashIcon)) return
    let settings: any = null
    if (this.newDashStyle === 'current') {
      const res: any = this.currentDashId ? await this.api.GetRequestRenderQuiet('dashboardsGroup/' + this.currentDashId + '/settings') : null
      const s = res?.status === 200 ? res.data?.settings : null
      if (s && (Object.keys(s.style || {}).length || Object.keys(s.styleDark || {}).length || Object.keys(s.appearance || {}).length)) {
        settings = { appearance: s.appearance || {}, style: s.style || {}, styleDark: s.styleDark || {}, view: s.view || {} }
      }
    } else {
      const t = DASHBOARD_THEMES.find(x => x.id === this.newDashStyle)
      if (t) settings = themeSettings(t)
    }
    if (!settings && !this.dashIcon) return
    settings = { ...(settings || {}), icon: this.dashIcon }
    const res: any = await this.api.PutRequestRenderQuiet('dashboardsGroup/' + newId + '/settings', { settings })
    if (!res || res.status !== 200) this.alerts.Info('El tablero se creó, pero no se pudo aplicar el estilo')
  }
  /** La sesión cambió en el servidor (SessionSyncService ya guardó `userData`): menú, tableros y página actual. */
  private onSessionChanged() {
    if (localStorage.getItem('isLogged') !== 'true') return
    this.permissions.reloadUserData()
    this.user = this.permissions.user
    this.aiHabilitado = this.ai.habilitado()
    if (this.permissions.can('dashboards')) this.GetDashGroup()
    else this.dashboardGroups = []
    // Si ya no puede ver el tablero abierto (o ningún tablero), sale a su primera pantalla permitida
    const cur = this.currentDashId
    if (this.router.url.startsWith('/dashboard/') && (!this.permissions.can('dashboards') || (cur && !this.permissions.canSeeDashboard(cur)))) {
      this.navCtrl.navigateRoot(this.permissions.homePath())
    }
    this.alerts.Info('Tu acceso se actualizó', 'Sesión', 4000)
    this.changeDetector.detectChanges()
  }
  dashReloading = false
  /** Botón «Volver a cargar» de la sección Tableros del menú. */
  async ReloadDashboards(ev: Event) {
    ev.stopPropagation()
    if (this.dashReloading) return
    this.dashReloading = true
    const started = Date.now()
    try { await this.GetDashGroup() } finally {
      // el giro se ve al menos un momento, aunque la respuesta sea inmediata
      setTimeout(() => { this.dashReloading = false; this.changeDetector.detectChanges() }, Math.max(0, 500 - (Date.now() - started)))
    }
  }
  GetDashGroup(): Promise<void> | void {//extrae todos los grupos de tableros
    if (this.user?.Company?.Organizations?.length > 0) {
      const orgsIds = this.user.Company.Organizations.map((org: any) => org.OrganizationId).join(',');//IDs separados por coma (,)
      return this.api.GetRequestRender('dashboardsGroup/byOrganizations/?organizations=' + orgsIds, false).then((response: any) => {
        if (response?.items) this.dashboardGroups = this.visibleGroups(response.items)
        else if (!this.dashboardGroups?.length) this.dashboardGroups = []
      })
    } else {
      this.alerts.Error("No hay organizaciones relacionadas con el usuario");
    }
  }
  editDashGroup(dashGroup: any) {
    this.dashboardGroupData = JSON.parse(JSON.stringify(dashGroup))
    this.dashboardGroupData.organization_id = Number(this.dashboardGroupData.organization_id)
    this.dashIcon = dashGroup.icon || ''
    this.isModalOpen = true
    this.dashboardGroupData.isNew = false
  }
  async deleteDashGroup(dashId: any = 0) {
    if (await this.alerts.ShowAlert("¿Deseas eliminar este grupo de tableros?", "Alerta", "Atrás", "Eliminar")) {
      const id = dashId != 0 ? dashId : this.dashboardGroupData.dashboard_group_id
      this.api.DeleteRequestRender('dashboardsGroup/' + id).then((response: any) => {
        if (!response.errorsExistFlag) {
          // desde el modal llegaba dashId = 0: la lista no se actualizaba y el modal quedaba abierto
          const wasOpen = String(this.currentDashId ?? '') === String(id)
          this.dashboardGroups = this.dashboardGroups.filter((dash: any) => dash.dashboard_group_id !== id);
          this.isModalOpen = false
          // El tablero abierto ya no existe: al primero que quede, o a la vista general
          if (wasOpen) {
            const next = this.dashboardGroups[0]
            this.navCtrl.navigateRoot(next ? dashPath(next.dashboard_group_id) : '/dashboards')
          }
          this.changeDetector.detectChanges()
          this.alerts.Success("Grupo de dashboards eliminado");
        } else {
          this.alerts.Info(response.error);
        }
      })
    }
  }
  updateWidgetGroup() {
    const { icon, ...group } = this.dashboardGroupData
    this.api.PutRequestRender('dashboardsGroup/' + group.dashboard_group_id, group).then(async (response: any) => {
      if (response.errorsExistFlag) {
        this.alerts.Info(response.message);
      } else {
        if ((icon || '') !== this.dashIcon) await this.saveDashIcon(group.dashboard_group_id)
        this.alerts.Success("Dashboard actualizado");
        this.dashboardGroupData = {
          group_name: "",
          description: "",
          organization_id: "",
          created_by: "",
          isNew: true
        }
        this.GetDashGroup()
        this.isModalOpen = false
        this.changeDetector.detectChanges()
      }
    })
  }
  SaveLogin(user: any, username: any) {//login
    this.user = user
    this.username = username
    //console.log(this.user);

    const orgsIds = this.user?.Company?.Organizations.map((org: any) => org.OrganizationId).join(',');//IDs separados por coma (,)
    this.api.GetRequestRender('dashboardsGroup/byOrganizations/?organizations=' + orgsIds, false).then((response: any) => {
      if (this.platform.is('capacitor')) {
        this.initPush(user.UserId)
      }
      this.clientDevice.report(true)
      //console.log(response);
      if (!response || response.errorsExistFlag) {
        this.alerts.Info(response?.message || 'Sin conexión con el servidor');
      } else {
        this.permissions.reloadUserData()
        if (!this.permissions.can('dashboards')) {
          this.accordeon = ['mtto']
          this.router.navigate([this.permissions.homePath()]);
        } else {
          this.dashboardGroups = this.visibleGroups(response?.items || [])
          const first = this.dashboardGroups[0];
          if (first) {
            this.router.navigate([dashPath(first.dashboard_group_id)], {
              state: {
                dash: first
              }
            });
          } else {
            this.router.navigate([this.permissions.can('users') ? '/settings/users' : this.permissions.homePath()]);
          }
        }
      }
    })
  }

  /** Solo los tableros del alcance del usuario (el backend ya filtra; esto cubre sesiones viejas). */
  private visibleGroups(items: any[]): any[] {
    learnDashIds(items);
    return (items || []).filter((g: any) => this.permissions.canSeeDashboard(g?.dashboard_group_id));
  }

  async ngOnInit() {
    this.setupEdgeGlow();
    try {
      const response = await this.api.GetRequestRender('userNumber');
      const count = parseInt(response?.items);

      if (count === 0) {
        this.router.navigateByUrl('/setup-page');
      }
    } catch (error) {
      console.log(error);

    }
  }

  protected readonly ToggleMenu = ToggleMenu;

  // ---------------------------------------------------------------- Menú al borde izquierdo
  private menuCtrl = inject(MenuController);

  /** «Ver todos» (menú → Tableros): cierra el menú y abre la vista general. */
  openAllDashboards() {
    this.menuCtrl.close('main');
    this.router.navigateByUrl('/dashboards');
  }
  /** El menú se abrió por pasar el mouse (se cierra al salir de él). */
  hoverOpened = false;
  /** El menú está abierto (o abriéndose): no se muestra el brillo del borde. */
  menuOpen = false;
  private edgeTimer: any = null;
  private leaveTimer: any = null;
  private zone = inject(NgZone);
  private glowEl: HTMLElement | null = null;
  private glowShown = false;
  /** Última posición X del mouse (para no cerrar el menú si el puntero sigue sobre él). */
  private mouseX = -1;
  /** Distancia (px) al borde a la que empieza el brillo y a la que se abre el menú. */
  private static readonly GLOW_FROM = 240;
  private static readonly OPEN_AT = 70;
  /** Apertura del menú (y brillo) al acercar el mouse a la orilla. Desactivada temporalmente (2026-12-03). */
  private static readonly EDGE_HOVER = false;

  /**
   * Con el menú oculto, al acercar el mouse al borde izquierdo aparece un brillo a la altura del
   * puntero que se intensifica al acercarse; a OPEN_AT px se abre el menú. Corre fuera de Angular
   * (mousemove no dispara detección de cambios). Solo en equipos con mouse.
   */
  private setupEdgeGlow() {
    if (!AppComponent.EDGE_HOVER) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    this.zone.runOutsideAngular(() => {
      document.addEventListener('mousemove', (e) => this.onEdgeMove(e), { passive: true });
      document.documentElement.addEventListener('mouseleave', () => { this.setGlow(0); this.edgeLeave(); });
    });
  }

  private onEdgeMove(e: MouseEvent) {
    const x = e.clientX;
    this.mouseX = x;
    if (this.menuOpen || !this.showMenu || x >= AppComponent.GLOW_FROM) {
      this.setGlow(0);
      this.edgeLeave();
      return;
    }
    const k = 1 - x / AppComponent.GLOW_FROM;
    this.setGlow(Math.pow(k, 1.2), e.clientY); // curva: tenue lejos, intenso junto a la orilla
    if (x <= AppComponent.OPEN_AT) this.edgeEnter(); else this.edgeLeave();
  }

  private setGlow(k: number, y?: number) {
    if (k === 0 && !this.glowShown) return;
    if (!this.glowEl?.isConnected) this.glowEl = document.querySelector('.menu-glow');
    if (!this.glowEl) return;
    this.glowShown = k > 0;
    this.glowEl.style.setProperty('--gi', k.toFixed(3));
    if (y != null) this.glowEl.style.setProperty('--gy', `${Math.round(y)}px`);
  }

  /** Mouse junto a la orilla: abre el menú tras una pausa corta (evita aperturas al pasar de largo). */
  edgeEnter() {
    if (this.edgeTimer) return;
    this.edgeTimer = setTimeout(() => this.zone.run(async () => {
      this.edgeTimer = null;
      if (await this.menuCtrl.isOpen('main')) return;
      this.hoverOpened = true;
      this.setGlow(0);
      this.menuCtrl.open('main');
    }), 150);
  }
  edgeLeave() { clearTimeout(this.edgeTimer); this.edgeTimer = null; }
  menuHoverIn() { clearTimeout(this.leaveTimer); }
  /** ion-menu cubre toda la pantalla (incluye el fondo): el mouse sobre el fondo cuenta como salir. */
  menuPointer(e: MouseEvent) {
    const onBackdrop = e.composedPath().some((n: any) => n?.tagName === 'ION-BACKDROP');
    onBackdrop ? this.menuHoverOut() : this.menuHoverIn();
  }
  /** Al salir del menú abierto por hover se cierra (si se abrió con el botón, se queda). */
  menuHoverOut() {
    if (!this.hoverOpened) return;
    clearTimeout(this.leaveTimer);
    this.leaveTimer = setTimeout(() => {
      // no cerrar si hay un menú emergente abierto desde el menú (p. ej. el del usuario)
      if (document.querySelector('ion-popover:not(.overlay-hidden)')) return;
      // al abrirse, el panel entra deslizándose y el mouse pasa un instante por el fondo:
      // solo se cierra si el puntero de verdad quedó fuera del panel
      const panel = document.querySelector('ion-menu')?.shadowRoot?.querySelector('.menu-inner');
      if (panel && this.mouseX >= 0 && this.mouseX <= panel.getBoundingClientRect().right) return;
      this.menuCtrl.close('main');
    }, 350);
  }
}
