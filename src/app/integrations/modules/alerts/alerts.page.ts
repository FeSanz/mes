import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonModal, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  businessOutline, checkmarkCircleOutline, checkmarkOutline, closeOutline, hammerOutline, hourglassOutline, menuOutline, pencilOutline,
  refreshOutline, searchOutline, timeOutline, warningOutline, hardwareChipOutline,
} from 'ionicons/icons';
import { ToggleMenu } from 'src/app/models/design';
import { AlertsService } from 'src/app/services/alerts.service';
import { ApiService } from 'src/app/services/api.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

type Step = 'wait' | 'repair' | 'done';
type DoneRange = 'last' | '7d' | '30d';

/**
 * Alertas (rediseño 2026-12-05): tarjetas de las activas con un solo botón por paso
 * (asignar falla → atender → finalizar) y lista corta de finalizadas. En vivo por WebSocket (`alerts`).
 */
@Component({
  selector: 'app-alerts',
  templateUrl: './alerts.page.html',
  styleUrls: ['./alerts.page.scss'],
  standalone: true,
  imports: [ThemeToggleComponent, CommonModule, FormsModule, RouterLink, IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonIcon, IonButton, IonMenuButton, IonModal],
})
export class AlertsPage {
  protected readonly ToggleMenu = ToggleMenu;

  organizations: any[] = [];
  orgId: number | null = null;
  companyId: number | null = null;

  tab: 'active' | 'done' = 'active';
  search = '';
  loading = false;
  live = false;
  now = Date.now();

  active: any[] = [];
  done: any[] = [];
  doneRange: DoneRange = 'last';
  readonly doneRanges: { id: DoneRange; label: string }[] = [{ id: 'last', label: 'Últimas 5' }, { id: '7d', label: '7 días' }, { id: '30d', label: '30 días' }];

  // selector de falla
  failures: any[] = [];
  picking: any = null;
  pickSearch = '';
  pickArea = '';
  pickId: number | null = null;
  saving = false;

  private wsSub: { unsubscribe: () => void } | null = null;
  private timer: any = null;
  private reloadTimer: any = null;
  private seq = 0;

  constructor(
    public alerts: AlertsService, private api: ApiService, private ws: WebSocketService,
    public permissions: PermissionsService, private cd: ChangeDetectorRef,
  ) {
    addIcons({
      businessOutline, checkmarkCircleOutline, checkmarkOutline, closeOutline, hammerOutline, hourglassOutline, menuOutline, pencilOutline,
      refreshOutline, searchOutline, timeOutline, warningOutline, hardwareChipOutline,
    });
  }

  get canEdit(): boolean { return this.permissions.canDo('events', 'edit', !this.permissions.isViewer()); }

  // ---------------------------------------------------------------- ciclo de vida
  ionViewDidEnter() {
    let user: any = {};
    try { user = JSON.parse(String(localStorage.getItem('userData'))) || {}; } catch { /* sin sesión */ }
    this.organizations = user?.Company?.Organizations || [];
    this.companyId = Number(user?.Company?.CompanyId) || null;
    let saved: any = null;
    try { saved = JSON.parse(localStorage.getItem('organizationSelected') || 'null'); } catch { /* nada guardado */ }
    const id = Number(saved?.OrganizationId);
    this.orgId = this.organizations.some(o => Number(o.OrganizationId) === id) ? id : Number(this.organizations[0]?.OrganizationId) || null;
    clearInterval(this.timer);
    this.timer = setInterval(() => { this.now = Date.now(); this.cd.detectChanges(); }, 1000);
    this.onOrg(false);
    this.loadFailures();
  }

  ionViewWillLeave() {
    this.wsSub?.unsubscribe();
    this.wsSub = null;
    this.live = false;
    clearInterval(this.timer);
    clearTimeout(this.reloadTimer);
  }

  ngOnDestroy() { this.ionViewWillLeave(); }

  onOrg(save = true) {
    const org = this.organizations.find(o => Number(o.OrganizationId) === Number(this.orgId));
    if (save && org) localStorage.setItem('organizationSelected', JSON.stringify(org));
    this.active = []; this.done = [];
    this.subscribe();
    this.load(true);
  }

  // ---------------------------------------------------------------- datos
  async load(spinner = false) {
    if (!this.orgId) return;
    const seq = ++this.seq;
    this.loading = true;
    try {
      const [a, d] = await Promise.all([
        this.api.GetRequestRender(`alertsByOrganizations/pendings?organizations=${this.orgId}`, spinner),
        this.api.GetRequestRender(`alertsByOrganizations/finaliced?organizations=${this.orgId}${this.doneQuery()}`, false),
      ]);
      if (seq !== this.seq) return;
      if (a?.errorsExistFlag) this.alerts.Error(a.error || a.message || 'No se pudieron cargar las alertas');
      this.active = (a?.items || []).slice().sort((x: any, y: any) => new Date(x.start_date).getTime() - new Date(y.start_date).getTime());
      this.done = d?.items || [];
    } catch {
      if (seq === this.seq) this.alerts.Error('No se pudieron cargar las alertas');
    } finally {
      if (seq === this.seq) { this.loading = false; this.cd.detectChanges(); }
    }
  }

