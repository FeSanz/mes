import { WidgetStyle, pageBackground, sanitizeStyle } from './widget-style';

/**
 * Plantillas del tablero (2026-12-03; rehechas 2026-12-04).
 * Cada plantilla cambia la **presentación** (forma de los recuadros, tipografía, encabezado, separación), no solo el color.
 * El color se elige aparte con `tint` (un botón de color): la plantilla calcula sus tonos claro y oscuro a partir de él.
 * Se guardan en settings.style y settings.styleDark del tablero; el tablero usa uno u otro según el modo de la app.
 */
export interface ThemeTint { label: string; color: string; color2?: string; }
export interface DashboardTheme {
  id: string;
  label: string;
  light: WidgetStyle;
  dark: WidgetStyle;
  /** Encabezado y título que pone la plantilla (por defecto: sin barra de color). */
  appearance?: { headerStyle?: 'color' | 'none'; titleAlign?: 'left' | 'center' };
  /** Separación entre widgets que propone la plantilla. */
  density?: 'compact' | 'normal' | 'comfortable';
  /** Colores propuestos para el botón de color (el primero es el de la plantilla tal cual). */
  tints?: ThemeTint[];
  /** Estilos claro y oscuro con otro color. Sin esto la plantilla no cambia de color. */
  tint?: (color: string, color2?: string) => { light: WidgetStyle; dark: WidgetStyle };
}

// ---- color: lo justo para derivar tonos de un color base ----
export function hexToHsl(hex: string): [number, number, number] {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (!Number.isFinite(n) || h.length < 6) return [220, 60, 50];
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  let hue = 0;
  if (d) hue = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return [Math.round(hue * 60), Math.round(sat * 100), Math.round(l * 100)];
}
export function hsl(h: number, s: number, l: number, alpha = ''): string {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, '0');
  return '#' + f(0) + f(8) + f(4) + alpha;
}

const base = { headerBg: 'transparent', shadow: 'soft', titleWeight: '700' };

/** Cristal: tarjetas translúcidas sobre manchas difuminadas. */
const glass = { headerBg: 'transparent', shadow: 'soft', titleWeight: '600', pagePattern: 'blobs', borderWidth: 1, radius: 16, font: 'sans', titleSize: 12, padding: 10 };
function glassTint(color: string, color2?: string) {
  const [h, s0] = hexToHsl(color);
  const s = Math.max(35, s0);
  const h2 = color2 ? hexToHsl(color2)[0] : h + 50;
  return {
    light: { ...glass, pageBg: hsl(h, 45, 97), pageAccent: hsl(h, s, 60, '5c'), pageAccent2: hsl(h2, s, 66, '5c'), bg: '#ffffffd9', borderColor: '#ffffffb3',
      textColor: hsl(h, 35, 15), mutedColor: hsl(h, 14, 42), headerText: hsl(h, 60, 34) } as WidgetStyle,
    dark: { ...glass, pageBg: hsl(h, 45, 7), pageAccent: hsl(h, s, 45, '55'), pageAccent2: hsl(h2, s, 50, '55'), bg: hsl(h, 32, 13, 'cc'), borderColor: '#ffffff14',
      textColor: hsl(h, 40, 92), mutedColor: hsl(h, 18, 65), headerText: hsl(h, 80, 78) } as WidgetStyle,
  };
}

/** Sólido: tarjetas del color elegido, encabezado del mismo color y texto blanco. */
function solidTint(color: string) {
  const [h, s, l] = hexToHsl(color);
  const card = hsl(h, s, Math.min(l, 30)), muted = hsl(h, Math.min(s, 35), 76);
  const st = { bg: card, headerBg: card, headerText: '#ffffff', textColor: '#ffffff', mutedColor: muted, radius: 6 };
  return { light: { ...st, pageBg: '#eef0f6', shadow: 'soft' } as WidgetStyle, dark: { ...st, pageBg: '#14161a', shadow: 'none' } as WidgetStyle };
}

/** Noche: tarjetas redondeadas con borde fino de color y fondo degradado. */
const nocheShape = { ...base, pageAngle: 160, bgAngle: 180, borderWidth: 1, radius: 18, font: 'rounded', titleSize: 13, padding: 12 };
function nocheTint(color: string) {
  const [h, s0] = hexToHsl(color);
  const s = Math.max(40, s0);
  return {
    light: { ...nocheShape, pageBg: hsl(h, 38, 96), pageBg2: hsl(h, 38, 92), bg: '#ffffff', bg2: hsl(h, 60, 98), textColor: hsl(h, 40, 12), mutedColor: hsl(h, 16, 44),
      headerText: hsl(h, 22, 36), borderColor: hsl(h, s, 38, '33') } as WidgetStyle,
    dark: { ...nocheShape, pageBg: hsl(h, 42, 7), pageBg2: hsl(h, 42, 12), bg: hsl(h, 38, 13), bg2: hsl(h, 40, 10), textColor: hsl(h, 40, 93), mutedColor: hsl(h, 18, 62),
      headerText: hsl(h, 35, 72), borderColor: hsl(h, s, 58, '33') } as WidgetStyle,
  };
}

