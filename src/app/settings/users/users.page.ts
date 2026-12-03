import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButton, IonButtons, IonIcon, IonMenuButton, IonModal, IonInput,
  IonSelect, IonSelectOption, IonToggle, IonSegment, IonSegmentButton, IonLabel, IonBadge, IonCheckbox, IonFooter,
  IonInputPasswordToggle, IonSpinner
} from '@ionic/angular/standalone';
import { TableModule } from 'primeng/table';
import { addIcons } from 'ionicons';
import {
  addOutline, trashOutline, pencilOutline, menuOutline, peopleOutline, personOutline, mailOutline, lockClosedOutline,
  shieldCheckmarkOutline, businessOutline, searchOutline, closeOutline, checkmarkOutline, checkmarkCircleOutline,
  personAddOutline, locationOutline, refreshOutline, openOutline, pauseCircleOutline
} from 'ionicons/icons';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { ToggleMenu } from 'src/app/models/design';
import { filterByText } from 'src/app/models/list-pager';
import {
  ROLE_OPTIONS, RoleOption, UserFilter, UserForm, assignableRoles, buildUserPayload, emptyUserForm, filterUsers,
  formFromUser, initials, roleOf, toggleId, validateUser
} from './user-admin';

interface OrgForm {
  mode: 'new' | 'members';
  organization_id?: number;
  code: string;
  name: string;
  location: string;
  work_method: string;
  userIds: number[];
}

@Component({
  selector: 'app-users',
  templateUrl: './users.page.html',
  styleUrls: ['./users.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TableModule, IonContent, IonHeader, IonTitle, IonToolbar, IonButtons,
    IonMenuButton, IonButton, IonIcon, IonModal, IonInput, IonSelect, IonSelectOption, IonToggle, IonSegment,
    IonSegmentButton, IonLabel, IonBadge, IonCheckbox, IonFooter, IonInputPasswordToggle, IonSpinner]
})
export class UsersPage implements OnInit {
  readonly roles = ROLE_OPTIONS;
  readonly roleOf = roleOf;
  readonly initials = initials;
  protected readonly ToggleMenu = ToggleMenu;

  tab: 'users' | 'orgs' = 'users';
  isSmallScreen = false;
  loading = false;
  company: any = {};

  users: any[] = [];
  /** Organizaciones de la compañía (GET organizations/:company). */
  organizations: any[] = [];
  /** Organizaciones con sus miembros (solo SuperAdmin, GET admin/organizations). */
  adminOrgs: any[] = [];

  filter: UserFilter = { text: '', role: '', status: '' };

  // Modal de usuario
  userModalOpen = false;
  isNewUser = true;
  form: UserForm = emptyUserForm();
  touched = false;
  saving = false;
  orgSearch = '';

  // Modal de organización (nueva / miembros)
  orgModalOpen = false;
  orgForm: OrgForm = this.emptyOrgForm();
  memberSearch = '';
  orgTouched = false;

  constructor(private api: ApiService, private alerts: AlertsService, public permissions: PermissionsService,
    private cd: ChangeDetectorRef, breakpoints: BreakpointObserver) {
    addIcons({
      addOutline, trashOutline, pencilOutline, menuOutline, peopleOutline, personOutline, mailOutline, lockClosedOutline,
      shieldCheckmarkOutline, businessOutline, searchOutline, closeOutline, checkmarkOutline, checkmarkCircleOutline,
      personAddOutline, locationOutline, refreshOutline, openOutline, pauseCircleOutline
    });
    try { this.company = JSON.parse(String(localStorage.getItem('userData'))).Company || {}; } catch { this.company = {}; }
    breakpoints.observe([Breakpoints.Handset]).subscribe(r => this.isSmallScreen = r.matches);
  }

  ngOnInit() {
    this.load();
  }

  get isSuperAdmin(): boolean { return this.permissions.isSuperAdmin(); }
  get canEdit(): boolean { return !this.permissions.isViewer(); }

  // ---------------------------------------------------------------- Carga
  async load() {
    if (!this.company?.CompanyId) return;
    this.loading = true;
    const [u, o] = await Promise.all([
      this.api.GetRequestRenderQuiet('users?company_id=' + this.company.CompanyId),
      this.api.GetRequestRenderQuiet('organizations/' + this.company.CompanyId),
    ]);
    this.users = u?.data?.items || [];
    this.organizations = (o?.data?.items || []).map((x: any) => ({ ...x, OrganizationId: Number(x.OrganizationId) }));
    if (this.isSuperAdmin) await this.loadAdminOrgs();
    this.loading = false;
    this.cd.detectChanges();
  }

