import { Component, ViewChild } from '@angular/core';
import { IonContent, IonHeader, IonTitle, IonToolbar, IonMenuButton, IonButtons, IonIcon, IonButton } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { menuOutline } from 'ionicons/icons';
import { ToggleMenu } from 'src/app/models/design';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';
import { ProfilePanelComponent } from './profile-panel.component';

/** Página de perfil: el contenido vive en `ProfilePanelComponent` (también se abre en modal desde el menú). */
@Component({
  selector: 'app-user',
  templateUrl: './user.page.html',
  styleUrls: ['./user.page.scss'],
  standalone: true,
  imports: [ThemeToggleComponent, IonContent, IonHeader, IonTitle, IonToolbar, IonMenuButton, IonButtons, IonIcon, IonButton, ProfilePanelComponent]
})
export class UserPage {
  @ViewChild(ProfilePanelComponent) panel?: ProfilePanelComponent;
  protected readonly ToggleMenu = ToggleMenu;

  constructor() { addIcons({ menuOutline }); }

  ionViewDidEnter() { this.panel?.refresh(); }
}
