import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonMenuButton, IonIcon, IonFab, IonFabButton, IonItem, IonButton, IonSelectOption, IonAccordion, IonAccordionGroup,
  IonText, IonModal, IonInput, IonSelect, IonLoading, IonRippleEffect, IonToggle
} from '@ionic/angular/standalone';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { AiService } from 'src/app/services/ai.service';
import { ChartsComponent } from 'src/app/components/charts/charts.component';
import { NgxColorsModule } from 'ngx-colors';
import { GaugeComponent } from 'src/app/components/gauge/gauge.component';
import { HeatmapComponent } from 'src/app/components/heatmap/heatmap.component';
import { WaterTankComponent } from 'src/app/components/watertank/watertank.component';
import { CounterComponent } from 'src/app/components/counter/counter.component';
import { ThermometerComponent } from 'src/app/components/thermometer/thermometer.component';
import { OnoffComponent } from 'src/app/components/onoff/onoff.component';
import { addIcons } from 'ionicons';
import { addCircleOutline, addOutline, checkmark, contractOutline, expandOutline, menuOutline, trashOutline, pencilOutline, duplicateOutline } from 'ionicons/icons';
import { ActivatedRoute, Router } from '@angular/router';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { PermissionsService } from 'src/app/services/permissions.service';
import { ResizeEvent, ResizableModule } from 'angular-resizable-element';
import { NumericComponent } from 'src/app/components/numeric/numeric.component';
import { ProgressBarComponent } from 'src/app/components/progress-bar/progress-bar.component';
import { SensorTableComponent } from 'src/app/components/sensor-table/sensor-table.component';
import { AlertsFeedComponent } from 'src/app/components/alerts-feed/alerts-feed.component';
import { SparklineComponent } from 'src/app/components/sparkline/sparkline.component';
import { AvailabilityCardComponent } from 'src/app/components/availability-card/availability-card.component';
import { PlantMapComponent } from 'src/app/components/plant-map/plant-map.component';
import { ToggleMenu } from 'src/app/models/design';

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
  imports: [CommonModule, FormsModule, GaugeComponent, ChartsComponent, HeatmapComponent, CounterComponent, NumericComponent, ThermometerComponent, OnoffComponent, WaterTankComponent, ProgressBarComponent, SensorTableComponent, AlertsFeedComponent, SparklineComponent, AvailabilityCardComponent, PlantMapComponent, NgxColorsModule,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonMenuButton, IonIcon, IonFab, IonFabButton, IonAccordion, IonAccordionGroup,
    IonItem, IonButton, IonSelectOption, IonText, IonModal, IonInput, IonSelect, IonLoading, DragDropModule, ResizableModule, IonRippleEffect, IonToggle]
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
  widgets: any = []
  machines: any = []
  dashboardData: any = {
    group_name: "",
    organization_name: ""
  }
  shouldRefresh = false;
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
    private changeDetector: ChangeDetectorRef) {
    addIcons({ menuOutline, pencilOutline, addCircleOutline, trashOutline, checkmark, addOutline, contractOutline, expandOutline, duplicateOutline });
    this.user = JSON.parse(String(localStorage.getItem("userData")))
    const nav = this.router.getCurrentNavigation();
    const state: any = nav?.extras?.state;

    this.id = this.route.snapshot.paramMap.get('groupId');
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
  ionViewDidEnter() {
    this.GetDasboards()
  }
  GetDasboards() {
    this.api.GetRequestRender('dashboards/group/' + this.id + '?user_id=' + this.user.UserId, false).then((response: any) => {
      if (response.errorsExistFlag === true) {
        this.api.LogOut()
        return
      }
      this.dashboardData = response.dashboardData
      this.widgets = response.items.map((item: any, index: number) => ({
        index: index,
        id: item.dashboard_id,
        name: item.name,
        colSize: item.col_size || 4,
        previewWidth: undefined,
        colSizePreview: undefined,
        jsonParams: {
          ...item.parameters,
          dateRange: item.date_range,
          borderFlag: item.border_flag,
          dashboard_id: item.dashboard_id,
          organization_id: item.organization_id,
          name: item.name,
          color: item.color,
        }
      }));
      setTimeout(() => {
        this.simulateResizeForAllWidgets();
      }, 100);
      this.changeDetector.detectChanges()
      this.api.GetRequestRender('machinesAndSensorsByOrganizations?organizations=' + this.dashboardData.organization_id, false).then((response: any) => {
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
  async duplicateWidget(id: number) {
    if (await this.alerts.ShowAlert("¿Deseas duplicar este dashboard?", "Alerta", "Cancelar", "Duplicar")) {
      this.api.PostRequestRender('dashboardsDuplicate/' + id, {}).then((response: any) => {
        if (!response.existError) {
          this.widgets.push(response.items);
          this.changeDetector.detectChanges();
          this.alerts.Success("Dashboard duplicado con éxito");
          this.GetDasboards()
        } else {
          this.alerts.Error(response.message || "Error al duplicar");
        }
      }).catch(error => {
        console.error('Error:', error);
        this.alerts.Error("Error de conexión");
      });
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
  enterFullScreen() {
    const el = document.documentElement;
    this.isFullscreen = true;

    if (el.requestFullscreen) el.requestFullscreen();
    else if ((el as any).webkitRequestFullscreen) (el as any).webkitRequestFullscreen();
    else if ((el as any).mozRequestFullScreen) (el as any).mozRequestFullScreen();
    else if ((el as any).msRequestFullscreen) (el as any).msRequestFullscreen();
  }
  exitFullScreen() {
    this.isFullscreen = false;

    if (document.exitFullscreen) document.exitFullscreen();
    else if ((document as any).webkitExitFullscreen) (document as any).webkitExitFullscreen();
    else if ((document as any).mozCancelFullScreen) (document as any).mozCancelFullScreen();
    else if ((document as any).msExitFullscreen) (document as any).msExitFullscreen();
  }
  toggleFullscreen() {
    if (!this.isFullscreen) {
      this.enterFullScreen();
    } else {
      this.exitFullScreen();
    }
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
  protected readonly ToggleMenu = ToggleMenu;
}
