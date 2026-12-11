import { SessionsListComponent } from 'src/app/settings/user/sessions-list.component';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButton, IonButtons, IonIcon, IonMenuButton, IonModal, IonInput,
  IonSelect, IonSelectOption, IonToggle, IonCheckbox, IonFooter,
  IonInputPasswordToggle, IonSpinner, ActionSheetController
} from '@ionic/angular/standalone';
import { TableModule } from 'primeng/table';
import { addIcons } from 'ionicons';
import {
  add, warningOutline, ellipsisVertical,
  addOutline, trashOutline, pencilOutline, pencil, menuOutline, peopleOutline, personOutline, mailOutline, lockClosedOutline,
  shieldCheckmarkOutline, businessOutline, searchOutline, closeOutline, checkmarkOutline, checkmarkCircleOutline,
  personAddOutline, locationOutline, refreshOutline, openOutline, pauseCircleOutline, copyOutline, keyOutline, eyeOutline, eyeOffOutline,
  gridOutline, toggleOutline, hardwareChipOutline, podiumOutline, notificationsOutline, hammerOutline, cubeOutline,
  codeSlashOutline, sparklesOutline, mapOutline, imageOutline, storefrontOutline, constructOutline, flaskOutline, leafOutline, waterOutline, flashOutline,
  cogOutline, earthOutline, layersOutline, homeOutline, restaurantOutline, medkitOutline, carOutline, airplaneOutline, boatOutline, serverOutline,
  schoolOutline, snowOutline, flameOutline, shirtOutline, beakerOutline, buildOutline, archiveOutline,
  colorPaletteOutline, timeOutline, sunnyOutline, moonOutline, phonePortraitOutline, desktopOutline
} from 'ionicons/icons';
import { resizeImageFile } from 'src/app/models/image-resize';
import { OrgMapComponent, parseCoordinates } from './org-map.component';
import { LocationFieldComponent } from 'src/app/components/map-picker/location-field.component';
import { EmailTemplatesComponent } from './email-templates.component';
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
import {
  AREA_GROUPS, AREA_HINTS, AREA_LABELS, LEVEL_LABELS, Perms, RoleForm, areaInfo, basePerms, buildRolePayload, canGrant,
  cleanOverrides, effectivePerms, emptyRoleForm, roleColor, roleForm, setOverride, summary, userColor, validateRole, withinOwn
} from './role-admin';
import { PermArea, PermLevel } from 'src/app/services/permissions.service';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';
import { APP_THEMES } from 'src/app/services/theme.service';
import { ActivityFilter, DeviceRow, ago, deviceRows, emptyActivityFilter, fullDate, hasApp, isOnline, lastActivity, matchesActivity, themeLabel, themeSwatch } from './user-activity';

interface OrgForm {
  mode: 'new' | 'members' | 'edit';
  icon?: string | null;
  image?: string | null;
  /** Coordenadas (2026-12-08) */
  coords?: { lat: number; lng: number } | null;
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
  imports: [LocationFieldComponent, SessionsListComponent, ThemeToggleComponent, OrgMapComponent, EmailTemplatesComponent, CommonModule, FormsModule, RouterLink, TableModule, IonContent, IonHeader, IonTitle, IonToolbar, IonButtons,
    IonMenuButton, IonButton, IonIcon, IonModal, IonInput, IonSelect, IonSelectOption, IonToggle, IonCheckbox, IonFooter, IonInputPasswordToggle, IonSpinner]
})
export class UsersPage implements OnInit {
  readonly roles = ROLE_OPTIONS;
  readonly roleOf = roleOf;
  readonly initials = initials;
  protected readonly ToggleMenu = ToggleMenu;

  tab: 'users' | 'orgs' | 'roles' | 'mail' = 'users';
  isSmallScreen = false;
  loading = false;
  company: any = {};

  users: any[] = [];
  /** Organizaciones de la compañía (GET organizations/:company). */
  organizations: any[] = [];
  /** Organizaciones con sus miembros (solo SuperAdmin, GET admin/organizations). */
  adminOrgs: any[] = [];

