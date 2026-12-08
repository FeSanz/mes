/**
 * Indicadores (Gauge, Termómetro, Nivel, Barra e "Indicador"): reglas sin Angular (pruebas en indicator-logic.spec.ts).
 * Lee los mismos parámetros que los widgets anteriores (`sensors[0].min/max/minColor/maxColor/uom/target`,
 * `orientation`) más opcionales nuevos; si faltan, se ve como antes (degradado mínimo → máximo).
 */
import { interpolateColor } from '../widget-time';
import { ColorStop, ScaleBlend, guessScalePreset, normStops, stopColor, stopSegments, stopsFromPreset } from '../color-scale';

export type IndicatorKind = 'arc' | 'thermo' | 'tank' | 'bar';
export type GaugeStyle = 'arc' | 'needle' | 'dial';
export const INDICATOR_KINDS: IndicatorKind[] = ['arc', 'thermo', 'tank', 'bar'];

/** Tipo de widget anterior → visual. */
export const KIND_BY_TYPE: Record<string, IndicatorKind> = { gauge: 'arc', thermo: 'thermo', watertank: 'tank', progressbar: 'bar' };

/** Colores de las zonas (bajo / normal / alto). */
export const ZONE_COLORS = { low: '#38bdf8', ok: '#22c55e', high: '#ef4444' };

/** Barrido del gauge: de -120° a +120° respecto a la vertical. */
export const GAUGE_SWEEP = 240;

export interface IndicatorConfig {
  kind: IndicatorKind;
  gaugeStyle: GaugeStyle;
  min: number;
  max: number;
  uom: string;
  decimals: number;
  minColor: string;
  maxColor: string;
  /** 'zones': bajo/normal/alto según los límites; 'gradient': mínimo → máximo; 'scale': tramos por valor (2026-12-04). */
  colorMode: 'gradient' | 'zones' | 'scale';
  /** Escala por valor (`colorStops`) y su transición. */
  stops: ColorStop[];
  blend: ScaleBlend;
  low: number | null;
  high: number | null;
  target: number | null;
  showTrend: boolean;
  showPercent: boolean;
  /** Minutos sin lecturas para marcar el dato como viejo (0 = no avisar). */
  staleMin: number;
  orientation: 'horizontal' | 'vertical';
  /** false = sin animación (valor, destello, onda y burbujas). */
  animate: boolean;
  sensorName: string;
  /** Variante de dibujo (plantillas, 2026-12-04): termómetro 'flat'; tanque 'flat' | 'round' | 'sphere'; '' = la clásica. */
  look: string;
}

const num = (v: any): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const DEFAULT_COLORS: Record<IndicatorKind, [string, string]> = {
  arc: ['#22c55e', '#ef4444'], thermo: ['#38bdf8', '#ef4444'], tank: ['#38bdf8', '#2563eb'], bar: ['#38bdf8', '#22c55e'],
};

export function readIndicator(p: Record<string, any>): IndicatorConfig {
  const s = p?.['sensors']?.[0] || {};
  const kind: IndicatorKind = INDICATOR_KINDS.includes(p?.['variant']) ? p['variant'] : (KIND_BY_TYPE[p?.['widgetType']] || 'arc');
  let min = num(s.min) ?? 0;
  let max = num(s.max) ?? 100;
  if (max < min) [min, max] = [max, min];
  if (max === min) max = min + 1;
  const [c0, c1] = DEFAULT_COLORS[kind];
  const low = num(p?.['lowLimit']);
  const high = num(p?.['highLimit']);
  // Siempre escala (2026-12-07): sin tramos guardados (o con el modo anterior «Degradado»/«Por zonas») se usa
  // la plantilla que corresponde al dato (temperatura, nivel, presión…) entre el mínimo y el máximo.
  const saved = normStops(p?.['colorStops']);
  const stops = saved.length && p?.['colorMode'] === 'scale' ? saved : stopsFromPreset(guessScalePreset(s.sensor_name, s.uom), min, max);
  return {
    kind,
    gaugeStyle: (['arc', 'needle', 'dial'].includes(p?.['gaugeStyle']) ? p['gaugeStyle'] : 'arc') as GaugeStyle,
    min, max,
    uom: String(s.uom ?? '').trim(),
    decimals: Math.max(0, Math.min(6, Math.round(num(p?.['decimals']) ?? 1))),
    minColor: s.minColor || c0,
    maxColor: s.maxColor || c1,
    colorMode: 'scale',
    stops,
    blend: p?.['scaleBlend'] === 'smooth' ? 'smooth' : 'steps',
    low, high,
    target: num(s.target),
    showTrend: p?.['showTrend'] !== 'N',
    showPercent: p?.['showPercent'] !== 'N',
    staleMin: Math.max(0, Math.min(1440, num(p?.['staleMinutes']) ?? 0)),
    orientation: p?.['orientation'] === 'vertical' ? 'vertical' : 'horizontal',
    animate: p?.['animate'] !== 'N',
    sensorName: s.sensor_name || '',
    look: ['flat', 'round', 'sphere'].includes(p?.['look']) ? p['look'] : '',
  };
}

