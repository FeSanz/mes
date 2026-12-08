import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AlertController, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonModal, IonSpinner, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { businessOutline, callOutline, chatbubbleOutline, checkmarkOutline, closeOutline, homeOutline, mailOutline, menuOutline,
  peopleOutline, personAddOutline, refreshOutline, timeOutline } from 'ionicons/icons';
import { ApiService } from '../../services/api.service';
import { AlertsService } from '../../services/alerts.service';
import { ToggleMenu } from 'src/app/models/design';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

type Status = 'pending' | 'approved' | 'rejected' | 'unconfirmed';

/**
 * Solicitudes de acceso (2026-12-08), solo el equipo de la plataforma (el backend lo valida).
 * Aprobar: compañía propia (crea compañía, organización y administrador) o unir a organizaciones existentes con un rol.
 * En ambos casos le llega la invitación por correo.
 */
@Component({
  selector: 'app-access-requests',
  templateUrl: './access-requests.page.html',
  styleUrls: ['./access-requests.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, ThemeToggleComponent, IonModal, IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonMenuButton, IonButton, IonIcon, IonSpinner],
})
export class AccessRequestsPage {
  protected readonly ToggleMenu = ToggleMenu;
  readonly tabs: { key: Status; label: string }[] = [
    { key: 'pending', label: 'Pendientes' }, { key: 'approved', label: 'Aprobadas' },
    { key: 'rejected', label: 'Rechazadas' }, { key: 'unconfirmed', label: 'Sin confirmar' },
  ];
  tab: Status = 'pending';
  items: any[] = [];
  loading = false;
  denied = false;
  busyId: number | null = null;

  constructor(private api: ApiService, private alerts: AlertsService, private alertCtrl: AlertController, private cd: ChangeDetectorRef) {
    addIcons({ businessOutline, callOutline, chatbubbleOutline, checkmarkOutline, closeOutline, homeOutline, mailOutline, menuOutline,
      peopleOutline, personAddOutline, refreshOutline, timeOutline });
  }

  ionViewWillEnter() { this.load(); }

  setTab(t: Status) { this.tab = t; this.load(); }

  async load() {
    this.loading = true;
    const r = await this.api.GetRequestRenderQuiet('admin/access-requests?status=' + this.tab);
    this.loading = false;
    this.denied = r?.status === 403;
    this.items = r && r.status === 200 ? r.data?.items || [] : [];
    this.cd.detectChanges();
  }

  private changed() { window.dispatchEvent(new CustomEvent('access-requests:changed')); }

  // ── Aprobar ──
  appr: any = null;                       // solicitud en el diálogo
  apprMode: 'new' | 'join' = 'new';
  companies: any[] = [];
  roles: any[] = [];
  companyId: number | null = null;
  orgIds: number[] = [];
  roleId: number | null = null;
  apprSaving = false;

  async approve(it: any) {
    this.appr = it;
    this.apprMode = 'new';
    this.orgIds = [];
    this.roleId = null;
    if (!this.companies.length) {
      const r = await this.api.GetRequestRenderQuiet('admin/access-requests/targets');
      this.companies = r?.data?.companies || [];
      this.roles = r?.data?.roles || [];
    }
    const norm = (v: string) => String(v || '').trim().toLowerCase();
    const match = this.companies.find(c => norm(c.name) === norm(it.company_name));
    this.companyId = match ? match.company_id : null;
    if (match) this.apprMode = 'join';
    this.pickCompany(this.companyId);
    this.cd.detectChanges();
  }

  get company(): any { return this.companies.find(c => c.company_id === this.companyId) || null; }
  get roleChoices(): any[] { return this.roles.filter(r => r.company_id == null || r.company_id === this.companyId); }

  pickCompany(id: any) {
    this.companyId = id == null || id === '' ? null : Number(id);
    const orgs = this.company?.organizations || [];
    this.orgIds = orgs.length === 1 ? [orgs[0].organization_id] : [];
    const viewer = this.roleChoices.find(r => r.key === 'visualizador');
    if (!this.roleChoices.some(r => r.role_id === this.roleId)) this.roleId = viewer ? viewer.role_id : null;
  }
  hasOrg(id: number) { return this.orgIds.includes(id); }
  toggleOrg(id: number, on: boolean) { this.orgIds = on ? [...new Set([...this.orgIds, id])] : this.orgIds.filter(x => x !== id); }

  get apprValid(): boolean { return this.apprMode === 'new' || (!!this.companyId && this.orgIds.length > 0 && !!this.roleId); }

  closeApprove() { if (!this.apprSaving) this.appr = null; }

  async confirmApprove() {
    const it = this.appr;
    if (!it || !this.apprValid || this.apprSaving) return;
    this.apprSaving = true;
    this.busyId = it.request_id;
    const body = this.apprMode === 'join' ? { mode: 'join', organization_ids: this.orgIds, role_id: this.roleId } : { mode: 'new' };
    const r = await this.api.PostRequestRenderQuiet('admin/access-requests/' + it.request_id + '/approve', body);
    this.apprSaving = false;
    this.busyId = null;
    if (r && r.status < 300 && !r.data?.errorsExistFlag) {
      this.appr = null;
      if (this.apprMode === 'new') this.companies = [];   // hay una compañía nueva: recargar la lista la próxima vez
      this.alerts.Success('Acceso aprobado');
      if (r.data?.emailSent === false) this.alerts.Info('La invitación no salió por correo (' + (r.data?.emailReason || 'sin correo') + ')');
      this.changed();
      this.load();
    } else {
      this.alerts.Info(r?.data?.message || 'No se pudo aprobar');
    }
    this.cd.detectChanges();
  }

  async reject(it: any) {
    const a = await this.alertCtrl.create({
      header: 'Rechazar solicitud',
      message: `Se avisa a ${it.email} por correo.`,
      inputs: [{ name: 'reason', type: 'textarea', placeholder: 'Motivo (opcional, va en el correo)' }],
      buttons: [{ text: 'Cancelar', role: 'cancel' }, { text: 'Rechazar', role: 'confirm', cssClass: 'ar-danger' }],
    });
    await a.present();
    const res = await a.onDidDismiss();
    if (res.role !== 'confirm') return;
    this.busyId = it.request_id;
    const r = await this.api.PostRequestRenderQuiet('admin/access-requests/' + it.request_id + '/reject', { reason: res.data?.values?.reason || '' });
    this.busyId = null;
    if (r && r.status < 300 && !r.data?.errorsExistFlag) { this.alerts.Success('Solicitud rechazada'); this.changed(); }
    else this.alerts.Info(r?.data?.message || 'No se pudo rechazar');
    this.load();
  }

  initials(n: string) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase(); }
}