  /** Por defecto solo activos (2026-12-04). */
  filter: UserFilter = { text: '', role: '', status: 'Y' };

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

  // Roles (fase 3)
  readonly areas = AREA_LABELS;
  readonly levels = LEVEL_LABELS;
  readonly areaHints = AREA_HINTS;
  readonly summary = summary;
  readonly areaGroups = AREA_GROUPS;
  readonly areaInfo = areaInfo;
  readonly roleColor = roleColor;
  permRoles: any[] = [];
  /** Tableros de la compañía (para el alcance). */
  dashGroups: any[] = [];
  roleModalOpen = false;
  roleF: RoleForm = emptyRoleForm();
  roleTouched = false;
  dashSearch = '';
  /** Rol y tableros del usuario al abrir el formulario (solo se mandan si cambian). */
  private origAccess = '';

  constructor(private api: ApiService, private alerts: AlertsService, public permissions: PermissionsService,
    private cd: ChangeDetectorRef, breakpoints: BreakpointObserver, private sheets: ActionSheetController) {
    addIcons({ ellipsisVertical,
      addOutline, trashOutline, pencilOutline, pencil, menuOutline, peopleOutline, personOutline, mailOutline, lockClosedOutline,
      shieldCheckmarkOutline, businessOutline, searchOutline, closeOutline, checkmarkOutline, checkmarkCircleOutline,
      personAddOutline, locationOutline, refreshOutline, openOutline, pauseCircleOutline, copyOutline, keyOutline, eyeOutline, eyeOffOutline,
      gridOutline, toggleOutline, hardwareChipOutline, podiumOutline, notificationsOutline, hammerOutline, cubeOutline,
      codeSlashOutline, sparklesOutline, add, warningOutline, mapOutline, imageOutline, storefrontOutline, constructOutline, flaskOutline, leafOutline, waterOutline, flashOutline,
      cogOutline, earthOutline, layersOutline, homeOutline, restaurantOutline, medkitOutline, carOutline, airplaneOutline, boatOutline, serverOutline,
      schoolOutline, snowOutline, flameOutline, shirtOutline, beakerOutline, buildOutline, archiveOutline,
      colorPaletteOutline, timeOutline, sunnyOutline, moonOutline, phonePortraitOutline, desktopOutline
    });
    try { this.company = JSON.parse(String(localStorage.getItem('userData'))).Company || {}; } catch { this.company = {}; }
    breakpoints.observe([Breakpoints.Handset]).subscribe(r => this.isSmallScreen = r.matches);
  }

  ngOnInit() {
    this.load();
  }

  get isSuperAdmin(): boolean { return this.permissions.isSuperAdmin(); }
  get canEdit(): boolean { return this.permissions.canDo('users', 'edit', !this.permissions.isViewer()); }
  get canSeeRoles(): boolean { return this.permissions.can('users', 'view'); }
  get canManageRoles(): boolean { return this.permissions.can('users', 'admin'); }
  get showTabs(): boolean { return this.isSuperAdmin || this.canSeeRoles; }

