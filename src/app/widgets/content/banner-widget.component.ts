import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { WidgetShellComponent, contrastText } from '../widget-shell/widget-shell.component';
import { AssetsService } from 'src/app/services/assets.service';
import { clampNum, safeColor, safeLink } from './content-utils';

/** Banner: título + subtítulo sobre color, degradado o imagen (portada, logo, etc.). */
@Component({
  selector: 'app-banner-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [class.bn-bare]="look === 'minimal'" [headerless]="true" [flush]="true" [title]="data['name']" [color]="data['color']"
      [borderFlag]="data['borderFlag']" [showActions]="!preview" (edit)="edit.emit()"
      (duplicate)="duplicate.emit(data['dashboard_id'])" (remove)="remove.emit(data['dashboard_id'])">
      <div class="banner" [ngClass]="'look-' + look" [ngStyle]="bgStyle" [style.--banner-accent]="accent" [class.clickable]="!!link" [class.logo]="mode === 'logo'"
        [style.justify-content]="justify" [style.text-align]="align" (click)="open()">
        <img *ngIf="imageUrl && mode === 'logo'" class="banner-logo" [src]="imageUrl" alt="">
        <div class="banner-overlay" *ngIf="imageUrl && mode !== 'logo' && overlay > 0" [style.opacity]="overlay / 100"></div>
        <div class="banner-text" [style.--banner-text]="textColor" [style.align-items]="justify">
          <h2 *ngIf="data['title']">{{ data['title'] }}</h2>
          <p *ngIf="data['subtitle']">{{ data['subtitle'] }}</p>
        </div>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .banner { flex: 1; position: relative; display: flex; align-items: center; gap: 16px; width: 100%; height: 100%; min-height: 96px;
      padding: 16px 24px; box-sizing: border-box; background-size: cover; background-position: center; background-repeat: no-repeat;
      overflow: hidden; border-radius: inherit; }
    .banner.clickable { cursor: pointer; }
    .banner-overlay { position: absolute; inset: 0; background: #000; pointer-events: none; }
    .banner-text { position: relative; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    /* El banner manda su propio color: el texto del tema del tablero (.ws-text / .wa-dark) no lo cambia. */
    .banner-text, .banner-text h2, .banner-text p { color: var(--banner-text, #fff) !important; }
    .banner-text h2 { margin: 0; font-size: clamp(18px, 2.4vw, 32px); font-weight: 700; line-height: 1.15; }
    .banner-text p { margin: 0; font-size: clamp(13px, 1.3vw, 17px); opacity: .9; }
    .banner-logo { max-height: 70%; max-width: 40%; object-fit: contain; position: relative; }
    /* Plantillas (2026-12-04) */
    .look-center h2 { font-size: clamp(22px, 3vw, 40px); }
    .look-center p { text-transform: uppercase; letter-spacing: .14em; font-size: clamp(11px, 1vw, 14px); }
    .look-accent { padding-left: 34px; }
    .look-accent::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 7px; background: rgba(255, 255, 255, .8); }
    .look-accent::after { content: ''; position: absolute; inset: 0; pointer-events: none;
      background: repeating-linear-gradient(135deg, rgba(255, 255, 255, .06) 0 12px, transparent 12px 24px); }
    .look-modern::before, .look-modern::after { content: ''; position: absolute; border-radius: 50%; pointer-events: none; }
    .look-modern::before { width: 240px; height: 240px; right: -50px; top: -90px; background: rgba(255, 255, 255, .13); }
    .look-modern::after { width: 160px; height: 160px; right: 110px; bottom: -90px; background: rgba(255, 255, 255, .09); }
    .look-modern h2 { font-weight: 800; letter-spacing: -.01em; }
    :host ::ng-deep app-widget-shell.bn-bare > ion-card.shell { background: transparent !important; --background: transparent !important; box-shadow: none !important; border-color: transparent !important; }
    .look-minimal { background: transparent !important; padding-top: 8px; padding-bottom: 8px; }
    .look-minimal h2 { color: var(--banner-accent) !important; }
    .look-minimal h2::after { content: ''; display: block; width: 48px; height: 4px; border-radius: 2px; margin-top: 8px; background: var(--banner-accent); }
    .look-minimal.banner[style*="text-align: center"] h2::after { margin-left: auto; margin-right: auto; }
  `],
})
export class BannerWidgetComponent implements OnChanges {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  imageUrl: string | null = null;
  mode = 'cover';
  overlay = 0;
  align = 'left';
  justify = 'flex-start';
  textColor = '#ffffff';
  link: string | null = null;
  /** Plantilla: classic | center | accent | modern | minimal. */
  look = 'classic';
  accent = '#0ea5e9';
  bgStyle: Record<string, string> = {};

  constructor(private assets: AssetsService, private router: Router) { }

  ngOnChanges() {
    const d = this.data || {};
    this.imageUrl = this.assets.url(d['imageKey']);
    this.mode = ['cover', 'contain', 'logo'].includes(d['imageMode']) ? d['imageMode'] : 'cover';
    this.overlay = clampNum(d['overlay'], 0, 90, 30);
    this.align = ['left', 'center', 'right'].includes(d['align']) ? d['align'] : 'left';
    this.justify = this.align === 'center' ? 'center' : this.align === 'right' ? 'flex-end' : 'flex-start';
    this.link = safeLink(d['link']);

    const c1 = safeColor(d['bgColor'], '#1e3a8a');
    const c2 = safeColor(d['bgColor2'], '#0ea5e9');
    // Sin color elegido: blanco o negro según el fondo (con imagen de portada, blanco).
    const autoText = this.imageUrl && this.mode !== 'logo' ? '#ffffff'
      : contrastText(d['bgType'] === 'gradient' ? mixHex(c1, c2) : c1) === 'white' ? '#ffffff' : '#111827';
    this.look = ['center', 'accent', 'modern', 'minimal'].includes(d['bannerStyle']) ? d['bannerStyle'] : 'classic';
    this.accent = d['bgType'] === 'gradient' ? c2 : c1;
    // Sin fondo: el texto toma el de la página (no el de las tarjetas del tema)
    this.textColor = safeColor(d['textColor'], this.look === 'minimal' ? '' : autoText) || 'var(--ion-text-color, #1f2328)';
    const angle = clampNum(d['angle'], 0, 360, 120);
    const base = d['bgType'] === 'gradient' ? `linear-gradient(${angle}deg, ${c1}, ${c2})` : c1;
    const bg: Record<string, string> = { background: base };
    if (this.imageUrl && this.mode !== 'logo') {
      bg['background'] = `url("${this.imageUrl}") center / ${this.mode} no-repeat, ${base}`;
    }
    if (this.align === 'right' && this.mode === 'logo') bg['flex-direction'] = 'row-reverse';
    this.bgStyle = bg;
  }

  open() {
    if (!this.link || this.preview) return;
    if (this.link.startsWith('/')) this.router.navigateByUrl(this.link);
    else window.open(this.link, '_blank', 'noopener');
  }
}

/** Promedio de dos colores #rrggbb (para decidir el texto sobre un degradado). */
function mixHex(a: string, b: string): string {
  const p = (c: string) => { const h = c.replace('#', ''); const x = h.length === 3 ? h.split('').map(v => v + v).join('') : h.slice(0, 6); return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16) || 0); };
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round((v + B[i]) / 2).toString(16).padStart(2, '0')).join('');
}
