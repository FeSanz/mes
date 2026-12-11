/**
 * Lógica de la pestaña Roles (fase 3 de roles, 2026-12-04). Sin Angular; pruebas en role-admin.spec.ts.
 */
import { PermArea, PermLevel, legacyPermissions } from 'src/app/services/permissions.service';

export const AREA_LABELS: { area: PermArea; label: string; icon: string }[] = [
  { area: 'dashboards', label: 'Tableros', icon: 'grid-outline' },
  { area: 'control', label: 'Control de equipos', icon: 'toggle-outline' },
  { area: 'devices', label: 'Dispositivos', icon: 'hardware-chip-outline' },
  { area: 'history', label: 'Histórico', icon: 'podium-outline' },
  { area: 'events', label: 'Eventos y alertas', icon: 'notifications-outline' },
  { area: 'maintenance', label: 'Mantenimiento', icon: 'hammer-outline' },
  { area: 'manufacturing', label: 'Manufactura', icon: 'cube-outline' },
  { area: 'users', label: 'Usuarios y roles', icon: 'people-outline' },
  { area: 'api', label: 'API para equipos', icon: 'code-slash-outline' },
  { area: 'ai', label: 'Acceso por IA', icon: 'sparkles-outline' },
];

export const LEVEL_LABELS: { level: PermLevel; label: string }[] = [
  { level: 'none', label: 'No' },
  { level: 'view', label: 'Ver' },
  { level: 'edit', label: 'Editar' },
  { level: 'admin', label: 'Admin' },
];
const ORDER: PermLevel[] = ['none', 'view', 'edit', 'admin'];

/** Qué permite cada nivel en las áreas donde no es obvio (pista corta bajo la fila). */
export const AREA_HINTS: Partial<Record<PermArea, string>> = {
  dashboards: 'Editar: widgets y tableros · Admin: borrar y estilo',
  control: 'Editar: opera interruptores y deslizadores · Ver: solo con «Permitir a operadores»',
  devices: 'Admin: borrar máquinas y sensores',
  users: 'Admin: crear y editar roles',
  ai: 'Ver: conecta su propia IA (solo lectura)',
};

export type Perms = Record<PermArea, PermLevel>;

export interface RoleForm {
  role_id?: number;
  name: string;
  description: string;
  permissions: Perms;
  /** null = todos los tableros. */
  dashboards: number[] | null;
}

export function nonePerms(): Perms {
  return AREA_LABELS.reduce((o, a) => ({ ...o, [a.area]: 'none' }), {} as Perms);
}

export function emptyRoleForm(): RoleForm {
  return { name: '', description: '', permissions: { ...nonePerms(), dashboards: 'view' }, dashboards: null };
}

/** Formulario para editar un rol propio, o para copiar uno (plantilla u otro rol): sin id y "Copia de …". */
export function roleForm(role: any, copy: boolean, taken: string[] = []): RoleForm {
  const base = { ...nonePerms(), ...(role?.permissions || {}) };
  let name = role?.name || '';
  if (copy) {
    const lower = new Set(taken.map(t => t.toLowerCase()));
    name = 'Copia de ' + name;
    for (let i = 2; lower.has(name.toLowerCase()); i++) name = `Copia ${i} de ${role?.name || ''}`;
  }
  return {
    role_id: copy ? undefined : role?.role_id,
    name,
    description: role?.description || '',
    permissions: base,
    dashboards: Array.isArray(role?.dashboards) ? [...role.dashboards] : null,
  };
}

export function validateRole(f: RoleForm, taken: string[] = []): Record<string, string> {
  const e: Record<string, string> = {};
  const name = (f.name || '').trim();
  if (!name) e['name'] = 'Escribe el nombre';
  else if (name.length > 60) e['name'] = 'Máximo 60 caracteres';
  else if (taken.some(t => t.toLowerCase() === name.toLowerCase())) e['name'] = 'Ya existe un rol con ese nombre';
  if (Array.isArray(f.dashboards) && !f.dashboards.length && f.permissions.dashboards !== 'none') e['dashboards'] = 'Elige al menos un tablero o «Todos»';
  return e;
}

export function buildRolePayload(f: RoleForm) {
  return { name: f.name.trim(), description: (f.description || '').trim(), permissions: { ...f.permissions }, dashboards: f.dashboards };
}