  // ---------------------------------------------------------------- Actividad y temas (solo Master, 2026-12-07)
  /** El servidor confirmó que soy Master (manda la actividad y el tema de cada usuario). */
  masterView = false;
  activity: ActivityFilter = emptyActivityFilter();
  readonly themes = APP_THEMES;
  readonly ago = ago;
  readonly fullDate = fullDate;
  readonly isOnline = isOnline;
  readonly themeLabel = themeLabel;
  readonly themeSwatch = themeSwatch;
  /** Tema por defecto de la compañía (lo ve quien aún no eligió uno). */
  themeDefault: any = null;
  get onlineCount(): number { return this.users.filter(u => isOnline(u)).length; }
  get pendingCount(): number { return this.users.filter(u => u.must_reset).length; }
  get activityOn(): boolean { return !!(this.activity.pass || this.activity.seen || this.activity.theme || this.activity.app); }
  get appCount(): number { return this.users.filter(u => hasApp(u)).length; }
  /** Equipos por usuario (se arman al cargar, no en cada pasada de la vista). */
  devicesByUser: Record<number, DeviceRow[]> = {};
  devicesOf(u: any): DeviceRow[] { return this.devicesByUser[u?.user_id] || []; }
  /** Sube para que la lista de sesiones del modal se vuelva a leer. */
  sessionsReload = 0;
  /** Cierra las sesiones abiertas de un equipo (Master, 2026-12-07). */
  async closeDevice(u: any, d: DeviceRow) {
    if (!d.key || !(await this.alerts.ShowAlert(`«${d.name}» tendrá que iniciar sesión de nuevo.`, 'Cerrar sesión', 'Cancelar', 'Cerrar'))) return;
    const r: any = await this.api.PostRequestRenderQuiet('users/' + u.user_id + '/sessions/revoke', { device_key: d.key });
    if (r?.status !== 200 || r.data?.errorsExistFlag) { this.alerts.Error(r?.data?.message || 'No se pudo cerrar'); return; }
    this.alerts.Success(r.data.closed === 1 ? 'Sesión cerrada' : `${r.data.closed || 0} sesiones cerradas`);
    d.sessions = 0;
    this.sessionsReload++;
    this.load();
  }
  appDevices(u: any): number { return this.devicesOf(u).filter(d => d.app).length; }
  webDevices(u: any): number { return this.devicesOf(u).filter(d => !d.app).length; }
  devicesTitle(u: any): string { return this.devicesOf(u).map(d => d.name + (d.detail ? ' (' + d.detail + ')' : '')).join('\n'); }
  lastSeen(u: any): number | null { return lastActivity(u); }

  // Modal de tema: de un usuario o el de la compañía
  themeModalOpen = false;
  themeFor: any = null;  // null = tema por defecto
  themeF = { theme: 'clasico', mode: 'light', dashboards: 'own', applyAll: false, none: false };
  openUserTheme(u: any) {
    if (!this.masterView) return;
    const p = u?.preferences || this.themeDefault || {};
    this.themeFor = u;
    this.themeF = { theme: p.theme || 'clasico', mode: p.mode || 'light', dashboards: p.dashboards || 'own', applyAll: false, none: !u?.preferences };
    this.themeModalOpen = true;
  }
  openDefaultTheme() {
    const p = this.themeDefault || {};
    this.themeFor = null;
    this.themeF = { theme: p.theme || 'clasico', mode: p.mode || 'light', dashboards: p.dashboards || 'own', applyAll: false, none: !this.themeDefault };
    this.themeModalOpen = true;
  }
  async saveTheme() {
    if (this.saving) return;
    const f = this.themeF;
    const preferences = f.none ? null : { theme: f.theme, mode: f.mode, dashboards: f.dashboards };
    if (!this.themeFor && f.applyAll && preferences
      && !(await this.alerts.ShowAlert('Todos los usuarios tendrán este tema. Cada uno puede cambiarlo después.', 'Aplicar a todos', 'Cancelar', 'Aplicar'))) return;
    this.saving = true;
    const r = this.themeFor
      ? await this.api.PutRequestRenderQuiet('users/' + this.themeFor.user_id + '/preferences', { preferences })
      : await this.api.PutRequestRenderQuiet('users/theme/default', { preferences, applyAll: !!(f.applyAll && preferences) });
    this.saving = false;
    if (r?.status === 200 && !r.data?.errorsExistFlag) {
      this.alerts.Success(this.themeFor ? 'Tema actualizado' : (r.data?.applied ? 'Tema aplicado a ' + r.data.applied + ' usuarios' : 'Tema por defecto guardado'));
      this.themeModalOpen = false;
      await this.load();
    } else {
      this.alerts.Info(r?.data?.message || 'No se pudo guardar');
    }
    this.cd.detectChanges();
  }
  /** Usuario del formulario abierto (para ver su actividad). */
  get formUser(): any { return this.users.find(u => u.user_id === this.form.user_id) || null; }

