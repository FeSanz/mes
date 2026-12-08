import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GRID_COLUMNS, resolveLayouts } from 'src/app/widgets/widget-layout';
import { getWidgetDefinition } from 'src/app/widgets/widget-registry';

/** Lo que devuelve GET dashboardsGroup/previews por tablero. */
export interface DashPreview {
  id: number;
  style?: { pageBg?: string; bg?: string; radius?: number; textColor?: string; pageAccent?: string } | null;
  sections: number;
  total: number;
  widgets: { t: string | null; x?: number; y?: number; w?: number; h?: number; c?: number; i?: number; bg?: string }[];
}

interface Shape { x: number; y: number; w: number; h: number; fill: string; ink: string; glyph: string; strong?: boolean }

const COL = 100, ROW = 30, GAP = 7, VW = GRID_COLUMNS * COL, VH = 720;

/**
 * Vista previa de un tablero (2026-12-07): esquema del acomodo real (posición, tamaño y tipo de cada widget)
 * con los colores del tablero. Es un SVG estático: no pide datos de sensores ni monta widgets.
 */
@Component({
  selector: 'app-dash-thumb',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="'0 0 ' + vw + ' ' + vh" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
      <rect x="0" y="0" [attr.width]="vw" [attr.height]="vh" [attr.fill]="page"></rect>
      <g *ngFor="let s of shapes">
        <rect [attr.x]="s.x" [attr.y]="s.y" [attr.width]="s.w" [attr.height]="s.h" [attr.rx]="radius" [attr.fill]="s.fill"
          class="th-card" [class.th-flat]="s.strong"></rect>
        <path [attr.d]="s.glyph" [attr.stroke]="s.ink" [attr.fill]="'none'" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity=".85"></path>
      </g>
      <!-- Tablero vacío (2026-12-07): esqueleto punteado de un tablero, con un «+» y el aviso al centro -->
      <g *ngIf="!shapes.length" class="th-empty" [class.th-on-light]="emptyTone === 'light'" [class.th-on-dark]="emptyTone === 'dark'">
        <rect x="40" y="36" width="1120" height="84" rx="16" class="th-ghost"></rect>
        <rect x="40" y="148" width="350" height="190" rx="16" class="th-ghost"></rect>
        <rect x="425" y="148" width="350" height="190" rx="16" class="th-ghost"></rect>
        <rect x="810" y="148" width="350" height="190" rx="16" class="th-ghost"></rect>
        <rect x="40" y="366" width="735" height="300" rx="16" class="th-ghost"></rect>
        <rect x="810" y="366" width="350" height="300" rx="16" class="th-ghost"></rect>
        <rect x="330" y="250" width="540" height="300" rx="36" class="th-plate"></rect>
        <circle cx="600" cy="340" r="54" class="th-plus-bg"></circle>
        <path d="M600 314 V366 M574 340 H626" class="th-plus"></path>
        <text x="600" y="452" text-anchor="middle" class="th-title">Aún sin widgets</text>
        <text x="600" y="504" text-anchor="middle" class="th-sub">Ábrelo para agregar el primero</text>
      </g>
    </svg>
  `,
  styles: [`
    :host { display: block; width: 100%; height: 100%; }
    svg { display: block; width: 100%; height: 100%; }
    .th-card { stroke: rgba(128, 128, 128, .18); stroke-width: 2; }
    .th-flat { stroke: none; }
    .th-ghost { fill: rgba(128, 128, 128, .05); stroke: rgba(128, 128, 128, .32); stroke-width: 3; stroke-dasharray: 14 12; }
    .th-plate { fill: var(--ion-background-color, #fff); stroke: rgba(128, 128, 128, .22); stroke-width: 2; filter: drop-shadow(0 6px 14px rgba(15, 23, 42, .12)); }
    /* Tablero con fondo propio: los colores siguen a ese fondo, no al tema de la app */
    .th-on-light .th-plate { fill: #ffffff; }
    .th-on-light .th-title { fill: #1f2937; }
    .th-on-light .th-sub { fill: #64748b; }
    .th-on-dark .th-plate { fill: #1e293b; stroke: rgba(255, 255, 255, .14); }
    .th-on-dark .th-title { fill: #f1f5f9; }
    .th-on-dark .th-sub { fill: #94a3b8; }
    .th-plus-bg { fill: rgba(var(--ion-color-primary-rgb, 37, 99, 235), .12); }
    .th-plus { stroke: var(--ion-color-primary, #2563eb); stroke-width: 9; stroke-linecap: round; fill: none; }
    .th-title { font: 700 40px system-ui, sans-serif; fill: var(--ion-text-color, #1f2937); }
    .th-sub { font: 500 28px system-ui, sans-serif; fill: var(--ion-color-medium, #64748b); }
  `],
})
export class DashThumbComponent {
  readonly vw = VW;
  readonly vh = VH;
  shapes: Shape[] = [];
  page = 'var(--dl-page)';
  radius = 10;
  emptyTone: 'light' | 'dark' | '' = '';

  @Input() set preview(p: DashPreview | null | undefined) { this.build(p); }

  private build(p: DashPreview | null | undefined) {
    const st = p?.style || {};
    this.page = st.pageBg || 'var(--dl-page)';
    // vacío: claro u oscuro según el fondo propio del tablero; sin fondo propio, el tema de la app
    const tone = st.pageBg ? inkFor(st.pageBg) : '';
    this.emptyTone = tone === '#3b5bdb' ? 'light' : tone.startsWith('rgba(255') ? 'dark' : '';
    this.radius = Math.max(2, Math.min(24, Number(st.radius ?? 12) * 0.8));
    const list = (p?.widgets || []).map((w, n) => ({
      id: n, index: w.i ?? n, colSize: w.c,
      jsonParams: { widgetType: w.t, layout: w.x != null && w.w ? { x: w.x, y: w.y, w: w.w, h: w.h } : undefined },
      src: w,
    }));
    const { layouts } = resolveLayouts(list);
    const out: Shape[] = [];
    for (const it of list) {
      const l = layouts.get(it.id); if (!l) continue;
      const x = l.x * COL + GAP / 2, y = l.y * ROW + GAP / 2, w = l.w * COL - GAP, h = l.h * ROW - GAP;
      if (y > VH) continue;
      const t = it.src.t || '';
      const colored = !!it.src.bg;
      const fill = it.src.bg || st.bg || 'var(--dl-card)';
      // fondo transparente: el widget se ve sobre el fondo de la página
      const under = fill === 'transparent' ? (st.pageBg || fill) : fill;
      const ink = inkFor(under, colored ? undefined : st.textColor);
      out.push({ x, y, w, h, fill, ink, glyph: glyph(t, x, y, w, h), strong: t === 'separator' });
    }
    this.shapes = out;
  }
}

/** Color del trazo: el del texto del tablero si contrasta con el fondo del widget; si no, claro u oscuro. */
function inkFor(fill: string, text?: string): string {
  const lum = (c?: string) => {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c || ''); if (!m) return null;
    const h = m[1].length === 3 ? m[1].split('').map(ch => ch + ch).join('') : m[1];
    const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const bg = lum(fill);
  if (bg === null) return text && lum(text) !== null ? text : 'var(--ion-color-primary)';
  const tx = lum(text);
  if (tx !== null && Math.abs(tx - bg) > 0.4) return text!;
  return bg > 0.55 ? '#3b5bdb' : 'rgba(255,255,255,.9)';
}

/** Trazo simple que sugiere el contenido según el tipo de widget (acotado para que no crezca de más). */
function glyph(t: string, x0: number, y0: number, w0: number, h0: number): string {
  const w = Math.min(w0, t === 'separator' || t === 'banner' || t === 'text' ? w0 : 520), h = Math.min(h0, 190);
  const x = x0 + (w0 - w) / 2, y = y0 + (t === 'banner' || t === 'text' ? 0 : (h0 - h) / 2);
  const p = Math.min(18, w * 0.12, h * 0.2);
  const L = x + p, R = x + w - p, T = y + p, B = y + h - p, W = R - L, H = B - T;
  if (W <= 4 || H <= 4) return '';
  const cat = getWidgetDefinition(t)?.category;
  const line = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}L${x2} ${y2}`;
  switch (t) {
    case 'separator': return line(L, y + h / 2, R, y + h / 2);
    case 'banner': case 'text':
      return line(L, T + H * .3, L + W * .55, T + H * .3) + line(L, T + H * .7, L + W * .35, T + H * .7);
    case 'clock': {
      const r = Math.min(W, H) / 2.4, cx = x + w / 2, cy = y + h / 2;
      return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0` + line(cx, cy, cx, cy - r * .6) + line(cx, cy, cx + r * .45, cy);
    }
    case 'image': return line(L, B, L + W * .35, T + H * .35) + line(L + W * .35, T + H * .35, L + W * .6, T + H * .7) + line(L + W * .6, T + H * .7, L + W * .75, T + H * .5) + line(L + W * .75, T + H * .5, R, B);
    case 'heatmap': case 'heatgrid': {
      let d = ''; const cols = 6, rows = 3;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const cx = L + (W / cols) * (c + .5), cy = T + (H / rows) * (r + .5);
        if ((r * 7 + c * 3) % 4 !== 0) d += line(cx - W / cols * .25, cy, cx + W / cols * .25, cy);
      }
      return d;
    }
    case 'gauge': case 'indicator': case 'kpi': {
      const r = Math.min(W / 2, H * .8), cx = x + w / 2, cy = T + H * .5 + r * .45;
      return `M${cx - r} ${cy}a${r} ${r} 0 0 1 ${r * 1.7} ${-r * .53}`;
    }
    case 'thermo': case 'watertank': return line(x + w / 2, B, x + w / 2, T + H * .3);
    case 'progressbar': return line(L, y + h / 2, L + W * .65, y + h / 2);
    case 'onoff': case 'switch': case 'button': {
      const r = Math.min(W, H) / 4, cx = x + w / 2, cy = y + h / 2;
      return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
    }
    case 'slider': case 'input': return line(L, y + h / 2, R, y + h / 2);
    case 'table': case 'alerts': {
      let d = ''; const n = Math.max(2, Math.min(5, Math.floor(H / 28)));
      for (let i = 0; i < n; i++) { const yy = T + (H / (n - 1 || 1)) * i; d += line(L, yy, L + W * (i % 2 ? .7 : .9), yy); }
      return d;
    }
    case 'scada': case 'plantmap':
      return line(L + W * .1, T + H * .3, L + W * .5, T + H * .3) + line(L + W * .5, T + H * .3, L + W * .5, T + H * .8) + line(L + W * .5, T + H * .8, L + W * .9, T + H * .8);
  }
  if (cat === 'graficas' || t === 'sparkline' || t === 'chart') {
    const n = 7; let d = `M${L} ${B - H * .2}`;
    for (let i = 1; i < n; i++) d += `L${L + (W / (n - 1)) * i} ${B - H * (0.2 + 0.6 * Math.abs(Math.sin(i * 1.7)))}`;
    return d;
  }
  // métricas y el resto: valor grande + etiqueta
  return line(L, T + H * .45, L + W * .45, T + H * .45) + line(L, T + H * .8, L + W * .25, T + H * .8);
}
