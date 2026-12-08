import { addIcons } from 'ionicons';
import {
  analyticsOutline, gridOutline, thermometerOutline, powerOutline, speedometerOutline, beakerOutline,
  calculatorOutline, keypadOutline, barChartOutline, listOutline, notificationsOutline, trendingUpOutline,
  checkmarkCircleOutline, mapOutline, statsChartOutline, pulseOutline,
  imageOutline, textOutline, timeOutline, removeOutline, browsersOutline,
  toggleOutline, radioButtonOnOutline, optionsOutline, gitNetworkOutline,
} from 'ionicons/icons';
import { ConfigField, SelectOption, WidgetCategory, WidgetDefinition, WidgetPreset } from './widget-types';
import { CHART_PALETTES } from './chart-style';
import { ONOFF_ICONS } from './onoff-icons';
import { SCALE_OPTIONS, canScale } from './widget-scale';
import { HEAT_PALETTES, paletteGradient } from './heatgrid/heatgrid';
import { starterScada } from './scada/scada-model';

addIcons({
  analyticsOutline, gridOutline, thermometerOutline, powerOutline, speedometerOutline, beakerOutline,
  calculatorOutline, keypadOutline, barChartOutline, listOutline, notificationsOutline, trendingUpOutline,
  checkmarkCircleOutline, mapOutline, statsChartOutline, pulseOutline,
  imageOutline, textOutline, timeOutline, removeOutline, browsersOutline,
  toggleOutline, radioButtonOnOutline, optionsOutline, gitNetworkOutline,
});

const AGGREGATIONS: SelectOption[] = [
  { value: 'avg', label: 'Promedio' }, { value: 'max', label: 'Valor máximo' }, { value: 'min', label: 'Valor mínimo' },
  { value: 'median', label: 'Mediana' }, { value: 'sum', label: 'Suma total' }, { value: 'count', label: 'Conteo de muestras' },
];
const WINDOWS: SelectOption[] = [
  { value: 'last1h', label: 'Última hora' }, { value: 'today', label: 'Hoy' },
  { value: 'last24h', label: 'Últimas 24h' }, { value: 'last7days', label: 'Últimos 7 días' },
];
const ALERT_STATUSES: SelectOption[] = [
  { value: 'open', label: 'Pendiente' }, { value: 'attending', label: 'Atender' }, { value: 'assigned', label: 'En espera' },
  { value: 'in_progress', label: 'Reparando' }, { value: 'completed', label: 'Finalizada' },
];

const COUNTER_WINDOWS: SelectOption[] = [
  { value: 'today', label: 'Hoy' }, { value: 'last1h', label: 'Última hora' }, { value: 'last24h', label: 'Últimas 24 h' },
  { value: 'thisWeek', label: 'Esta semana' }, { value: 'last7days', label: 'Últimos 7 días' },
  { value: 'last30days', label: 'Últimos 30 días' }, { value: 'thisMonth', label: 'Este mes' },
];
const HEAT_WINDOWS: SelectOption[] = [
  { value: 'today', label: 'Hoy' }, { value: 'last24h', label: 'Últimas 24 h' }, { value: 'thisWeek', label: 'Esta semana' },
  { value: 'last7days', label: 'Últimos 7 días' }, { value: 'last30days', label: 'Últimos 30 días' }, { value: 'thisMonth', label: 'Este mes' },
];
/** Excluye al widget del rango global del tablero (ver dashboard-range.ts). */
const OWN_RANGE: ConfigField = { kind: 'toggle', key: 'ownRange', label: 'Ignorar rango del tablero', tab: 'datos' };
const ALIGN: SelectOption[] = [
  { value: 'left', label: 'Izquierda' }, { value: 'center', label: 'Centro' }, { value: 'right', label: 'Derecha' },
];
const TIME_ZONES: SelectOption[] = [
  { value: '', label: 'La del equipo' }, { value: 'America/Mexico_City', label: 'Centro de México' },
  { value: 'America/Tijuana', label: 'Tijuana' }, { value: 'America/Hermosillo', label: 'Sonora' },
  { value: 'America/Cancun', label: 'Cancún' }, { value: 'America/Bogota', label: 'Bogotá' },
  { value: 'America/New_York', label: 'Nueva York' }, { value: 'America/Los_Angeles', label: 'Los Ángeles' },
  { value: 'Europe/Madrid', label: 'Madrid' }, { value: 'UTC', label: 'UTC' },
];

const sensorsField = (label: string, cfg: Extract<ConfigField, { kind: 'sensors' }>['sensors']): ConfigField =>
  ({ kind: 'sensors', key: 'sensors', label, tab: 'datos', sensors: cfg });

