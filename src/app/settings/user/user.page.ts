import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonMenuButton, IonButtons, IonIcon, IonButton,
  IonAvatar, IonList, IonItem, IonLabel, IonBadge, IonItemDivider
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  menuOutline, personOutline, shieldCheckmarkOutline, pricetagOutline, businessOutline, locationOutline, checkmarkCircle
} from 'ionicons/icons';
import { ToggleMenu } from 'src/app/models/design';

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
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule, IonMenuButton, IonButtons,
    IonIcon, IonButton, IonAvatar, IonList, IonItem, IonLabel, IonBadge, IonItemDivider]
})
export class UserPage {

  userData: any = {};
  organizationSelected: any;
  user: any = {};

  constructor() {
    addIcons({ menuOutline, personOutline, shieldCheckmarkOutline, pricetagOutline, businessOutline, locationOutline, checkmarkCircle });
    this.LoadUserData();
  }

  ionViewDidEnter() {
    this.LoadUserData();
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
