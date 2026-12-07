/**
 * Estilo personalizado de widgets y tableros (tipo Ubidots), sin CSS libre:
 *  - Solo propiedades de STYLE_SPEC con valores validados; lo demás se descarta y se informa.
 *  - Se aplica como clases `ws-*` + variables `--ws-*` en el contenedor `.wa` (ver global.scss "Estilo personalizado").
 *  - Herencia: tablero (mes_dashboards_group.settings.style) → widget (parameters.style). El más específico gana.
 *
 * MISMA lista que el backend: iot-services-rd/services/iot/style_sanitizer.js. Si cambias una, cambia la otra.
 */
export type StyleScope = 'widget' | 'dashboard';

type Spec =
  | { type: 'color'; label: string; scope?: 'dashboard' }
  | { type: 'number'; label: string; min: number; max: number; scope?: 'dashboard' }
  | { type: 'enum'; label: string; values: { value: string; label: string }[]; scope?: 'dashboard' };

export const STYLE_SPEC: Record<string, Spec> = {
  bg: { type: 'color', label: 'Fondo' },
  bg2: { type: 'color', label: 'Fondo 2 (degradado)' },
  bgAngle: { type: 'number', label: 'Ángulo', min: 0, max: 360 },
  textColor: { type: 'color', label: 'Texto' },
  mutedColor: { type: 'color', label: 'Texto secundario' },
  headerBg: { type: 'color', label: 'Fondo del encabezado' },
  headerText: { type: 'color', label: 'Texto del encabezado' },
  borderColor: { type: 'color', label: 'Borde' },
  borderWidth: { type: 'number', label: 'Grosor del borde', min: 0, max: 6 },
  radius: { type: 'number', label: 'Esquinas', min: 0, max: 32 },
  shadow: { type: 'enum', label: 'Sombra', values: [{ value: 'none', label: 'Sin sombra' }, { value: 'soft', label: 'Suave' }, { value: 'strong', label: 'Marcada' }] },
  font: {
    type: 'enum', label: 'Tipografía', values: [
      { value: 'system', label: 'Sistema' }, { value: 'sans', label: 'Sans' }, { value: 'serif', label: 'Serif' },
      { value: 'mono', label: 'Monoespaciada' }, { value: 'condensed', label: 'Condensada' }, { value: 'rounded', label: 'Redondeada' }],
  },
  titleSize: { type: 'number', label: 'Tamaño del título', min: 11, max: 28 },
  titleWeight: {
    type: 'enum', label: 'Grosor del título', values: [
      { value: '400', label: 'Normal' }, { value: '500', label: 'Medio' }, { value: '600', label: 'Semi negrita' },
      { value: '700', label: 'Negrita' }, { value: '800', label: 'Extra negrita' }],
  },
  padding: { type: 'number', label: 'Relleno', min: 0, max: 32 },
  pageBg: { type: 'color', label: 'Fondo del tablero', scope: 'dashboard' },
  pageBg2: { type: 'color', label: 'Fondo 2 del tablero', scope: 'dashboard' },
  pageAngle: { type: 'number', label: 'Ángulo del fondo', min: 0, max: 360, scope: 'dashboard' },
  // Fondo con manchas difuminadas (2026-12-03)
  pagePattern: { type: 'enum', label: 'Textura del fondo', values: [{ value: 'none', label: 'Lisa' }, { value: 'blobs', label: 'Manchas difuminadas' }], scope: 'dashboard' },
  pageAccent: { type: 'color', label: 'Color de manchas 1', scope: 'dashboard' },
  pageAccent2: { type: 'color', label: 'Color de manchas 2', scope: 'dashboard' },
};

export type WidgetStyle = Record<string, string | number>;

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(0|1|0?\.\d+|1\.0+)\s*)?\)$/i;

export function isColor(v: any): boolean {
  if (typeof v !== 'string') return false;
  const s = v.trim();
  if (s.toLowerCase() === 'transparent' || HEX.test(s)) return true;
  const m = RGB.exec(s);
  return !!m && [m[1], m[2], m[3]].every(n => Number(n) <= 255);
}

/** Propiedades válidas + mensajes de lo descartado. */
export function sanitizeStyle(input: any, scope: StyleScope = 'widget'): { style: WidgetStyle; errors: string[] } {
  const style: WidgetStyle = {};
  const errors: string[] = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { style, errors };
  for (const [key, raw] of Object.entries(input)) {
    const spec = STYLE_SPEC[key];
    if (!spec || (spec.scope === 'dashboard' && scope !== 'dashboard')) { errors.push(`${key}: propiedad no permitida`); continue; }
    if (raw === null || raw === undefined || raw === '') continue;
    if (spec.type === 'color') {
      if (isColor(raw)) style[key] = String(raw).trim(); else errors.push(`${spec.label}: color no válido`);
    } else if (spec.type === 'number') {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= spec.min && n <= spec.max) style[key] = Math.round(n);
      else errors.push(`${spec.label}: entre ${spec.min} y ${spec.max}`);
    } else if (spec.values.some(v => v.value === String(raw))) style[key] = String(raw);
    else errors.push(`${spec.label}: valor no válido`);
  }
  return { style, errors };
}

