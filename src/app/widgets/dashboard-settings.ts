import { SelectOption } from './widget-types';
import { OrgDashboardSettings } from './widget-appearance';
import { GRID_MARGIN } from './widget-layout';

/**
 * Ajustes propios de un tablero (mes_dashboards_group.settings), Fase 6b:
 *  - appearance: sobrescribe la apariencia de la organización solo en este tablero (claves ausentes = heredar).
 *  - view: densidad de la cuadrícula y recarga periódica de los widgets.
 * Misma validación que services/iot/dashboard_group_settings.js (sanitizeView).
 */
export type Density = 'compact' | 'normal' | 'comfortable';

/** fit: 'screen' (por defecto) = la fila se ajusta al alto de la pantalla; 'fixed' = siempre 52 px. */
/** zoom: tamaño de todos los widgets (% del alto de fila, 50–150; 100 = normal). */
export interface DashboardView { density?: Density; refreshSec?: number; fit?: 'screen' | 'fixed'; zoom?: number; }

export const ZOOM_MIN = 50;
export const ZOOM_MAX = 150;
/** Paso del control de tamaño (2026-12-03: de 10 en 10). El backend acepta múltiplos de 5. */
export const ZOOM_STEP = 10;

export const FIT_OPTIONS: SelectOption[] = [
  { value: 'screen', label: 'Ajustar a la pantalla' }, { value: 'fixed', label: 'Tamaño fijo' },
];

export const DENSITY_OPTIONS: SelectOption[] = [
  { value: 'compact', label: 'Compacta' }, { value: 'normal', label: 'Normal' }, { value: 'comfortable', label: 'Amplia' },
];

export const REFRESH_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: 'Solo en vivo' }, { value: 30, label: '30 s' }, { value: 60, label: '1 min' },
  { value: 300, label: '5 min' }, { value: 900, label: '15 min' },
];

const DENSITY_MARGIN: Record<Density, number> = { compact: 3, normal: GRID_MARGIN, comfortable: 12 };

export function sanitizeView(input: any): DashboardView {
  const v = input && typeof input === 'object' ? input : {};
  const out: DashboardView = {};
  if (DENSITY_OPTIONS.some(o => o.value === v.density)) out.density = v.density;
  if (REFRESH_OPTIONS.some(o => o.value === Number(v.refreshSec))) out.refreshSec = Number(v.refreshSec);
  if (v.fit === 'screen' || v.fit === 'fixed') out.fit = v.fit;
  const zoom = Math.round(Number(v.zoom) / 5) * 5;
  if (Number.isFinite(zoom) && zoom >= ZOOM_MIN && zoom <= ZOOM_MAX && zoom !== 100) out.zoom = zoom;
  return out;
}

/** Margen de gridstack (px) según la densidad. */
export function densityMargin(density: Density | undefined): number {
  return DENSITY_MARGIN[density || 'normal'] ?? GRID_MARGIN;
}

/** Apariencia efectiva del tablero: organización + lo que el tablero sobrescribe (solo claves definidas). */
export function mergeAppearance(org: OrgDashboardSettings | null | undefined, dash: OrgDashboardSettings | null | undefined): OrgDashboardSettings {
  const out: Record<string, any> = { ...(org || {}) };
  for (const [k, v] of Object.entries(dash || {})) if (v !== undefined && v !== null && v !== '') out[k] = v;
  return out;
}

/** Quita las claves vacías (= heredar) antes de guardar. */
export function compactAppearance(a: Record<string, any> | null | undefined): OrgDashboardSettings {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(a || {})) if (v !== undefined && v !== null && v !== '') out[k] = v;
  return out;
}
