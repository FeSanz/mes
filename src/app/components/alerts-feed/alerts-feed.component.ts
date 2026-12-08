import { requestWidgetPng } from 'src/app/widgets/widget-png';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnDestroy, OnInit, Output, inject } from '@angular/core';
import { WIDGET_LIVE } from 'src/app/widgets/widget-live';
import { FormsModule } from '@angular/forms';
import {
  IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader,
  IonTitle, IonModal, IonInput, IonText, IonToggle, IonLabel
} from '@ionic/angular/standalone';
import { NgxColorsModule } from 'ngx-colors';
import { addIcons } from 'ionicons';
import { ellipsisVertical, pencilOutline, trashOutline, checkmark, moveOutline, hourglassOutline, warningOutline, timeOutline, hammerOutline, checkmarkOutline } from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { WebSocketService } from 'src/app/services/web-socket.service';

export interface AlertsFeedData {
  [key: string]: any;
}

const STATUS_META: { [key: string]: { label: string; color: string; icon: string } } = {
  open: { label: 'Pendiente', color: 'warning', icon: 'hourglass-outline' },
  attending: { label: 'Atender', color: 'danger', icon: 'warning-outline' },
  assigned: { label: 'En espera', color: 'tertiary', icon: 'time-outline' },
  in_progress: { label: 'Reparando', color: 'tertiary', icon: 'hammer-outline' },
  completed: { label: 'Finalizada', color: 'success', icon: 'checkmark-outline' }
};

const AREA_COLOR: { [key: string]: string } = {
  'Mantenimiento': 'danger',
  'Almacén': 'primary',
  'Producción': 'success',
  'Calidad': 'warning'
};

