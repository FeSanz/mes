import { requestWidgetPng } from 'src/app/widgets/widget-png';
import { CommonModule } from '@angular/common';
import { Component, OnInit, OnChanges, SimpleChanges, ViewChild, Input, ChangeDetectorRef, EventEmitter, Output, CUSTOM_ELEMENTS_SCHEMA, inject, DestroyRef, AfterViewInit, ElementRef, NgZone, HostBinding } from '@angular/core';
import { observeSize } from 'src/app/widgets/size-observer';
import { ChartNavigatorComponent } from 'src/app/widgets/chart-navigator/chart-navigator.component';
import { NavRange, extent } from 'src/app/widgets/chart-navigator/chart-navigator';
import { NgModel } from '@angular/forms';
import {
  IonCard, IonCardHeader, IonText, IonCardTitle, IonCardContent, IonButtons, IonButton, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader, IonItemOption, IonItemOptions,
  IonItemSliding, IonAccordion, IonAccordionGroup, IonTitle, IonSelect, IonSelectOption, IonModal, IonInput, IonDatetime, IonDatetimeButton, IonToggle
} from '@ionic/angular/standalone';
import { ApexAxisChartSeries, ApexChart, ApexXAxis, ApexYAxis, ApexDataLabels, ApexTooltip, ApexStroke, NgApexchartsModule, ChartType, ChartComponent } from "ng-apexcharts";
import { NgxColorsModule } from 'ngx-colors';
import { FormsModule } from '@angular/forms';
import { ApiService } from 'src/app/services/api.service';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService, CHART_MAX_POINTS } from 'src/app/services/dashboard-data.service';
import { EndpointsService } from 'src/app/services/endpoints.service';
import { addIcons } from 'ionicons';
import { copyOutline, duplicateOutline, ellipsisVertical, moveOutline, pencilOutline, trashOutline } from 'ionicons/icons';
import { AlertsService } from 'src/app/services/alerts.service';
import { CdkDragHandle } from '@angular/cdk/drag-drop';

export interface SplineData {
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
  legend: ApexLegend,
  annotations: ApexAnnotations; // <--- Agrégala aquí
  fill?: any;
  markers?: any;
  grid?: any;
};

/** Etiqueta corta del eje Y: 1250000 → 1.3M, 15300 → 15.3k, 150.00 → 150, 0.50 → 0.5. */
export function compactAxis(v: number): string {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return '';
  const n = Number(v), a = Math.abs(n);
  if (a >= 1e6) return +(n / 1e6).toFixed(1) + 'M';
  if (a >= 1e4) return +(n / 1e3).toFixed(1) + 'k';
  return String(+n.toFixed(a < 10 ? 2 : a < 100 ? 1 : 0));
}

import { chartLook, seriesColor } from 'src/app/widgets/chart-style';
/** Mínimo entre redibujos con datos en vivo (ms). */
const LIVE_MIN_GAP = 1000;

