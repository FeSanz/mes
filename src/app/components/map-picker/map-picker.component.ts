import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild } from '@angular/core';
import * as L from 'leaflet';

/**
 * Mapa para elegir un punto (dispositivos, organizaciones): clic o arrastrar el marcador.
 *   <app-map-picker [lat]="x.latitude" [lng]="x.longitude" (picked)="x.latitude = $event.lat; x.longitude = $event.lng"></app-map-picker>
 * Con `readonly` solo muestra el punto. Sin punto, se centra en México.
 */
@Component({
  selector: 'app-map-picker',
  standalone: true,
  template: `<div #host class="mp-host" [style.height.px]="height"></div>`,
  styles: [`:host { display: block; } .mp-host { width: 100%; border-radius: 12px; overflow: hidden; z-index: 0; }`],
})
export class MapPickerComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() lat: number | null | undefined = null;
  @Input() lng: number | null | undefined = null;
  @Input() height = 240;
  @Input() readonly = false;
  @Input() color = '#3880ff';
  @Output() picked = new EventEmitter<{ lat: number; lng: number }>();
  @ViewChild('host', { static: true }) host!: ElementRef<HTMLDivElement>;

  private map?: L.Map;
  private marker?: L.CircleMarker;
  private ro?: ResizeObserver;

  private get point(): L.LatLngExpression | null {
    const a = Number(this.lat), b = Number(this.lng);
    return this.lat !== null && this.lat !== undefined && (this.lat as any) !== '' && Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null;
  }

  ngAfterViewInit() {
    const p = this.point;
    this.map = L.map(this.host.nativeElement, { zoomControl: true, attributionControl: true }).setView(p || [23.6, -102.5], p ? 15 : 4);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(this.map);
    this.draw();
    if (!this.readonly) this.map.on('click', (e: L.LeafletMouseEvent) => this.set(e.latlng.lat, e.latlng.lng));
    // Dentro de un modal el contenedor cambia de tamaño al abrirse: el mapa debe recalcularse
    this.ro = new ResizeObserver(() => this.map?.invalidateSize());
    this.ro.observe(this.host.nativeElement);
  }

  ngOnChanges(ch: SimpleChanges) {
    if (!this.map || (!ch['lat'] && !ch['lng'])) return;
    this.draw();
    const p = this.point;
    if (p) this.map.setView(p, Math.max(this.map.getZoom(), 13));
  }

  private set(lat: number, lng: number) {
    this.lat = +lat.toFixed(6); this.lng = +lng.toFixed(6);
    this.draw();
    this.picked.emit({ lat: this.lat, lng: this.lng });
  }

  private draw() {
    if (!this.map) return;
    const p = this.point;
    if (!p) { this.marker?.remove(); this.marker = undefined; return; }
    if (!this.marker) this.marker = L.circleMarker(p, { radius: 9, color: '#fff', weight: 3, fillColor: this.color, fillOpacity: 1 }).addTo(this.map);
    else this.marker.setLatLng(p);
  }

  ngOnDestroy() { this.ro?.disconnect(); this.map?.remove(); }
}