/** Sala de control: paneles rectos y compactos, tipografía monoespaciada, títulos del color elegido. */
const controlShape = { headerBg: 'transparent', shadow: 'none', borderWidth: 1, radius: 2, font: 'mono', titleSize: 11, titleWeight: '700', padding: 8 };
function controlTint(color: string) {
  const [h, s0] = hexToHsl(color);
  const s = Math.max(45, s0);
  return {
    light: { ...controlShape, pageBg: '#dde2e8', bg: '#ffffff', borderColor: '#9aa4b1', textColor: '#111827', mutedColor: '#5b6472', headerText: hsl(h, s, 30) } as WidgetStyle,
    dark: { ...controlShape, pageBg: '#0a0c0f', bg: '#12161b', borderColor: '#2b333d', textColor: '#dbe2ea', mutedColor: '#8792a0', headerText: hsl(h, s, 66) } as WidgetStyle,
  };
}

/** Cartel: tarjetas grandes y muy redondeadas, títulos centrados; pensado para verse de lejos. */
const posterShape = { headerBg: 'transparent', shadow: 'strong', borderWidth: 0, radius: 24, font: 'rounded', titleSize: 16, titleWeight: '800', padding: 18 };
function posterTint(color: string) {
  const [h, s0] = hexToHsl(color);
  const s = Math.max(45, s0);
  return {
    light: { ...posterShape, pageBg: hsl(h, 30, 94), bg: '#ffffff', textColor: '#111827', mutedColor: '#6b7280', headerText: hsl(h, s, 36) } as WidgetStyle,
    dark: { ...posterShape, pageBg: hsl(h, 25, 6), bg: hsl(h, 18, 13), textColor: '#f3f4f6', mutedColor: '#a1a7b3', headerText: hsl(h, s, 72) } as WidgetStyle,
  };
}

/** Contorno: sin relleno, solo la línea del color elegido; texto y fondo los pone el tema de la app. */
const outlineShape = { bg: 'transparent', headerBg: 'transparent', shadow: 'none', borderWidth: 2, radius: 10, titleWeight: '600', padding: 12 };
function outlineTint(color: string) {
  const [h, s0, l] = hexToHsl(color);
  const s = Math.max(40, s0);
  return {
    light: { ...outlineShape, borderColor: hsl(h, s, Math.min(l, 48)), headerText: hsl(h, s, 34) } as WidgetStyle,
    dark: { ...outlineShape, borderColor: hsl(h, s, Math.max(l, 58)), headerText: hsl(h, s, 74) } as WidgetStyle,
  };
}

const BRAND: ThemeTint[] = [
  { label: 'Azul', color: '#2563eb' }, { label: 'Turquesa', color: '#0891b2' }, { label: 'Verde', color: '#16a34a' }, { label: 'Ámbar', color: '#d97706' },
  { label: 'Rojo', color: '#dc2626' }, { label: 'Rosa', color: '#db2777' }, { label: 'Violeta', color: '#7c3aed' }, { label: 'Gris', color: '#64748b' },
];
const first = (t: ThemeTint, rest: ThemeTint[] = BRAND) => [t, ...rest.filter(x => x.color !== t.color)];
const GLASS_TINTS: ThemeTint[] = [
  { label: 'Aurora', color: '#22d3ee', color2: '#a78bfa' }, { label: 'Atardecer', color: '#fb923c', color2: '#f472b6' },
  { label: 'Océano', color: '#38bdf8', color2: '#2563eb' }, { label: 'Bosque', color: '#34d399', color2: '#a3e635' },
  { label: 'Uva', color: '#a855f7', color2: '#ec4899' }, { label: 'Lava', color: '#ef4444', color2: '#f59e0b' },
];

