import { requestWidgetPng } from 'src/app/widgets/widget-png';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { WIDGET_LIVE } from 'src/app/widgets/widget-live';
import { FormsModule } from '@angular/forms';
import {
  IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader,
  IonTitle, IonModal, IonInput, IonText, IonToggle, IonLabel
} from '@ionic/angular/standalone';
import { NgxColorsModule } from 'ngx-colors';
import { addIcons } from 'ionicons';
import { ellipsisVertical, pencilOutline, trashOutline, checkmark, moveOutline, locationOutline } from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { WebSocketService } from 'src/app/services/web-socket.service';
import * as L from 'leaflet';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'assets/leaflet/marker-icon-2x.png',
  iconUrl: 'assets/leaflet/marker-icon.png',
  shadowUrl: 'assets/leaflet/marker-shadow.png'
});

export interface PlantMapData {
  [key: string]: any;
}

@Component({
  selector: 'app-plant-map',
  templateUrl: './plant-map.component.html',
  styleUrls: ['./plant-map.component.scss'],
  standalone: true,
  imports: [FormsModule, CommonModule, NgxColorsModule, IonCard, IonCardTitle, IonCardContent, IonButtons, IonIcon, IonToolbar, IonPopover, IonContent, IonList, IonItem, IonFab, IonFabButton, IonHeader, IonTitle,
    IonModal, IonInput, IonText, IonLabel, CdkDragHandle, IonToggle],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PlantMapComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
  widgetData: any = {}
  copyWidgetData: any = {}
  isModalOpen = false;
  mapId = 'plant-map-' + Math.random().toString(36).substring(2, 10);
  hasCoordinates = true;
  private map: any = null;
  private markers: any[] = [];
  private machines: any[] = [];
  private resizeObserver!: ResizeObserver;
  private wsSub: { ws: WebSocket, unsubscribe: () => void } | null = null;

  @Input() data: PlantMapData = {};
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  /** Editor genérico (Fase 2): si alguien escucha, "Editar" se delega en la página. */
  @Output() edit = new EventEmitter<void>();

  /** Pausa propia del widget (la pone el host). */
  live = inject(WIDGET_LIVE, { optional: true });

  constructor(
    private changeDetector: ChangeDetectorRef,
    private ws: WebSocketService,
    private api: ApiService) {
    addIcons({ moveOutline, ellipsisVertical, pencilOutline, trashOutline, checkmark, locationOutline });
  }

  ngOnInit() {
    this.widgetData = this.data
  }
  ngAfterViewInit() {
    setTimeout(() => this.loadPlant(), 50);
  }
  ngOnDestroy() {
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this.wsSub) {
      this.wsSub.unsubscribe();
      this.wsSub = null;
    }
    if (this.map) this.map.remove();
  }
  private parseCoordinates(point: any): { lat: number, lng: number } | null {
    if (!point) return null;
    if (typeof point === 'object' && point.x !== undefined && point.y !== undefined) {
      return { lng: Number(point.x), lat: Number(point.y) };
    }
    if (typeof point === 'string') {
      const match = point.replace('(', '').replace(')', '').split(',');
      if (match.length == 2) {
        return { lng: Number(match[0]), lat: Number(match[1]) };
      }
    }
    return null;
  }
  // ---------------------------------------------------------------- Qué se muestra (2026-12-05)
  // Planta (por defecto), dispositivos con su ubicación real y puntos propios; zoom, etiquetas y estilo del mapa.
  private get showPlant(): boolean { return this.widgetData?.showPlant !== 'N'; }
  private get showDevices(): boolean { return this.widgetData?.showDevices !== 'N'; }
  private get showLabels(): boolean { return this.widgetData?.showLabels === 'Y'; }
  private get customPoints(): { label: string; lat: number; lng: number; color: string }[] {
    return (Array.isArray(this.widgetData?.points) ? this.widgetData.points : [])
      .map((p: any) => ({ label: String(p?.label || 'Punto'), lat: Number(p?.lat), lng: Number(p?.lng), color: /^#[0-9a-f]{3,8}$/i.test(p?.color || '') ? p.color : '#3880ff' }))
      .filter((p: any) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180);
  }
  emptyText = '';

  ngOnChanges(ch: SimpleChanges) {
    if (ch['data'] && !ch['data'].firstChange) {
      this.widgetData = this.data;
      this.resetMap();
      setTimeout(() => this.loadPlant(), 50);
    }
  }
  private resetMap() {
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this.map) { this.map.remove(); this.map = null; }
    this.markers = [];
  }

  loadPlant() {
    const userData = JSON.parse(String(localStorage.getItem('userData')));
    const companyId = userData?.Company?.CompanyId;
    const orgId = this.widgetData.organization_id;
    const orgReq = this.showPlant && companyId ? this.api.GetRequestRender(`organizations/${companyId}`, false) : Promise.resolve(null);
    const machReq = this.showDevices && orgId ? this.api.GetRequestRender(`machinesByOrganizations?organizations=${orgId}`, false) : Promise.resolve(null);
    Promise.all([orgReq, machReq]).then(([orgRes, machinesRes]: any[]) => {
      const org = (orgRes?.items || []).find((o: any) => o.OrganizationId == orgId);
      const plant = this.showPlant ? this.parseCoordinates(org?.Coordinates) : null;
      this.machines = machinesRes?.items || [];
      const located = this.machines.some((m: any) => this.machineCoords(m));
      if (!plant && !located && !this.customPoints.length) {
        this.hasCoordinates = false;
        this.emptyText = this.showPlant && !this.customPoints.length ? 'Esta organización no tiene ubicación. Captúrala en Organizaciones o agrega un punto al editar.' : 'Sin puntos que mostrar. Edita el widget para agregarlos.';
        this.changeDetector.detectChanges();
        return;
      }
      this.hasCoordinates = true;
      this.changeDetector.detectChanges();
      setTimeout(() => {
        this.initMap(plant, org?.Name);
        if (this.markers.length) { this.refreshAlertStatus(); this.startSubscription(); }
      });
    }).catch(() => { this.hasCoordinates = false; this.emptyText = 'No se pudo cargar el mapa'; this.changeDetector.detectChanges(); });
  }
  private machineCoords(m: any): { lat: number; lng: number } | null {
    const lat = Number(m?.latitude), lng = Number(m?.longitude);
    return m?.latitude !== null && m?.latitude !== undefined && m?.latitude !== '' && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }
  private esc(v: any): string { return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[c]); }
  private label(marker: any, text: string) {
    if (this.showLabels && text) marker.bindTooltip(this.esc(text), { permanent: true, direction: 'top', offset: [0, -8], className: 'pm-label' });
  }
  private initMap(plant: { lat: number, lng: number } | null, plantName?: string) {
    if (this.map || !document.getElementById(this.mapId)) return;
    const all: [number, number][] = [];
    this.map = L.map(this.mapId, { zoomControl: this.widgetData?.zoomButtons !== 'N' });
    const tiles: Record<string, [string, string]> = {
      streets: ['https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', '© OpenStreetMap'],
      satellite: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 'Tiles © Esri'],
      dark: ['https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', '© OpenStreetMap © CARTO'],
    };
    const [url, attribution] = tiles[this.widgetData?.mapStyle] || tiles['streets'];
    L.tileLayer(url, { attribution, maxZoom: 19 }).addTo(this.map);

    if (plant) {
      const m = L.marker([plant.lat, plant.lng]).addTo(this.map).bindPopup(`<strong>${this.esc(plantName || this.widgetData.name || 'Planta')}</strong>`);
      this.label(m, plantName || 'Planta');
      all.push([plant.lat, plant.lng]);
    }
    // Dispositivos: con ubicación propia van en su lugar; sin ella, de referencia alrededor de la planta
    const loose = this.machines.filter((m: any) => !this.machineCoords(m));
    const angleStep = loose.length ? (2 * Math.PI / loose.length) : 0;
    const radius = 0.00035;
    this.referential = false;
    let li = 0;
    this.machines.forEach((machine: any) => {
      let at = this.machineCoords(machine);
      if (!at) {
        if (!plant) return;
        const angle = li++ * angleStep;
        at = { lat: plant.lat + (loose.length > 1 ? Math.sin(angle) * radius : radius), lng: plant.lng + (loose.length > 1 ? Math.cos(angle) * radius : 0) };
        this.referential = true;
      }
      const marker = L.circleMarker([at.lat, at.lng], { radius: 9, color: '#2dd36f', fillColor: '#2dd36f', fillOpacity: 0.9, weight: 2 }).addTo(this.map);
      marker.bindPopup(this.buildPopup(machine, false));
      this.label(marker, machine.machine_name);
      (marker as any)._machineId = machine.machine_id;
      this.markers.push(marker);
      all.push([at.lat, at.lng]);
    });
    this.customPoints.forEach(p => {
      const marker = L.circleMarker([p.lat, p.lng], { radius: 8, color: '#ffffff', fillColor: p.color, fillOpacity: 1, weight: 2 }).addTo(this.map);
      marker.bindPopup(`<strong>${this.esc(p.label)}</strong>`);
      this.label(marker, p.label);
      all.push([p.lat, p.lng]);
    });

    const zoom = Number(this.widgetData?.zoom);
    if (Number.isFinite(zoom) && zoom >= 2) this.map.setView(all[0], Math.min(19, zoom));
    else if (all.length > 1) this.map.fitBounds(L.latLngBounds(all), { padding: [36, 36], maxZoom: 18 });
    else this.map.setView(all[0], 17);
    this.changeDetector.detectChanges();

    setTimeout(() => {
      const container = document.getElementById(this.mapId);
      if (container) {
        this.resizeObserver = new ResizeObserver(() => {
          setTimeout(() => this.map && this.map.invalidateSize(), 100);
        });
        this.resizeObserver.observe(container);
      }
    }, 100);
  }
  /** Hay dispositivos sin ubicación propia dibujados alrededor de la planta. */
  referential = false;
  private buildPopup(machine: any, hasOpenAlert: boolean): string {
    const status = hasOpenAlert
      ? `<span style="color:#eb445a;font-weight:600;">Alerta abierta</span>`
      : `<span style="color:#2dd36f;font-weight:600;">Operando</span>`;
    return `<strong>${this.esc(machine?.machine_name)}</strong><br>${status}`;
  }
  refreshAlertStatus() {
    this.api.GetRequestRender(`alertsByOrganizations/pendings?organizations=${this.widgetData.organization_id}`, false).then((response: any) => {
      const openMachineIds = new Set((response.items || []).map((a: any) => a.machine_id));
      this.markers.forEach((marker: any) => {
        const machine = this.machines.find((m: any) => m.machine_id == marker._machineId);
        const hasOpenAlert = openMachineIds.has(marker._machineId);
        marker.setStyle({
          color: hasOpenAlert ? '#eb445a' : '#2dd36f',
          fillColor: hasOpenAlert ? '#eb445a' : '#2dd36f'
        });
        marker.setPopupContent(this.buildPopup(machine, hasOpenAlert));
      });
    })
  }
  startSubscription() {
    if (this.wsSub) {
      this.wsSub.unsubscribe();
      this.wsSub = null;
    }
    this.ws.SuscribeById(
      { organization_id: this.widgetData.organization_id },
      "alerts",
      () => {
        this.refreshAlertStatus();
      }
    , this.live).then((sub) => {
      this.wsSub = sub;
    }).catch(err => console.log(err));
  }
  /** Imagen PNG de este widget. */
  downloadPng() { requestWidgetPng({ id: this.data?.['dashboard_id'] }); }

  deleteChart() {
    this.remove.emit(this.widgetData.id);
  }
  duplicateChart() {
    this.duplicate.emit(this.widgetData.id);
  }
  editChart() {
    if (this.edit.observed) { this.edit.emit(); return; }
    this.copyWidgetData = JSON.parse(JSON.stringify(this.widgetData))
    this.isModalOpen = true;
  }
  updateChartDB() {
    const body = {
      name: this.copyWidgetData.name,
      user_id: 1,
      color: this.copyWidgetData.color,
      border_flag: this.copyWidgetData.borderFlag,
      updated_by: 1,
      parameters: {
        widgetType: this.copyWidgetData.widgetType
      }
    }
    this.api.PutRequestRender('dashboards/' + this.widgetData.dashboard_id, body).then((response: any) => {
      this.widgetData = JSON.parse(JSON.stringify(this.copyWidgetData))
      this.data = this.widgetData
      this.isModalOpen = false
      this.changeDetector.detectChanges()
    })
  }
  isDarkColor(hexColor: string): boolean {
    const hex = hexColor.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luma < 128;
  }
  get widgetTextColor(): string {
    return this.isDarkColor(this.widgetData.color) ? 'white' : 'black';
  }
}
