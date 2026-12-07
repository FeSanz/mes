import { WIDGET_REGISTRY, getWidgetDefinition } from './widget-registry';
import { ConfigField } from './widget-types';
import { applyPreset, createDraft, sensorConfig } from './widget-config';
import { ExportWidget } from './dashboard-transfer';
import { GRID_COLUMNS, defaultHeight } from './widget-layout';
import { DASHBOARD_THEMES, themeSettings, tintTheme } from './dashboard-themes';
import { RANGE_SUPPORT } from './dashboard-range';

/**
 * Tableros a partir de una descripción (2026-12-07).
 * El servidor devuelve un borrador ya validado (tipo, tamaño, sensores y parámetros simples);
 * aquí se convierte en widgets con el mismo formato de exportar/importar.
 */

/** Tipos que el asistente puede usar. Sin control (mandan órdenes), SCADA, mapa ni imagen. */
export const AI_WIDGET_TYPES = [
  'metric', 'number', 'counter', 'sparkline', 'availability', 'kpi', 'chart', 'heatgrid',
  'indicator', 'gauge', 'thermo', 'watertank', 'progressbar', 'onoff', 'table', 'alerts',
  'banner', 'text', 'clock', 'separator',
];

/** Alto sugerido al asistente: más compacto que el de un widget creado a mano. */
const AI_HEIGHT: Record<string, number> = {
  metric: 3, number: 3, counter: 3, sparkline: 3, kpi: 3, availability: 5, chart: 6, heatgrid: 6,
  indicator: 5, gauge: 5, thermo: 5, watertank: 5, progressbar: 3, onoff: 4, table: 6, alerts: 6,
  banner: 2, text: 3, clock: 3, separator: 2,
};

const SIMPLE_KINDS = ['text', 'textarea', 'number', 'range', 'color', 'toggle', 'select', 'segment', 'swatches', 'icon', 'statuses'];

export interface AiDraftWidget {
  type: string; name: string; w: number; h: number; sensors: number[]; machine: number | null;
  range: string | null; preset: string | null; params: Record<string, any>;
}
export interface AiDraftDashboard { name: string; description: string; theme: string | null; tint: string | null; widgets: AiDraftWidget[]; }

/** Ventanas de tiempo que entiende el tipo (columna date_range). */
const rangesOf = (type: string, own?: { value: any }[]): string[] => (own?.length ? own.map(o => String(o.value)) : RANGE_SUPPORT[type] || []);

/** Catálogo compacto que se le manda al servidor (sale del registro de widgets). */
export function aiCatalog(): any[] {
  return WIDGET_REGISTRY.filter(d => AI_WIDGET_TYPES.includes(d.type)).map(d => {
    const cfg = sensorConfig(d);
    return {
      type: d.type,
      label: d.label,
      description: d.description,
      w: d.defaultColSize,
      h: AI_HEIGHT[d.type] ?? Math.min(defaultHeight(d.type), 6),
      sensors: cfg ? (cfg.multiple ? 'many' : 'one') : 'none',
      machine: d.fields.some(f => f.kind === 'machine' && !(f as any).optional),
      ranges: rangesOf(d.type, d.dateRangeOptions),
      presets: (d.presets || []).map(p => p.id),
      fields: d.fields.filter(f => SIMPLE_KINDS.includes(f.kind)).map((f: ConfigField) => ({
        key: f.key, kind: f.kind, label: (f as any).label,
        ...('options' in f && Array.isArray((f as any).options) ? { options: (f as any).options.map((o: any) => o.value).filter((v: any) => v !== '' && v !== null && v !== undefined) } : {}),
        ...('min' in f && typeof (f as any).min === 'number' ? { min: (f as any).min } : {}),
        ...('max' in f && typeof (f as any).max === 'number' ? { max: (f as any).max } : {}),
      })),
    };
  });
}

export const aiThemes = () => DASHBOARD_THEMES.filter(t => t.id !== 'original').map(t => ({ id: t.id, label: t.label }));

