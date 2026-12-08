import { ChangeDetectorRef, CUSTOM_ELEMENTS_SCHEMA, Component, OnInit, ViewChild, ElementRef, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { addIcons } from 'ionicons';
import { ellipsisVerticalOutline, chevronForwardOutline, checkmarkOutline, addOutline, trashOutline, pencilOutline, menuOutline, timeOutline, optionsOutline, imageOutline, locationOutline } from 'ionicons/icons';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButton, IonButtons, IonIcon, IonMenuButton, IonItem,
  IonInput, IonText, IonLabel
} from '@ionic/angular/standalone';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { HeightTable } from "../../../models/tables.prime";
import { ApiService } from "../../../services/api.service";
import { AlertsService } from "../../../services/alerts.service";
import { ToggleMenu } from 'src/app/models/design';
import { Truncate } from "../../../models/math.operations";
import { Dialog } from "primeng/dialog";
import { PrimeTemplate } from "primeng/api";
import { DialogModule } from 'primeng/dialog';
import { IonBreadcrumb, IonBreadcrumbs } from '@ionic/angular/standalone';
import { ConfirmationService } from "primeng/api";
import { resizeImageFile } from 'src/app/models/image-resize';
import { LocationFieldComponent } from 'src/app/components/map-picker/location-field.component';

import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-organizations',
  templateUrl: './organizations.page.html',
  styleUrls: ['./organizations.page.scss'],
  standalone: true,
  imports: [ThemeToggleComponent, IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule, IonButtons, IonMenuButton,
    IonButton, IonIcon, IonBreadcrumbs, IonBreadcrumb, SelectModule, PrimeTemplate, TableModule, ButtonModule,
    DialogModule, Dialog, InputIconModule, IconFieldModule, IonInput, InputTextModule, LocationFieldComponent
  ]
})
export class OrganizationsPage implements OnInit {

  @ViewChild('regionContainer', { static: false }) regionContainer!: ElementRef;
  modalSize: string = '';
  private resizeObserver!: ResizeObserver;
  scrollHeight: string = '550px';
  rowsPerPage: number = 50;
  rowsPerPageOptions: number[] = [10, 25, 50];  

  protected readonly ToggleMenu = ToggleMenu;
  userData: any = {};
  companyId: number | undefined;  
  dbData: any = {};
  searchValueDB: string = '';
  
  selectedOrg: any[] = [];
  isNewFlag: boolean = true;
  isModalOpen: boolean = false;
  /** Imagen tocada en el modal: se guarda aparte (admin/organizations). La dirección se llena sola mientras no la escriban. */
  imageChanged = false;
  autoLocation = true;

  org: any = {    
    OrganizationId: null,
    CompanyId: null,
    Code: '',
    Name: '',
    Location: '',
    WorkMethod: '',
    BuId: null,
    Coordinates: null as { lng: any, lat: any } | null
  };

  types: any = [
    { label: 'Manufactura por procesos', value: 'PROCESS_MANUFACTURING'},
    { label: 'Manufactura discreta', value: 'DISCRETE_MANUFACTURING'}
  ]  
  

  constructor(
    private apiService: ApiService,
    public alerts: AlertsService,
    private changeDetector: ChangeDetectorRef,
    private confirmationService: ConfirmationService    
  ) {
    addIcons({imageOutline,locationOutline,menuOutline,pencilOutline,optionsOutline,checkmarkOutline,addOutline,ellipsisVerticalOutline,chevronForwardOutline,trashOutline,timeOutline});
  }

  ngOnInit() {    
    this.userData = JSON.parse(String(localStorage.getItem("userData")));
    if (this.userData ) {
      this.companyId = this.userData.Company.CompanyId;    
      this.RefreshTables();
    }
  }

  ngAfterViewInit() {
    this.ObserveResize();
  }

