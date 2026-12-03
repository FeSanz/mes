import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { clampNum, safeColor } from './content-utils';

/** Reloj local (hora y/o fecha), opcionalmente en otra zona horaria. */
@Component({
  selector: 'app-clock-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [headerless]="data['showTitle'] !== 'Y'" [title]="data['name']" [color]="data['color']"
      [borderFlag]="data['borderFlag']" [showActions]="!preview" (edit)="edit.emit()"
      (duplicate)="duplicate.emit(data['dashboard_id'])" (remove)="remove.emit(data['dashboard_id'])">
      <div class="clock">
        <div class="clock-time" *ngIf="format !== 'date'" [style.color]="color" [style.font-size.px]="size">{{ time }}</div>
        <div class="clock-date" *ngIf="format !== 'time'" [style.font-size.px]="format === 'date' ? size * 0.6 : size * 0.3">{{ date }}</div>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .clock { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100%; gap: 2px; }
    .clock-time { color: var(--wa-text, var(--ion-text-color, #1f2328)); font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
    .clock-date { color: var(--wa-muted, var(--ion-color-medium)); text-align: center; }
    .clock-date::first-letter { text-transform: uppercase; }
  `],
})
export class ClockWidgetComponent implements OnInit, OnChanges, OnDestroy {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  time = '';
  date = '';
  format: 'time' | 'date' | 'both' = 'both';
  size = 48;
  color: string | null = null;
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
    this.zone.runOutsideAngular(() => { this.timer = setInterval(() => this.tick(), 1000); });
  }

  ngOnDestroy() { clearInterval(this.timer); }

  private tick(detect = true) {
    if (!this.timeFmt) return;
    const now = new Date();
    const t = this.timeFmt.format(now), dd = this.dateFmt.format(now);
    if (t !== this.time || dd !== this.date) {
      this.time = t;
      this.date = dd;
      if (detect) this.cdr.detectChanges();
    }
  }
}
