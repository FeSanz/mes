import { Component, ElementRef, EventEmitter, Input, Output, CUSTOM_ELEMENTS_SCHEMA, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonCard, IonCardContent, IonToolbar, IonButtons, IonButton, IonIcon, IonCardTitle, IonPopover, IonContent,
  IonList, IonItem, IonSpinner,
} from '@ionic/angular/standalone';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { addIcons } from 'ionicons';
import { moveOutline, ellipsisVertical, pencilOutline, duplicateOutline, trashOutline, cloudOfflineOutline, imageOutline } from 'ionicons/icons';
import { requestWidgetPng } from '../widget-png';
import { WIDGET_LIVE } from '../widget-live';

/** Texto blanco o negro según el fondo (misma regla que los widgets heredados). */
export function contrastText(color: string | undefined): string {
  const hex = (color || '').replace('#', '');
  if (hex.length < 6) return 'black';
  const r = parseInt(hex.substring(0, 2), 16), g = parseInt(hex.substring(2, 4), 16), b = parseInt(hex.substring(4, 6), 16);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 128 ? 'white' : 'black';
}

let shellSeq = 0;

/**
 * Marco común de los widgets nuevos: tarjeta, encabezado con color, asa para arrastrar,
 * menú (editar/duplicar/eliminar) y estados cargando / vacío / error.
 * El contenido del widget se proyecta dentro.
 */
