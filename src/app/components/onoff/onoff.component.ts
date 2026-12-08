import {
  AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Input, NgZone,
  OnDestroy, OnInit, Output, ViewChild, inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from 'src/app/widgets/widget-shell/widget-shell.component';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { OnOffIcon, getOnOffIcon } from 'src/app/widgets/onoff-icons';
import { observeSize } from 'src/app/widgets/size-observer';
import { PilotColors, pilotColors } from 'src/app/widgets/pilot-light';
import { EQUIP_ART_KINDS, EquipArtComponent } from 'src/app/widgets/onoff-art/equip-art.component';
import { WidgetTip, WidgetTipDirective, tipTime } from 'src/app/widgets/widget-tip.directive';

export interface OnOffData { [key: string]: any; }

const hex = (v: any, fallback: string) => (/^#[0-9a-f]{3,8}$/i.test(String(v ?? '').trim()) ? String(v).trim() : fallback);

/**
 * On / Off de un sensor. Mismos parámetros que antes (`sensors[0].max` = umbral "apagado menor a",
 * `sensors[0].maxColor` = color encendido, `selectedIcon`) + opcionales nuevos:
 *  - `variant`: 'icon' (icono con halo) | 'pill' (etiqueta) | 'pilot' (piloto realista)
 *    ('indicator', guardado por versiones anteriores, se muestra como el icono "Indicador" en estilo Icono)
 *    | 'real' (equipo a color; solo cambia la parte que indica encendido; ver `EquipArtComponent`)
 *  - `equipColor`: pintura del equipo en el estilo 'real'.
 *  - `pulse`: 'Y' = el piloto encendido late suavemente.
 *  - `onLabel`, `offLabel`, `onColor`, `offColor`, `invert` ('Y' = encendido bajo el umbral), `showValue`.
 * Se adapta al tamaño de la celda (en horizontal cuando es bajo).
 */
@Component({
  selector: 'app-onoff',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent, EquipArtComponent, WidgetTipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [title]="data['name']" [color]="data['color']" [borderFlag]="data['borderFlag']"
      [loading]="loading" [previewWhileLoading]="true" [error]="error" [empty]="!loading && value === null" emptyText="Sin lecturas del sensor"
      [footer]="lastTime && !compact ? 'Última actualización: ' + (lastTime | date: 'hh:mm a dd/MM/yyyy') : null"
      [showActions]="!preview" (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])"
      (remove)="remove.emit(data['dashboard_id'])">
      <div #box class="oo" [appWidgetTip]="tip" [class.row]="compact" [class.is-on]="isOn" [class.still]="!animate" [style.--oo-on]="onColor" [style.--oo-off]="offColor"
        [style.--oo-gfx.px]="gfx" [attr.aria-label]="(data['name'] || '') + ': ' + stateLabel">

        <div class="oo-caption" *ngIf="isDisc && !compact">{{ sensorName }}</div>

        <!-- Icono con halo -->
        <svg *ngIf="variant === 'icon' && !isDisc" class="oo-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="11.2" class="oo-halo" [attr.fill]="gfxColor" [attr.fill-opacity]="isOn ? .16 : .08"></circle>
          <g transform="translate(3.6 3.6) scale(.7)" fill="none" [attr.stroke]="gfxColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path *ngFor="let d of icon.paths" [attr.d]="d"></path>
            <g class="oo-spin" *ngIf="icon.spinPaths"><path *ngFor="let d of icon.spinPaths" [attr.d]="d"></path></g>
          </g>
        </svg>

        <!-- Icono "Indicador": círculo de color con medio tono (antes estilo 'indicator') -->
        <svg *ngIf="isDisc" class="oo-indicator" viewBox="0 0 100 100" aria-hidden="true">
          <defs><clipPath [attr.id]="clipId"><circle cx="50" cy="50" r="48"></circle></clipPath></defs>
          <circle cx="50" cy="50" r="48" class="oo-disc" [attr.fill]="gfxColor"></circle>
          <path d="M0 22 L86 100 L0 100 Z" class="oo-shade" fill="#fff" fill-opacity=".32" [attr.clip-path]="'url(#' + clipId + ')'"></path>
        </svg>

        <!-- Piloto realista: aro metálico, lente de vidrio con reflejo y resplandor al encender -->
        <svg *ngIf="variant === 'pilot'" class="oo-pilot" [class.pulse]="pulse && isOn && !loading" viewBox="0 0 140 140" aria-hidden="true">
          <defs>
            <radialGradient [attr.id]="gid + '-glow'" cx="50%" cy="50%" r="50%">
              <stop offset="68%" [attr.stop-color]="pc.glow || '#000'" stop-opacity=".85"></stop>
              <stop offset="100%" [attr.stop-color]="pc.glow || '#000'" stop-opacity="0"></stop>
            </radialGradient>
            <linearGradient [attr.id]="gid + '-bezel'" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#f3f4f6"></stop><stop offset=".45" stop-color="#a1a7b3"></stop>
              <stop offset=".6" stop-color="#5b6170"></stop><stop offset="1" stop-color="#d4d7dd"></stop>
            </linearGradient>
            <linearGradient [attr.id]="gid + '-chamfer'" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#3b404b"></stop><stop offset="1" stop-color="#e8eaee"></stop>
            </linearGradient>
            <radialGradient [attr.id]="gid + '-lens'" cx="50%" cy="42%" r="62%">
              <stop offset="0" [attr.stop-color]="pc.core"></stop>
              <stop offset=".55" [attr.stop-color]="pc.mid"></stop>
              <stop offset="1" [attr.stop-color]="pc.edge"></stop>
            </radialGradient>
            <linearGradient [attr.id]="gid + '-shine'" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#fff" [attr.stop-opacity]="pc.highlight"></stop>
              <stop offset="1" stop-color="#fff" stop-opacity="0"></stop>
            </linearGradient>
          </defs>
          <circle *ngIf="pc.glow" class="oo-glow" cx="70" cy="70" r="70" [attr.fill]="'url(#' + gid + '-glow)'"></circle>
          <circle cx="70" cy="70" r="55" [attr.fill]="'url(#' + gid + '-bezel)'" stroke="#2f343d" stroke-width="1"></circle>
          <circle cx="70" cy="70" r="49" [attr.fill]="'url(#' + gid + '-chamfer)'"></circle>
          <circle cx="70" cy="70" r="45.5" fill="#12151b"></circle>
          <circle cx="70" cy="70" r="42" [attr.fill]="'url(#' + gid + '-lens)'"></circle>
          <ellipse cx="70" cy="49" rx="27" ry="15" [attr.fill]="'url(#' + gid + '-shine)'"></ellipse>
          <circle cx="56" cy="45" r="3.4" fill="#fff" [attr.fill-opacity]="isOn ? .7 : .3"></circle>
          <path d="M42 86 A32 32 0 0 0 98 86" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" [attr.stroke-opacity]="isOn ? .22 : .1"></path>
        </svg>
        <div class="oo-plate" *ngIf="variant === 'pilot' && !compact">{{ stateLabel }}</div>

        <!-- Equipo realista: el dibujo no cambia; solo su piloto y las partes en movimiento -->
        <app-equip-art *ngIf="variant === 'real'" class="oo-real" [kind]="icon.value" [on]="isOn && !loading"
          [light]="onColor" [offLight]="offLight" [body]="equipColor" [pulse]="pulse" [animate]="animate"></app-equip-art>

        <!-- Etiqueta -->
        <div *ngIf="variant === 'pill'" class="oo-pill">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path *ngFor="let d of icon.paths" [attr.d]="d"></path>
            <g class="oo-spin" *ngIf="icon.spinPaths"><path *ngFor="let d of icon.spinPaths" [attr.d]="d"></path></g>
          </svg>
          <span>{{ stateLabel }}</span>
        </div>

        <div class="oo-text" *ngIf="variant !== 'pill' || showValue">
          <div class="oo-state" *ngIf="variant !== 'pill' && (variant !== 'pilot' || compact)">{{ stateLabel }}</div>
          <div class="oo-value" *ngIf="showValue && !loading">{{ sensorName }}: {{ value | number: '1.0-2' }}{{ uom ? ' ' + uom : '' }}</div>
        </div>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .oo { flex: 1; width: 100%; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 6px; --oo-gfx: 120px; --oo-color: var(--oo-off); }
    .oo.is-on { --oo-color: var(--oo-on); }
    .oo.row { flex-direction: row; gap: 12px; }
    .oo.row .oo-text { align-items: flex-start; text-align: left; }
    .oo-caption { color: var(--wa-muted, var(--ion-color-medium)); font-size: 13px; text-align: center; }

    .oo-pilot { width: var(--oo-gfx); height: var(--oo-gfx); flex-shrink: 0; display: block; overflow: visible; }
    .oo-pilot.pulse .oo-glow { animation: oo-pulse 2.2s ease-in-out infinite; }
    .oo.still, .oo.still * { animation: none !important; }
    @keyframes oo-pulse { 50% { opacity: .45; } }
    @media (prefers-reduced-motion: reduce) { .oo-pilot.pulse .oo-glow { animation: none; } }
    .oo-plate { font-size: clamp(11px, calc(var(--oo-gfx) * .11), 20px); font-weight: 800; letter-spacing: .08em; text-transform: uppercase;
      color: #1f2937; background: linear-gradient(180deg, #eef0f3, #a9afba); border: 1px solid #6b7280; border-radius: 4px;
      padding: .28em .9em; box-shadow: inset 0 1px 0 rgba(255, 255, 255, .7), 0 1px 3px rgba(0, 0, 0, .45);
      text-shadow: 0 1px 0 rgba(255, 255, 255, .55); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .oo-real { height: var(--oo-gfx); width: calc(var(--oo-gfx) * 200 / 140); flex-shrink: 0; }
    .oo-icon, .oo-indicator { width: var(--oo-gfx); height: var(--oo-gfx); flex-shrink: 0; display: block; }
    .oo-icon path { fill: none; stroke: var(--oo-color); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round;
      transition: stroke .3s; }
    .oo-halo { fill: var(--oo-color); transition: fill-opacity .3s, fill .3s; }
    .oo.is-on .oo-icon { filter: drop-shadow(0 0 6px color-mix(in srgb, var(--oo-on) 45%, transparent)); }

    .oo-disc { fill: var(--oo-color); transition: fill .3s; }
    .oo-shade { fill: #fff; }

    .oo-pill { display: inline-flex; align-items: center; gap: .5em; padding: .45em 1.1em; border-radius: 999px;
      font-size: clamp(14px, calc(var(--oo-gfx) * .2), 30px); font-weight: 700; border: 2px solid var(--oo-color);
      color: var(--oo-color); transition: all .3s; max-width: 100%; }
    .oo.is-on .oo-pill { background: var(--oo-on); color: #fff; }
    .oo-pill svg { width: 1.3em; height: 1.3em; flex-shrink: 0; }
    .oo-pill path { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .oo-pill span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .oo-spin { transform-origin: 12px 12px; transform-box: view-box; }
    .oo.is-on .oo-spin { animation: oo-rot 1.6s linear infinite; }
    @keyframes oo-rot { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .oo.is-on .oo-spin { animation: none; } }

    .oo-text { display: flex; flex-direction: column; align-items: center; text-align: center; min-width: 0; }
    .oo-state { font-weight: 700; font-size: clamp(14px, calc(var(--oo-gfx) * .17), 34px); color: var(--oo-color); line-height: 1.15;
      transition: color .3s; }
    .oo:not(.is-on) .oo-state { color: var(--wa-muted, var(--ion-color-medium)); }
    .oo-value { color: var(--wa-muted, var(--ion-color-medium)); font-size: 13px; white-space: nowrap; overflow: hidden;
      text-overflow: ellipsis; max-width: 100%; }
  `],
})
export class OnoffComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() data: OnOffData = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();
  @ViewChild('box') box?: ElementRef<HTMLElement>;

  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  private dataSvc = inject(DashboardDataService);
  private cdr = inject(ChangeDetectorRef);
  private zone = inject(NgZone);
  private host = inject(ElementRef<HTMLElement>);
  private stopObserving: () => void = () => { };
  private static seq = 0;

  readonly clipId = 'oo-clip-' + (++OnoffComponent.seq);
  /** Prefijo de los degradados del piloto (únicos por instancia: Ionic puede tener otra página igual oculta). */
  readonly gid = 'oo-pl-' + OnoffComponent.seq;
  pulse = false;
  /** 'N' en `animate` = sin giros ni pulso. */
  animate = true;
  /** Colores del piloto según estado (encendido = lente clara con resplandor; apagado = lente oscura). */
  get pc(): PilotColors { return pilotColors(this.onColor, this.isOn && !this.loading); }
  loading = true;
  error: string | null = null;
  value: number | null = null;
  lastTime: string | null = null;
  isOn = false;
  compact = false;
  gfx = 120;

  variant: 'icon' | 'pill' | 'pilot' | 'real' = 'icon';
  /** Icono "Indicador" en estilo Icono: círculo de color con medio tono. */
  get isDisc() { return this.variant === 'icon' && this.icon.value === 'indicator'; }
  equipColor = '#1f5fa8';
  icon: OnOffIcon = getOnOffIcon('power');
  onColor = '#22c55e';
  /** Color actual también como atributo SVG: la captura PNG/PDF no siempre conserva las variables CSS. */
  get gfxColor() { return this.isOn ? this.onColor : this.offColor; }
  /** Globo al pasar el puntero: estado, valor y hora de la lectura. */
  get tip(): WidgetTip | null {
    if (this.value === null || this.loading) return null;
    return {
      title: this.sensorName || this.data?.['name'], color: this.gfxColor,
      rows: [['Estado', this.stateLabel], ['Valor', Math.round(this.value * 100) / 100 + (this.uom ? ' ' + this.uom : '')], ['Lectura', tipTime(this.lastTime)]],
    };
  }
  offColor = '#9aa0a6';
  /** Piloto del equipo apagado: sin luz con el gris por defecto; con otro color (p. ej. rojo de paro) queda encendido en ese color. */
  get offLight(): string | null { return this.offColor.toLowerCase() === '#9aa0a6' ? null : this.offColor; }
  showValue = true;
  sensorName = '';
  uom = '';

  get stateLabel(): string {
    if (this.loading) return 'Cargando…';
    return this.isOn ? (this.data['onLabel'] || 'Encendido') : (this.data['offLabel'] || 'Apagado');
  }

  private get sensor(): any { return this.data?.['sensors']?.[0]; }

  ngOnInit() {
    const d = this.data || {};
    this.variant = ['icon', 'pill', 'pilot', 'real'].includes(d['variant']) ? d['variant'] : 'icon';
    this.pulse = d['pulse'] === 'Y';
    this.animate = d['animate'] !== 'N';
    // El antiguo estilo "Indicador" ahora es el icono "Indicador" en estilo Icono (se ve igual).
    this.icon = getOnOffIcon(d['variant'] === 'indicator' ? 'indicator' : d['selectedIcon']);
    if (this.variant === 'real' && !EQUIP_ART_KINDS.includes(this.icon.value)) this.variant = 'icon'; // sin dibujo
    this.equipColor = hex(d['equipColor'], '#1f5fa8');
    // Color encendido: el de Apariencia; los widgets anteriores lo guardaban junto al sensor (maxColor)
    this.onColor = hex(d['onColor'], hex(this.sensor?.maxColor, '#22c55e'));
    this.offColor = hex(d['offColor'], '#9aa0a6');
    this.showValue = d['showValue'] !== 'N';
    this.sensorName = this.sensor?.sensor_name || '';
    this.uom = this.sensor?.uom || '';
    this.load();
  }

  ngAfterViewInit() {
    // El cuadro aparece al terminar de cargar; se observa el host para tener tamaño desde el inicio.
    this.stopObserving = observeSize(this.host.nativeElement, this.zone, (w, h) => this.resize(w, h));
  }

  ngOnDestroy() { this.stopObserving(); }

  private async load() {
    const id = this.sensor?.sensor_id;
    if (id === undefined || id === null || id === '') { this.loading = false; this.error = 'Sin sensor'; this.cdr.markForCheck(); return; }
    try {
      const res: any = await this.dataSvc.latestOne(id);
      const last = res?.items?.data?.[0];
      if (last) this.apply(last.value, last.time);
    } catch {
      this.error = 'No se pudo leer el sensor';
    }
    this.loading = false;
    this.cdr.markForCheck();
    this.rt.sensor(id, (msg: any) => {
      this.apply(msg?.data?.value, msg?.data?.time);
      this.cdr.markForCheck();
    });
  }

  private apply(raw: any, time: any) {
    const v = Number(raw);
    if (!Number.isFinite(v)) return;
    // Sin umbral (señal 0/1): encendido con 1. Number(null) = 0 dejaría todo encendido.
    const raw0 = this.sensor?.max;
    const threshold = raw0 === null || raw0 === undefined || raw0 === '' ? NaN : Number(raw0);
    const on = v >= (Number.isFinite(threshold) ? threshold : 0.5);
    this.value = v;
    this.lastTime = time ?? this.lastTime;
    this.isOn = this.data['invert'] === 'Y' ? !on : on;
  }

  /** Tamaño del gráfico según la celda: en la cuadrícula llena el espacio; fuera de ella, tamaño fijo. */
  private resize(w: number, h: number) {
    const inGrid = !!this.host.nativeElement.closest('.dashboard-grid');
    const bodyH = inGrid ? h - 64 : 260;             // 64 ≈ encabezado + márgenes
    const compact = inGrid && bodyH < 150 && w > bodyH * 1.6;
    const textH = compact ? 0 : (this.showValue ? 52 : 34) + (this.isDisc ? 20 : 0) + (this.variant === 'pilot' ? 10 : 0);
    // El equipo realista es apaisado (200×140): su alto se limita por el ancho disponible.
    const maxByW = this.variant === 'real' ? (compact ? w * 0.5 : w * 0.88) * 140 / 200 : w * 0.62;
    const gfx = Math.max(40, Math.min(compact ? bodyH - 16 : maxByW, compact && this.variant === 'real' ? maxByW : 1e9, bodyH - textH - 16, 240));
    if (compact === this.compact && Math.abs(gfx - this.gfx) < 2) return;
    this.zone.run(() => {
      this.compact = compact;
      this.gfx = Math.round(gfx);
      this.cdr.markForCheck();
    });
  }
}
