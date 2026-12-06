import { requestWidgetPng } from 'src/app/widgets/widget-png';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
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
export class PlantMapComponent implements OnInit, AfterViewInit, OnDestroy {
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
  loadPlant() {
    const userData = JSON.parse(String(localStorage.getItem('userData')));
    const companyId = userData?.Company?.CompanyId;
    this.api.GetRequestRender(`organizations/${companyId}`, false).then((response: any) => {
      const org = (response.items || []).find((o: any) => o.OrganizationId == this.widgetData.organization_id);
      const coords = this.parseCoordinates(org?.Coordinates);
      if (!coords) {
        this.hasCoordinates = false;
        this.changeDetector.detectChanges();
        return;
      }
      this.hasCoordinates = true;
      this.changeDetector.detectChanges();
      this.api.GetRequestRender(`machinesByOrganizations?organizations=${this.widgetData.organization_id}`, false).then((machinesRes: any) => {
        this.machines = machinesRes.items || [];
        this.initMap(coords);
        this.refreshAlertStatus();
        this.startSubscription();
      })
    })
  }
  private initMap(coords: { lat: number, lng: number }) {
    if (this.map) return;
    this.map = L.map(this.mapId).setView([coords.lat, coords.lng], 17);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(this.map);

    L.marker([coords.lat, coords.lng]).addTo(this.map).bindPopup(`<strong>${this.widgetData.name || 'Planta'}</strong>`);

    const angleStep = this.machines.length ? (2 * Math.PI / this.machines.length) : 0;
    const radius = 0.00035;
    this.machines.forEach((machine: any, i: number) => {
      const angle = i * angleStep;
      const lat = coords.lat + (this.machines.length > 1 ? Math.sin(angle) * radius : 0);
      const lng = coords.lng + (this.machines.length > 1 ? Math.cos(angle) * radius : 0);
      const marker = L.circleMarker([lat, lng], {
        radius: 9,
        color: '#2dd36f',
        fillColor: '#2dd36f',
        fillOpacity: 0.9,
        weight: 2
      }).addTo(this.map);
      marker.bindPopup(this.buildPopup(machine, false));
      (marker as any)._machineId = machine.machine_id;
      this.markers.push(marker);
    });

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
  private buildPopup(machine: any, hasOpenAlert: boolean): string {
    const status = hasOpenAlert
      ? `<span style="color:#eb445a;font-weight:600;">Alerta abierta</span>`
      : `<span style="color:#2dd36f;font-weight:600;">Operando</span>`;
    return `<strong>${machine.machine_name}</strong><br>${status}`;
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
    ).then((sub) => {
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
