import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { AssetsService } from 'src/app/services/assets.service';
import { safeLink } from './content-utils';

/** Imagen (logo, plano, foto de la línea...). */
@Component({
  selector: 'app-image-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [headerless]="data['showTitle'] !== 'Y'" [flush]="data['showTitle'] !== 'Y'" [title]="data['name']"
      [color]="data['color']" [borderFlag]="data['borderFlag']" [showActions]="!preview"
      [empty]="!url" emptyText="Sin imagen" [error]="failed ? 'No se pudo cargar la imagen' : null"
      (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])" (remove)="remove.emit(data['dashboard_id'])">
      <div class="img-wrap" [class.clickable]="!!link" (click)="open()">
        <img *ngIf="url" [src]="url" [alt]="data['alt'] || data['name'] || ''" [style.object-fit]="fit" (error)="failed = true">
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .img-wrap { flex: 1; width: 100%; height: 100%; min-height: 80px; display: flex; align-items: center; justify-content: center; overflow: hidden;
      border-radius: inherit; }
    .img-wrap.clickable { cursor: pointer; }
    .img-wrap img { width: 100%; height: 100%; display: block; }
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

  constructor(private assets: AssetsService, private router: Router) { }

  ngOnChanges() {
    const d = this.data || {};
    this.url = this.assets.url(d['imageKey']);
    this.fit = ['contain', 'cover', 'fill'].includes(d['fit']) ? d['fit'] : 'contain';
    this.link = safeLink(d['link']);
    this.failed = false;
  }

  open() {
    if (!this.link || this.preview) return;
    if (this.link.startsWith('/')) this.router.navigateByUrl(this.link);
    else window.open(this.link, '_blank', 'noopener');
  }
}
