import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ScadaNode } from './scada-model';
import { NodeState, spinDuration } from './scada-bindings';
import { symbolDef } from './scada-symbols';

let seq = 0;

/**
 * Dibujo de un símbolo SCADA (2026-12-04), en coordenadas locales del nodo (0..w, 0..h, sin girar).
 * Estilo plano: trazo y relleno salen de `currentColor` (sirve en tema claro y oscuro) y el acento del nodo.
 * Se usa como `<g scadaSymbol [node] [state]>` dentro de un `<svg>`.
 */
@Component({
  selector: 'g[scadaSymbol]',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container [ngSwitch]="node.kind">

      <!-- Tanque: se estira; nivel con oleaje -->
      <ng-container *ngSwitchCase="'tank'">
        <svg:defs>
          <svg:clipPath [attr.id]="clipId"><svg:rect x="3" y="9" [attr.width]="node.w - 6" [attr.height]="node.h - 12" [attr.rx]="tankR - 2"></svg:rect></svg:clipPath>
        </svg:defs>
        <svg:rect class="sc-body" x="1" y="7" [attr.width]="node.w - 2" [attr.height]="node.h - 8" [attr.rx]="tankR"></svg:rect>
        <svg:g [attr.clip-path]="'url(#' + clipId + ')'">
          <svg:g class="sc-liquid" [style.transform]="'translateY(' + liquidY + 'px)'">
            <svg:rect x="0" y="8" [attr.width]="node.w" [attr.height]="node.h" [attr.fill]="accent" opacity=".78"></svg:rect>
            <svg:g class="sc-wave"><svg:path [attr.d]="wave" [attr.fill]="accent" opacity=".78"></svg:path></svg:g>
          </svg:g>
        </svg:g>
        <svg:rect class="sc-line" x="1" y="7" [attr.width]="node.w - 2" [attr.height]="node.h - 8" [attr.rx]="tankR" fill="none"></svg:rect>
        <svg:rect class="sc-cap" [attr.x]="node.w / 2 - 14" y="1" width="28" height="7" rx="2"></svg:rect>
        <svg:line *ngFor="let t of ticks" class="sc-tick" [attr.x1]="node.w - 12" [attr.x2]="node.w - 5" [attr.y1]="t" [attr.y2]="t"></svg:line>
        <svg:text *ngIf="state?.level !== null && state?.level !== undefined" class="sc-pct" [attr.x]="node.w / 2" [attr.y]="node.h / 2 + 6">{{ pct }}%</svg:text>
      </ng-container>

      <!-- Bomba: rodete que gira -->
      <svg:g *ngSwitchCase="'pump'" [attr.transform]="scaleT" [class.sc-on]="state?.run" [class.sc-off]="state?.run === false">
        <svg:path class="sc-body" d="M24 88 L66 88 L60 76 L30 76 Z"></svg:path>
        <svg:rect class="sc-body" x="40" y="10" width="50" height="16" rx="2"></svg:rect>
        <svg:rect class="sc-body" x="0" y="44" width="16" height="16" rx="2"></svg:rect>
        <svg:circle class="sc-body sc-run-fill" cx="45" cy="52" r="34"></svg:circle>
        <svg:g class="sc-rotor" [class.sc-spin]="state?.run" [style.animation-duration]="spin">
          <svg:path class="sc-blade" d="M45 52 C47 40 55 33 62 33 M45 52 C56 56 60 66 57 73 M45 52 C34 58 26 54 22 47"></svg:path>
          <svg:circle class="sc-hub" cx="45" cy="52" r="6"></svg:circle>
        </svg:g>
      </svg:g>

      <!-- Válvula: abierta (acento) / cerrada (rojo) -->
      <svg:g *ngSwitchCase="'valve'" [attr.transform]="scaleT">
        <svg:line class="sc-line" x1="35" y1="47.6" x2="35" y2="20"></svg:line>
        <svg:rect class="sc-body" x="21" y="8" width="28" height="13" rx="3"></svg:rect>
        <svg:path class="sc-valve" [attr.fill]="valveFill" d="M4 31 L35 47.6 L4 64 Z M66 31 L35 47.6 L66 64 Z"></svg:path>
        <svg:circle class="sc-hub" cx="35" cy="47.6" r="3.5"></svg:circle>
      </svg:g>

      <!-- Motor: ventilador que gira según velocidad -->
      <svg:g *ngSwitchCase="'motor'" [attr.transform]="scaleT" [class.sc-on]="state?.run" [class.sc-off]="state?.run === false">
        <svg:rect class="sc-body" x="36" y="62" width="58" height="9" rx="2"></svg:rect>
        <svg:rect class="sc-body" x="54" y="4" width="22" height="11" rx="2"></svg:rect>
        <svg:rect class="sc-body" x="99" y="33" width="19" height="10" rx="2"></svg:rect>
        <svg:rect class="sc-body sc-run-fill" x="28" y="14" width="72" height="48" rx="8"></svg:rect>
        <svg:line *ngFor="let x of fins" class="sc-fin" [attr.x1]="x" [attr.x2]="x" y1="20" y2="56"></svg:line>
        <svg:circle class="sc-body" cx="18" cy="38" r="17"></svg:circle>
        <svg:g class="sc-rotor" [class.sc-spin]="state?.run" [style.animation-duration]="spin">
          <svg:path class="sc-blade" d="M18 38 L18 25 M18 38 L29 44.5 M18 38 L7 44.5"></svg:path>
          <svg:circle class="sc-hub" cx="18" cy="38" r="4"></svg:circle>
        </svg:g>
        <svg:circle class="sc-dot" cx="92" cy="22" r="3.5"></svg:circle>
      </svg:g>

      <!-- Valor: tarjeta con etiqueta y número -->
      <ng-container *ngSwitchCase="'value'">
        <svg:rect class="sc-body" x="0.75" y="0.75" [attr.width]="node.w - 1.5" [attr.height]="node.h - 1.5" rx="10"></svg:rect>
        <svg:rect x="0.75" y="10" width="4" [attr.height]="node.h - 20" rx="2" [attr.fill]="state?.alarm ? '#ef4444' : accent"></svg:rect>
        <svg:text class="sc-small" x="14" y="19">{{ node.label || 'Valor' }}</svg:text>
        <svg:text class="sc-big" x="14" [attr.y]="node.h - 13" [attr.font-size]="bigSize" [class.sc-alarm-text]="state?.alarm"
          [attr.fill]="state?.alarm ? null : accent">{{ state?.text || '—' }}</svg:text>
      </ng-container>

      <!-- Indicador LED -->
      <svg:g *ngSwitchCase="'led'" [attr.transform]="scaleT">
        <svg:circle class="sc-body" cx="20" cy="20" r="18"></svg:circle>
        <svg:circle cx="20" cy="20" r="12" class="sc-led" [class.sc-blink]="state?.alarm"
          [style.fill]="state?.alarm ? '#ef4444' : state?.run ? accent : null"
          [style.filter]="state?.alarm || state?.run ? 'drop-shadow(0 0 5px ' + (state?.alarm ? '#ef4444' : accent) + ')' : null"></svg:circle>
        <svg:circle cx="16" cy="15" r="3.5" fill="#fff" opacity=".35"></svg:circle>
      </svg:g>

      <!-- Texto libre -->
      <svg:text *ngSwitchCase="'text'" class="sc-label-text" x="0" [attr.y]="node.h / 2" [attr.font-size]="textSize" [style.fill]="node.color || null">{{ node.label || 'Texto' }}</svg:text>
    </ng-container>

    <!-- Alarma: marco rojo que parpadea -->
    <svg:rect *ngIf="state?.alarm && node.kind !== 'value' && node.kind !== 'led'" class="sc-alarm sc-blink"
      x="-5" y="-5" [attr.width]="node.w + 10" [attr.height]="node.h + 10" rx="12"></svg:rect>
  `,
  styles: [`
    :host { color: inherit; }
    .sc-body { fill: var(--sc-body); stroke: var(--sc-line); stroke-width: 1.6; }
    .sc-line { stroke: var(--sc-line); stroke-width: 1.6; }
    .sc-cap { fill: var(--sc-line); }
    .sc-tick { stroke: var(--sc-line); stroke-width: 1.2; opacity: .6; }
    .sc-fin { stroke: var(--sc-line); stroke-width: 1; opacity: .45; }
    .sc-pct { font-size: 15px; font-weight: 700; text-anchor: middle; fill: currentColor;
    }
    .sc-liquid { transition: transform .8s ease; }
    .sc-wave { animation: sc-wave 2.4s linear infinite; }
    @keyframes sc-wave { to { transform: translateX(-40px); } }
    .sc-blade { fill: none; stroke: var(--sc-line); stroke-width: 4; stroke-linecap: round; }
    .sc-hub { fill: var(--sc-line); }
    .sc-rotor { transform-box: fill-box; transform-origin: center; }
    .sc-spin { animation: sc-spin 1s linear infinite; }
    @keyframes sc-spin { to { transform: rotate(360deg); } }
    .sc-on .sc-run-fill { stroke: var(--sc-accent); fill: color-mix(in srgb, var(--sc-accent) 16%, transparent); }
    .sc-on .sc-blade, .sc-on .sc-hub { stroke: var(--sc-accent); }
    .sc-on .sc-hub { fill: var(--sc-accent); }
    .sc-dot { fill: var(--sc-muted); }
    .sc-on .sc-dot { fill: var(--sc-accent); }
    .sc-off .sc-dot { fill: #ef4444; }
    .sc-valve { stroke: var(--sc-line); stroke-width: 1.6; stroke-linejoin: round; transition: fill .3s; }
    .sc-small { font-size: 11px; fill: var(--sc-muted); }
    .sc-big { font-weight: 700; font-variant-numeric: tabular-nums; }
    .sc-alarm-text { fill: #ef4444; }
    .sc-led { fill: var(--sc-muted); transition: fill .3s; }
    .sc-label-text { fill: currentColor; font-weight: 600; dominant-baseline: middle; }
    .sc-alarm { fill: none; stroke: #ef4444; stroke-width: 2.5; stroke-dasharray: 6 4; }
    .sc-blink { animation: sc-blink 1s ease-in-out infinite; }
    @keyframes sc-blink { 50% { opacity: .25; } }
    @media (prefers-reduced-motion: reduce) { .sc-wave, .sc-spin, .sc-blink { animation: none; } .sc-liquid { transition: none; } }
  `],
  host: { '[style.--sc-accent]': 'accent' },
})
export class ScadaSymbolComponent {
  @Input({ required: true }) node!: ScadaNode;
  @Input() state: NodeState | null = null;

  readonly clipId = 'scclip' + ++seq;
  readonly fins = [40, 48, 56, 64, 72, 80, 88];

  get def() { return symbolDef(this.node.kind); }
  get accent() { return this.node.color || this.def.color; }
  /** Símbolos que no se estiran: escala uniforme desde su tamaño base. */
  get scaleT() { return `scale(${this.node.w / this.def.w} ${this.node.h / this.def.h})`; }
  get spin() { return spinDuration(this.state?.speed ?? null) + 's'; }

  // tanque
  get tankR() { return Math.min(18, this.node.w * 0.18); }
  get level() { return this.state?.level ?? 0; }
  get pct() { return Math.round(this.level * 100); }
  get liquidY() { return 9 + (1 - this.level) * (this.node.h - 12) - 4; }
  get ticks() { const h = this.node.h; return [0.25, 0.5, 0.75].map(r => Math.round(9 + r * (h - 12))); }
  get wave() {
    let d = 'M-40 4';
    for (let x = -40, i = 0; x < this.node.w + 40; x += 20, i++) d += ` q10 ${i % 2 ? 4 : -4} 20 0`;
    return d + ` V8 H-40 Z`;
  }

  // válvula
  get valveFill() {
    const o = this.state?.open;
    return o === true ? this.accent : o === false ? '#ef4444' : 'var(--sc-body)';
  }

  // valor / texto
  /** El número cabe en el ancho: ~0.6 em por carácter. */
  get bigSize() {
    const chars = Math.max(4, (this.state?.text || '—').length);
    return Math.max(10, Math.min(this.node.h * 0.42, (this.node.w - 24) / (chars * 0.6), 30));
  }
  get textSize() { return Math.max(10, Math.min(this.node.h * 0.62, 28)); }
}
