/**
 * Barra de navegación de gráficas (2026-12-03): miniatura de toda la serie con una ventana
 * que se arrastra/estira para acercar o recortar el tiempo de la gráfica principal.
 * Lógica sin Angular.
 */

export interface NavPoint { x: number; y: number }
export interface NavSeries { color?: string; data?: NavPoint[] }
export interface NavRange { min: number; max: number }

/** Extremos de tiempo y valor de todas las series (null si no hay datos). */
export function extent(series: NavSeries[] | null | undefined): { x0: number; x1: number; y0: number; y1: number } | null {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of series || []) {
    for (const p of s?.data || []) {
      if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y)) continue;
      if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
    }
  }
  return x0 === Infinity ? null : { x0, x1, y0, y1 };
}

/**
 * Rutas SVG (viewBox 0..100 × 0..h) de cada serie: línea y área.
 * Con muchos puntos se reduce a un punto por columna (mín./máx. alternados) para no perder picos.
 */
export function seriesPaths(series: NavSeries[] | null | undefined, h: number, columns = 300): { color: string; line: string; area: string }[] {
  const e = extent(series);
  if (!e) return [];
  const spanX = e.x1 - e.x0 || 1;
  const spanY = e.y1 - e.y0 || 1;
  const pad = 2;
  const yOf = (v: number) => (h - pad - ((v - e.y0) / spanY) * (h - pad * 2)).toFixed(2);
  return (series || []).map(s => {
    const pts = (s.data || []).filter(p => Number.isFinite(p?.x) && Number.isFinite(p?.y)).sort((a, b) => a.x - b.x);
    let use = pts;
    if (pts.length > columns * 2) {
      const buckets = new Map<number, NavPoint[]>();
      for (const p of pts) {
        const c = Math.min(columns - 1, Math.floor(((p.x - e.x0) / spanX) * columns));
        (buckets.get(c) || buckets.set(c, []).get(c)!).push(p);
      }
      use = [];
      for (const b of buckets.values()) {
        let lo = b[0], hi = b[0];
        for (const p of b) { if (p.y < lo.y) lo = p; if (p.y > hi.y) hi = p; }
        use.push(...(lo.x <= hi.x ? [lo, hi] : [hi, lo]));
      }
    }
    if (!use.length) return { color: s.color || '#198bfd', line: '', area: '' };
    const coords = use.map(p => `${(((p.x - e.x0) / spanX) * 100).toFixed(3)},${yOf(p.y)}`);
    const line = 'M' + coords.join(' L');
    const first = coords[0].split(',')[0], last = coords[coords.length - 1].split(',')[0];
    return { color: s.color || '#198bfd', line, area: `${line} L${last},${h} L${first},${h} Z` };
  });
}

/** Ajusta una ventana a los límites [x0, x1] con un ancho mínimo. */
export function clampRange(r: NavRange, x0: number, x1: number, minSpan: number): NavRange {
  const full = x1 - x0;
  const width = Math.min(Math.max(r.max - r.min, Math.min(minSpan, full)), full);
  let min = Math.max(x0, Math.min(r.min, x1 - width));
  return { min, max: min + width };
}

/** ¿La ventana cubre (casi) todo? Entonces no hay zoom. */
export function isFull(r: NavRange | null | undefined, x0: number, x1: number): boolean {
  if (!r) return true;
  const tol = (x1 - x0) * 0.002;
  return r.min <= x0 + tol && r.max >= x1 - tol;
}
