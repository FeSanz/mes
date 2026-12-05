/**
 * Apariencia de widgets y dashboards.
 *
 * Dos niveles:
 *  - Organización (mes_organizations.dashboard_settings): tema claro/oscuro, fondo del dashboard,
 *    fondo de widget, redondeo, estilo de encabezado y alineación del título por defecto.
 *  - Widget (claves en `parameters`, sin cambios de esquema): `cardRadius`, `headerStyle`, `titleAlign`.
 *    Si no están (o valen 'inherit'), se usa el valor de la organización.
 *
 * Se aplica con clases/variables CSS en un contenedor alrededor del widget (ver global.scss
 * "Apariencia de widgets"), así funciona también con los 14 widgets anteriores sin modificarlos.
 */

/** 'auto' = según el modo claro/oscuro de la app (lo resuelve el tablero con resolveTheme). */
export type WidgetTheme = 'light' | 'dark' | 'auto';
export type HeaderStyle = 'color' | 'none';
export type TitleAlign = 'left' | 'center';

export interface OrgDashboardSettings {
  theme?: WidgetTheme;
  /** Fondo del dashboard ('' = el de la app). */
  dashboardBg?: string;
  /** Fondo de los widgets ('' = según el tema). */
  widgetBg?: string;
  cardRadius?: number;
  headerStyle?: HeaderStyle;
  titleAlign?: TitleAlign;
}

export interface EffectiveAppearance {
  theme: 'light' | 'dark';
  widgetBg: string;
  cardRadius: number;
  headerStyle: HeaderStyle;
  titleAlign: TitleAlign;
}

export const DEFAULT_ORG_SETTINGS: Required<OrgDashboardSettings> = {
  theme: 'light',
  dashboardBg: '',
  widgetBg: '',
  cardRadius: 12,
  headerStyle: 'color',
  titleAlign: 'left',
};

export const INHERIT = 'inherit';

const num = (v: any): number | null => (v === '' || v === null || v === undefined || v === INHERIT || !Number.isFinite(Number(v)) ? null : Number(v));
const clampRadius = (v: number) => Math.min(Math.max(Math.round(v), 0), 32);

/** Ajustes de organización completos (con valores por defecto). */
export function withOrgDefaults(org: OrgDashboardSettings | null | undefined): Required<OrgDashboardSettings> {
  const o = org || {};
  return {
    theme: o.theme === 'dark' || o.theme === 'auto' ? o.theme : 'light',
    dashboardBg: typeof o.dashboardBg === 'string' ? o.dashboardBg : '',
    widgetBg: typeof o.widgetBg === 'string' ? o.widgetBg : '',
    cardRadius: num(o.cardRadius) === null ? DEFAULT_ORG_SETTINGS.cardRadius : clampRadius(num(o.cardRadius)!),
    headerStyle: o.headerStyle === 'none' ? 'none' : 'color',
    titleAlign: o.titleAlign === 'center' ? 'center' : 'left',
  };
}

/** Cambia 'auto' por 'light'/'dark' según el modo de la app. */
export function resolveTheme<T extends OrgDashboardSettings>(a: T, appDark: boolean): T {
  return a?.theme === 'auto' ? { ...a, theme: appDark ? 'dark' : 'light' } : a;
}

/** Tono de un color #rgb/#rrggbb: 'dark' si es oscuro, 'light' si es claro; null si no es hex. */
export function bgTone(color: string | null | undefined): 'light' | 'dark' | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color || '').trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1];
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 < 140 ? 'dark' : 'light';
}

/** Apariencia final de un widget: lo del widget si lo define, si no lo de la organización. */
export function resolveAppearance(params: Record<string, any> | null | undefined, org: OrgDashboardSettings | null | undefined): EffectiveAppearance {
  const o = withOrgDefaults(org);
  const p = params || {};
  const radius = num(p['cardRadius']);
  return {
    // Con fondo de widget propio, el texto sigue a ese fondo (claro u oscuro) y no al modo de la app.
    theme: bgTone(o.widgetBg) ?? (o.theme === 'dark' ? 'dark' : 'light'),
    widgetBg: o.widgetBg,
    cardRadius: radius === null ? o.cardRadius : clampRadius(radius),
    headerStyle: p['headerStyle'] === 'color' || p['headerStyle'] === 'none' ? p['headerStyle'] : o.headerStyle,
    titleAlign: p['titleAlign'] === 'left' || p['titleAlign'] === 'center' ? p['titleAlign'] : o.titleAlign,
  };
}
