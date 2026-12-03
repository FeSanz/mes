import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { safeColor } from './content-utils';

/** Separador / encabezado de sección: línea con etiqueta opcional para ordenar el tablero. */
@Component({
  selector: 'app-separator-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell class="sep-shell" [headerless]="true" [flush]="true" [title]="data['name']" [color]="data['color']"
      borderFlag="N" [showActions]="!preview" (edit)="edit.emit()"
      (duplicate)="duplicate.emit(data['dashboard_id'])" (remove)="remove.emit(data['dashboard_id'])">
      <div class="sep" [class.left]="data['labelAlign'] === 'left'">
        <span class="sep-line" [style.border-top-style]="lineStyle" [style.border-top-color]="color"></span>
        <span class="sep-label" *ngIf="data['label']" [style.color]="color">{{ data['label'] }}</span>
        <span class="sep-line" [style.border-top-style]="lineStyle" [style.border-top-color]="color"></span>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    /* Sin tarjeta visible: solo la línea */
    :host ::ng-deep app-widget-shell.sep-shell > ion-card.shell.shell-headerless { background: transparent !important; --background: transparent !important; box-shadow: none !important; }
    .sep { flex: 1; display: flex; align-items: center; gap: 12px; width: 100%; height: 100%; min-height: 40px; padding: 0 8px; box-sizing: border-box; }
    .sep.left .sep-line:first-child { flex: 0 0 16px; }
    .sep-line { flex: 1; border-top-width: 2px; }
    .sep-label { font-weight: 700; font-size: 15px; text-transform: uppercase; letter-spacing: .04em; white-space: nowrap; }
  `],
})
export class SeparatorWidgetComponent implements OnChanges {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  color = '#94a3b8';
  lineStyle = 'solid';

  ngOnChanges() {
    const d = this.data || {};
    this.color = safeColor(d['lineColor'], '#94a3b8');
    this.lineStyle = ['solid', 'dashed', 'dotted', 'none'].includes(d['lineStyle']) ? d['lineStyle'] : 'solid';
  }
}
