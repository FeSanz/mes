import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, EventEmitter, Input, OnChanges, OnInit, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon, IonModal } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, expandOutline } from 'ionicons/icons';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { ScadaModel, normalizeScada, scadaSensorIds } from './scada-model';
import { LinkState, NodeState, ScadaValues, computeStates } from './scada-bindings';
import { ScadaDiagramComponent } from './scada-diagram.component';
import { scadaTheme, themeVars } from './scada-themes';

/**
 * Widget SCADA (2026-12-04): diagrama de proceso animado con datos en vivo.
 * Modelo en `parameters.scada` (ver docs/plan-scada.md); se dibuja con el editor visual.
 */
@Component({
  selector: 'app-scada-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent, ScadaDiagramComponent, IonIcon, IonModal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [headerless]="data['showTitle'] === 'N'" [title]="data['name']" [color]="data['color']" [borderFlag]="data['borderFlag']"
      [showActions]="!preview" [empty]="!model.nodes.length" emptyText="Diagrama vacío" [error]="error"
      (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])" (remove)="remove.emit(data['dashboard_id'])">
      <div class="sc-wrap">
        <ng-container *ngTemplateOutlet="diagram"></ng-container>
        <button type="button" class="sc-expand" *ngIf="!preview" (click)="openFull($event)" aria-label="Pantalla completa" title="Pantalla completa">
          <ion-icon name="expand-outline"></ion-icon>
        </button>
      </div>
    </app-widget-shell>

    <ng-template #diagram>
      <div class="sc-fit">
      <svg class="scada-svg" [attr.viewBox]="'0 0 ' + model.view.w + ' ' + model.view.h" preserveAspectRatio="xMidYMid meet"
        role="img" [attr.aria-label]="data['name'] || 'Diagrama'" [ngStyle]="themeVars">
        <rect *ngIf="themeBg" x="0" y="0" [attr.width]="model.view.w" [attr.height]="model.view.h" rx="10" [attr.fill]="themeBg"></rect>
        <g scadaDiagram [model]="model" [nodes]="nodeStates" [links]="linkStates"></g>
      </svg>
      </div>
    </ng-template>

    <ion-modal [isOpen]="full" (didDismiss)="closeFull()" class="scada-full-modal">
      <ng-template>
        <div class="sc-full">
          <div class="sc-full-bar">
            <strong>{{ data['name'] || 'Diagrama' }}</strong>
            <button type="button" (click)="closeFull()" aria-label="Cerrar" title="Cerrar"><ion-icon name="close-outline"></ion-icon></button>
          </div>
          <div class="sc-full-body"><ng-container *ngTemplateOutlet="diagram"></ng-container></div>
        </div>
      </ng-template>
    </ion-modal>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    /* El SVG no aporta tamaño propio: llena la caja y se ajusta al lado más corto (meet), centrado. */
    .sc-wrap { position: relative; flex: 1 1 0; width: 100%; min-height: 120px; display: flex; }
    .sc-fit { position: relative; flex: 1 1 0; min-width: 0; min-height: 0; }
    .scada-svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; overflow: visible;
      --sc-line: color-mix(in srgb, currentColor 52%, transparent);
      --sc-body: color-mix(in srgb, currentColor 6%, transparent);
      --sc-pipe: color-mix(in srgb, currentColor 14%, transparent);
      --sc-muted: color-mix(in srgb, currentColor 38%, transparent); }
    .sc-expand { position: absolute; right: 6px; bottom: 6px; display: inline-flex; align-items: center; justify-content: center;
      width: 32px; height: 32px; padding: 0; border: 0; border-radius: 9px; background: rgba(15, 17, 21, .55); color: #fff; font-size: 17px;
      cursor: pointer; opacity: 0; transition: opacity .15s; }
    .sc-wrap:hover .sc-expand, .sc-expand:focus-visible { opacity: 1; }
    @media (hover: none) { .sc-expand { opacity: .8; } }
    .sc-full { display: flex; flex-direction: column; height: 100%; background: var(--ion-background-color, #fff); color: var(--ion-text-color, #111); }
    .sc-full-bar { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px 10px 18px;
      border-bottom: 1px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), .08); }
    .sc-full-bar strong { font-size: 15px; }
    .sc-full-bar button { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; padding: 0; border: 0;
      border-radius: 10px; background: rgba(var(--ion-text-color-rgb, 0, 0, 0), .07); color: inherit; font-size: 20px; cursor: pointer; }
    .sc-full-body { flex: 1; min-height: 0; display: flex; padding: 18px; }
  `],
})
export class ScadaWidgetComponent implements OnInit, OnChanges {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  private cdr = inject(ChangeDetectorRef);
  private dataSvc = inject(DashboardDataService);
  private rt = inject(RealtimeService).scope(inject(DestroyRef));

  model: ScadaModel = normalizeScada(null);
  nodeStates: Record<string, NodeState> = {};
  linkStates: Record<string, LinkState> = {};
  error: string | null = null;
  full = false;
  themeVars: Record<string, string> = {};
  themeBg: string | null = null;
  private values: ScadaValues = {};
  private started = false;

  constructor() { addIcons({ closeOutline, expandOutline }); }

  ngOnInit() { this.started = true; this.load(); }

  ngOnChanges() {
    this.model = normalizeScada(this.data?.['scada']);
    this.themeVars = themeVars(this.model.theme);
    this.themeBg = scadaTheme(this.model.theme).bg;
    this.recompute();
    if (this.started) this.load();
  }

  private recompute() {
    // En la vista previa del editor, sin datos: se ve animado como demostración.
    const st = computeStates(this.model, this.values, this.preview && !Object.keys(this.values).length);
    this.nodeStates = st.nodes;
    this.linkStates = st.links;
  }

  private async load() {
    this.rt.clear();
    const ids = scadaSensorIds(this.model);
    if (!ids.length) { this.recompute(); this.cdr.markForCheck(); return; }
    try {
      const res = await this.dataSvc.latestMany(ids);
      for (const it of res?.items || []) {
        const v = Number(it.value);
        if (Number.isFinite(v)) this.values[String(it.sensor_id)] = v;
      }
      this.error = null;
    } catch {
      this.error = 'No se pudieron cargar los datos';
    }
    this.recompute();
    this.cdr.markForCheck();
    for (const id of ids) {
      this.rt.sensor(id, (msg: any) => {
        const v = Number(msg?.data?.value);
        if (!Number.isFinite(v)) return;
        this.values = { ...this.values, [id]: v };
        this.recompute();
        this.cdr.markForCheck();
      });
    }
  }

  openFull(e: Event) {
    e.stopPropagation();
    if ((e.target as HTMLElement | null)?.closest?.('.dg-edit')) return;
    this.full = true;
  }
  closeFull() {
    if (!this.full) return;
    this.full = false;
    this.cdr.markForCheck();
  }
}
