import { PermissionsService } from './permissions.service';

describe('PermissionsService (matriz de permisos)', () => {
  const make = (user: any) => { localStorage.setItem('userData', JSON.stringify(user)); return new PermissionsService(); };
  afterEach(() => localStorage.removeItem('userData'));

  it('sin Permissions usa el rol viejo', () => {
    expect(make({ Role: 'Admin' }).can('users', 'admin')).toBeTrue();
    const v = make({ Role: 'Viewer' });
    expect(v.can('dashboards')).toBeTrue();
    expect(v.can('dashboards', 'edit')).toBeFalse();
    expect(v.can('devices')).toBeFalse();
    const a = make({ Role: 'Andon' });
    expect(a.can('events', 'edit')).toBeTrue();
    expect(a.can('devices', 'edit')).toBeTrue();
    expect(a.can('dashboards')).toBeFalse();
    expect(a.homePath()).toBe('/alerts');
    expect(v.can('history')).toBeFalse();
  });

  it('borrar tablero: SuperAdmin sin rol nuevo; con rol nuevo, Tableros en Administrar', () => {
    expect(make({ Role: 'Admin' }).canDeleteDashboard()).toBeFalse();
    expect(make({ Role: 'SuperAdmin' }).canDeleteDashboard()).toBeTrue();
    expect(make({ Role: 'Viewer', RoleId: 2, Permissions: { dashboards: 'admin' } }).canDeleteDashboard()).toBeTrue();
    expect(make({ Role: 'SuperAdmin', RoleId: 4, Permissions: { dashboards: 'view' } }).canDeleteDashboard()).toBeFalse();
  });

  it('con Permissions del backend manda la matriz', () => {
    const p = make({ Role: 'Viewer', Permissions: { dashboards: 'admin', control: 'edit' } });
    expect(p.can('dashboards', 'admin')).toBeTrue();
    expect(p.can('control', 'edit')).toBeTrue();
    expect(p.can('users')).toBeFalse();
  });

  it('alcance de tableros', () => {
    expect(make({ Role: 'Admin' }).canSeeDashboard(7)).toBeTrue();
    const p = make({ Role: 'Viewer', Dashboards: [3, 5] });
    expect(p.canSeeDashboard('5')).toBeTrue();
    expect(p.canSeeDashboard(7)).toBeFalse();
  });

  it('canDo: con rol nuevo manda la matriz; sin él, la regla de antes', () => {
    const legacy = make({ Role: 'Admin' });
    expect(legacy.canDo('devices', 'admin', legacy.isSuperAdmin())).toBeFalse();
    const migrated = make({ Role: 'Admin', RoleId: 1, Permissions: { devices: 'admin' } });
    expect(migrated.canDo('devices', 'admin', migrated.isSuperAdmin())).toBeTrue();
    expect(make({ Role: 'Andon' }).can('history', 'admin')).toBeTrue();
  });
});
