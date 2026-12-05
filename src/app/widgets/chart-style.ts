/**
 * Presentación de la gráfica «Serie de tiempo» (2026-12-04): forma (línea suave/recta/escalón, área, barras, puntos)
 * y paleta de colores. Lo usan las plantillas del editor y `ChartsComponent`. Sin parámetros = como antes.
 */
export interface ChartLook {
  type: 'area' | 'line' | 'bar';
  stroke: { curve: 'smooth' | 'straight' | 'stepline'; width: number; dashArray: number };
  fill: Record<string, any>;
  markers: Record<string, any>;
}

/** Paletas: colores por orden de la serie (en vez del color de cada sensor). */
export const CHART_PALETTES: Record<string, { label: string; colors: string[] }> = {
  contraste: { label: 'Contraste', colors: ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#111827'] },
  viva: { label: 'Viva', colors: ['#06b6d4', '#f43f5e', '#84cc16', '#f59e0b', '#8b5cf6', '#14b8a6', '#ec4899', '#3b82f6'] },
  pastel: { label: 'Pastel', colors: ['#93c5fd', '#fca5a5', '#86efac', '#fcd34d', '#c4b5fd', '#67e8f9', '#f9a8d4', '#cbd5e1'] },
  calida: { label: 'Cálida', colors: ['#dc2626', '#ea580c', '#d97706', '#ca8a04', '#be123c', '#9a3412', '#f59e0b', '#7c2d12'] },
  fria: { label: 'Fría', colors: ['#1d4ed8', '#0891b2', '#0d9488', '#4f46e5', '#0284c7', '#059669', '#6366f1', '#155e75'] },
  gris: { label: 'Grises', colors: ['#111827', '#4b5563', '#9ca3af', '#374151', '#6b7280', '#d1d5db', '#1f2937', '#a3a3a3'] },
};

/** Color de la serie `i`: el de la paleta elegida o, sin paleta, el del sensor. */
export function seriesColor(params: Record<string, any> | null | undefined, i: number, sensorColor: string | undefined): string {
  const pal = CHART_PALETTES[String(params?.['chartPalette'] || '')];
  return pal ? pal.colors[i % pal.colors.length] : (sensorColor || '#2563eb');
}

export function chartLook(params: Record<string, any> | null | undefined): ChartLook {
  const p = params || {};
  const type: ChartLook['type'] = p['chartType'] === 'line' || p['chartType'] === 'bar' ? p['chartType'] : 'area';
  const curve = p['curve'] === 'straight' || p['curve'] === 'stepline' ? p['curve'] : 'smooth';
  const w = Number(p['lineWidth']);
  const width = type === 'bar' ? 0 : (Number.isFinite(w) && w >= 1 && w <= 8 ? w : 2);
  const fill = type === 'area'
    ? (p['fillStyle'] === 'solid' ? { type: 'solid', opacity: 0.28 } : { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.55, opacityTo: 0.04, stops: [0, 95] } })
    : (type === 'bar' && p['fillStyle'] === 'gradient' ? { type: 'gradient', gradient: { shade: 'light', type: 'vertical', shadeIntensity: 0.35, opacityFrom: 1, opacityTo: 0.6, stops: [0, 100] } }
      : { type: 'solid', opacity: 1 });
  const markers = p['markers'] === 'Y' && type !== 'bar' ? { size: 3, strokeWidth: 0, hover: { size: 6 } } : { size: 0, hover: { size: 5 } };
  return { type, stroke: { curve, width, dashArray: p['dash'] === 'Y' && type === 'line' ? 6 : 0 }, fill, markers };
}