  // ---------------------------------------------------------------- Carga
  async load() {
    if (!this.company?.CompanyId) return;
    this.justToggled.clear();
    this.loading = true;
    try {
      const [u, o] = await Promise.all([
        this.api.GetRequestRenderQuiet('users?company_id=' + this.company.CompanyId),
        this.api.GetRequestRenderQuiet('organizations/' + this.company.CompanyId),
      ]);
      this.users = u?.data?.items || [];
      this.defaultPassword = u?.data?.defaultPassword || '';
      this.masterView = u?.data?.master === true && this.permissions.isMaster();
      this.themeDefault = this.masterView ? (u?.data?.themeDefault || null) : null;
      if (!this.masterView) this.activity = emptyActivityFilter();
      this.organizations = (o?.data?.items || []).map((x: any) => ({ ...x, OrganizationId: Number(x.OrganizationId) }));
      // Lo secundario no debe dejar la tabla oculta si falla
      if (this.isSuperAdmin) await this.loadAdminOrgs().catch(() => { });
      if (this.canSeeRoles) await this.loadRoles().catch(() => { });
      this.buildViews();
    } catch (e) {
      console.error('Usuarios: error al cargar', e);
    } finally {
      this.loading = false;
      this.cd.detectChanges();
    }
  }

  async loadRoles() {
    const [r, d] = await Promise.all([
      this.api.GetRequestRenderQuiet('roles'),
      this.api.GetRequestRenderQuiet('dashboardsGroup/company/' + this.company.CompanyId),
    ]);
    this.permRoles = r?.status === 200 ? (r.data?.items || []) : [];
    this.dashGroups = d?.status === 200 ? (d.data?.items || []) : [];
  }

  async loadAdminOrgs() {
    const r = await this.api.GetRequestRenderQuiet('admin/organizations');
    if (r?.status === 200) this.adminOrgs = r.data?.items || [];
  }

  // ---------------------------------------------------------------- Resumen y filtros
  get filteredUsers(): any[] {
    // El estado se filtra aparte: quien se acaba de activar o desactivar sigue a la vista (si no, la fila de abajo
    // ocupaba su lugar y parecía que el switch se había regresado). 2026-12-07
    const st = this.filter.status;
    let list = filterUsers(this.users, { ...this.filter, role: '', status: '' })
      .filter(u => !st || (u.enabled_flag === 'N' ? 'N' : 'Y') === st || this.justToggled.has(u.user_id));
    if (this.masterView && this.activityOn) { const now = Date.now(); list = list.filter(u => matchesActivity(u, this.activity, now)); }
    return this.filter.role ? list.filter(u => this.roleKey(u) === this.filter.role) : list;
  }
  get activeCount(): number { return this.users.filter(u => u.enabled_flag !== 'N').length; }
  get adminCount(): number { return this.users.filter(u => u.role === 'Admin' || u.role === 'SuperAdmin').length; }
  /** Usuarios del estado elegido (para los conteos de los filtros por rol). */
  get statusUsers(): any[] { return filterUsers(this.users, { text: '', role: '', status: this.filter.status }); }
  countRole(key: string): number { return this.statusUsers.filter(u => this.roleKey(u) === key).length; }
  /** Roles en uso (nuevo o base) para los filtros, cada uno con su color. */
  get rolesInUse() { return this.roleFilters; }
  setRole(role: string) { this.filter = { ...this.filter, role: this.filter.role === role ? '' : role }; }
  clearFilters() { this.filter = { text: '', role: '', status: 'Y' }; this.activity = emptyActivityFilter(); }

  orgLabel(id: number): string {
    const o = this.organizations.find(x => x.OrganizationId === Number(id)) || this.adminOrgs.find(x => x.OrganizationId === Number(id));
    return o ? (o.Code || o.Name) : '#' + id;
  }

  // ---------------------------------------------------------------- Estado (toggle en la tabla)
  /** Usuarios con estado recién cambiado: se quedan en la lista hasta cambiar el filtro o recargar. */
  justToggled = new Set<number>();
  onStatusFilter() { this.justToggled.clear(); }
  async changeStatus(user: any, on: boolean) {
    this.justToggled.add(user.user_id);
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
  canEditUser(u: any): boolean {
    if (this.isMasterUser(u) && !this.permissions.isMaster()) return false; // a un Master solo lo toca otro Master
    return this.canEdit && (this.isSuperAdmin || u?.role !== 'SuperAdmin');
  }
  isMasterUser(u: any): boolean { return !!u?.role_id && this.permRoles.some(r => r.key === 'master' && r.role_id === Number(u.role_id)); }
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
    this.form.role_id = null;
    this.form.dashboards = null;
    this.openUserModal();
  }

