import { Injectable } from '@angular/core';
import { shareTokenFromUrl } from '../models/share-link';

/** Áreas y niveles de permiso (fase 1 de roles, 2026-12-04; ver docs/plan-roles.md). */
export type PermArea = 'dashboards' | 'control' | 'devices' | 'history' | 'events' | 'maintenance' | 'manufacturing' | 'users' | 'api' | 'ai';
export type PermLevel = 'none' | 'view' | 'edit' | 'admin';
const LEVELS: PermLevel[] = ['none', 'view', 'edit', 'admin'];
const AREAS: PermArea[] = ['dashboards', 'control', 'devices', 'history', 'events', 'maintenance', 'manufacturing', 'users', 'api', 'ai'];

/**
 * Rol viejo → matriz que reproduce el menú y las pantallas de hoy (si el usuario no tiene `role_id`).
 * Igual que LEGACY_MATRIX en services/iot/permissions.js del backend.
 */
function allLevels(l: PermLevel): Record<PermArea, PermLevel> {
  return AREAS.reduce((o, a) => ({ ...o, [a]: l }), {} as Record<PermArea, PermLevel>);
}
export function legacyPermissions(role: string): Record<PermArea, PermLevel> {
  const none = allLevels('none');
  if (role === 'SuperAdmin' || role === 'Admin') return allLevels('admin');
  if (role === 'Andon') return { ...none, devices: 'edit', history: 'admin', events: 'edit', maintenance: 'edit' };
  if (role === 'AccessManager') return { ...none, dashboards: 'view', control: 'view', users: 'view' };
  return { ...none, dashboards: 'view', control: 'view' };
}

@Injectable({
  providedIn: 'root'
})
export class PermissionsService {
  user: any = {}
  constructor() {
    const rawData = localStorage.getItem("userData");
    try {
      this.user = rawData ? JSON.parse(rawData) : {};
    } catch (e) {
      this.user = {};
    }
  }

  isAdmin(): boolean {
    return this.user?.Role === 'Admin';
  }

  isSuperAdmin(): boolean {
    return this.user?.Role === 'SuperAdmin';
  }

  isViewer(): boolean {
    return this.user?.Role === 'Viewer';
  }
  
  isAndon(): boolean {
    return this.user?.Role === 'Andon';
  }

  isAccessManager(): boolean {
    return this.user?.Role === 'AccessManager';
  }

  /** Master: control total de la plataforma; edita las plantillas de roles (2026-12-04). */
  isMaster(): boolean {
    return this.user?.RoleKey === 'master';
  }

  /**
   * Guarda los permisos vigentes que da `/permissions/me` en userData, para que un cambio de rol
   * (o de una plantilla) se aplique sin volver a entrar.
   */
  applyAccess(items: any) {
    if (!items || typeof items !== 'object') return;
    this.reloadUserData();
    const next = { ...this.user, RoleId: items.RoleId, RoleKey: items.RoleKey, RoleName: items.RoleName,
      Permissions: items.Permissions, Dashboards: items.Dashboards };
    localStorage.setItem('userData', JSON.stringify(next));
    this.user = next;
  }

  canEdit(): boolean {
    return this.isAdmin() || this.isSuperAdmin();
  }

  /** Matriz de permisos del usuario (de `/login` o `/permissions/me`; si no viene, la del rol viejo). */
  get permissions(): Record<PermArea, PermLevel> {
    const p = this.user?.Permissions;
    return p && typeof p === 'object' ? { ...allLevels('none'), ...p } : legacyPermissions(this.user?.Role);
  }

  /** ¿Alcanza el nivel? `can('dashboards', 'edit')`. */
  can(area: PermArea, level: PermLevel = 'view'): boolean {
    if (shareTokenFromUrl()) return false;   // enlace compartido: solo lectura, aunque haya sesión
    return LEVELS.indexOf(this.permissions[area] || 'none') >= LEVELS.indexOf(level);
  }

  /** Tableros permitidos: null = todos. */
  get dashboardScope(): number[] | null {
    const d = this.user?.Dashboards;
    return Array.isArray(d) ? d.map(Number) : null;
  }
  canSeeDashboard(groupId: any): boolean {
    const s = this.dashboardScope;
    return s === null || s.includes(Number(groupId));
  }

  /** ¿Tiene rol nuevo (mes_roles)? Sin él, algunas acciones siguen como antes (p. ej. borrar tablero = SuperAdmin). */
  hasRole(): boolean {
    return this.user?.RoleId !== null && this.user?.RoleId !== undefined;
  }

  /**
   * Con rol nuevo manda la matriz; sin él, la regla de antes (`legacy`), para que nadie cambie hasta migrarlo.
   * `canDo('devices', 'admin', permissions.isSuperAdmin())`.
   */
  canDo(area: PermArea, level: PermLevel, legacy: boolean): boolean {
    return this.hasRole() ? this.can(area, level) : legacy;
  }

  canDeleteDashboard(): boolean {
    return this.canDo('dashboards', 'admin', this.isSuperAdmin());
  }

  /** Primera pantalla permitida cuando no hay tableros o una ruta se niega. */
  homePath(): string {
    if (this.can('dashboards')) return '/dashboards';
    if (this.can('events')) return '/alerts';
    if (this.can('devices')) return '/devices';
    if (this.can('history')) return '/historical-details';
    if (this.can('users')) return '/settings/users';
    return '/settings/user';
  }

  reloadUserData() {
    try {
      this.user = JSON.parse(String(localStorage.getItem("userData") == "undefined" ? "{}" : localStorage.getItem("userData"))) || {};
    } catch {
      this.user = {};
    }
  }
}