/** ¿El editor puede dar ese nivel? (nadie da más de lo que tiene). */
export function canGrant(own: Partial<Perms>, area: PermArea, level: PermLevel): boolean {
  return ORDER.indexOf(level) <= ORDER.indexOf((own || {})[area] || 'none');
}

/** ¿Todo el rol cabe en los permisos del editor? */
export function withinOwn(perms: Partial<Perms>, own: Partial<Perms>): boolean {
  return AREA_LABELS.every(a => canGrant(own, a.area, (perms || {})[a.area] || 'none'));
}

/** Áreas con acceso, para el resumen de la tarjeta: "Tableros: Admin". */
export function summary(perms: Partial<Perms>): { label: string; level: PermLevel; text: string }[] {
  return AREA_LABELS
    .filter(a => (perms || {})[a.area] && perms[a.area] !== 'none')
    .map(a => ({ label: a.label, level: perms[a.area] as PermLevel, text: LEVEL_LABELS.find(l => l.level === perms[a.area])!.label }));
}

// ---------------------------------------------------------------- Permisos por usuario (2026-12-04)

/** Áreas agrupadas para el formulario del usuario. */
export const AREA_GROUPS: { label: string; areas: PermArea[] }[] = [
  { label: 'Tableros', areas: ['dashboards', 'control'] },
  { label: 'Equipos y datos', areas: ['devices', 'history', 'api', 'ai'] },
  { label: 'Planta', areas: ['events', 'maintenance', 'manufacturing'] },
  { label: 'Administración', areas: ['users'] },
];
export const areaInfo = (area: PermArea) => AREA_LABELS.find(a => a.area === area)!;

const TEMPLATE_COLORS: Record<string, string> = {
  master: '#c026d3', administrador: '#ef4444', admin_tableros: '#3b82f6', operador: '#8b5cf6',
  visualizador: '#64748b', andon: '#f59e0b', integrador: '#0ea5e9',
};
const LEGACY_COLORS: Record<string, string> = {
  SuperAdmin: '#dc2626', Admin: '#ef4444', Viewer: '#64748b', Andon: '#f59e0b', AccessManager: '#8b5cf6',
};
const PALETTE = ['#10b981', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16', '#a855f7', '#06b6d4'];

/** Color de un rol: fijo para plantillas, por id para los de la compañía. */
export function roleColor(role: any): string {
  if (!role) return '#64748b';
  if (role.key && TEMPLATE_COLORS[role.key]) return TEMPLATE_COLORS[role.key];
  return PALETTE[Math.abs(Number(role.role_id) || 0) % PALETTE.length];
}

/** Color del usuario: el de su rol nuevo o, si no tiene, el de su rol base. */
export function userColor(user: any, roles: any[]): string {
  const r = user?.role_id ? roles.find(x => x.role_id === Number(user.role_id)) : null;
  return r ? roleColor(r) : (LEGACY_COLORS[user?.role] || '#64748b');
}

/** Permisos del rol del usuario (sin sus ajustes). */
export function basePerms(roleId: any, legacyRole: string, roles: any[]): Perms {
  const r = roleId ? roles.find(x => x.role_id === Number(roleId)) : null;
  return { ...nonePerms(), ...(r ? r.permissions : legacyPermissions(legacyRole)) } as Perms;
}

/** Rol + ajustes del usuario. */
export function effectivePerms(base: Partial<Perms>, overrides: Partial<Perms> | null | undefined): Perms {
  return { ...nonePerms(), ...(base || {}), ...(overrides || {}) } as Perms;
}

/** Fija un nivel: si queda igual al del rol se quita el ajuste. Devuelve los ajustes (null = ninguno). */
export function setOverride(base: Partial<Perms>, overrides: Partial<Perms> | null | undefined, area: PermArea, level: PermLevel): Partial<Perms> | null {
  const next: Partial<Perms> = { ...(overrides || {}) };
  if (((base || {})[area] || 'none') === level) delete next[area]; else next[area] = level;
  return Object.keys(next).length ? next : null;
}

/** Quita ajustes que ya coinciden con el rol (p. ej. al cambiar de rol). */
export function cleanOverrides(base: Partial<Perms>, overrides: Partial<Perms> | null | undefined): Partial<Perms> | null {
  let out: Partial<Perms> | null = null;
  for (const a of AREA_LABELS) {
    const v = (overrides || {})[a.area];
    if (v) out = setOverride(base, out, a.area, v);
  }
  return out;
}
