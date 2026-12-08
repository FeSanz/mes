import { Injectable } from '@angular/core';
import { ApiService } from './api.service';
import { PermissionsService } from './permissions.service';
import { ThemeService } from './theme.service';
import { shareTokenFromUrl } from '../models/share-link';

/** Aviso (en `window`) de que cambiaron los datos de la sesión; `detail.orgs` = cambiaron las organizaciones. */
export const SESSION_CHANGED = 'session:changed';

/** Cada cuánto se consulta la sesión con la app a la vista. */
const POLL_MS = 60_000;
/** Mínimo entre dos consultas (navegar o volver a la pestaña no piden de más). */
const MIN_GAP_MS = 20_000;

/** JSON con las claves ordenadas: dos respuestas iguales se comparan igual venga como venga el orden. */
function stable(v: any): string {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  return JSON.stringify(v ?? null);
}
const orgIds = (u: any): string => (u?.Company?.Organizations || []).map((o: any) => o?.OrganizationId).sort().join(',');

/**
 * Sesión al día sin volver a entrar (2026-12-07): rol, permisos, tableros y organizaciones se leen del
 * servidor (`GET /session/me`) cada minuto, al navegar y al volver a la pestaña. Si algo cambió, se guarda
 * en `userData` y se avisa con `session:changed` (el menú y la lista de tableros se actualizan).
 * Cuenta borrada o desactivada → el servidor responde 401 y ApiService cierra la sesión.
 */
@Injectable({ providedIn: 'root' })
export class SessionSyncService {
  private last = 0;
  private running: Promise<boolean> | null = null;
  private timer: any = null;
  /** Backend sin /session/me: se sigue con /permissions/me (solo rol y permisos). */
  private legacy = false;

  constructor(private api: ApiService, private permissions: PermissionsService, private theme: ThemeService) { }

  private get logged(): boolean {
    return localStorage.getItem('isLogged') === 'true' && !!localStorage.getItem('tk') && !shareTokenFromUrl();
  }

  /** Empieza a vigilar (una vez, al arrancar la app). */
  start() {
    if (this.timer) return;
    this.timer = setInterval(() => { if (document.visibilityState !== 'hidden') this.refresh(); }, POLL_MS);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') this.refresh(); });
    window.addEventListener('online', () => this.refresh());
  }

  /** Consulta la sesión (si toca). Devuelve true si cambió algo. */
  refresh(force = false): Promise<boolean> {
    if (!this.logged) return Promise.resolve(false);
    if (this.running) return this.running;
    if (!force && Date.now() - this.last < MIN_GAP_MS) return Promise.resolve(false);
    this.last = Date.now();
    this.running = this.run().catch(() => false).finally(() => { this.running = null; });
    return this.running;
  }

  private async run(): Promise<boolean> {
    if (!this.legacy) {
      const r = await this.api.GetRequestRenderQuiet('session/me');
      if (r?.status === 404) this.legacy = true;
      else if (r?.status === 200 && !r.data?.errorsExistFlag && r.data?.items) return this.apply(r.data.items);
      else return false;
    }
    const p = await this.api.GetRequestRenderQuiet('permissions/me');
    if (p?.status !== 200 || p.data?.errorsExistFlag || !p.data?.items) return false;
    this.permissions.reloadUserData();
    return this.apply({ ...this.permissions.user, ...p.data.items });
  }

  private apply(items: any): boolean {
    if (!this.logged) return false;
    this.permissions.reloadUserData();
    const cur = this.permissions.user || {};
    if (cur.UserId !== undefined && items.UserId !== undefined && String(cur.UserId) !== String(items.UserId)) return false;   // otra sesión
    // Las preferencias (tema) las maneja ThemeService en este equipo: no se pisan desde aquí,
    // salvo un tema que asignó un Master (2026-12-07: trae `assigned`, distinto del que ya se aplicó)
    const sp = items.Preferences, assigned = !!sp?.assigned && sp.assigned !== cur.Preferences?.assigned && !this.theme.recentlyChanged();
    if (assigned) this.theme.applyPreferences(sp);
    const next = { ...cur, ...items, Preferences: assigned ? sp : (cur.Preferences ?? items.Preferences) };
    if (stable(next) === stable(cur)) return false;
    localStorage.setItem('userData', JSON.stringify(next));
    this.permissions.reloadUserData();
    window.dispatchEvent(new CustomEvent(SESSION_CHANGED, { detail: { orgs: orgIds(cur) !== orgIds(next) } }));
    return true;
  }
}
