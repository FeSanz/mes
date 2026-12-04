import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonLabel, IonMenuButton, IonIcon, IonButton, IonRow, IonCol, IonGrid, IonList, IonItem, IonCard, IonCardContent,
  IonCardSubtitle, IonCardTitle, IonSelectOption, IonSelect, IonDatetime, IonModal, IonDatetimeButton, IonPopover, IonRange, IonToggle, IonBadge
} from '@ionic/angular/standalone';
import { ToggleMenu } from 'src/app/models/design';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { menuOutline, timeOutline, hammerOutline, hourglassOutline, pencilOutline, checkmarkOutline, trashOutline, addOutline, closeOutline, documentOutline, documentTextOutline, textOutline, mailOutline, refreshOutline, businessOutline, downloadOutline, layersOutline, arrowUpOutline, arrowDownOutline, analyticsOutline, optionsOutline, searchOutline, trendingUpOutline, barChartOutline, pulseOutline } from 'ionicons/icons';
import { ActivatedRoute } from '@angular/router';
import { addIcons } from 'ionicons';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext'; // Necesario para el buscador
import { ApexAxisChartSeries, ApexChart, ApexXAxis, ApexYAxis, ApexDataLabels, ApexTooltip, ApexStroke, NgApexchartsModule } from "ng-apexcharts";
import { MultiSelectModule } from 'primeng/multiselect';
import { Select } from 'primeng/select';
import { FloatLabel } from "primeng/floatlabel"
import { NgxColorsModule } from 'ngx-colors';
import { CustomTooltipDirective } from 'app-tooltip.directive';

import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';


export type ChartOptions = {
  series: ApexAxisChartSeries;
  chart: ApexChart;
  xaxis: ApexXAxis;
  yaxis: ApexYAxis;
  stroke: ApexStroke;
  tooltip: ApexTooltip;
  dataLabels: ApexDataLabels;
  legend: ApexLegend,
  annotations: ApexAnnotations;
};

@Component({
  selector: 'app-historical-details',
  templateUrl: './historical-details.page.html',
  styleUrls: ['./historical-details.page.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [ThemeToggleComponent, NgApexchartsModule, IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule, IonButtons, IonLabel, IonMenuButton, IonIcon, IonButton, IonRow, TableModule, MultiSelectModule, Select, IonCard, IonCardContent, IonCardSubtitle, IonCardTitle, IonToggle, IonRange,
    IonCol, IonGrid, IonList, IonItem, IonSelectOption, IonSelect, IonDatetime, IonModal, IonDatetimeButton, InputTextModule, IonPopover, FloatLabel, NgxColorsModule, CustomTooltipDirective, IonBadge
  ]
})
export class HistoricalDetailsPage {
  sensorId: any;
  sensorName: string = '';
  devices: any[] = [];
  userData: any = {};
  organizationSelected: any;
  user: any = {};
  sensorDetails: any
  siblingSensors: any
  // Datos crudos del backend
  public machines: any[] = [];
  // Filtros seleccionados
  public selectedMachine: any = null;
  public selectedSensor: any = null;
  // Rango de fechas
  public startDate: string = new Date().toISOString();
  public endDate: string = new Date().toISOString();

