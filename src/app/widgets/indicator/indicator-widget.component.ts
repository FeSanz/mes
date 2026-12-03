import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { interpolateColor } from '../widget-time';

/**
 * Indicador: un solo componente con variantes visuales (arco, barra, tanque, termómetro).
 * Unifica la lógica de Gauge / Barra de progreso / Nivel / Termómetro: mismo rango (min/max),
 * mismo color interpolado (minColor → maxColor) y mismo flujo de datos (lote + tiempo real).
 */
@Component({
  selector: 'app-indicator-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [title]="data['name']" [color]="data['color']" [borderFlag]="data['borderFlag']"
      [loading]="loading" [error]="error" [empty]="!loading && value === null" emptyText="Sin lecturas del sensor"
      [footer]="lastTime ? 'Última actualización: ' + (lastTime | date: 'hh:mm a dd/MM/yyyy') : null"
      [showActions]="!preview" (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])"
      (remove)="remove.emit(data['dashboard_id'])">
      <div class="ind" [ngSwitch]="variant">
        <!-- Arco -->
        <svg *ngSwitchCase="'arc'" viewBox="0 0 200 120" class="ind-arc">
          <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="var(--ion-color-light-shade, #d7dadc)" stroke-width="14" stroke-linecap="round"></path>
          <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" [attr.stroke]="currentColor" stroke-width="14" stroke-linecap="round"
            pathLength="100" [attr.stroke-dasharray]="(percent * 100) + ' 100'"></path>
          <text x="100" y="92" text-anchor="middle" class="ind-svg-value" [attr.fill]="currentColor">{{ value | number: numberFormat }}</text>
          <text x="100" y="112" text-anchor="middle" class="ind-svg-uom">{{ sensor?.uom }}</text>
          <text x="20" y="118" text-anchor="middle" class="ind-svg-scale">{{ min }}</text>
          <text x="180" y="118" text-anchor="middle" class="ind-svg-scale">{{ max }}</text>
        </svg>
        <!-- Barra -->
        <div *ngSwitchCase="'bar'" class="ind-bar-wrap">
          <div class="ind-value" [style.color]="currentColor">{{ value | number: numberFormat }} <small>{{ sensor?.uom }}</small></div>
          <div class="ind-bar"><div class="ind-bar-fill" [style.width.%]="percent * 100" [style.background]="currentColor"></div></div>
          <div class="ind-scale"><span>{{ min }}</span><span>{{ max }}</span></div>
        </div>
        <!-- Tanque -->
        <div *ngSwitchCase="'tank'" class="ind-row">
          <div class="ind-tank"><div class="ind-tank-fill" [style.height.%]="percent * 100" [style.background]="currentColor"></div></div>
          <div class="ind-value" [style.color]="currentColor">{{ value | number: numberFormat }} <small>{{ sensor?.uom }}</small>
            <div class="ind-scale-v"><span>máx {{ max }}</span><span>mín {{ min }}</span></div></div>
        </div>
        <!-- Termómetro -->
        <div *ngSwitchCase="'thermo'" class="ind-row">
          <div class="ind-thermo">
            <div class="ind-thermo-tube"><div class="ind-thermo-fill" [style.height.%]="percent * 100" [style.background]="currentColor"></div></div>
            <div class="ind-thermo-bulb" [style.background]="currentColor"></div>
          </div>
          <div class="ind-value" [style.color]="currentColor">{{ value | number: numberFormat }} <small>{{ sensor?.uom }}</small>
            <div class="ind-scale-v"><span>máx {{ max }}</span><span>mín {{ min }}</span></div></div>
        </div>
        <div class="ind-label">{{ sensor?.sensor_name }}</div>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .ind { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 100%; }
    .ind-label { color: var(--ion-color-medium); font-size: 13px; font-weight: 600; }
    .ind-arc { width: 100%; max-width: 280px; }
    .ind-svg-value { font-size: 26px; font-weight: 700; }
    .ind-svg-uom, .ind-svg-scale { font-size: 11px; fill: var(--ion-color-medium); }
    .ind-value { font-size: clamp(24px, 5vw, 38px); font-weight: 700; }
    .ind-value small { font-size: 0.5em; color: var(--ion-color-medium); }
    .ind-bar-wrap { width: 100%; padding: 8px 4px; }
    .ind-bar { width: 100%; height: 18px; border-radius: 9px; background: var(--ion-color-light-shade, #e3e3e3); overflow: hidden; }
    .ind-bar-fill { height: 100%; border-radius: 9px; transition: width .4s ease, background .4s ease; }
    .ind-scale { display: flex; justify-content: space-between; font-size: 11px; color: var(--ion-color-medium); margin-top: 4px; }
    .ind-row { display: flex; align-items: center; justify-content: center; gap: 24px; width: 100%; }
    .ind-scale-v { display: flex; flex-direction: column; font-size: 11px; font-weight: 400; color: var(--ion-color-medium); }
    .ind-tank { width: 80px; height: 140px; border: 3px solid var(--ion-color-medium); border-radius: 10px; display: flex; align-items: flex-end; overflow: hidden; }
    .ind-tank-fill { width: 100%; transition: height .4s ease, background .4s ease; opacity: .85; }
    .ind-thermo { display: flex; flex-direction: column; align-items: center; }
    .ind-thermo-tube { width: 22px; height: 120px; border: 3px solid var(--ion-color-medium); border-bottom: none; border-radius: 12px 12px 0 0; display: flex; align-items: flex-end; overflow: hidden; }
    .ind-thermo-fill { width: 100%; transition: height .4s ease, background .4s ease; }
    .ind-thermo-bulb { width: 40px; height: 40px; border-radius: 50%; border: 3px solid var(--ion-color-medium); margin-top: -4px; }
  `],
})
export class IndicatorWidgetComponent implements OnInit {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  private dataSvc = inject(DashboardDataService);
  private cdr = inject(ChangeDetectorRef);

  loading = true;
  error: string | null = null;
  value: number | null = null;
  lastTime: string | null = null;

  get sensor(): any { return this.data?.['sensors']?.[0]; }
  get variant(): string { return this.data?.['variant'] || 'arc'; }
  get min(): number { return Number(this.sensor?.min ?? 0) || 0; }
  get max(): number { const m = Number(this.sensor?.max ?? 100); return isFinite(m) ? m : 100; }
  get percent(): number {
    if (this.value === null || this.max === this.min) return 0;
    return Math.max(0, Math.min(1, (this.value - this.min) / (this.max - this.min)));
  }
  get currentColor(): string {
    return interpolateColor(this.sensor?.minColor || '#ff8300', this.sensor?.maxColor || '#198bfd', this.percent);
  }
  get numberFormat(): string {
    const d = Math.max(0, Math.min(6, Number(this.data?.['decimals'] ?? 1) || 0));
    return `1.${d}-${d}`;
  }

  ngOnInit() { this.load(); }

  private async load() {
    const sensorId = this.sensor?.sensor_id;
    if (sensorId === undefined || sensorId === null || sensorId === '') {
      this.loading = false;
      this.cdr.markForCheck();
      return;
    }
    try {
      const latest = await this.dataSvc.latestOne(sensorId);
      const row = latest?.items?.data?.[0];
      if (row) { this.value = Number(row.value); this.lastTime = row.time; }
    } catch {
      this.error = 'No se pudieron cargar los datos';
    }
    this.loading = false;
    this.cdr.markForCheck();

    this.rt.clear();
    this.rt.sensor(sensorId, (msg) => {
      this.value = Number(msg.data.value);
      this.lastTime = msg.data.time;
      this.cdr.markForCheck();
    });
  }
}
