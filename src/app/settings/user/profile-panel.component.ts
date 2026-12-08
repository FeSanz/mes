import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonIcon, IonList, IonItem, IonLabel, IonBadge, IonItemDivider, IonToggle
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  menuOutline, personOutline, shieldCheckmarkOutline, pricetagOutline, businessOutline, locationOutline, checkmarkCircle,
  sunnyOutline, moonOutline, colorPaletteOutline, gridOutline, notificationsOutline, logInOutline
} from 'ionicons/icons';
import { APP_THEMES, AppTheme, ThemeService } from 'src/app/services/theme.service';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { SessionsListComponent } from './sessions-list.component';

const ROLE_LABELS: Record<string, string> = {
  SuperAdmin: 'Super Administrador',
  Admin: 'Administrador',
  Viewer: 'Visualizador',
  Andon: 'Andon',
  AccessManager: 'Gestor de accesos'
};

const ROLE_COLORS: Record<string, string> = {
  SuperAdmin: 'danger',
  Admin: 'primary',
  Viewer: 'medium',
  Andon: 'warning',
  AccessManager: 'tertiary'
};

/** Iniciales para el avatar: «Brando Rubio» → BR; «admin» → AD. */
export function initialsOf(name: string | null | undefined): string {
  const parts = String(name || '').trim().split(/[\s._@-]+/).filter(Boolean);
  if (!parts.length) return '?';
  const out = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0];
  return out.toUpperCase();
}

/**
 * Cuerpo del perfil (2026-12-04): cuenta, empresa, organizaciones, apariencia y notificaciones.
 * Se usa en la página /settings/user y en el modal que abre el menú.
 */
@Component({
  selector: 'app-profile-panel',
  templateUrl: './profile-panel.component.html',
  styleUrls: ['./profile-panel.component.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonIcon, IonList, IonItem, IonLabel, IonBadge, IonItemDivider, IonToggle, SessionsListComponent]
})
export class ProfilePanelComponent implements OnInit {

  userData: any = {};
  organizationSelected: any;
  user: any = {};

  /** Plantillas del tema general con sus colores de muestra (claro / oscuro). */
  readonly themes = APP_THEMES.map(t => ({ t, light: this.swatch(t, false), dark: this.swatch(t, true) }));

  /** Notificaciones de la compañía (ALERTS_FLAG, PUSH_FLAG, EMAIL_FLAG). Antes vivían en la pantalla Ajustes. */
  notif: { alerts?: any; push?: any; email?: any } = {};

  /** Cuántas sesiones abiertas tiene (lo avisa la lista). */
  sessionsCount: number | null = null;

  constructor(public theme: ThemeService, private api: ApiService, private alerts: AlertsService, private permissions: PermissionsService) {
    addIcons({ menuOutline, personOutline, shieldCheckmarkOutline, pricetagOutline, businessOutline, locationOutline, checkmarkCircle,
      sunnyOutline, moonOutline, colorPaletteOutline, gridOutline, notificationsOutline, logInOutline });
    this.LoadUserData();
  }

  ngOnInit() { this.refresh(); }

  /** Vuelve a leer la sesión (la página lo llama al entrar). */
  refresh() {
    this.LoadUserData();
    this.loadNotif();
  }

  get initials(): string { return initialsOf(this.user?.Name); }

  get canNotif(): boolean { return this.permissions.canDo('events', 'edit', !this.permissions.isViewer()); }
  on(s: any): boolean { return s?.Value === true || s?.Value === 'true'; }

  async loadNotif() {
    const id = this.userData?.Company?.CompanyId;
    if (!id || !this.canNotif) return;
    const r: any = await this.api.GetRequestRenderQuiet('settings/' + id);
    const items: any[] = r?.data?.items || [];
    const by = (n: string) => items.find(x => x.Name === n);
    this.notif = { alerts: by('ALERTS_FLAG'), push: by('PUSH_FLAG'), email: by('EMAIL_FLAG') };
  }

  async setNotif(s: any, ev: any) {
    const value = !!ev.detail.checked, prev = s.Value;
    s.Value = value;
    const r: any = await this.api.PutRequestRenderQuiet('alerts/settings/update', { setting_id: s.SettingId, value, username: this.userData.Name });
    if (r?.status !== 200 || r.data?.errorsExistFlag) { s.Value = prev; this.alerts.Error('No se pudo guardar.'); }
  }

  /** Colores de la miniatura (Clásico = los de siempre). */
  private swatch(t: AppTheme, dark: boolean) {
    const p = dark ? t.dark : t.light;
    return p ? { primary: p.primary, back: p.back, card: p.card, menu: p.menu }
      : dark ? { primary: '#3880ff', back: '#1e1e2f', card: '#27293d', menu: '#2c2f3e' } : { primary: '#0054e9', back: '#f4f5f8', card: '#ffffff', menu: '#fafafa' };
  }

  LoadUserData() {
    this.userData = JSON.parse(String(localStorage.getItem('userData') || '{}'));
    this.organizationSelected = localStorage.getItem('organizationSelected')
      ? JSON.parse(localStorage.getItem('organizationSelected')!)
      : this.userData.Company?.Organizations?.[0];
    this.user = this.userData;

  }

  SelectOrganization(org: any) {
    this.organizationSelected = org;
    localStorage.setItem('organizationSelected', JSON.stringify(org));
  }

  get roleLabel(): string {
    return ROLE_LABELS[this.user.Role] || this.user.Role || 'Sin rol';
  }

  get roleColor(): string {
    return ROLE_COLORS[this.user.Role] || 'medium';
  }

  get organizations(): any[] {
    return this.user.Company?.Organizations || [];
  }

  isSelectedOrganization(org: any): boolean {
    return org.OrganizationId === this.organizationSelected?.OrganizationId;
  }
}
