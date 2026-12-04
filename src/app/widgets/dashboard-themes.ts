import { WidgetStyle } from './widget-style';

/**
 * Temas predefinidos del tablero (2026-12-03).
 * Cada tema trae dos juegos de colores: `light` (app en modo claro) y `dark` (app en modo oscuro).
 * Se guardan en settings.style y settings.styleDark del tablero; con tema "Automático" el tablero
 * usa uno u otro según el modo de la app.
 */
export interface DashboardTheme {
  id: string;
  label: string;
  light: WidgetStyle;
  dark: WidgetStyle;
}

const base = { headerBg: 'transparent', shadow: 'soft', titleWeight: '700' };

export const DASHBOARD_THEMES: DashboardTheme[] = [
  { id: 'original', label: 'Original', light: {}, dark: {} },
  {
    id: 'noche',
    label: 'Noche',
    light: {
      ...base, pageBg: '#eef3f9', pageBg2: '#e3ebf5', pageAngle: 160, bg: '#ffffff', bg2: '#f7faff', bgAngle: 180,
      textColor: '#0f172a', mutedColor: '#5b6b84', headerText: '#475569', borderColor: '#0891b233', borderWidth: 1,
      radius: 18, font: 'rounded', titleSize: 13, padding: 12,
    },
    dark: {
      ...base, pageBg: '#0a0f1a', pageBg2: '#101a2c', pageAngle: 160, bg: '#131c2e', bg2: '#0e1524', bgAngle: 180,
      textColor: '#e8eef8', mutedColor: '#8b9ab3', headerText: '#9fb3d1', borderColor: '#22d3ee33', borderWidth: 1,
      radius: 18, font: 'rounded', titleSize: 13, padding: 12,
    },
  },
  {
    id: 'limpio',
    label: 'Limpio',
    light: {
      ...base, pageBg: '#f3f5f9', bg: '#ffffff', textColor: '#1f2937', mutedColor: '#6b7280', headerText: '#6b7280',
      borderWidth: 0, radius: 14, font: 'sans', titleSize: 12, titleWeight: '600', padding: 10,
    },
    dark: {
      ...base, pageBg: '#111318', bg: '#1b1e26', textColor: '#e5e7eb', mutedColor: '#9ca3af', headerText: '#9ca3af',
      borderWidth: 0, radius: 14, font: 'sans', titleSize: 12, titleWeight: '600', padding: 10,
    },
  },
  {
    id: 'grafito',
    label: 'Grafito',
    light: {
      ...base, pageBg: '#e7e9ec', bg: '#fafafa', textColor: '#18181b', mutedColor: '#71717a', headerText: '#52525b',
      borderColor: '#d4d4d8', borderWidth: 1, radius: 8, font: 'condensed', titleSize: 13, padding: 10,
    },
    dark: {
      ...base, pageBg: '#18181b', bg: '#27272a', textColor: '#f4f4f5', mutedColor: '#a1a1aa', headerText: '#a1a1aa',
      borderColor: '#3f3f46', borderWidth: 1, radius: 8, font: 'condensed', titleSize: 13, padding: 10,
    },
  },
];

const hasKeys = (s: any) => !!s && typeof s === 'object' && Object.keys(s).length > 0;

/** Estilo a mostrar: el oscuro si la app está en oscuro y el tablero lo define; si no, el claro. */
export function pickStyle(light: WidgetStyle | null | undefined, dark: WidgetStyle | null | undefined, appDark: boolean): WidgetStyle {
  return appDark && hasKeys(dark) ? (dark as WidgetStyle) : (light || {});
}

/** Tema del tablero que coincide con los estilos actuales (o null si son personalizados). */
export function matchTheme(light: WidgetStyle | null | undefined, dark: WidgetStyle | null | undefined): string | null {
  const same = (a: any, b: any) => JSON.stringify(sortKeys(a || {})) === JSON.stringify(sortKeys(b || {}));
  return DASHBOARD_THEMES.find(t => same(t.light, light) && same(t.dark, dark))?.id ?? null;
}

function sortKeys(o: Record<string, any>) {
  return Object.keys(o).sort().reduce((acc, k) => ((acc[k] = String(o[k])), acc), {} as Record<string, string>);
}
