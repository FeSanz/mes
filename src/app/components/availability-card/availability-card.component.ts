import { requestWidgetPng } from 'src/app/widgets/widget-png';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnDestroy, OnInit, Output, inject } from '@angular/core';
import { WIDGET_LIVE } from 'src/app/widgets/widget-live';
import { FormsModule } from '@angular/forms';
import {
  IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader,
  IonTitle, IonSelect, IonSelectOption, IonModal, IonInput, IonText, IonToggle, IonLabel
} from '@ionic/angular/standalone';
import { NgxColorsModule } from 'ngx-colors';
import { addIcons } from 'ionicons';
import { ellipsisVertical, pencilOutline, trashOutline, checkmark, moveOutline } from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { WebSocketService } from 'src/app/services/web-socket.service';

export interface AvailabilityCardData {
  [key: string]: any;
}

const RADIUS = 50;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

@Component({
  selector: 'app-availability-card',
  templateUrl: './availability-card.component.html',
  styleUrls: ['./availability-card.component.scss'],
  standalone: true,
  imports: [FormsModule, CommonModule, NgxColorsModule, IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader, IonTitle, IonSelect, IonSelectOption,
    IonModal, IonInput, IonText, IonLabel, CdkDragHandle, IonToggle],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class AvailabilityCardComponent implements OnInit, OnDestroy {
  widgetData: any = {}
  copyWidgetData: any = {}
  isModalOpen = false;
  machines: any[] = []
  availability = 100;
  uptimeMs = 0;
  downtimeMs = 0;
  failureCount = 0;
  readonly circumference = CIRCUMFERENCE;
  private wsSub: { ws: WebSocket, unsubscribe: () => void } | null = null;
  private timer: any;

  @Input() data: AvailabilityCardData = {};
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
    addIcons({ moveOutline, ellipsisVertical, pencilOutline, trashOutline, checkmark });
  }

  ngOnInit() {
    this.initializeConfig();
    this.timer = setInterval(() => {
      if (document.hidden) return;   // oculta: nada que mostrar
      this.compute();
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
    if (!this.widgetData.windowRange) this.widgetData.windowRange = 'today'
    this.GetAlerts()
    this.startSubscription()
  }
  GetAlerts() {
    const orgsIds = this.widgetData.organization_id;
    Promise.all([
      this.api.GetRequestRender(`alertsByOrganizations/pendings?organizations=${orgsIds}`, false),
      this.api.GetRequestRender(`alertsByOrganizations/finaliced?organizations=${orgsIds}`, false)
    ]).then(([pendingRes, finalicedRes]: any[]) => {
      const all = [...(pendingRes?.items || []), ...(finalicedRes?.items || [])];
      this.machineAlerts = all.filter((a: any) => a.machine_id == this.widgetData.machine_id);
      this.compute();
      this.changeDetector.detectChanges();
    }).catch(err => console.log(err));
  }
  private machineAlerts: any[] = [];
  private compute() {
    const { start, end } = this.getDateRangeFromOption(this.widgetData.windowRange);
    const windowMs = end.getTime() - start.getTime();
    let downtime = 0;
    let count = 0;
    this.machineAlerts.forEach((a: any) => {
      const alertStart = new Date(a.start_date).getTime();
      const alertEnd = a.repair_time ? new Date(a.repair_time).getTime() : Date.now();
      const overlapStart = Math.max(alertStart, start.getTime());
      const overlapEnd = Math.min(alertEnd, end.getTime());
      if (overlapEnd > overlapStart) {
        downtime += (overlapEnd - overlapStart);
        count++;
      }
    });
    this.downtimeMs = Math.min(downtime, windowMs);
    this.uptimeMs = Math.max(0, windowMs - this.downtimeMs);
    this.failureCount = count;
    this.availability = windowMs > 0 ? (this.uptimeMs / windowMs) * 100 : 100;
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
        if (response.machine_id == this.widgetData.machine_id) {
          this.GetAlerts();
        }
      }
    , this.live).then((sub) => {
      this.wsSub = sub;
    }).catch(err => console.log(err));
  }
  get ringColor(): string {
    if (this.availability >= 90) return 'success';
    if (this.availability >= 70) return 'warning';
    return 'danger';
  }
  getDashOffset(): number {
    return this.circumference - (Math.min(100, Math.max(0, this.availability)) / 100) * this.circumference;
  }
  formatDuration(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const seconds = totalSeconds % 60;
    const totalMinutes = Math.floor(totalSeconds / 60);
    const minutes = totalMinutes % 60;
    const hours = Math.floor(totalMinutes / 60);
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  getDateRangeFromOption(option: string): { start: Date; end: Date } {
    const now = new Date();
    const end = new Date();
    let start: Date;
    switch (option) {
      case 'today':
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'last24h':
        start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case 'last7days':
        start = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
        start.setHours(0, 0, 0, 0);
        break;
      case 'thisMonth':
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      default:
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    return { start, end };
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
    this.api.GetRequestRender('machinesByOrganizations?organizations=' + this.widgetData.organization_id, false).then((response: any) => {
      this.machines = response.items
      this.isModalOpen = true;
      this.changeDetector.detectChanges()
    })
  }
  onMachineChange(event: any) {
    const selected = this.machines.find((m: any) => m.machine_id == event.detail.value);
    if (selected) this.copyWidgetData.machine_name = selected.machine_name;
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
        machine_id: this.copyWidgetData.machine_id,
        machine_name: this.copyWidgetData.machine_name,
        windowRange: this.copyWidgetData.windowRange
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
