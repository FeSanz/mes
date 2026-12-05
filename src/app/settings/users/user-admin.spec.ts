import { assignableRoles, buildUserPayload, emptyUserForm, filterUsers, formFromUser, initials, roleOf, toggleId, validateUser } from './user-admin';

describe('user-admin', () => {
  it('iniciales y roles', () => {
    expect(initials('ana maría lópez')).toBe('AM');
    expect(initials('  ')).toBe('?');
    expect(roleOf('Admin').label).toBe('Administrador');
    expect(roleOf('X').label).toBe('X');
    expect(assignableRoles(false).some(r => r.value === 'SuperAdmin')).toBeFalse();
    expect(assignableRoles(true).some(r => r.value === 'SuperAdmin')).toBeTrue();
  });

  it('validación: la contraseña puede ir vacía (nuevo = invitación; editar = se conserva)', () => {
    const f = { ...emptyUserForm(2), name: 'Ana', email: 'ana@x.com' };
    expect(validateUser(f, true)['password']).toBeUndefined();
    expect(validateUser({ ...f, newPassword: '12' }, true)['password']).toBeDefined();
    expect(Object.keys(validateUser({ ...f, newPassword: '1234' }, true)).length).toBe(0);
    expect(Object.keys(validateUser(f, false)).length).toBe(0);
    expect(validateUser({ ...f, email: 'ana' }, false)['email']).toBeDefined();
    expect(validateUser({ ...f, orgIds: [] }, false)['orgs']).toBeDefined();
  });

  it('al editar sin contraseña se manda vacía (el servidor conserva la actual)', () => {
    const f = formFromUser({ user_id: 3, name: ' Ana ', email: 'a@x.com', role: 'Admin', password: 'MTIzNA==', enabled_flag: 'Y',
      organizations: [{ org_id: '2' }, { org_id: 5 }] });
    expect(f.orgIds).toEqual([2, 5]);
    const p = buildUserPayload(f);
    expect(p.password).toBe('');
    expect(p.name).toBe('Ana');
    expect(p.organizations).toEqual([{ org_id: 2 }, { org_id: 5 }]);
    expect(buildUserPayload({ ...f, newPassword: 'abcd' }).password).toBe(btoa('abcd'));
  });

  it('filtros y selección', () => {
    const users = [
      { name: 'Ana', email: 'ana@x.com', role: 'Admin', enabled_flag: 'Y' },
      { name: 'Luis', email: 'luis@x.com', role: 'Viewer', enabled_flag: 'N' },
    ];
    expect(filterUsers(users, { text: 'luis', role: '', status: '' }).length).toBe(1);
    expect(filterUsers(users, { text: '', role: 'Admin', status: '' }).length).toBe(1);
    expect(filterUsers(users, { text: '', role: '', status: 'N' })[0].name).toBe('Luis');
    expect(toggleId([1, 2], 3, true)).toEqual([1, 2, 3]);
    expect(toggleId([1, 2], 1, false)).toEqual([2]);
  });
});