  openEditUser(user: any) {
    this.isNewUser = false;
    this.form = formFromUser(user);
    this.openUserModal();
  }

  private openUserModal() {
    this.origAccess = this.accessKey();
    this.dashSearch = '';
    this.touched = false;
    this.saving = false;
    this.showDefault = false;
    this.orgSearch = '';
    this.userModalOpen = true;
  }

  /** Contraseña inicial de los usuarios nuevos: el servidor solo la manda a un Super Administrador. */
  defaultPassword = '';
  showDefault = false;

  async saveUser() {
    this.touched = true;
    if (!this.isValid || this.saving) return;
    this.saving = true;
    const body: any = buildUserPayload(this.form);
    if (this.canSeeRoles && this.accessKey() !== this.origAccess) {
      body.role_id = this.form.role_id ?? null;
      body.dashboards = this.form.dashboards ?? null;
      body.permissions = this.form.permissions ?? null;
    }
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

  /** Manda al usuario un enlace para que él mismo cree su contraseña. */
  // ---------------------------------------------------------------- Celular: opciones al mantener presionado
  pressed: number | null = null;
  private pressTimer: any = null;
  pressStart(u: any) {
    if (!this.isSmallScreen || !this.canEditUser(u)) return;
    this.pressEnd();
    this.pressTimer = setTimeout(() => { this.pressTimer = null; this.openUserActions(u); }, 480);
  }
  pressEnd() { if (this.pressTimer) { clearTimeout(this.pressTimer); this.pressTimer = null; } }
  /** Android lanza «contextmenu» al mantener presionado: se anula para que no salga el menú del sistema. */
  onRowMenu(u: any, ev: Event) { if (this.isSmallScreen && this.canEditUser(u)) ev.preventDefault(); }

  async openUserActions(u: any) {
    if (!this.canEditUser(u)) return;
    this.pressed = u.user_id;
    const active = u.enabled_flag !== 'N', me = this.isMe(u);
    const buttons: any[] = [{ text: 'Editar', icon: 'pencil-outline', handler: () => { this.openEditUser(u); } }];
    if (!me) buttons.push({ text: active ? 'Desactivar' : 'Activar', icon: active ? 'pause-circle-outline' : 'checkmark-circle-outline', handler: () => { this.changeStatus(u, !active); } });
    buttons.push({ text: 'Restablecer contraseña', icon: 'key-outline', handler: () => { this.form = formFromUser(u); this.sendPasswordLink(); } });
    if (!me) buttons.push({ text: 'Eliminar', icon: 'trash-outline', role: 'destructive', handler: () => { this.form = formFromUser(u); this.deleteUser(); } });
    buttons.push({ text: 'Cancelar', icon: 'close-outline', role: 'cancel' });
    const sheet = await this.sheets.create({ header: u.name, subHeader: u.email, buttons });
    sheet.onDidDismiss().then(() => { this.pressed = null; this.cd.detectChanges(); });
    await sheet.present();
    this.cd.detectChanges();
  }

  async sendPasswordLink() {
    if (!(await this.alerts.ShowAlert('Se enviará un enlace a ' + this.form.email + '. No podrá entrar hasta crear su contraseña.', 'Restablecer contraseña', 'Cancelar', 'Enviar'))) return;
    const r = await this.api.PostRequestRenderQuiet('users/' + this.form.user_id + '/reset-password', {});
    if (r && r.status < 300 && !r.data?.errorsExistFlag) { this.alerts.Success('Enlace enviado'); this.form = { ...this.form, must_reset: true }; this.load(); }
    else this.alerts.Info(r?.data?.message || 'No se pudo enviar');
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
    }
    if (this.orgForm.mode !== 'members' && !this.orgForm.name.trim()) e['name'] = 'Escribe el nombre';
    return e;
  }
  orgErr(key: string): string { return this.orgTouched ? (this.orgErrors[key] || '') : ''; }

