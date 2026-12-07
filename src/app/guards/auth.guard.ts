import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { NavController } from '@ionic/angular';
import { PermArea, PermLevel, PermissionsService } from '../services/permissions.service';
import { ApiService } from '../services/api.service';
import { dashNumericId } from '../models/dashboard-ids';

/** Cada cuánto se piden de nuevo los permisos al navegar (un cambio de rol se aplica sin volver a entrar). */
const REFRESH_MS = 60_000;
let lastRefresh = 0;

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
    private api: ApiService,
  ) { }

  async canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Promise<boolean | UrlTree> {
    if (!this.checkAuth()) return false;
    await this.refreshAccess();
    this.permissions.reloadUserData();
    const perm = route.data?.['perm'] as [PermArea, PermLevel?] | undefined;
    if (perm && !this.permissions.can(perm[0], perm[1] || 'view')) return this.deny(state.url);
    const param = route.data?.['dashboardParam'] as string | undefined;
    if (param && !this.permissions.canSeeDashboard(dashNumericId(route.paramMap.get(param)))) return this.deny(state.url);
    return true;
  }

  /** Pide los permisos vigentes (máx. 1 vez por minuto; si tarda o falla, sigue con los guardados). */
  private async refreshAccess() {
    if (Date.now() - lastRefresh < REFRESH_MS || !localStorage.getItem('tk')) return;
    lastRefresh = Date.now();
    const r: any = await Promise.race([
      this.api.GetRequestRenderQuiet('permissions/me'),
      new Promise(res => setTimeout(() => res(null), 2500)),
    ]);
    if (r?.status === 200 && !r.data?.errorsExistFlag) this.permissions.applyAccess(r.data?.items);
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
