/**
 * Layout 2D de widgets (Fase 3). Funciones puras, sin dependencias de gridstack.
 *
 * Cuadrícula de 12 columnas; `h` en filas de `GRID_CELL_HEIGHT` px.
 * El layout se guarda en `parameters.layout` = { x, y, w, h } (sin cambios de esquema).
 * Widgets sin layout guardado (todos los existentes) se acomodan "en flujo" a partir de
 * `index` y `col_size`, igual que la fila CDK anterior, con una altura por defecto por tipo.
 */

export interface GridLayout { x: number; y: number; w: number; h: number; }

export const GRID_COLUMNS = 12;
export const GRID_CELL_HEIGHT = 52;
export const GRID_MARGIN = 6;
export const GRID_MIN_W = 2;
export const GRID_MIN_H = 2;
const MAX_H = 48;

/** Alto por defecto (filas) según el tipo, cuando el widget aún no tiene layout guardado. */
// Los widgets actuales tienen `min-height: 450.5px` en su tarjeta → 9 filas (≈ 450 px) los deja
// igual que en la fila anterior. Los nuevos son más compactos.
const DEFAULT_H: Record<string, number> = { metric: 5, indicator: 6, banner: 4, text: 6, image: 6, clock: 4, separator: 2 };
export const defaultHeight = (type: string | undefined) => DEFAULT_H[type || ''] ?? 9;
const DEFAULT_W: Record<string, number> = { banner: 12, separator: 12, clock: 3, chart: 6, heatmap: 6, heatgrid: 6 };
/** Columnas con que nace un widget nuevo. */
export const defaultWidth = (type: string | undefined) => DEFAULT_W[type || ''] ?? 4;

/** Tamaño real (px) de un widget en el tablero, para que la vista previa del editor sea igual. */
export interface PreviewBox {
  /** Tipo del widget medido; si el borrador cambia de tipo se usa el tamaño por defecto del nuevo. */
  type?: string | null;
  w?: number | null;
  h?: number | null;
  colW: number;
  cell: number;
  margin: number;
}

const isInt = (v: any) => typeof v === 'number' && Number.isFinite(v);

/** Layout guardado válido o null. */
export function readLayout(params: Record<string, any> | null | undefined): GridLayout | null {
  const l = params?.['layout'];
  if (!l || ![l.x, l.y, l.w, l.h].every(isInt)) return null;
  return clampLayout(l);
}

export function clampLayout(l: GridLayout): GridLayout {
  const w = Math.min(Math.max(Math.round(l.w), 1), GRID_COLUMNS);
  return {
    w,
    x: Math.min(Math.max(Math.round(l.x), 0), GRID_COLUMNS - w),
    y: Math.max(Math.round(l.y), 0),
    h: Math.min(Math.max(Math.round(l.h), 1), MAX_H),
  };
}

/** Ancho en columnas enteras a partir de `col_size` (que admitía pasos de 0.5). */
export function widthFromColSize(colSize: any): number {
  const n = Number(colSize);
  if (!Number.isFinite(n) || n <= 0) return 4;
  return Math.min(Math.max(Math.round(n), GRID_MIN_W), GRID_COLUMNS);
}

/**
 * Asigna un layout a cada widget:
 *  - si tiene `parameters.layout` válido, se usa;
 *  - si no, se coloca en flujo (izquierda→derecha, saltando de fila al llenarse) debajo de los
 *    que sí tienen layout, respetando su orden (`index`).
 * Devuelve un mapa id → layout y si hubo widgets migrados (para ofrecer guardarlos).
 */
export function resolveLayouts(widgets: { id: number; index?: number; colSize?: number; jsonParams: Record<string, any> }[]) {
  const result = new Map<number, GridLayout>();
  let bottom = 0;
  const pending: typeof widgets = [];
  for (const w of widgets) {
    const saved = readLayout(w.jsonParams);
    if (saved) {
      result.set(w.id, saved);
      bottom = Math.max(bottom, saved.y + saved.h);
    } else {
      pending.push(w);
    }
  }
  let x = 0, y = bottom, rowH = 0;
  for (const w of [...pending].sort((a, b) => (a.index ?? 0) - (b.index ?? 0))) {
    const width = widthFromColSize(w.colSize);
    const h = defaultHeight(w.jsonParams?.['widgetType']);
    if (x + width > GRID_COLUMNS) { x = 0; y += rowH; rowH = 0; }
    result.set(w.id, { x, y, w: width, h });
    x += width;
    rowH = Math.max(rowH, h);
  }
  return { layouts: result, migrated: pending.length };
}

/** Siguiente posición libre (debajo de todo) para un widget nuevo. */
export function nextFreeLayout(existing: GridLayout[], type: string | undefined, w = 4): GridLayout {
  const bottom = existing.reduce((m, l) => Math.max(m, l.y + l.h), 0);
  return { x: 0, y: bottom, w, h: defaultHeight(type) };
}

export const sameLayout = (a: GridLayout | null | undefined, b: GridLayout | null | undefined) =>
  !!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
