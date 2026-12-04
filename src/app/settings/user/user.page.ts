import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonMenuButton, IonButtons, IonIcon, IonButton,
  IonAvatar, IonList, IonItem, IonLabel, IonBadge, IonItemDivider
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  menuOutline, personOutline, shieldCheckmarkOutline, pricetagOutline, businessOutline, locationOutline, checkmarkCircle,
  sunnyOutline, moonOutline, colorPaletteOutline, gridOutline
} from 'ionicons/icons';
import { APP_THEMES, AppTheme, ThemeService } from 'src/app/services/theme.service';
import { ToggleMenu } from 'src/app/models/design';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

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

@Component({
  selector: 'app-user',
  templateUrl: './user.page.html',
  styleUrls: ['./user.page.scss'],
  standalone: true,
  imports: [ThemeToggleComponent, IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule, IonMenuButton, IonButtons,
    IonIcon, IonButton, IonAvatar, IonList, IonItem, IonLabel, IonBadge, IonItemDivider]
})
export class UserPage {

  userData: any = {};
  organizationSelected: any;
  user: any = {};

  /** Plantillas del tema general con sus colores de muestra (claro / oscuro). */
  readonly themes = APP_THEMES.map(t => ({ t, light: this.swatch(t, false), dark: this.swatch(t, true) }));

  constructor(public theme: ThemeService) {
    addIcons({ menuOutline, personOutline, shieldCheckmarkOutline, pricetagOutline, businessOutline, locationOutline, checkmarkCircle,
      sunnyOutline, moonOutline, colorPaletteOutline, gridOutline });
    this.LoadUserData();
  }

  ionViewDidEnter() {
    this.LoadUserData();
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

  protected readonly ToggleMenu = ToggleMenu;
}
