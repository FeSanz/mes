import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline, analyticsOutline, buildOutline, businessOutline, calendarOutline, cogOutline, constructOutline, cubeOutline,
  flameOutline, flashOutline, homeOutline, layersOutline, leafOutline, peopleOutline, pulseOutline, speedometerOutline,
  statsChartOutline, thermometerOutline, tvOutline, waterOutline,
} from 'ionicons/icons';

/** Iconos para distinguir tableros en el menú (2026-12-04). El primero es el de siempre. */
export const DASHBOARD_ICONS = [
  'stats-chart-outline', 'pulse-outline', 'speedometer-outline', 'analytics-outline', 'flash-outline',
  'thermometer-outline', 'water-outline', 'flame-outline', 'cube-outline', 'layers-outline',
  'construct-outline', 'build-outline', 'cog-outline', 'tv-outline', 'alert-circle-outline',
  'people-outline', 'leaf-outline', 'calendar-outline', 'home-outline', 'business-outline',
];
export const DEFAULT_DASHBOARD_ICON = DASHBOARD_ICONS[0];

// Registrados al cargar: el menú los usa antes de abrir el modal.
addIcons({
  alertCircleOutline, analyticsOutline, buildOutline, businessOutline, calendarOutline, cogOutline, constructOutline, cubeOutline,
  flameOutline, flashOutline, homeOutline, layersOutline, leafOutline, peopleOutline, pulseOutline, speedometerOutline,
  statsChartOutline, thermometerOutline, tvOutline, waterOutline,
});

@Component({
  selector: 'app-dashboard-icon-picker',
  standalone: true,
  imports: [CommonModule, IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dip" role="radiogroup" aria-label="Icono del tablero">
      <button type="button" *ngFor="let i of icons" role="radio" [attr.aria-checked]="(value || def) === i" [attr.aria-label]="i"
        [class.active]="(value || def) === i" (click)="valueChange.emit(i === def ? '' : i)">
        <ion-icon [name]="i"></ion-icon>
      </button>
    </div>
  `,
  styles: [`
    .dip { display: grid; grid-template-columns: repeat(10, 1fr); gap: 4px; }
    button { aspect-ratio: 1; display: inline-flex; align-items: center; justify-content: center; padding: 0; min-width: 0;
      border-radius: 8px; border: 1.5px solid transparent; background: rgba(var(--ion-text-color-rgb, 0, 0, 0), .05);
      color: var(--ion-color-medium); font-size: 17px; cursor: pointer; transition: background .15s, color .15s; }
    button:hover { color: var(--ion-color-primary); background: rgba(var(--ion-color-primary-rgb), .1); }
    button.active { color: #fff; background: var(--ion-color-primary); border-color: var(--ion-color-primary); }
  `],
})
export class DashboardIconPickerComponent {
  /** '' = icono por defecto. */
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();
  readonly icons = DASHBOARD_ICONS;
  readonly def = DEFAULT_DASHBOARD_ICON;
}
