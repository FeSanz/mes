import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as L from 'leaflet';

/** Coordenadas guardadas como «(lng,lat)» (point de Postgres) o «{ "x": lng, "y": lat }». */
export function parseCoordinates(raw: any): { lat: number; lng: number } | null {
  if (!raw) return null;
  let lng: number, lat: number;
  if (typeof raw === 'object') { lng = Number(raw.x ?? raw.lng); lat = Number(raw.y ?? raw.lat); }
  else {
    const t = String(raw).trim();
    if (t.startsWith('{')) { try { const o = JSON.parse(t); lng = Number(o.x ?? o.lng); lat = Number(o.y ?? o.lat); } catch { return null; } }
    else {
      const m = t.match(/^\(?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)?$/);
      if (!m) return null;
      lng = Number(m[1]); lat = Number(m[2]);
    }
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lat, lng };
}

/**
 * Mapa de organizaciones (2026-12-04): un marcador por organización con coordenadas (su imagen o sus iniciales).
 * Al tocar un marcador emite `pick`. Las que no tienen coordenadas no salen (se listan aparte en la página).
 */
@Component({
  selector: 'app-org-map',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #box class="om"></div>`,
  styles: [`
    :host { display: block; }
    .om { height: clamp(320px, 62vh, 760px); border-radius: 12px; overflow: hidden; border: 1px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), .12); z-index: 0; }
    :host ::ng-deep .om-pin { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; overflow: hidden; cursor: pointer;
      font: 700 13px/1 system-ui, sans-serif; color: #fff; background: var(--ion-color-primary, #3b82f6); border: 3px solid #fff; box-shadow: 0 2px 8px rgba(0, 0, 0, .4); }
    :host ::ng-deep .om-pin img { width: 100%; height: 100%; object-fit: cover; }
    :host ::ng-deep .om-pin ion-icon { font-size: 19px; }
  `],
})
export class OrgMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() orgs: any[] = [];
  @Output() pick = new EventEmitter<any>();
  @ViewChild('box', { static: true }) box!: ElementRef<HTMLDivElement>;

  private map: L.Map | null = null;
  private layer = L.layerGroup();
  private ro: ResizeObserver | null = null;

  constructor(private zone: NgZone) {}

  ngAfterViewInit() {
    this.zone.runOutsideAngular(() => {
      this.map = L.map(this.box.nativeElement, { zoomControl: true, attributionControl: true }).setView([23.6, -102.5], 5);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(this.map);
      this.layer.addTo(this.map);
      this.ro = new ResizeObserver(() => this.map?.invalidateSize());
      this.ro.observe(this.box.nativeElement);
    });
    this.draw();
  }

  ngOnChanges() { this.draw(); }

  private draw() {
    if (!this.map) return;
    this.layer.clearLayers();
    const pts: L.LatLngExpression[] = [];
    for (const o of this.orgs || []) {
      const c = parseCoordinates(o.Coordinates);
      if (!c) continue;
      const pin = document.createElement('div');
      pin.className = 'om-pin';
      if (o.Image && /^data:image\//.test(o.Image)) { const img = document.createElement('img'); img.src = o.Image; img.alt = ''; pin.appendChild(img); }
      else if (o.Icon) { const ic = document.createElement('ion-icon'); ic.setAttribute('name', o.Icon); pin.appendChild(ic); }
      else pin.textContent = String(o.Code || o.Name || '?').slice(0, 2).toUpperCase();
      const marker = L.marker([c.lat, c.lng], { icon: L.divIcon({ html: pin, className: '', iconSize: [40, 40], iconAnchor: [20, 20] }), title: o.Name });
      marker.bindTooltip(String(o.Name || o.Code || ''), { direction: 'top', offset: [0, -18] });
      marker.on('click', () => this.zone.run(() => this.pick.emit(o)));
      marker.addTo(this.layer);
      pts.push([c.lat, c.lng]);
    }
    if (pts.length === 1) this.map.setView(pts[0], 13);
    else if (pts.length > 1) this.map.fitBounds(L.latLngBounds(pts as any).pad(0.25), { maxZoom: 14 });
  }

  ngOnDestroy() {
    this.ro?.disconnect();
    this.map?.remove();
    this.map = null;
  }
}