/** Campos comunes de los indicadores (ver widgets/indicator). `kind`: visual fija del tipo, o 'any' (elige el usuario). */
type IndicatorFieldsKind = 'arc' | 'thermo' | 'tank' | 'bar' | 'any';
const indicatorFields = (kind: IndicatorFieldsKind): ConfigField[] => {
  const when = (...v: string[]) => (kind === 'any' ? { showWhen: { key: 'variant', in: v } } : {});
  const has = (k: IndicatorFieldsKind) => kind === k || kind === 'any';
  const f: ConfigField[] = [sensorsField('Sensor', { multiple: false, uom: true, minMax: true, target: has('bar') })];
  if (kind === 'any') {
    f.push({ kind: 'segment', key: 'variant', label: 'Tipo', tab: 'apariencia', options: [
      { value: 'arc', label: 'Gauge' }, { value: 'thermo', label: 'Termómetro' }, { value: 'tank', label: 'Tanque' }, { value: 'bar', label: 'Barra' }] });
  }
  if (has('arc')) {
    f.push({ kind: 'segment', key: 'gaugeStyle', label: 'Estilo', tab: 'apariencia', ...when('arc', '', null as any, undefined as any),
      options: [{ value: 'arc', label: 'Arco' }, { value: 'needle', label: 'Aguja' }, { value: 'dial', label: 'Carátula' }] });
  }
  if (has('bar')) {
    f.push({ kind: 'select', key: 'orientation', label: 'Orientación', tab: 'apariencia', ...when('bar'), options: [
      { value: 'horizontal', label: 'Horizontal' }, { value: 'vertical', label: 'Vertical' }] });
  }
  f.push(
    { kind: 'segment', key: 'colorMode', label: 'Color', tab: 'apariencia', options: [
      { value: 'gradient', label: 'Degradado' }, { value: 'zones', label: 'Por zonas' }, { value: 'scale', label: 'Escala' }] },
    { kind: 'colorScale', key: 'colorStops', label: 'Escala de color', tab: 'apariencia', showWhen: { key: 'colorMode', in: ['scale'] } },
    { kind: 'segment', key: 'scaleBlend', label: 'Cambio de color', tab: 'apariencia', showWhen: { key: 'colorMode', in: ['scale'] }, options: [
      { value: 'steps', label: 'Por tramos' }, { value: 'smooth', label: 'Suave' }] },
    { kind: 'number', key: 'lowLimit', label: 'Límite bajo', tab: 'datos', placeholder: 'Opcional' },
    { kind: 'number', key: 'highLimit', label: 'Límite alto', tab: 'datos', placeholder: 'Opcional' },
    { kind: 'toggle', key: 'showTrend', label: 'Mostrar tendencia', tab: 'apariencia' },
    { kind: 'number', key: 'decimals', label: 'Decimales', tab: 'avanzado', min: 0, max: 6 },
    { kind: 'toggle', key: 'animate', label: 'Animaciones', tab: 'avanzado', defaultOn: true },
  );
  if (has('tank')) f.push({ kind: 'toggle', key: 'showPercent', label: 'Mostrar %', tab: 'apariencia', ...when('tank') });
  f.push({ kind: 'number', key: 'staleMinutes', label: 'Avisar sin datos (min)', tab: 'avanzado', min: 0, max: 1440, placeholder: '0 = no avisar' });
  return f;
};
// ------------------------------------------------------------ plantillas (2026-12-04)
const GAUGE_PRESETS: WidgetPreset[] = [
  { id: 'arco', label: 'Arco', thumb: 'gauge-arc', params: { gaugeStyle: 'arc', variant: null } },
  { id: 'aguja', label: 'Aguja', thumb: 'gauge-needle', params: { gaugeStyle: 'needle', variant: null } },
  { id: 'caratula', label: 'Carátula', thumb: 'gauge-dial', params: { gaugeStyle: 'dial', variant: null } },
];
const THERMO_PRESETS: WidgetPreset[] = [
  { id: 'tubo', label: 'Tubo de vidrio', thumb: 'thermo-tube', params: { look: null, variant: null } },
  { id: 'plano', label: 'Plano', thumb: 'thermo-flat', params: { look: 'flat', variant: null } },
  { id: 'caratula', label: 'Carátula', thumb: 'gauge-dial', params: { look: null, variant: 'arc', gaugeStyle: 'dial' } },
];
const TANK_PRESETS: WidgetPreset[] = [
  { id: 'cilindro', label: 'Cilindro', thumb: 'tank-cylinder', params: { look: null, variant: null } },
  { id: 'plano', label: 'Plano', thumb: 'tank-flat', params: { look: 'flat', variant: null } },
  { id: 'circular', label: 'Circular', thumb: 'tank-round', params: { look: 'round', variant: null } },
  { id: 'esfera', label: 'Esfera 3D', thumb: 'tank-sphere', params: { look: 'sphere', variant: null } },
  { id: 'barra', label: 'Barra', thumb: 'tank-bar', params: { look: null, variant: 'bar', orientation: 'vertical' } },
];
const CLOCK_PRESETS: WidgetPreset[] = [
  { id: 'digital', label: 'Digital', thumb: 'clock-digital', params: { clockStyle: 'digital', format: 'both' } },
  { id: 'numero', label: 'Solo número', thumb: 'clock-number', params: { clockStyle: 'digital', format: 'time' } },
  { id: 'analogico', label: 'Analógico', thumb: 'clock-analog', params: { clockStyle: 'analog', format: 'time' } },
  { id: 'analogico-fecha', label: 'Analógico y fecha', thumb: 'clock-analog-date', params: { clockStyle: 'analog', format: 'both' } },
  { id: 'fecha', label: 'Solo fecha', thumb: 'clock-date', params: { clockStyle: 'digital', format: 'date' } },
];
const CLOCK_COLORS: WidgetPreset[] = [
  { id: 'tablero', label: 'Como el tablero', thumb: 'color', params: { style: null, textColor: null } },
  { id: 'noche', label: 'Noche', thumb: 'color', params: { textColor: null, style: { bg: '#0b1220', textColor: '#e5e7eb', mutedColor: '#94a3b8' } } },
  { id: 'lcd', label: 'LCD', thumb: 'color', params: { textColor: null, style: { bg: '#0d2818', textColor: '#4ade80', mutedColor: '#22c55e', font: 'mono' } } },
  { id: 'neon', label: 'Neón', thumb: 'color', params: { textColor: null, style: { bg: '#000000', textColor: '#22d3ee', mutedColor: '#a78bfa', font: 'mono' } } },
  { id: 'azul', label: 'Azul', thumb: 'color', params: { textColor: null, style: { bg: '#1e3a8a', bg2: '#2563eb', bgAngle: 135, textColor: '#ffffff', mutedColor: '#bfdbfe' } } },
  { id: 'calido', label: 'Cálido', thumb: 'color', params: { textColor: null, style: { bg: '#fff7ed', textColor: '#9a3412', mutedColor: '#c2410c' } } },
  { id: 'papel', label: 'Papel', thumb: 'color', params: { textColor: null, style: { bg: '#ffffff', textColor: '#111827', mutedColor: '#6b7280', font: 'serif' } } },
];
const TEXT_PRESETS: WidgetPreset[] = [
  { id: 'nota', label: 'Nota', thumb: 'text-plain', params: { textStyle: null } },
  { id: 'aviso', label: 'Aviso', thumb: 'text-notice', params: { textStyle: 'notice' } },
  { id: 'destacado', label: 'Destacado', thumb: 'text-highlight', params: { textStyle: 'highlight' } },
  { id: 'verificacion', label: 'Lista de verificación', thumb: 'text-check', params: { textStyle: 'check' } },
  { id: 'pasos', label: 'Pasos', thumb: 'text-steps', params: { textStyle: 'steps' } },
  { id: 'pizarra', label: 'Pizarra', thumb: 'text-board', params: { textStyle: 'board' } },
];
const BANNER_PRESETS: WidgetPreset[] = [
  { id: 'clasico', label: 'Clásico', thumb: 'banner-classic', params: { bannerStyle: null, align: 'left' } },
  { id: 'centrado', label: 'Centrado', thumb: 'banner-center', params: { bannerStyle: 'center', align: 'center' } },
  { id: 'franja', label: 'Con franja', thumb: 'banner-accent', params: { bannerStyle: 'accent', align: 'left' } },
  { id: 'moderno', label: 'Moderno', thumb: 'banner-modern', params: { bannerStyle: 'modern', align: 'left' } },
  { id: 'minimo', label: 'Sin fondo', thumb: 'banner-minimal', params: { bannerStyle: 'minimal', align: 'left' } },
];
const bannerColor = (id: string, label: string, c1: string, c2?: string, angle = 120): WidgetPreset => ({
  id, label, thumb: 'color', params: c2 ? { bgType: 'gradient', bgColor: c1, bgColor2: c2, angle, textColor: null } : { bgType: 'color', bgColor: c1, textColor: null },
});
const BANNER_COLORS: WidgetPreset[] = [
  bannerColor('azul', 'Azul', '#1e3a8a', '#0ea5e9'),
  bannerColor('indigo', 'Índigo', '#05022e'),
  bannerColor('atardecer', 'Atardecer', '#f97316', '#db2777'),
  bannerColor('bosque', 'Bosque', '#065f46', '#10b981'),
  bannerColor('violeta', 'Violeta', '#4c1d95', '#a855f7'),
  bannerColor('grafito', 'Grafito', '#111827', '#374151'),
  bannerColor('claro', 'Claro', '#f1f5f9'),
];
const SEP_PRESETS: WidgetPreset[] = [
  { id: 'linea', label: 'Línea', thumb: 'sep-line', params: { sepStyle: null } },
  { id: 'difuminada', label: 'Difuminada', thumb: 'sep-fade', params: { sepStyle: 'fade' } },
  { id: 'pastilla', label: 'Pastilla', thumb: 'sep-pill', params: { sepStyle: 'pill' } },
  { id: 'pestana', label: 'Pestaña', thumb: 'sep-tab', params: { sepStyle: 'tab' } },
  { id: 'franja', label: 'Franja', thumb: 'sep-band', params: { sepStyle: 'band' } },
  { id: 'titulo', label: 'Título', thumb: 'sep-title', params: { sepStyle: 'title' } },
];
const SEP_COLORS: WidgetPreset[] = [
  ['gris', 'Gris', '#94a3b8'], ['azul', 'Azul', '#2563eb'], ['verde', 'Verde', '#16a34a'],
  ['ambar', 'Ámbar', '#d97706'], ['rojo', 'Rojo', '#dc2626'], ['violeta', 'Violeta', '#7c3aed'],
].map(([id, label, c]) => ({ id, label, thumb: 'color', params: { lineColor: c } }));
const SEMAFORO_RULES = [
  { from: 0, to: 60, name: 'Normal', color: '#2fa35a' },
  { from: 60, to: 80, name: 'Alerta', color: '#f5d142' },
  { from: 80, to: 100, name: 'Crítico', color: '#d7263d' },
];
const ONOFF_RULES = [
  { from: 0, to: 0.5, name: 'Apagado', color: '#9aa0a6' },
  { from: 0.5, to: 1, name: 'Encendido', color: '#2fa35a' },
];
const HEAT_PRESETS: WidgetPreset[] = [
  { id: 'calor', label: 'Escala de calor', thumb: 'heat', params: { colorMode: 'scale', palette: 'calor' } },
  { id: 'frio', label: 'Escala fría', thumb: 'heat', params: { colorMode: 'scale', palette: 'frio' } },
  { id: 'verde', label: 'Escala verde', thumb: 'heat', params: { colorMode: 'scale', palette: 'verde' } },
  { id: 'semaforo', label: 'Semáforo (reglas)', thumb: 'heat', params: { colorMode: 'rules', rules: SEMAFORO_RULES } },
  { id: 'encendido', label: 'Encendido (reglas)', thumb: 'heat', params: { colorMode: 'rules', rules: ONOFF_RULES, aggregation: 'avg', decimals: 2 } },
];