@Component({
  selector: 'app-charts',
  templateUrl: './charts.component.html',
  styleUrls: ['./charts.component.scss'],
  standalone: true,
  imports: [FormsModule, CommonModule, NgApexchartsModule, NgxColorsModule, IonText, IonCard, IonCardTitle, IonCardContent, IonButtons, IonButton, IonIcon, IonAccordion, IonAccordionGroup,
    IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonInput, IonItemOption, IonItemOptions, IonItemSliding,
    IonHeader, IonTitle, IonSelect, IonSelectOption, IonModal, CdkDragHandle, IonDatetime, IonDatetimeButton, IonToggle, ChartNavigatorComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class ChartsComponent implements OnInit, AfterViewInit {
  /** Suscripciones de tiempo real; se liberan solas al destruir el widget. */
  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  /** Carga de datos en lote (misma forma de respuesta que los endpoints viejos). */
  private dataSvc = inject(DashboardDataService);
  @ViewChild("splineChart", { static: false }) chart: ChartComponent | undefined;
  @Input() data: SplineData = {};
  @Input() refreshData: boolean = false;
  /** Fase 3: dentro de la cuadrícula 2D la gráfica ocupa todo el alto de su celda (si no, 350 px como siempre). */
  @Input() fillHeight = false;
  @HostBinding('class.fill') get fillClass() { return this.fillHeight; }
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  /** Editor genérico (Fase 2): si alguien escucha, "Editar" se delega en la página. */
  @Output() edit = new EventEmitter<void>();
  public chartOptions: ChartOptions;
  widgetData: any = {}
  copyWidgetData: any = {}
  machines: any
  isModalOpen = false;
  showChart: boolean = true;

  isPaused = false;
  customStartDate = '2025-07-10T13:34:49';
  customEndDate = '2025-07-10T13:34:49';
  nowDate = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19); // nunca vacío: ion-datetime avisa si [max] es ''
  constructor(private changeDetector: ChangeDetectorRef,
    private alerts: AlertsService,
    private ws: WebSocketService,
    private endPoints: EndpointsService,
    private api: ApiService) {
    addIcons({ ellipsisVertical, pencilOutline, trashOutline, moveOutline, duplicateOutline })
    this.chartOptions = {
      series: [],
      annotations: {
        yaxis: [
        ],
      },
      chart: {
        animations: {
          enabled: true,
          speed: 1,
          animateGradually: {
            enabled: true,
            delay: 1
          },
          dynamicAnimation: {
            enabled: true,
            speed: 1
          }
        },
        height: 350,
        type: "area",
        toolbar: {
          show: true,
          offsetY: -10, // sube al hueco bajo el encabezado: no tapa la primera línea de la cuadrícula
          tools: {
            download: window.innerWidth > 768,
            selection: true,
          },
          export: {
            csv: {
              categoryFormatter(value?: number): string {
                if (!value) return '';
                const date = new Date(value);
                if (isNaN(date.getTime())) {
                  return value.toString();
                }
                return date.toLocaleString('es-MX', {
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: false
                });
              }
            }
          }
        },
        events: {
          // La barra de navegación sigue al zoom/desplazamiento de la gráfica (y al botón de inicio).
          zoomed: (_c: any, e: any) => this.onChartZoom(e?.xaxis),
          scrolled: (_c: any, e: any) => this.onChartZoom(e?.xaxis),
          beforeResetZoom: () => { this.onChartZoom(null); return undefined as any; },
        },
        zoom: {
          enabled: true,
          type: 'x',
          allowMouseWheelZoom: false,  // Desactiva zoom con rueda del mouse
          autoScaleYaxis: true      // Opcional: escala automática del eje Y
        }
      },
      dataLabels: {
        enabled: false
      },
      stroke: {
        curve: "smooth",
        width: 2
      },
      xaxis: {
        type: "datetime",
        labels: {
          datetimeUTC: false,
          format: "dd/MM/yy HH:mm"
        }
      },
      // Eje Y compacto (2026-12-05): números cortos y pegados al borde para dejarle el ancho a la gráfica
      yaxis: {
        labels: {
          offsetX: -12,
          minWidth: 0,
          style: { fontSize: '10px' },
          formatter: (v: number) => compactAxis(v),
        },
      },
      grid: { padding: { left: -4, right: 2, top: -8, bottom: 0 } },
      tooltip: {
        x: {
          format: "dd/MM/yy HH:mm"
        },
        y: { formatter: (v: number) => (v === null || v === undefined ? '' : String(+Number(v).toFixed(2))) },
      },
      legend: {
        show: true,
        position: 'bottom',
        horizontalAlign: 'center',
        floating: false,
        offsetY: 2,
        fontSize: '11px',
        // Leyenda compacta: al tocar una serie se oculta o vuelve; no debe quitarle alto a la gráfica.
        markers: { size: 5, offsetX: -2 } as any,
        itemMargin: { horizontal: 8, vertical: 0 }
      }
    };
  }

  private hostEl = inject(ElementRef<HTMLElement>);
  private zone = inject(NgZone);
  private destroyRef = inject(DestroyRef);
  private fitTimer: any = null;

  // ------------------------------------------------ barra de navegación (2026-12-03)
  /** Periodo visible (null = todo). */
  zoomRange: NavRange | null = null;
  /** Sube cuando cambian los datos, para que la barra se redibuje. */
  navVersion = 0;
  get showNavigator(): boolean { return this.widgetData?.navigator !== 'N'; }

  onNavigatorRange(r: NavRange | null) {
    this.zoomRange = r;
    const e = extent(this.chartOptions.series as any);
    if (!this.chart || !e) return;
    r ? this.chart.zoomX(r.min, r.max) : this.chart.zoomX(e.x0, e.x1);
  }

  private onChartZoom(x: { min?: number; max?: number } | null) {
    const e = extent(this.chartOptions.series as any);
    const r = x && Number.isFinite(x.min) && Number.isFinite(x.max) ? { min: x.min!, max: x.max! } : null;
    this.zoomRange = r && e && (r.min > e.x0 || r.max < e.x1) ? r : null;
    this.changeDetector.detectChanges();
  }

  /** Tras recibir datos se conserva el acercamiento elegido. */
  private afterDataUpdate() {
    this.navVersion++;
    if (this.zoomRange && this.chart) this.chart.zoomX(this.zoomRange.min, this.zoomRange.max);
  }

  /**
   * En la cuadrícula la gráfica toma el alto de su celda (2026-12-03). Si se dibujó cuando la celda
   * aún medía 0 (queda con alto NaN y sin series), o la celda cambia de tamaño, se vuelve a medir.
   */
  ngAfterViewInit() {
    if (!this.fillHeight) return;
    // se observa la gráfica (no la tarjeta): su alto cambia también al aparecer la barra de navegación
    const content = this.hostEl.nativeElement.querySelector('apx-chart') || this.hostEl.nativeElement.querySelector('ion-card-content');
    if (!content) return;
    const stop = observeSize(content, this.zone, (_w, h) => {
      if (h <= 0) return;
      clearTimeout(this.fitTimer);
      this.fitTimer = setTimeout(() => {
        this.chart?.updateOptions({ chart: { height: '100%' } }, false, false);
        if (this.zoomRange) this.chart?.zoomX(this.zoomRange.min, this.zoomRange.max);
      }, 120);
    });
    this.destroyRef.onDestroy(() => { stop(); clearTimeout(this.fitTimer); });
  }

  ngOnInit() {
    this.destroyRef.onDestroy(() => clearTimeout(this.liveTimer));
    if (this.fillHeight && this.chartOptions?.chart) (this.chartOptions.chart as any).height = '100%';
    this.widgetData = this.data
    this.initializeChart();
  }
  initializeChart() {
    // Presentación (plantillas del editor): tipo, trazo, relleno y puntos
    const look = chartLook(this.widgetData);
    if (this.widgetData.chartType) this.chartOptions.chart.type = look.type;
    this.chartOptions.stroke = { ...this.chartOptions.stroke, ...look.stroke };
    this.chartOptions.fill = look.fill;
    this.chartOptions.markers = look.markers;

    // Asignación limpia
    if (this.widgetData.annotations) {
      this.chartOptions.annotations.yaxis = this.prepareAnnotations(this.widgetData.annotations);
    }

    this.chart?.updateOptions(this.chartOptions);

    const { start, end } = this.getDateRangeFromOption(this.widgetData.dateRange);
    this.loadSensorData(start, end);
  }

  async loadSensorData(start: Date, end: Date) {
    const startStr = start.toISOString()
    const endStr = end.toISOString()
    const sensors = this.widgetData.sensors;
    const sensorIDsString = sensors.map((sensor: any) => sensor.sensor_id).join(',');
    try {
      const response: any = await this.dataSvc.series(sensorIDsString.split(','), startStr, endStr, { maxPoints: CHART_MAX_POINTS });
      const data = response.items.map((sensor: any, i: number) => {
        const colorObj = sensors.find((s: any) => s.sensor_id == sensor.sensor_id);
        return {
          color: seriesColor(this.widgetData, i, colorObj?.color),
          name: sensor.sensor_name,
          zIndex: sensor.sensor_id,
          data: sensor.data.map((data: any) => ({
            x: new Date(data.time).getTime(),
            y: Number(data.value)
          }))
        };
      });
      this.chartOptions.series = data;
      this.zoomRange = null;
      this.navVersion++;
      // Primero, extraemos los valores y validamos que sean números reales
      const minVal = this.widgetData.yMin;
      const maxVal = this.widgetData.yMax;

      this.chartOptions.yaxis = {
        ...this.chartOptions.yaxis, // Preserva otras configuraciones del eje Y
        ...(typeof minVal === 'number' && { min: minVal }),
        ...(typeof maxVal === 'number' && { max: maxVal })
      };
      if (this.chart && this.chart.updateOptions) {
        //console.log("UPDATE chart");
        this.chart.updateOptions(this.chartOptions);
      }
      this.startSubscriptions();
    } catch (error) {
      console.error('Error al cargar datos de sensores:', error);
    }
  }
  changeOnTimeRange(event: any) {
    const selectedValue = event.detail.value;
    if (selectedValue == 'custom') {
      this.isPaused = true
      const { start, end } = this.getDateRangeFromOption('last7days');
      this.customStartDate = this.formatLocalISO(start)//.toISOString()
      this.customEndDate = this.formatLocalISO(end)//.toISOString()
      this.changeDetector.detectChanges()
      this.loadSensorData(start, end)
    } else {
      this.api.PutRequestRender('dashboards/dateRange', { dateRange: selectedValue, dashboard_id: this.widgetData.dashboard_id }).then((response: any) => {
        if (response.errorsExistFlag) {
        } else {
          this.isPaused = false
          const { start, end } = this.getDateRangeFromOption(selectedValue);
          this.loadSensorData(start, end)
        }
      })
    }
  }
  onStartDateChange(event: any) {
    const selectedValue = event.detail.value;
    this.changeDetector.detectChanges()
    this.loadSensorData(new Date(selectedValue), new Date(this.customEndDate))
  }
  onEndDateChange(event: any) {
    const selectedValue = event.detail.value;
    this.changeDetector.detectChanges()
    this.loadSensorData(new Date(this.customStartDate), new Date(selectedValue))
  }
  getDateRangeFromOption(option: string): { start: Date; end: Date } {
    const now = new Date();
    const end = new Date(); // Fecha actual
    let start: Date;
    switch (option) {
      case 'last1h':
        start = new Date(now.getTime() - 1 * 60 * 60 * 1000); // Hace 1 hora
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

      case 'thisWeek': {
        const dayOfWeek = now.getDay(); // 0 = domingo
        const diff = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // lunes
        start = new Date(now.setDate(diff));
        start.setHours(0, 0, 0, 0);
        break;
      }
      case 'last30days':
        start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
        start.setHours(0, 0, 0, 0);
        break;

      case 'thisMonth':
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        break;

      default:
        throw new Error('Opción de rango de fechas no válida');
    }

    return { start, end };
  }
  formatLocalISO(date: Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T` +
      `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }
  localToISOString(localString: string): string {
    const localDate = new Date(localString);
    return localDate.toISOString();
  }
  startSubscriptions() {
    const sensores = this.widgetData.sensors;
    this.rt.clear(); // libera suscripciones previas (antes: cerraba un WebSocket por sensor)
    sensores.forEach((sensor: any) => {
      const sensor_id = sensor.sensor_id;
      this.rt.sensor(sensor_id, (data) => {
        if (this.isPaused) return;
        const timestamp = new Date(data.data.time).getTime();
        const serie: any = this.chartOptions.series.find((s: any) => s.zIndex == data.data.sensorId);
        if (serie) {// Agrega el nuevo dato; el redibujo se agrupa (ver scheduleLiveRender)
          serie.data.unshift({ x: timestamp, y: Number(data.data.value) });
          this.scheduleLiveRender();
        }
      });
    });
  }

  /**
   * Redibujo agrupado (2026-12-08): antes cada dato redibujaba la gráfica completa (con miles de puntos, ~0.5 s por
   * dato) y al volver de otra pestaña se trababa. Ahora los datos se guardan al momento y se dibuja como máximo una vez
   * por LIVE_MIN_GAP ms, o más espaciado si dibujar tarda (8 veces lo que tardó la última vez, hasta 10 s).
   */
  private liveTimer: any = null;
  private lastLiveRender = 0;
  private lastLiveCost = 0;
  private scheduleLiveRender() {
    if (this.liveTimer) return;
    const gap = Math.min(10000, Math.max(LIVE_MIN_GAP, this.lastLiveCost * 8));
    const wait = Math.max(0, gap - (Date.now() - this.lastLiveRender));
    this.liveTimer = setTimeout(() => this.liveRender(), wait);
  }
  private liveRender() {
    this.liveTimer = null;
    if (this.isPaused || !this.chart?.updateSeries) return;
    if (document.hidden) { this.liveTimer = setTimeout(() => this.liveRender(), 2000); return; }
    const t0 = performance.now();
    const { start } = this.getDateRangeFromOption(this.widgetData.dateRange);
    const from = start.getTime();
    for (const serie of this.chartOptions.series as any[]) {
      if (serie.data?.length && serie.data[serie.data.length - 1]?.x < from) serie.data = serie.data.filter((d: any) => d.x >= from);
    }
    // Con muchos puntos no se anima: la animación de miles de puntos es lo más caro
    this.chart.updateSeries(this.chartOptions.series, this.lastLiveCost < 60);
    this.afterDataUpdate();
    this.lastLiveRender = Date.now();
    this.lastLiveCost = performance.now() - t0;
  }
  stopSubscriptions() {
    clearTimeout(this.liveTimer); this.liveTimer = null;
    this.rt.clear();
  }
  UpdateNow() {
    this.nowDate = this.formatLocalISO(new Date())
  }
  ajustarYaxis() {
    // Desactivado: recorría todos los puntos en cada dato sin usar el resultado.
    /*const min = Math.min(...allYValues);
    const max = Math.max(...allYValues);
    const padding = 2;
    const newYaxis = {
      min: min - padding < 10 ? min - padding : 10,
      max: max + padding > 25 ? max + padding : 25
    };
    this.chartOptions.yaxis = newYaxis;
    if (this.chart && this.chart.updateOptions) {
      this.chart.updateOptions({
        yaxis: newYaxis
      });
    }*/
  }
  ionViewWillLeave() {
    this.stopSubscriptions()
  }
  async addNewSensor() {
    this.copyWidgetData.sensors.push({ color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0') })
  }
  updateChartDB() {
    const body = {
      name: this.copyWidgetData.name,
      user_id: 1,
      color: this.copyWidgetData.color,
      updated_by: 1,
      border_flag: this.copyWidgetData.borderFlag,
      parameters: {
        widgetType: this.copyWidgetData.widgetType,
        selectedTimeRange: this.copyWidgetData.selectedTimeRange,
        chartType: this.copyWidgetData.chartType,
        sensors: this.copyWidgetData.sensors,
        yMin: this.copyWidgetData.yMin || '',
        yMax: this.copyWidgetData.yMax || '',
        annotations: this.copyWidgetData.annotations || [],
      }
    }
    this.showChart = false;
    this.api.PutRequestRender('dashboards/' + this.widgetData.dashboard_id, body).then((response: any) => {
      if (response.errorsExistFlag) {
        this.alerts.Info(response.message);
      } else {
        this.widgetData = JSON.parse(JSON.stringify(this.copyWidgetData))
        this.data = this.widgetData
        this.showChart = true;
        this.initializeChart()
        this.isModalOpen = false
        this.changeDetector.detectChanges()
      }
    })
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
      //this.newWidgetData.machine = response.data[0].MachineId + ""
      //console.log(response.data[0].MachineId);
    })
  }
  // Agregar una nueva anotación por defecto
  async addNewAnnotation() {
    // Obtenemos una posición base (puedes basarte en el último valor si existe)
    const lastY = this.copyWidgetData.annotations?.length > 0
      ? this.copyWidgetData.annotations[this.copyWidgetData.annotations.length - 1].y + 100
      : 1000;

    this.copyWidgetData.annotations.push({
      text: "Anotación " + (this.copyWidgetData.annotations.length + 1),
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
    this.copyWidgetData.annotations.splice(index, 1);
    this.changeDetector.detectChanges();
  }
  getSensorsForMachine(MachineId: number) {
    const machine: any = this.machines.find((m: any) => m.machine_id == MachineId);
    return machine ? machine.sensors : [];
  }
  async removeSensor(sensor: any) {
    this.copyWidgetData.sensors = this.copyWidgetData.sensors.filter((se: any) => se !== sensor);
    this.changeDetector.detectChanges()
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
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['refreshData'] && changes['refreshData'].currentValue === true) {
      this.ajustarYaxis();
    }
  }
}
