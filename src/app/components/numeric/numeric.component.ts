import { requestWidgetPng } from 'src/app/widgets/widget-png';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnInit, Output, inject, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader, IonItemOption, IonItemOptions, IonItemSliding,
  IonTitle, IonSelect, IonSelectOption, IonModal, IonInput, IonToggle
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmark, ellipsisVertical, moveOutline, pencilOutline, trashOutline } from 'ionicons/icons';
import { NgxColorsModule } from 'ngx-colors';
import { ApiService } from 'src/app/services/api.service';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { WidgetTip, WidgetTipDirective, tipTime } from 'src/app/widgets/widget-tip.directive';

export interface NumericData {
  [key: string]: any;
}

@Component({
  selector: 'app-numeric',
  templateUrl: './numeric.component.html',
  styleUrls: ['./numeric.component.scss'],
  standalone: true,
  imports: [WidgetTipDirective, FormsModule, CommonModule, NgxColorsModule, IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItemOption, IonItemOptions, IonItemSliding,
    IonItem, IonFab, IonFabButton, IonHeader, IonTitle, IonSelect, IonSelectOption, IonModal, IonInput, CdkDragHandle, IonToggle],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class NumericComponent implements OnInit {
  /** Suscripciones de tiempo real; se liberan solas al destruir el widget. */
  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  /** Carga de datos en lote (misma forma de respuesta que los endpoints viejos). */
  private dataSvc = inject(DashboardDataService);

  fontFamily: string = 'sans-serif';
  //@Input() fontSize: string = '100px';
  @Input() fontSize: string = '50px';

  widgetData: any = {}
  /** Globos por sensor; se reutiliza el objeto mientras no cambie el dato (no se repinta en cada ciclo). */
  private tips = new Map<any, { key: string; tip: WidgetTip }>();
  tipOf(n: any): WidgetTip | null {
    if (!n) return null;
    const key = [n.sensor_name, n.value, n.uom, n.color, n.date_time].join('|');
    const hit = this.tips.get(n);
    if (hit?.key === key) return hit.tip;
    const tip: WidgetTip = {
      title: n.sensor_name || this.widgetData?.name, color: n.color,
      rows: [['Valor', (n.value ?? '—') + (n.uom ? ' ' + n.uom : '')], ['Lectura', tipTime(n.date_time)]],
    };
    this.tips.set(n, { key, tip });
    return tip;
  }
  /**
   * Tamaño del valor (2026-12-07): el menor entre el elegido (Pequeño/Mediano/Grande), lo que cabe a lo ancho
   * (según los caracteres de todos los valores de la fila) y lo que cabe a lo alto. Unidades del contenedor (cq*).
   */
  fontOf(n: any): string {
    const list: any[] = this.widgetData?.sensors || [];
    const len = (x: any) => String(x?.value ?? '').length + (x?.uom ? String(x.uom).length * 0.55 + 0.4 : 0);
    const chars = Math.max(2, list.reduce((s, x) => s + Math.max(2, len(x)), 0));
    const max = /^\d+(\.\d+)?px$/.test(String(this.widgetData?.size || '')) ? this.widgetData.size : '100px';
    return `min(${max}, calc(165cqw / ${chars.toFixed(1)}), 52cqh)`;
  }
  copyWidgetData: any = {}
  isModalOpen = false;
  lastDate: any = ""
  showChart: boolean = true;
  machines: any = []
  lastValue = 0

  @Input() data: NumericData = {};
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
      /*this.lastValue = response.items.data[0].value
      this.lastDate = response.items.data[0].time
      this.isOn = Number(this.lastValue) < Number(this.widgetData.sensors[0].max) ? false : true*/
      //this.updateCurrentColor();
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
      //console.log(response);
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
  get widgetOnOffTextColor(): string {
    return this.isDarkColor(this.widgetData.sensors[0].maxColor) ? 'white' : 'black';
  }
  getSensorsForMachine(MachineId: number) {
    const machine: any = this.machines.find((m: any) => m.machine_id == MachineId);
    return machine ? machine.sensors : [];
  }
  updateChartDB() {
    //console.log(this.copyWidgetData);
    const body = {
      name: this.copyWidgetData.name,
      user_id: 1,
      color: this.copyWidgetData.color,
      border_flag: this.copyWidgetData.borderFlag,
      updated_by: 1,
      parameters: {
        size: this.copyWidgetData.size,
        widgetType: this.copyWidgetData.widgetType,
        chartType: this.copyWidgetData.chartType,
        sensors: this.copyWidgetData.sensors,
      }
    }
    //console.log(body.parameters.sensors);
    this.showChart = false;
    this.api.PutRequestRender('dashboards/' + this.widgetData.dashboard_id, body).then((response: any) => {
      //console.log(response);
      this.widgetData = JSON.parse(JSON.stringify(this.copyWidgetData))
      this.data = this.widgetData
      this.showChart = true;
      this.initializeConfig()
      this.isModalOpen = false
      this.changeDetector.detectChanges()
    })
  }
  onSensorChange(event: any) {
    const selectedValue = event.detail.value;
    const sensor = this.getSensorsForMachine(this.widgetData.sensors[0].machine_id).find((s: any) => s.sensor_id == selectedValue)
    this.copyWidgetData.sensors[0].sensor_name = sensor.sensor_name
  }
  async addNewSensor() {
    this.copyWidgetData.sensors.push({ color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0'), uom: "" })
  }
  async removeSensor(sensor: any) {
    this.copyWidgetData.sensors = this.copyWidgetData.sensors.filter((se: any) => se !== sensor);
    this.changeDetector.detectChanges()
  }
}
