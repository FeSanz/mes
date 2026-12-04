import { buildRolePayload, canGrant, emptyRoleForm, roleForm, summary, validateRole, withinOwn } from './role-admin';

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
});
