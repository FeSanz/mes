import { GRID_CELL_HEIGHT } from './widget-layout';
import { SelectOption } from './widget-types';

/**
 * Tamaño del contenido de los widgets (no del contenedor).
 *  - Fila adaptable: el alto de fila de la cuadrícula baja en pantallas con poca altura (HD), así cabe más.
 *  - Zoom automático: el contenido se reduce en la misma proporción que la fila, para que se vea igual pero más chico.
 *  - Escala manual por widget (`parameters.contentScale`, % sobre lo anterior): p. ej. un termómetro menos alto.
 *  - Ajuste a la caja: si el contenido no cabe (alto o ancho), la cuadrícula lo reduce hasta caber; se recalcula
 *    al cambiar el tamaño de la ventana o de la cuadrícula (así no hay scroll dentro del widget).
 * Se usa CSS `zoom` (afecta el acomodo, no solo el dibujo), así el contenido realmente ocupa menos.
 */

/** Tipos cuyo contenido no se escala: ya se ajustan solos (gráficas, mapas, imágenes) o el zoom los afecta. */
const NO_ZOOM = new Set(['chart', 'heatmap', 'heatgrid', 'sparkline', 'plantmap', 'image', 'separator']);

export const canScale = (type: string | undefined | null) => !!type && !NO_ZOOM.has(type);

/** Listas que deben desplazarse (tablas, alertas, texto largo): no se encogen para caber, solo se escalan. */
const NO_FIT = new Set(['table', 'alerts', 'text']);
export const canFit = (type: string | undefined | null) => canScale(type) && !NO_FIT.has(type as string);

export const SCALE_STEPS = [50, 60, 70, 80, 90, 100, 110, 120, 135, 150];

/** '' = Normal (100 %), así el editor muestra "Normal" en widgets que nunca lo han cambiado. */
export const SCALE_OPTIONS: SelectOption[] = SCALE_STEPS.map(v => ({ value: scaleValue(v), label: v === 100 ? 'Normal' : v + ' %' }));

/** Valor que se guarda en parameters.contentScale. */
export function scaleValue(v: number): string { return v === 100 ? '' : String(v); }

const MIN_CELL = 32;

/** Alto de fila según el alto de la ventana (modo "Ajustar a la pantalla"): normal desde ~1150 px de alto. */
export function responsiveCellHeight(viewportHeight: number): number {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) return GRID_CELL_HEIGHT;
  return Math.max(MIN_CELL, Math.min(GRID_CELL_HEIGHT, Math.round(viewportHeight / 22)));
}

/** Escala manual guardada (100 = normal). */
export function readScale(v: any): number {
  if (v === '' || v === null || v === undefined) return 100;
  const n = Number(v);
  return Number.isFinite(n) && n >= SCALE_STEPS[0] && n <= SCALE_STEPS[SCALE_STEPS.length - 1] ? Math.round(n) : 100;
}

/** Siguiente/anterior paso de la escala manual. */
export function stepScale(current: any, dir: -1 | 1): number {
  const cur = readScale(current);
  const i = SCALE_STEPS.findIndex(s => s >= cur);
  const idx = i === -1 ? SCALE_STEPS.length - 1 : (SCALE_STEPS[i] === cur ? i + dir : (dir > 0 ? i : i - 1));
  return SCALE_STEPS[Math.max(0, Math.min(SCALE_STEPS.length - 1, idx))];
}

/** Zoom final del contenido: proporción de la fila × escala manual. 1 = sin cambio. */
export function contentZoom(type: string | undefined, scale: any, cellHeight: number): number {
  if (!canScale(type)) return 1;
  const auto = Math.min(1, Math.max(0.5, (cellHeight || GRID_CELL_HEIGHT) / GRID_CELL_HEIGHT));
  const z = auto * (readScale(scale) / 100);
  return Math.round(Math.min(1.6, Math.max(0.35, z)) * 100) / 100;
}