  async loadAdminOrgs() {
    const r = await this.api.GetRequestRenderQuiet('admin/organizations');
    if (r?.status === 200) this.adminOrgs = r.data?.items || [];
  }

  // ---------------------------------------------------------------- Resumen y filtros
  get filteredUsers(): any[] { return filterUsers(this.users, this.filter); }
  get activeCount(): number { return this.users.filter(u => u.enabled_flag !== 'N').length; }
  get adminCount(): number { return this.users.filter(u => u.role === 'Admin' || u.role === 'SuperAdmin').length; }
  countRole(role: string): number { return this.users.filter(u => u.role === role).length; }
  get rolesInUse(): RoleOption[] { return this.roles.filter(r => this.countRole(r.value) > 0); }
  setRole(role: string) { this.filter = { ...this.filter, role: this.filter.role === role ? '' : role }; }
  clearFilters() { this.filter = { text: '', role: '', status: '' }; }

  orgLabel(id: number): string {
    const o = this.organizations.find(x => x.OrganizationId === Number(id)) || this.adminOrgs.find(x => x.OrganizationId === Number(id));
    return o ? (o.Code || o.Name) : '#' + id;
  }

  // ---------------------------------------------------------------- Estado (toggle en la tabla)
  async changeStatus(user: any, on: boolean) {
    const r = await this.api.PutRequestRenderQuiet('users/' + user.user_id + '/status', { enabled_flag: on ? 'Y' : 'N' });
    if (r?.status === 200 && !r.data?.errorsExistFlag) {
      user.enabled_flag = on ? 'Y' : 'N';
      this.alerts.Success(on ? 'Usuario activado' : 'Usuario desactivado');
    } else {
      this.alerts.Info(r?.data?.message || 'No se pudo cambiar el estado');
      this.users = [...this.users];
    }
    this.cd.detectChanges();
  }

  // ---------------------------------------------------------------- Modal de usuario
  get assignable(): RoleOption[] { return assignableRoles(this.isSuperAdmin); }
  /** El usuario que se edita es quien tiene la sesión: no puede cambiar su rol, desactivarse ni eliminarse. */
  get isSelf(): boolean { return !this.isNewUser && Number(this.form.user_id) === this.myUserId; }
  isMe(u: any): boolean { return Number(u?.user_id) === this.myUserId; }
  /** Un Admin no edita a un SuperAdmin (el servidor también lo impide). */
  canEditUser(u: any): boolean { return this.canEdit && (this.isSuperAdmin || u?.role !== 'SuperAdmin'); }
  get errors(): Record<string, string> { return validateUser(this.form, this.isNewUser); }
  get isValid(): boolean { return Object.keys(this.errors).length === 0; }
  err(key: string): string { return this.touched ? (this.errors[key] || '') : ''; }

  get orgChoices(): any[] { return filterByText<any>(this.organizations, this.orgSearch, ['Code', 'Name', 'Location']); }
  hasOrg(id: number): boolean { return this.form.orgIds.includes(id); }
  toggleOrg(id: number, on: boolean) { this.form = { ...this.form, orgIds: toggleId(this.form.orgIds, id, on) }; }
  allOrgs(on: boolean) { this.form = { ...this.form, orgIds: on ? this.organizations.map(o => o.OrganizationId) : [] }; }

  openNewUser() {
    this.isNewUser = true;
    this.form = emptyUserForm(this.organizations[0]?.OrganizationId);
    this.openUserModal();
  }

  openEditUser(user: any) {
    this.isNewUser = false;
    this.form = formFromUser(user);
    this.openUserModal();
  }

  private openUserModal() {
    this.touched = false;
    this.saving = false;
    this.orgSearch = '';
    this.userModalOpen = true;
  }

  async saveUser() {
    this.touched = true;
    if (!this.isValid || this.saving) return;
    this.saving = true;
    const body = buildUserPayload(this.form);
    const r = this.isNewUser
      ? await this.api.PostRequestRenderQuiet('users', body)
      : await this.api.PutRequestRenderQuiet('users/' + this.form.user_id, body);
    this.saving = false;
    if (r && r.status < 300 && !r.data?.errorsExistFlag) {
      this.alerts.Success(this.isNewUser ? 'Usuario creado' : 'Usuario actualizado');
      this.userModalOpen = false;
      await this.load();
    } else {
      this.alerts.Info(r?.data?.message || r?.data?.error || 'No se pudo guardar');
    }
    this.cd.detectChanges();
  }

