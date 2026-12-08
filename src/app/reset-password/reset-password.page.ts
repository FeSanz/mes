import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonInput, IonInputPasswordToggle } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { alertCircleOutline, checkmarkCircleOutline, keyOutline, lockClosedOutline } from 'ionicons/icons';
import { ApiService } from '../services/api.service';
import { AppComponent } from '../app.component';

type State = 'checking' | 'form' | 'done' | 'invalid';

/** Crear o cambiar la contraseña desde el enlace del correo (`/reset-password/:token`). 2026-12-05. */
@Component({
  selector: 'app-reset-password',
  templateUrl: './reset-password.page.html',
  styleUrls: ['./reset-password.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IonContent, IonButton, IonIcon, IonInput, IonInputPasswordToggle],
})
export class ResetPasswordPage {
  state: State = 'checking';
  kind: 'reset' | 'invite' = 'reset';
  name = '';
  email = '';
  minLength = 8;
  password = '';
  /** Cerrar las sesiones abiertas al guardar (2026-12-07). */
  logoutAll = true;
  repeat = '';
  error = '';
  busy = false;
  private token = '';

  constructor(private route: ActivatedRoute, private api: ApiService, private app: AppComponent) {
    addIcons({ alertCircleOutline, checkmarkCircleOutline, keyOutline, lockClosedOutline });
  }

  async ionViewWillEnter() {
    this.app.showMenu = false;
    this.token = this.route.snapshot.paramMap.get('token') || '';
    this.state = 'checking';
    const r = await this.api.GetRequestRenderQuiet('auth/reset-password/' + encodeURIComponent(this.token));
    if (r && r.status === 200 && !r.data?.errorsExistFlag) {
      this.kind = r.data.kind === 'invite' ? 'invite' : 'reset';
      this.name = r.data.name || '';
      this.email = r.data.email || '';
      this.minLength = Number(r.data.minLength) || 8;
      this.state = 'form';
    } else {
      this.error = r ? (r.data?.message || 'El enlace venció o ya se usó') : 'Sin conexión con el servidor';
      this.state = 'invalid';
    }
  }

  get problem(): string {
    if (this.password.length < this.minLength) return `Mínimo ${this.minLength} caracteres`;
    if (this.password !== this.repeat) return 'No coinciden';
    return '';
  }

  async save() {
    if (this.busy || this.problem) { this.error = this.problem; return; }
    this.busy = true;
    this.error = '';
    // igual que el login: la contraseña viaja en base64 y el servidor guarda su hash
    const encoded = btoa(unescape(encodeURIComponent(this.password)));
    const r = await this.api.PostRequestRenderQuiet('auth/reset-password', { token: this.token, password: encoded, logoutAll: this.logoutAll });
    this.busy = false;
    if (r && r.status === 200 && !r.data?.errorsExistFlag) { this.password = this.repeat = ''; this.state = 'done'; return; }
    if (r && r.status === 404) { this.error = r.data?.message || 'El enlace venció o ya se usó'; this.state = 'invalid'; return; }
    this.error = r?.data?.message || 'No se pudo guardar';
  }
}