/** Acomoda en orden, de izquierda a derecha; baja de renglón cuando no cabe. */
export function packLayouts(sizes: { w: number; h: number }[]): { x: number; y: number; w: number; h: number }[] {
  const out: { x: number; y: number; w: number; h: number }[] = [];
  let x = 0, y = 0, rowH = 0;
  for (const s of sizes) {
    const w = Math.min(Math.max(Math.round(s.w) || 4, 2), GRID_COLUMNS);
    const h = Math.min(Math.max(Math.round(s.h) || 4, 2), 16);
    if (x + w > GRID_COLUMNS) { x = 0; y += rowH; rowH = 0; }
    out.push({ x, y, w, h });
    x += w;
    rowH = Math.max(rowH, h);
  }
  return out;
}

const SENSOR_COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];

/** Borrador del asistente → widgets en formato de importación. Los sensores se toman del catálogo de la organización. */
export function buildAiWidgets(dash: AiDraftDashboard, machines: any[]): ExportWidget[] {
  const bySensor = new Map<number, { machine: any; sensor: any }>();
  for (const m of machines || []) for (const s of m.sensors || []) bySensor.set(Number(s.sensor_id), { machine: m, sensor: s });
  const usable = (dash.widgets || []).filter(w => AI_WIDGET_TYPES.includes(w.type) && getWidgetDefinition(w.type));
  const layouts = packLayouts(usable);
  const out: ExportWidget[] = [];
  usable.forEach((w, i) => {
    const def = getWidgetDefinition(w.type)!;
    const draft = createDraft(w.type, machines || [], i);
    let params: Record<string, any> = draft.params;
    const preset = def.presets?.find(p => p.id === w.preset);
    if (preset) params = applyPreset(params, preset);
    params = { ...params, ...(w.params || {}) };

    const cfg = sensorConfig(def);
    if (cfg) {
      const rows = (w.sensors || []).map(id => bySensor.get(Number(id))).filter(Boolean) as { machine: any; sensor: any }[];
      if (!rows.length) return; // el sensor ya no existe en la organización
      params['sensors'] = rows.map((r, k) => ({
        machine_id: r.machine.machine_id, sensor_id: r.sensor.sensor_id, sensor_name: r.sensor.sensor_name,
        color: r.sensor.sensor_color || SENSOR_COLORS[k % SENSOR_COLORS.length],
        min: 0, uom: '', max: 100, minColor: '#ff8300', maxColor: '#198bfd',
      }));
      params['machine_id'] = rows[0].machine.machine_id;
      params['machine_name'] = rows[0].machine.machine_name;
    } else {
      delete params['sensors'];
    }
    if (w.machine !== null && w.machine !== undefined) {
      const m = (machines || []).find(x => Number(x.machine_id) === Number(w.machine));
      if (m) { params['machine_id'] = m.machine_id; params['machine_name'] = m.machine_name; }
    }
    // El título visible de estos tres vive en un parámetro, no en el nombre.
    const given = w.params || {};
    if (w.type === 'separator' && !given['label']) params['label'] = w.name;
    if (w.type === 'banner' && !given['title']) params['title'] = w.name;
    if (w.type === 'text' && !given['text']) params['text'] = w.name;
    if (w.type !== 'heatmap' && w.type !== 'heatgrid') delete params['rules'];
    params['widgetType'] = w.type;
    params['layout'] = layouts[i];
    out.push({
      name: w.name || def.label,
      color: draft.color,
      borderFlag: 'N',
      dateRange: rangesOf(w.type, def.dateRangeOptions).includes(w.range || '') ? w.range : (def.dateRangeOptions ? draft.dateRange : 'last7days'),
      colSize: layouts[i].w,
      parameters: params,
    });
  });
  return out;
}

/** Ajustes de tablero del tema elegido por el asistente (null = se queda el de la app). */
export function aiThemeSettings(dash: AiDraftDashboard): Record<string, any> | null {
  const t = DASHBOARD_THEMES.find(x => x.id === dash.theme);
  if (!t) return null;
  const s: any = themeSettings(t);
  if (dash.tint && t.tint) {
    const tinted = tintTheme(t, { label: '', color: dash.tint } as any);
    s.style = tinted.light;
    s.styleDark = tinted.dark;
  }
  return s;
}
