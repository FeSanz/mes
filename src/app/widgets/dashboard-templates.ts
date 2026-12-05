import { buildCreateBody, createDraft } from './widget-config';
import { GridLayout } from './widget-layout';
import { DashboardExport, EXPORT_FORMAT, EXPORT_VERSION, ExportWidget, TransferRef, catalogIndex } from './dashboard-transfer';
import { SensorKind, sensorKind } from '../models/sensor-icons';

/**
 * Plantillas predefinidas de tablero (Fase 6b). Usan el mismo formato que "Exportar JSON" y se cargan con
 * el flujo de importación: los sensores/máquinas son marcadores (`tpl…`) que se asignan al importar.
 */
export interface DashboardTemplate { id: string; name: string; description: string; icon: string; build: () => DashboardExport; }

const SENSOR_COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626'];

const sensor = (n: number, label: string, uom = '') => ({
  sensor_id: 'tpl' + n, sensor_name: label, machine_id: '', color: SENSOR_COLORS[(n - 1) % SENSOR_COLORS.length],
  min: 0, max: 100, uom, minColor: '#ff8300', maxColor: '#198bfd',
});

function widget(type: string, name: string, layout: GridLayout, params: Record<string, any> = {}, color = '#1e3a8a'): ExportWidget {
  const draft = createDraft(type, [], 0);
  const body = buildCreateBody({ ...draft, name, color, params: { ...draft.params, ...params } }, { groupId: 0, userId: 0, index: 0 });
  const parameters: Record<string, any> = { ...body.parameters, layout };
  if (!params['sensors']) parameters['sensors'] = [];
  if (!('machine_id' in params)) { delete parameters['machine_id']; delete parameters['machine_name']; }
  return { name, color, borderFlag: 'Y', dateRange: body.dateRange, colSize: layout.w, parameters };
}

const L = (x: number, y: number, w: number, h: number): GridLayout => ({ x, y, w, h });

function pack(name: string, widgets: ExportWidget[]): DashboardExport {
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt: '', name, widgets };
}

export const DASHBOARD_TEMPLATES: DashboardTemplate[] = [
  {
    id: 'machine', name: 'Monitoreo de máquina', icon: 'pulse-outline',
    description: 'Estado, 3 métricas y su tendencia.',
    build: () => pack('Monitoreo de máquina', [
      widget('banner', 'Encabezado', L(0, 0, 12, 4), { title: 'Máquina 1', subtitle: 'Monitoreo en vivo' }),
      widget('onoff', 'Estado', L(0, 4, 3, 6), { sensors: [sensor(1, 'Sensor de marcha')] }),
      widget('metric', 'Temperatura', L(3, 4, 3, 6), { sensors: [sensor(2, 'Temperatura', '°C')] }),
      widget('metric', 'Presión', L(6, 4, 3, 6), { sensors: [sensor(3, 'Presión', 'bar')] }),
      widget('metric', 'Consumo', L(9, 4, 3, 6), { sensors: [sensor(4, 'Consumo', 'kW')] }),
      widget('chart', 'Tendencia', L(0, 10, 8, 9), { sensors: [sensor(2, 'Temperatura', '°C'), sensor(3, 'Presión', 'bar')] }),
      widget('indicator', 'Temperatura actual', L(8, 10, 4, 9), { sensors: [sensor(2, 'Temperatura', '°C')] }),
    ]),
  },
  {
    id: 'production', name: 'Producción del turno', icon: 'calculator-outline',
    description: 'Piezas, meta, ritmo y paros.',
    build: () => pack('Producción del turno', [
      widget('counter', 'Piezas del turno', L(0, 0, 4, 7), { sensors: [sensor(1, 'Contador de piezas', 'pz')], goal: 500 }),
      widget('availability', 'Disponibilidad', L(4, 0, 4, 7), { machine_id: 'tplM1', machine_name: 'Máquina principal' }),
      widget('clock', 'Hora', L(8, 0, 4, 7)),
      widget('chart', 'Piezas por hora', L(0, 7, 8, 9), { sensors: [sensor(1, 'Contador de piezas', 'pz')], chartType: 'bar' }),
      widget('alerts', 'Paros y alertas', L(8, 7, 4, 9)),
    ]),
  },
  {
    id: 'andon', name: 'Pantalla Andon (TV)', icon: 'tv-outline',
    description: 'Para modo TV: hora, estados y alertas.',
    build: () => pack('Pantalla Andon', [
      widget('banner', 'Encabezado', L(0, 0, 9, 4), { title: 'Línea 1', subtitle: 'Estado de la línea' }),
      widget('clock', 'Hora', L(9, 0, 3, 4)),
      widget('onoff', 'Máquina 1', L(0, 4, 3, 6), { sensors: [sensor(1, 'Marcha máquina 1')], variant: 'indicator' }),
      widget('onoff', 'Máquina 2', L(3, 4, 3, 6), { sensors: [sensor(2, 'Marcha máquina 2')], variant: 'indicator' }),
      widget('onoff', 'Máquina 3', L(6, 4, 3, 6), { sensors: [sensor(3, 'Marcha máquina 3')], variant: 'indicator' }),
      widget('counter', 'Piezas', L(9, 4, 3, 6), { sensors: [sensor(4, 'Contador de piezas', 'pz')] }),
      widget('alerts', 'Alertas abiertas', L(0, 10, 12, 8)),
    ]),
  },
];

