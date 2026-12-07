/**
 * Tablero compartido por enlace, solo lectura (2026-12-05): /dashboard/<uuid>.
 * El uuid es la llave: el backend lo resuelve en /api/public/dashboards/<uuid> (sin sesión).
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Qué puede hacer quien abre el enlace (lo decide quien comparte). */
export interface ShareOptions {
  live: boolean; fullscreen: boolean; theme: boolean; range: boolean; hideBar: boolean;
  png: boolean; pdf: boolean; widget: boolean; tv: boolean;
}
/** Un enlace del tablero (hasta 5), con su nombre y lo que permite. */
export interface ShareLink {
  token: string; name: string; enabled: boolean; options: ShareOptions;
  /** Aún sin generar (no tiene enlace). */ isNew?: boolean;
  /** Con cambios sin guardar. */ dirty?: boolean;
  busy?: boolean;
  /** Lo último guardado, para saber si cambió y poder descartar. */ orig?: string;
}
export const SHARE_DEFAULTS: ShareOptions = { live: true, fullscreen: true, theme: true, range: true, hideBar: true, png: false, pdf: false, widget: false, tv: false };
export const SHARE_OPTION_LABELS: { key: keyof ShareOptions; label: string }[] = [
  { key: 'live', label: 'Pausar en vivo' },
  { key: 'fullscreen', label: 'Pantalla completa' },
  { key: 'theme', label: 'Cambiar tema' },
  { key: 'range', label: 'Cambiar rango de fechas' },
  { key: 'hideBar', label: 'Ocultar barra' },
  { key: 'tv', label: 'Modo TV' },
  { key: 'png', label: 'Descargar PNG' },
  { key: 'pdf', label: 'Descargar PDF' },
  { key: 'widget', label: 'Descargar un widget' },
];

export function isShareToken(v: any): boolean { return UUID.test(String(v ?? '')); }

/** Token del enlace si la dirección es la de un tablero compartido; si no, null. */
export function shareTokenFromUrl(url: string = typeof location !== 'undefined' ? location.pathname : ''): string | null {
  const m = /^\/dashboard\/([^/?#]+)/.exec(url || '');
  return m && isShareToken(m[1]) ? m[1].toLowerCase() : null;
}

/** Dirección pública del enlace (en la app nativa no sirve `location.origin`: se usa la web). */
export function shareUrl(token: string): string {
  const native = typeof location !== 'undefined' && (/^(capacitor|ionic):/.test(location.protocol) || location.hostname === 'localhost' && !location.port);
  const origin = native || typeof location === 'undefined' ? 'https://mes-r495.onrender.com' : location.origin;
  return origin + '/dashboard/' + token;
}