@Component({
  selector: 'app-widget-shell',
  standalone: true,
  imports: [CommonModule, CdkDragHandle, IonCard, IonCardContent, IonToolbar, IonButtons, IonButton, IonIcon, IonCardTitle,
    IonPopover, IonContent, IonList, IonItem, IonSpinner],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <ion-card class="shell" [class.shell-headerless]="headerless" [class.shell-flush]="flush"
      [ngStyle]="borderFlag === 'Y' ? { border: '.2px solid ' + color } : {}">
      <ion-button *ngIf="headerless && showActions" class="shell-float-menu" fill="clear" size="small" [id]="menuId" title="Opciones">
        <ion-icon slot="icon-only" name="ellipsis-vertical"></ion-icon>
      </ion-button>
      <ion-toolbar *ngIf="!headerless" class="shell-header" [ngStyle]="{ '--background': color }">
        <ion-card-title [ngStyle]="{ color: textColor }">{{ title }}</ion-card-title>
        <ion-buttons slot="end" *ngIf="showActions">
          <ion-button title="Mover" cdkDragHandle class="drag-handle-btn">
            <ion-icon slot="icon-only" name="move-outline" [ngStyle]="{ color: textColor }"></ion-icon>
          </ion-button>
          <ion-button [id]="menuId" title="Opciones">
            <ion-icon slot="icon-only" name="ellipsis-vertical" [ngStyle]="{ color: textColor }"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-card-content class="shell-body">
        <div class="shell-state" *ngIf="loading && !previewWhileLoading"><ion-spinner name="crescent"></ion-spinner></div>
        <!-- Carga suave: el contenido se ve atenuado y el indicador queda encima -->
        <ion-spinner *ngIf="loading && previewWhileLoading" name="crescent" class="shell-soft-spinner"></ion-spinner>
        <div class="shell-state" *ngIf="!loading && error">
          <ion-icon name="cloud-offline-outline"></ion-icon><span>{{ error }}</span>
        </div>
        <div class="shell-state" *ngIf="!loading && !error && empty">
          <span>{{ emptyText }}</span>
        </div>
        <div class="shell-content" [class.shell-dim]="loading && previewWhileLoading" [hidden]="(loading && !previewWhileLoading) || !!error || empty"><ng-content></ng-content></div>
        <div class="shell-footer" *ngIf="footer" [class.shell-paused]="live?.paused">{{ live?.paused ? pausedFooter : footer }}</div>
      </ion-card-content>
    </ion-card>
    <ion-popover *ngIf="showActions" [trigger]="menuId" [dismissOnSelect]="true" [showBackdrop]="false">
      <ng-template>
        <ion-content>
          <ion-list>
            <ion-item [button]="true" [detail]="false" (click)="edit.emit()">Editar
              <ion-icon slot="start" name="pencil-outline" color="success"></ion-icon></ion-item>
            <ion-item [button]="true" [detail]="false" (click)="duplicate.emit()">Duplicar
              <ion-icon slot="start" name="duplicate-outline" color="secondary"></ion-icon></ion-item>
            <ion-item [button]="true" [detail]="false" (click)="png()">Descargar PNG
              <ion-icon slot="start" name="image-outline" color="medium"></ion-icon></ion-item>
            <ion-item [button]="true" [detail]="false" (click)="remove.emit()">Eliminar
              <ion-icon slot="start" name="trash-outline" color="danger"></ion-icon></ion-item>
          </ion-list>
        </ion-content>
      </ng-template>
    </ion-popover>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .shell { margin: 10px; height: calc(100% - 20px); display: flex; flex-direction: column; }
    .shell-header { --min-height: 44px; }
    .shell-header ion-card-title { font-size: 1rem; padding-left: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .shell-body { flex: 1; display: flex; flex-direction: column; min-height: 140px; }
    .shell-content { flex: 1; display: flex; flex-direction: column; justify-content: center; }
    .shell-content[hidden] { display: none; }
    .shell-state { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; color: var(--ion-color-medium); text-align: center; }
    .shell-state ion-icon { font-size: 22px; }
    .shell-footer { text-align: center; color: var(--ion-color-medium); font-size: 12px; padding-top: 6px; }
    .shell-paused { color: #d97706; font-weight: 600; }
    .drag-handle-btn { cursor: move; }
    /* Sin encabezado (Banner, Texto, Imagen...): menú flotante que aparece al pasar el cursor */
    .shell-headerless { position: relative; }
    .shell-float-menu { position: absolute; top: 4px; right: 4px; z-index: 3; margin: 0; opacity: 0; transition: opacity .15s;
      --background: rgba(255,255,255,.85); --border-radius: 50%; --color: #333; }
    .shell-headerless:hover .shell-float-menu, .shell-float-menu:focus-within { opacity: 1; }
    @media (hover: none) { .shell-float-menu { opacity: 1; } }
    .shell-headerless .shell-body { min-height: 0; }
    .shell-flush .shell-body { padding: 0; min-height: 0; }
    .shell-flush .shell-content { justify-content: stretch; }
    .shell-body { position: relative; }
    .shell-dim { opacity: .45; filter: grayscale(.6); transition: opacity .25s, filter .25s; }
    .shell-soft-spinner { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 1;
      width: 34px; height: 34px; color: var(--ion-color-primary); }
  `],
})
export class WidgetShellComponent {
  @Input() title = '';
  @Input() color = '#198bfd';
  @Input() borderFlag: string = 'N';
  @Input() loading = false;
  /** Mientras carga, mostrar el contenido atenuado con el indicador encima (en vez de solo el indicador). */
  @Input() previewWhileLoading = false;
  @Input() error: string | null = null;
  @Input() empty = false;
  @Input() emptyText = 'Sin datos';
  @Input() footer: string | null = null;
  /** Ocultar menú y asa (p.ej. en la vista previa del editor). */
  @Input() showActions = true;
  /** Sin barra de título (el menú queda flotando en la esquina). */
  @Input() headerless = false;
  /** Sin relleno interno: el contenido llega a los bordes de la tarjeta. */
  @Input() flush = false;

  @Output() edit = new EventEmitter<void>();
  @Output() duplicate = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();

  readonly menuId = 'widget-shell-menu-' + (++shellSeq);

  constructor() {
    addIcons({ moveOutline, ellipsisVertical, pencilOutline, duplicateOutline, trashOutline, cloudOfflineOutline, imageOutline });
  }

  get textColor(): string { return contrastText(this.color); }

  /** Pausa propia del widget (la pone el host). */
  live = inject(WIDGET_LIVE, { optional: true });
  get pausedFooter(): string { return (this.footer || '').replace('Última actualización', 'En pausa · último dato'); }

  private host = inject(ElementRef<HTMLElement>);
  /** Imagen PNG de este widget (la captura la hace el tablero). */
  png() { requestWidgetPng({ el: this.host.nativeElement }); }
}
