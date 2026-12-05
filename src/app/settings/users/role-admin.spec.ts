import {
  basePerms, buildRolePayload, canGrant, cleanOverrides, effectivePerms, emptyRoleForm, roleColor, roleForm, setOverride, summary,
  userColor, validateRole, withinOwn
} from './role-admin';

describe('role-admin (pestaña Roles)', () => {
  const tpl = { role_id: 3, name: 'Operador', description: 'Opera', permissions: { dashboards: 'view', control: 'edit' }, dashboards: null };

  it('copiar una plantilla quita el id y cambia el nombre', () => {
    const f = roleForm(tpl, true, ['Operador', 'Copia de Operador']);
    expect(f.role_id).toBeUndefined();
    expect(f.name).toBe('Copia 2 de Operador');
    expect(f.permissions.control).toBe('edit');
    expect(f.permissions.users).toBe('none');
  });

  it('editar conserva id y alcance', () => {
    const f = roleForm({ ...tpl, role_id: 9, dashboards: [4, 5] }, false);
    expect(f.role_id).toBe(9);
    expect(f.dashboards).toEqual([4, 5]);
  });

  it('valida nombre y tableros', () => {
    const f = emptyRoleForm();
    expect(validateRole(f)['name']).toBeTruthy();
    f.name = 'Supervisor';
    expect(validateRole(f, ['supervisor'])['name']).toBeTruthy();
    expect(Object.keys(validateRole(f))).toEqual([]);
    f.dashboards = [];
    expect(validateRole(f)['dashboards']).toBeTruthy();
    expect(buildRolePayload({ ...f, name: ' X ' }).name).toBe('X');
  });

  it('nadie da más de lo que tiene', () => {
    const own = { dashboards: 'edit', control: 'view' } as any;
    expect(canGrant(own, 'dashboards', 'edit')).toBeTrue();
    expect(canGrant(own, 'dashboards', 'admin')).toBeFalse();
    expect(canGrant(own, 'users', 'view')).toBeFalse();
    expect(canGrant(own, 'users', 'none')).toBeTrue();
    expect(withinOwn({ dashboards: 'view' } as any, own)).toBeTrue();
    expect(withinOwn({ control: 'edit' } as any, own)).toBeFalse();
  });

  it('resumen solo con áreas con acceso', () => {
    expect(summary(tpl.permissions as any).map(s => s.label + ':' + s.text)).toEqual(['Tableros:Ver', 'Control de equipos:Editar']);
  });

  it('ajustes por usuario: integrador que también edita tableros', () => {
    const roles = [{ role_id: 6, key: 'integrador', permissions: { devices: 'edit', api: 'admin', history: 'view', dashboards: 'view' } }];
    const base = basePerms(6, 'Viewer', roles);
    let o = setOverride(base, null, 'dashboards', 'edit');
    expect(o).toEqual({ dashboards: 'edit' } as any);
    expect(effectivePerms(base, o).dashboards).toBe('edit');
    expect(effectivePerms(base, o).api).toBe('admin');
    o = setOverride(base, o, 'dashboards', 'view');
    expect(o).toBeNull();
    expect(cleanOverrides(base, { api: 'admin', users: 'view' } as any)).toEqual({ users: 'view' } as any);
    expect(basePerms(null, 'Andon', roles).events).toBe('edit');
  });

  it('colores: plantillas fijas, propios por id, usuario sin rol nuevo por su rol base', () => {
    expect(roleColor({ key: 'andon' })).toBe('#f59e0b');
    expect(roleColor({ role_id: 9 })).toBe(roleColor({ role_id: 17 }));
    expect(userColor({ role: 'Viewer' }, [])).toBe('#64748b');
    expect(userColor({ role: 'Viewer', role_id: 5 }, [{ role_id: 5, key: 'andon' }])).toBe('#f59e0b');
  });
});
