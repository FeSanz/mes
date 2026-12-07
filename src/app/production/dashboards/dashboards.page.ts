import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, sparklesOutline, statsChartOutline, pieChartOutline, menuOutline } from 'ionicons/icons';
import { Subscription } from 'rxjs';
import { DashboardListService } from 'src/app/services/dashboard-list.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { AiService } from 'src/app/services/ai.service';
import { dashPath } from 'src/app/models/dashboard-ids';
import { ToggleMenu } from 'src/app/models/design';

/**
 * Vista general de tableros (2026-12-07): todos en tarjetas. Sin tableros, ofrece crear uno.
 * Aquí se llega al eliminar el último tablero o cuando la dirección de uno ya no existe.
 */
@Component({
  selector: 'app-dashboards',
  standalone: true,
  imports: [CommonModule, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonSpinner, IonTitle, IonToolbar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header [translucent]="true" style="box-shadow: none !important;">
      <ion-toolbar>
        <ion-buttons slot="start"><ion-menu-button autoHide="false"><ion-button size="large" (click)="ToggleMenu()"><ion-icon name="menu-outline" slot="icon-only"></ion-icon></ion-button></ion-menu-button></ion-buttons>
        <ion-title>Tableros</ion-title>
        <ion-buttons slot="end" *ngIf="canEdit && items?.length">
          <ion-button fill="solid" color="primary" shape="round" (click)="create()"><ion-icon name="add-outline" slot="start"></ion-icon>Nuevo</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="dl-wait" *ngIf="items === null"><ion-spinner name="crescent"></ion-spinner></div>

      <div class="dl-empty" *ngIf="items && !items.length">
        <ion-icon name="pie-chart-outline" aria-hidden="true"></ion-icon>
        <h2>Aún no hay tableros</h2>
        <p *ngIf="canEdit">Crea el primero para ver tus equipos.</p>
        <p *ngIf="!canEdit">Pide a un administrador que te comparta uno.</p>
        <div class="dl-empty-actions" *ngIf="canEdit">
          <ion-button fill="solid" color="primary" shape="round" (click)="create()"><ion-icon name="add-outline" slot="start"></ion-icon>Nuevo tablero</ion-button>
          <ion-button *ngIf="aiOn" fill="outline" color="primary" shape="round" (click)="create(true)"><ion-icon name="sparkles-outline" slot="start"></ion-icon>Generar con IA</ion-button>
        </div>
      </div>

      <div class="dl-grid" *ngIf="items?.length">
        <button type="button" class="dl-card" *ngFor="let d of items; trackBy: trackById" (click)="open(d)">
          <span class="dl-icon"><ion-icon [name]="d.icon || 'stats-chart-outline'" aria-hidden="true"></ion-icon></span>
          <span class="dl-text">
            <b>{{ d.group_name }}</b>
            <small>{{ d.organization_name }}</small>
            <em *ngIf="d.description">{{ d.description }}</em>
          </span>
        </button>
        <button type="button" class="dl-card dl-new" *ngIf="canEdit" (click)="create()">
          <span class="dl-icon"><ion-icon name="add-outline" aria-hidden="true"></ion-icon></span>
          <span class="dl-text"><b>Nuevo tablero</b><small>En blanco, con plantilla o con IA</small></span>
        </button>
      </div>
    </ion-content>
  `,
  styles: [`
    .dl-wait { display: flex; justify-content: center; padding: 48px 0; }
    .dl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 14px; max-width: 1400px; margin: 0 auto; }
    .dl-card { display: flex; align-items: flex-start; gap: 12px; text-align: left; padding: 16px; border-radius: 16px; cursor: pointer; font: inherit; color: inherit;
      background: var(--ion-card-background, var(--ion-item-background, #fff)); border: 1px solid rgba(128, 128, 128, .22);
      box-shadow: 0 1px 3px rgba(15, 23, 42, .06); transition: transform .12s, box-shadow .12s, border-color .12s; }
    .dl-card:hover, .dl-card:focus-visible { transform: translateY(-2px); box-shadow: 0 6px 18px rgba(15, 23, 42, .12); border-color: rgba(var(--ion-color-primary-rgb), .55); outline: none; }
    .dl-icon { flex: none; width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; font-size: 22px;
      background: rgba(var(--ion-color-primary-rgb), .12); color: var(--ion-color-primary); }
    .dl-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .dl-text b { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .dl-text small { font-size: 12px; color: var(--ion-color-medium); }
    .dl-text em { font-style: normal; font-size: 12.5px; opacity: .8; margin-top: 4px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .dl-new { border-style: dashed; background: transparent; box-shadow: none; }
    .dl-empty { max-width: 420px; margin: 12vh auto 0; text-align: center; }
    .dl-empty > ion-icon { font-size: 56px; color: var(--ion-color-medium); opacity: .6; }
    .dl-empty h2 { margin: 12px 0 4px; font-size: 20px; }
    .dl-empty p { margin: 0 0 18px; color: var(--ion-color-medium); }
    .dl-empty-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
  `],
})
export class DashboardsPage implements OnInit, OnDestroy {
  items: any[] | null = null;
  private sub?: Subscription;

  constructor(private list: DashboardListService, private permissions: PermissionsService, private ai: AiService,
    private router: Router, private cdr: ChangeDetectorRef) {
    addIcons({ addOutline, sparklesOutline, statsChartOutline, pieChartOutline, menuOutline });
  }

  get canEdit(): boolean { return this.permissions.can('dashboards', 'edit'); }
  get aiOn(): boolean { return this.ai.habilitado(); }

  ngOnInit() {
    this.sub = this.list.items$.subscribe(items => { this.items = items; this.cdr.markForCheck(); });
    if (this.list.items$.value === null) window.dispatchEvent(new CustomEvent('dashboards:changed')); // el menú los carga
  }
  ngOnDestroy() { this.sub?.unsubscribe(); }

  ToggleMenu = ToggleMenu;
  trackById = (_: number, d: any) => d.dashboard_group_id;
  open(d: any) { this.router.navigateByUrl(dashPath(d.dashboard_group_id)); }
  /** El modal de tablero nuevo vive en el menú (AppComponent). */
  create(ai = false) { window.dispatchEvent(new CustomEvent('dashboards:new', { detail: { ai } })); }
}
