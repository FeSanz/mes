import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthGuard } from './auth.guard';
import { isShareToken } from '../models/share-link';
import { ApiService } from '../services/api.service';
import { dashKnown, dashNumericId, dashPublicId, isDashPublicId, learnDashIds } from '../models/dashboard-ids';

/**
 * /dashboard/:groupId — uuid = enlace compartido (sin sesión); t+9 = identificador público del tablero;
 * número = id de la BD (direcciones viejas): se cambia por el identificador público sin mostrarlo.
 */
@Injectable({ providedIn: 'root' })
export class DashboardGuard implements CanActivate {
  constructor(private auth: AuthGuard, private api: ApiService, private router: Router) { }
  async canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): Promise<boolean | UrlTree> {
    const key = String(route.paramMap.get('groupId') ?? '');
    if (isShareToken(key)) return true;
    if (!this.auth.checkAuth()) return false;
    // Lo que falte por conocer (este tablero y los del modo TV, ?ids=) se pide de una vez
    const ids = (route.queryParamMap.get('ids') || '').split(',').filter(Boolean);
    const unknown = [key, ...ids].filter(k => (/^\d+$/.test(k) || isDashPublicId(k)) && !dashKnown(k));
    if (unknown.length) {
      const r = await this.api.GetRequestRenderQuiet('dashboardsGroup/resolve?keys=' + encodeURIComponent(unknown.join(',')));
      if (r?.status === 200) learnDashIds(r.data?.items);
    }
    if (isDashPublicId(key) && !dashKnown(key)) return this.router.parseUrl(this.auth.checkAuth() ? '/dashboards' : '/login');   // no existe o no es suyo: a la vista general
    const pub = /^\d+$/.test(key) ? dashPublicId(key) : null;
    if (pub) {
      const tree = this.router.parseUrl(state.url);
      const seg = tree.root.children['primary']?.segments;
      if (seg?.[1]) { seg[1].path = pub; return tree; }
    }
    return this.auth.canActivate(route, state);
  }
}