// ------------------------------------------------------------------ CSS avanzado (texto)

const CSS_TO_KEY: Record<string, string> = {
  'background-color': 'bg', color: 'textColor', 'border-color': 'borderColor', 'border-width': 'borderWidth',
  'border-radius': 'radius', padding: 'padding', 'font-size': 'titleSize', 'font-weight': 'titleWeight',
  '--header-bg': 'headerBg', '--header-color': 'headerText', '--muted-color': 'mutedColor',
};
const FONT_ALIASES: Record<string, string> = { monospace: 'mono', 'sans-serif': 'sans', 'system-ui': 'system' };

/**
 * Convierte texto tipo CSS (`background: #123; color: white; border-radius: 8px`) a un estilo validado.
 * Solo declaraciones `propiedad: valor;` de la lista; nada de selectores, llaves, @reglas ni url().
 */
export function parseCssText(text: string, scope: StyleScope = 'widget'): { style: WidgetStyle; errors: string[] } {
  const errors: string[] = [];
  const raw: Record<string, any> = {};
  const src = String(text || '');
  if (/[{}<>@]|url\s*\(|expression\s*\(|\\/i.test(src)) {
    return { style: {}, errors: ['Solo se permiten declaraciones "propiedad: valor;" (sin selectores, llaves, @ ni url)'] };
  }
  for (const decl of src.split(';')) {
    if (!decl.trim()) continue;
    const i = decl.indexOf(':');
    if (i < 1) { errors.push(`"${decl.trim()}": falta ":"`); continue; }
    const prop = decl.slice(0, i).trim().toLowerCase();
    const value = decl.slice(i + 1).trim().replace(/\s*!important$/i, '');
    const px = (v: string) => v.replace(/px$/i, '');
    if (prop === 'background' || prop === 'background-image') {
      const g = /^linear-gradient\(\s*(\d{1,3})deg\s*,\s*(.+?)\s*,\s*(.+)\)$/i.exec(value);
      if (g) { raw['bgAngle'] = g[1]; raw['bg'] = g[2]; raw['bg2'] = g[3]; } else raw['bg'] = value;
    } else if (prop === 'border') {
      const m = /^(\d+)px\s+solid\s+(.+)$/i.exec(value);
      if (m) { raw['borderWidth'] = m[1]; raw['borderColor'] = m[2]; } else errors.push('border: usa "Npx solid color"');
    } else if (prop === 'box-shadow') {
      raw['shadow'] = ['none', 'soft', 'strong'].includes(value) ? value : (errors.push('box-shadow: none, soft o strong'), undefined);
    } else if (prop === 'font-family') {
      const f = value.replace(/["']/g, '').toLowerCase();
      raw['font'] = FONT_ALIASES[f] || f;
    } else if (scope === 'dashboard' && (prop === '--page-bg' || prop === '--page-background')) {
      const g = /^linear-gradient\(\s*(\d{1,3})deg\s*,\s*(.+?)\s*,\s*(.+)\)$/i.exec(value);
      if (g) { raw['pageAngle'] = g[1]; raw['pageBg'] = g[2]; raw['pageBg2'] = g[3]; } else raw['pageBg'] = value;
    } else if (CSS_TO_KEY[prop]) {
      const key = CSS_TO_KEY[prop];
      raw[key] = STYLE_SPEC[key].type === 'number' ? px(value) : value;
    } else {
      errors.push(`${prop}: propiedad no permitida`);
    }
  }
  const res = sanitizeStyle(raw, scope);
  return { style: res.style, errors: [...errors, ...res.errors] };
}

/** Estilo → texto CSS editable (inverso aproximado de parseCssText). */
export function styleToCssText(style: WidgetStyle | null | undefined): string {
  const s = style || {};
  const out: string[] = [];
  if (s['bg'] !== undefined) out.push(s['bg2'] !== undefined ? `background: linear-gradient(${s['bgAngle'] ?? 135}deg, ${s['bg']}, ${s['bg2']})` : `background: ${s['bg']}`);
  if (s['pageBg'] !== undefined) out.push(s['pageBg2'] !== undefined ? `--page-bg: linear-gradient(${s['pageAngle'] ?? 135}deg, ${s['pageBg']}, ${s['pageBg2']})` : `--page-bg: ${s['pageBg']}`);
  const map: [string, string, string?][] = [
    ['textColor', 'color'], ['mutedColor', '--muted-color'], ['headerBg', '--header-bg'], ['headerText', '--header-color'],
    ['borderColor', 'border-color'], ['borderWidth', 'border-width', 'px'], ['radius', 'border-radius', 'px'],
    ['padding', 'padding', 'px'], ['titleSize', 'font-size', 'px'], ['titleWeight', 'font-weight'], ['shadow', 'box-shadow'], ['font', 'font-family'],
  ];
  for (const [k, css, unit] of map) if (s[k] !== undefined) out.push(`${css}: ${s[k]}${unit || ''}`);
  return out.join(';\n') + (out.length ? ';' : '');
}

// ------------------------------------------------------------------ aplicar

const FONTS: Record<string, string> = {
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  sans: '"Helvetica Neue", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, "Cascadia Mono", Consolas, monospace',
  condensed: '"Roboto Condensed", "Arial Narrow", sans-serif-condensed, sans-serif',
  rounded: 'ui-rounded, "Nunito", "Varela Round", system-ui, sans-serif',
};
const SHADOWS: Record<string, string> = {
  none: 'none', soft: '0 2px 10px rgba(0,0,0,.12)', strong: '0 8px 28px rgba(0,0,0,.35)',
};

/**
 * Tablero → widget (los valores del widget ganan). Ambos se validan.
 * Texto automático (2026-12-04): si hay fondo opaco y el texto no se definió (o viene del tablero y no se lee
 * sobre el fondo del widget), se usa texto oscuro o claro según el fondo. Así un widget blanco en modo oscuro
 * no queda con letra blanca.
 */
export function mergeStyles(dashboard: any, widget: any): WidgetStyle {
  const w = sanitizeStyle(widget, 'widget').style;
  const out: WidgetStyle = { ...sanitizeStyle(dashboard, 'widget').style, ...w };
  // Tarjeta invisible (2026-12-07): lo que hay detrás del texto es el fondo del tablero, y el encabezado tampoco tiene
  // fondo propio. Los colores de texto heredados del tema (pensados para su tarjeta) se revisan contra ese fondo;
  // si el tablero no define fondo, se quitan y manda el tema de la app.
  const ghost = String(out['bg']).toLowerCase() === 'transparent' && out['bg2'] === undefined;
  let backdrop: any = out['bg'];
  if (ghost) {
    backdrop = sanitizeStyle(dashboard, 'dashboard').style['pageBg'];
    if (w['headerText'] === undefined) delete out['headerText'];
    if (backdrop === undefined) {
      if (w['textColor'] === undefined) delete out['textColor'];
      if (w['mutedColor'] === undefined) delete out['mutedColor'];
      return out;
    }
  }
  const light = isLightBg(backdrop);
  if (light === null) return out;
  const fits = (fg: any, min: number) => { const r = contrastRatio(String(fg), String(backdrop)); return r === null || r >= min; };
  if (out['textColor'] === undefined || (w['textColor'] === undefined && !fits(out['textColor'], 3))) {
    out['textColor'] = light ? '#1f2328' : '#f3f4f6';
    if (w['mutedColor'] === undefined) out['mutedColor'] = light ? '#5f6672' : '#a3aac0';
  } else if (out['mutedColor'] !== undefined && w['mutedColor'] === undefined && !fits(out['mutedColor'], 2)) {
    out['mutedColor'] = light ? '#5f6672' : '#a3aac0';
  }
  if (ghost && w['headerText'] === undefined) out['headerText'] = out['textColor'];
  return out;
}

/** ¿Fondo claro? null si no hay fondo, es degradado o es translúcido (depende de lo que haya detrás). */
function isLightBg(bg: any): boolean | null {
  if (bg === undefined || bg === null) return null;
  const c = String(bg).trim();
  const m = RGB.exec(c);
  if (m && m[4] !== undefined && Number(m[4]) < 0.6) return null;
  if (HEX.test(c) && (c.length === 9 || c.length === 5)) {
    const a = c.length === 9 ? parseInt(c.slice(7, 9), 16) / 255 : parseInt(c[4] + c[4], 16) / 255;
    if (a < 0.6) return null;
  }
  const r = contrastRatio(c, '#000000');
  return r === null ? null : r > Math.sqrt(21);
}

const bgValue = (c1: any, c2: any, angle: any) => (c2 !== undefined ? `linear-gradient(${angle ?? 135}deg, ${c1}, ${c2})` : String(c1));

/** Clases `ws-*` y variables `--ws-*` para el contenedor `.wa`. */
export function styleToCss(style: WidgetStyle): { classes: string[]; vars: Record<string, string> } {
  const classes: string[] = [];
  const vars: Record<string, string> = {};
  const set = (cls: string, entries: Record<string, string>) => { classes.push(cls); Object.assign(vars, entries); };
  if (style['bg'] !== undefined) set('ws-bg', { '--ws-bg': bgValue(style['bg'], style['bg2'], style['bgAngle']) });
  // Tarjeta invisible («Sin recuadro»): el encabezado también va transparente, aunque el estilo o el widget le den color
  if (String(style['bg']).toLowerCase() === 'transparent' && style['bg2'] === undefined) classes.push('ws-ghost');
  if (style['textColor'] !== undefined) set('ws-text', { '--ws-text': String(style['textColor']) });
  if (style['mutedColor'] !== undefined) set('ws-muted', { '--ws-muted': String(style['mutedColor']) });
  if (style['headerBg'] !== undefined) set('ws-header-bg', { '--ws-header-bg': String(style['headerBg']) });
  if (style['headerText'] !== undefined) set('ws-header-text', { '--ws-header-text': String(style['headerText']) });
  if (style['borderColor'] !== undefined || style['borderWidth'] !== undefined) {
    set('ws-border', { '--ws-border': `${style['borderWidth'] ?? 1}px solid ${style['borderColor'] ?? 'currentColor'}` });
  }
  if (style['shadow'] !== undefined) set('ws-shadow', { '--ws-shadow': SHADOWS[String(style['shadow'])] });
  if (style['font'] !== undefined) set('ws-font', { '--ws-font': FONTS[String(style['font'])] });
  if (style['titleSize'] !== undefined) set('ws-title-size', { '--ws-title-size': style['titleSize'] + 'px' });
  if (style['titleWeight'] !== undefined) set('ws-title-weight', { '--ws-title-weight': String(style['titleWeight']) });
  if (style['padding'] !== undefined) set('ws-pad', { '--ws-pad': style['padding'] + 'px' });
  return { classes, vars };
}

/** Fondo de la página del tablero, o null si el tablero no lo define. */
export function pageBackground(style: any): string | null {
  const s = sanitizeStyle(style, 'dashboard').style;
  if (s['pageBg'] === undefined) return null;
  const base = bgValue(s['pageBg'], s['pageBg2'], s['pageAngle']);
  return s['pagePattern'] === 'blobs' ? blobLayers(s['pageAccent'], s['pageAccent2']) + ', ' + base : base;
}

/** Manchas difuminadas: degradados radiales suaves en posiciones fijas, alternando los dos colores. */
const BLOBS: [number, number, number, number][] = [
  [12, 18, 38, 32], [88, 12, 30, 28], [70, 62, 34, 30], [22, 80, 32, 28], [50, 38, 22, 20], [95, 92, 26, 24],
];
export function blobLayers(c1: any, c2: any): string {
  const a = isColor(c1) ? String(c1) : '#60a5fa55';
  const b = isColor(c2) ? String(c2) : a;
  return BLOBS.map(([x, y, w, h], i) => `radial-gradient(${w}% ${h}% at ${x}% ${y}%, ${i % 2 ? b : a} 0%, transparent 70%)`).join(', ');
}

// ------------------------------------------------------------------ comprobaciones

function rgbOf(color: string): [number, number, number] | null {
  const c = color.trim();
  if (HEX.test(c)) {
    let h = c.slice(1);
    if (h.length <= 4) h = h.split('').map(x => x + x).join('');
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
  }
  const m = RGB.exec(c);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Relación de contraste WCAG (1–21) o null si no se puede calcular. */
export function contrastRatio(a: string, b: string): number | null {
  const ra = rgbOf(a), rb = rgbOf(b);
  if (!ra || !rb) return null;
  const lum = ([r, g, bl]: number[]) => {
    const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl);
  };
  const [l1, l2] = [lum(ra), lum(rb)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Avisos (no bloquean): poco contraste entre texto y fondo. */
export function styleWarnings(style: WidgetStyle): string[] {
  const w: string[] = [];
  const check = (fg: any, bg: any, label: string) => {
    if (fg === undefined || bg === undefined) return;
    const r = contrastRatio(String(fg), String(bg));
    if (r !== null && r < 3) w.push(`${label}: poco contraste (${r.toFixed(1)}:1)`);
  };
  check(style['textColor'], style['bg'], 'Texto');
  check(style['headerText'], style['headerBg'], 'Encabezado');
  return w;
}