  public selectedPeriod: string = 'today';
  // Datos del historial
  public historyData: any[] = [];
  groupByPeriod: string = '';       // Por defecto "Sin lapso"
  selectedAggregation: string = 'avg'; // Cálculo por defecto cuando se active
  mostrarPuntos: boolean = false;
  mostrarGrid: boolean = true;
  animacionesActivas: boolean = false;
  rellenoDegradado: boolean = false;
  tooltipOscuro: boolean = true;
  alturaGrafica: number = 424;
  // Define el tipo para evitar errores de compilación (si usas TypeScript estricto)
  public chartOptions: any = {
    series: [{ name: 'Sensor Data', data: [] }], // Se inicializa vacío
    chart: {
      type: 'area', // Tu valor por defecto inicial (puedes cambiarlo a 'line')
      stacked: false,
      height: '100%', // Ocupa todo el alto de su tarjeta; "alturaGrafica" solo fija el mínimo del contenedor
      zoom: {
        enabled: true,
        type: 'x',
        autoScaleYaxis: true,
      },
      animations: { enabled: false },
      toolbar: { autoSelected: 'zoom' },
    },
    // ─── NUEVO: REQUISITO PARA EL CONTROL DE GROSOR Y CURVATURA ───
    stroke: {
      curve: 'smooth', // 'smooth', 'straight', o 'stepline'
      width: 3         // El valor inicial (1 a 10) que leerá tu ion-range
    },
    // ─── NUEVO: REQUISITO PARA EL CONTROL DE COLOR EN TIEMPO REAL ───
    colors: ['#3880ff'], // Color inicial de la gráfica (azul primario de Ionic)

    dataLabels: { enabled: false },
    markers: { size: 0 },
    grid: { show: true },
    fill: { type: 'solid' },
    yaxis: {
      labels: {
        show: true,
        formatter: (val: number) => val
      },
      title: {
        text: 'Valor',
        margin: 10 // Margen entre el título y las etiquetas
      }
    },
    xaxis: {
      type: 'datetime',
      labels: {
        datetimeUTC: false,
        format: "dd/MM/yy hh:mm"
      }
    },
    tooltip: {
      theme: 'dark',
      enabled: true,
      shared: false,
      x: {
        format: 'dd/MM hh:mm'
      },
      y: {
        formatter: (val: number) => val
      },
    },
    noData: {
      text: 'No hay datos para este sensor y este rango de fechas',
      align: 'center',
      verticalAlign: 'middle',
      style: {
        color: 'var(--ion-color-medium)',
        fontSize: '14px'
      }
    }
  };
  public summaryMetrics = {
    firstDate: '' as any,
    lastDate: '' as any,
    totalRecords: 0,
    maxValue: 0 as any,
    maxValueDate: '' as any,
    minValue: 0 as any,
    minValueDate: '' as any,
    avgValue: 0 as any
  };
  constructor(
    private api: ApiService,
    public alerts: AlertsService,
    public permissions: PermissionsService,
    private changeDetector: ChangeDetectorRef,
    private route: ActivatedRoute,
  ) {
    this.userData = JSON.parse(String(localStorage.getItem("userData") || '{}'));
    this.organizationSelected = localStorage.getItem("organizationSelected") ? JSON.parse(localStorage.getItem("organizationSelected")!) : this.userData.Company?.Organizations[0];
    this.user = this.userData;
    addIcons({ menuOutline, timeOutline, hammerOutline, hourglassOutline, pencilOutline, checkmarkOutline, trashOutline, addOutline, closeOutline, documentOutline, documentTextOutline, textOutline, mailOutline, refreshOutline, businessOutline, downloadOutline, layersOutline, arrowUpOutline, arrowDownOutline, analyticsOutline, optionsOutline, searchOutline, trendingUpOutline, barChartOutline, pulseOutline });
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    this.startDate = yesterday.toISOString(); // Fecha de ayer
    this.endDate = new Date().toISOString();  // Fecha actual
    this.loadChartPreferences();
  }
  ionViewDidEnter() {
    // Desde Dispositivos: ?org=&machine=&sensor= llegan ya elegidos
    const q = this.route.snapshot.queryParamMap;
    const org = this.userData.Company?.Organizations?.find((o: any) => String(o.OrganizationId) === q.get('org'));
    if (org) this.organizationSelected = org;
    this.loadInitialData(q.get('machine'), q.get('sensor'));
  }

