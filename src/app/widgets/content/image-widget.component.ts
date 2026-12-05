import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { AssetsService } from 'src/app/services/assets.service';
import { safeLink } from './content-utils';
import { IonIcon, IonModal } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { expandOutline } from 'ionicons/icons';
import { ImageViewerComponent } from './image-viewer.component';

/** Imagen (logo, plano, foto de la línea...). */
@Component({
  selector: 'app-image-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent, IonIcon, IonModal, ImageViewerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [headerless]="data['showTitle'] !== 'Y'" [flush]="data['showTitle'] !== 'Y'" [title]="data['name']"
      [color]="data['color']" [borderFlag]="data['borderFlag']" [showActions]="!preview"
      [empty]="!url" emptyText="Sin imagen" [error]="failed ? 'No se pudo cargar la imagen' : null"
      (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])" (remove)="remove.emit(data['dashboard_id'])">
      <div class="img-wrap" [class.clickable]="!!url && !preview" (click)="open($event)">
        <img *ngIf="url" [src]="url" [alt]="data['alt'] || data['name'] || ''" [style.object-fit]="fit" (error)="failed = true">
        <!-- Ver en grande con zoom (2026-12-04) -->
        <button type="button" class="img-expand" *ngIf="url && !failed && !preview" (click)="openViewer($event)"
          aria-label="Ver en grande" title="Ver en grande">
          <ion-icon name="expand-outline"></ion-icon>
        </button>
      </div>
    </app-widget-shell>
    <ion-modal [isOpen]="viewer" (didDismiss)="closeViewer()" class="image-viewer-modal">
      <ng-template>
        <app-image-viewer [src]="url || ''" [alt]="data['alt'] || data['name'] || ''" [title]="data['name'] || 'Imagen'"
          (close)="closeViewer()"></app-image-viewer>
      </ng-template>
    </ion-modal>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .img-wrap { flex: 1; width: 100%; height: 100%; min-height: 80px; display: flex; align-items: center; justify-content: center; overflow: hidden;
      border-radius: inherit; }
    .img-wrap.clickable { cursor: pointer; }
    .img-wrap { position: relative; }
    .img-wrap img { width: 100%; height: 100%; display: block; }
    .img-expand { position: absolute; right: 10px; bottom: 10px; display: inline-flex; align-items: center; justify-content: center;
      width: 34px; height: 34px; padding: 0; border: 0; border-radius: 10px; background: rgba(15, 17, 21, .62); color: #fff; font-size: 18px;
      cursor: pointer; opacity: 0; transform: translateY(4px); transition: opacity .15s, transform .15s, background .15s;
      backdrop-filter: blur(4px); }
    .img-wrap:hover .img-expand, .img-expand:focus-visible { opacity: 1; transform: none; }
    .img-expand:hover { background: rgba(15, 17, 21, .85); }
    @media (hover: none) { .img-expand { opacity: .85; transform: none; } }
  `],
})
export class ImageWidgetComponent implements OnChanges {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  url: string | null = null;
  fit = 'contain';
  link: string | null = null;
  failed = false;
  viewer = false;

  constructor(private assets: AssetsService, private router: Router, private cdr: ChangeDetectorRef) { addIcons({ expandOutline }); }

  ngOnChanges() {
    const d = this.data || {};
    this.url = this.assets.url(d['imageKey']);
    this.fit = ['contain', 'cover', 'fill'].includes(d['fit']) ? d['fit'] : 'contain';
    this.link = safeLink(d['link']);
    this.failed = false;
  }

  /** Clic en la imagen: con enlace lo abre; sin enlace, el visor. */
  open(e?: Event) {
    // al organizar el tablero el clic es para mover/redimensionar
    if (this.preview || !this.url || (e?.target as HTMLElement | null)?.closest?.('.dg-edit')) return;
    if (!this.link) { this.viewer = true; return; }
    if (this.link.startsWith('/')) this.router.navigateByUrl(this.link);
    else window.open(this.link, '_blank', 'noopener');
  }

  openViewer(e: Event) {
    e.stopPropagation();
    if ((e.target as HTMLElement | null)?.closest?.('.dg-edit')) return;
    this.viewer = true;
  }

  closeViewer() {
    if (!this.viewer) return;
    this.viewer = false;
    this.cdr.markForCheck();
  }
}