export const DASHBOARD_THEMES: DashboardTheme[] = [
  // Forma básica; colores y fondo los pone el tema de la app (claro/oscuro y el que se elija en el menú).
  { id: 'app', label: 'Tema', light: { borderWidth: 0, radius: 12, shadow: 'soft', padding: 12 }, dark: {} },
  { id: 'original', label: 'Clásico', light: {}, dark: {} },
  {
    // Estilo del tablero 7 (Dashboard 1): tarjetas índigo con encabezado del mismo color y texto blanco.
    id: 'indigo', label: 'Sólido', appearance: { headerStyle: 'color' },
    light: { pageBg: '#eef0f6', bg: '#05022e', headerBg: '#05022e', headerText: '#ffffff', textColor: '#ffffff', mutedColor: '#9aa3c7', radius: 6, shadow: 'soft' },
    dark: { pageBg: '#14161a', bg: '#05022e', headerBg: '#05022e', headerText: '#ffffff', textColor: '#ffffff', mutedColor: '#9aa3c7', radius: 6, shadow: 'none' },
    tints: first({ label: 'Índigo', color: '#05022e' }), tint: solidTint,
  },
  {
    id: 'noche', label: 'Noche',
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
    tints: first({ label: 'Cian', color: '#0891b2' }), tint: nocheTint,
  },
  {
    id: 'limpio', label: 'Limpio',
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
    id: 'grafito', label: 'Grafito',
    light: {
      ...base, pageBg: '#e7e9ec', bg: '#fafafa', textColor: '#18181b', mutedColor: '#71717a', headerText: '#52525b',
      borderColor: '#d4d4d8', borderWidth: 1, radius: 8, font: 'condensed', titleSize: 13, padding: 10,
    },
    dark: {
      ...base, pageBg: '#18181b', bg: '#27272a', textColor: '#f4f4f5', mutedColor: '#a1a1aa', headerText: '#a1a1aa',
      borderColor: '#3f3f46', borderWidth: 1, radius: 8, font: 'condensed', titleSize: 13, padding: 10,
    },
  },
  // Antes eran cuatro plantillas (Aurora, Atardecer, Océano, Bosque) que solo cambiaban el color: ahora es una con botón de color.
  { id: 'aurora', label: 'Cristal', ...glassTint('#22d3ee', '#a78bfa'), tints: GLASS_TINTS, tint: glassTint },
  { id: 'control', label: 'Sala de control', density: 'compact', ...controlTint('#16a34a'), tints: first({ label: 'Verde', color: '#16a34a' }), tint: controlTint },
  { id: 'cartel', label: 'Cartel', density: 'comfortable', appearance: { titleAlign: 'center' }, ...posterTint('#2563eb'), tints: first({ label: 'Azul', color: '#2563eb' }), tint: posterTint },
  { id: 'contorno', label: 'Contorno', ...outlineTint('#2563eb'), tints: first({ label: 'Azul', color: '#2563eb' }), tint: outlineTint },
];

/** Plantilla con otro color (ambos modos). */
export function tintTheme(t: DashboardTheme, tint: ThemeTint): { light: WidgetStyle; dark: WidgetStyle } {
  if (!t.tint || (t.tints?.[0] && t.tints[0].color === tint.color && t.tints[0].color2 === tint.color2)) return { light: { ...t.light }, dark: { ...t.dark } };
  return t.tint(tint.color, tint.color2);
}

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

/** Lo que distingue a una plantilla sin contar sus colores. */
const SIG_KEYS = ['radius', 'borderWidth', 'shadow', 'font', 'titleSize', 'titleWeight', 'padding', 'pagePattern'];
function signature(st: WidgetStyle | null | undefined): string {
  const s = st || {};
  const solid = s['bg'] !== undefined && s['bg'] === s['headerBg'];
  return SIG_KEYS.map(k => String(s[k] ?? '')).join('|') + '|' + (s['bg'] === 'transparent' ? 't' : s['bg'] !== undefined ? 'c' : '')
    + (s['bg2'] !== undefined ? 'g' : '') + (s['pageBg2'] !== undefined ? 'p' : '') + (solid ? 's' : '');
}

/** Plantilla que coincide con los estilos actuales, sea cual sea su color (null = personalizado). */
export function matchTheme(light: WidgetStyle | null | undefined, _dark?: WidgetStyle | null | undefined): string | null {
  const sig = signature(light);
  return DASHBOARD_THEMES.find(t => signature(t.light) === sig)?.id ?? null;
}

/** Color con el que está pintada la plantilla (para marcar el botón de color). */
export function currentTint(light: WidgetStyle | null | undefined): string | null {
  const s = light || {};
  const c = s['pageAccent'] ?? (s['bg'] !== undefined && s['bg'] === s['headerBg'] ? s['bg'] : undefined) ?? (s['bg'] === 'transparent' ? s['borderColor'] : undefined) ?? s['headerText'];
  return typeof c === 'string' ? c.slice(0, 7).toLowerCase() : null;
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
/** Settings de un tablero nuevo con la plantilla dada (mismo resultado que aplicarla en Configuración del tablero). */
export function themeSettings(t: DashboardTheme): { appearance: Record<string, any>; style: WidgetStyle; styleDark: WidgetStyle; view?: Record<string, any> } {
  const original = t.id === 'original';
  const appearance: Record<string, any> = original ? {} : { theme: 'auto', headerStyle: t.appearance?.headerStyle || 'none' };
  if (!original && t.appearance?.titleAlign) appearance['titleAlign'] = t.appearance.titleAlign;
  const out: { appearance: Record<string, any>; style: WidgetStyle; styleDark: WidgetStyle; view?: Record<string, any> } = { appearance, style: { ...t.light }, styleDark: { ...t.dark } };
  if (t.density && t.density !== 'normal') out.view = { density: t.density };
  return out;
}