  ngOnDestroy() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
  }

  RefreshTables() {
    let clause = `organizations/${this.companyId}`;
    this.apiService.GetRequestRender(clause).then((response: any) => {
      response.totalResults == 0 && this.alerts.Warning(response.message);
      this.dbData = response;      
    });

    this.searchValueDB = '';
  }
  
  GetScrollHeight(): string {
    return this.scrollHeight;
  }

  ObserveResize() {
    if (this.regionContainer) {
      this.resizeObserver = new ResizeObserver(entries => {
        for (let entry of entries) {
          this.scrollHeight = HeightTable(entry.contentRect.height);
        }
      });

      this.resizeObserver.observe(this.regionContainer.nativeElement);
    }
  }

  OnFilterGlobal(event: Event, table: any) {
    const target = event.target as HTMLInputElement;
    table.filterGlobal(target.value, 'contains');
  }

  OpenAsNewOrganization() {
    this.resetOrganization()
    this.isNewFlag = true
    this.isModalOpen = true;
    this.org.CompanyId = this.companyId;
    const contentPart = document.querySelector('ion-modal.dispach-modal')?.shadowRoot?.querySelector('[part="content"]');
    if (contentPart) {
      const rect = contentPart.getBoundingClientRect();
      this.modalSize = `Modal: ${Truncate(rect.width)} x ${Truncate(rect.height)} | Viewport: ${window.innerWidth} (${((rect.width / window.innerWidth) * 100).toFixed(2)}%)`;
    }
  }

  resetOrganization() {//se reinician los datos del usuario nuevo o a editar
    this.org = {
      OrganizationId: null,
      CompanyId: this.companyId,
      Code: '',
      Name: '',
      Location: '',
      WorkMethod: '',
      BuId: null,
      Coordinates: null
    };
    this.imageChanged = false;
    this.autoLocation = true;
  }

  // Extrae {lat, lng} de los distintos formatos en los que puede venir Coordinates (objeto {lat,lng}, punto {x,y} de Postgres, o string "(x,y)")
  private parseCoordinates(coordinates: any): { lat: number, lng: number } | null {
    if (!coordinates) return null;

    if (typeof coordinates === 'object') {
      if (coordinates.lat != null && coordinates.lng != null) {
        return { lat: Number(coordinates.lat), lng: Number(coordinates.lng) };
      }
      if (coordinates.x != null && coordinates.y != null) {
        return { lat: Number(coordinates.y), lng: Number(coordinates.x) };
      }
      return null;
    }

    if (typeof coordinates === 'string') {
      const parts = coordinates.replace('(', '').replace(')', '').split(',');
      if (parts.length === 2 && !isNaN(Number(parts[0])) && !isNaN(Number(parts[1]))) {
        return { lng: Number(parts[0]), lat: Number(parts[1]) };
      }
    }

    return null;
  }

  get isCoordinatesValid(): boolean {
    const coords = this.org?.Coordinates;
    return coords?.lat != null && coords?.lng != null && !isNaN(coords.lat) && !isNaN(coords.lng);
  }

  private normalizeCoordinates(org: any) {
    if (org.Coordinates && typeof org.Coordinates === 'object') {
      const lng = org.Coordinates.lng;
      const lat = org.Coordinates.lat;

      // Verificar que lng y lat no sean undefined ni null
      if (lng != null && lat != null) {
        org.Coordinates = `(${lng},${lat})`;
      } else {
        org.Coordinates = `(${org.Coordinates.x},${org.Coordinates.y})`;
      }
    }
  }

  AddOrEditOrganization() {
    if (!this.isCoordinatesValid) {
      this.alerts.Warning('Debe fijar las coordenadas de la organización, manualmente o seleccionando un punto en el mapa');
      return;
    }
    this.normalizeCoordinates(this.org);
    this.org.WorkMethod = this.WorkMethodFormat(this.org.WorkMethod);
    const { Image, ...data } = this.org;      // el logo va aparte (saveImage)
    const itemsArray = [data];
    const code = data.Code;
    if (this.isNewFlag) {
        const payload = {
          items: itemsArray
        };

        this.apiService.PostRequestRender('organizations', payload).then(async (response: any) => {
          if (response.errorsExistFlag) {
            this.alerts.Info(response.message);
          } else {
            this.alerts.Success(response.message);
            await this.saveImage(null, code);

            setTimeout(() => {
              this.RefreshTables();
            }, 1500);

          }
        });
        this.isModalOpen = false
    } else {
      const orgForUpdate = data;
      this.apiService.PutRequestRender('organizations/' + this.org.OrganizationId, orgForUpdate).then(async (response: any) => {
        if (response.errorsExistFlag) {
          this.alerts.Info(response.message);
        } else {
          this.alerts.Success(response.message);
          await this.saveImage(orgForUpdate.OrganizationId, code);
          this.isNewFlag = true
          this.isModalOpen = false
          this.RefreshTables()
        }
      });
    }
    this.alerts.HideLoading();
  }

  async DeleteOrganizations() {
    if (this.selectedOrg.length === 0) {
      this.alerts.Warning("Seleccione algún elemento para eliminar");
      return;
    }

    const payload = {
      items: this.selectedOrg
    }    

    this.confirmationService.confirm({
      message: '¿Está seguro de que desea eliminar los elementos seleccionados?',
      header: 'Confirm',
      icon: 'fas fa-circle-exclamation',
      rejectButtonProps: {
        label: 'No',
        severity: 'secondary',
        variant: 'text'
      },
      acceptButtonProps: {
        severity: 'danger',
        label: 'Si'
      },
      accept: async () => {
        try {
          this.apiService.DeleteMultipleRequestRender('organizations', payload).then(async (response: any) => {
            if (!response.errorsExistFlag) {
              this.alerts.Success("Eliminación exitosa");
              this.RefreshTables();
              this.selectedOrg = [];
            } else {
              this.alerts.Info(response.error);
            }
          });

        } catch (error) {
          console.error('Error al eliminar:', error);
          this.alerts.Error('Error al eliminar');
        }
      }
    });

  }

  EditOrganization(org: any) {
    this.org = { ...org };
    const coords = this.parseCoordinates(org.Coordinates);
    this.org.Coordinates = coords;
    this.org.Image = null;
    this.imageChanged = false;
    this.autoLocation = !org.Location;
    this.isNewFlag = false
    this.isModalOpen = true
    this.org.WorkMethod = org.WorkMethod === 'PROCESOS' ? 'PROCESS_MANUFACTURING' : org.WorkMethod === 'DISCRETA' ? 'DISCRETE_MANUFACTURING' : org.WorkMethod;
    this.changeDetector.detectChanges()
    // El logo no viene en la lista: se pide a la organización
    this.apiService.GetRequestRenderQuiet('organizations/' + org.OrganizationId + '/dashboard-settings').then((r: any) => {
      if (r?.status === 200 && !this.imageChanged && this.org.OrganizationId === org.OrganizationId) {
        this.org.Image = r.data?.brand?.image || null;
        this.changeDetector.detectChanges();
      }
    });
  }

  /** Punto elegido en el mapa o escrito; la dirección se completa sola si no la escribieron. */
  async onCoords(v: { lat: number, lng: number } | null) {
    this.org.Coordinates = v;
    if (!v || !this.autoLocation) return;
    const addr = await this.getAddressFromCoords(v.lat, v.lng);
    if (addr && this.org.Coordinates === v) { this.org.Location = String(addr); this.changeDetector.detectChanges(); }
  }

  async onOrgImage(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try { this.org.Image = await resizeImageFile(file, 256); this.imageChanged = true; }
    catch (e: any) { this.alerts.Info(e?.message || 'No se pudo usar la imagen'); }
    this.changeDetector.detectChanges();
  }

  /** Guarda el logo con admin/organizations (la organización nueva se busca por código tras crearla). */
  private async saveImage(orgId: any, code: string) {
    if (!this.imageChanged) return;
    const image = this.org.Image || null;
    this.imageChanged = false;
    if (!orgId) {
      const r: any = await this.apiService.GetRequestRenderQuiet('organizations/' + this.companyId);
      orgId = (r?.data?.items || []).find((o: any) => String(o.Code).toUpperCase() === String(code).toUpperCase())?.OrganizationId;
      if (!orgId) return;
    }
    const r: any = await this.apiService.PutRequestRenderQuiet('admin/organizations/' + orgId, { image, ...(image ? { icon: null } : {}) });
    if (!r || r.status >= 300) this.alerts.Info(r?.status === 403 ? 'El logo solo lo cambia un Super Administrador' : 'No se pudo guardar el logo');
  }

  formatPoint(point: any): string {
    if (!point) return '';
    
    // Si el point tiene propiedades x e y
    if (point.x !== undefined && point.y !== undefined) {
      return `(${point.x}, ${point.y})`;
    }
    
    // Si es un array
    if (Array.isArray(point)) {
      return `(${point[0]}, ${point[1]})`;
    }
    
    // Si ya es una string
    if (typeof point === 'string') {
      return point;
    }
    
    return point.toString();
  }
  
  async getAddressFromCoords(lat: number, lng: number): Promise<String | null> {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;

    try {
      const response = await fetch(url);
      const data = await response.json();

      if (!data.display_name?.trim()){
        return 'Dirección no disponible';
      } else {
        return data.display_name;
      }      
    } catch (error) {
      console.log('Error al obtener dirección');
      return null;
    }
  }

  WorkMethodFormat(mfgType: string) {
    return mfgType === 'PROCESS_MANUFACTURING' ? 'PROCESOS' : mfgType === 'DISCRETE_MANUFACTURING' ? 'DISCRETA' : 'NA';
  }

  ClearData(table: any) {
    table.clear();
    this.searchValueDB = '';
  }

}
