/**
 * Búsqueda y paginación de listas cortas (menú de tableros).
 * El menú ocupa como máximo ~50 % del alto de la ventana: si hay más grupos de los que caben, se pagina.
 */

/** Texto sin acentos y en minúsculas, para buscar "produccion" y encontrar "Producción". */
export function normalizeText(v: unknown): string {
  return String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Filtra por varias palabras (todas deben aparecer en alguno de los campos). */
export function filterByText<T>(items: T[], query: string, fields: (keyof T)[]): T[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return items || [];
  return (items || []).filter(it => {
    const hay = fields.map(f => normalizeText(it[f])).join(' ');
    return words.every(w => hay.includes(w));
  });
}

/** Elementos por página para que la lista no pase de `ratio` del alto de la ventana (mínimo 3). */
export function pageSizeFor(viewportH: number, itemH = 62, ratio = 0.5): number {
  if (!(viewportH > 0) || !(itemH > 0)) return 8;
  return Math.max(3, Math.floor((viewportH * ratio) / itemH));
}

export interface Page<T> { items: T[]; page: number; pages: number; total: number; }

/** Página `page` (base 0, se ajusta al rango válido). */
export function paginate<T>(items: T[], page: number, size: number): Page<T> {
  const list = items || [];
  const s = Math.max(1, Math.floor(size) || 1);
  const pages = Math.max(1, Math.ceil(list.length / s));
  const p = Math.min(pages - 1, Math.max(0, Math.floor(page) || 0));
  return { items: list.slice(p * s, p * s + s), page: p, pages, total: list.length };
}
