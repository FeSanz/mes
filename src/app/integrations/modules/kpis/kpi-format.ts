/** Formato y periodos de los KPIs (2026-12-05). Puro: lo usan la página de KPIs y el widget. */

export type KpiPeriodId = 'today' | '24h' | '7d' | '30d' | 'month' | 'custom';

export const KPI_PERIODS: { id: KpiPeriodId; label: string }[] = [
  { id: 'today', label: 'Hoy' }, { id: '24h', label: '24 h' }, { id: '7d', label: '7 días' }, { id: '30d', label: '30 días' },
  { id: 'month', label: 'Este mes' }, { id: 'custom', label: 'Rango' },
];

/** Inicio y fin del periodo (el fin de los predefinidos es «ahora»). */
export function periodRange(id: KpiPeriodId, now = new Date(), from?: string | null, to?: string | null): { start: Date; end: Date } {
  const end = new Date(now);
  const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (id) {
    case 'today': return { start: day0, end };
    case '24h': return { start: new Date(now.getTime() - 24 * 3600000), end };
    case '7d': return { start: new Date(day0.getTime() - 6 * 86400000), end };
    case '30d': return { start: new Date(day0.getTime() - 29 * 86400000), end };
    case 'month': return { start: new Date(now.getFullYear(), now.getMonth(), 1), end };
    case 'custom': {
      // fechas «AAAA-MM-DD» locales; el fin incluye ese día completo
      const a = from ? new Date(from + 'T00:00:00') : day0;
      const b = to ? new Date(to + 'T00:00:00') : day0;
      const s = a <= b ? a : b, e = a <= b ? b : a;
      return { start: s, end: new Date(e.getTime() + 86400000) };
    }
  }
}

/** Minutos → «45 min», «3 h 20 min», «2 d 4 h». */
export function fmtDuration(min: number | null | undefined): string {
  if (min === null || min === undefined || !Number.isFinite(min)) return '—';
  if (min < 1) return min <= 0 ? '0 min' : Math.max(1, Math.round(min * 60)) + ' s';
  if (min < 60) return (min < 10 ? Math.round(min * 10) / 10 : Math.round(min)) + ' min';
  const h = Math.floor(min / 60), m = Math.round(min - h * 60);
  if (h < 48) return m ? `${h} h ${m} min` : `${h} h`;
  const d = Math.floor(h / 24), rh = h - d * 24;
  return rh ? `${d} d ${rh} h` : `${d} d`;
}

/** 0–1 → «98.4 %» (un decimal; dos si está muy cerca del 100 sin llegar). */
export function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const p = v * 100;
  if (p >= 99.95 && p < 100) return (Math.floor(p * 100) / 100).toFixed(2) + ' %';
  return (Math.round(p * 10) / 10).toFixed(1).replace(/\.0$/, '') + ' %';
}

/** Color por nivel: bueno ≥ 90 %, regular ≥ 75 %, malo debajo. */
export function levelColor(v: number | null | undefined): string {
  if (v === null || v === undefined) return 'var(--kp-muted)';
  return v >= 0.9 ? '#16a34a' : v >= 0.75 ? '#d97706' : '#dc2626';
}

/** Etiqueta de un lapso de la tendencia. */
export function bucketLabel(iso: string, bucket: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  if (bucket === 'hour') return `${p(d.getHours())}:00`;
  if (bucket === 'month') return d.toLocaleDateString('es-MX', { month: 'short', year: '2-digit' });
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}`;
}
