import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output, ViewEncapsulation } from '@angular/core';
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
  // El texto llega como HTML (innerHTML): sin encapsulación para que los estilos alcancen sus etiquetas.
  encapsulation: ViewEncapsulation.None,
  template: `
    <app-widget-shell [headerless]="data['showTitle'] !== 'Y'" [title]="data['name']" [color]="data['color']"
      [borderFlag]="data['borderFlag']" [showActions]="!preview" [empty]="!html" emptyText="Sin texto"
      (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])" (remove)="remove.emit(data['dashboard_id'])">
      <div class="text-body" [ngClass]="'ts-' + look" [style.font-size.px]="fontSize" [style.text-align]="align" [style.color]="color" [innerHTML]="html"></div>
    </app-widget-shell>
  `,
  styles: [`
    app-text-widget { display: block; height: 100%; }
    app-text-widget .text-body { width: 100%; line-height: 1.45; color: var(--wa-text, var(--ion-text-color, #1f2328)); overflow-wrap: anywhere; align-self: stretch; }
    app-text-widget .text-body :is(h3, h4, h5) { margin: .2em 0 .4em; line-height: 1.2; color: inherit; }
    app-text-widget .text-body h3 { font-size: 1.6em; } app-text-widget .text-body h4 { font-size: 1.3em; } app-text-widget .text-body h5 { font-size: 1.1em; }
    app-text-widget .text-body p { margin: 0 0 .6em; color: inherit; }
    app-text-widget .text-body :is(ul, ol) { margin: 0 0 .6em; padding-left: 1.3em; }
    app-text-widget .text-body code { background: rgba(127,127,127,.15); padding: 0 4px; border-radius: 4px; }

    /* Plantillas (2026-12-04) */
    app-text-widget .ts-notice { border-left: 4px solid #f59e0b; background: rgba(245, 158, 11, .12); padding: 10px 12px; border-radius: 6px; }
    app-text-widget .ts-notice :is(h3, h4, h5) { color: #d97706; }
    app-text-widget .ts-notice :is(h3, h4, h5):first-child::before { content: '⚠ '; }
    app-text-widget .ts-highlight :is(h3, h4, h5) { color: var(--ion-color-primary); border-bottom: 2px solid currentColor; padding-bottom: .2em; }
    app-text-widget .ts-highlight li::marker { color: var(--ion-color-primary); }
    app-text-widget .ts-highlight strong { color: var(--ion-color-primary); }
    app-text-widget .ts-check :is(ul, ol), app-text-widget .ts-steps :is(ul, ol) { list-style: none; padding-left: 0; }
    app-text-widget .ts-check li, app-text-widget .ts-steps li { position: relative; padding-left: 1.8em; margin-bottom: .35em; }
    app-text-widget .ts-check li::before { content: '✓'; position: absolute; left: 0; top: .1em; width: 1.25em; height: 1.25em; border-radius: 50%;
      background: #22c55e; color: #fff; font-size: .8em; font-weight: 800; display: flex; align-items: center; justify-content: center; }
    app-text-widget .ts-steps :is(ul, ol) { counter-reset: st; }
    app-text-widget .ts-steps li { counter-increment: st; }
    app-text-widget .ts-steps li::before { content: counter(st); position: absolute; left: 0; top: .05em; width: 1.35em; height: 1.35em; border-radius: 50%;
      background: var(--ion-color-primary); color: var(--ion-color-primary-contrast, #fff); font-size: .8em; font-weight: 800;
      display: flex; align-items: center; justify-content: center; }
    app-text-widget .ts-board { height: 100%; box-sizing: border-box; padding: 12px 16px; border-radius: 6px; border: 6px solid #8b5a2b;
      background: radial-gradient(circle at 30% 20%, #2f4f3f, #1d3328); color: #f1f5f0;
      font-family: 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive; box-shadow: inset 0 0 18px rgba(0, 0, 0, .45); }
    app-text-widget .ts-board :is(h3, h4, h5) { color: #fde68a; }
    app-text-widget .ts-board strong { color: #fca5a5; }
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
  /** Plantilla de estilo: plain | notice | highlight | check | steps | board. */
  look = 'plain';

  ngOnChanges() {
    const d = this.data || {};
    this.html = miniMarkdown(d['text']);
    this.fontSize = clampNum(d['fontSize'], 10, 48, 15);
    this.align = ['left', 'center', 'right', 'justify'].includes(d['align']) ? d['align'] : 'left';
    this.color = d['textColor'] ? safeColor(d['textColor'], '') || null : null;
    this.look = ['notice', 'highlight', 'check', 'steps', 'board'].includes(d['textStyle']) ? d['textStyle'] : 'plain';
  }
}
