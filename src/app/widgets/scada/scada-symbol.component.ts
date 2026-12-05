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

      <!-- Tolva / silo: cuerpo recto con cono; nivel de sólidos -->
      <ng-container *ngSwitchCase="'silo'">
        <svg:defs><svg:clipPath [attr.id]="clipId"><svg:path [attr.d]="siloD"></svg:path></svg:clipPath></svg:defs>
        <svg:path class="sc-body" [attr.d]="siloD"></svg:path>
        <svg:g [attr.clip-path]="'url(#' + clipId + ')'">
          <svg:rect class="sc-liquid" x="0" y="0" [attr.width]="node.w" [attr.height]="node.h" [attr.fill]="accent" opacity=".72"
            [style.transform]="'translateY(' + siloY + 'px)'"></svg:rect>
        </svg:g>
        <svg:path class="sc-line" [attr.d]="siloD" fill="none" stroke-linejoin="round"></svg:path>
        <svg:text *ngIf="state?.level !== null && state?.level !== undefined" class="sc-pct" [attr.x]="node.w / 2" [attr.y]="node.h * 0.36">{{ pct }}%</svg:text>
      </ng-container>

      <!-- Ventilador / soplador -->
      <svg:g *ngSwitchCase="'fan'" [attr.transform]="scaleT" [class.sc-on]="state?.run" [class.sc-off]="state?.run === false">
        <svg:rect class="sc-body" x="56" y="30" width="24" height="20" rx="2"></svg:rect>
        <svg:rect class="sc-body" x="0" y="32" width="12" height="16" rx="2"></svg:rect>
        <svg:circle class="sc-body sc-run-fill" cx="40" cy="40" r="32"></svg:circle>
        <svg:g class="sc-rotor" [class.sc-spin]="state?.run" [style.animation-duration]="spin">
          <svg:path class="sc-blade sc-blade-fill" d="M40 40 C36 26 44 16 52 18 C50 28 46 34 40 40 Z M40 40 C54 36 64 44 62 52 C52 50 46 46 40 40 Z M40 40 C44 54 36 64 28 62 C30 52 34 46 40 40 Z M40 40 C26 44 16 36 18 28 C28 30 34 34 40 40 Z"></svg:path>
          <svg:circle class="sc-hub" cx="40" cy="40" r="5"></svg:circle>
        </svg:g>
      </svg:g>

      <!-- Banda transportadora: se estira; la banda corre -->
      <svg:g *ngSwitchCase="'conveyor'" [class.sc-on]="state?.run" [class.sc-off]="state?.run === false">
        <svg:rect class="sc-body sc-run-fill" x="1" [attr.y]="node.h * 0.2" [attr.width]="node.w - 2" [attr.height]="node.h * 0.6" [attr.rx]="node.h * 0.3"></svg:rect>
        <svg:line class="sc-belt" [class.sc-belt-on]="state?.run" [style.animation-duration]="spin" [attr.x1]="node.h * 0.3" [attr.x2]="node.w - node.h * 0.3"
          [attr.y1]="node.h * 0.2" [attr.y2]="node.h * 0.2"></svg:line>
        <svg:circle *ngFor="let x of rollers" class="sc-hub" [attr.cx]="x" [attr.cy]="node.h / 2" [attr.r]="node.h * 0.14"></svg:circle>
        <svg:line class="sc-line" [attr.x1]="node.h * 0.5" [attr.x2]="node.h * 0.5" [attr.y1]="node.h * 0.8" [attr.y2]="node.h"></svg:line>
        <svg:line class="sc-line" [attr.x1]="node.w - node.h * 0.5" [attr.x2]="node.w - node.h * 0.5" [attr.y1]="node.h * 0.8" [attr.y2]="node.h"></svg:line>
      </svg:g>

      <!-- Unión de tuberías (T / cruz) -->
      <svg:circle *ngSwitchCase="'junction'" class="sc-hub" [attr.cx]="node.w / 2" [attr.cy]="node.h / 2" [attr.r]="node.w * 0.32" [style.fill]="node.color || null"></svg:circle>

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

      <!-- Compresor: carcasa con pistón/rodete y tanque inferior -->
      <svg:g *ngSwitchCase="'compressor'" [attr.transform]="scaleT" [class.sc-on]="state?.run" [class.sc-off]="state?.run === false">
        <svg:rect class="sc-body" x="0" y="37" width="16" height="16" rx="2"></svg:rect>
        <svg:rect class="sc-body" x="94" y="37" width="16" height="16" rx="2"></svg:rect>
        <svg:rect class="sc-body" x="20" y="62" width="70" height="22" rx="11"></svg:rect>
        <svg:line class="sc-line" x1="32" y1="84" x2="32" y2="90"></svg:line>
        <svg:line class="sc-line" x1="78" y1="84" x2="78" y2="90"></svg:line>
        <svg:path class="sc-body sc-run-fill" d="M14 20 L96 30 L96 60 L14 70 Z" stroke-linejoin="round"></svg:path>
        <svg:g class="sc-rotor" [class.sc-spin]="state?.run" [style.animation-duration]="spin">
          <svg:path class="sc-blade" d="M38 45 L38 31 M38 45 L50 52 M38 45 L26 52"></svg:path>
          <svg:circle class="sc-hub" cx="38" cy="45" r="4.5"></svg:circle>
        </svg:g>
        <svg:line *ngFor="let x of [62, 72, 82]" class="sc-fin" [attr.x1]="x" [attr.x2]="x" y1="33" y2="57"></svg:line>
        <svg:circle class="sc-dot" cx="88" cy="18" r="3.5"></svg:circle>
      </svg:g>

      <!-- Intercambiador de calor: carcasa con serpentín; el valor (temperatura) al centro -->
      <ng-container *ngSwitchCase="'exchanger'">
        <svg:rect class="sc-body" x="1" [attr.y]="node.h * 0.12" [attr.width]="node.w - 2" [attr.height]="node.h * 0.76" [attr.rx]="node.h * 0.38"></svg:rect>
        <svg:path class="sc-coil" [attr.d]="coilD" [attr.stroke]="state?.alarm ? '#ef4444' : accent"></svg:path>
        <svg:text *ngIf="state?.text" class="sc-pct" [attr.x]="node.w / 2" [attr.y]="node.h / 2 + 5" [attr.font-size]="exSize">{{ state?.text }}</svg:text>
      </ng-container>

      <!-- Medidor en línea: burbuja de instrumento con el valor -->
      <svg:g *ngSwitchCase="'meter'" [attr.transform]="scaleT">
        <svg:line class="sc-line" x1="0" y1="32" x2="64" y2="32"></svg:line>
        <svg:circle class="sc-body" cx="32" cy="32" r="26" [style.stroke]="state?.alarm ? '#ef4444' : accent" stroke-width="2.4"></svg:circle>
        <svg:text class="sc-meter" x="32" y="36" [attr.font-size]="meterSize" [class.sc-alarm-text]="state?.alarm">{{ state?.text || '—' }}</svg:text>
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
      <ng-container *ngSwitchCase="'value'" [ngSwitch]="node.look || ''">
        <!-- Solo número: sin caja, centrado -->
        <svg:text *ngSwitchCase="'plain'" class="sc-big sc-mid" [attr.x]="node.w / 2" [attr.y]="node.h / 2" [attr.font-size]="plainSize"
          [class.sc-alarm-text]="state?.alarm" [attr.fill]="state?.alarm ? null : accent">{{ state?.text || '—' }}</svg:text>
        <!-- Etiqueta: una línea «nombre  valor» -->
        <ng-container *ngSwitchCase="'chip'">
          <svg:rect class="sc-body" x="0.75" y="0.75" [attr.width]="node.w - 1.5" [attr.height]="node.h - 1.5" [attr.rx]="node.h / 2"
            [style.stroke]="state?.alarm ? '#ef4444' : null"></svg:rect>
          <svg:circle [attr.cx]="node.h / 2" [attr.cy]="node.h / 2" [attr.r]="node.h * 0.16" [attr.fill]="state?.alarm ? '#ef4444' : accent"></svg:circle>
          <svg:text class="sc-small sc-vmid" [attr.x]="node.h * 0.85" [attr.y]="node.h / 2" [attr.font-size]="chipSize * 0.8">{{ node.label || 'Valor' }}</svg:text>
          <svg:text class="sc-big sc-vmid sc-end" [attr.x]="node.w - node.h * 0.4" [attr.y]="node.h / 2" [attr.font-size]="chipSize"
            [class.sc-alarm-text]="state?.alarm" [attr.fill]="state?.alarm ? null : accent">{{ state?.text || '—' }}</svg:text>
        </ng-container>
        <ng-container *ngSwitchDefault>
          <svg:rect class="sc-body" x="0.75" y="0.75" [attr.width]="node.w - 1.5" [attr.height]="node.h - 1.5" rx="10"></svg:rect>
          <svg:rect x="0.75" y="10" width="4" [attr.height]="node.h - 20" rx="2" [attr.fill]="state?.alarm ? '#ef4444' : accent"></svg:rect>
          <svg:text class="sc-small" x="14" y="19">{{ node.label || 'Valor' }}</svg:text>
          <svg:text class="sc-big" x="14" [attr.y]="node.h - 13" [attr.font-size]="bigSize" [class.sc-alarm-text]="state?.alarm"
            [attr.fill]="state?.alarm ? null : accent">{{ state?.text || '—' }}</svg:text>
        </ng-container>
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
    <svg:rect *ngIf="state?.alarm && node.kind !== 'value' && node.kind !== 'meter' && node.kind !== 'led' && node.kind !== 'junction'" class="sc-alarm sc-blink"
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
    .sc-blade-fill { fill: var(--sc-line); stroke-width: 1; stroke-linejoin: round; }
    .sc-on .sc-blade-fill { fill: var(--sc-accent); }
    .sc-belt { stroke: var(--sc-line); stroke-width: 3; stroke-dasharray: 10 8; stroke-linecap: round; }
    .sc-on .sc-belt { stroke: var(--sc-accent); }
    .sc-belt-on { animation: sc-belt 1s linear infinite; }
    @keyframes sc-belt { to { stroke-dashoffset: -18; } }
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
    .sc-mid { text-anchor: middle; dominant-baseline: central; }
    .sc-vmid { dominant-baseline: central; }
    .sc-end { text-anchor: end; }
    .sc-meter { text-anchor: middle; font-weight: 700; fill: currentColor; font-variant-numeric: tabular-nums; }
    .sc-coil { fill: none; stroke-width: 3; stroke-linejoin: round; stroke-linecap: round; opacity: .85; }
    .sc-led { fill: var(--sc-muted); transition: fill .3s; }
    .sc-label-text { fill: currentColor; font-weight: 600; dominant-baseline: middle; }
    .sc-alarm { fill: none; stroke: #ef4444; stroke-width: 2.5; stroke-dasharray: 6 4; }
    .sc-blink { animation: sc-blink 1s ease-in-out infinite; }
    @keyframes sc-blink { 50% { opacity: .25; } }
    @media (prefers-reduced-motion: reduce) { .sc-wave, .sc-spin, .sc-blink, .sc-belt-on { animation: none; } .sc-liquid { transition: none; } }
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

  // tolva: recta hasta el 58 % y cono hasta la boca de descarga
  get siloD() {
    const w = this.node.w, h = this.node.h, k = Math.round(h * 0.58), a = Math.round(w * 0.38), b = Math.round(w * 0.62);
    return `M1 1 H${w - 1} V${k} L${b} ${h - 1} H${a} L1 ${k} Z`;
  }
  get siloY() { return 1 + (1 - this.level) * (this.node.h - 2); }
  // banda: rodillos repartidos
  get rollers() {
    const w = this.node.w, r = this.node.h * 0.3, n = Math.max(2, Math.min(9, Math.round(w / 55)));
    return Array.from({ length: n }, (_, i) => Math.round(r + (i * (w - 2 * r)) / (n - 1)));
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
  /** «Solo número»: lo más grande que quepa. */
  get plainSize() {
    const chars = Math.max(3, (this.state?.text || '—').length);
    return Math.max(10, Math.min(this.node.h * 0.8, (this.node.w - 6) / (chars * 0.6), 96));
  }
  get chipSize() { return Math.max(9, Math.min(this.node.h * 0.48, 22)); }
  // medidor: el texto cabe en la burbuja (base 64)
  get meterSize() { const chars = Math.max(3, (this.state?.text || '—').length); return Math.max(7, Math.min(15, 44 / (chars * 0.6))); }
  // intercambiador: serpentín en zigzag dentro de la carcasa
  get coilD() {
    const w = this.node.w, h = this.node.h, x0 = h * 0.42, x1 = w - h * 0.42, top = h * 0.3, bot = h * 0.7;
    const n = Math.max(4, Math.min(14, Math.round((x1 - x0) / 14))), step = (x1 - x0) / n;
    let d = `M${x0.toFixed(1)} ${(h / 2).toFixed(1)}`;
    for (let i = 0; i < n; i++) d += ` L${(x0 + step * (i + 0.5)).toFixed(1)} ${(i % 2 ? bot : top).toFixed(1)}`;
    return d + ` L${x1.toFixed(1)} ${(h / 2).toFixed(1)}`;
  }
  get exSize() { return Math.max(10, Math.min(this.node.h * 0.26, 18)); }
  get textSize() { return Math.max(10, Math.min(this.node.h * 0.62, 28)); }
}