  openNewOrg() {
    this.orgForm = { ...this.emptyOrgForm(), userIds: this.myUserId ? [this.myUserId] : [] };
    this.openOrgModal();
  }

  /** Vista de organizaciones: tarjetas o mapa (se recuerda). */
  orgView: 'cards' | 'map' = localStorage.getItem('orgView') === 'map' ? 'map' : 'cards';
  setOrgView(v: 'cards' | 'map') { this.orgView = v; localStorage.setItem('orgView', v); }
  get orgsWithoutPlace(): any[] { return this.adminOrgs.filter(o => !parseCoordinates(o.Coordinates)); }

  readonly orgIcons = ['business-outline', 'storefront-outline', 'home-outline', 'construct-outline', 'build-outline', 'hammer-outline', 'cog-outline',
    'hardware-chip-outline', 'server-outline', 'flask-outline', 'beaker-outline', 'medkit-outline', 'leaf-outline', 'water-outline', 'flash-outline',
    'flame-outline', 'snow-outline', 'cube-outline', 'archive-outline', 'layers-outline', 'restaurant-outline', 'shirt-outline', 'car-outline',
    'airplane-outline', 'boat-outline', 'school-outline', 'earth-outline'];

  openEditOrg(org: any) {
    this.orgForm = { mode: 'edit', organization_id: org.OrganizationId, code: org.Code, name: org.Name, location: org.Location || '',
      work_method: org.WorkMethod || '', icon: org.Icon || null, image: org.Image || null, coords: parseCoordinates(org.Coordinates),
      userIds: [...(org.UserIds || [])] };
    this.openOrgModal();
  }

