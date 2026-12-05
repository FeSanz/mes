import { PAGE_LEVEL_KEYS, WidgetDefinition, WidgetPreset } from './widget-types';
import { getWidgetDefinition } from './widget-registry';

/**
 * Funciones puras para convertir entre:
 *  - la fila de BD (`mes_dashboards`), en formato actual (parameters plano, sin versión),
 *  - el modelo que usa la página (`jsonParams`),
 *  - el borrador que edita el editor genérico.
 *
 * Regla de no-ruptura: se GUARDA siempre en el formato actual. Al editar, los parámetros
 * existentes se conservan y solo se sobrescriben los campos editados (antes, cada widget
 * guardaba un subconjunto y perdía el resto).
 */

export interface WidgetDraft {
  type: string;
  name: string;
  color: string;
  borderFlag: 'Y' | 'N';
  /** Columna date_range (solo la usan algunos tipos, p.ej. sparkline). */
  dateRange: string;
  /** Equivale a `parameters` (formato actual). */
  params: Record<string, any>;
}

export interface PageWidget {
  index: number;
  id: number;
  name: string;
  colSize: number;
  previewWidth?: number;
  colSizePreview?: number;
  /** Sección del tablero (Fase 4); null = sección principal. */
  sectionId?: number | null;
  jsonParams: Record<string, any>;
}

export const randomColor = () => '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0');

const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** Fila de BD → widget de la página (misma forma que usaba MonitoringPage.GetDasboards). */
export function normalizeLegacy(item: any, index: number): PageWidget {
  return {
    index,
    id: item.dashboard_id,
    name: item.name,
    colSize: item.col_size || 4,
    previewWidth: undefined,
    colSizePreview: undefined,
    sectionId: item.section_id ?? null,
    jsonParams: {
      ...(item.parameters || {}),
      dateRange: item.date_range,
      borderFlag: item.border_flag,
      dashboard_id: item.dashboard_id,
      organization_id: item.organization_id,
      name: item.name,
      color: item.color,
    },
  };
}

/** Sensor nuevo con los mismos valores por defecto que el modal anterior. */
/** Primer sensor del catálogo que no esté ya en uso (primero en el dispositivo preferido). */
export function firstFreeSensor(machines: any[] = [], used: any[] = [], preferMachine: any = null): { machine: any; sensor: any } | null {
  const taken = new Set((used || []).map(x => String(x)));
  const order = [...machines].sort((a, b) => Number(b.machine_id == preferMachine) - Number(a.machine_id == preferMachine));
  for (const machine of order) {
    const sensor = (machine?.sensors || []).find((x: any) => !taken.has(String(x.sensor_id)));
    if (sensor) return { machine, sensor };
  }
  return null;
}

/** `used`: sensores que ya tiene el widget (no se repiten). El color propio del sensor se propone si lo tiene. */
export function newSensor(machines: any[] = [], used: any[] = [], preferMachine: any = null): any {
  const free = firstFreeSensor(machines, used, preferMachine);
  const machine = free?.machine ?? machines[0];
  const sensor = free ? free.sensor : (used.length ? null : machine?.sensors?.[0]);
  return {
    machine_id: machine?.machine_id ?? '',
    sensor_name: sensor?.sensor_name ?? '',
    sensor_id: sensor?.sensor_id ?? '',
    color: sensor?.sensor_color || randomColor(),
    min: 0,
    uom: '',
    max: 100,
    minColor: '#ff8300',
    maxColor: '#198bfd',
  };
}

/** Parámetros por defecto del modal anterior (todas las claves, para todos los tipos). */
export function legacyDefaultParams(machines: any[] = []): Record<string, any> {
  return {
    chartType: 'area',
    size: '100px',
    sensors: [newSensor(machines)],
    border: 'Y',
    radius: 0,
    annotations: [],
    aggregation: 'avg',
    shades: 'N',
    yMax: '',
    yMin: '',
    selectedIcon: 'motor',
    showNumber: 'N',
    orientation: 'horizontal',
    statuses: ['open', 'attending', 'assigned', 'in_progress'],
    limit: 8,
    windowRange: 'today',
    machine_id: machines[0]?.machine_id,
    machine_name: machines[0]?.machine_name,
    rules: [{ from: 0, to: 100, name: 'Regla 1', color: '#003699ff' }],
  };
}

/** Borrador para un widget nuevo de un tipo. */
export function createDraft(type: string, machines: any[], existingCount: number): WidgetDraft {
  const def = getWidgetDefinition(type);
  return {
    type,
    name: 'Widget ' + (existingCount + 1),
    color: randomColor(),
    borderFlag: 'Y',
    dateRange: def?.defaultDateRange || 'last1h',
    params: { ...legacyDefaultParams(machines), ...(def?.defaults?.() || {}), widgetType: type },
  };
}

/** Borrador a partir de un widget existente (copia profunda; sin las claves que agrega la página). */
export function draftFromWidget(jsonParams: Record<string, any>): WidgetDraft {
  const params = clone(jsonParams) || {};
  for (const key of PAGE_LEVEL_KEYS) delete params[key];
  return {
    type: jsonParams['widgetType'],
    name: jsonParams['name'] ?? '',
    color: jsonParams['color'] ?? randomColor(),
    borderFlag: jsonParams['borderFlag'] === 'N' ? 'N' : 'Y',
    dateRange: jsonParams['dateRange'] ?? 'last1h',
    params,
  };
}

