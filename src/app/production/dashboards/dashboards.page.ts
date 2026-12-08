import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonMenuButton, IonPopover, IonSpinner, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline, sparklesOutline, statsChartOutline, pieChartOutline, menuOutline, gridOutline, layersOutline, listOutline, appsOutline,
  ellipsisVerticalOutline, openOutline, pencilOutline, shareSocialOutline, trashOutline, searchOutline, closeOutline, enterOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';
import { DashboardListService } from 'src/app/services/dashboard-list.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { AiService } from 'src/app/services/ai.service';
import { dashPath } from 'src/app/models/dashboard-ids';
import { ToggleMenu } from 'src/app/models/design';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { getWidgetDefinition } from 'src/app/widgets/widget-registry';
import { CATEGORY_LABELS, WidgetCategory } from 'src/app/widgets/widget-types';
import { DashPreview, DashThumbComponent } from './dash-thumb.component';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

/** Vistas previas ya pedidas (se muestran al volver y se refrescan en segundo plano). */
const PREVIEWS = new Map<number, DashPreview>();
const PREFS_KEY = 'dashListPrefs';

type SortKey = 'menu' | 'name' | 'org' | 'recent' | 'widgets';
const SORTS: { id: SortKey; label: string }[] = [
  { id: 'menu', label: 'Orden del menú' },
  { id: 'name', label: 'Nombre' },
  { id: 'org', label: 'Organización' },
  { id: 'recent', label: 'Más recientes' },
  { id: 'widgets', label: 'Más widgets' },
];

/**
 * Vista general de tableros (2026-12-07): tarjetas o lista, con vista previa, búsqueda, filtros,
 * orden y las mismas opciones que el menú (editar, compartir, eliminar). Sin tableros, ofrece crear uno.
 */