  /** La imagen se reduce a 256 px antes de guardarla. */
  async onOrgImage(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try { this.orgForm = { ...this.orgForm, image: await resizeImageFile(file, 256) }; }
    catch (e: any) { this.alerts.Info(e?.message || 'No se pudo usar la imagen'); }
    this.cd.detectChanges();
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
    const look = { icon: f.image ? null : (f.icon || null), image: f.image || null, coordinates: f.coords || null };
    const r = f.mode === 'new'
      ? await this.api.PostRequestRenderQuiet('admin/organizations', {
        code: f.code, name: f.name, location: f.location, work_method: f.work_method, user_ids: f.userIds, ...look })
      : f.mode === 'edit'
      ? await this.api.PutRequestRenderQuiet('admin/organizations/' + f.organization_id, { name: f.name, location: f.location, work_method: f.work_method, ...look })
      : await this.api.PutRequestRenderQuiet('admin/organizations/' + f.organization_id + '/members', { user_ids: f.userIds });
    this.saving = false;
    if (r && r.status < 300 && !r.data?.errorsExistFlag) {
      const kept: number[] = r.data?.kept_only_org || [];
      this.alerts.Success(f.mode === 'new' ? 'Organización creada' : f.mode === 'edit' ? 'Organización actualizada' : 'Miembros actualizados');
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

  // ---------------------------------------------------------------- Roles (fase 3)
  get templates(): any[] { return this.permRoles.filter(r => r.is_system); }
  /** Plantillas: las edita un Master (valen para todas las compañías); Master no se edita. */
  canEditRole(r: any): boolean { return !r?.is_system || (this.permissions.isMaster() && r.key !== 'master'); }
  editingTemplate = false;
  get ownRoles(): any[] { return this.permRoles.filter(r => !r.is_system); }
  get myPerms(): any { return this.permissions.permissions; }
  private takenNames(exceptId?: number): string[] {
    return this.permRoles.filter(r => r.is_system === this.editingTemplate && r.role_id !== exceptId).map(r => r.name);
  }
  roleName(id: any): string { return this.permRoles.find(r => r.role_id === Number(id))?.name || ''; }
  /** El rol cabe en mis permisos (si no, no lo puedo asignar ni copiar tal cual). */
  grantable(role: any): boolean {
    if (role?.key === 'master' && role?.is_system && !this.permissions.isMaster()) return false;
    return withinOwn(role?.permissions || {}, this.myPerms);
  }
  canGrantLevel(area: PermArea, level: PermLevel): boolean { return canGrant(this.myPerms, area, level); }
  dashLabel(id: number): string { return this.dashGroups.find(g => g.dashboard_group_id === id)?.group_name || '#' + id; }

  get roleErrors(): Record<string, string> { return validateRole(this.roleF, this.takenNames(this.roleF.role_id)); }
  roleErr(key: string): string { return this.roleTouched ? (this.roleErrors[key] || '') : ''; }

  openNewRole() { this.editingTemplate = false; this.openRoleModal(emptyRoleForm()); }
  copyRole(role: any) { this.editingTemplate = false; this.openRoleModal(roleForm(role, true, this.takenNames())); }
  editRole(role: any) { this.editingTemplate = !!role?.is_system; this.openRoleModal(roleForm(role, false)); }
  private openRoleModal(f: RoleForm) {
    // Lo que no puedo dar baja a mi nivel
    for (const a of this.areas) if (!this.canGrantLevel(a.area, f.permissions[a.area])) f.permissions[a.area] = this.myPerms[a.area] || 'none';
    this.roleF = f;
    this.roleTouched = false;
    this.saving = false;
    this.dashSearch = '';
    this.roleModalOpen = true;
  }
  setLevel(area: PermArea, level: PermLevel) {
    if (!this.canGrantLevel(area, level)) return;
    this.roleF = { ...this.roleF, permissions: { ...this.roleF.permissions, [area]: level } };
  }

  // Alcance de tableros: sirve para el rol (roleF) y para el usuario (form)
  get dashChoices(): any[] { return filterByText<any>(this.dashGroups, this.dashSearch, ['group_name', 'organization_name']); }
  scopeOf(target: 'role' | 'user'): number[] | null { return (target === 'role' ? this.roleF.dashboards : this.form.dashboards) ?? null; }
  setScope(target: 'role' | 'user', list: number[] | null) {
    if (target === 'role') this.roleF = { ...this.roleF, dashboards: list };
    else this.form = { ...this.form, dashboards: list };
  }
  scopeAll(target: 'role' | 'user', all: boolean) {
    this.setScope(target, all ? null : (this.permissions.dashboardScope ?? this.dashGroups.map(g => g.dashboard_group_id)));
  }
  inScope(target: 'role' | 'user', id: number): boolean { const s = this.scopeOf(target); return s === null || s.includes(id); }
  toggleDash(target: 'role' | 'user', id: number, on: boolean) { this.setScope(target, toggleId(this.scopeOf(target) || [], id, on)); }
  /** Si yo tengo tableros limitados, no puedo dar «Todos». */
  get canGiveAllDashboards(): boolean { return this.permissions.dashboardScope === null; }

  async saveRole() {
    this.roleTouched = true;
    if (Object.keys(this.roleErrors).length || this.saving) return;
    this.saving = true;
    const body = buildRolePayload(this.roleF);
    const r = this.roleF.role_id
      ? await this.api.PutRequestRenderQuiet('roles/' + this.roleF.role_id, body)
      : await this.api.PostRequestRenderQuiet('roles', body);
    this.saving = false;
    if (r && r.status < 300 && !r.data?.errorsExistFlag) {
      this.alerts.Success(this.roleF.role_id ? 'Rol actualizado' : 'Rol creado');
      this.roleModalOpen = false;
      await this.loadRoles();
      await this.refreshMyAccess();
      this.buildViews();
    } else {
      this.alerts.Info(r?.data?.message || 'No se pudo guardar');
    }
    this.cd.detectChanges();
  }

  /** Si cambié mi propio rol, mis permisos se aplican ya (sin volver a entrar). */
  private async refreshMyAccess() {
    const r = await this.api.GetRequestRenderQuiet('permissions/me');
    if (r?.status === 200 && !r.data?.errorsExistFlag) this.permissions.applyAccess(r.data?.items);
  }

  async deleteRole() {
    if (!this.roleF.role_id) return;
    if (!(await this.alerts.ShowAlert('¿Eliminar el rol ' + this.roleF.name + '?', 'Eliminar rol', 'Cancelar', 'Eliminar'))) return;
    const r = await this.api.DeleteRequestRenderQuiet('roles/' + this.roleF.role_id);
    if (r?.status === 200 && !r.data?.errorsExistFlag) {
      this.alerts.Success('Rol eliminado');
      this.roleModalOpen = false;
      await this.loadRoles();
    } else {
      this.alerts.Info(r?.data?.message || 'No se pudo eliminar');
    }
    this.cd.detectChanges();
  }

  // ---------------------------------------------------------------- Permisos por usuario (rol + ajustes)
  roleKey(u: any): string { return u?.role_id ? 'r' + u.role_id : 'l' + (u?.role || ''); }
  userRoleLabel(u: any): string { return u?.role_id ? (u.role_name || this.roleName(u.role_id)) : roleOf(u?.role).label; }
  colorOf(u: any): string { return userColor(u, this.permRoles); }
  /** Permisos finales del usuario (rol + ajustes). */
  userPerms(u: any): Perms { return effectivePerms(basePerms(u?.role_id, u?.role, this.permRoles), u?.custom_permissions); }
  /**
   * Áreas con acceso por usuario y filtros por rol, calculados una vez al cargar (no en cada pasada de la vista:
   * listas nuevas en cada pasada recrean los íconos y la vista no deja de actualizarse).
   */
  areasByUser: Record<number, { area: string; label: string; icon: string; level: string; custom: boolean }[]> = {};
  roleFilters: { value: string; label: string; color: string }[] = [];
  private buildViews() {
    const byUser: typeof this.areasByUser = {};
    for (const u of this.users) {
      const p = this.userPerms(u);
      const custom = u?.custom_permissions || {};
      byUser[u.user_id] = this.areas.filter(a => p[a.area] !== 'none').map(a => ({
        area: a.area, label: a.label, icon: a.icon, level: p[a.area], custom: !!custom[a.area],
      }));
    }
    this.areasByUser = byUser;
    const devs: Record<number, DeviceRow[]> = {};
    for (const u of this.users) devs[u.user_id] = deviceRows(u);
    this.devicesByUser = devs;
    const seen = new Map<string, { value: string; label: string; color: string }>();
    for (const u of this.users) {
      const k = this.roleKey(u);
      if (!seen.has(k)) seen.set(k, { value: k, label: this.userRoleLabel(u), color: this.colorOf(u) });
    }
    this.roleFilters = Array.from(seen.values()).sort((a, b) => a.label.localeCompare(b.label));
  }
  userAreas(u: any) { return this.areasByUser[u?.user_id] || []; }
  trackArea(_: number, a: { area: string }) { return a.area; }
  trackValue(_: number, r: { value: string }) { return r.value; }
  levelLabel(level: string): string { return this.levels.find(l => l.level === level)?.label || level; }

  // Formulario: permisos del rol elegido y ajustes del usuario
  get formBase(): Perms { return basePerms(this.form.role_id, this.form.role, this.permRoles); }
  get formPerms(): Perms { return effectivePerms(this.formBase, this.form.permissions as any); }
  get formCustomCount(): number { return Object.keys(this.form.permissions || {}).length; }
  isCustom(area: PermArea): boolean { return !!(this.form.permissions || {})[area]; }
  setUserLevel(area: PermArea, level: PermLevel) {
    if (this.isSelf || !this.canGrantLevel(area, level)) return;
    this.form = { ...this.form, permissions: setOverride(this.formBase, this.form.permissions as any, area, level) as any };
  }
  resetUserLevel(area: PermArea) { this.setUserLevel(area, this.formBase[area]); }
  useRolePerms() { this.form = { ...this.form, permissions: null }; }
  /** Al cambiar de rol, quita ajustes que ya da el rol nuevo. */
  onRoleChange() { this.form = { ...this.form, permissions: cleanOverrides(this.formBase, this.form.permissions as any) as any }; }
  private accessKey(): string {
    return JSON.stringify([this.form.role_id ?? null, this.form.dashboards ?? null, this.form.permissions ?? null]);
  }
}