/** Posición 0–1 del valor en la escala (fuera de rango se recorta). */
export function ratio(value: number | null, cfg: Pick<IndicatorConfig, 'min' | 'max'>): number {
  if (value === null || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, (value - cfg.min) / (cfg.max - cfg.min)));
}

export function zoneOf(value: number | null, cfg: Pick<IndicatorConfig, 'low' | 'high'>): 'low' | 'ok' | 'high' | null {
  if (value === null || (cfg.low === null && cfg.high === null)) return null;
  if (cfg.low !== null && value < cfg.low) return 'low';
  if (cfg.high !== null && value > cfg.high) return 'high';
  return 'ok';
}

/** Color del valor: por zonas (si hay límites y está activo) o degradado mínimo → máximo. */
export function colorFor(value: number | null, cfg: IndicatorConfig): string {
  if (cfg.colorMode === 'scale' && value !== null) {
    const c = stopColor(cfg.stops, value, cfg.blend);
    if (c) return c;
  }
  if (cfg.colorMode === 'zones') {
    const z = zoneOf(value, cfg);
    if (z) return ZONE_COLORS[z];
  }
  return interpolateColor(cfg.minColor, cfg.maxColor, ratio(value, cfg));
}

/** Marcas "redondas" de la escala (1, 2, 2.5, 5 × 10ⁿ), siempre con mínimo y máximo. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  const range = max - min;
  if (!(range > 0)) return [min];
  const raw = range / Math.max(1, count);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || raw;
  const out: number[] = [min];
  for (let v = Math.ceil(min / step) * step; v < max - step * 0.35; v += step) {
    if (v > min + step * 0.35) out.push(+v.toFixed(10));
  }
  out.push(max);
  return out;
}

/** Texto del número con los decimales del widget (formato es-MX, sin agrupar miles en valores chicos). */
export function formatValue(value: number | null, decimals: number): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('es-MX', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Escala abreviada (1.2k, 3.4M) para etiquetas chicas. */
export function shortNumber(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e6) return +(v / 1e6).toFixed(1) + 'M';
  if (a >= 1e4) return +(v / 1e3).toFixed(1) + 'k';
  return String(+v.toFixed(2));
}

/** Tendencia respecto a la lectura anterior. */
export function trendOf(prev: number | null, curr: number | null, cfg: Pick<IndicatorConfig, 'min' | 'max'>): 'up' | 'down' | 'flat' | null {
  if (prev === null || curr === null) return null;
  const eps = (cfg.max - cfg.min) * 0.002;
  if (curr > prev + eps) return 'up';
  if (curr < prev - eps) return 'down';
  return 'flat';
}

/** "Sin datos hace 12 min" cuando la última lectura es más vieja que `staleMin` (0 = no avisar). */
export function staleText(lastTime: string | number | Date | null, nowMs: number, staleMin: number): string | null {
  if (!staleMin || !lastTime) return null;
  const t = new Date(lastTime).getTime();
  if (!Number.isFinite(t)) return null;
  const min = Math.floor((nowMs - t) / 60000);
  if (min < staleMin) return null;
  if (min < 60) return `Sin datos hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `Sin datos hace ${h} h`;
  return `Sin datos hace ${Math.floor(h / 24)} d`;
}

// ---------------------------------------------------------------- geometría del gauge

/** Ángulo (grados respecto a la vertical) para una posición 0–1. */
export function gaugeAngle(r: number): number {
  return -GAUGE_SWEEP / 2 + GAUGE_SWEEP * Math.max(0, Math.min(1, r));
}

export function polar(cx: number, cy: number, radius: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [+(cx + radius * Math.sin(a)).toFixed(2), +(cy - radius * Math.cos(a)).toFixed(2)];
}

/** Arco SVG de `a1` a `a2` (grados, sentido horario). */
export function arcPath(cx: number, cy: number, radius: number, a1: number, a2: number): string {
  if (a2 - a1 < 0.01) a2 = a1 + 0.01;
  const [x1, y1] = polar(cx, cy, radius, a1);
  const [x2, y2] = polar(cx, cy, radius, a2);
  return `M${x1} ${y1}A${radius} ${radius} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

/** Tramos de zonas (bajo/normal/alto) como pares de posiciones 0–1 con su color. */
export function zoneSegments(cfg: IndicatorConfig): { from: number; to: number; color: string }[] {
  if (cfg.colorMode === 'scale') return stopSegments(cfg.stops, cfg.min, cfg.max, cfg.blend);
  if (cfg.low === null && cfg.high === null) return [];
  const lo = cfg.low === null ? 0 : ratio(cfg.low, cfg);
  const hi = cfg.high === null ? 1 : ratio(cfg.high, cfg);
  const out = [];
  if (lo > 0) out.push({ from: 0, to: lo, color: ZONE_COLORS.low });
  if (hi > lo) out.push({ from: lo, to: hi, color: ZONE_COLORS.ok });
  if (hi < 1) out.push({ from: hi, to: 1, color: ZONE_COLORS.high });
  return out;
}
