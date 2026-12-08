import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as L from 'leaflet';

/**
 * Mapa para elegir un punto (dispositivos, organizaciones): clic o arrastrar el pin.
 *   <app-map-picker [lat]="x.latitude" [lng]="x.longitude" (picked)="x.latitude = $event.lat; x.longitude = $event.lng"></app-map-picker>
 * Con `readonly` solo muestra el punto. Sin punto, se centra en la referencia (`refLat/refLng`, p. ej. la planta) o en México.
 * Con `tools` (2026-12-08): buscador de lugares o coordenadas, vista satélite, «mi ubicación» y pantalla completa
 * (el mapa pasa a <body> a toda la pantalla; «Aceptar» deja el punto, «Cancelar» o Esc regresa al que había).
 */
@Component({
  selector: 'app-map-picker',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div #wrap class="mp-wrap" [class.fill]="!height" [class.mp-full]="full" [style.height.px]="height || null">
      <div #host class="mp-host"></div>
      <div class="mp-tools" *ngIf="tools">
        <form class="mp-search" *ngIf="!readonly" (submit)="$event.preventDefault(); search()">
          <input type="search" [(ngModel)]="query" name="q" placeholder="Buscar lugar o 19.43, -99.13" aria-label="Buscar lugar o coordenadas"
            (input)="results = []" autocomplete="off">
          <button type="submit" [disabled]="!query.trim() || searching" aria-label="Buscar">{{ searching ? '…' : 'Buscar' }}</button>
          <div class="mp-results" *ngIf="results.length">
            <button type="button" *ngFor="let r of results" (click)="go(r)">{{ r.label }}</button>
          </div>
        </form>
        <span class="mp-grow"></span>
        <div class="mp-seg" role="group" aria-label="Vista">
          <button type="button" [class.on]="!satellite" (click)="setSatellite(false)">Mapa</button>
          <button type="button" [class.on]="satellite" (click)="setSatellite(true)">Satélite</button>
        </div>
        <button type="button" class="mp-btn" *ngIf="!readonly && canLocate" (click)="locate()" title="Mi ubicación" aria-label="Mi ubicación">◎</button>
        <button type="button" class="mp-btn mp-max" (click)="full ? closeFull(true) : openFull()" [title]="full ? 'Salir de pantalla completa' : 'Pantalla completa'"
          [attr.aria-label]="full ? 'Salir de pantalla completa' : 'Pantalla completa'">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path *ngIf="!full" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>
            <path *ngIf="full" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg></button>
      </div>
      <div class="mp-hint" *ngIf="tools && !readonly && !hasPoint">Toca el mapa para fijar el punto</div>
      <div class="mp-fullbar" *ngIf="full">
        <span class="mp-coords">{{ hasPoint ? (lat | number:'1.5-6') + ', ' + (lng | number:'1.5-6') : 'Sin punto' }}</span>
        <ng-container *ngIf="!readonly; else onlyClose">
          <button type="button" class="mp-cancel" (click)="closeFull(false)">Cancelar</button>
          <button type="button" class="mp-ok" (click)="closeFull(true)">Aceptar</button>
        </ng-container>
        <ng-template #onlyClose><button type="button" class="mp-ok" (click)="closeFull(true)">Cerrar</button></ng-template>
      </div>
    </div>`,
  styles: [`
    :host { display: block; }
    .mp-wrap { position: relative; width: 100%; border-radius: 12px; overflow: hidden; z-index: 0; border: 1px solid var(--ion-color-step-150, #ddd); }
    .mp-wrap.fill { height: 100%; min-height: 240px; }
    .mp-host { width: 100%; height: 100%; }
    .mp-tools { position: absolute; top: 10px; left: 54px; right: 10px; z-index: 500; display: flex; gap: 8px; align-items: flex-start; pointer-events: none; }
    .mp-tools > * { pointer-events: auto; }
    .mp-grow { flex: 1; pointer-events: none; }
    .mp-search { position: relative; display: flex; flex: 0 1 340px; min-width: 0; box-shadow: 0 2px 8px rgba(0,0,0,.18); border-radius: 8px; }
    .mp-search input { flex: 1; min-width: 0; height: 34px; border: 0; padding: 0 10px; border-radius: 8px 0 0 8px; font: inherit; font-size: 13px; background: #fff; color: #222; outline: none; }
    .mp-search > button { height: 34px; border: 0; padding: 0 12px; border-radius: 0 8px 8px 0; background: var(--ion-color-primary, #3880ff); color: #fff; font-size: 13px; cursor: pointer; }
    .mp-search > button:disabled { opacity: .6; cursor: default; }
    .mp-results { position: absolute; top: 38px; left: 0; right: 0; background: #fff; border-radius: 8px; box-shadow: 0 4px 14px rgba(0,0,0,.2); max-height: 220px; overflow: auto; }
    .mp-results button { display: block; width: 100%; text-align: left; border: 0; background: none; padding: 8px 10px; font-size: 12.5px; color: #222; cursor: pointer; }
    .mp-results button:hover { background: #f1f4f9; }
    .mp-seg { display: flex; background: #fff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,.18); overflow: hidden; }
    .mp-seg button { height: 34px; border: 0; background: none; padding: 0 10px; font-size: 13px; color: #333; cursor: pointer; }
    .mp-seg button.on { background: var(--ion-color-primary, #3880ff); color: #fff; }
    .mp-btn { width: 34px; height: 34px; border: 0; border-radius: 8px; background: #fff; color: #333; font-size: 18px; box-shadow: 0 2px 8px rgba(0,0,0,.18); cursor: pointer; }
    .mp-wrap.mp-full { position: fixed; inset: 0; width: 100vw; height: 100vh !important; border: 0; border-radius: 0; z-index: 99999; background: #ddd; }
    .mp-max { display: grid; place-items: center; }
    .mp-full .mp-hint { bottom: 86px; }
    .mp-fullbar { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); z-index: 600; display: flex; align-items: center; gap: 10px;
      background: #fff; border-radius: 14px; padding: 8px 8px 8px 16px; box-shadow: 0 6px 24px rgba(0,0,0,.28); max-width: calc(100vw - 24px); }
    .mp-coords { font-size: 13px; color: #333; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mp-fullbar button { height: 38px; border-radius: 10px; padding: 0 18px; font-size: 14px; font-weight: 600; cursor: pointer; }
    .mp-cancel { border: 1px solid #ccd; background: #fff; color: #333; }
    .mp-ok { border: 0; background: var(--ion-color-primary, #3880ff); color: #fff; }
    .mp-hint { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 500; background: rgba(0,0,0,.66); color: #fff;
      font-size: 12.5px; padding: 5px 12px; border-radius: 999px; pointer-events: none; white-space: nowrap; }
    @media (max-width: 560px) { .mp-tools { flex-wrap: wrap; } .mp-search { flex-basis: 100%; } .mp-grow { display: none; } }
  `],
})
export class MapPickerComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() lat: number | null | undefined = null;
  @Input() lng: number | null | undefined = null;
  /** 0 = llena el alto del contenedor (el host debe tener alto). */
  @Input() height = 240;
  @Input() readonly = false;
  @Input() color = '#3880ff';
  /** Buscador, satélite y «mi ubicación». */
  @Input() tools = false;
  /** Punto de referencia (gris), p. ej. la planta del dispositivo. */
  @Input() refLat: number | null | undefined = null;
  @Input() refLng: number | null | undefined = null;
  @Input() refLabel = '';
  @Output() picked = new EventEmitter<{ lat: number; lng: number }>();
  /** Se emite al cancelar la pantalla completa si antes no había punto. */
  @Output() cleared = new EventEmitter<void>();
  @ViewChild('host', { static: true }) host!: ElementRef<HTMLDivElement>;
  @ViewChild('wrap', { static: true }) wrap!: ElementRef<HTMLDivElement>;

  full = false;
  private before: [number, number] | null = null;
  private placeholder?: Comment;
  private onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !this.full) return;
    e.stopPropagation(); e.preventDefault();          // que no cierre también el modal
    this.zone.run(() => this.closeFull(false));
  };

  query = '';
  searching = false;
  results: { label: string; lat: number; lng: number }[] = [];
  satellite = localStorage.getItem('mapSatellite') === '1';
  readonly canLocate = typeof navigator !== 'undefined' && !!navigator.geolocation;

  private map?: L.Map;
  private marker?: L.Marker | L.CircleMarker;
  private ref?: L.Marker;
  private street?: L.TileLayer;
  private sat?: L.LayerGroup;
  private ro?: ResizeObserver;

  constructor(private zone: NgZone, private cd: ChangeDetectorRef) {}

  private static pt(a: any, b: any): [number, number] | null {
    if (a === null || a === undefined || a === '' || b === null || b === undefined || b === '') return null;
    const x = Number(a), y = Number(b);
    return Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= 90 && Math.abs(y) <= 180 ? [x, y] : null;
  }
  private get point() { return MapPickerComponent.pt(this.lat, this.lng); }
  private get refPoint() { return MapPickerComponent.pt(this.refLat, this.refLng); }
  get hasPoint() { return !!this.point; }

  ngAfterViewInit() {
    const p = this.point, r = this.refPoint;
    this.map = L.map(this.host.nativeElement, { zoomControl: true, attributionControl: true })
      .setView(p || r || [23.6, -102.5], p ? 17 : r ? 15 : 4);
    this.street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' });
    this.sat = L.layerGroup([
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 18, attribution: '© Esri' }),
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 18 }),
    ]);
    (this.tools && this.satellite ? this.sat : this.street).addTo(this.map);
    this.drawRef();
    this.draw();
    if (!this.readonly) this.map.on('click', (e: L.LeafletMouseEvent) => this.zone.run(() => this.set(e.latlng.lat, e.latlng.lng)));
    // Dentro de un modal el contenedor cambia de tamaño al abrirse: el mapa debe recalcularse
    this.ro = new ResizeObserver(() => this.map?.invalidateSize());
    this.ro.observe(this.host.nativeElement);
  }

  ngOnChanges(ch: SimpleChanges) {
    if (!this.map) return;
    if (ch['refLat'] || ch['refLng']) this.drawRef();
    if (!ch['lat'] && !ch['lng']) return;
    this.draw();
    const p = this.point;
    if (p && !this.map.getBounds().pad(-0.1).contains(p)) this.map.setView(p, Math.max(this.map.getZoom(), 15));
  }

  setSatellite(on: boolean) {
    this.satellite = on;
    localStorage.setItem('mapSatellite', on ? '1' : '0');
    if (!this.map || !this.street || !this.sat) return;
    (on ? this.street : this.sat).remove();
    (on ? this.sat : this.street).addTo(this.map);
  }

  /** Coordenadas escritas («19.43, -99.13») o búsqueda de lugar en OpenStreetMap. */
  async search() {
    const q = this.query.trim();
    if (!q) return;
    const m = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (m && MapPickerComponent.pt(m[1], m[2])) { this.go({ label: q, lat: +m[1], lng: +m[2] }); return; }
    this.searching = true;
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=es&q=' + encodeURIComponent(q));
      const list = r.ok ? await r.json() : [];
      this.results = (Array.isArray(list) ? list : []).map((x: any) => ({ label: x.display_name, lat: +x.lat, lng: +x.lon }));
      if (!this.results.length) this.results = [{ label: 'Sin resultados', lat: NaN, lng: NaN }];
    } catch { this.results = [{ label: 'No se pudo buscar', lat: NaN, lng: NaN }]; }
    this.searching = false;
    this.cd.detectChanges();
  }

  go(r: { lat: number; lng: number; label?: string }) {
    this.results = [];
    if (!Number.isFinite(r.lat)) return;
    this.map?.setView([r.lat, r.lng], 17);
    this.set(r.lat, r.lng);
  }

  locate() {
    navigator.geolocation.getCurrentPosition(
      pos => this.zone.run(() => this.go({ lat: pos.coords.latitude, lng: pos.coords.longitude })),
      () => {}, { enableHighAccuracy: true, timeout: 10000 });
  }

  private set(lat: number, lng: number) {
    this.lat = +lat.toFixed(6); this.lng = +lng.toFixed(6);
    this.draw();
    this.picked.emit({ lat: this.lat, lng: this.lng });
    this.cd.detectChanges();
  }

  private draw() {
    if (!this.map) return;
    const p = this.point;
    if (!p) { this.marker?.remove(); this.marker = undefined; return; }
    if (this.marker) { this.marker.setLatLng(p); return; }
    if (!this.tools) {
      this.marker = L.circleMarker(p, { radius: 9, color: '#fff', weight: 3, fillColor: this.color, fillOpacity: 1 }).addTo(this.map);
      return;
    }
    const icon = L.divIcon({ className: 'mp-pin', html: `<span style="display:block;width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.45);background:${this.color}"></span>`, iconSize: [26, 26], iconAnchor: [13, 30] });
    const mk = L.marker(p, { icon, draggable: !this.readonly, keyboard: false }).addTo(this.map);
    mk.on('dragend', () => this.zone.run(() => { const ll = mk.getLatLng(); this.set(ll.lat, ll.lng); }));
    this.marker = mk;
  }

  private drawRef() {
    this.ref?.remove(); this.ref = undefined;
    const r = this.refPoint;
    if (!this.map || !r) return;
    this.ref = L.marker(r, { icon: L.divIcon({ className: 'mp-ref', iconSize: [12, 12],
      html: '<span style="display:block;width:12px;height:12px;box-sizing:border-box;border-radius:50%;background:#64748b;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>' }), interactive: !!this.refLabel, keyboard: false }).addTo(this.map);
    if (this.refLabel) this.ref.bindTooltip(this.refLabel);
  }

  /** Pantalla completa: el mapa se mueve a <body> (dentro de un modal `position: fixed` no cubre toda la pantalla). */
  openFull() {
    const el = this.wrap.nativeElement;
    this.before = this.point;
    this.placeholder = document.createComment('map-picker');
    el.parentNode?.insertBefore(this.placeholder, el);
    document.body.appendChild(el);
    this.full = true;
    document.addEventListener('keydown', this.onKey, true);
    this.cd.detectChanges();
    setTimeout(() => {
      this.map?.invalidateSize();
      const p = this.point;
      if (p) this.map?.setView(p, Math.max(this.map.getZoom(), 17));
    }, 50);
  }

  /** keep = true deja el punto elegido; false regresa al de antes de abrir. */
  closeFull(keep: boolean) {
    if (!this.full) return;
    if (!keep && !this.readonly) {
      const b = this.before, p = this.point;
      if (b && (!p || b[0] !== p[0] || b[1] !== p[1])) this.set(b[0], b[1]);
      else if (!b && p) { this.lat = null; this.lng = null; this.draw(); this.cleared.emit(); }
    }
    this.full = false;
    document.removeEventListener('keydown', this.onKey, true);
    const el = this.wrap.nativeElement;
    if (this.placeholder?.parentNode) { this.placeholder.parentNode.insertBefore(el, this.placeholder); this.placeholder.remove(); }
    this.placeholder = undefined;
    this.cd.detectChanges();
    setTimeout(() => {
      this.map?.invalidateSize();
      const p = this.point;
      if (p) this.map?.panTo(p);
    }, 50);
  }

  ngOnDestroy() {
    document.removeEventListener('keydown', this.onKey, true);
    if (this.full) { this.wrap.nativeElement.remove(); this.placeholder?.remove(); }
    this.ro?.disconnect(); this.map?.remove();
  }
}
