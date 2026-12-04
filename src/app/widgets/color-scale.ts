/**
 * Escalas de color por valor (2026-12-04): el color cambia según el valor (p. ej. temperatura).
 * Cada tramo empieza en `value` (unidades del sensor) y llega hasta el siguiente.
 * Lo usan los indicadores (termómetro, gauge, nivel, barra) con `colorMode: 'scale'`.
 */
import { HEAT_PALETTES, paletteColor } from './heatgrid/heatgrid';

export interface ColorStop { value: number; color: string }
export type ScaleBlend = 'smooth' | 'steps';

export interface ScalePreset { label: string; colors: string[]; at: number[] }

const even = (n: number) => Array.from({ length: n }, (_, i) => i / n);

/** Plantillas de escala, de bajo a alto; `at` = inicio de cada tramo como fracción de mín…máx. */
export const SCALE_PRESETS: Record<string, ScalePreset> = {
  temperatura: {
    label: 'Temperatura',
    colors: ['#2563eb', '#15803d', '#22c55e', '#facc15', '#f97316', '#dc2626'],
    at: [0, 0.2, 0.35, 0.55, 0.7, 0.85],
  },
};
for (const [k, p] of Object.entries(HEAT_PALETTES)) SCALE_PRESETS[k] = { label: p.label, colors: p.stops, at: even(p.stops.length) };

/** Fondo CSS de la muestra de una plantilla. */
export const scalePresetCss = (id: string) => {
  const p = SCALE_PRESETS[id];
  return p ? `linear-gradient(90deg, ${p.colors.join(', ')})` : '';
};

/** Redondeo legible según el tamaño del rango. */
function niceRound(v: number, span: number): number {
  const step = span >= 50 ? 1 : span >= 5 ? 0.5 : span >= 1 ? 0.1 : 0.01;
  return Math.round(v / step) * step;
}

/** Tramos de una plantilla repartidos entre `min` y `max`. */
export function stopsFromPreset(id: string, min: number, max: number): ColorStop[] {
  const p = SCALE_PRESETS[id] || SCALE_PRESETS['temperatura'];
  const lo = Math.min(min, max), hi = Math.max(min, max), span = hi - lo || 1;
  return p.colors.map((color, i) => ({ value: +niceRound(lo + p.at[i] * span, span).toFixed(4), color }));
}

/** Tramos válidos, ordenados por valor. */
export function normStops(raw: any): ColorStop[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(s => ({ value: Number(s?.value), color: String(s?.color || '') }))
    .filter(s => s.value !== null && Number.isFinite(s.value) && /^#[0-9a-f]{6}$/i.test(s.color))
    .sort((a, b) => a.value - b.value);
}

/**
 * Color de `v`: 'steps' = color del tramo donde cae; 'smooth' = mezcla entre tramos vecinos.
 * Debajo del primero → primero; arriba del último → último.
 */
export function stopColor(stops: ColorStop[], v: number, blend: ScaleBlend = 'steps'): string | null {
  if (!stops.length || !Number.isFinite(v)) return stops[0]?.color ?? null;
  if (v <= stops[0].value) return stops[0].color;
  for (let i = stops.length - 1; i >= 0; i--) {
    if (v >= stops[i].value) {
      const next = stops[i + 1];
      if (blend === 'steps' || !next || next.value === stops[i].value) return stops[i].color;
      return paletteColor([stops[i].color, next.color], (v - stops[i].value) / (next.value - stops[i].value));
    }
  }
  return stops[0].color;
}

/** Tramos en la escala `min…max` como posiciones 0–1 (para pintar la banda junto a la escala). */
export function stopSegments(stops: ColorStop[], min: number, max: number, blend: ScaleBlend = 'steps'): { from: number; to: number; color: string }[] {
  if (!stops.length || max <= min) return [];
  const pos = (v: number) => Math.max(0, Math.min(1, (v - min) / (max - min)));
  if (blend === 'smooth') {
    const n = 32;
    return Array.from({ length: n }, (_, i) => ({ from: i / n, to: (i + 1) / n, color: stopColor(stops, min + ((i + 0.5) / n) * (max - min), 'smooth')! }));
  }
  const out: { from: number; to: number; color: string }[] = [];
  stops.forEach((s, i) => {
    const from = i === 0 ? 0 : pos(s.value);
    const to = i === stops.length - 1 ? 1 : pos(stops[i + 1].value);
    if (to > from) out.push({ from, to, color: s.color });
  });
  return out;
}

/** CSS de la banda (vista previa del editor). */
export function stopsCss(stops: ColorStop[], blend: ScaleBlend = 'steps'): string {
  if (!stops.length) return 'transparent';
  if (stops.length === 1) return stops[0].color;
  const min = stops[0].value, max = stops[stops.length - 1].value;
  const span = max - min || 1;
  const segs = stopSegments(stops, min, max + span / (stops.length - 1), blend);
  return `linear-gradient(90deg, ${segs.map(s => `${s.color} ${(s.from * 100).toFixed(1)}% ${(s.to * 100).toFixed(1)}%`).join(', ')})`;
}
