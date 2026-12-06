import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthGuard } from './auth.guard';
import { isShareToken } from '../models/share-link';

/** /dashboard/:groupId — con un uuid es un enlace compartido (sin sesión); con un número, el tablero de siempre. */
@Injectable({ providedIn: 'root' })
export class DashboardGuard implements CanActivate {
  constructor(private auth: AuthGuard) { }
  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): Promise<boolean | UrlTree> | boolean {
    if (isShareToken(route.paramMap.get('groupId'))) return true;
    return this.auth.canActivate(route, state);
  }
}
