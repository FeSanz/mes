import { TestBed } from '@angular/core/testing';
import { NavController } from '@ionic/angular';

import { AuthGuard } from './auth.guard';

// El andamiaje que dejo `ng generate` esperaba un guard funcional (`authGuard`)
// y este es de clase (`AuthGuard`), asi que la suite entera no compilaba.
describe('AuthGuard', () => {
  let guard: AuthGuard;
  let navegaciones: string[];
  const isLoggedOriginal = localStorage.getItem('isLogged');

  beforeEach(() => {
    navegaciones = [];
    TestBed.configureTestingModule({
      providers: [
        AuthGuard,
        { provide: NavController, useValue: { navigateRoot: (ruta: string) => { navegaciones.push(ruta); } } },
      ],
    });
    guard = TestBed.inject(AuthGuard);
  });

  afterEach(() => {
    // La bandera es estado global compartido con la app: se deja como estaba.
    if (isLoggedOriginal === null) localStorage.removeItem('isLogged');
    else localStorage.setItem('isLogged', isLoggedOriginal);
  });

  it('con sesion deja pasar y no navega', () => {
    localStorage.setItem('isLogged', 'true');
    expect(guard.canActivate(null as any, null as any)).toBeTrue();
    expect(navegaciones).toEqual([]);
  });

  it('sin sesion niega el paso y manda a /login', () => {
    localStorage.removeItem('isLogged');
    expect(guard.canActivate(null as any, null as any)).toBeFalse();
    expect(navegaciones).toEqual(['/login']);
  });

  it('cualquier valor que no sea "true" es no tener sesion', () => {
    localStorage.setItem('isLogged', 'false');
    expect(guard.canActivate(null as any, null as any)).toBeFalse();
  });
});
