import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { NavController } from '@ionic/angular';
import { PermArea, PermLevel, PermissionsService } from '../services/permissions.service';

/**
 * Sesión + permiso de la ruta (roles fase 2, 2026-12-04).
 * `data: { perm: ['devices', 'view'] }` pide ese nivel; `data: { dashboardParam: 'groupId' }` revisa el alcance de tableros.
 * Sin permiso → primera pantalla permitida.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthGuard implements CanActivate {
  constructor(
    private navCtrl: NavController,
    private router: Router,
    private permissions: PermissionsService,
  ) { }

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): boolean | UrlTree {
    if (!this.checkAuth()) return false;
    this.permissions.reloadUserData();
    const perm = route.data?.['perm'] as [PermArea, PermLevel?] | undefined;
    if (perm && !this.permissions.can(perm[0], perm[1] || 'view')) return this.deny(state.url);
    const param = route.data?.['dashboardParam'] as string | undefined;
    if (param && !this.permissions.canSeeDashboard(route.paramMap.get(param))) return this.deny(state.url);
    return true;
  }

  checkAuth(): boolean {
    const authed = this.isAuthenticated();
    return authed || this.routeToLogin();
  }

  private deny(url: string): boolean | UrlTree {
    const home = this.permissions.homePath();
    return url.startsWith(home) ? false : this.router.parseUrl(home);
  }

  private routeToLogin(): boolean {
    this.navCtrl.navigateRoot('/login');
    return false; // <- cambia a false, porque no debe permitir el acceso
  }

  isAuthenticated(): boolean {
    return localStorage.getItem('isLogged') === 'true';
  }
}
