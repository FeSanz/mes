/**
 * Mapa de calor día × hora (widget `heatgrid`, 2026-12-03): lógica sin Angular.
 * Entrada: agregados por hora de `sensorsDataHM` ({ value, time } con time = inicio de la hora en UTC).
 */

export interface HeatPalette { label: string; stops: string[] }

export const HEAT_PALETTES: Record<string, HeatPalette> = {
  calor: { label: 'Calor', stops: ['#fff1b8', '#fdb44b', '#f46d43', '#c4233b'] },
  frio: { label: 'Frío', stops: ['#e3f2fd', '#7cc4f4', '#2b7bd6', '#1b3a8a'] },
  verde: { label: 'Verde', stops: ['#e6f7e9', '#8fd19e', '#2fa35a', '#11643a'] },
  semaforo: { label: 'Semáforo', stops: ['#2fa35a', '#f5d142', '#f08c2e', '#d7263d'] },
  violeta: { label: 'Violeta', stops: ['#f1e8ff', '#b794f6', '#7c4dde', '#4c1d95'] },
};

export const DEFAULT_PALETTE = 'calor';
export const MAX_DAYS = 31;

export interface HeatCell {
  hour: number;
  value: number | null;
  color: string | null;
  /** Hora que aún no llega (no es "sin datos"). */
  future: boolean;
}

export interface HeatRow { key: string; label: string; date: Date; cells: HeatCell[] }

export interface HeatGrid { rows: HeatRow[]; min: number | null; max: number | null; count: number }

const hex = (c: string) => {
  const h = c.replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.substring(i, i + 2), 16) || 0);
};

/** Color de la escala para t ∈ [0,1]. */
export function paletteColor(stops: string[], t: number): string {
  const k = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  if (stops.length === 1) return stops[0];
  const pos = k * (stops.length - 1);
  const i = Math.min(Math.floor(pos), stops.length - 2);
  const a = hex(stops[i]), b = hex(stops[i + 1]), f = pos - i;
  return '#' + a.map((v, j) => Math.round(v + (b[j] - v) * f).toString(16).padStart(2, '0')).join('');
}

/** Texto legible (oscuro o claro) sobre un color de fondo. */
export function textOn(bg: string): string {
  const [r, g, b] = hex(bg).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? '#1f2937' : '#ffffff';
}

/** Regla de color por rango (plantillas Semáforo / Encendido, 2026-12-04). */
export interface HeatRule { from: number; to: number; color: string; name?: string }

/** Reglas válidas, ordenadas por `from`. */
export function normRules(rules: any): HeatRule[] {
  if (!Array.isArray(rules)) return [];
  return rules
    .map(r => ({ from: Number(r?.from), to: Number(r?.to), color: String(r?.color || ''), name: r?.name ? String(r.name) : '' }))
    .filter(r => Number.isFinite(r.from) && Number.isFinite(r.to) && /^#[0-9a-f]{6}$/i.test(r.color))
    .sort((a, b) => a.from - b.from);
}

/** Color de la regla que contiene `v` (debajo de la primera → primera; arriba de la última → última). */
export function ruleColor(rules: HeatRule[], v: number): string | null {
  if (!rules.length) return null;
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    if (v < r.to || (i === rules.length - 1 && v <= r.to)) return v < r.from && i > 0 ? rules[i - 1].color : r.color;
  }
  return rules[rules.length - 1].color;
}

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const num = (v: any): number | null => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));

/**
 * Arma la cuadrícula (un renglón por día local entre start y end, máx. 31, el más antiguo arriba).
 * `min`/`max` fijos opcionales; si no, se usan los de los datos.
 */
export function buildHeatGrid(
  points: { value: any; time: string }[] | null | undefined,
  start: Date, end: Date,
  opts: { palette?: string; min?: any; max?: any; now?: Date; rules?: any } = {},
): HeatGrid {
  const sums = new Map<string, { s: number; n: number }>();
  let count = 0;
  for (const p of points || []) {
    const v = num(p?.value);
    const t = new Date(p?.time);
    if (v === null || isNaN(t.getTime())) continue;
    const k = dayKey(t) + '|' + t.getHours();
    const acc = sums.get(k) || { s: 0, n: 0 };
    acc.s += v; acc.n++;
    sums.set(k, acc);
    count++;
  }

  const days: Date[] = [];
  const d = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  while (d <= last) { days.push(new Date(d)); d.setDate(d.getDate() + 1); }
  const shown = days.slice(-MAX_DAYS);

  const values = [...sums.values()].map(a => a.s / a.n);
  const dataMin = values.length ? Math.min(...values) : null;
  const dataMax = values.length ? Math.max(...values) : null;
  const min = num(opts.min) ?? dataMin;
  const max = num(opts.max) ?? dataMax;
  const stops = (HEAT_PALETTES[opts.palette || ''] || HEAT_PALETTES[DEFAULT_PALETTE]).stops;
  const span = min !== null && max !== null ? max - min : 0;
  const now = opts.now || new Date();
  const rules = normRules(opts.rules);

  const rows: HeatRow[] = shown.map(day => {
    const key = dayKey(day);
    const cells: HeatCell[] = [];
    for (let h = 0; h < 24; h++) {
      const a = sums.get(key + '|' + h);
      const value = a ? Math.round((a.s / a.n) * 100) / 100 : null;
      const hourStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h);
      const color = value === null || min === null ? null
        : rules.length ? ruleColor(rules, value) : paletteColor(stops, span ? (value - min) / span : 0.5);
      cells.push({ hour: h, value, color, future: value === null && hourStart > now });
    }
    const label = day.toLocaleDateString('es-MX', { weekday: 'short', day: '2-digit' }).replace('.', '');
    return { key, label, date: day, cells };
  });

  return { rows, min, max, count };
}

/** Degradado CSS de la paleta (para la leyenda). */
export function paletteGradient(palette: string | undefined): string {
  const stops = (HEAT_PALETTES[palette || ''] || HEAT_PALETTES[DEFAULT_PALETTE]).stops;
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}
