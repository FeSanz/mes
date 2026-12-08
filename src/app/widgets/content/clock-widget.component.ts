import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { clampNum, safeColor } from './content-utils';
import { WidgetTip, WidgetTipDirective } from '../widget-tip.directive';

/** Reloj local (hora y/o fecha), opcionalmente en otra zona horaria. */
@Component({
  selector: 'app-clock-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent, WidgetTipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [headerless]="data['showTitle'] !== 'Y'" [title]="data['name']" [color]="data['color']"
      [borderFlag]="data['borderFlag']" [showActions]="!preview" (edit)="edit.emit()"
      (duplicate)="duplicate.emit(data['dashboard_id'])" (remove)="remove.emit(data['dashboard_id'])">
      <div class="clock" [class.analog]="analog" [appWidgetTip]="tip">
        <svg *ngIf="analog && format !== 'date'" class="clock-face ck-time" viewBox="0 0 100 100" [style.color]="color" aria-hidden="true">
          <circle cx="50" cy="50" r="46" class="cf-ring"></circle>
          <line *ngFor="let t of marks" [attr.x1]="t.x1" [attr.y1]="t.y1" [attr.x2]="t.x2" [attr.y2]="t.y2" [attr.stroke-width]="t.major ? 2.4 : 1"
            class="cf-mark"></line>
          <line x1="50" y1="50" x2="50" y2="27" class="cf-hand" stroke-width="4" [attr.transform]="'rotate(' + hAng + ' 50 50)'"></line>
          <line x1="50" y1="50" x2="50" y2="15" class="cf-hand" stroke-width="2.6" [attr.transform]="'rotate(' + mAng + ' 50 50)'"></line>
          <line *ngIf="seconds" x1="50" y1="58" x2="50" y2="12" class="cf-sec" stroke-width="1" [attr.transform]="'rotate(' + sAng + ' 50 50)'"></line>
          <circle cx="50" cy="50" r="3" class="cf-hub"></circle>
        </svg>
        <div class="clock-time ck-time" *ngIf="!analog && format !== 'date'" [style.color]="color" [style.font-size.px]="size">{{ time }}</div>
        <div class="clock-date" *ngIf="format !== 'time'" [style.font-size.px]="format === 'date' ? size * 0.6 : (analog ? 13 : size * 0.3)">{{ date }}</div>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .clock { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100%; gap: 2px; }
    .clock-time { color: var(--wa-text, var(--ion-text-color, #1f2328)); font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
    .clock-date { color: var(--wa-muted, var(--ion-color-medium)); text-align: center; }
    .clock-date::first-letter { text-transform: uppercase; }
    .clock.analog { gap: 6px; }
    .clock-face { flex: 1 1 auto; min-height: 80px; height: 0; width: 100%; color: var(--wa-text, var(--ion-text-color, #1f2328)); }
    .cf-ring { fill: color-mix(in srgb, currentColor 5%, transparent); stroke: currentColor; stroke-opacity: .35; stroke-width: 2; }
    .cf-mark { stroke: currentColor; stroke-opacity: .7; stroke-linecap: round; }
    .cf-hand { stroke: currentColor; stroke-linecap: round; }
    .cf-sec { stroke: var(--ion-color-danger, #ef4444); stroke-linecap: round; }
    .cf-hub { fill: currentColor; }
  `],
})
export class ClockWidgetComponent implements OnInit, OnChanges, OnDestroy {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  time = '';
  tip: WidgetTip | null = null;
  private zoneName = '';
  date = '';
  format: 'time' | 'date' | 'both' = 'both';
  size = 48;
  color: string | null = null;
  /** Plantilla analógica (2026-12-04). */
  analog = false;
  seconds = false;
  hAng = 0; mAng = 0; sAng = 0;
  readonly marks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180, major = i % 3 === 0, r2 = major ? 34 : 37;
    const p = (r: number) => [50 + r * Math.sin(a), 50 - r * Math.cos(a)];
    const [x1, y1] = p(42), [x2, y2] = p(r2);
    return { x1, y1, x2, y2, major };
  });
  private partsFmt!: Intl.DateTimeFormat;
  private timeFmt!: Intl.DateTimeFormat;
  private dateFmt!: Intl.DateTimeFormat;
  private timer: any = null;

  constructor(private cdr: ChangeDetectorRef, private zone: NgZone) { }

  ngOnChanges() {
    const d = this.data || {};
    this.format = ['time', 'date', 'both'].includes(d['format']) ? d['format'] : 'both';
    this.size = clampNum(d['clockSize'], 20, 120, 48);
    this.color = d['textColor'] ? safeColor(d['textColor'], '') || null : null;
    const tz = typeof d['timeZone'] === 'string' && d['timeZone'] ? d['timeZone'] : undefined;
    const hour12 = d['hour24'] === 'N';
    this.zoneName = tz || '';
    this.analog = d['clockStyle'] === 'analog';
    this.seconds = d['showSeconds'] === 'Y';
    try { this.partsFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: 'numeric', second: 'numeric', hour12: false, timeZone: tz }); }
    catch { this.partsFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: 'numeric', second: 'numeric', hour12: false }); }
    try {
      this.timeFmt = new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit', second: d['showSeconds'] === 'Y' ? '2-digit' : undefined, hour12, timeZone: tz });
      this.dateFmt = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz });
    } catch {
      this.timeFmt = new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit', hour12 });
      this.dateFmt = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }
    this.tick(false);
  }

  ngOnInit() {
    // Fuera de la zona de Angular: un setInterval por reloj no dispara la detección de cambios de toda la página.
    this.zone.runOutsideAngular(() => { this.timer = setInterval(() => { if (!document.hidden) this.tick(); }, 1000); });
  }

  ngOnDestroy() { clearInterval(this.timer); }

  private setTip(t: string, d: string) {
    this.tip = { title: this.data?.['name'] || 'Reloj', rows: [['Hora', t], ['Fecha', d.charAt(0).toUpperCase() + d.slice(1)], this.zoneName ? ['Zona', this.zoneName] : null] };
  }

  private tick(detect = true) {
    if (!this.timeFmt) return;
    const now = new Date();
    const t = this.timeFmt.format(now), dd = this.dateFmt.format(now);
    if (this.analog) {
      const part = (k: string) => Number(this.partsFmt.formatToParts(now).find(p => p.type === k)?.value || 0);
      const h = part('hour'), m = part('minute'), sec = part('second');
      const sA = sec * 6, mA = m * 6 + sec * 0.1, hA = (h % 12) * 30 + m * 0.5;
      if (sA !== this.sAng || mA !== this.mAng) {
        this.hAng = hA; this.mAng = mA; this.sAng = sA;
        if (detect && (this.seconds || t !== this.time)) { this.setTip(t, dd); this.time = t; this.date = dd; this.cdr.detectChanges(); return; }
      }
    }
    if (t !== this.time || dd !== this.date) {
      this.setTip(t, dd);
      this.time = t;
      this.date = dd;
      if (detect) this.cdr.detectChanges();
    }
  }
}