/** Gráfica: cada plantilla fija todas las claves de forma (null = por defecto), así se reconoce cuál está puesta. */
const chartPreset = (id: string, label: string, thumb: string, params: Record<string, any>): WidgetPreset =>
  ({ id, label, thumb, params: { curve: null, fillStyle: null, lineWidth: null, markers: null, dash: null, ...params } });
const CHART_PRESETS: WidgetPreset[] = [
  chartPreset('area-degradada', 'Área degradada', 'chart-area-grad', { chartType: 'area' }),
  chartPreset('area', 'Área', 'chart-area', { chartType: 'area', fillStyle: 'solid' }),
  chartPreset('linea', 'Línea', 'chart-line', { chartType: 'line' }),
  chartPreset('recta', 'Línea recta', 'chart-straight', { chartType: 'line', curve: 'straight' }),
  chartPreset('escalon', 'Escalón', 'chart-step', { chartType: 'line', curve: 'stepline' }),
  chartPreset('puntos', 'Con puntos', 'chart-dots', { chartType: 'line', curve: 'straight', markers: 'Y' }),
  chartPreset('gruesa', 'Línea gruesa', 'chart-thick', { chartType: 'line', lineWidth: 4 }),
  chartPreset('punteada', 'Punteada', 'chart-dash', { chartType: 'line', dash: 'Y' }),
  chartPreset('barras', 'Barras', 'chart-bars', { chartType: 'bar' }),
  chartPreset('barras-degradadas', 'Barras degradadas', 'chart-bars-grad', { chartType: 'bar', fillStyle: 'gradient' }),
];
const CHART_COLORS: WidgetPreset[] = [
  { id: 'sensor', label: 'Del sensor', thumb: 'color', params: { chartPalette: null } },
  ...Object.keys(CHART_PALETTES).map(id => ({ id, label: CHART_PALETTES[id].label, thumb: 'color', params: { chartPalette: id } })),
];

const INDICATOR_DEFAULTS = () => ({ gaugeStyle: 'arc', colorMode: 'gradient', decimals: 1, showTrend: 'Y', showPercent: 'Y', staleMinutes: 30, animate: 'Y' });
const loadIndicator = () => import('./indicator/indicator-widget.component').then(m => m.IndicatorWidgetComponent);

/**
 * Catálogo de tipos de widget. Agregar un tipo = agregar una entrada aquí
 * (y su componente). La página, la galería y el editor se generan a partir de esta lista.
 *
 * Los campos reflejan exactamente lo que cada widget heredado guarda hoy en `parameters`.
 */
