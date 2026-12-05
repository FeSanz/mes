import { ChangeDetectionStrategy, Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetPreset } from '../widget-types';
import { HEAT_PALETTES, normRules, paletteColor, ruleColor } from '../heatgrid/heatgrid';

/**
 * Miniatura de una plantilla de widget (2026-12-04): dibujo simple en SVG (72 × 52) según `preset.thumb`.
 * Usa `currentColor` para el trazo y el color primario de la app para el valor.
 */
@Component({
  selector: 'app-preset-thumb',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 72 52" [ngSwitch]="preset.thumb" aria-hidden="true">
      <defs><linearGradient id="bnr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e3a8a"></stop><stop offset="1" stop-color="#0ea5e9"></stop></linearGradient></defs>
      <!-- relojes -->
      <g *ngSwitchCase="'clock-digital'">
        <text x="36" y="27" text-anchor="middle" font-size="17" font-weight="800" fill="currentColor">12:45</text>
        <rect x="18" y="34" width="36" height="4" rx="2" class="mut"></rect>
      </g>
      <text *ngSwitchCase="'clock-number'" x="36" y="34" text-anchor="middle" font-size="22" font-weight="800" fill="currentColor">12:45</text>
      <g *ngSwitchCase="'clock-analog'">
        <ng-container *ngTemplateOutlet="face; context: { cy: 26, r: 21 }"></ng-container>
      </g>
      <g *ngSwitchCase="'clock-analog-date'">
        <ng-container *ngTemplateOutlet="face; context: { cy: 21, r: 17 }"></ng-container>
        <rect x="20" y="43" width="32" height="4" rx="2" class="mut"></rect>
      </g>
      <g *ngSwitchCase="'clock-date'">
        <text x="36" y="24" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Jueves</text>
        <text x="36" y="38" text-anchor="middle" font-size="9" class="mut-t">4 de diciembre</text>
      </g>

      <!-- gauges -->
      <g *ngSwitchCase="'gauge-arc'">
        <path d="M14 40 A22 22 0 1 1 58 40" fill="none" class="trk" stroke-width="7" stroke-linecap="round"></path>
        <path d="M14 40 A22 22 0 0 1 48 20" fill="none" class="val" stroke-width="7" stroke-linecap="round"></path>
        <text x="36" y="40" text-anchor="middle" font-size="11" font-weight="800" fill="currentColor">68</text>
      </g>
      <g *ngSwitchCase="'gauge-needle'">
        <path d="M14 40 A22 22 0 1 1 58 40" fill="none" class="trk" stroke-width="4"></path>
        <line x1="36" y1="34" x2="50" y2="18" class="val" stroke-width="2.5" stroke-linecap="round"></line>
        <circle cx="36" cy="34" r="3.5" fill="currentColor"></circle>
        <text x="36" y="49" text-anchor="middle" font-size="9" font-weight="800" fill="currentColor">68</text>
      </g>
      <g *ngSwitchCase="'gauge-dial'">
        <circle cx="36" cy="26" r="23" fill="#9ca3af"></circle>
        <circle cx="36" cy="26" r="20" fill="#f3f4f6"></circle>
        <path d="M22 37 A17 17 0 0 1 50 37" fill="none" stroke="#22c55e" stroke-width="2.5" transform="rotate(-40 36 26)"></path>
        <path d="M44 14 A17 17 0 0 1 52 30" fill="none" stroke="#ef4444" stroke-width="2.5"></path>
        <line x1="36" y1="26" x2="46" y2="13" stroke="#dc2626" stroke-width="1.8" stroke-linecap="round"></line>
        <circle cx="36" cy="26" r="2.5" fill="#374151"></circle>
        <rect x="27" y="35" width="18" height="6" rx="1" fill="#0b1220"></rect>
      </g>

      <!-- termómetros -->
      <g *ngSwitchCase="'thermo-tube'">
        <path d="M21 36 V9 A4 4 0 0 1 29 9 V36 A8 8 0 1 1 21 36 Z" fill="none" class="glass" stroke-width="1.4"></path>
        <path d="M23 38 V20 A2 2 0 0 1 27 20 V38 A6 6 0 1 1 23 38 Z" fill="#ef4444"></path>
        <text x="52" y="30" text-anchor="middle" font-size="12" font-weight="800" fill="#ef4444">24°</text>
      </g>
      <g *ngSwitchCase="'thermo-flat'">
        <rect x="20" y="6" width="9" height="40" rx="4.5" class="trk-f"></rect>
        <rect x="20" y="20" width="9" height="26" rx="4.5" class="val-f"></rect>
        <text x="50" y="31" text-anchor="middle" font-size="14" font-weight="800" fill="currentColor">24°</text>
      </g>

      <!-- tanques -->
      <g *ngSwitchCase="'tank-cylinder'">
        <path d="M16 10 V42 A12 3 0 0 0 40 42 V10" fill="none" class="glass" stroke-width="1.4"></path>
        <path d="M16 24 V42 A12 3 0 0 0 40 42 V24 Z" fill="#2563eb"></path>
        <ellipse cx="28" cy="24" rx="12" ry="3" fill="#60a5fa"></ellipse>
        <ellipse cx="28" cy="10" rx="12" ry="3" fill="#9ca3af"></ellipse>
        <text x="56" y="30" text-anchor="middle" font-size="10" font-weight="800" fill="currentColor">65%</text>
      </g>
      <g *ngSwitchCase="'tank-flat'">
        <rect x="12" y="6" width="24" height="40" rx="4" class="trk-f"></rect>
        <path d="M12 22 q3 -2 6 0 t6 0 t6 0 t6 0 V42 a4 4 0 0 1 -4 4 H16 a4 4 0 0 1 -4 -4 Z" class="val-f"></path>
        <text x="55" y="30" text-anchor="middle" font-size="12" font-weight="800" fill="currentColor">650</text>
      </g>
      <g *ngSwitchCase="'tank-round'">
        <circle cx="36" cy="26" r="20" class="trk-f"></circle>
        <path d="M16 28 q5 -3 10 0 t10 0 t10 0 t10 0 A20 20 0 0 1 16 28 Z" class="val-f"></path>
        <circle cx="36" cy="26" r="23" fill="none" class="val" stroke-width="1.5"></circle>
        <text x="36" y="30" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">65%</text>
      </g>
      <g *ngSwitchCase="'tank-sphere'">
        <path d="M22 40 L20 48 H36 L34 40 Z" fill="#9ca3af"></path>
        <circle cx="28" cy="23" r="19" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-opacity=".45" stroke-width="1.2"></circle>
        <path d="M9.5 27 A19 19 0 0 0 46.5 27 Z" fill="#2563eb"></path>
        <ellipse cx="28" cy="27" rx="18.5" ry="3" fill="#60a5fa"></ellipse>
        <ellipse cx="21" cy="14" rx="6" ry="3.5" fill="#fff" fill-opacity=".5" transform="rotate(-30 21 14)"></ellipse>
        <text x="60" y="28" text-anchor="middle" font-size="9" font-weight="800" fill="currentColor">65%</text>
      </g>
      <g *ngSwitchCase="'tank-bar'">
        <rect x="18" y="6" width="12" height="40" rx="6" class="trk-f"></rect>
        <rect x="18" y="20" width="12" height="26" rx="6" class="val-f"></rect>
        <text x="50" y="30" text-anchor="middle" font-size="12" font-weight="800" fill="currentColor">65%</text>
      </g>

      <!-- texto -->
      <g *ngSwitchCase="'text-plain'">
        <rect x="10" y="9" width="30" height="5" rx="2" fill="currentColor"></rect>
        <rect *ngFor="let y of [20, 28, 36]" x="10" [attr.y]="y" [attr.width]="y === 36 ? 34 : 50" height="3.5" rx="1.75" class="mut"></rect>
      </g>
      <g *ngSwitchCase="'text-notice'">
        <rect x="6" y="6" width="60" height="40" rx="4" fill="#f59e0b" fill-opacity=".15"></rect>
        <rect x="6" y="6" width="3.5" height="40" fill="#f59e0b"></rect>
        <text x="14" y="18" font-size="9" font-weight="800" fill="#d97706">⚠ Aviso</text>
        <rect *ngFor="let y of [25, 33]" x="14" [attr.y]="y" width="44" height="3.5" rx="1.75" class="mut"></rect>
      </g>
      <g *ngSwitchCase="'text-highlight'">
        <rect x="10" y="8" width="34" height="5" rx="2" class="val-f"></rect>
        <rect x="10" y="16" width="52" height="1.5" class="val-f"></rect>
        <g *ngFor="let y of [25, 33, 41]"><circle cx="12" [attr.cy]="y + 1.7" r="1.8" class="val-f"></circle>
          <rect x="17" [attr.y]="y" width="40" height="3.5" rx="1.75" class="mut"></rect></g>
      </g>
      <g *ngSwitchCase="'text-check'">
        <g *ngFor="let y of [10, 22, 34]"><circle cx="14" [attr.cy]="y + 4" r="4.5" fill="#22c55e"></circle>
          <path [attr.d]="'M11.8 ' + (y + 4) + ' l1.6 1.6 l3 -3.2'" stroke="#fff" stroke-width="1.4" fill="none"></path>
          <rect x="23" [attr.y]="y + 2.2" width="38" height="3.5" rx="1.75" class="mut"></rect></g>
      </g>
      <g *ngSwitchCase="'text-steps'">
        <g *ngFor="let y of [10, 22, 34]; let i = index"><circle cx="14" [attr.cy]="y + 4" r="5" class="val-f"></circle>
          <text x="14" [attr.y]="y + 7" text-anchor="middle" font-size="7" font-weight="800" fill="#fff">{{ i + 1 }}</text>
          <rect x="23" [attr.y]="y + 2.2" width="38" height="3.5" rx="1.75" class="mut"></rect></g>
      </g>
      <g *ngSwitchCase="'text-board'">
        <rect x="4" y="4" width="64" height="44" rx="3" fill="#8b5a2b"></rect>
        <rect x="8" y="8" width="56" height="36" rx="2" fill="#24402f"></rect>
        <text x="14" y="21" font-size="9" font-weight="700" fill="#fde68a" font-family="'Segoe Print', cursive">Turno A</text>
        <rect *ngFor="let y of [27, 34]" x="14" [attr.y]="y" width="40" height="2.5" rx="1.25" fill="#f1f5f0" fill-opacity=".7"></rect>
      </g>

      <!-- banner -->
      <g *ngSwitchCase="'banner-classic'">
        <rect x="4" y="12" width="64" height="28" rx="4" fill="url(#bnr)"></rect>
        <rect x="10" y="20" width="30" height="5" rx="2" fill="#fff"></rect><rect x="10" y="29" width="22" height="3" rx="1.5" fill="#fff" fill-opacity=".75"></rect>
      </g>
      <g *ngSwitchCase="'banner-center'">
        <rect x="4" y="12" width="64" height="28" rx="4" fill="url(#bnr)"></rect>
        <rect x="18" y="19" width="36" height="6" rx="2" fill="#fff"></rect><rect x="24" y="30" width="24" height="2.5" rx="1.25" fill="#fff" fill-opacity=".75"></rect>
      </g>
      <g *ngSwitchCase="'banner-accent'">
        <rect x="4" y="12" width="64" height="28" rx="4" fill="url(#bnr)"></rect>
        <rect x="4" y="12" width="3.5" height="28" fill="#fff" fill-opacity=".85"></rect>
        <path d="M30 40 L48 12 H52 L34 40 Z M44 40 L62 12 H66 L48 40 Z" fill="#fff" fill-opacity=".1"></path>
        <rect x="13" y="20" width="28" height="5" rx="2" fill="#fff"></rect><rect x="13" y="29" width="20" height="3" rx="1.5" fill="#fff" fill-opacity=".75"></rect>
      </g>
      <g *ngSwitchCase="'banner-modern'">
        <clipPath id="bnm"><rect x="4" y="12" width="64" height="28" rx="4"></rect></clipPath>
        <g clip-path="url(#bnm)"><rect x="4" y="12" width="64" height="28" fill="url(#bnr)"></rect>
          <circle cx="64" cy="10" r="16" fill="#fff" fill-opacity=".15"></circle><circle cx="48" cy="44" r="10" fill="#fff" fill-opacity=".1"></circle></g>
        <rect x="10" y="20" width="30" height="5.5" rx="2" fill="#fff"></rect><rect x="10" y="29" width="22" height="3" rx="1.5" fill="#fff" fill-opacity=".75"></rect>
      </g>
      <g *ngSwitchCase="'banner-minimal'">
        <rect x="8" y="17" width="34" height="6" rx="2" fill="#0ea5e9"></rect>
        <rect x="8" y="26" width="12" height="2.5" rx="1.25" fill="#0ea5e9"></rect>
        <rect x="8" y="32" width="26" height="3" rx="1.5" class="mut"></rect>
      </g>

      <!-- separador -->
      <g *ngSwitchCase="'sep-line'"><rect x="4" y="25" width="18" height="2" class="mut"></rect><rect x="50" y="25" width="18" height="2" class="mut"></rect>
        <text x="36" y="29" text-anchor="middle" font-size="7.5" font-weight="800" class="mut-t">SECCIÓN</text></g>
      <g *ngSwitchCase="'sep-fade'"><defs><linearGradient id="sfl"><stop offset="0" stop-color="#2563eb" stop-opacity="0"></stop><stop offset="1" stop-color="#2563eb"></stop></linearGradient>
        <linearGradient id="sfr"><stop offset="0" stop-color="#2563eb"></stop><stop offset="1" stop-color="#2563eb" stop-opacity="0"></stop></linearGradient></defs>
        <rect x="2" y="25" width="20" height="2" fill="url(#sfl)"></rect><rect x="50" y="25" width="20" height="2" fill="url(#sfr)"></rect>
        <text x="36" y="29" text-anchor="middle" font-size="7.5" font-weight="800" fill="#2563eb">SECCIÓN</text></g>
      <g *ngSwitchCase="'sep-pill'"><rect x="2" y="25.5" width="16" height="1" fill="#2563eb" fill-opacity=".6"></rect><rect x="54" y="25.5" width="16" height="1" fill="#2563eb" fill-opacity=".6"></rect>
        <rect x="18" y="19" width="36" height="14" rx="7" fill="#2563eb"></rect>
        <text x="36" y="28.5" text-anchor="middle" font-size="7" font-weight="800" fill="#fff">SECCIÓN</text></g>
      <g *ngSwitchCase="'sep-tab'"><text x="6" y="27" font-size="7.5" font-weight="800" fill="#2563eb">SECCIÓN</text>
        <rect x="4" y="30" width="38" height="2.5" fill="#2563eb"></rect><rect x="42" y="31" width="26" height="1" class="mut"></rect></g>
      <g *ngSwitchCase="'sep-band'"><rect x="4" y="17" width="64" height="18" rx="3" fill="#2563eb" fill-opacity=".15"></rect>
        <rect x="4" y="17" width="3.5" height="18" fill="#2563eb"></rect>
        <text x="12" y="29" font-size="7.5" font-weight="800" fill="#2563eb">SECCIÓN</text></g>
      <g *ngSwitchCase="'sep-title'"><rect x="6" y="20" width="7" height="7" rx="2" fill="#2563eb"></rect>
        <text x="17" y="27.5" font-size="10" font-weight="800" fill="currentColor">Sección</text></g>

      <!-- mapa de calor -->
      <!-- gráficas -->
      <g *ngSwitchCase="'chart-area-grad'">
        <defs><linearGradient id="cag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2563eb" stop-opacity=".6"></stop><stop offset="1" stop-color="#2563eb" stop-opacity="0"></stop></linearGradient></defs>
        <path d="M6 36 C16 20 22 30 32 22 S50 12 66 18 V46 H6 Z" fill="url(#cag)"></path><path d="M6 36 C16 20 22 30 32 22 S50 12 66 18" fill="none" class="val" stroke-width="2"></path>
      </g>
      <g *ngSwitchCase="'chart-area'">
        <path d="M6 36 C16 20 22 30 32 22 S50 12 66 18 V46 H6 Z" class="val-f" fill-opacity=".28"></path><path d="M6 36 C16 20 22 30 32 22 S50 12 66 18" fill="none" class="val" stroke-width="2"></path>
      </g>
      <path *ngSwitchCase="'chart-line'" d="M6 36 C16 20 22 30 32 22 S50 12 66 18" fill="none" class="val" stroke-width="2" stroke-linecap="round"></path>
      <path *ngSwitchCase="'chart-thick'" d="M6 36 C16 20 22 30 32 22 S50 12 66 18" fill="none" class="val" stroke-width="4.5" stroke-linecap="round"></path>
      <path *ngSwitchCase="'chart-dash'" d="M6 36 C16 20 22 30 32 22 S50 12 66 18" fill="none" class="val" stroke-width="2" stroke-dasharray="5 4"></path>
      <path *ngSwitchCase="'chart-straight'" d="M6 36 L20 22 L32 30 L46 14 L66 20" fill="none" class="val" stroke-width="2" stroke-linejoin="round"></path>
      <path *ngSwitchCase="'chart-step'" d="M6 36 H20 V22 H32 V30 H46 V14 H66" fill="none" class="val" stroke-width="2"></path>
      <g *ngSwitchCase="'chart-dots'">
        <path d="M6 36 L20 22 L32 30 L46 14 L66 20" fill="none" class="val" stroke-width="1.6"></path>
        <circle *ngFor="let d of [[6,36],[20,22],[32,30],[46,14],[66,20]]" [attr.cx]="d[0]" [attr.cy]="d[1]" r="2.8" class="val-f"></circle>
      </g>
      <g *ngSwitchCase="'chart-bars'">
        <rect *ngFor="let b of [[8,22],[19,12],[30,28],[41,8],[52,18]]" [attr.x]="b[0]" [attr.y]="b[1] + 2" width="8" [attr.height]="44 - b[1]" rx="1.5" class="val-f"></rect>
      </g>
      <g *ngSwitchCase="'chart-bars-grad'">
        <defs><linearGradient id="cbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2563eb"></stop><stop offset="1" stop-color="#2563eb" stop-opacity=".35"></stop></linearGradient></defs>
        <rect *ngFor="let b of [[8,22],[19,12],[30,28],[41,8],[52,18]]" [attr.x]="b[0]" [attr.y]="b[1] + 2" width="8" [attr.height]="44 - b[1]" rx="1.5" fill="url(#cbg)"></rect>
      </g>
      <g *ngSwitchCase="'heat'">
        <rect *ngFor="let c of cells" [attr.x]="c.x" [attr.y]="c.y" width="9" height="9" rx="1.5" [attr.fill]="c.color"></rect>
      </g>
    </svg>

    <ng-template #face let-cy="cy" let-r="r">
      <svg:circle cx="36" [attr.cy]="cy" [attr.r]="r" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.5"></svg:circle>
      <svg:line x1="36" [attr.y1]="cy" x2="36" [attr.y2]="cy - r * 0.75" stroke="currentColor" stroke-width="2" stroke-linecap="round"></svg:line>
      <svg:line x1="36" [attr.y1]="cy" [attr.x2]="36 + r * 0.45" [attr.y2]="cy + r * 0.2" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"></svg:line>
      <svg:circle cx="36" [attr.cy]="cy" r="2" fill="currentColor"></svg:circle>
    </ng-template>
  `,
  styles: [`
    :host { display: block; width: 72px; height: 52px; color: var(--ion-text-color, #1f2328); }
    svg { width: 100%; height: 100%; display: block; font-family: inherit; }
    .mut { fill: currentColor; opacity: .3; }
    .mut-t { fill: currentColor; opacity: .6; }
    .trk { stroke: currentColor; stroke-opacity: .18; }
    .trk-f { fill: currentColor; fill-opacity: .14; }
    .val { stroke: var(--ion-color-primary, #3880ff); }
    .val-f { fill: var(--ion-color-primary, #3880ff); }
    .glass { stroke: currentColor; stroke-opacity: .55; }
  `],
})
export class PresetThumbComponent implements OnChanges {
  @Input({ required: true }) preset!: WidgetPreset;
  cells: { x: number; y: number; color: string }[] = [];

  ngOnChanges() {
    this.cells = [];
    if (this.preset?.thumb !== 'heat') return;
    const p = this.preset.params;
    const rules = p['colorMode'] === 'rules' ? normRules(p['rules']) : [];
    const stops = (HEAT_PALETTES[p['palette']] || HEAT_PALETTES['calor']).stops;
    const lo = rules.length ? rules[0].from : 0, hi = rules.length ? rules[rules.length - 1].to : 1;
    // patrón fijo "día × hora" con valores de 0 a 1
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const t = (Math.sin(col * 1.3 + row * 0.9) + 1) / 2 * 0.85 + (col / 6) * 0.15;
        const color = rules.length ? ruleColor(rules, lo + t * (hi - lo))! : paletteColor(stops, t);
        this.cells.push({ x: 6 + col * 10.5, y: 5 + row * 10.8, color });
      }
    }
  }
}
