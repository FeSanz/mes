import { Injectable } from '@angular/core';

/** Áreas y niveles de permiso (fase 1 de roles, 2026-12-04; ver docs/plan-roles.md). */
export type PermArea = 'dashboards' | 'control' | 'devices' | 'history' | 'events' | 'maintenance' | 'manufacturing' | 'users' | 'api';
export type PermLevel = 'none' | 'view' | 'edit' | 'admin';
const LEVELS: PermLevel[] = ['none', 'view', 'edit', 'admin'];
const AREAS: PermArea[] = ['dashboards', 'control', 'devices', 'history', 'events', 'maintenance', 'manufacturing', 'users', 'api'];

/** Rol viejo → matriz equivalente (si el backend aún no manda `Permissions`). Igual que services/iot/permissions.js. */
function legacyPermissions(role: string): Record<PermArea, PermLevel> {
  const all = (l: PermLevel) => AREAS.reduce((o, a) => ({ ...o, [a]: l }), {} as Record<PermArea, PermLevel>);
  const none = all('none');
  if (role === 'SuperAdmin' || role === 'Admin') return all('admin');
  if (role === 'Andon') return { ...none, events: 'edit', maintenance: 'edit' };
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

  canEdit(): boolean {
    return this.isAdmin() || this.isSuperAdmin();
  }

  /** Matriz de permisos del usuario (de `/login` o `/permissions/me`; si no viene, la del rol viejo). */
  get permissions(): Record<PermArea, PermLevel> {
    const p = this.user?.Permissions;
    return p && typeof p === 'object' ? { ...legacyPermissions(''), ...p } : legacyPermissions(this.user?.Role);
  }

  /** ¿Alcanza el nivel? `can('dashboards', 'edit')`. */
  can(area: PermArea, level: PermLevel = 'view'): boolean {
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

  reloadUserData() {
    this.user = JSON.parse(String(localStorage.getItem("userData") == "undefined" ? "{}" : localStorage.getItem("userData")))
  }
}
