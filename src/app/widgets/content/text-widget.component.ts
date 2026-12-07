import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { miniMarkdown } from './mini-markdown';
import { clampNum, safeColor } from './content-utils';

/** Luminosidad percibida (0–1) de un color #rgb/#rrggbb; otros formatos = oscuro. */
function luminance(color: string): number {
  let h = color.trim().replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (!/^[0-9a-f]{6}/i.test(h) || !Number.isFinite(n)) return 0;
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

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
      <div class="text-body" [ngClass]="'ts-' + look" [class.ts-light]="lightBoard" [style.--tx-accent]="accent" [style.--tx-frame]="frame" [style.font-size.px]="fontSize" [style.text-align]="align" [style.color]="color" [innerHTML]="html"></div>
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
    /* Plantillas (2026-12-04). --tx-accent = «Color de la plantilla» (cada una tiene el suyo por defecto). */
    app-text-widget .ts-notice { --a: var(--tx-accent, #f59e0b); border-left: 4px solid var(--a); background: color-mix(in srgb, var(--a) 13%, transparent); padding: 10px 12px; border-radius: 6px; }
    app-text-widget .ts-notice :is(h3, h4, h5) { color: color-mix(in srgb, var(--a) 85%, var(--ion-text-color, #000)) !important; }
    app-text-widget .ts-notice :is(h3, h4, h5):first-child::before { content: '⚠ '; }
    app-text-widget .ts-highlight { --a: var(--tx-accent, var(--ion-color-primary)); }
    app-text-widget .ts-highlight :is(h3, h4, h5) { color: var(--a) !important; border-bottom: 2px solid currentColor; padding-bottom: .2em; }
    app-text-widget .ts-highlight li::marker { color: var(--a); }
    app-text-widget .ts-highlight strong { color: var(--a); }
    app-text-widget .ts-check :is(ul, ol), app-text-widget .ts-steps :is(ul, ol) { list-style: none; padding-left: 0; }
    app-text-widget .ts-check li, app-text-widget .ts-steps li { position: relative; padding-left: 1.8em; margin-bottom: .35em; }
    app-text-widget .ts-check li::before { content: '✓'; position: absolute; left: 0; top: .1em; width: 1.25em; height: 1.25em; border-radius: 50%;
      background: var(--tx-accent, #22c55e); color: #fff; font-size: .8em; font-weight: 800; display: flex; align-items: center; justify-content: center; }
    app-text-widget .ts-steps :is(ul, ol) { counter-reset: st; }
    app-text-widget .ts-steps li { counter-increment: st; }
    app-text-widget .ts-steps li::before { content: counter(st); position: absolute; left: 0; top: .05em; width: 1.35em; height: 1.35em; border-radius: 50%;
      background: var(--tx-accent, var(--ion-color-primary)); color: #fff; font-size: .8em; font-weight: 800;
      display: flex; align-items: center; justify-content: center; }
    /* Pizarra: el color elegido es el del tablero; el marco, aparte. El texto se aclara u oscurece solo. */
    /* Adaptable (2026-12-07): llena el contenedor a lo ancho y alto; si el texto no cabe se desplaza dentro y el marco inferior siempre se ve. */
    app-text-widget:has(.ts-board) .shell-body { min-height: 0; overflow: hidden; }
    app-text-widget:has(.ts-board) .shell-content { min-height: 0; justify-content: stretch; }
    app-text-widget .ts-board { --a: var(--tx-accent, #264236); flex: 1 1 auto; min-height: 0; width: 100%; overflow: auto; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .35) transparent; box-sizing: border-box; padding: 12px 16px; border-radius: 6px; border: 6px solid var(--tx-frame, #8b5a2b);
      background: radial-gradient(circle at 30% 20%, color-mix(in srgb, var(--a) 86%, #fff), color-mix(in srgb, var(--a) 76%, #000)); color: #f1f5f0;
      font-family: 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive; box-shadow: inset 0 0 18px rgba(0, 0, 0, .45); }
    app-text-widget .ts-board :is(p, span) { color: inherit !important; }
    app-text-widget .ts-board :is(h3, h4, h5) { color: #fde68a !important; }
    app-text-widget .ts-board strong { color: #fca5a5; }
    app-text-widget .ts-board.ts-light { color: #1f2937; box-shadow: inset 0 0 14px rgba(0, 0, 0, .12); }
    app-text-widget .ts-board.ts-light :is(h3, h4, h5) { color: color-mix(in srgb, var(--a) 35%, #000) !important; }
    app-text-widget .ts-board.ts-light strong { color: #b91c1c; }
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
  /** Color de la plantilla y del marco (null = el de la plantilla). */
  accent: string | null = null;
  frame: string | null = null;
  /** Pizarra clara (blanca, amarilla…): texto oscuro. */
  lightBoard = false;

  ngOnChanges() {
    const d = this.data || {};
    this.html = miniMarkdown(d['text']);
    this.fontSize = clampNum(d['fontSize'], 10, 48, 15);
    this.align = ['left', 'center', 'right', 'justify'].includes(d['align']) ? d['align'] : 'left';
    this.color = d['textColor'] ? safeColor(d['textColor'], '') || null : null;
    this.look = ['notice', 'highlight', 'check', 'steps', 'board'].includes(d['textStyle']) ? d['textStyle'] : 'plain';
    this.accent = d['accentColor'] ? safeColor(d['accentColor'], '') || null : null;
    this.frame = d['frameColor'] ? safeColor(d['frameColor'], '') || null : null;
    this.lightBoard = this.look === 'board' && !!this.accent && luminance(this.accent) > 0.55;
  }
}