  private doneQuery(): string {
    if (this.doneRange === 'last') return '';
    const p = (n: number) => String(n).padStart(2, '0');
    const iso = (x: Date) => `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
    const end = new Date(), start = new Date(end.getTime() - (this.doneRange === '7d' ? 6 : 29) * 86400000);
    // el servidor compara fechas en UTC: un día de margen al final
    return `&startDate=${iso(start)}&endDate=${iso(new Date(end.getTime() + 86400000))}`;
  }

  setDoneRange(r: DoneRange) { this.doneRange = r; this.load(); }

  private loadFailures() {
    if (!this.companyId) return;
    this.api.GetRequestRender(`failuresByCompany/${this.companyId}`, false).then((r: any) => { this.failures = r?.items || []; }).catch(() => { /* se reintenta al abrir */ });
  }

  private subscribe() {
    this.wsSub?.unsubscribe();
    this.wsSub = null;
    this.live = false;
    if (!this.orgId) return;
    const org = this.orgId;
    this.ws.SuscribeById({ organization_id: org }, 'alerts', (msg: any) => {
      if (org !== this.orgId) return;
      if (msg?.action === 'new') this.alerts.Warning('Nueva alerta' + (msg.machine_name ? ': ' + msg.machine_name : ''));
      clearTimeout(this.reloadTimer);
      this.reloadTimer = setTimeout(() => this.load(), 400);
    }).then((sub: any) => {
      if (org !== this.orgId) { sub?.unsubscribe?.(); return; }
      this.wsSub = sub; this.live = true; this.cd.detectChanges();
    }).catch(() => { this.live = false; });
  }

  // ---------------------------------------------------------------- vista
  step(a: any): Step { return a.repair_time || a.status === 'completed' ? 'done' : a.response_time ? 'repair' : 'wait'; }
  needsFailure(a: any): boolean { return !a.area; }
  get waiting(): number { return this.active.filter(a => !a.response_time).length; }
  get repairing(): number { return this.active.filter(a => a.response_time).length; }

  private match(a: any): boolean {
    const q = this.search.trim().toLowerCase();
    return !q || [a.machine_name, a.name, a.area, a.type, a.alert_id].some(v => String(v ?? '').toLowerCase().includes(q));
  }
  get activeShown(): any[] { return this.active.filter(a => this.match(a)); }
  get doneShown(): any[] { return this.done.filter(a => this.match(a)); }

  /** Reloj «HH:MM:SS» entre dos fechas (la segunda por omisión es ahora). */
  clock(from: any, to?: any): string {
    if (!from) return '—';
    const ms = Math.max(0, (to ? new Date(to).getTime() : this.now) - new Date(from).getTime());
    const s = Math.floor(ms / 1000), p = (n: number) => String(n).padStart(2, '0');
    const h = Math.floor(s / 3600);
    return h >= 48 ? `${Math.floor(h / 24)} d ${h % 24} h` : `${p(h)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
  }

  areaColor(area: string): string {
    return ({ 'Mantenimiento': '#ef4444', 'Producción': '#22c55e', 'Calidad': '#f59e0b', 'Almacén': '#3b82f6' } as any)[area] || '#94a3b8';
  }
  trackId(_: number, a: any) { return a.alert_id; }

  // ---------------------------------------------------------------- acciones
  async attend(a: any) {
    if (!(await this.alerts.ShowAlert(`¿Atender la alerta de ${a.machine_name}?`, 'Atender', 'Atrás', 'Atender'))) return;
    const r: any = await this.api.PutRequestRender(`alerts/${a.alert_id}/attend`, { organization_id: this.orgId });
    if (r?.errorsExistFlag) { this.alerts.Info(r.error || r.message); return; }
    this.alerts.Success('Alerta en atención');
    this.load();
  }

  async finish(a: any) {
    if (!(await this.alerts.ShowAlert(`¿Finalizar la alerta de ${a.machine_name}?`, 'Finalizar', 'Atrás', 'Finalizar'))) return;
    const r: any = await this.api.PutRequestRender(`alerts/${a.alert_id}/repair`, { organization_id: this.orgId });
    if (r?.errorsExistFlag) { this.alerts.Info(r.error || r.message); return; }
    this.alerts.Success('Alerta finalizada');
    this.load();
  }

  openPicker(a: any) {
    this.picking = a;
    this.pickId = a.area ? Number(a.failure_id) : null;
    this.pickSearch = ''; this.pickArea = '';
    if (!this.failures.length) this.loadFailures();
  }
  closePicker() { this.picking = null; this.saving = false; }

  get pickAreas(): string[] { return [...new Set(this.failures.map(f => f.area).filter((x: any) => x && String(x).trim()))] as string[]; }
  get pickList(): any[] {
    const q = this.pickSearch.trim().toLowerCase();
    return this.failures.filter(f => f.area && (!this.pickArea || f.area === this.pickArea) && (!q || String(f.name).toLowerCase().includes(q)));
  }

  async savePicker() {
    if (!this.picking || !this.pickId || this.saving) return;
    this.saving = true;
    const r: any = await this.api.PutRequestRender(`alerts/${this.picking.alert_id}/failure`, { failure_id: this.pickId });
    this.saving = false;
    if (r?.errorsExistFlag) { this.alerts.Info(r.error || r.message); return; }
    this.alerts.Success('Falla asignada');
    this.closePicker();
    this.load();
  }
}
