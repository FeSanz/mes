import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { miniMarkdown } from './mini-markdown';
import { clampNum, safeColor } from './content-utils';

/** Texto libre con formato básico (títulos, negrita, cursiva, listas). El HTML se escapa siempre. */
@Component({
  selector: 'app-text-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [headerless]="data['showTitle'] !== 'Y'" [title]="data['name']" [color]="data['color']"
      [borderFlag]="data['borderFlag']" [showActions]="!preview" [empty]="!html" emptyText="Sin texto"
      (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])" (remove)="remove.emit(data['dashboard_id'])">
      <div class="text-body" [style.font-size.px]="fontSize" [style.text-align]="align" [style.color]="color" [innerHTML]="html"></div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .text-body { width: 100%; line-height: 1.45; color: var(--wa-text, var(--ion-text-color, #1f2328)); overflow-wrap: anywhere; align-self: stretch; }
    .text-body :is(h3, h4, h5) { margin: .2em 0 .4em; line-height: 1.2; color: inherit; }
    .text-body h3 { font-size: 1.6em; } .text-body h4 { font-size: 1.3em; } .text-body h5 { font-size: 1.1em; }
    .text-body p { margin: 0 0 .6em; color: inherit; }
    .text-body :is(ul, ol) { margin: 0 0 .6em; padding-left: 1.3em; }
    .text-body code { background: rgba(127,127,127,.15); padding: 0 4px; border-radius: 4px; }
  `],
})
export class TextWidgetComponent implements OnChanges {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  html = '';
  fontSize = 15;
  align = 'left';
  color: string | null = null;

  ngOnChanges() {
    const d = this.data || {};
    this.html = miniMarkdown(d['text']);
    this.fontSize = clampNum(d['fontSize'], 10, 48, 15);
    this.align = ['left', 'center', 'right', 'justify'].includes(d['align']) ? d['align'] : 'left';
    this.color = d['textColor'] ? safeColor(d['textColor'], '') || null : null;
  }
}