export const WIDGET_REGISTRY: WidgetDefinition[] = [
  // ------------------------------------------------------------ Métricas
  {
    type: 'metric', category: 'metricas', label: 'Métrica', icon: 'pulse-outline', defaultColSize: 3,
    description: 'Valor, variación y tendencia.',
    load: () => import('./metric/metric-widget.component').then(m => m.MetricWidgetComponent),
    fields: [
      sensorsField('Sensor', { multiple: false, uom: true, color: true }),
      { kind: 'select', key: 'windowRange', label: 'Ventana para variación y tendencia', tab: 'datos', options: WINDOWS },
      { kind: 'number', key: 'decimals', label: 'Decimales', tab: 'apariencia', min: 0, max: 6 },
      { kind: 'toggle', key: 'showTrend', label: 'Mostrar mini-tendencia', tab: 'apariencia' },
      { kind: 'toggle', key: 'showDelta', label: 'Mostrar variación', tab: 'apariencia' },
    ],
    defaults: () => ({ windowRange: 'last24h', decimals: 1, showTrend: 'Y', showDelta: 'Y' }),
  },
  {
    type: 'number', category: 'metricas', label: 'Número', icon: 'keypad-outline', legacy: true, defaultColSize: 4,
    description: 'Último valor.',
    load: () => import('../components/numeric/numeric.component').then(m => m.NumericComponent),
    fields: [
      sensorsField('Sensores', { multiple: true, uom: true, color: true }),
      { kind: 'select', key: 'size', label: 'Tamaño', tab: 'apariencia', options: [
        { value: '50px', label: 'Pequeño' }, { value: '100px', label: 'Mediano' }, { value: '150px', label: 'Grande' }] },
    ],
  },
  {
    type: 'counter', category: 'metricas', label: 'Contador', icon: 'calculator-outline', defaultColSize: 3,
    description: 'Total, ritmo y meta.',
    load: () => import('../components/counter/counter.component').then(m => m.CounterComponent),
    fields: [
      sensorsField('Sensor', { multiple: false, uom: true, color: true }),
      { kind: 'select', key: 'countMode', label: 'Cómo cuenta', tab: 'datos', options: [
        { value: 'sum', label: 'Suma el valor de cada dato' },
        { value: 'count', label: 'Suma 1 por cada dato' },
        { value: 'cumulative', label: 'El dispositivo manda el total' }] },
      { kind: 'number', key: 'goal', label: 'Meta (opcional)', tab: 'datos', min: 0 },
      { kind: 'number', key: 'decimals', label: 'Decimales', tab: 'apariencia', min: 0, max: 3 },
      { kind: 'toggle', key: 'showRate', label: 'Ritmo por hora', tab: 'apariencia' },
      { kind: 'toggle', key: 'showBars', label: 'Barras por intervalo', tab: 'apariencia' },
      OWN_RANGE,
    ],
    defaults: () => ({ countMode: 'sum', goal: '', decimals: 0, showRate: 'Y', showBars: 'Y' }),
    dateRangeOptions: COUNTER_WINDOWS,
    defaultDateRange: 'today',
  },
  {
    type: 'sparkline', category: 'metricas', label: 'Sparkline', icon: 'trending-up-outline', legacy: true, defaultColSize: 3,
    description: 'Valor con tendencia.',
    load: () => import('../components/sparkline/sparkline.component').then(m => m.SparklineComponent),
    fields: [sensorsField('Sensor', { multiple: false, uom: true, color: true }), OWN_RANGE],
    dateRangeOptions: WINDOWS,
  },
  {
    type: 'availability', category: 'metricas', label: 'Disponibilidad', icon: 'checkmark-circle-outline', legacy: true, defaultColSize: 4,
    description: 'Disponibilidad de máquina.',
    load: () => import('../components/availability-card/availability-card.component').then(m => m.AvailabilityCardComponent),
    fields: [
      { kind: 'machine', key: 'machine_id', label: 'Máquina', tab: 'datos' },
      { kind: 'select', key: 'windowRange', label: 'Ventana de tiempo', tab: 'datos', options: [
        { value: 'today', label: 'Hoy' }, { value: 'last24h', label: 'Últimas 24h' },
        { value: 'last7days', label: 'Últimos 7 días' }, { value: 'thisMonth', label: 'Este mes' }] },
    ],
  },
  {
    type: 'kpi', category: 'metricas', label: 'KPI de paros', icon: 'speedometer-outline', defaultColSize: 3,
    description: 'Disponibilidad, MTBF, MTTR, paros.',
    load: () => import('./kpi/kpi-widget.component').then(m => m.KpiWidgetComponent),
    fields: [
      { kind: 'select', key: 'kpi', label: 'Indicador', tab: 'datos', options: [
        { value: 'availability', label: 'Disponibilidad' }, { value: 'mtbf', label: 'MTBF (entre fallas)' }, { value: 'mttr', label: 'MTTR (reparación)' },
        { value: 'mtta', label: 'MTTA (respuesta)' }, { value: 'stops', label: 'Paros' }, { value: 'down', label: 'Tiempo de paro' }] },
      { kind: 'select', key: 'windowRange', label: 'Periodo', tab: 'datos', options: [
        { value: 'today', label: 'Hoy' }, { value: '24h', label: '24 h' }, { value: '7d', label: '7 días' }, { value: '30d', label: '30 días' }, { value: 'month', label: 'Este mes' }] },
      { kind: 'machine', key: 'machine_id', label: 'Máquina', tab: 'datos', optional: true },
      { kind: 'number', key: 'goal', label: 'Meta (% · minutos · veces)', tab: 'datos', placeholder: 'Sin meta', min: 0 },
      { kind: 'toggle', key: 'showTrend', label: 'Mostrar tendencia', tab: 'apariencia', defaultOn: true },
    ],
    defaults: () => ({ kpi: 'availability', windowRange: '7d', showTrend: 'Y', machine_id: '', machine_name: '' }),
  },
  // ------------------------------------------------------------ Gráficas
  {
    type: 'chart', category: 'graficas', label: 'Serie de tiempo', icon: 'analytics-outline', legacy: true, acceptsRefresh: true, acceptsFill: true, defaultColSize: 6,
    description: 'Línea, área o barras.',
    load: () => import('../components/charts/charts.component').then(m => m.ChartsComponent),
    presets: CHART_PRESETS,
    colorPresets: CHART_COLORS,
    fields: [
      sensorsField('Sensores', { multiple: true, color: true }),
      { kind: 'select', key: 'chartType', label: 'Tipo', tab: 'apariencia', options: [
        { value: 'area', label: 'Área' }, { value: 'line', label: 'Líneas' }, { value: 'bar', label: 'Barras' }] },
      { kind: 'select', key: 'curve', label: 'Trazo', tab: 'apariencia', showWhen: { key: 'chartType', in: ['area', 'line', undefined, null, ''] }, options: [
        { value: '', label: 'Suave' }, { value: 'straight', label: 'Recto' }, { value: 'stepline', label: 'Escalón' }] },
      { kind: 'toggle', key: 'markers', label: 'Marcar cada punto', tab: 'apariencia', showWhen: { key: 'chartType', in: ['area', 'line', undefined, null, ''] } },
      { kind: 'toggle', key: 'navigator', label: 'Barra para acercar y recortar el tiempo', tab: 'apariencia', defaultOn: true },
      { kind: 'number', key: 'yMin', label: 'Eje Y mínimo (opcional)', tab: 'avanzado' },
      { kind: 'number', key: 'yMax', label: 'Eje Y máximo (opcional)', tab: 'avanzado' },
      { kind: 'annotations', key: 'annotations', label: 'Anotaciones', tab: 'avanzado' },
      OWN_RANGE,
    ],
  },
  {
    // Mapa de calor nuevo (2026-12-03): cuadrícula día × hora sin scroll, paletas, leyenda y detalle al pasar el cursor.
    type: 'heatgrid', category: 'graficas', label: 'Mapa de calor', icon: 'grid-outline', acceptsFill: true, defaultColSize: 6,
    description: 'Día × hora, con escala de color.',
    load: () => import('./heatgrid/heatgrid-widget.component').then(m => m.HeatgridWidgetComponent),
    fields: [
      sensorsField('Sensor', { multiple: false, uom: true }),
      { kind: 'select', key: 'aggregation', label: 'Cálculo por hora', tab: 'datos', options: AGGREGATIONS },
      { kind: 'segment', key: 'colorMode', label: 'Colores', tab: 'datos', options: [
        { value: 'scale', label: 'Escala' }, { value: 'rules', label: 'Por reglas' }] },
      { kind: 'swatches', key: 'palette', label: 'Escala', tab: 'datos', showWhen: { key: 'colorMode', in: ['scale', '', null, undefined] },
        options: Object.entries(HEAT_PALETTES).map(([value, p]) => ({ value, label: p.label, css: paletteGradient(value) })) },
      { kind: 'rules', key: 'rules', label: 'Reglas de color', tab: 'datos', showWhen: { key: 'colorMode', in: ['rules'] } },
      { kind: 'toggle', key: 'showValues', label: 'Mostrar valor en cada celda', tab: 'apariencia' },
      { kind: 'toggle', key: 'noSelect', label: 'Desactivar selección de celdas', tab: 'apariencia' },
      { kind: 'range', key: 'cellRadius', label: 'Redondeo de celda', tab: 'apariencia', min: 0, max: 12 },
      { kind: 'number', key: 'decimals', label: 'Decimales', tab: 'avanzado', min: 0, max: 4 },
      { kind: 'number', key: 'scaleMin', label: 'Escala mínima (opcional)', tab: 'avanzado', showWhen: { key: 'colorMode', in: ['scale', '', null, undefined] } },
      { kind: 'number', key: 'scaleMax', label: 'Escala máxima (opcional)', tab: 'avanzado', showWhen: { key: 'colorMode', in: ['scale', '', null, undefined] } },
      OWN_RANGE,
    ],
    presets: HEAT_PRESETS,
    defaults: () => ({ aggregation: 'avg', colorMode: 'scale', palette: 'calor', decimals: 1, showValues: 'N', cellRadius: 3 }),
    dateRangeOptions: HEAT_WINDOWS,
    defaultDateRange: 'last7days',
  },
  {
    type: 'heatmap', category: 'graficas', label: 'Mapa de calor (clásico)', icon: 'grid-outline', legacy: true, acceptsRefresh: true, acceptsFill: true, defaultColSize: 6,
    description: 'Día × hora (versión anterior).',
    load: () => import('../components/heatmap/heatmap.component').then(m => m.HeatmapComponent),
    fields: [
      sensorsField('Sensor', { multiple: false }),
      { kind: 'select', key: 'aggregation', label: 'Tipo de cálculo', tab: 'datos', options: AGGREGATIONS },
      { kind: 'rules', key: 'rules', label: 'Reglas de color', tab: 'datos' },
      { kind: 'toggle', key: 'showNumber', label: 'Mostrar valor', tab: 'apariencia' },
      { kind: 'toggle', key: 'border', label: 'Borde en celda', tab: 'apariencia' },
      { kind: 'toggle', key: 'shades', label: 'Degradado entre reglas', tab: 'apariencia' },
      { kind: 'range', key: 'radius', label: 'Redondeo de celda', tab: 'apariencia', min: 0, max: 100 },
      OWN_RANGE,
    ],
  },
  // ------------------------------------------------------------ Indicadores
  {
    type: 'indicator', category: 'indicadores', label: 'Indicador', icon: 'speedometer-outline', defaultColSize: 3,
    description: 'Gauge, termómetro, tanque o barra.',
    load: loadIndicator,
    fields: indicatorFields('any'),
    defaults: () => ({ ...INDICATOR_DEFAULTS(), variant: 'arc' }),
  },
  {
    type: 'gauge', category: 'indicadores', label: 'Gauge', icon: 'speedometer-outline', defaultColSize: 4,
    description: 'Arco, aguja o carátula.',
    load: loadIndicator,
    fields: indicatorFields('arc').filter(f => f.key !== 'gaugeStyle'),
    presets: GAUGE_PRESETS,
    defaults: INDICATOR_DEFAULTS,
  },
  {
    type: 'thermo', category: 'indicadores', label: 'Termómetro', icon: 'thermometer-outline', defaultColSize: 3,
    description: 'Tubo de vidrio con escala.',
    load: loadIndicator,
    fields: indicatorFields('thermo'),
    presets: THERMO_PRESETS,
    defaults: INDICATOR_DEFAULTS,
  },
  {
    type: 'watertank', category: 'indicadores', label: 'Nivel', icon: 'beaker-outline', defaultColSize: 3,
    description: 'Tanque con nivel y %.',
    load: loadIndicator,
    fields: indicatorFields('tank'),
    presets: TANK_PRESETS,
    defaults: INDICATOR_DEFAULTS,
  },
  {
    type: 'progressbar', category: 'indicadores', label: 'Barra de progreso', icon: 'stats-chart-outline', defaultColSize: 4,
    description: 'Barra con meta.',
    load: loadIndicator,
    fields: indicatorFields('bar'),
    defaults: () => ({ ...INDICATOR_DEFAULTS(), orientation: 'horizontal' }),
  },
  {
    type: 'onoff', category: 'indicadores', label: 'On / Off', icon: 'power-outline', defaultColSize: 3,
    description: 'Encendido / apagado.',
    load: () => import('../components/onoff/onoff.component').then(m => m.OnoffComponent),
    fields: [
      sensorsField('Sensor', { multiple: false, uom: true, onOff: true }),
      { kind: 'segment', key: 'variant', label: 'Estilo', tab: 'apariencia', options: [
        { value: 'real', label: 'Equipo' }, { value: 'icon', label: 'Icono' }, { value: 'pill', label: 'Etiqueta' },
        { value: 'pilot', label: 'Piloto' }] },
      { kind: 'icon', key: 'selectedIcon', label: 'Icono', tab: 'apariencia', equipArtWhen: { key: 'variant', value: 'real' },
        showWhen: { key: 'variant', in: ['real', 'icon', 'pill', 'indicator', undefined, null, ''] },
        options: ONOFF_ICONS.map(i => ({ value: i.value, label: i.label, paths: [...i.paths, ...(i.spinPaths || [])] })) },
      { kind: 'text', key: 'onLabel', label: 'Texto encendido', tab: 'apariencia' },
      { kind: 'text', key: 'offLabel', label: 'Texto apagado', tab: 'apariencia' },
      { kind: 'color', key: 'onColor', label: 'Color encendido', tab: 'apariencia' },
      { kind: 'color', key: 'offColor', label: 'Color apagado', tab: 'apariencia' },
      { kind: 'toggle', key: 'showValue', label: 'Mostrar valor', tab: 'apariencia' },
      { kind: 'color', key: 'equipColor', label: 'Color del equipo', tab: 'apariencia', showWhen: { key: 'variant', in: ['real'] } },
      { kind: 'toggle', key: 'pulse', label: 'Pulso al encender', tab: 'apariencia', showWhen: { key: 'variant', in: ['real', 'pilot'] } },
      { kind: 'toggle', key: 'animate', label: 'Animaciones', tab: 'apariencia', defaultOn: true,
        showWhen: { key: 'variant', in: ['real', 'icon', 'pill', 'pilot', 'indicator', undefined, null, ''] } },
      { kind: 'toggle', key: 'invert', label: 'Invertir (0 = encendido)', tab: 'avanzado' },
    ],
    defaults: () => ({ variant: 'real', selectedIcon: 'power', onLabel: 'Encendido', offLabel: 'Apagado', onColor: '#22c55e', offColor: '#9aa0a6', equipColor: '#1f5fa8',
      showValue: 'Y', pulse: 'N', invert: 'N', animate: 'Y' }),
  },
  // ------------------------------------------------------------ Control (envían comandos por MQTT; ver widgets/control)
  {
    type: 'switch', category: 'control', label: 'Interruptor', icon: 'toggle-outline', defaultColSize: 3,
    description: 'Enciende o apaga un equipo.',
    load: () => import('./control/control-widget.component').then(m => m.ControlWidgetComponent),
    fields: [
      sensorsField('Sensor de estado', { multiple: false, uom: true }),
      { kind: 'number', key: 'onValue', label: 'Valor al encender', tab: 'datos' },
      { kind: 'number', key: 'offValue', label: 'Valor al apagar', tab: 'datos' },
      { kind: 'text', key: 'onLabel', label: 'Texto encendido', tab: 'apariencia' },
      { kind: 'text', key: 'offLabel', label: 'Texto apagado', tab: 'apariencia' },
      { kind: 'color', key: 'activeColor', label: 'Color', tab: 'apariencia' },
      { kind: 'toggle', key: 'confirm', label: 'Pedir confirmación', tab: 'avanzado' },
      { kind: 'toggle', key: 'operators', label: 'Permitir a Visualizador y Andon', tab: 'avanzado' },
    ],
    defaults: () => ({ onValue: 1, offValue: 0, onLabel: 'Encendido', offLabel: 'Apagado', activeColor: '#22c55e', confirm: 'Y', operators: 'N' }),
  },
  {
    type: 'button', category: 'control', label: 'Botón', icon: 'radio-button-on-outline', defaultColSize: 3,
    description: 'Envía un valor fijo (arranque, reinicio…).',
    load: () => import('./control/control-widget.component').then(m => m.ControlWidgetComponent),
    fields: [
      sensorsField('Sensor destino', { multiple: false, uom: true }),
      { kind: 'number', key: 'sendValue', label: 'Valor a enviar', tab: 'datos' },
      { kind: 'text', key: 'buttonLabel', label: 'Texto del botón', tab: 'apariencia' },
      { kind: 'color', key: 'activeColor', label: 'Color', tab: 'apariencia' },
      { kind: 'toggle', key: 'confirm', label: 'Pedir confirmación', tab: 'avanzado' },
      { kind: 'toggle', key: 'operators', label: 'Permitir a Visualizador y Andon', tab: 'avanzado' },
    ],
    defaults: () => ({ sendValue: 1, buttonLabel: 'Enviar', activeColor: '#2563eb', confirm: 'Y', operators: 'N' }),
  },
  {
    type: 'slider', category: 'control', label: 'Deslizador', icon: 'options-outline', defaultColSize: 4,
    description: 'Ajusta un valor (velocidad, temperatura…).',
    load: () => import('./control/control-widget.component').then(m => m.ControlWidgetComponent),
    fields: [
      sensorsField('Sensor destino', { multiple: false, uom: true }),
      { kind: 'number', key: 'min', label: 'Mínimo', tab: 'datos' },
      { kind: 'number', key: 'max', label: 'Máximo', tab: 'datos' },
      { kind: 'number', key: 'step', label: 'Paso', tab: 'datos', min: 0 },
      { kind: 'color', key: 'activeColor', label: 'Color', tab: 'apariencia' },
      { kind: 'toggle', key: 'confirm', label: 'Pedir confirmación', tab: 'avanzado' },
      { kind: 'toggle', key: 'operators', label: 'Permitir a Visualizador y Andon', tab: 'avanzado' },
    ],
    defaults: () => ({ min: 0, max: 100, step: 1, activeColor: '#f59e0b', confirm: 'N', operators: 'N' }),
  },
  {
    type: 'input', category: 'control', label: 'Entrada de valor', icon: 'create-outline', defaultColSize: 4,
    description: 'Escribe un número y envíalo al equipo (consigna, conteo…).',
    load: () => import('./control/control-widget.component').then(m => m.ControlWidgetComponent),
    fields: [
      sensorsField('Sensor destino', { multiple: false, uom: true }),
      { kind: 'number', key: 'min', label: 'Mínimo (opcional)', tab: 'datos' },
      { kind: 'number', key: 'max', label: 'Máximo (opcional)', tab: 'datos' },
      { kind: 'text', key: 'placeholder', label: 'Texto de ayuda', tab: 'apariencia' },
      { kind: 'text', key: 'buttonLabel', label: 'Texto del botón', tab: 'apariencia' },
      { kind: 'color', key: 'activeColor', label: 'Color', tab: 'apariencia' },
      { kind: 'toggle', key: 'confirm', label: 'Pedir confirmación', tab: 'avanzado' },
      { kind: 'toggle', key: 'operators', label: 'Permitir a Visualizador y Andon', tab: 'avanzado' },
    ],
    defaults: () => ({ buttonLabel: 'Enviar', placeholder: 'Valor', activeColor: '#2563eb', confirm: 'N', operators: 'N' }),
  },
  // ------------------------------------------------------------ Tablas
  {
    type: 'table', category: 'tablas', label: 'Tabla de sensores', icon: 'list-outline', legacy: true, defaultColSize: 6,
    description: 'Varios sensores.',
    load: () => import('../components/sensor-table/sensor-table.component').then(m => m.SensorTableComponent),
    fields: [sensorsField('Sensores', { multiple: true, uom: true, minMax: true })],
  },
  {
    type: 'alerts', category: 'tablas', label: 'Feed de alertas', icon: 'notifications-outline', legacy: true, defaultColSize: 4,
    description: 'Alertas en vivo.',
    load: () => import('../components/alerts-feed/alerts-feed.component').then(m => m.AlertsFeedComponent),
    fields: [
      { kind: 'number', key: 'limit', label: 'Máximo de registros', tab: 'datos', min: 1, max: 100 },
      { kind: 'statuses', key: 'statuses', label: 'Estados a mostrar', tab: 'datos', options: ALERT_STATUSES },
    ],
  },
  // ------------------------------------------------------------ Mapas
  {
    type: 'plantmap', category: 'mapas', label: 'Mapa de planta', icon: 'map-outline', legacy: true, defaultColSize: 6,
    description: 'Estado de la planta.',
    load: () => import('../components/plant-map/plant-map.component').then(m => m.PlantMapComponent),
    fields: [
      { kind: 'toggle', key: 'showPlant', label: 'Planta', tab: 'datos', defaultOn: true },
      { kind: 'toggle', key: 'showDevices', label: 'Dispositivos', tab: 'datos', defaultOn: true },
      { kind: 'mappoints', key: 'points', label: 'Puntos propios', tab: 'datos' },
      { kind: 'select', key: 'zoom', label: 'Zoom inicial', tab: 'apariencia', options: [
        { value: '', label: 'Automático' }, { value: 5, label: 'País' }, { value: 9, label: 'Región' }, { value: 12, label: 'Ciudad' },
        { value: 15, label: 'Zona' }, { value: 17, label: 'Planta' }, { value: 19, label: 'Detalle' }] },
      { kind: 'select', key: 'mapStyle', label: 'Estilo del mapa', tab: 'apariencia', options: [
        { value: 'streets', label: 'Calles' }, { value: 'satellite', label: 'Satélite' }, { value: 'dark', label: 'Oscuro' }] },
      { kind: 'toggle', key: 'showLabels', label: 'Etiquetas siempre visibles', tab: 'apariencia' },
      { kind: 'toggle', key: 'zoomButtons', label: 'Botones de zoom', tab: 'apariencia', defaultOn: true },
    ],
    defaults: () => ({ showPlant: 'Y', showDevices: 'Y', points: [], zoom: '', mapStyle: 'streets', showLabels: 'N', zoomButtons: 'Y' }),
  },
  {
    type: 'scada', category: 'mapas', label: 'SCADA', icon: 'git-network-outline', defaultColSize: 8,
    description: 'Diagrama de proceso animado.',
    load: () => import('./scada/scada-widget.component').then(m => m.ScadaWidgetComponent),
    fields: [
      { kind: 'scada', key: 'scada', label: 'Diagrama', tab: 'datos' },
      { kind: 'toggle', key: 'showTitle', label: 'Mostrar encabezado', tab: 'apariencia', defaultOn: true },
    ],
    defaults: () => ({ scada: starterScada(), showTitle: 'Y' }),
  },
  // ------------------------------------------------------------ Contenido (sin datos de sensores)
  {
    type: 'banner', category: 'contenido', label: 'Banner', icon: 'browsers-outline', defaultColSize: 12,
    description: 'Título con fondo.',
    load: () => import('./content/banner-widget.component').then(m => m.BannerWidgetComponent),
    fields: [
      { kind: 'text', key: 'title', label: 'Título', tab: 'datos' },
      { kind: 'text', key: 'subtitle', label: 'Subtítulo', tab: 'datos' },
      { kind: 'image', key: 'imageKey', label: 'Imagen (opcional)', tab: 'datos' },
      { kind: 'text', key: 'link', label: 'Enlace (opcional)', tab: 'datos', placeholder: 'https://… o /dashboard/1' },
      { kind: 'select', key: 'bgType', label: 'Fondo', tab: 'apariencia', options: [
        { value: 'color', label: 'Color' }, { value: 'gradient', label: 'Degradado' }] },
      { kind: 'color', key: 'bgColor', label: 'Color 1', tab: 'apariencia' },
      { kind: 'color', key: 'bgColor2', label: 'Color 2', tab: 'apariencia' },
      { kind: 'range', key: 'angle', label: 'Ángulo del degradado', tab: 'apariencia', min: 0, max: 360 },
      { kind: 'select', key: 'imageMode', label: 'Imagen', tab: 'apariencia', options: [
        { value: 'cover', label: 'Cubrir' }, { value: 'contain', label: 'Ajustar' }, { value: 'logo', label: 'Logo junto al texto' }] },
      { kind: 'range', key: 'overlay', label: 'Oscurecer imagen (%)', tab: 'apariencia', min: 0, max: 90 },
      { kind: 'color', key: 'textColor', label: 'Color del texto', tab: 'apariencia' },
      { kind: 'select', key: 'align', label: 'Alineación', tab: 'apariencia', options: ALIGN },
    ],
    // sin textColor: blanco o negro según el fondo
    presets: BANNER_PRESETS,
    colorPresets: BANNER_COLORS,
    defaults: () => ({ title: 'Planta 1', subtitle: 'Resumen de producción', bgType: 'gradient', bgColor: '#1e3a8a',
      bgColor2: '#0ea5e9', angle: 120, imageMode: 'cover', overlay: 30, align: 'left' }),
  },
  {
    type: 'text', category: 'contenido', label: 'Texto', icon: 'text-outline', defaultColSize: 4,
    description: 'Notas e instrucciones.',
    load: () => import('./content/text-widget.component').then(m => m.TextWidgetComponent),
    fields: [
      { kind: 'textarea', key: 'text', label: 'Texto', tab: 'datos', rows: 6, placeholder: '# Título\n**negrita**, *cursiva*\n- lista' },
      { kind: 'toggle', key: 'showTitle', label: 'Mostrar encabezado', tab: 'apariencia' },
      { kind: 'range', key: 'fontSize', label: 'Tamaño de letra', tab: 'apariencia', min: 10, max: 48 },
      { kind: 'select', key: 'align', label: 'Alineación', tab: 'apariencia', options: [...ALIGN, { value: 'justify', label: 'Justificado' }] },
      { kind: 'color', key: 'textColor', label: 'Color del texto', tab: 'apariencia' },
      { kind: 'color', key: 'accentColor', label: 'Color de la plantilla', tab: 'apariencia', showWhen: { key: 'textStyle', in: ['notice', 'highlight', 'check', 'steps'] } },
      { kind: 'swatches', key: 'accentColor', label: 'Color de la pizarra', tab: 'apariencia', showWhen: { key: 'textStyle', in: ['board'] }, options: [
        { value: '#264236', label: 'Verde', css: '#264236' }, { value: '#1f2937', label: 'Negra', css: '#1f2937' }, { value: '#1e3a5f', label: 'Azul', css: '#1e3a5f' },
        { value: '#4a2c2a', label: 'Vino', css: '#4a2c2a' }, { value: '#f8fafc', label: 'Blanca', css: '#f8fafc' }, { value: '#fef3c7', label: 'Crema', css: '#fef3c7' }] },
      { kind: 'color', key: 'accentColor', label: 'Otro color de pizarra', tab: 'apariencia', showWhen: { key: 'textStyle', in: ['board'] } },
      { kind: 'color', key: 'frameColor', label: 'Color del marco', tab: 'apariencia', showWhen: { key: 'textStyle', in: ['board'] } },
    ],
    split: true,
    presets: TEXT_PRESETS,
    defaults: () => ({ text: '## Indicaciones\n- Revisar paros\n- **Turno A**: meta 500 pzs', showTitle: 'N', fontSize: 15, align: 'left' }),
  },
  {
    type: 'image', category: 'contenido', label: 'Imagen', icon: 'image-outline', defaultColSize: 4,
    description: 'Logo, plano o foto.',
    load: () => import('./content/image-widget.component').then(m => m.ImageWidgetComponent),
    fields: [
      { kind: 'image', key: 'imageKey', label: 'Imagen', tab: 'datos' },
      { kind: 'text', key: 'link', label: 'Enlace (opcional)', tab: 'datos', placeholder: 'https://… o /dashboard/1' },
      { kind: 'text', key: 'alt', label: 'Descripción (accesibilidad)', tab: 'avanzado' },
      { kind: 'select', key: 'fit', label: 'Ajuste', tab: 'apariencia', options: [
        { value: 'contain', label: 'Ajustar' }, { value: 'cover', label: 'Cubrir' }, { value: 'fill', label: 'Estirar' }] },
      { kind: 'toggle', key: 'showTitle', label: 'Mostrar encabezado', tab: 'apariencia' },
    ],
    defaults: () => ({ fit: 'contain', showTitle: 'N' }),
  },
  {
    type: 'clock', category: 'contenido', label: 'Reloj', icon: 'time-outline', defaultColSize: 3,
    description: 'Hora y fecha.',
    load: () => import('./content/clock-widget.component').then(m => m.ClockWidgetComponent),
    fields: [
      { kind: 'range', key: 'clockSize', label: 'Tamaño', tab: 'apariencia', min: 20, max: 120, showWhen: { key: 'clockStyle', in: ['digital', '', null, undefined] } },
      { kind: 'color', key: 'textColor', label: 'Color', tab: 'apariencia' },
      { kind: 'toggle', key: 'showTitle', label: 'Mostrar encabezado', tab: 'apariencia' },
      { kind: 'select', key: 'format', label: 'Mostrar', tab: 'avanzado', options: [
        { value: 'both', label: 'Hora y fecha' }, { value: 'time', label: 'Solo hora' }, { value: 'date', label: 'Solo fecha' }] },
      { kind: 'select', key: 'timeZone', label: 'Zona horaria', tab: 'avanzado', options: TIME_ZONES },
      { kind: 'toggle', key: 'hour24', label: 'Formato 24 h', tab: 'avanzado', showWhen: { key: 'clockStyle', in: ['digital', '', null, undefined] } },
      { kind: 'toggle', key: 'showSeconds', label: 'Segundos', tab: 'avanzado' },
    ],
    presets: CLOCK_PRESETS,
    colorPresets: CLOCK_COLORS,
    defaults: () => ({ clockStyle: 'digital', format: 'both', timeZone: '', hour24: 'Y', showSeconds: 'N', clockSize: 48, showTitle: 'N' }),
  },
  {
    type: 'separator', category: 'contenido', label: 'Separador', icon: 'remove-outline', defaultColSize: 12,
    description: 'Divide secciones.',
    load: () => import('./content/separator-widget.component').then(m => m.SeparatorWidgetComponent),
    fields: [
      { kind: 'text', key: 'label', label: 'Etiqueta (opcional)', tab: 'datos' },
      { kind: 'select', key: 'labelAlign', label: 'Etiqueta', tab: 'apariencia', options: [
        { value: 'center', label: 'Centrada' }, { value: 'left', label: 'A la izquierda' }] },
      { kind: 'select', key: 'lineStyle', label: 'Línea', tab: 'apariencia', options: [
        { value: 'solid', label: 'Continua' }, { value: 'dashed', label: 'Guiones' }, { value: 'dotted', label: 'Puntos' }, { value: 'none', label: 'Sin línea' }] },
      { kind: 'color', key: 'lineColor', label: 'Color', tab: 'apariencia' },
    ],
    presets: SEP_PRESETS,
    colorPresets: SEP_COLORS,
    defaults: () => ({ label: 'Sección', labelAlign: 'center', lineStyle: 'solid', lineColor: '#94a3b8' }),
  },
];

// Tamaño del contenido (todos los tipos que se pueden escalar; ver widget-scale.ts).
const SCALE_FIELD: ConfigField = { kind: 'select', key: 'contentScale', label: 'Tamaño del contenido', tab: 'apariencia', options: SCALE_OPTIONS };
for (const d of WIDGET_REGISTRY) if (canScale(d.type)) d.fields = [...(d.fields || []), SCALE_FIELD];

const BY_TYPE = new Map(WIDGET_REGISTRY.map(d => [d.type, d]));

export function getWidgetDefinition(type: string | undefined | null): WidgetDefinition | undefined {
  return type ? BY_TYPE.get(type) : undefined;
}

export function widgetsByCategory(): { category: WidgetCategory; items: WidgetDefinition[] }[] {
  const order: WidgetCategory[] = ['metricas', 'graficas', 'tablas', 'mapas', 'indicadores', 'control', 'contenido'];
  return order
    .map(category => ({ category, items: WIDGET_REGISTRY.filter(d => d.category === category) }))
    .filter(group => group.items.length > 0);
}
