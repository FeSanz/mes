import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, sparklesOutline, statsChartOutline, pieChartOutline, menuOutline, gridOutline, layersOutline } from 'ionicons/icons';
import { Subscription } from 'rxjs';
import { DashboardListService } from 'src/app/services/dashboard-list.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { AiService } from 'src/app/services/ai.service';
import { dashPath } from 'src/app/models/dashboard-ids';
import { ToggleMenu } from 'src/app/models/design';
import { ApiService } from 'src/app/services/api.service';
import { DashPreview, DashThumbComponent } from './dash-thumb.component';

/** Vistas previas ya pedidas (se muestran al volver y se refrescan en segundo plano). */
const PREVIEWS = new Map<number, DashPreview>();

/**
 * Vista general de tableros (2026-12-07): todos en tarjetas. Sin tableros, ofrece crear uno.
 * Aquí se llega al eliminar el último tablero o cuando la dirección de uno ya no existe.
 */
@Component({
  selector: 'app-dashboards',
  standalone: true,
  imports: [CommonModule, DashThumbComponent, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonSpinner, IonTitle, IonToolbar],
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
        <button type="button" class="dl-card" *ngFor="let d of items; trackBy: trackById" (click)="open(d)" [attr.aria-label]="'Abrir ' + d.group_name">
          <span class="dl-info">
            <span class="dl-icon"><ion-icon [name]="d.icon || 'stats-chart-outline'" aria-hidden="true"></ion-icon></span>
            <span class="dl-text">
              <b>{{ d.group_name }}</b>
              <small>{{ d.organization_name }}</small>
              <em *ngIf="d.description">{{ d.description }}</em>
            </span>
            <span class="dl-meta" *ngIf="previews.get(d.dashboard_group_id) as p">
              <span><ion-icon name="grid-outline" aria-hidden="true"></ion-icon>{{ p.total }} {{ p.total === 1 ? 'widget' : 'widgets' }}</span>
              <span *ngIf="p.sections"><ion-icon name="layers-outline" aria-hidden="true"></ion-icon>{{ p.sections }} {{ p.sections === 1 ? 'sección' : 'secciones' }}</span>
            </span>
          </span>
          <span class="dl-thumb" [class.dl-loading]="!previews.has(d.dashboard_group_id)">
            <app-dash-thumb *ngIf="previews.get(d.dashboard_group_id) as p" [preview]="p"></app-dash-thumb>
          </span>
        </button>
        <button type="button" class="dl-card dl-new" *ngIf="canEdit" (click)="create()">
          <span class="dl-info">
            <span class="dl-icon"><ion-icon name="add-outline" aria-hidden="true"></ion-icon></span>
            <span class="dl-text"><b>Nuevo tablero</b><small>En blanco, con plantilla o con IA</small></span>
          </span>
        </button>
      </div>
    </ion-content>
  `,
  styles: [`
    .dl-wait { display: flex; justify-content: center; padding: 48px 0; }
    :host { --dl-page: rgba(var(--ion-text-color-rgb, 0, 0, 0), .05); --dl-card: var(--ion-card-background, var(--ion-item-background, #fff)); }
    /* Ocupa todo el ancho (2K/4K incluidos): las columnas crecen en número, no en margen */
    .dl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 520px), 1fr)); gap: 16px; }
    .dl-card { display: grid; grid-template-columns: minmax(170px, 0.8fr) 1.2fr; align-items: stretch; gap: 14px; text-align: left; padding: 14px;
      border-radius: 16px; cursor: pointer; font: inherit; color: inherit; min-height: 190px;
      background: var(--ion-card-background, var(--ion-item-background, #fff)); border: 1px solid rgba(128, 128, 128, .22);
      box-shadow: 0 1px 3px rgba(15, 23, 42, .06); transition: transform .12s, box-shadow .12s, border-color .12s; }
    .dl-card:hover, .dl-card:focus-visible { transform: translateY(-2px); box-shadow: 0 6px 18px rgba(15, 23, 42, .12); border-color: rgba(var(--ion-color-primary-rgb), .55); outline: none; }
    .dl-info { display: flex; flex-direction: column; gap: 10px; min-width: 0; padding: 2px 0; }
    .dl-icon { flex: none; width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; font-size: 22px;
      background: rgba(var(--ion-color-primary-rgb), .12); color: var(--ion-color-primary); }
    .dl-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .dl-text b { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
    .dl-text small { font-size: 12px; color: var(--ion-color-medium); }
    .dl-text em { font-style: normal; font-size: 12.5px; opacity: .8; margin-top: 4px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .dl-meta { margin-top: auto; display: flex; flex-wrap: wrap; gap: 6px; font-size: 12px; color: var(--ion-color-medium); }
    .dl-meta span { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: rgba(var(--ion-text-color-rgb, 0, 0, 0), .05); }
    .dl-thumb { display: block; min-width: 0; aspect-ratio: 16 / 10; align-self: center; width: 100%; border-radius: 10px; overflow: hidden;
      border: 1px solid rgba(128, 128, 128, .18); background: var(--dl-page); }
    .dl-loading { background: linear-gradient(90deg, var(--dl-page) 25%, rgba(128, 128, 128, .14) 50%, var(--dl-page) 75%); background-size: 200% 100%; animation: dl-shine 1.2s linear infinite; }
    @keyframes dl-shine { to { background-position: -200% 0; } }
    @media (max-width: 560px) { .dl-card { grid-template-columns: 1fr; } }
    .dl-new { display: flex; align-items: center; border-style: dashed; background: transparent; box-shadow: none; min-height: 120px; }
    .dl-new .dl-info { flex-direction: row; align-items: center; }
    .dl-empty { max-width: 420px; margin: 12vh auto 0; text-align: center; }
    .dl-empty > ion-icon { font-size: 56px; color: var(--ion-color-medium); opacity: .6; }
    .dl-empty h2 { margin: 12px 0 4px; font-size: 20px; }
    .dl-empty p { margin: 0 0 18px; color: var(--ion-color-medium); }
    .dl-empty-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
  `],
})
export class DashboardsPage implements OnInit, OnDestroy {
  items: any[] | null = null;
  previews = PREVIEWS;
  private loadedFor = '';
  private sub?: Subscription;

  constructor(private list: DashboardListService, private permissions: PermissionsService, private ai: AiService,
    private router: Router, private cdr: ChangeDetectorRef, private api: ApiService) {
    addIcons({ addOutline, sparklesOutline, statsChartOutline, pieChartOutline, menuOutline, gridOutline, layersOutline });
  }

  get canEdit(): boolean { return this.permissions.can('dashboards', 'edit'); }
  get aiOn(): boolean { return this.ai.habilitado(); }

  ngOnInit() {
    this.sub = this.list.items$.subscribe(items => { this.items = items; this.cdr.markForCheck(); this.loadPreviews(); });
    if (this.list.items$.value === null) window.dispatchEvent(new CustomEvent('dashboards:changed')); // el menú los carga
  }
  ngOnDestroy() { this.sub?.unsubscribe(); }

  /** Una sola petición con todos los tableros: solo acomodo y colores, sin datos de sensores. */
  private async loadPreviews() {
    const ids = (this.items || []).map(d => Number(d.dashboard_group_id)).filter(Boolean);
    const key = ids.join(',');
    if (!key || key === this.loadedFor) return;
    this.loadedFor = key;
    try {
      const r: any = await this.api.GetRequestRender('dashboardsGroup/previews?ids=' + key, false);
      for (const p of (r?.items || []) as DashPreview[]) PREVIEWS.set(Number(p.id), p);
      for (const id of ids) if (!PREVIEWS.has(id)) PREVIEWS.set(id, { id, sections: 0, total: 0, widgets: [] });
    } catch { this.loadedFor = ''; }
    this.cdr.markForCheck();
  }

  ToggleMenu = ToggleMenu;
  trackById = (_: number, d: any) => d.dashboard_group_id;
  open(d: any) { this.router.navigateByUrl(dashPath(d.dashboard_group_id)); }
  /** El modal de tablero nuevo vive en el menú (AppComponent). */
  create(ai = false) { window.dispatchEvent(new CustomEvent('dashboards:new', { detail: { ai } })); }
}
