import { Component } from '@angular/core';
import { IonButton, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { moonOutline, sunnyOutline } from 'ionicons/icons';
import { ThemeService } from 'src/app/services/theme.service';

/**
 * Sol / luna en la barra de cada pantalla (2026-12-04): cambia entre modo claro y oscuro del tema general.
 * Uso: dentro de `<ion-buttons slot="end">` → `<app-theme-toggle></app-theme-toggle>`.
 */
@Component({
  selector: 'app-theme-toggle',
  standalone: true,
  imports: [IonButton, IonIcon],
  template: `
    <ion-button class="theme-toggle" (click)="theme.toggleMode()"
      [attr.aria-label]="theme.isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
      [title]="theme.isDark ? 'Modo claro' : 'Modo oscuro'">
      <ion-icon slot="icon-only" [name]="theme.isDark ? 'sunny-outline' : 'moon-outline'"></ion-icon>
    </ion-button>`,
  styles: [`:host { display: inline-flex; } .theme-toggle { --border-radius: 50%; }`],
})
export class ThemeToggleComponent {
  constructor(public theme: ThemeService) {
    addIcons({ moonOutline, sunnyOutline });
  }
}