  async deleteUser() {
    if (!(await this.alerts.ShowAlert('¿Eliminar a ' + (this.form.name || 'este usuario') + '?', 'Eliminar usuario', 'Cancelar', 'Eliminar'))) return;
    const r = await this.api.DeleteRequestRenderQuiet('users/' + this.form.user_id);
    if (r?.status === 200 && !r.data?.errorsExistFlag) {
      this.alerts.Success('Usuario eliminado');
      this.userModalOpen = false;
      await this.load();
    } else {
      this.alerts.Info(r?.data?.error || r?.data?.message || 'No se pudo eliminar');
    }
  }

  // ---------------------------------------------------------------- Organizaciones (SuperAdmin)
  emptyOrgForm(): OrgForm { return { mode: 'new', code: '', name: '', location: '', work_method: '', userIds: [] }; }

  memberCount(org: any): number { return (org.UserIds || []).length; }
  membersOf(org: any): any[] {
    const ids: number[] = org.UserIds || [];
    return this.users.filter(u => ids.includes(u.user_id));
  }

  get memberChoices(): any[] { return filterByText<any>(this.users, this.memberSearch, ['name', 'email']); }
  hasMember(id: number): boolean { return this.orgForm.userIds.includes(id); }
  toggleMember(id: number, on: boolean) { this.orgForm = { ...this.orgForm, userIds: toggleId(this.orgForm.userIds, id, on) }; }
  get myUserId(): number { return Number(this.permissions.user?.UserId); }

  get orgErrors(): Record<string, string> {
    const e: Record<string, string> = {};
    if (this.orgForm.mode === 'new') {
      if (!this.orgForm.code.trim()) e['code'] = 'Escribe un código';
      else if (this.adminOrgs.some(o => String(o.Code).toUpperCase() === this.orgForm.code.trim().toUpperCase())) e['code'] = 'Ese código ya existe';
      if (!this.orgForm.name.trim()) e['name'] = 'Escribe el nombre';
    }
    return e;
  }
  orgErr(key: string): string { return this.orgTouched ? (this.orgErrors[key] || '') : ''; }

  openNewOrg() {
    this.orgForm = { ...this.emptyOrgForm(), userIds: this.myUserId ? [this.myUserId] : [] };
    this.openOrgModal();
  }

  openMembers(org: any) {
    this.orgForm = { mode: 'members', organization_id: org.OrganizationId, code: org.Code, name: org.Name,
      location: org.Location || '', work_method: org.WorkMethod || '', userIds: [...(org.UserIds || [])] };
    this.openOrgModal();
  }

  private openOrgModal() {
    this.memberSearch = '';
    this.orgTouched = false;
    this.saving = false;
    this.orgModalOpen = true;
  }

  async saveOrg() {
    this.orgTouched = true;
    if (Object.keys(this.orgErrors).length || this.saving) return;
    this.saving = true;
    const f = this.orgForm;
    const r = f.mode === 'new'
      ? await this.api.PostRequestRenderQuiet('admin/organizations', {
        code: f.code, name: f.name, location: f.location, work_method: f.work_method, user_ids: f.userIds })
      : await this.api.PutRequestRenderQuiet('admin/organizations/' + f.organization_id + '/members', { user_ids: f.userIds });
    this.saving = false;
    if (r && r.status < 300 && !r.data?.errorsExistFlag) {
      const kept: number[] = r.data?.kept_only_org || [];
      this.alerts.Success(f.mode === 'new' ? 'Organización creada' : 'Miembros actualizados');
      if (kept.length) this.alerts.Info(kept.length + ' usuario(s) se quedaron: es su única organización');
      this.orgModalOpen = false;
      await this.refreshSession();
      await this.load();
    } else {
      this.alerts.Info(r?.data?.message || 'No se pudo guardar');
    }
    this.cd.detectChanges();
  }

  /** Actualiza la compañía guardada en la sesión para que la organización nueva aparezca sin volver a entrar. */
  private async refreshSession() {
    const r = await this.api.GetRequestRenderQuiet('admin/company');
    const company = r?.status === 200 ? r.data?.items : null;
    if (!company) return;
    try {
      const data = JSON.parse(String(localStorage.getItem('userData')));
      data.Company = company;
      localStorage.setItem('userData', JSON.stringify(data));
      this.company = company;
      this.permissions.reloadUserData();
    } catch { /* sesión sin datos: se verá al volver a entrar */ }
  }
}
