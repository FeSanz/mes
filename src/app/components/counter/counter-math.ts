/**
 * Cálculos del Contador (funciones puras, con pruebas en counter-math.spec.ts).
 *
 * Dos formas en que un sensor puede reportar piezas:
 *  - 'sum':        cada lectura es un incremento (p.ej. "3 piezas desde el último envío") → total = suma.
 *  - 'cumulative': la lectura es un totalizador que crece (p.ej. contador del PLC) → total = lo que creció,
 *                  contando reinicios (si baja, se asume que volvió a 0).
 *  - 'count':      cada lectura es un evento (pieza, paro...) → total = número de lecturas, sin importar el valor.
 */
export type CountMode = 'sum' | 'cumulative' | 'count';

export interface Bucket { t: number; value: number; }

/** Normaliza la respuesta de `series` (orden DESC del backend) a buckets ascendentes. */
export function toBuckets(data: any[] | null | undefined): Bucket[] {
  return (data || [])
    .map(d => ({ t: new Date(d.time ?? d.date_time).getTime(), value: Number(d.value) }))
    .filter(b => Number.isFinite(b.t) && Number.isFinite(b.value))
    .sort((a, b) => a.t - b.t);
}

/** Producción por bucket a partir de MIN y MAX por bucket de un totalizador. */
export function cumulativeBuckets(mins: Bucket[], maxs: Bucket[]): Bucket[] {
  const minAt = new Map(mins.map(b => [b.t, b.value]));
  const out: Bucket[] = [];
  let prevMax: number | null = null;
  for (const b of maxs) {
    const mn = minAt.get(b.t) ?? b.value;
    let produced = Math.max(0, b.value - mn);
    if (prevMax !== null) produced += mn >= prevMax ? mn - prevMax : mn; // hueco entre buckets o reinicio
    out.push({ t: b.t, value: produced });
    prevMax = b.value;
  }
  return out;
}

export const sumBuckets = (buckets: Bucket[]) => buckets.reduce((s, b) => s + b.value, 0);

/** Cuánto suma una lectura en tiempo real. `lastRaw` = última lectura del totalizador (modo cumulative). */
export function realtimeIncrement(mode: CountMode, value: number, lastRaw: number | null): number {
  if (mode === 'count') return 1;
  if (mode === 'sum') return value;
  if (lastRaw === null) return 0;
  return value >= lastRaw ? value - lastRaw : value;
}

/** Texto del número: completo si cabe, compacto (12.5 mil) si no. */
export function formatCount(value: number, decimals: number, maxChars: number): string {
  const full = new Intl.NumberFormat('es-MX', { maximumFractionDigits: decimals, minimumFractionDigits: 0 }).format(value);
  if (full.length <= maxChars) return full;
  return new Intl.NumberFormat('es-MX', { notation: 'compact', maximumFractionDigits: 1 } as any).format(value);
}
