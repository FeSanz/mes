/** Ventanas de tiempo comunes de los widgets (mismas reglas que los widgets heredados). */
export function rangeFromOption(option: string, now: Date = new Date()): { start: Date; end: Date } {
  const end = new Date(now.getTime());
  let start: Date;
  switch (option) {
    case 'today':
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      break;
    case 'last24h':
      start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      break;
    case 'last7days':
      start = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      start.setHours(0, 0, 0, 0);
      break;
    case 'thisMonth':
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'thisWeek': {                      // desde el lunes 00:00
      const day = now.getDay();
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (day === 0 ? 6 : day - 1));
      break;
    }
    case 'last30days':
      start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
      start.setHours(0, 0, 0, 0);
      break;
    case 'last1h':
    default:
      start = new Date(now.getTime() - 60 * 60 * 1000);
  }
  return { start, end };
}

/** Interpola entre dos colores hex según t ∈ [0,1]. */
export function interpolateColor(from: string, to: string, t: number): string {
  const parse = (c: string) => {
    const h = (c || '#000000').replace('#', '').padEnd(6, '0');
    return [0, 2, 4].map(i => parseInt(h.substring(i, i + 2), 16) || 0);
  };
  const a = parse(from), b = parse(to);
  const k = Math.max(0, Math.min(1, isFinite(t) ? t : 0));
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