  readonly periods = [
    { value: 'last_hour', label: 'Última hora' }, { value: 'today', label: 'Hoy' }, { value: 'yesterday', label: 'Ayer' },
    { value: 'this_week', label: 'Esta semana' }, { value: 'last_7_days', label: 'Últimos 7 días' },
    { value: 'this_month', label: 'Este mes' }, { value: 'last_30_days', label: 'Últimos 30 días' },
    { value: 'last_month_calendar', label: 'Mes pasado' }, { value: 'last_2_months', label: 'Últimos 2 meses' },
    { value: 'last_6_months', label: 'Últimos 6 meses' }, { value: 'custom', label: 'Personalizado' },
  ];
  readonly groupings = [
    { value: '', label: 'Sin agrupar' }, { value: 'minute', label: '1 minuto' }, { value: '5_minutes', label: '5 minutos' },
    { value: '15_minutes', label: '15 minutos' }, { value: '30_minutes', label: '30 minutos' }, { value: 'hour', label: '1 hora' },
    { value: '5_hours', label: '5 horas' }, { value: 'day', label: '1 día' },
  ];
  readonly aggregations = [
    { value: 'avg', label: 'Promedio' }, { value: 'max', label: 'Máximo' }, { value: 'min', label: 'Mínimo' },
    { value: 'median', label: 'Mediana' }, { value: 'sum', label: 'Suma' }, { value: 'count', label: 'Conteo' },
  ];
  readonly chartTypes = [
    { value: 'area', label: 'Área', icon: 'trending-up-outline' }, { value: 'line', label: 'Línea', icon: 'pulse-outline' },
    { value: 'bar', label: 'Barras', icon: 'bar-chart-outline' },
  ];
  get periodLabel(): string {
    if (this.selectedPeriod === 'custom') {
      const f = (d: string) => new Date(d).toLocaleString('es-MX', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }); // igual que el selector de fecha
      return `${f(this.startDate)} – ${f(this.endDate)}`;
    }
    return this.periods.find(p => p.value === this.selectedPeriod)?.label || '';
  }
  get aggregationLabel(): string {
    return this.aggregations.find(a => a.value === this.selectedAggregation)?.label || '';
  }
  /** Número con máximo 2 decimales (formato es-MX). */
  fmt(v: any): string {
    if (v === null || v === undefined || v === '') return '—';
    const n = Number(v);
    return Number.isFinite(n) ? n.toLocaleString('es-MX', { maximumFractionDigits: 2 }) : String(v);
  }
  setChartType(type: string) {
    this.chartOptions.chart.type = type;
    this.updateChartSettings();
  }

  async deleteData(item: any) {
    const sensorObj = this.selectedMachine.sensors.find((s: any) => s.sensor_id === this.selectedSensor);
    const sensorName = sensorObj ? sensorObj.sensor_name : 'Sensor';
    if (await this.alerts.ShowAlert("¿Deseas eliminar el dato (" + item.value + ") del sensor " + sensorName + "?", "Alerta", "Atrás", "Eliminar")) {

      this.api.DeleteRequestRender('sensorData/' + item.sensor_data_id).then((response: any) => {
        if (!response.errorsExistFlag) {
          this.historyData = this.historyData.filter((data: any) => data.sensor_data_id !== item.sensor_data_id);
          this.chartOptions = {
            ...this.chartOptions,
            series: [{
              name: 'Valor',
              data: this.historyData.map((d: any) => ({
                x: new Date(d.date_time).getTime(), // Nota: usamos 'date_time' porque es la propiedad mapeada en historyData
                y: d.value
              }))
            }]
          };
          // Forzamos el renderizado para que Ionic/Angular actualice la lista
          this.changeDetector.detectChanges();
          this.alerts.Success("Dato del sensor " + sensorName + " eliminado");
        } else {
          this.alerts.Info(response.error);
        }
      });
    }
  }
  // 1. Carga inicial
  async loadInitialData(machineId?: string | null, sensorId?: string | null) {
    localStorage.setItem("organizationSelected", JSON.stringify(this.organizationSelected))
    const url = `machinesAndSensorsByOrganizations?organizations=${this.organizationSelected.OrganizationId}`;
    const res: any = await this.api.GetRequestRender(url);
    this.machines = res.items;

    if (this.machines.length > 0) {
      // Dispositivo pedido (desde Dispositivos) o el primero
      this.selectedMachine = this.machines.find((m: any) => String(m.machine_id) === String(machineId)) || this.machines[0];

      // Sensor pedido o el primero
      if (this.selectedMachine.sensors && this.selectedMachine.sensors.length > 0) {
        const wanted = this.selectedMachine.sensors.find((s: any) => String(s.sensor_id) === String(sensorId));
        this.selectedSensor = (wanted || this.selectedMachine.sensors[0]).sensor_id;

        // Cargar historial automáticamente tras la selección
        this.loadHistory();
      }
    }
  }

  // 2. Cuando cambia la máquina, reiniciamos la selección del sensor
  onMachineChange() {
    this.selectedSensor = this.selectedMachine?.sensors?.[0]?.sensor_id ?? null;
    this.loadHistory()
    this.historyData = [];
  }

  // 2. Tu función modificada:
  async loadHistory() {
    if (!this.selectedSensor) return;

    // ─── 🕒 RECÁLCULO DE FECHAS EN TIEMPO REAL ───
    // Si el periodo NO es personalizado, recalculamos start y end basándonos en el "ahora" exacto
    if (this.selectedPeriod && this.selectedPeriod !== 'custom') {
      const now = new Date();
      let start = new Date();
      let end = new Date(); // Por defecto, el fin es este preciso instante

      switch (this.selectedPeriod) {
        case 'last_hour':
          start.setHours(now.getHours() - 1);
          break;

        case 'today':
          start.setHours(0, 0, 0, 0);
          break;

        case 'yesterday':
          start.setDate(now.getDate() - 1);
          start.setHours(0, 0, 0, 0);
          end.setDate(now.getDate() - 1);
          end.setHours(23, 59, 59, 999);
          break;

        case 'this_week':
          const currentDay = now.getDay();
          const distanceToMonday = currentDay === 0 ? 6 : currentDay - 1;
          start.setDate(now.getDate() - distanceToMonday);
          start.setHours(0, 0, 0, 0);
          break;

        case 'last_7_days':
          start.setDate(now.getDate() - 7);
          break;

        case 'this_month':
          start.setDate(1);
          start.setHours(0, 0, 0, 0);
          break;

        case 'last_30_days':
          start.setDate(now.getDate() - 30);
          break;

        case 'last_month_calendar':
          start.setMonth(now.getMonth() - 1, 1);
          start.setHours(0, 0, 0, 0);
          end.setMonth(now.getMonth(), 0);
          end.setHours(23, 59, 59, 999);
          break;

        case 'last_2_months':
          start.setMonth(now.getMonth() - 2);
          break;

        case 'last_6_months':
          start.setMonth(now.getMonth() - 6);
          break;
      }

      // Actualizamos las variables globales con valores frescos
      this.startDate = start.toISOString();
      this.endDate = end.toISOString();
    }
    // ─────────────────────────────────────────────

    // 2. Construcción dinámica de la URL con parámetros actualizados al segundo
    let url = `sensorsData?sensors=${this.selectedSensor}&start=${this.startDate}&end=${this.endDate}`;

    if (this.groupByPeriod && this.groupByPeriod !== '') {
      url += `&period=${this.groupByPeriod}&aggregation=${this.selectedAggregation}`;
    }

    const res: any = await this.api.GetRequestRender(url);
    const rawData = res.items[0]?.data || [];
    this.sensorName = this.selectedMachine?.sensors?.find((s: any) => s.sensor_id === this.selectedSensor)?.sensor_name || '';

    // Mapeo para la tabla
    this.historyData = rawData.map((d: any) => ({
      sensor_data_id: d.id,
      date_time: d.time,
      value: d.value,
      comment: d.comment,
      date_time_end: d.date_time_end
    }));

    // ─── 📊 EXTRACCIÓN DE MÉTRICAS VISUALES ───
    if (rawData.length > 0) {
      const numericValues = rawData.map((d: any) => Number(d.value)).filter((v: any) => !isNaN(v));
      const totalSum = numericValues.reduce((acc: number, val: number) => acc + val, 0);

      const maxRecord = rawData.reduce((max: any, current: any) =>
        Number(current.value) > Number(max.value) ? current : max, rawData[0]
      );

      const minRecord = rawData.reduce((min: any, current: any) =>
        Number(current.value) < Number(min.value) ? current : min, rawData[0]
      );

      // Tip: Añadido el replace('Z', '') para corregir también el desfase del Chart e Historial en tus KPIs locales
      this.summaryMetrics = {
        totalRecords: rawData.length,
        lastDate: new Date(rawData[0].time.replace('Z', '')),
        firstDate: new Date(rawData[rawData.length - 1].time.replace('Z', '')),

        maxValue: Number(maxRecord.value),
        maxValueDate: new Date(maxRecord.time.replace('Z', '')),

        minValue: Number(minRecord.value),
        minValueDate: new Date(minRecord.time.replace('Z', '')),

        avgValue: numericValues.length ? Number((totalSum / numericValues.length).toFixed(2)) : 0
      };
    } else {
      this.summaryMetrics = { firstDate: '', lastDate: '', totalRecords: 0, maxValue: 0, minValue: 0, maxValueDate: '', minValueDate: 0, avgValue: 0 };
    }

    // ─── 🛠️ ACTUALIZACIÓN DEL CHART CON Z-CLEANING ───
    this.chartOptions = {
      ...this.chartOptions,
      series: [{
        name: 'Valor',
        data: rawData.map((d: any) => ({
          x: new Date(d.time.replace('Z', '')).getTime(), // Evita desfase de +6 horas en ApexCharts
          y: d.value
        }))
      }]
    };

    this.changeDetector.detectChanges();
  }
  private buildExportFileName(extension: string): string {
    const sensorObj = this.selectedMachine.sensors.find((s: any) => s.sensor_id === this.selectedSensor);
    const sensorName = sensorObj ? sensorObj.sensor_name : 'Sensor';

    const safeSensor = sensorName.replace(/[^a-z0-9]/gi, '_');
    const safeDevice = this.selectedMachine.machine_id.toString().replace(/[^a-z0-9]/gi, '_');
    const dateRange = `${this.startDate}_al_${this.endDate}`.replace(/[^a-z0-9]/gi, '_');

    return `Reporte_${safeSensor}_${safeDevice}_${dateRange}.${extension}`;
  }

  private buildExportEndpoint(type: 'pdf' | 'excel'): string {
    let endpoint = `sensorsData/export?type=${type}&sensor=${this.selectedSensor}&start=${this.startDate}&end=${this.endDate}`;

    if (this.groupByPeriod && this.groupByPeriod !== '') {
      endpoint += `&period=${this.groupByPeriod}&aggregation=${this.selectedAggregation}`;
    }

    return endpoint;
  }

  private downloadExportedFile(data: string | Blob, fileName: string, mimeType: string) {
    let blob: Blob;
    if (typeof data === 'string') {
      const byteCharacters = atob(data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      blob = new Blob([byteArray], { type: mimeType });
    } else {
      blob = data;
    }

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }

  async exportarPDF() {
    const data = await this.api.GetRequestExport(this.buildExportEndpoint('pdf'));
    if (data) {
      this.downloadExportedFile(data, this.buildExportFileName('pdf'), 'application/pdf');
    }
  }

  async exportarExcel() {
    const data = await this.api.GetRequestExport(this.buildExportEndpoint('excel'));
    if (data) {
      this.downloadExportedFile(data, this.buildExportFileName('xlsx'), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
  }

  sendEmail() {
    // Lógica para preparar el reporte y enviarlo
  }
  onPeriodChange() {
    const now = new Date();
    let start = new Date();
    let end = new Date(); // Por defecto, el fin de la búsqueda es el momento actual

    switch (this.selectedPeriod) {
      case 'last_hour':
        this.groupByPeriod = ""
        start.setHours(now.getHours() - 1);
        break;

      case 'today':
        this.groupByPeriod = ""
        start.setHours(0, 0, 0, 0);
        break;

      case 'yesterday':
        // Desde las 00:00:00 de ayer hasta las 23:59:59 de ayer
        this.groupByPeriod = ""
        start.setDate(now.getDate() - 1);
        start.setHours(0, 0, 0, 0);
        end.setDate(now.getDate() - 1);
        end.setHours(23, 59, 59, 999);
        break;

      case 'this_week': // Tu regla: Desde el Lunes de esta semana a hoy
        this.groupByPeriod = "minute"
        const currentDay = now.getDay(); // 0 = Domingo, 1 = Lunes, etc.
        // Si hoy es Domingo (0), restamos 6 días para ir al Lunes pasado; si no, restamos (día - 1)
        const distanceToMonday = currentDay === 0 ? 6 : currentDay - 1;
        start.setDate(now.getDate() - distanceToMonday);
        start.setHours(0, 0, 0, 0);
        break;

      case 'last_7_days': // Tu regla: Desde hace 7 días naturales atrás
        this.groupByPeriod = "5_minutes"
        start.setDate(now.getDate() - 7);
        break;

      case 'this_month': // Tu regla: Del día 1 del mes en curso a hoy
        this.groupByPeriod = "5_minutes"
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        break;

      case 'last_30_days': // Tu regla: Hace 1 mes = 30 días atrás directos
        this.groupByPeriod = "15_minutes"
        start.setDate(now.getDate() - 30);
        break;

      case 'last_month_calendar': // Extra: Todo el mes calendario anterior (ej: del 1 al 31 de mayo completo)
        this.groupByPeriod = "15_minutes"
        start.setMonth(now.getMonth() - 1, 1);
        start.setHours(0, 0, 0, 0);
        end.setMonth(now.getMonth(), 0); // Día 0 del mes actual equivale al último día del mes pasado
        end.setHours(23, 59, 59, 999);
        break;

      case 'last_2_months': // Hace 2 meses relativos a hoy
        this.groupByPeriod = "hour"
        start.setMonth(now.getMonth() - 2);
        break;

      case 'last_6_months': // Hace 6 meses relativos a hoy
        this.groupByPeriod = "5_hours"
        start.setMonth(now.getMonth() - 6);
        break;

      case 'custom':
        // No hacemos nada, el usuario controlará el cambio mediante los modales de ion-datetime
        return;

      default:
        return;
    }

    // Convertimos a formato ISO String que es lo que tus Inputs y Endpoints esperan
    this.startDate = start.toISOString();
    this.endDate = end.toISOString();

    // Ejecutamos la consulta automática con el nuevo rango calculado
    this.loadHistory();
  }
  onDateChange(modal: IonModal) {
    modal.dismiss();
    this.loadHistory();
  }
  private buildFillOption(gradient: boolean) {
    return gradient
      ? { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0.05, stops: [0, 90, 100] } }
      : { type: 'solid' };
  }

  private refreshChart(patch: Record<string, any>) {
    this.chartOptions = { ...this.chartOptions, ...patch };
    this.saveChartPreferences();
    this.changeDetector.detectChanges();
  }

  updateChartSettings() {
    this.refreshChart({
      chart: { ...this.chartOptions.chart },
      stroke: { ...this.chartOptions.stroke }
    });
  }

  toggleMarkers() {
    this.refreshChart({ markers: { size: this.mostrarPuntos ? 5 : 0 } });
  }

  toggleGrid() {
    this.refreshChart({ grid: { show: this.mostrarGrid } });
  }

  toggleAnimations() {
    this.refreshChart({ chart: { ...this.chartOptions.chart, animations: { enabled: this.animacionesActivas } } });
  }

  toggleGradientFill() {
    this.refreshChart({ fill: this.buildFillOption(this.rellenoDegradado) });
  }

  toggleTooltipTheme() {
    this.refreshChart({ tooltip: { ...this.chartOptions.tooltip, theme: this.tooltipOscuro ? 'dark' : 'light' } });
  }

  updateChartHeight() {
    // El alto real de la gráfica lo define el layout flex (chart.height: '100%');
    // este valor solo fija la altura mínima del contenedor.
    this.refreshChart({});
  }

  saveChartPreferences() {
    const preferences = {
      type: this.chartOptions.chart.type,
      curve: this.chartOptions.stroke.curve,
      width: this.chartOptions.stroke.width,
      color: this.chartOptions.colors[0],
      mostrarPuntos: this.mostrarPuntos,
      mostrarGrid: this.mostrarGrid,
      animacionesActivas: this.animacionesActivas,
      rellenoDegradado: this.rellenoDegradado,
      tooltipOscuro: this.tooltipOscuro,
      alturaGrafica: this.alturaGrafica
    };

    localStorage.setItem('mes_chart_prefs', JSON.stringify(preferences));
  }
  // 2. Recupera las opciones y las aplica al objeto chartOptions
  loadChartPreferences() {
    const savedPrefs = localStorage.getItem('mes_chart_prefs');
    if (savedPrefs) {
      const preferences = JSON.parse(savedPrefs);

      // Aplicamos los valores recuperados al objeto base
      this.chartOptions.chart.type = preferences.type || 'area';
      this.chartOptions.stroke.curve = preferences.curve || 'smooth';
      this.chartOptions.stroke.width = preferences.width || 3;
      this.chartOptions.colors = [preferences.color || '#3880ff'];
      this.mostrarPuntos = preferences.mostrarPuntos ?? false;
      this.mostrarGrid = preferences.mostrarGrid ?? true;
      this.animacionesActivas = preferences.animacionesActivas ?? false;
      this.rellenoDegradado = preferences.rellenoDegradado ?? false;
      this.tooltipOscuro = preferences.tooltipOscuro ?? true;
      this.alturaGrafica = preferences.alturaGrafica || 424;

      // Sincronizamos las opciones derivadas con las preferencias cargadas
      this.chartOptions.markers.size = this.mostrarPuntos ? 5 : 0;
      this.chartOptions.grid = { show: this.mostrarGrid };
      this.chartOptions.chart.animations = { enabled: this.animacionesActivas };
      this.chartOptions.tooltip.theme = this.tooltipOscuro ? 'dark' : 'light';
      this.chartOptions.fill = this.buildFillOption(this.rellenoDegradado);
    }
  }
  protected readonly ToggleMenu = ToggleMenu;
}
