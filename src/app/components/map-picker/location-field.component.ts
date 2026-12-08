import { Component, EventEmitter, HostBinding, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MapPickerComponent } from './map-picker.component';

export type LatLng = { lat: number; lng: number };

/**
 * Ubicación (2026-12-08): latitud y longitud escritas + mapa grande con buscador y satélite.
 *   <app-location-field [value]="{lat, lng} | null" (valueChange)="..." [height]="420"></app-location-field>
 * Emite null al quitar el punto. `ref` = punto gris de referencia (la planta del dispositivo).
 */
@Component({
  selector: 'app-location-field',
  standalone: true,
  imports: [CommonModule, FormsModule, MapPickerComponent],
  template: `
    <div class="lf-row">
      <label><span>Latitud</span>
        <input type="number" step="any" min="-90" max="90" placeholder="19.4326" [(ngModel)]="latText" (ngModelChange)="typed()" [disabled]="readonly"></label>
      <label><span>Longitud</span>
        <input type="number" step="any" min="-180" max="180" placeholder="-99.1332" [(ngModel)]="lngText" (ngModelChange)="typed()" [disabled]="readonly"></label>
      <button type="button" class="lf-clear" *ngIf="value && !readonly" (click)="valueChange.emit(null)">Quitar punto</button>
    </div>
    <app-map-picker [lat]="value?.lat" [lng]="value?.lng" [readonly]="readonly" [height]="height" [tools]="true" [color]="color"
      [refLat]="ref?.lat" [refLng]="ref?.lng" [refLabel]="refLabel" (picked)="valueChange.emit($event)" (cleared)="valueChange.emit(null)"></app-map-picker>`,
  styles: [`
    :host { display: block; }
    :host(.fill) { display: flex; flex-direction: column; min-height: 0; }
    :host(.fill) app-map-picker { flex: 1 1 auto; min-height: 260px; }
    .lf-row { display: flex; gap: 10px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 8px; }
    label { display: flex; flex-direction: column; gap: 3px; flex: 1 1 140px; font-size: 12px; color: var(--ion-color-medium, #888); }
    input { height: 36px; border: 1px solid var(--ion-color-step-200, #ccc); border-radius: 8px; padding: 0 10px; font: inherit; font-size: 14px;
      background: var(--ion-background-color, #fff); color: var(--ion-text-color, #222); }
    input:focus { outline: 2px solid var(--ion-color-primary, #3880ff); outline-offset: -1px; }
    .lf-clear { height: 36px; border: 1px solid var(--ion-color-step-200, #ccc); border-radius: 8px; background: none; color: var(--ion-color-danger, #c5000f);
      padding: 0 12px; font-size: 13px; cursor: pointer; }
  `],
})
export class LocationFieldComponent implements OnChanges {
  @Input() value: LatLng | null = null;
  @Input() readonly = false;
  /** 0 = el mapa llena el alto disponible (el campo necesita alto). */
  @Input() height = 420;
  @Input() color = '#3880ff';
  @Input() ref: LatLng | null = null;
  @Input() refLabel = '';
  @Output() valueChange = new EventEmitter<LatLng | null>();

  @HostBinding('class.fill') get fill() { return !this.height; }

  latText: any = null;
  lngText: any = null;

  ngOnChanges() { this.latText = this.value?.lat ?? null; this.lngText = this.value?.lng ?? null; }

  typed() {
    const num = (v: any) => (v === '' || v == null ? NaN : Number(v));
    const a = num(this.latText), b = num(this.lngText);
    if (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180) this.valueChange.emit({ lat: a, lng: b });
    else if (!Number.isFinite(a) && !Number.isFinite(b)) this.valueChange.emit(null);
  }
}
