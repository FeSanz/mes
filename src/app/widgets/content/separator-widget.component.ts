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
      <div class="sep" [ngClass]="'look-' + look" [class.left]="data['labelAlign'] === 'left' || look === 'tab' || look === 'band' || look === 'title'"
        [style.--sep-color]="color">
        <span class="sep-line" [style.border-top-style]="lineStyle"></span>
        <span class="sep-label" *ngIf="data['label']" [style.color]="look === 'pill' ? '#fff' : color">{{ data['label'] }}</span>
        <span class="sep-line" [style.border-top-style]="lineStyle"></span>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    /* Sin tarjeta visible: solo la línea */
    :host ::ng-deep app-widget-shell.sep-shell > ion-card.shell.shell-headerless { background: transparent !important; --background: transparent !important; box-shadow: none !important; border-color: transparent !important; }
    .sep { flex: 1; display: flex; align-items: center; gap: 12px; width: 100%; height: 100%; min-height: 40px; padding: 0 8px; box-sizing: border-box; }
    .sep.left .sep-line:first-child { flex: 0 0 16px; }
    .sep-line { flex: 1; border-top-width: 2px; border-top-color: var(--sep-color); }
    .sep-label { font-weight: 700; font-size: 15px; text-transform: uppercase; letter-spacing: .04em; white-space: nowrap; color: var(--sep-color); }
    /* Plantillas (2026-12-04) */
    .look-fade .sep-line { border-top: 0 !important; height: 2px; background: linear-gradient(90deg, transparent, var(--sep-color)); }
    .look-fade .sep-line:last-child { background: linear-gradient(90deg, var(--sep-color), transparent); }
    .look-pill .sep-line { border-top-width: 1px; opacity: .6; }
    .look-pill .sep-label { background: var(--sep-color); color: #fff; padding: 4px 14px; border-radius: 999px; font-size: 13px; }
    .look-tab { align-items: flex-end; gap: 0; padding-bottom: 6px; }
    .look-tab .sep-line:first-child { display: none; }
    .look-tab .sep-line { border-top-width: 1px; opacity: .45; }
    .look-tab .sep-label { border-bottom: 3px solid var(--sep-color); padding: 0 4px 4px; margin-bottom: -1px; }
    .look-band { background: color-mix(in srgb, var(--sep-color) 14%, transparent); border-left: 5px solid var(--sep-color); border-radius: 6px; }
    .look-band .sep-line, .look-title .sep-line { display: none; }
    .look-title .sep-label { font-size: 20px; text-transform: none; letter-spacing: 0; }
    .look-title .sep-label::before { content: ''; display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 10px;
      background: var(--sep-color); vertical-align: middle; }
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
  /** Plantilla: line | fade | pill | tab | band | title. */
  look = 'line';

  ngOnChanges() {
    const d = this.data || {};
    this.color = safeColor(d['lineColor'], '#94a3b8');
    this.lineStyle = ['solid', 'dashed', 'dotted', 'none'].includes(d['lineStyle']) ? d['lineStyle'] : 'solid';
    this.look = ['fade', 'pill', 'tab', 'band', 'title'].includes(d['sepStyle']) ? d['sepStyle'] : 'line';
  }
}
