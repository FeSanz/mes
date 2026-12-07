import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PermissionsService } from '../services/permissions.service';

const KEY = 'lastDashboard';

function sessionUserId(): string {
  try { return String(JSON.parse(String(localStorage.getItem('userData')))?.UserId ?? ''); } catch { return ''; }
}

/** Recuerda el último tablero abierto por el usuario de la sesión. */
export function rememberDashboard(id: string | number | null | undefined) {
  if (id === null || id === undefined || !/^\d+$/.test(String(id))) return;
  localStorage.setItem(KEY, JSON.stringify({ u: sessionUserId(), id: String(id) }));
}
export function forgetDashboard() { localStorage.removeItem(KEY); }

/** Último tablero del usuario con sesión, o null (otro usuario, sin dato o dato dañado). */
export function lastDashboardId(): string | null {
  try {
    const v = JSON.parse(String(localStorage.getItem(KEY)));
    return v && v.u === sessionUserId() && /^\d+$/.test(String(v.id)) ? String(v.id) : null;
  } catch { return null; }
}

/**
 * /login (y la raíz, que redirige ahí) con sesión abierta: va directo al último tablero, sin pasar por el login.
 * Si el token ya venció, la primera petición responde 401/440 y ApiService regresa al login. (2026-12-06)
 */
export const sessionStartGuard: CanActivateFn = () => {
  if (localStorage.getItem('isLogged') !== 'true' || !localStorage.getItem('tk')) return true;
  const permissions = inject(PermissionsService);
  permissions.reloadUserData();
  const id = lastDashboardId();
  if (!id || !permissions.can('dashboards') || !permissions.canSeeDashboard(id)) return true;
  return inject(Router).parseUrl('/dashboard/' + id);
};
