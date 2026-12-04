import { WidgetStyle, pageBackground, sanitizeStyle } from './widget-style';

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
  /** Encabezado y título que pone el tema (por defecto: sin barra de color). */
  appearance?: { headerStyle?: 'color' | 'none'; titleAlign?: 'left' | 'center' };
  /** Solo quita los colores propios: conserva la forma elegida (bordes, esquinas…). */
  keepShape?: boolean;
}

const base = { headerBg: 'transparent', shadow: 'soft', titleWeight: '700' };
/** Plantillas con manchas difuminadas: tarjetas translúcidas sobre el fondo. */
const glass = { headerBg: 'transparent', shadow: 'soft', titleWeight: '600', pagePattern: 'blobs', borderWidth: 1, radius: 16, font: 'sans', titleSize: 12, padding: 10 };
const glassLight = (page: string, a1: string, a2: string, text: string, muted: string, header: string): WidgetStyle =>
  ({ ...glass, pageBg: page, pageAccent: a1, pageAccent2: a2, bg: '#ffffffd9', borderColor: '#ffffffb3', textColor: text, mutedColor: muted, headerText: header });
const glassDark = (page: string, a1: string, a2: string, card: string, text: string, muted: string, header: string): WidgetStyle =>
  ({ ...glass, pageBg: page, pageAccent: a1, pageAccent2: a2, bg: card, borderColor: '#ffffff14', textColor: text, mutedColor: muted, headerText: header });

export const DASHBOARD_THEMES: DashboardTheme[] = [
  { id: 'original', label: 'Original', light: {}, dark: {} },
  // Colores de la app (claro/oscuro); conserva la forma de los recuadros.
  { id: 'app', label: 'De la app', light: {}, dark: {}, keepShape: true },
  {
    // Estilo del tablero 7 (Dashboard 1): tarjetas índigo con encabezado del mismo color y texto blanco.
    id: 'indigo',
    label: 'Índigo',
    appearance: { headerStyle: 'color' },
    light: {
      // tarjetas azules en ambos modos (como el tablero 7); solo cambia el fondo de la página
      pageBg: '#eef0f6', bg: '#05022e', headerBg: '#05022e', headerText: '#ffffff', textColor: '#ffffff', mutedColor: '#9aa3c7',
      radius: 6, shadow: 'soft',
    },
    dark: {
      pageBg: '#14161a', bg: '#05022e', headerBg: '#05022e', headerText: '#ffffff', textColor: '#ffffff', mutedColor: '#9aa3c7',
      radius: 6, shadow: 'none',
    },
  },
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
  {
    id: 'aurora', label: 'Aurora',
    light: glassLight('#f5f7fb', '#22d3ee5c', '#a78bfa5c', '#1e293b', '#64748b', '#475569'),
    dark: glassDark('#0b1020', '#06b6d455', '#8b5cf655', '#141a2ecc', '#e2e8f0', '#94a3b8', '#a5b4fc'),
  },
  {
    id: 'atardecer', label: 'Atardecer',
    light: glassLight('#fff7f2', '#fb923c5c', '#f472b65c', '#3b1d14', '#8a5a44', '#9a3412'),
    dark: glassDark('#1a0f14', '#f9731650', '#ec489950', '#2a1820cc', '#fde7dc', '#c9a297', '#fdba74'),
  },
  {
    id: 'oceano', label: 'Océano',
    light: glassLight('#f0f7ff', '#38bdf85c', '#2563eb5c', '#0c1e3a', '#4b6584', '#1d4ed8'),
    dark: glassDark('#06121f', '#0ea5e955', '#1d4ed855', '#0d1f33cc', '#e0f2fe', '#7aa5c7', '#7dd3fc'),
  },
  {
    id: 'bosque', label: 'Bosque',
    light: glassLight('#f3faf5', '#34d3995c', '#a3e6355c', '#14301f', '#4d6b58', '#15803d'),
    dark: glassDark('#08140d', '#10b98150', '#84cc1640', '#10241acc', '#dcfce7', '#86b39a', '#86efac'),
  },
];

/** Colores para la miniatura de un tema (en el modo indicado). */
export interface ThemePreview {
  page: string; card: string; border: string; radius: number; shadow: string; text: string; muted: string; header: string;
  /** Color de la barra de encabezado (null = sin barra). */
  headerBar: string | null;
  pad: number;
}

export function themePreview(t: DashboardTheme, dark: boolean): ThemePreview {
  const st = dark && Object.keys(t.dark).length ? t.dark : t.light;
  const bar = t.id === 'original' || t.appearance?.headerStyle === 'color';
  return stylePreview(st, dark, bar);
}

/** Miniatura de un estilo cualquiera (también para las formas, con los colores actuales). */
export function stylePreview(style: WidgetStyle, dark: boolean, headerBar: boolean): ThemePreview {
  const s = sanitizeStyle(style, 'dashboard').style;
  const page = pageBackground(s) || (dark ? '#15181d' : '#eef0f4');
  const card = s['bg'] !== undefined ? (s['bg2'] !== undefined ? `linear-gradient(${s['bgAngle'] ?? 135}deg, ${s['bg']}, ${s['bg2']})` : String(s['bg'])) : (dark ? '#22262e' : '#ffffff');
  const bw = Number(s['borderWidth'] ?? (s['borderColor'] !== undefined ? 1 : 0));
  return {
    page, card,
    border: bw > 0 ? `1px solid ${s['borderColor'] ?? (dark ? '#ffffff22' : '#00000022')}` : 'none',
    radius: Math.round(Number(s['radius'] ?? 10) / 3),
    shadow: s['shadow'] === 'none' ? 'none' : s['shadow'] === 'strong' ? '0 4px 10px rgba(0,0,0,.35)' : '0 1px 3px rgba(0,0,0,.18)',
    text: String(s['textColor'] ?? (dark ? '#e8eaed' : '#1f2328')),
    muted: String(s['mutedColor'] ?? (dark ? '#9aa0a6' : '#6b7280')),
    header: String(s['headerText'] ?? s['mutedColor'] ?? (dark ? '#9aa0a6' : '#6b7280')),
    headerBar: headerBar ? (s['headerBg'] !== undefined && s['headerBg'] !== 'transparent' ? String(s['headerBg']) : 'var(--ion-color-primary)') : null,
    pad: Math.round(Number(s['padding'] ?? 12) / 4),
  };
}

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

