import { GridLayout, nextFreeLayout, resolveLayouts } from './widget-layout';

/**
 * Secciones del tablero (Fase 4): bloques apilados con encabezado y cuadrícula propia.
 * Los widgets sin sección (`sectionId` null) van en la sección principal, arriba y sin encabezado.
 */
export interface DashSection {
  section_id: number;
  name: string;
  index: number;
  collapsed: boolean;
  settings: { color?: string; icon?: string };
}

export const SECTION_ICONS = [
  'albums-outline', 'speedometer-outline', 'pulse-outline', 'flash-outline', 'thermometer-outline',
  'water-outline', 'construct-outline', 'cube-outline', 'stats-chart-outline', 'alert-circle-outline',
];
export const SECTION_COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#64748b'];

/** Secciones ordenadas y válidas (descarta lo que no tenga id). */
export function sortSections(items: any[] | null | undefined): DashSection[] {
  return (items || [])
    .filter(s => s && Number.isFinite(Number(s.section_id)))
    .map(s => ({
      section_id: Number(s.section_id), name: String(s.name ?? ''), index: Number(s.index) || 0,
      collapsed: !!s.collapsed, settings: s.settings && typeof s.settings === 'object' ? s.settings : {},
    }))
    .sort((a, b) => a.index - b.index || a.section_id - b.section_id);
}

/** Reparte los widgets: principal + uno por sección. Un widget de una sección que ya no existe va a la principal. */
export function groupBySection<T extends { sectionId?: number | null }>(widgets: T[], sections: DashSection[]) {
  const ids = new Set(sections.map(s => s.section_id));
  const main: T[] = [];
  const by = new Map<number, T[]>(sections.map(s => [s.section_id, [] as T[]]));
  for (const w of widgets) {
    const id = w.sectionId ?? null;
    if (id !== null && ids.has(id)) by.get(id)!.push(w); else main.push(w);
  }
  return { main, by };
}

/** Lugar del widget al llegar a otra sección: debajo de lo que ya tiene, con su mismo tamaño. */
export function layoutInSection(targetWidgets: { id: number; index?: number; colSize?: number; jsonParams: Record<string, any> }[],
  current: GridLayout, type?: string): GridLayout {
  const existing = [...resolveLayouts(targetWidgets).layouts.values()];
  const next = nextFreeLayout(existing, type, current.w);
  return { ...next, h: current.h };
}

/** Mueve un elemento de la lista una posición (dir -1 arriba, +1 abajo). Devuelve una lista nueva. */
export function moveItem<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const to = index + dir;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}
