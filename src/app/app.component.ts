import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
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
  IonToggle,
  IonAvatar,
  IonModal,
  IonInput,
  IonTextarea,
  IonSelect,
  IonSelectOption,
  IonFab,
  IonFabButton,
  IonSplitPane,
  IonRouterLink,
  IonReorder,
  IonReorderGroup,
  ItemReorderEventDetail,
  IonText,
  IonBadge,
} from '@ionic/angular/standalone';

import { NavController } from '@ionic/angular';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from "@angular/router";
import { EdgeToEdge } from '@capawesome/capacitor-android-edge-to-edge-support';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  person, ellipsisVerticalOutline, personOutline, settingsOutline, powerOutline, homeOutline, cubeOutline,
  statsChartOutline, hardwareChipOutline, hammerOutline, warningOutline, timeOutline, peopleOutline, podiumOutline,
  gitNetworkOutline, closeOutline, barChartOutline, pieChartOutline, addOutline, checkmark, pencilOutline, trashOutline,
  reorderThreeOutline, reorderTwoOutline, analyticsOutline, radioOutline, trendingUpOutline, documentTextOutline,
  cashOutline, notificationsOutline, calendarOutline, buildOutline, addCircleOutline, createOutline, albumsOutline,
  layersOutline, cloudUploadOutline, barcodeOutline, pricetagOutline, businessOutline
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
import { ConfirmDialog } from "primeng/confirmdialog";
import { Device } from '@capacitor/device';
@Component({
  selector: 'app-root',
  styleUrls: ['app.component.scss'],
  templateUrl: 'app.component.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [IonApp, RouterLink, IonMenu, IonToolbar, IonHeader, IonTitle, IonItem, IonIcon, IonLabel,
    IonButtons, IonButton, IonPopover, IonContent, IonList, IonMenuToggle, IonAccordionGroup, IonSplitPane, IonReorder, IonReorderGroup,
    IonAccordion, IonFooter, IonNote, RouterLinkActive, IonRouterOutlet, IonToggle, FormsModule, CommonModule, IonAvatar, IonModal, IonInput, IonTextarea, IonText, IonSelect, IonSelectOption, IonFab, IonFabButton, IonRouterLink, Toast, ConfirmDialog, IonBadge, AiChatComponent]
})
export class AppComponent implements OnInit {
  darkMode = false
  remoteServer = true
  username = "Inicie sesión"
  dashboardGroups: any = []
  dashboardGroupData: any = {
    group_name: "",
    description: "",
    organization_id: "",
    created_by: "",
    isNew: true
  }
  accordeon = ['dash']
  isModalOpen = false
  user: any = {}
  showMenu = false;
  // Interruptor por compañia del asistente IA (mes_settings -> AI_FLAG).
  // Se recalcula al navegar, que es cuando puede haber cambiado la sesion.
  aiHabilitado = false;
  editDashOrder = false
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
  ) {
    addIcons({
      ellipsisVerticalOutline, settingsOutline, powerOutline, pieChartOutline, pencilOutline, closeOutline, statsChartOutline,
      reorderTwoOutline, trashOutline, addOutline, cubeOutline, hardwareChipOutline, hammerOutline, warningOutline, podiumOutline,
      timeOutline, peopleOutline, gitNetworkOutline, checkmark, reorderThreeOutline, personOutline, barChartOutline,
      person, homeOutline, analyticsOutline, radioOutline, trendingUpOutline, documentTextOutline, cashOutline, notificationsOutline, calendarOutline,
      buildOutline, addCircleOutline, createOutline, albumsOutline, layersOutline, cloudUploadOutline, barcodeOutline,
      pricetagOutline, businessOutline
    });

    const isLogged = localStorage.getItem('isLogged') == 'true' ? true : false
    this.remoteServer = localStorage.getItem('remoteServer') == 'false' ? false : true
    //console.log(isLogged);
    const rawData = localStorage.getItem("userData");
    try {
      this.user = rawData ? JSON.parse(rawData) : {};
      this.accordeon = permissions.isAndon() ? ['mtto'] : ['dash']
    } catch (e) {
      this.user = {};
    }

    this.aiHabilitado = this.ai.habilitado();
    isLogged ? this.username = String(localStorage.getItem('user') || "No user") : "Inicie sesión"
    const theme = localStorage.getItem('theme');

    if (theme == null) {
      const prefersDark = window.matchMedia('(prefers-color-scheme: light)');
      this.darkMode = prefersDark.matches;
      this.ApplyTheme(this.darkMode);
    } else {
      this.darkMode = theme == 'true' ? true : false;
      this.ApplyTheme(this.darkMode);
    }

    isLogged && this.GetDashGroup()
    this.router.events.subscribe(event => {
      if (event instanceof NavigationEnd) {
        this.showMenu = !event.url.includes('login');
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
      }
    });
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
        await EdgeToEdge.setBackgroundColor({ color: '#0054e9' }); // barra de estado + navegación
        await StatusBar.setStyle({ style: Style.Light }); // iconos claros
      }
    });
  }
  initPush(user_id: any) {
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
  ChangeColorMode() {
    this.ApplyTheme(this.darkMode);
    localStorage.setItem('theme', String(this.darkMode));
  }
  ChangeServerMode() {
    localStorage.setItem('remoteServer', String(this.remoteServer));
    this.api.setUrlRender(this.remoteServer)
    this.ws.setSocketServer(this.remoteServer)
  }

  ApplyTheme(isDark: boolean) {
    document.body.classList.toggle('dark', isDark);
    // Para PrimeNG
    const element = document.querySelector('html');
    element?.classList.toggle('my-app-dark', isDark);
  }

  LogOut() {//cierra sesión, resetea la ruta y reasiga el nombre de usuario
    this.username = "Inicie sesión"
    localStorage.setItem("isLogged", "false")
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
    this.router.navigate(['/monitoring/' + dash.dashboard_group_id], {
      state: {
        dash: dash
      },
      replaceUrl: true
    });
  }
  setOpen(isOpen: boolean) {//abrir modal para nuevo grupo de tableros
    this.isModalOpen = isOpen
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
    this.api.PostRequestRender('dashboardsGroup', this.dashboardGroupData).then((response: any) => {
      if (!response.errorsExistFlag) {
        this.alerts.Success("Dashboard creado")
        this.isModalOpen = false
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
  GetDashGroup() {//extrae todos los grupos de tableros
    if (this.user?.Company?.Organizations?.length > 0) {
      const orgsIds = this.user.Company.Organizations.map((org: any) => org.OrganizationId).join(',');//IDs separados por coma (,)
      this.api.GetRequestRender('dashboardsGroup/byOrganizations/?organizations=' + orgsIds, false).then((response: any) => {
        this.dashboardGroups = response.items
      })
    } else {
      this.alerts.Error("No hay organizaciones relacionadas con el usuario");
    }
  }
  editDashGroup(dashGroup: any) {
    this.dashboardGroupData = JSON.parse(JSON.stringify(dashGroup))
    this.dashboardGroupData.organization_id = Number(this.dashboardGroupData.organization_id)
    this.isModalOpen = true
    this.dashboardGroupData.isNew = false
  }
  async deleteDashGroup(dashId: any = 0) {
    if (await this.alerts.ShowAlert("¿Deseas eliminar este grupo de tableros?", "Alerta", "Atrás", "Eliminar")) {
      this.api.DeleteRequestRender('dashboardsGroup/' + (dashId != 0 ? dashId : this.dashboardGroupData.dashboard_group_id)).then((response: any) => {
        if (!response.errorsExistFlag) {
          this.dashboardGroups = this.dashboardGroups.filter((dash: any) => dash.dashboard_group_id !== dashId);
          this.changeDetector.detectChanges()
          this.alerts.Success("Grupo de dashboards eliminado");
        } else {
          this.alerts.Info(response.error);
        }
      })
    }
  }
  updateWidgetGroup() {
    this.api.PutRequestRender('dashboardsGroup/' + this.dashboardGroupData.dashboard_group_id, this.dashboardGroupData).then((response: any) => {
      if (response.errorsExistFlag) {
        this.alerts.Info(response.message);
      } else {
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
      //console.log(response);
      if (response.errorsExistFlag) {
        this.alerts.Info(response.message);
      } else {
        this.permissions.reloadUserData()
        if (this.permissions.isAndon()) {
          this.accordeon = ['mtto']
          this.router.navigate(['/alerts']);
        } else {
          this.dashboardGroups = response.items
          //console.log(response.items);
          if (response.items[0]) {
            this.router.navigate(['/monitoring/' + response.items[0].dashboard_group_id], {
              state: {
                dash: response.items[0]
              }
            });
          } else {
            this.router.navigate(['/settings/users'], {
              state: {
                dash: response.items[0]
              }
            });
          }
        }
      }
    })
  }

  async ngOnInit() {
    try {
      const response = await this.api.GetRequestRender('userNumber');
      const count = parseInt(response.items);

      if (count === 0) {
        this.router.navigateByUrl('/setup-page');
      }
    } catch (error) {
      console.log(error);

    }
  }

  protected readonly ToggleMenu = ToggleMenu;
}