// ------------------------------------------------------------------ formas (2026-12-04)
/**
 * Formas de los recuadros: cambian bordes, esquinas, sombra, relleno y encabezado, no los colores.
 * Se aplican encima del estilo actual (claro y oscuro).
 */
export interface ShapePreset {
  id: string;
  label: string;
  style: WidgetStyle;
  /** Solo si el estilo no lo define (p. ej. color del borde para que se vea en claro y oscuro). */
  fallback?: WidgetStyle;
  /** Claves que se quitan. */
  clear?: string[];
  headerStyle: 'color' | 'none';
  titleAlign: 'left' | 'center';
}

const NEUTRAL_BORDER = '#8080806b';

export const SHAPE_PRESETS: ShapePreset[] = [
  { id: 'suave', label: 'Tarjeta suave', style: { borderWidth: 0, radius: 12, shadow: 'soft', padding: 12 }, headerStyle: 'none', titleAlign: 'left' },
  { id: 'contorno', label: 'Contorno', style: { borderWidth: 2, radius: 10, shadow: 'none', padding: 12 }, fallback: { borderColor: NEUTRAL_BORDER }, headerStyle: 'none', titleAlign: 'left' },
  { id: 'recto', label: 'Recto', style: { borderWidth: 1, radius: 0, shadow: 'none', padding: 10 }, fallback: { borderColor: NEUTRAL_BORDER }, headerStyle: 'none', titleAlign: 'left' },
  { id: 'flotante', label: 'Flotante', style: { borderWidth: 0, radius: 20, shadow: 'strong', padding: 14 }, headerStyle: 'none', titleAlign: 'left' },
  { id: 'redondo', label: 'Redondeado', style: { borderWidth: 0, radius: 28, shadow: 'soft', padding: 16 }, headerStyle: 'none', titleAlign: 'center' },
  { id: 'encabezado', label: 'Con encabezado', style: { borderWidth: 0, radius: 8, shadow: 'soft', padding: 10 }, clear: ['headerBg:transparent'], headerStyle: 'color', titleAlign: 'left' },
  { id: 'sin-recuadro', label: 'Sin recuadro', style: { borderWidth: 0, radius: 0, shadow: 'none', padding: 6, bg: 'transparent' }, clear: ['bg2', 'bgAngle'], headerStyle: 'none', titleAlign: 'left' },
];

/** Estilo con la forma aplicada (los colores se conservan). */
export function applyShape(style: WidgetStyle | null | undefined, shape: ShapePreset): WidgetStyle {
  const out: WidgetStyle = { ...(style || {}) };
  for (const c of shape.clear || []) {
    const [k, only] = c.split(':');
    if (only === undefined || String(out[k]) === only) delete out[k];
  }
  // al salir de "Sin recuadro" vuelve el fondo de tarjeta normal
  if (shape.id !== 'sin-recuadro' && out['bg'] === 'transparent') { delete out['bg']; delete out['bg2']; delete out['bgAngle']; }
  for (const [k, v] of Object.entries(shape.fallback || {})) if (out[k] === undefined) out[k] = v;
  return Object.assign(out, shape.style);
}

/** Forma que coincide con el estilo y el encabezado actuales (null = otra). */
export function matchShape(style: WidgetStyle | null | undefined, headerStyle: string | undefined): string | null {
  const s = style || {};
  return SHAPE_PRESETS.find(p => (headerStyle || 'none') === p.headerStyle
    && Object.entries(p.style).every(([k, v]) => String(s[k]) === String(v)))?.id ?? null;
}

/** Quita los colores y deja solo la forma (para "De la app"). */
export const SHAPE_KEYS = ['borderWidth', 'radius', 'shadow', 'padding', 'font', 'titleSize', 'titleWeight'];
export function shapeOnly(style: WidgetStyle | null | undefined): WidgetStyle {
  const out: WidgetStyle = {};
  for (const k of SHAPE_KEYS) if (style?.[k] !== undefined) out[k] = style[k];
  if (Number(out['borderWidth']) > 0) out['borderColor'] = NEUTRAL_BORDER;
  return out;
}

// ------------------------------------------------------------------ tablero nuevo (2026-12-04)
/** Settings de un tablero nuevo con el tema dado (mismo resultado que aplicarlo en Configuración del tablero). */
export function themeSettings(t: DashboardTheme): { appearance: Record<string, any>; style: WidgetStyle; styleDark: WidgetStyle } {
  const original = t.id === 'original';
  const appearance: Record<string, any> = original ? {} : { theme: 'auto', headerStyle: t.keepShape ? 'none' : (t.appearance?.headerStyle || 'none') };
  if (!original && t.appearance?.titleAlign) appearance['titleAlign'] = t.appearance.titleAlign;
  return { appearance, style: t.keepShape ? {} : { ...t.light }, styleDark: t.keepShape ? {} : { ...t.dark } };
}
