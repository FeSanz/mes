import { APP_THEMES } from 'src/app/services/theme.service';

/**
 * Actividad y tema de los usuarios (2026-12-07, solo Master): filtros y textos sin Angular.
 * Datos de GET /users cuando quien pide es Master: last_login_at, last_seen_at, login_count, password_changed_at,
 * created_at y preferences ({ theme, mode, dashboards, assigned? }).
 */
export interface ActivityFilter {
  /** '' | 'done' (ya creó la suya) | 'pending' (debe crearla) */
  pass: string;
  /** '' | 'online' | '7' | '30' | 'old' (hace más de 30 días) | 'never' */
  seen: string;
  /** '' | 'default' (sin tema propio) | id de tema */
  theme: string;
  /** '' | 'app' (tiene la app del celular) | 'web' (solo navegador) | 'none' (sin equipos registrados) */
  app: string;
}
export const emptyActivityFilter = (): ActivityFilter => ({ pass: '', seen: '', theme: '', app: '' });

// ---------------------------------------------------------------- Equipos (auditoría)
/** Equipo para mostrar: los que reporta la app y, si no hay, los que tienen notificaciones. */
export interface DeviceRow {
  icon: string; name: string; detail: string; last: any; logins: number; app: boolean;
  /** Equipo registrado: su clave, sesiones abiertas (sin la de quien consulta) y si es el de quien consulta. */
  key?: string; sessions?: number; mine?: boolean;
}

export function hasApp(u: any): boolean {
  return (u?.devices || []).some((d: any) => d.platform && d.platform !== 'web') || (u?.push_devices || []).length > 0;
}
export function deviceRows(u: any): DeviceRow[] {
  const rows: DeviceRow[] = (u?.devices || []).map((d: any) => {
    const app = d.platform && d.platform !== 'web';
    return {
      icon: app ? 'phone-portrait-outline' : 'desktop-outline', app,
      name: app ? [d.manufacturer, d.model].filter(Boolean).join(' ') || 'Celular' : (d.browser || 'Navegador'),
      detail: [d.os, d.app_version ? 'app ' + d.app_version : ''].filter(Boolean).join(' · '),
      last: d.last_seen, logins: d.login_count || 0,
      key: d.key, sessions: d.sessions || 0, mine: !!d.mine,
    };
  });
  // Celulares con notificaciones que aún no reportan su equipo (versiones anteriores de la app)
  const known = new Set(rows.filter(r => r.app).map(r => r.name.toLowerCase()));
  for (const p of u?.push_devices || []) {
    const name = p.model && p.model !== 'UNKNOWN' ? p.model : 'Celular';
    if ([...known].some(k => k.includes(name.toLowerCase()))) continue;
    rows.push({ icon: 'phone-portrait-outline', app: true, name, detail: 'Notificaciones', last: p.since, logins: 0 });
  }
  return rows;
}

const DAY = 86_400_000;
/** En línea: actividad en los últimos 3 min (la app consulta la sesión cada minuto). */
export const ONLINE_MS = 3 * 60_000;

const ms = (v: any): number | null => { const t = v ? new Date(v).getTime() : NaN; return isNaN(t) ? null : t; };

export function isOnline(u: any, now = Date.now()): boolean {
  const t = ms(u?.last_seen_at);
  return t !== null && now - t < ONLINE_MS;
}

/** Último ingreso o actividad, lo más reciente. */
export function lastActivity(u: any): number | null {
  const a = ms(u?.last_login_at), b = ms(u?.last_seen_at);
  return a === null ? b : b === null ? a : Math.max(a, b);
}

export function matchesActivity(u: any, f: ActivityFilter, now = Date.now()): boolean {
  if (f.pass === 'pending' && !u?.must_reset) return false;
  if (f.pass === 'done' && u?.must_reset) return false;
  if (f.seen) {
    const t = lastActivity(u);
    if (f.seen === 'never') { if (t !== null) return false; }
    else if (f.seen === 'online') { if (!isOnline(u, now)) return false; }
    else if (f.seen === 'old') { if (t === null || now - t <= 30 * DAY) return false; }
    else if (t === null || now - t > Number(f.seen) * DAY) return false;
  }
  if (f.app) {
    const n = (u?.devices || []).length + (u?.push_devices || []).length, app = hasApp(u);
    if (f.app === 'app' ? !app : f.app === 'web' ? (app || !n) : n > 0) return false;
  }
  if (f.theme) {
    const own = u?.preferences?.theme;
    if (f.theme === 'default' ? !!own : own !== f.theme) return false;
  }
  return true;
}

/** «hace 5 min», «hace 3 h», «ayer», «hace 12 días», o la fecha. */
export function ago(v: any, now = Date.now()): string {
  const t = ms(v);
  if (t === null) return '';
  const d = Math.max(0, now - t);
  if (d < 60_000) return 'ahora';
  if (d < 3_600_000) return 'hace ' + Math.floor(d / 60_000) + ' min';
  if (d < DAY) return 'hace ' + Math.floor(d / 3_600_000) + ' h';
  if (d < 2 * DAY) return 'ayer';
  if (d < 31 * DAY) return 'hace ' + Math.floor(d / DAY) + ' días';
  return fullDate(v);
}

export function fullDate(v: any): string {
  const t = ms(v);
  return t === null ? '' : new Date(t).toLocaleString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function themeLabel(id: string | undefined | null): string {
  return APP_THEMES.find(t => t.id === id)?.label || 'Clásico';
}

/** Color de muestra del tema (Clásico: el azul de siempre). */
export function themeSwatch(id: string | undefined | null, mode: string | undefined | null): string {
  const t = APP_THEMES.find(x => x.id === id);
  const p = mode === 'dark' ? t?.dark : t?.light;
  return p?.primary || '#0054e9';
}