// ------------------------------------------------------------------ tablero desde un dispositivo (2026-12-04)
const DEVICE_COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];
/** Widget que mejor muestra cada tipo de medición. */
const KIND_WIDGET: Partial<Record<SensorKind, string>> = {
  onoff: 'onoff', alarm: 'onoff', counter: 'counter', temperature: 'thermo', level: 'watertank',
  pressure: 'gauge', speed: 'gauge', vibration: 'gauge', power: 'gauge', current: 'gauge', voltage: 'gauge', frequency: 'gauge', flow: 'gauge',
  humidity: 'gauge', percent: 'gauge', battery: 'gauge',
};
const KIND_UOM: Partial<Record<SensorKind, string>> = {
  temperature: '°C', humidity: '%', pressure: 'bar', level: '%', power: 'kW', energy: 'kWh', voltage: 'V', current: 'A', frequency: 'Hz',
  vibration: 'mm/s', percent: '%', battery: '%', weight: 'kg',
};
const ORDER: Record<string, number> = { onoff: 0, counter: 1, gauge: 2, thermo: 3, watertank: 4, metric: 5 };

/** Máximo "redondo" para la escala a partir del último valor (sin historial no se puede saber más). */
export function niceMax(kind: SensorKind, last: any): number {
  if (kind === 'humidity' || kind === 'percent' || kind === 'level' || kind === 'battery') return 100;
  const v = Math.abs(Number(last));
  if (!Number.isFinite(v) || v === 0) return 100;
  const target = v * 1.5, pow = Math.pow(10, Math.floor(Math.log10(target)));
  const step = [1, 2, 2.5, 5, 10].find(m => m * pow >= target) || 10;
  return Math.round(step * pow * 100) / 100;
}

/**
 * Tablero armado con los sensores de un dispositivo: un widget por sensor (según lo que mide) y una gráfica con las mediciones.
 * Usa los sensores reales (no marcadores), así que se importa sin pedir nada más.
 */
export function deviceTemplate(machine: any): DashboardExport {
  const name = String(machine?.machine_name || 'Dispositivo');
  const sensors: any[] = (machine?.sensors || []).slice(0, 16);
  const items = sensors.map((s, i) => {
    const kind = sensorKind(s);
    const type = KIND_WIDGET[kind] || 'metric';
    const ref = {
      sensor_id: String(s.sensor_id), sensor_name: s.sensor_name || s.sensor_var || 'Sensor', machine_id: String(machine.machine_id),
      color: s.sensor_color || DEVICE_COLORS[i % DEVICE_COLORS.length], min: 0, max: niceMax(kind, s.last_value), uom: KIND_UOM[kind] || '',
      minColor: '#ff8300', maxColor: '#198bfd',
    };
    return { kind, type, ref };
  }).sort((a, b) => (ORDER[a.type] ?? 9) - (ORDER[b.type] ?? 9));

  const widgets: ExportWidget[] = [widget('banner', 'Encabezado', L(0, 0, 12, 4), { title: name, subtitle: 'Monitoreo en vivo' })];
  let x = 0, y = 4;
  const H = 7;
  for (const it of items) {
    const w = 3;
    if (x + w > 12) { x = 0; y += H; }
    const extra: Record<string, any> = it.type === 'onoff' && it.kind === 'alarm' ? { variant: 'indicator' } : {};
    widgets.push(widget(it.type, it.ref.sensor_name, L(x, y, w, H), { sensors: [it.ref], ...extra }, it.ref.color));
    x += w;
  }
  if (items.length) y += H;
  const series = items.filter(it => it.type !== 'onoff').slice(0, 6).map(it => it.ref);
  if (series.length) widgets.push(widget('chart', 'Tendencia', L(0, y, 12, 9), { sensors: series }));
  return pack(name, widgets);
}

/** Para plantillas: asigna sensores/máquinas del catálogo en orden (el usuario puede cambiarlos). */
export function autoAssign(refs: TransferRef[], machines: any[]): Record<string, string> {
  const idx = catalogIndex(machines);
  const sensors = [...idx.sensors.keys()];
  const machineIds = [...idx.machines.keys()];
  const map: Record<string, string> = {};
  let s = 0, m = 0;
  for (const r of refs) {
    const key = r.kind + ':' + r.id;
    if (r.kind === 'sensor') map[key] = idx.sensors.has(r.id) ? r.id : (sensors[s++] ?? '');
    else map[key] = idx.machines.has(r.id) ? r.id : (machineIds[m++] ?? '');
  }
  return map;
}
