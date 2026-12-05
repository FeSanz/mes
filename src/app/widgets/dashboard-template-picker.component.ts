import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { calculatorOutline, checkmarkCircle, documentOutline, pulseOutline, tvOutline, hardwareChipOutline } from 'ionicons/icons';
import { DASHBOARD_TEMPLATES } from './dashboard-templates';

/** Tarjetas para elegir con qué empieza un tablero nuevo: en blanco o una plantilla (2026-12-04). */
@Component({
  selector: 'app-dashboard-template-picker',
  standalone: true,
  imports: [CommonModule, IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dtp">
      <button type="button" class="dtp-card" *ngFor="let t of options" [class.active]="value === t.id" (click)="valueChange.emit(t.id)">
        <ion-icon class="dtp-check" name="checkmark-circle" *ngIf="value === t.id"></ion-icon>
        <span class="dtp-icon"><ion-icon [name]="t.icon"></ion-icon></span>
        <span class="dtp-text"><strong>{{ t.name }}</strong><small>{{ t.description }}</small></span>
      </button>
    </div>
  `,
  styles: [`
    .dtp { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .dtp-card { position: relative; display: flex; align-items: center; gap: 10px; padding: 10px 26px 10px 10px; text-align: left;
      border-radius: 12px; border: 1.5px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), .12); background: var(--ion-background-color, #fff);
      color: inherit; font: inherit; cursor: pointer; transition: border-color .15s, box-shadow .15s; min-width: 0; }
    .dtp-card:hover { border-color: rgba(var(--ion-color-primary-rgb), .5); }
    .dtp-card.active { border-color: var(--ion-color-primary); box-shadow: 0 0 0 3px rgba(var(--ion-color-primary-rgb), .15); }
    .dtp-icon { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px;
      border-radius: 10px; font-size: 18px; color: var(--ion-color-primary); background: rgba(var(--ion-color-primary-rgb), .12); }
    .dtp-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .dtp-card strong { font-size: 13px; line-height: 1.2; }
    .dtp-card small { font-size: 11.5px; line-height: 1.25; color: var(--ion-color-medium); }
    .dtp-check { position: absolute; top: 7px; right: 7px; font-size: 16px; color: var(--ion-color-primary); }
    @media (max-width: 420px) { .dtp { grid-template-columns: 1fr; } }
  `],
})
export class DashboardTemplatePickerComponent {
  /** '' = en blanco; si no, id de DASHBOARD_TEMPLATES. */
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();

  readonly options = [
    { id: '', name: 'En blanco', description: 'Empieza sin widgets.', icon: 'document-outline' },
    { id: 'device', name: 'Desde un dispositivo', description: 'Un widget por sensor.', icon: 'hardware-chip-outline' },
    ...DASHBOARD_TEMPLATES.map(t => ({ id: t.id, name: t.name, description: t.description, icon: t.icon })),
  ];

  constructor() { addIcons({ calculatorOutline, checkmarkCircle, documentOutline, pulseOutline, tvOutline, hardwareChipOutline }); }
}
