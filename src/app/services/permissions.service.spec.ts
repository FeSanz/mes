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
    expect(make({ Role: 'Andon' }).can('events', 'edit')).toBeTrue();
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
});
