import { requestWidgetPng } from 'src/app/widgets/widget-png';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, LOCALE_ID, OnInit, Output, inject, DestroyRef } from '@angular/core';
import { WIDGET_LIVE } from 'src/app/widgets/widget-live';
import { FormsModule } from '@angular/forms';
import {
  IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader,
  IonTitle, IonSelect, IonSelectOption, IonModal, IonInput, IonText, IonToggle
} from '@ionic/angular/standalone';
import { NgxColorsModule } from 'ngx-colors';
import { addIcons } from 'ionicons';
import { ellipsisVertical, pencilOutline, trashOutline, checkmark, moveOutline } from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { BehaviorSubject } from 'rxjs';

export interface ProgressBarData {
  [key: string]: any;
}

@Component({
  selector: 'app-progress-bar',
  templateUrl: './progress-bar.component.html',
  styleUrls: ['./progress-bar.component.scss'],
  standalone: true,
  imports: [FormsModule, CommonModule, NgxColorsModule, IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader, IonTitle, IonSelect, IonSelectOption,
    IonModal, IonInput, IonText, CdkDragHandle, IonToggle],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [
    { provide: LOCALE_ID, useValue: 'en-US' }
  ]
})
export class ProgressBarComponent implements OnInit {
  /** Suscripciones de tiempo real; se liberan solas al destruir el widget. */
  live = inject(WIDGET_LIVE, { optional: true });
  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  /** Carga de datos en lote (misma forma de respuesta que los endpoints viejos). */
  private dataSvc = inject(DashboardDataService);
  widgetData: any = {}
  copyWidgetData: any = {}
  isModalOpen = false;
  lastDate: any = ""
  showChart: boolean = true;
  machines: any = []
  private valueSubject = new BehaviorSubject<number>(0);
  public currentValue$ = this.valueSubject.asObservable();
  @Input() data: ProgressBarData = {};
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  /** Editor genérico (Fase 2): si alguien escucha, "Editar" se delega en la página. */
  @Output() edit = new EventEmitter<void>();

  constructor(
    private changeDetector: ChangeDetectorRef,
    private ws: WebSocketService,
    private api: ApiService) {
    addIcons({ moveOutline, ellipsisVertical, pencilOutline, trashOutline, checkmark });
  }

  ngOnInit() {
    this.initializeConfig();
  }
  private initializeConfig() {
    this.widgetData = this.data
    if (!this.widgetData.orientation) this.widgetData.orientation = 'horizontal'
    this.GetSensorValue()
  }
  GetSensorValue() {
    this.dataSvc.latestOne(this.widgetData.sensors[0].sensor_id).then((response: any) => {
      const lastValue = response.items.data[0].value
      this.lastDate = response.items.data[0].time
      this.updateValue(lastValue);
      this.startSubscriptions()
    })
  }
  startSubscriptions() {
    this.rt.clear();
    this.rt.sensor(this.widgetData.sensors[0].sensor_id, (response) => {
      const lastValue = response.data.value
      this.lastDate = response.data.time
      this.updateValue(lastValue);
    });
  }
  private updateValue(value: number) {
    const min = Number(this.widgetData.sensors[0].min);
    const max = Number(this.widgetData.sensors[0].max);
    const clamped = Math.max(min, Math.min(max, value));
    this.valueSubject.next(clamped);
  }
  public getPercentage(): number {
    const min = Number(this.widgetData.sensors[0].min);
    const max = Number(this.widgetData.sensors[0].max);
    const value = this.valueSubject.value;
    const percentage = (value - min) / (max - min);
    return Math.max(0, Math.min(100, percentage * 100));
  }
  public getTargetPercentage(): number | null {
    const target = this.widgetData.sensors[0].target;
    if (target === '' || target === null || target === undefined) return null;
    const min = Number(this.widgetData.sensors[0].min);
    const max = Number(this.widgetData.sensors[0].max);
    const percentage = (Number(target) - min) / (max - min);
    return Math.max(0, Math.min(100, percentage * 100));
  }
  public getInterpolatedColor(): string {
    const value = this.valueSubject.value
    const min = this.widgetData.sensors[0].min
    const max = this.widgetData.sensors[0].max
    const colorStart = this.widgetData.sensors[0].minColor
    const colorEnd = this.widgetData.sensors[0].maxColor
    const clamp = (num: number, min: number, max: number) => Math.min(Math.max(num, min), max);
    const percent = clamp((value - min) / (max - min), 0, 1);

    const hexToRgb = (hex: string) => {
      const bigint = parseInt(hex.replace('#', ''), 16);
      return {
        r: (bigint >> 16) & 255,
        g: (bigint >> 8) & 255,
        b: bigint & 255,
      };
    };
    const rgbToHex = (r: number, g: number, b: number) => {
      return (
        '#' +
        [r, g, b]
          .map((x) => {
            const hex = x.toString(16);
            return hex.length === 1 ? '0' + hex : hex;
          })
          .join('')
      );
    };

    const start = hexToRgb(colorStart);
    const end = hexToRgb(colorEnd);
    if (!start || !end) return '#4A90E2';

    const r = Math.round(start.r + percent * (end.r - start.r));
    const g = Math.round(start.g + percent * (end.g - start.g));
    const b = Math.round(start.b + percent * (end.b - start.b));

    return rgbToHex(r, g, b);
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
        chartType: this.copyWidgetData.chartType,
        orientation: this.copyWidgetData.orientation,
        sensors: this.copyWidgetData.sensors,
      }
    }
    this.showChart = false;
    this.api.PutRequestRender('dashboards/' + this.widgetData.dashboard_id, body).then((response: any) => {
      this.widgetData = JSON.parse(JSON.stringify(this.copyWidgetData))
      this.data = this.widgetData
      this.showChart = true;
      this.initializeConfig()
      this.isModalOpen = false
      this.changeDetector.detectChanges()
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
