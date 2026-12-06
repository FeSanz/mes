import { requestWidgetPng } from 'src/app/widgets/widget-png';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnDestroy, OnInit, Output, inject, DestroyRef } from '@angular/core';
import { WIDGET_LIVE } from 'src/app/widgets/widget-live';
import { FormsModule } from '@angular/forms';
import {
  IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader,
  IonTitle, IonSelect, IonSelectOption, IonModal, IonInput, IonText, IonToggle
} from '@ionic/angular/standalone';
import { NgxColorsModule } from 'ngx-colors';
import { addIcons } from 'ionicons';
import { ellipsisVertical, pencilOutline, trashOutline, checkmark, moveOutline, arrowUpOutline, arrowDownOutline, removeOutline } from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';

export interface SparklineData {
  [key: string]: any;
}

const MAX_POINTS = 60;

@Component({
  selector: 'app-sparkline',
  templateUrl: './sparkline.component.html',
  styleUrls: ['./sparkline.component.scss'],
  standalone: true,
  imports: [FormsModule, CommonModule, NgxColorsModule, IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader, IonTitle, IonSelect, IonSelectOption,
    IonModal, IonInput, IonText, CdkDragHandle, IonToggle],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SparklineComponent implements OnInit, OnDestroy {
  /** Suscripciones de tiempo real; se liberan solas al destruir el widget. */
  live = inject(WIDGET_LIVE, { optional: true });
  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  /** Carga de datos en lote (misma forma de respuesta que los endpoints viejos). */
  private dataSvc = inject(DashboardDataService);
  widgetData: any = {}
  copyWidgetData: any = {}
  isModalOpen = false;
  machines: any = []
  history: { value: number, time: string }[] = []
  lastDate: any = ""

  @Input() data: SparklineData = {};
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  /** Editor genérico (Fase 2): si alguien escucha, "Editar" se delega en la página. */
  @Output() edit = new EventEmitter<void>();

  constructor(
    private changeDetector: ChangeDetectorRef,
    private ws: WebSocketService,
    private api: ApiService) {
    addIcons({ moveOutline, ellipsisVertical, pencilOutline, trashOutline, checkmark, arrowUpOutline, arrowDownOutline, removeOutline });
  }

  ngOnInit() {
    this.initializeConfig();
  }
  ngOnDestroy() {
    this.rt.clear();
  }
  private initializeConfig() {
    this.widgetData = this.data
    if (!this.widgetData.dateRange) this.widgetData.dateRange = 'last1h'
    this.loadHistory()
  }
  loadHistory() {
    const { start, end } = this.getDateRangeFromOption(this.widgetData.dateRange);
    this.dataSvc.series([this.widgetData.sensors[0].sensor_id], start.toISOString(), end.toISOString()).then((response: any) => {
      const points = response.items?.[0]?.data || [];
      this.history = points.slice(-MAX_POINTS).map((p: any) => ({ value: Number(p.value), time: p.time }));
      if (this.history.length) this.lastDate = this.history[this.history.length - 1].time;
      this.changeDetector.detectChanges();
      this.startSubscriptions();
    })
  }
  startSubscriptions() {
    this.rt.clear();
    this.rt.sensor(this.widgetData.sensors[0].sensor_id, (response) => {
      this.history = [...this.history, { value: Number(response.data.value), time: response.data.time }].slice(-MAX_POINTS);
      this.lastDate = response.data.time;
      this.changeDetector.detectChanges();
    });
  }
  get currentValue(): number {
    return this.history.length ? this.history[this.history.length - 1].value : 0;
  }
  get trend(): 'up' | 'down' | 'flat' {
    if (this.history.length < 2) return 'flat';
    const first = this.history[0].value;
    const last = this.history[this.history.length - 1].value;
    if (last > first) return 'up';
    if (last < first) return 'down';
    return 'flat';
  }
  get trendIcon(): string {
    return this.trend == 'up' ? 'arrow-up-outline' : this.trend == 'down' ? 'arrow-down-outline' : 'remove-outline';
  }
  get trendColor(): string {
    return this.trend == 'up' ? 'success' : this.trend == 'down' ? 'danger' : 'medium';
  }
  getPolylinePoints(): string {
    if (!this.history.length) return '';
    const values = this.history.map(h => h.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const stepX = this.history.length > 1 ? 100 / (this.history.length - 1) : 0;
    return this.history.map((h, i) => {
      const x = i * stepX;
      const y = 28 - ((h.value - min) / range) * 26;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    }).join(' ');
  }
  getAreaPoints(): string {
    const line = this.getPolylinePoints();
    if (!line) return '';
    return `0,30 ${line} 100,30`;
  }
  getDateRangeFromOption(option: string): { start: Date; end: Date } {
    const now = new Date();
    const end = new Date();
    let start: Date;
    switch (option) {
      case 'last1h':
        start = new Date(now.getTime() - 1 * 60 * 60 * 1000);
        break;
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
      default:
        start = new Date(now.getTime() - 1 * 60 * 60 * 1000);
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
    this.dataSvc.catalog(this.widgetData.organization_id).then((response: any) => {
      this.machines = response.items
      this.isModalOpen = true;
      this.changeDetector.detectChanges()
    })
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
        sensors: this.copyWidgetData.sensors,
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
  changeDateRange(event: any) {
    const selectedValue = event.detail.value;
    this.widgetData.dateRange = selectedValue;
    this.api.PutRequestRender('dashboards/dateRange', { dateRange: selectedValue, dashboard_id: this.widgetData.dashboard_id }, false).then(() => {
      this.loadHistory();
    })
  }
  getSensorsForMachine(MachineId: number) {
    const machine: any = this.machines.find((m: any) => m.machine_id == MachineId);
    return machine ? machine.sensors : [];
  }
  onSensorChange(event: any) {
    const selectedValue = event.detail.value;
    const sensor = this.getSensorsForMachine(this.copyWidgetData.sensors[0].machine_id).find((s: any) => s.sensor_id == selectedValue)
    this.copyWidgetData.sensors[0].sensor_name = sensor.sensor_name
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
