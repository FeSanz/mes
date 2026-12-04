import { ChangeDetectionStrategy, Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ScadaLink, ScadaModel, ScadaNode, linkPoints, nodeBox, pathD } from './scada-model';
import { LinkState, NodeState } from './scada-bindings';
import { ScadaSymbolComponent } from './scada-symbol.component';

/** Símbolos con etiqueta debajo (los demás la llevan dentro). */
const LABEL_BELOW = new Set(['tank', 'pump', 'valve', 'motor', 'led']);

/**
 * Tuberías, símbolos y etiquetas de un diagrama (2026-12-04). Lo usan el widget y el editor.
 * `<g scadaDiagram [model] [nodes] [links]>` dentro de un `<svg>` que define las variables --sc-*.
 * Cada nodo lleva `data-node` y cada tubería `data-link` (el editor los usa para seleccionar).
 */
@Component({
  selector: 'g[scadaDiagram]',
  standalone: true,
  imports: [CommonModule, ScadaSymbolComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg:g *ngFor="let l of model.links; trackBy: byId" class="sc-pipe" [attr.data-link]="l.id" [class.sc-sel]="selected?.has(l.id)">
      <ng-container *ngIf="paths[l.id] as d">
        <svg:path class="sc-pipe-hit" [attr.d]="d" [attr.stroke-width]="(l.width || 10) + 14"></svg:path>
        <svg:path class="sc-pipe-out" [attr.d]="d" [attr.stroke-width]="(l.width || 10) + 4"></svg:path>
        <svg:path class="sc-pipe-in" [attr.d]="d" [attr.stroke-width]="l.width || 10" [style.stroke]="l.color || null"></svg:path>
        <svg:path *ngIf="links[l.id]?.dur" class="sc-flow" [attr.d]="d" [attr.stroke-width]="flowWidth(l)"
          [style.stroke]="l.color ? 'rgba(255,255,255,.85)' : '#38bdf8'" [style.animation-duration]="links[l.id].dur + 's'"></svg:path>
      </ng-container>
    </svg:g>
    <svg:g *ngFor="let n of model.nodes; trackBy: byId" class="sc-node" [attr.data-node]="n.id" [attr.transform]="nodeT(n)">
      <svg:g scadaSymbol [node]="n" [state]="nodes[n.id] || null"></svg:g>
    </svg:g>
    <ng-container *ngFor="let n of model.nodes; trackBy: byId">
      <svg:text *ngIf="n.label && below(n)" class="sc-node-label" [attr.x]="labelX(n)" [attr.y]="labelY(n)">{{ n.label }}</svg:text>
    </ng-container>
  `,
  styles: [`
    .sc-pipe-hit { fill: none; stroke: transparent; }
    .sc-pipe-out { fill: none; stroke: var(--sc-line); stroke-linejoin: round; opacity: .55; }
    .sc-pipe-in { fill: none; stroke: var(--sc-pipe); stroke-linejoin: round; }
    .sc-flow { fill: none; stroke-dasharray: 8 10; stroke-linecap: round; animation: sc-flow 1s linear infinite; }
    @keyframes sc-flow { to { stroke-dashoffset: -18; } }
    .sc-sel .sc-pipe-out { stroke: var(--ion-color-primary, #3880ff); opacity: 1; }
    .sc-node-label { font-size: 12px; font-weight: 600; text-anchor: middle; fill: currentColor; opacity: .82; }
    @media (prefers-reduced-motion: reduce) { .sc-flow { animation: none; } }
  `],
})
export class ScadaDiagramComponent implements OnChanges {
  @Input({ required: true }) model!: ScadaModel;
  @Input() nodes: Record<string, NodeState> = {};
  @Input() links: Record<string, LinkState> = {};
  /** Editor: tuberías seleccionadas (resaltadas). */
  @Input() selected: Set<string> | null = null;

  paths: Record<string, string> = {};

  ngOnChanges() {
    const out: Record<string, string> = {};
    for (const l of this.model.links) {
      const pts = linkPoints(this.model, l);
      if (pts) out[l.id] = pathD(pts, 10);
    }
    this.paths = out;
  }

  byId(_: number, x: { id: string }) { return x.id; }
  nodeT(n: ScadaNode) { return `translate(${n.x} ${n.y})` + (n.rot ? ` rotate(${n.rot} ${n.w / 2} ${n.h / 2})` : ''); }
  flowWidth(l: ScadaLink) { return Math.max(2, Math.round((l.width || 10) * 0.36)); }
  below(n: ScadaNode) { return LABEL_BELOW.has(n.kind); }
  labelX(n: ScadaNode) { const b = nodeBox(n); return b.x + b.w / 2; }
  labelY(n: ScadaNode) { const b = nodeBox(n); return b.y + b.h + 16; }
}
