import { PAGE_LEVEL_KEYS } from './widget-types';
import { GridLayout } from './widget-layout';

/**
 * Exportar / importar tableros como JSON (Fase 6).
 * El archivo guarda los widgets con sus `parameters` (incluye `layout`) y el estilo del tablero.
 * Al importar, los sensores/máquinas que no existan en la organización destino se remapean.
 */
export const EXPORT_FORMAT = 'mes-dashboard';
export const EXPORT_VERSION = 1;
export const MAX_IMPORT_WIDGETS = 200;

export interface ExportWidget {
  name: string;
  color: string | null;
  borderFlag: string | null;
  dateRange: string | null;
  colSize: number | null;
  parameters: Record<string, any>;
}

export interface DashboardExport {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  name: string;
  style?: Record<string, any>;
  widgets: ExportWidget[];
}

/** Referencia a un sensor o máquina usada por los widgets del archivo. */
export interface TransferRef { kind: 'sensor' | 'machine'; id: string; label: string; }

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** Widgets de la página → archivo. `layoutOf` da el acomodo visible (incluye widgets sin layout guardado). */
export function buildExport(name: string, widgets: any[], style: Record<string, any> | null,
  layoutOf?: (w: any) => GridLayout | undefined): DashboardExport {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    name: name || 'Tablero',
    ...(style && Object.keys(style).length ? { style: clone(style) } : {}),
    widgets: widgets.map(w => {
      const jp = w.jsonParams || {};
      const parameters = clone(jp);
      for (const k of PAGE_LEVEL_KEYS) delete parameters[k];
      const layout = layoutOf?.(w);
      if (layout) parameters['layout'] = { x: layout.x, y: layout.y, w: layout.w, h: layout.h };
      return {
        name: jp['name'] ?? w.name ?? '',
        color: jp['color'] ?? null,
        borderFlag: jp['borderFlag'] ?? null,
        dateRange: jp['dateRange'] ?? null,
        colSize: w.colSize ?? null,
        parameters,
      };
    }),
  };
}

/** Valida un archivo importado. */
export function parseExport(text: string): { data: DashboardExport | null; error: string | null } {
  let raw: any;
  try { raw = JSON.parse(text); } catch { return { data: null, error: 'El archivo no es JSON válido' }; }
  if (!raw || raw.format !== EXPORT_FORMAT) return { data: null, error: 'No es un tablero exportado' };
  if (Number(raw.version) > EXPORT_VERSION) return { data: null, error: 'Versión de archivo no soportada' };
  if (!Array.isArray(raw.widgets) || raw.widgets.length === 0) return { data: null, error: 'El archivo no tiene widgets' };
  if (raw.widgets.length > MAX_IMPORT_WIDGETS) return { data: null, error: `Máximo ${MAX_IMPORT_WIDGETS} widgets` };
  const widgets: ExportWidget[] = [];
  for (const w of raw.widgets) {
    if (!w || typeof w !== 'object' || !w.parameters || typeof w.parameters !== 'object' || Array.isArray(w.parameters)
      || typeof w.parameters.widgetType !== 'string') {
      return { data: null, error: 'Hay widgets con formato inválido' };
    }
    widgets.push({
      name: String(w.name ?? '').slice(0, 200),
      color: typeof w.color === 'string' ? w.color.slice(0, 40) : null,
      borderFlag: w.borderFlag === 'Y' ? 'Y' : 'N',
      dateRange: typeof w.dateRange === 'string' ? w.dateRange.slice(0, 40) : null,
      colSize: Number.isFinite(Number(w.colSize)) ? Number(w.colSize) : null,
      parameters: w.parameters,
    });
  }
  return {
    data: { format: EXPORT_FORMAT, version: Number(raw.version) || 1, exportedAt: String(raw.exportedAt || ''),
      name: String(raw.name || 'Tablero').slice(0, 200), style: raw.style && typeof raw.style === 'object' ? raw.style : undefined, widgets },
    error: null,
  };
}

