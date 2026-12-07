import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

/** Tableros que el usuario puede ver (los carga el menú; la vista general los lee de aquí). 2026-12-07 */
@Injectable({ providedIn: 'root' })
export class DashboardListService {
  /** null = todavía no se han cargado. */
  readonly items$ = new BehaviorSubject<any[] | null>(null);
  set(items: any[] | null | undefined) { this.items$.next(Array.isArray(items) ? items : []); }
}
