import { SelectOption } from './widget-types';

/**
 * Rango de fechas global del tablero (Fase 6).
 * La página elige un rango ('' = cada widget usa el suyo) y el host lo aplica a los tipos que lo
 * soportan, salvo que el widget tenga `ownRange = 'Y'` ("Ignorar rango del tablero").
 * Solo cambia la vista: no se guarda en el widget.
 */
export const DASHBOARD_RANGES: SelectOption[] = [
  { value: '', label: 'Por widget' },
  { value: 'last1h', label: 'Última hora' },
  { value: 'today', label: 'Hoy' },
  { value: 'last24h', label: 'Últimas 24 h' },
  { value: 'thisWeek', label: 'Esta semana' },
  { value: 'last7days', label: 'Últimos 7 días' },
  { value: 'last30days', label: 'Últimos 30 días' },
  { value: 'thisMonth', label: 'Este mes' },
];

const ALL = ['last1h', 'today', 'last24h', 'thisWeek', 'last7days', 'last30days', 'thisMonth'];

/** Rangos que entiende cada tipo (los demás tipos no usan rango). */
export const RANGE_SUPPORT: Record<string, string[]> = {
  chart: ALL,
  heatmap: ALL,
  heatgrid: ['today', 'last24h', 'thisWeek', 'last7days', 'last30days', 'thisMonth'],
  counter: ALL,
  sparkline: ['last1h', 'today', 'last24h', 'last7days'],
};

export const isDashboardRange = (v: any): boolean => typeof v === 'string' && (v === '' || ALL.includes(v));

export function supportsDashboardRange(type: any): boolean {
  return !!RANGE_SUPPORT[type];
}

/** El widget con el rango del tablero aplicado (misma referencia si no cambia nada). */
export function withDashboardRange<T extends Record<string, any>>(widget: T, range: string | null | undefined): T {
  if (!range || !widget) return widget;
  const allowed = RANGE_SUPPORT[widget['widgetType']];
  if (!allowed || !allowed.includes(range)) return widget;
  if (widget['ownRange'] === 'Y' || widget['ownRange'] === true) return widget;
  if (widget['dateRange'] === range) return widget;
  return { ...widget, dateRange: range };
}