/** Cambiar el tipo de un borrador nuevo conservando nombre/colores/sensores. */
export function changeDraftType(draft: WidgetDraft, type: string): WidgetDraft {
  const def = getWidgetDefinition(type);
  const prev = getWidgetDefinition(draft.type);
  const base: Record<string, any> = { ...draft.params };
  // Claves propias del tipo anterior que el nuevo no usa (p.ej. textColor del Banner al pasar a Texto):
  // se quitan para no heredar valores sin sentido. Las claves comunes del modal anterior se conservan.
  if (prev && prev.type !== type) {
    const keep = new Set(Object.keys(legacyDefaultParams()));
    const own = new Set([...prev.fields.map(f => f.key), ...Object.keys(prev.defaults?.() || {}),
      ...([] as string[]).concat(...[...(prev.presets || []), ...(prev.colorPresets || [])].map(p => Object.keys(p.params)))]);
    for (const k of own) if (!keep.has(k)) delete base[k];
  }
  const params: Record<string, any> = { ...base, ...(def?.defaults?.() || {}), widgetType: type };
  const sensorsCfg = sensorConfig(def);
  if (sensorsCfg && !sensorsCfg.multiple && Array.isArray(params['sensors'])) params['sensors'] = params['sensors'].slice(0, 1);
  return { ...draft, type, params };
}

/** Body de POST /dashboards (misma forma que el alta anterior). */
export function buildCreateBody(draft: WidgetDraft, ctx: { groupId: any; userId: any; index: number }) {
  const params = clone(draft.params);
  params['widgetType'] = draft.type;
  // el alta anterior solo guardaba rules en heatmap; el mapa de calor nuevo también las usa (plantillas con reglas)
  if (draft.type !== 'heatmap' && draft.type !== 'heatgrid') delete params['rules'];
  return {
    user_id: ctx.userId,
    color: draft.color,
    index: ctx.index,
    name: draft.name,
    border_flag: draft.borderFlag,
    dateRange: getWidgetDefinition(draft.type)?.dateRangeOptions ? draft.dateRange : 'last7days',
    dashboard_group_id: ctx.groupId,
    parameters: params,
    created_by: ctx.userId,
    updated_by: ctx.userId,
  };
}

/** Body de PUT /dashboards/:id. */
export function buildUpdateBody(draft: WidgetDraft, userId: any) {
  const params = clone(draft.params);
  params['widgetType'] = draft.type;
  return {
    name: draft.name,
    color: draft.color,
    border_flag: draft.borderFlag,
    parameters: params,
    user_id: userId,
    updated_by: userId,
  };
}

/** jsonParams actualizado tras guardar (para redibujar el widget sin recargar todo). */
export function applyDraftToJsonParams(jsonParams: Record<string, any>, draft: WidgetDraft): Record<string, any> {
  return {
    ...clone(draft.params),
    widgetType: draft.type,
    dateRange: draft.dateRange,
    borderFlag: draft.borderFlag,
    dashboard_id: jsonParams['dashboard_id'],
    organization_id: jsonParams['organization_id'],
    name: draft.name,
    color: draft.color,
  };
}

export function sensorConfig(def: WidgetDefinition | undefined) {
  const field = def?.fields.find(f => f.kind === 'sensors');
  return field && field.kind === 'sensors' ? field.sensors : undefined;
}

/** Validación mínima antes de guardar. Devuelve mensaje de error o null. */
export function validateDraft(draft: WidgetDraft): string | null {
  const def = getWidgetDefinition(draft.type);
  if (!def) return 'Selecciona un tipo de widget';
  if (!draft.name?.trim()) return 'El nombre es obligatorio';
  const sCfg = sensorConfig(def);
  if (sCfg) {
    const sensors = draft.params['sensors'] || [];
    if (!sensors.length || sensors.some((s: any) => s.sensor_id === '' || s.sensor_id === null || s.sensor_id === undefined)) {
      return 'Selecciona al menos un sensor válido';
    }
  }
  if (def.fields.some(f => f.kind === 'machine' && !f.optional) && !draft.params['machine_id']) return 'Selecciona una máquina';
  return null;
}

/** Aplica una plantilla al borrador (`null` quita la clave). Devuelve parámetros nuevos. */
export function applyPreset(params: Record<string, any>, preset: WidgetPreset): Record<string, any> {
  const out = { ...params };
  for (const [k, v] of Object.entries(preset.params)) {
    if (v === null) delete out[k];
    else out[k] = Array.isArray(v) || (v && typeof v === 'object') ? JSON.parse(JSON.stringify(v)) : v;
  }
  return out;
}

/** Plantilla que coincide con los parámetros (las listas, como las reglas, se comparan por nombre). */
export function matchPreset(params: Record<string, any>, presets: WidgetPreset[] | undefined): string | null {
  const empty = (v: any) => v === null || v === undefined || v === '';
  return (presets || []).find(p => Object.entries(p.params).every(([k, v]) => {
    const cur = params?.[k];
    if (v === null) return empty(cur);
    if (Array.isArray(v)) return Array.isArray(cur) && cur.length === v.length && v.every((x: any, i: number) => (x?.name ?? '') === (cur[i]?.name ?? ''));
    if (v && typeof v === 'object') return !!cur && typeof cur === 'object' && sameObject(cur, v);
    return String(cur) === String(v);
  }))?.id ?? null;
}

const sameObject = (a: Record<string, any>, b: Record<string, any>) => {
  const ka = Object.keys(a).filter(k => a[k] !== undefined), kb = Object.keys(b).filter(k => b[k] !== undefined);
  return ka.length === kb.length && kb.every(k => String(a[k]) === String(b[k]));
};
