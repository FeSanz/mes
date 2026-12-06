/**
 * Lógica de la página de Usuarios y organizaciones (sin Angular, con pruebas en user-admin.spec.ts).
 */
import { filterByText } from 'src/app/models/list-pager';

export interface RoleOption { value: string; label: string; hint: string; color: string; }

export const ROLE_OPTIONS: RoleOption[] = [
  { value: 'SuperAdmin', label: 'Super Administrador', hint: 'Todo, incluso organizaciones', color: 'danger' },
  { value: 'Admin', label: 'Administrador', hint: 'Edita tableros y registros', color: 'primary' },
  { value: 'Viewer', label: 'Visualizador', hint: 'Solo consulta', color: 'medium' },
  { value: 'Andon', label: 'Andon', hint: 'Pantallas de piso', color: 'warning' },
  { value: 'AccessManager', label: 'Gestor de accesos', hint: 'Códigos de acceso', color: 'tertiary' },
];

export const roleOf = (role: string): RoleOption =>
  ROLE_OPTIONS.find(r => r.value === role) || { value: role, label: role || 'Sin rol', hint: '', color: 'medium' };

/** Roles que puede asignar quien edita: solo un SuperAdmin asigna SuperAdmin. */
export function assignableRoles(isSuperAdmin: boolean): RoleOption[] {
  return isSuperAdmin ? ROLE_OPTIONS : ROLE_OPTIONS.filter(r => r.value !== 'SuperAdmin');
}

export function initials(name: string): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map(p => p[0].toUpperCase()).join('') || '?';
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface UserForm {
  user_id?: number;
  name: string;
  email: string;
  role: string;
  type: string;
  enabled_flag: 'Y' | 'N';
  /** Contraseña escrita en el formulario (vacía al editar = se conserva). */
  newPassword: string;
  /** Pendiente de crear su contraseña por el enlace (solo lectura). */
  must_reset?: boolean;
  orgIds: number[];
  /** Rol nuevo (mes_roles); null = según el rol de arriba. */
  role_id?: number | null;
  /** Tableros del usuario; null = los del rol. */
  dashboards?: number[] | null;
  /** Ajustes del usuario sobre su rol ({ dashboards: 'edit' }); null = solo el rol. */
  permissions?: Record<string, string> | null;
}

/** Errores del formulario por campo (vacío = válido). */
export function validateUser(f: UserForm, isNew: boolean): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.name?.trim()) e['name'] = 'Escribe el nombre';
  if (!EMAIL.test(f.email?.trim() || '')) e['email'] = 'Correo no válido';
  // vacía: al crear se manda invitación por correo; al editar se conserva la actual
  if (f.newPassword && f.newPassword.length < 4) e['password'] = 'Mínimo 4 caracteres';
  if (!f.orgIds?.length) e['orgs'] = 'Elige al menos una organización';
  return e;
}

/**
 * Cuerpo para POST/PUT /users. La contraseña viaja en base64 (como en el login) y el servidor guarda su hash.
 * Al editar sin escribir contraseña se manda vacía: el servidor conserva la actual.
 */
export function buildUserPayload(f: UserForm) {
  const password = f.newPassword ? btoa(f.newPassword) : '';
  return {
    role: f.role,
    name: f.name.trim(),
    type: f.type || 'USER',
    email: f.email.trim(),
    enabled_flag: f.enabled_flag,
    password,
    organizations: f.orgIds.map(id => ({ org_id: id })),
  };
}

export function formFromUser(u: any): UserForm {
  return {
    user_id: u.user_id,
    name: u.name || '',
    email: u.email || '',
    role: u.role || 'Viewer',
    type: u.type || 'USER',
    enabled_flag: u.enabled_flag === 'N' ? 'N' : 'Y',
    newPassword: '',
    must_reset: !!u?.must_reset,
    orgIds: (u.organizations || []).map((o: any) => Number(o.org_id)).filter((n: number) => n > 0),
    role_id: u.role_id ?? null,
    dashboards: Array.isArray(u.dashboards) ? u.dashboards.map(Number) : null,
    permissions: u.custom_permissions && typeof u.custom_permissions === 'object' && Object.keys(u.custom_permissions).length ? { ...u.custom_permissions } : null,
  };
}

export function emptyUserForm(defaultOrg?: number): UserForm {
  return { name: '', email: '', role: 'Viewer', type: 'USER', enabled_flag: 'Y', newPassword: '', orgIds: defaultOrg ? [defaultOrg] : [] };
}

export interface UserFilter { text: string; role: string; status: '' | 'Y' | 'N'; }

export function filterUsers(users: any[], f: UserFilter): any[] {
  let list = filterByText<any>(users || [], f.text, ['name', 'email', 'role']);
  if (f.role) list = list.filter(u => u.role === f.role);
  if (f.status) list = list.filter(u => (u.enabled_flag === 'N' ? 'N' : 'Y') === f.status);
  return list;
}

/** Marca/desmarca un id en la lista (devuelve una lista nueva). */
export function toggleId(ids: number[], id: number, on: boolean): number[] {
  const set = new Set(ids || []);
  if (on) set.add(id); else set.delete(id);
  return Array.from(set);
}
