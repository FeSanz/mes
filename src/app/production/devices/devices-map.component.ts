import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as L from 'leaflet';

/** Punto del mapa: un dispositivo con ubicación. */
export interface DeviceMapPoint { id: number; name: string; sub: string; lat: number; lng: number; color: string; pulse?: boolean }

/**
 * Dispositivos en mapa (2026-12-05): un punto por dispositivo con ubicación, del color de su estado.
 * Tocar un punto muestra el nombre; «Abrir» avisa a la página (`pick`).
 */
@Component({
  selector: 'app-devices-map',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dm">
      <div #map class="dm-map"></div>
      <div class="dm-empty" *ngIf="!points.length">Ningún dispositivo tiene ubicación</div>
      <div class="dm-note" *ngIf="points.length && missing">{{ missing }} sin ubicación</div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .dm { position: relative; border-radius: 12px; overflow: hidden; border: 1px solid rgba(var(--ion-text-color-rgb, 128, 128, 128), .14); }
    .dm-map { height: min(68vh, 720px); min-height: 320px; background: rgba(var(--ion-text-color-rgb, 128, 128, 128), .08); z-index: 0; }
    .dm-empty { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 500; padding: 10px 18px; border-radius: 999px; font-size: .9rem; font-weight: 600; color: var(--ion-text-color, #111); background: var(--ion-card-background, #fff); box-shadow: 0 4px 16px rgba(0, 0, 0, .18); white-space: nowrap; }
    .dm-note { position: absolute; left: 10px; bottom: 10px; z-index: 500; padding: 4px 10px; border-radius: 999px; font-size: .74rem; font-weight: 600;
      background: rgba(15, 23, 42, .78); color: #fff; }
  `],
})
export class DevicesMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() points: DeviceMapPoint[] = [];
  /** Dispositivos visibles que no tienen ubicación. */
  @Input() missing = 0;
  @Output() pick = new EventEmitter<number>();
  @ViewChild('map', { static: true }) mapEl!: ElementRef<HTMLDivElement>;

  private map: L.Map | null = null;
  private layer: L.LayerGroup | null = null;
  private fitted = '';

  constructor(private zone: NgZone) {}

  ngAfterViewInit() {
    this.zone.runOutsideAngular(() => {
      this.map = L.map(this.mapEl.nativeElement, { zoomControl: true, attributionControl: true }).setView([23.6, -102.5], 5);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(this.map);
      this.layer = L.layerGroup().addTo(this.map);
      this.draw();
      setTimeout(() => this.map?.invalidateSize(), 250);
    });
  }

  ngOnChanges() { this.draw(); }

  private draw() {
    if (!this.map || !this.layer) return;
    this.zone.runOutsideAngular(() => {
      this.layer!.clearLayers();
      for (const p of this.points) {
        const m = L.circleMarker([p.lat, p.lng], { radius: 9, color: '#ffffff', weight: 2, fillColor: p.color, fillOpacity: 0.95 });
        const box = document.createElement('div');
        const b = document.createElement('strong'); b.textContent = p.name;
        const s = document.createElement('div'); s.textContent = p.sub; s.style.cssText = 'font-size:12px;opacity:.75;margin:2px 0 6px';
        const a = document.createElement('button'); a.type = 'button'; a.textContent = 'Abrir';
        a.style.cssText = 'border:0;border-radius:8px;padding:5px 12px;font:inherit;font-weight:600;color:#fff;background:#2563eb;cursor:pointer';
        a.addEventListener('click', () => this.zone.run(() => this.pick.emit(p.id)));
        box.append(b, s, a);
        m.bindPopup(box, { closeButton: false });
        m.bindTooltip(p.name, { direction: 'top', offset: [0, -8] });
        m.addTo(this.layer!);
      }
      // Solo se reencuadra cuando cambia el conjunto de puntos (no en cada dato en vivo)
      const key = this.points.map(p => p.id).join(',');
      if (this.points.length && key !== this.fitted) {
        this.fitted = key;
        const bounds = L.latLngBounds(this.points.map(p => [p.lat, p.lng] as [number, number]));
        this.map!.fitBounds(bounds.pad(0.25), { maxZoom: 17 });
      }
    });
  }

  ngOnDestroy() { this.map?.remove(); this.map = null; }
}
