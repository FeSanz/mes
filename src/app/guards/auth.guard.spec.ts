import { TestBed } from '@angular/core/testing';
import { NavController } from '@ionic/angular';

import { AuthGuard } from './auth.guard';

// El andamiaje que dejo `ng generate` esperaba un guard funcional (`authGuard`)
// y este es de clase (`AuthGuard`), asi que la suite entera no compilaba.
describe('AuthGuard', () => {
  let guard: AuthGuard;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuthGuard,
        { provide: NavController, useValue: { navigateRoot: () => {} } },
      ],
    });
    guard = TestBed.inject(AuthGuard);
  });

  it('should be created', () => {
    expect(guard).toBeTruthy();
  });
});
