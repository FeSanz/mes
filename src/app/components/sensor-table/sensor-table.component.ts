import { requestWidgetPng } from 'src/app/widgets/widget-png';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnInit, Output, inject, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader, IonItemOption, IonItemOptions, IonItemSliding,
  IonTitle, IonSelect, IonSelectOption, IonModal, IonInput, IonText, IonToggle
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmark, ellipsisVertical, moveOutline, pencilOutline, trashOutline } from 'ionicons/icons';
import { NgxColorsModule } from 'ngx-colors';
import { ApiService } from 'src/app/services/api.service';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';

export interface SensorTableData {
  [key: string]: any;
}

@Component({
  selector: 'app-sensor-table',
  templateUrl: './sensor-table.component.html',
  styleUrls: ['./sensor-table.component.scss'],
  standalone: true,
  imports: [FormsModule, CommonModule, NgxColorsModule, IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItemOption, IonItemOptions, IonItemSliding,
    IonItem, IonFab, IonFabButton, IonHeader, IonTitle, IonSelect, IonSelectOption, IonModal, IonInput, IonText, CdkDragHandle, IonToggle],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SensorTableComponent implements OnInit {
  /** Suscripciones de tiempo real; se liberan solas al destruir el widget. */
  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  /** Carga de datos en lote (misma forma de respuesta que los endpoints viejos). */
  private dataSvc = inject(DashboardDataService);
  widgetData: any = {}
  copyWidgetData: any = {}
  isModalOpen = false;
  showChart: boolean = true;
  machines: any = []

  @Input() data: SensorTableData = {};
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
    this.GetSensorValue()
  }
  GetSensorValue() {
    const sensorIDsString = this.widgetData.sensors.map((sensor: any) => sensor.sensor_id).join(',');
    this.dataSvc.latestMany(sensorIDsString.split(',')).then((response: any) => {
      this.widgetData.sensors = this.widgetData.sensors.map((sensor: any) => {
        const apiSensor = response.items.find((item: any) => item.sensor_id === sensor.sensor_id);
        if (apiSensor) {
          return {
            ...sensor,
            sensor_name: apiSensor.sensor_name || sensor.sensor_name,
            value: apiSensor.value,
            date_time: apiSensor.date_time
          };
        }
        return sensor;
      });
      this.startSubscriptions()
    })
  }
  startSubscriptions() {
    this.rt.clear();
    const sensores = this.widgetData.sensors;
    sensores.forEach((sensor: any) => {
      const sensor_id = sensor.sensor_id;
      this.rt.sensor(sensor_id, (data) => {
        sensor.date_time = data.data.time
        sensor.value = data.data.value
      });
    });
  }
  public getRowColor(sensor: any): string {
    const min = Number(sensor.min);
    const max = Number(sensor.max);
    const colorStart = sensor.minColor;
    const colorEnd = sensor.maxColor;
    if (!colorStart || !colorEnd || isNaN(min) || isNaN(max) || max === min) return 'var(--ion-color-medium)';
    const clamp = (num: number, min: number, max: number) => Math.min(Math.max(num, min), max);
    const percent = clamp((Number(sensor.value) - min) / (max - min), 0, 1);

    const hexToRgb = (hex: string) => {
      const bigint = parseInt(hex.replace('#', ''), 16);
      return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
    };
    const rgbToHex = (r: number, g: number, b: number) =>
      '#' + [r, g, b].map((x) => {
        const hex = x.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
      }).join('');

    const start = hexToRgb(colorStart);
    const end = hexToRgb(colorEnd);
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
  getSensorsForMachine(MachineId: number) {
    const machine: any = this.machines.find((m: any) => m.machine_id == MachineId);
    return machine ? machine.sensors : [];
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
  onSensorChange(event: any, sensor: any) {
    const selectedValue = event.detail.value;
    const found = this.getSensorsForMachine(sensor.machine_id).find((s: any) => s.sensor_id == selectedValue)
    sensor.sensor_name = found.sensor_name
  }
  async addNewSensor() {
    this.copyWidgetData.sensors.push({
      machine_id: this.machines[0]?.machine_id,
      sensor_id: this.machines[0]?.sensors?.[0]?.sensor_id,
      sensor_name: "",
      uom: "",
      min: 0,
      max: 100,
      minColor: '#ff8300',
      maxColor: '#198bfd'
    })
  }
  async removeSensor(sensor: any) {
    this.copyWidgetData.sensors = this.copyWidgetData.sensors.filter((se: any) => se !== sensor);
    this.changeDetector.detectChanges()
  }
}