@Component({
  selector: 'app-alerts-feed',
  templateUrl: './alerts-feed.component.html',
  styleUrls: ['./alerts-feed.component.scss'],
  standalone: true,
  imports: [FormsModule, CommonModule, NgxColorsModule, IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader, IonTitle, IonModal, IonInput, IonText, IonLabel, CdkDragHandle, IonToggle],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class AlertsFeedComponent implements OnInit, OnDestroy {
  widgetData: any = {}
  copyWidgetData: any = {}
  isModalOpen = false;
  items: any[] = []
  /** Reloj del widget: avanza 1 vez por segundo (evita NG0100 al calcular el tiempo transcurrido con new Date() en el template). */
  now = Date.now();
  statusOptions = [
    { value: 'open', label: 'Pendiente' },
    { value: 'attending', label: 'Atender' },
    { value: 'assigned', label: 'En espera' },
    { value: 'in_progress', label: 'Reparando' },
    { value: 'completed', label: 'Finalizada' }
  ];
  private wsSub: { ws: WebSocket, unsubscribe: () => void } | null = null;
  private timer: any;

  @Input() data: AlertsFeedData = {};
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  /** Editor genérico (Fase 2): si alguien escucha, "Editar" se delega en la página. */
  @Output() edit = new EventEmitter<void>();

  /** Pausa propia del widget (la pone el host). */
  live = inject(WIDGET_LIVE, { optional: true });

  constructor(
    private changeDetector: ChangeDetectorRef,
    private ws: WebSocketService,
    private api: ApiService) {
    addIcons({ moveOutline, ellipsisVertical, pencilOutline, trashOutline, checkmark, hourglassOutline, warningOutline, timeOutline, hammerOutline, checkmarkOutline });
  }

  ngOnInit() {
    this.initializeConfig();
    this.timer = setInterval(() => {
      if (document.hidden) return;   // oculta: nada que mostrar
      this.now = Date.now();
      this.changeDetector.detectChanges();
    }, 1000);
  }
  ngOnDestroy() {
    if (this.timer) clearInterval(this.timer);
    if (this.wsSub) {
      this.wsSub.unsubscribe();
      this.wsSub = null;
    }
  }
  private initializeConfig() {
    this.widgetData = this.data
    if (!this.widgetData.statuses || !this.widgetData.statuses.length) {
      this.widgetData.statuses = ['open', 'attending', 'assigned', 'in_progress']
    }
    if (!this.widgetData.limit) this.widgetData.limit = 8
    this.GetAlerts()
    this.startSubscription()
  }
  GetAlerts() {
    const orgsIds = this.widgetData.organization_id;
    const wantsCompleted = this.widgetData.statuses.includes('completed');
    const wantsPending = this.widgetData.statuses.some((s: string) => s !== 'completed');

    const pendingPromise = wantsPending
      ? this.api.GetRequestRender(`alertsByOrganizations/pendings?organizations=${orgsIds}`, false)
      : Promise.resolve({ items: [] });
    const finalicedPromise = wantsCompleted
      ? this.api.GetRequestRender(`alertsByOrganizations/finaliced?organizations=${orgsIds}`, false)
      : Promise.resolve({ items: [] });

    Promise.all([pendingPromise, finalicedPromise]).then(([pendingRes, finalicedRes]: any[]) => {
      const pending = (pendingRes?.items || []).filter((a: any) => this.widgetData.statuses.includes(a.status));
      const finaliced = (finalicedRes?.items || []);
      const merged = [...pending, ...finaliced].sort((a, b) => {
        const dateA = new Date(a.repair_time || a.response_time || a.start_date).getTime();
        const dateB = new Date(b.repair_time || b.response_time || b.start_date).getTime();
        return dateB - dateA;
      });
      this.items = merged.slice(0, this.widgetData.limit);
      this.changeDetector.detectChanges();
    }).catch(err => console.log(err));
  }
  startSubscription() {
    if (this.wsSub) {
      this.wsSub.unsubscribe();
      this.wsSub = null;
    }
    this.ws.SuscribeById(
      { organization_id: this.widgetData.organization_id },
      "alerts",
      (response) => {
        response.name = response.failure_name;
        if (response.action == 'new') {
          if (this.widgetData.statuses.includes(response.status)) {
            this.items = [response, ...this.items].slice(0, this.widgetData.limit);
            this.changeDetector.detectChanges();
          }
        } else if (response.action == 'update' || response.action == 'delete') {
          this.GetAlerts();
        }
      }
    , this.live).then((sub) => {
      this.wsSub = sub;
    }).catch(err => console.log(err));
  }
  getStatusMeta(status: string) {
    return STATUS_META[status] || { label: status || '-', color: 'medium', icon: 'ellipse-outline' };
  }
  getAreaColor(area: string): string {
    return AREA_COLOR[area] || 'medium';
  }
  getElapsed(item: any): string {
    const start = new Date(item.start_date);
    const end = item.status == 'completed' && item.repair_time ? new Date(item.repair_time) : new Date(this.now);
    const diffMs = Math.max(0, end.getTime() - start.getTime());

    const totalSeconds = Math.floor(diffMs / 1000);
    const seconds = totalSeconds % 60;
    const totalMinutes = Math.floor(totalSeconds / 60);
    const minutes = totalMinutes % 60;
    const hours = Math.floor(totalMinutes / 60);
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  /** Imagen PNG de este widget. */
  downloadPng() { requestWidgetPng({ id: this.data?.['dashboard_id'] }); }

  deleteChart() {
    this.remove.emit(this.widgetData.id);
  }
  duplicateChart() {
    this.duplicate.emit(this.widgetData.id);
  }
  editChart() {
    if (this.edit.observed) { this.edit.emit(); return; }
    this.copyWidgetData = JSON.parse(JSON.stringify(this.widgetData))
    this.isModalOpen = true;
  }
  toggleStatus(status: string) {
    const idx = this.copyWidgetData.statuses.indexOf(status);
    if (idx >= 0) this.copyWidgetData.statuses.splice(idx, 1);
    else this.copyWidgetData.statuses.push(status);
  }
  updateChartDB() {
    const body = {
      name: this.copyWidgetData.name,
      user_id: 1,
      color: this.copyWidgetData.color,
      border_flag: this.copyWidgetData.borderFlag,
      updated_by: 1,
      parameters: {
        widgetType: this.copyWidgetData.widgetType,
        statuses: this.copyWidgetData.statuses,
        limit: this.copyWidgetData.limit
      }
    }
    this.api.PutRequestRender('dashboards/' + this.widgetData.dashboard_id, body).then((response: any) => {
      this.widgetData = JSON.parse(JSON.stringify(this.copyWidgetData))
      this.data = this.widgetData
      this.initializeConfig()
      this.isModalOpen = false
      this.changeDetector.detectChanges()
    })
  }
  isDarkColor(hexColor: string): boolean {
    const hex = hexColor.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luma < 128;
  }
  get widgetTextColor(): string {
    return this.isDarkColor(this.widgetData.color) ? 'white' : 'black';
  }
}