/** Sensores y máquinas distintos que usan los widgets. */
export function collectRefs(widgets: ExportWidget[]): TransferRef[] {
  const out = new Map<string, TransferRef>();
  for (const w of widgets) {
    const p = w.parameters;
    for (const s of Array.isArray(p['sensors']) ? p['sensors'] : []) {
      if (s?.sensor_id === undefined || s?.sensor_id === '' || s?.sensor_id === null) continue;
      const id = String(s.sensor_id);
      if (!out.has('sensor:' + id)) out.set('sensor:' + id, { kind: 'sensor', id, label: s.sensor_name || ('Sensor ' + id) });
    }
    if (p['machine_id'] !== undefined && p['machine_id'] !== '' && p['machine_id'] !== null) {
      const id = String(p['machine_id']);
      if (!out.has('machine:' + id)) out.set('machine:' + id, { kind: 'machine', id, label: p['machine_name'] || ('Máquina ' + id) });
    }
  }
  return [...out.values()];
}

/** Índices del catálogo (machinesAndSensorsByOrganizations). */
export function catalogIndex(machines: any[]) {
  const sensors = new Map<string, { sensor_id: any; sensor_name: string; machine_id: any }>();
  const machineMap = new Map<string, { machine_id: any; machine_name: string }>();
  for (const m of machines || []) {
    machineMap.set(String(m.machine_id), { machine_id: m.machine_id, machine_name: m.machine_name });
    for (const s of m.sensors || []) sensors.set(String(s.sensor_id), { sensor_id: s.sensor_id, sensor_name: s.sensor_name, machine_id: m.machine_id });
  }
  return { sensors, machines: machineMap };
}

/** Remapeo inicial: lo que existe en el catálogo se queda igual; lo demás queda vacío (a elegir). */
export function initialMapping(refs: TransferRef[], machines: any[]): Record<string, string> {
  const idx = catalogIndex(machines);
  const map: Record<string, string> = {};
  for (const r of refs) {
    const exists = r.kind === 'sensor' ? idx.sensors.has(r.id) : idx.machines.has(r.id);
    map[r.kind + ':' + r.id] = exists ? r.id : '';
  }
  return map;
}

/**
 * Aplica el remapeo y prepara los widgets para crearlos.
 * - Sensores sin destino se quitan del widget (el widget queda para configurarse).
 * - `offsetY` baja todos los layouts (para agregarlos debajo de lo existente).
 */
export function applyMapping(widgets: ExportWidget[], mapping: Record<string, string>, machines: any[], offsetY = 0): ExportWidget[] {
  const idx = catalogIndex(machines);
  return widgets.map(w => {
    const p = clone(w.parameters);
    if (Array.isArray(p['sensors'])) {
      p['sensors'] = p['sensors'].map((s: any) => {
        if (s?.sensor_id === undefined || s?.sensor_id === '' || s?.sensor_id === null) return s;
        const target = mapping['sensor:' + String(s.sensor_id)];
        const t = target ? idx.sensors.get(target) : undefined;
        return t ? { ...s, sensor_id: t.sensor_id, sensor_name: t.sensor_name, machine_id: t.machine_id } : null;
      }).filter((s: any) => s !== null);
    }
    if (p['machine_id'] !== undefined && p['machine_id'] !== '' && p['machine_id'] !== null) {
      const target = mapping['machine:' + String(p['machine_id'])];
      const t = target ? idx.machines.get(target) : undefined;
      p['machine_id'] = t ? t.machine_id : '';
      p['machine_name'] = t ? t.machine_name : '';
    }
    const l = p['layout'];
    if (l && typeof l === 'object' && Number.isFinite(Number(l.y))) p['layout'] = { ...l, y: Number(l.y) + offsetY };
    return { ...w, parameters: p };
  });
}

/** Fila inferior libre de la cuadrícula (para agregar debajo). */
export function bottomOf(layouts: (GridLayout | undefined)[]): number {
  return layouts.reduce((max, l) => (l ? Math.max(max, l.y + l.h) : max), 0);
}

/** Nombre de archivo seguro. */
export function fileSafe(name: string): string {
  return (name || 'tablero').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '') || 'tablero';
}