@Component({
  selector: 'app-dashboards',
  standalone: true,
  imports: [CommonModule, FormsModule, CdkDropList, CdkDrag, CdkDragHandle, DashThumbComponent, ThemeToggleComponent, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList,
    IonMenuButton, IonPopover, IonSpinner, IonTitle, IonToolbar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header [translucent]="true" style="box-shadow: none !important;">
      <ion-toolbar>
        <ion-buttons slot="start"><ion-menu-button autoHide="false"><ion-button size="large" (click)="ToggleMenu()"><ion-icon name="menu-outline" slot="icon-only"></ion-icon></ion-button></ion-menu-button></ion-buttons>
        <ion-title>Tableros</ion-title>
        <ion-buttons slot="end">
          <ion-button *ngIf="canEdit && items?.length" fill="solid" color="primary" shape="round" (click)="create()"><ion-icon name="add-outline" slot="start"></ion-icon>Nuevo</ion-button>
          <app-theme-toggle></app-theme-toggle>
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

      <ng-container *ngIf="items?.length">
        <!-- Barra: búsqueda, filtros, orden y vista -->
        <div class="dl-bar">
          <label class="dl-search">
            <ion-icon name="search-outline" aria-hidden="true"></ion-icon>
            <input type="search" placeholder="Buscar tableros" title="Nombre, descripción, organización o tipo de widget" aria-label="Buscar tableros"
              [(ngModel)]="q" (ngModelChange)="apply()" />
            <button type="button" *ngIf="q" (click)="q = ''; apply()" aria-label="Limpiar búsqueda"><ion-icon name="close-outline"></ion-icon></button>
          </label>
          <select *ngIf="orgs.length > 1" [(ngModel)]="org" (ngModelChange)="apply()" aria-label="Organización">
            <option [ngValue]="''">Todas las organizaciones</option>
            <option *ngFor="let o of orgs" [ngValue]="o.id">{{ o.name }}</option>
          </select>
          <select *ngIf="cats.length" [(ngModel)]="cat" (ngModelChange)="apply()" aria-label="Contenido">
            <option [ngValue]="''">Cualquier contenido</option>
            <option *ngFor="let c of cats" [ngValue]="c.id">Con {{ c.label | lowercase }}</option>
          </select>
          <select [(ngModel)]="sort" (ngModelChange)="apply(true)" aria-label="Ordenar">
            <option *ngFor="let s of sorts" [ngValue]="s.id">{{ s.label }}</option>
          </select>
          <div class="dl-views" role="group" aria-label="Vista">
            <button type="button" [class.on]="view === 'grid'" (click)="setView('grid')" title="Cuadrícula" aria-label="Cuadrícula"><ion-icon name="apps-outline"></ion-icon></button>
            <button type="button" [class.on]="view === 'list'" (click)="setView('list')" title="Lista" aria-label="Lista"><ion-icon name="list-outline"></ion-icon></button>
          </div>
        </div>
        <p class="dl-count" *ngIf="filtered">{{ shown.length }} de {{ items!.length }}
          <button type="button" (click)="clear()">Quitar filtros</button></p>

        <div [class.dl-grid]="view === 'grid'" [class.dl-list]="view === 'list'"
          cdkDropList [cdkDropListOrientation]="view === 'grid' ? 'mixed' : 'vertical'" [cdkDropListDisabled]="!canReorder" (cdkDropListDropped)="dropped($event)">
          <div class="dl-card" role="button" tabindex="0" *ngFor="let d of shown; trackBy: trackById" (click)="open(d)" (keydown.enter)="open(d)"
            [attr.aria-label]="'Abrir ' + d.group_name" cdkDrag [cdkDragData]="d" cdkDragPreviewContainer="parent">
            <!-- Asa 3×2 (2026-12-07): aparece al pasar el mouse; arrastra para cambiar el orden -->
            <span class="dl-grip" *ngIf="canReorder" cdkDragHandle title="Arrastra para reordenar" aria-label="Reordenar"
              (click)="$event.stopPropagation()"><i></i><i></i><i></i><i></i><i></i><i></i></span>            <span class="dl-info">
              <span class="dl-head">
                <span class="dl-icon"><ion-icon [name]="d.icon || 'stats-chart-outline'" aria-hidden="true"></ion-icon></span>
                <span class="dl-text">
                  <b>{{ d.group_name }}</b>
                  <small>{{ d.organization_name }}</small>
                </span>
              </span>
              <em *ngIf="d.description">{{ d.description }}</em>
              <span class="dl-meta" *ngIf="previews.get(d.dashboard_group_id) as p">
                <span><ion-icon name="grid-outline" aria-hidden="true"></ion-icon>{{ p.total }} {{ p.total === 1 ? 'widget' : 'widgets' }}</span>
                <span *ngIf="p.sections"><ion-icon name="layers-outline" aria-hidden="true"></ion-icon>{{ p.sections }} {{ p.sections === 1 ? 'sección' : 'secciones' }}</span>
              </span>
            </span>
            <span class="dl-thumb" [class.dl-loading]="!previews.has(d.dashboard_group_id)">
              <app-dash-thumb *ngIf="previews.get(d.dashboard_group_id) as p" [preview]="p"></app-dash-thumb>
            </span>
            <button type="button" class="dl-more" title="Opciones" aria-label="Opciones" (click)="openOptions($event, d)" (keydown.enter)="$event.stopPropagation()">
              <ion-icon name="ellipsis-vertical-outline"></ion-icon>
            </button>
          </div>
          <div class="dl-card dl-new" role="button" tabindex="0" *ngIf="canEdit && !filtered" (click)="create()" (keydown.enter)="create()">
            <span class="dl-info">
              <span class="dl-head">
                <span class="dl-icon"><ion-icon name="add-outline" aria-hidden="true"></ion-icon></span>
                <span class="dl-text"><b>Nuevo tablero</b><small>En blanco, con plantilla o con IA</small></span>
              </span>
            </span>
          </div>
        </div>
        <div class="dl-none" *ngIf="!shown.length">Sin resultados</div>
      </ng-container>

      <ion-popover [isOpen]="!!menuFor" [event]="menuEvent" (didDismiss)="menuFor = null" [dismissOnSelect]="true">
        <ng-template>
          <ion-list lines="none">
            <ion-item button [detail]="false" (click)="open(menuFor)"><ion-icon slot="start" name="enter-outline" color="primary"></ion-icon><ion-label>Abrir</ion-label></ion-item>
            <ion-item button [detail]="false" (click)="openTab(menuFor)"><ion-icon slot="start" name="open-outline" color="primary"></ion-icon><ion-label>Abrir en otra pestaña</ion-label></ion-item>
            <ng-container *ngIf="canEdit">
              <ion-item button [detail]="false" (click)="act('edit', menuFor)"><ion-icon slot="start" name="pencil-outline" color="primary"></ion-icon><ion-label>Editar</ion-label></ion-item>
              <ion-item button [detail]="false" (click)="act('share', menuFor)"><ion-icon slot="start" name="share-social-outline" color="primary"></ion-icon><ion-label>Compartir</ion-label></ion-item>
            </ng-container>
            <ion-item button [detail]="false" *ngIf="canDelete" (click)="act('delete', menuFor)"><ion-icon slot="start" name="trash-outline" color="danger"></ion-icon><ion-label>Eliminar</ion-label></ion-item>
          </ion-list>
        </ng-template>
      </ion-popover>
    </ion-content>
  `,
  styles: [`
    :host { --dl-page: rgba(var(--ion-text-color-rgb, 0, 0, 0), .05); --dl-card: var(--ion-card-background, var(--ion-item-background, #fff)); }
    .dl-wait { display: flex; justify-content: center; padding: 48px 0; }

    .dl-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 14px; }
    .dl-bar select, .dl-search { height: 38px; border-radius: 10px; border: 1px solid rgba(128, 128, 128, .28); font: inherit; font-size: 13.5px;
      color: inherit; background: var(--ion-card-background, var(--ion-item-background, #fff)); }
    .dl-bar select { padding: 0 10px; cursor: pointer; max-width: 230px; }
    .dl-search { flex: 1 1 280px; display: flex; align-items: center; gap: 8px; padding: 0 10px; min-width: 0; }
    .dl-search ion-icon { color: var(--ion-color-medium); flex: none; }
    .dl-search input { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; font: inherit; color: inherit; }
    .dl-search button { border: 0; background: transparent; color: var(--ion-color-medium); display: grid; place-items: center; cursor: pointer; padding: 2px; }
    .dl-views { display: inline-flex; border: 1px solid rgba(128, 128, 128, .28); border-radius: 10px; overflow: hidden; height: 38px; }
    .dl-views button { width: 40px; border: 0; background: transparent; color: var(--ion-color-medium); font-size: 18px; display: grid; place-items: center; cursor: pointer; }
    .dl-views button.on { background: rgba(var(--ion-color-primary-rgb), .14); color: var(--ion-color-primary); }
    .dl-count { margin: -4px 0 12px; font-size: 12.5px; color: var(--ion-color-medium); }
    .dl-count button { border: 0; background: none; color: var(--ion-color-primary); font: inherit; cursor: pointer; margin-left: 6px; }
    .dl-none { text-align: center; padding: 40px 0; color: var(--ion-color-medium); }

    /* Tarjeta: común a cuadrícula y lista */
    .dl-card { position: relative; display: grid; align-items: stretch; gap: 14px; text-align: left; padding: 14px; border-radius: 16px; cursor: pointer;
      background: var(--ion-card-background, var(--ion-item-background, #fff)); border: 1px solid rgba(128, 128, 128, .22);
      box-shadow: 0 1px 3px rgba(15, 23, 42, .06); transition: transform .12s, box-shadow .12s, border-color .12s; }
    .dl-card:hover, .dl-card:focus-visible { box-shadow: 0 6px 18px rgba(15, 23, 42, .12); border-color: rgba(var(--ion-color-primary-rgb), .55); outline: none; }
    .dl-info { display: flex; flex-direction: column; gap: 8px; min-width: 0; padding: 2px 0; }
    .dl-head { display: flex; gap: 10px; align-items: flex-start; min-width: 0; padding-right: 26px; }
    .dl-icon { flex: none; width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; font-size: 22px;
      background: rgba(var(--ion-color-primary-rgb), .12); color: var(--ion-color-primary); }
    .dl-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding-top: 2px; }
    .dl-text b { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
    .dl-text small { font-size: 12px; color: var(--ion-color-medium); }
    .dl-info em { font-style: normal; font-size: 12.5px; opacity: .8; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .dl-meta { margin-top: auto; display: flex; flex-wrap: wrap; gap: 6px; font-size: 12px; color: var(--ion-color-medium); }
    .dl-meta span { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: rgba(var(--ion-text-color-rgb, 0, 0, 0), .05); }
    .dl-thumb { display: block; min-width: 0; aspect-ratio: 16 / 10; align-self: center; width: 100%; border-radius: 10px; overflow: hidden;
      border: 1px solid rgba(128, 128, 128, .18); background: var(--dl-page); }
    .dl-loading { background: linear-gradient(90deg, var(--dl-page) 25%, rgba(128, 128, 128, .14) 50%, var(--dl-page) 75%); background-size: 200% 100%; animation: dl-shine 1.2s linear infinite; }
    @keyframes dl-shine { to { background-position: -200% 0; } }
    .dl-more { position: absolute; top: 8px; right: 8px; width: 32px; height: 32px; border-radius: 50%; border: 0; background: transparent; cursor: pointer;
      color: var(--ion-color-medium); font-size: 18px; display: grid; place-items: center; }
    /* Asa de reordenar: matriz de 3×2 puntos centrada arriba, visible al pasar el mouse */
    .dl-grip { position: absolute; top: 4px; left: 50%; transform: translateX(-50%); z-index: 2; display: grid; grid-template-columns: repeat(3, 4px);
      gap: 3px; padding: 5px 9px; border-radius: 8px; cursor: grab; opacity: 0; transition: opacity .15s, background .15s; touch-action: none; }
    .dl-grip i { width: 4px; height: 4px; border-radius: 50%; background: var(--ion-color-medium); }
    .dl-card:hover .dl-grip, .dl-grip:focus-visible { opacity: 1; }
    .dl-grip:hover { background: rgba(var(--ion-text-color-rgb, 0, 0, 0), .07); }
    .dl-grip:hover i { background: var(--ion-color-primary); }
    .dl-grip:active { cursor: grabbing; }
    @media (hover: none) { .dl-grip { opacity: .55; } }
    /* Arrastre (2026-12-07): la tarjeta completa sigue al cursor sin retraso (sin transición en la copia que se mueve);
       en su lugar queda la misma tarjeta tenue y punteada. La copia vive dentro de la cuadrícula para conservar su diseño. */
    .dl-card.cdk-drag-preview { transition: none !important; cursor: grabbing; box-shadow: 0 16px 38px rgba(15, 23, 42, .28);
      border-color: rgba(var(--ion-color-primary-rgb), .7); z-index: 1000; }
    .cdk-drag-preview .dl-grip { opacity: 1; cursor: grabbing; }
    .dl-card.cdk-drag-placeholder { opacity: .35; border-style: dashed; border-color: rgba(var(--ion-color-primary-rgb), .7); box-shadow: none; transition: none; }
    .cdk-drop-list-dragging .dl-card:not(.cdk-drag-placeholder):not(.cdk-drag-preview) { transition: transform .18s cubic-bezier(0, 0, .2, 1); }
    .cdk-drop-list-dragging .dl-card:hover { box-shadow: 0 1px 3px rgba(15, 23, 42, .06); }
    .dl-card.cdk-drag-animating { transition: transform .2s cubic-bezier(0, 0, .2, 1) !important; }
    .dl-more:hover, .dl-more:focus-visible { background: rgba(var(--ion-text-color-rgb, 0, 0, 0), .08); color: var(--ion-text-color); outline: none; }

    /* Cuadrícula: ocupa todo el ancho (2K/4K incluidos); crecen las columnas, no el margen */
    .dl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 520px), 1fr)); gap: 16px; }
    .dl-grid .dl-card { grid-template-columns: minmax(170px, 0.8fr) 1.2fr; min-height: 190px; }
    .dl-grid .dl-card:hover { transform: translateY(-2px); }
    .dl-grid .dl-card .dl-head { flex-direction: column; }
    .dl-grid .dl-thumb { margin-top: 26px; }

    /* Lista: una fila por tablero, vista previa pequeña al final */
    .dl-list { display: flex; flex-direction: column; gap: 8px; }
    .dl-list .dl-card { grid-template-columns: 1fr 128px; padding: 10px 52px 10px 12px; border-radius: 12px; align-items: center; }
    .dl-list .dl-info { flex-direction: row; align-items: center; gap: 16px; }
    .dl-list .dl-head { flex: 0 1 340px; padding-right: 0; align-items: center; }
    .dl-list .dl-icon { width: 36px; height: 36px; font-size: 19px; border-radius: 10px; }
    .dl-list .dl-info em { flex: 1 1 0; -webkit-line-clamp: 2; }
    .dl-list .dl-meta { margin: 0 0 0 auto; flex: none; }
    .dl-list .dl-more { top: 50%; transform: translateY(-50%); right: 10px; }
    .dl-list .dl-new { padding-right: 12px; }

    .dl-new { display: flex; align-items: center; border-style: dashed; background: transparent; box-shadow: none; }
    .dl-grid .dl-new { min-height: 120px; }
    .dl-new .dl-head { flex-direction: row !important; align-items: center; padding-right: 0; }

    @media (max-width: 760px) {
      .dl-list .dl-card { grid-template-columns: 1fr; padding-right: 48px; }
      .dl-list .dl-thumb { display: none; }
      .dl-list .dl-info { flex-wrap: wrap; gap: 6px; }
      .dl-list .dl-info em { flex-basis: 100%; }
      .dl-list .dl-meta { margin: 0; }
    }
    @media (max-width: 560px) {
      .dl-grid .dl-card { grid-template-columns: 1fr; }
      .dl-grid .dl-thumb { margin-top: 0; }
      .dl-bar select { flex: 1 1 140px; max-width: none; }
    }

    .dl-empty { max-width: 420px; margin: 12vh auto 0; text-align: center; }
    .dl-empty > ion-icon { font-size: 56px; color: var(--ion-color-medium); opacity: .6; }
    .dl-empty h2 { margin: 12px 0 4px; font-size: 20px; }
    .dl-empty p { margin: 0 0 18px; color: var(--ion-color-medium); }
    .dl-empty-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
  `],
})
export class DashboardsPage implements OnInit, OnDestroy {
  items: any[] | null = null;
  shown: any[] = [];
  previews = PREVIEWS;
  readonly sorts = SORTS;

  q = '';
  org: string | number = '';
  cat: '' | WidgetCategory = '';
  sort: SortKey = 'menu';
  view: 'grid' | 'list' = 'grid';
  orgs: { id: number; name: string }[] = [];
  cats: { id: WidgetCategory; label: string }[] = [];

  menuFor: any = null;
  menuEvent: Event | null = null;

  private sub?: Subscription;
  private loadedFor = '';

  constructor(private list: DashboardListService, private permissions: PermissionsService, private ai: AiService,
    private router: Router, private cdr: ChangeDetectorRef, private api: ApiService, private alerts: AlertsService) {
    addIcons({
      addOutline, sparklesOutline, statsChartOutline, pieChartOutline, menuOutline, gridOutline, layersOutline, listOutline, appsOutline,
      ellipsisVerticalOutline, openOutline, pencilOutline, shareSocialOutline, trashOutline, searchOutline, closeOutline, enterOutline,
    });
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (p.view === 'list' || p.view === 'grid') this.view = p.view;
      if (SORTS.some(s => s.id === p.sort)) this.sort = p.sort;
    } catch { /* preferencias dañadas: se usan las de siempre */ }
  }

  get canEdit(): boolean { return this.permissions.can('dashboards', 'edit'); }
  get canDelete(): boolean { return this.permissions.canDeleteDashboard(); }
  get aiOn(): boolean { return this.ai.habilitado(); }
  get filtered(): boolean { return !!(this.q.trim() || this.org !== '' || this.cat); }
  /** Reordenar = el orden del menú: con «Orden del menú», sin filtros y con permiso de edición. */
  get canReorder(): boolean { return this.canEdit && this.sort === 'menu' && !this.filtered && (this.items?.length || 0) > 1; }

  /** Suelta una tarjeta: nuevo orden en la vista y en el menú (mismo guardado que «Ordenar» del menú). */
  dropped(ev: CdkDragDrop<any>) {
    if (!this.items || ev.previousIndex === ev.currentIndex) return;
    const rows = [...this.items];
    moveItemInArray(rows, ev.previousIndex, ev.currentIndex);
    const items = rows.map((d, index) => ({ ...d, index }));
    this.list.set(items);
    this.api.PutRequestRender('dashboardsGroup/order', { items: items.map(d => ({ dashboard_group_id: d.dashboard_group_id, index: d.index })) }, false)
      .then((r: any) => { if (r?.errorsExistFlag) this.alerts.Error('No se pudo guardar el orden, intenta más tarde.'); })
      .finally(() => window.dispatchEvent(new CustomEvent('dashboards:changed')));
  }

  ngOnInit() {
    this.sub = this.list.items$.subscribe(items => {
      this.items = items;
      const seen = new Map<number, string>();
      for (const d of items || []) seen.set(Number(d.organization_id), d.organization_name || '');
      this.orgs = [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
      if (this.org !== '' && !seen.has(Number(this.org))) this.org = '';
      this.apply();
      this.loadPreviews();
    });
    if (this.list.items$.value === null) window.dispatchEvent(new CustomEvent('dashboards:changed')); // el menú los carga
  }
  ngOnDestroy() { this.sub?.unsubscribe(); }

  ToggleMenu = ToggleMenu;
  trackById = (_: number, d: any) => d.dashboard_group_id;

  /** Filtra y ordena; también guarda vista y orden para la próxima vez. */
  apply(save = false) {
    const words = this.q.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).filter(Boolean);
    let rows = (this.items || []).filter(d => {
      if (this.org !== '' && Number(d.organization_id) !== Number(this.org)) return false;
      const p = PREVIEWS.get(Number(d.dashboard_group_id));
      if (this.cat && !(p?.widgets || []).some(w => getWidgetDefinition(w.t)?.category === this.cat)) return false;
      if (!words.length) return true;
      const types = (p?.widgets || []).map(w => getWidgetDefinition(w.t)?.label || '').join(' ');
      const hay = [d.group_name, d.description, d.organization_name, types].join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      return words.every(w => hay.includes(w));
    });
    const byName = (a: any, b: any) => String(a.group_name || '').localeCompare(String(b.group_name || ''), 'es', { numeric: true });
    const count = (d: any) => PREVIEWS.get(Number(d.dashboard_group_id))?.total ?? -1;
    switch (this.sort) {
      case 'name': rows = [...rows].sort(byName); break;
      case 'org': rows = [...rows].sort((a, b) => String(a.organization_name || '').localeCompare(String(b.organization_name || ''), 'es') || byName(a, b)); break;
      case 'recent': rows = [...rows].sort((a, b) => (Date.parse(b.created_date) || 0) - (Date.parse(a.created_date) || 0)); break;
      case 'widgets': rows = [...rows].sort((a, b) => count(b) - count(a) || byName(a, b)); break;
    }
    this.shown = rows;
    this.updateCats();
    if (save) this.savePrefs();
    this.cdr.markForCheck();
  }

  setView(v: 'grid' | 'list') { this.view = v; this.savePrefs(); this.cdr.markForCheck(); }
  clear() { this.q = ''; this.org = ''; this.cat = ''; this.apply(); }
  private savePrefs() { localStorage.setItem(PREFS_KEY, JSON.stringify({ view: this.view, sort: this.sort })); }

  /** Solo las categorías que tiene al menos un tablero. */
  private updateCats() {
    const present = new Set<WidgetCategory>();
    for (const p of PREVIEWS.values()) for (const w of p.widgets) { const c = getWidgetDefinition(w.t)?.category; if (c) present.add(c); }
    this.cats = (Object.keys(CATEGORY_LABELS) as WidgetCategory[]).filter(c => present.has(c)).map(id => ({ id, label: CATEGORY_LABELS[id] }));
  }

  open(d: any) { if (d) this.router.navigateByUrl(dashPath(d.dashboard_group_id)); }
  openTab(d: any) { if (d) window.open(this.router.serializeUrl(this.router.createUrlTree([dashPath(d.dashboard_group_id)])), '_blank', 'noopener'); }
  openOptions(ev: Event, d: any) { ev.stopPropagation(); this.menuEvent = ev; this.menuFor = d; this.cdr.markForCheck(); }
  /** Editar, compartir y eliminar viven en el menú (AppComponent): se le pide por evento. */
  act(action: 'edit' | 'share' | 'delete', d: any) {
    if (d) window.dispatchEvent(new CustomEvent('dashboards:action', { detail: { action, dash: d } }));
  }
  /** El modal de tablero nuevo vive en el menú (AppComponent). */
  create(ai = false) { window.dispatchEvent(new CustomEvent('dashboards:new', { detail: { ai } })); }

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
    this.apply();
  }
}
