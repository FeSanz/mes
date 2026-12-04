import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonItem, IonLabel, IonSelect, IonSelectOption } from '@ionic/angular/standalone';
import { NgxColorsModule } from 'ngx-colors';
import { OrgDashboardSettings } from '../widget-appearance';

/**
 * Controles de apariencia (tema, fondos, encabezado, título, esquinas).
 * - Organización: `inherit=false`, valores completos.
 * - Tablero: `inherit=true`, cada control tiene "Como la organización" ('' = heredar).
 * Emite el objeto completo en cada cambio.
 */
@Component({
  selector: 'app-appearance-fields',
  standalone: true,
  imports: [CommonModule, FormsModule, NgxColorsModule, IonButton, IonItem, IonLabel, IonSelect, IonSelectOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <ion-item>
      <ion-select label="Tema de los widgets" interface="popover" [ngModel]="val('theme')" (ngModelChange)="set('theme', $event)">
        <ion-select-option *ngIf="inherit" value="">{{ inheritLabel }}</ion-select-option>
        <ion-select-option value="auto">Automático (como la app)</ion-select-option>
        <ion-select-option value="light">Claro</ion-select-option>
        <ion-select-option value="dark">Oscuro</ion-select-option>
      </ion-select>
    </ion-item>
    <ion-item>
      <ion-label>Fondo del tablero</ion-label>
      <ngx-colors ngx-colors-trigger acceptLabel="Aceptar" cancelLabel="Cancelar" format="hex" [ngModel]="value?.dashboardBg || ''"
        (ngModelChange)="set('dashboardBg', $event)"></ngx-colors>
      <ion-button fill="clear" size="small" *ngIf="value?.dashboardBg" (click)="set('dashboardBg', '')">{{ inherit ? 'Heredar' : 'Predeterminado' }}</ion-button>
    </ion-item>
    <ion-item>
      <ion-label>Fondo de los widgets</ion-label>
      <ngx-colors ngx-colors-trigger acceptLabel="Aceptar" cancelLabel="Cancelar" format="hex" [ngModel]="value?.widgetBg || ''"
        (ngModelChange)="set('widgetBg', $event)"></ngx-colors>
      <ion-button fill="clear" size="small" *ngIf="value?.widgetBg" (click)="set('widgetBg', '')">{{ inherit ? 'Heredar' : 'Según el tema' }}</ion-button>
    </ion-item>
    <ion-item>
      <ion-select label="Encabezado" interface="popover" [ngModel]="val('headerStyle')" (ngModelChange)="set('headerStyle', $event)">
        <ion-select-option *ngIf="inherit" value="">{{ inheritLabel }}</ion-select-option>
        <ion-select-option value="color">Con color</ion-select-option>
        <ion-select-option value="none">Sin color</ion-select-option>
      </ion-select>
    </ion-item>
    <ion-item>
      <ion-select label="Título" interface="popover" [ngModel]="val('titleAlign')" (ngModelChange)="set('titleAlign', $event)">
        <ion-select-option *ngIf="inherit" value="">{{ inheritLabel }}</ion-select-option>
        <ion-select-option value="left">A la izquierda</ion-select-option>
        <ion-select-option value="center">Centrado</ion-select-option>
      </ion-select>
    </ion-item>
    <ion-item lines="none">
      <ion-select label="Esquinas" interface="popover" [ngModel]="val('cardRadius')" (ngModelChange)="set('cardRadius', $event)">
        <ion-select-option *ngIf="inherit" value="">{{ inheritLabel }}</ion-select-option>
        <ion-select-option *ngFor="let r of radii" [value]="r.value">{{ r.label }}</ion-select-option>
      </ion-select>
    </ion-item>
  `,
  styles: [`:host { display: block; }`],
})
export class AppearanceFieldsComponent {
  @Input() value: OrgDashboardSettings | null = {};
  @Input() inherit = false;
  @Output() valueChange = new EventEmitter<OrgDashboardSettings>();

  readonly inheritLabel = 'Como la organización';
  readonly radii = [
    { value: 0, label: 'Rectas' }, { value: 4, label: '4 px' }, { value: 8, label: '8 px' },
    { value: 12, label: '12 px' }, { value: 20, label: '20 px' },
  ];

  val(key: keyof OrgDashboardSettings): any {
    const v = (this.value || {})[key];
    return v === undefined || v === null ? '' : v;
  }

  set(key: keyof OrgDashboardSettings, v: any) {
    const next: Record<string, any> = { ...(this.value || {}) };
    if (v === '' || v === null || v === undefined) {
      if (this.inherit) delete next[key]; else next[key] = '';
    } else next[key] = key === 'cardRadius' ? Number(v) : v;
    this.value = next;
    this.valueChange.emit(next);
  }
}
