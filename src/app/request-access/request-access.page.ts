import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonInput, IonTextarea } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { alertCircleOutline, businessOutline, callOutline, checkmarkCircleOutline, chatbubbleOutline, homeOutline, mailOutline,
  mailUnreadOutline, personAddOutline, personOutline } from 'ionicons/icons';
import { ApiService } from '../services/api.service';
import { AppComponent } from '../app.component';

type State = 'form' | 'sent' | 'confirming' | 'confirmed' | 'invalid';

/**
 * Solicitar acceso (2026-12-08), sin sesión: `/solicitar-acceso` llena el formulario y manda un correo para confirmar;
 * `/solicitar-acceso/:token` es ese enlace. Ya confirmada, la plataforma la aprueba o rechaza en la app.
 */
@Component({
  selector: 'app-request-access',
  templateUrl: './request-access.page.html',
  styleUrls: ['../login/login.page.scss', './request-access.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IonContent, IonButton, IonIcon, IonInput, IonTextarea],
})
export class RequestAccessPage {
  state: State = 'form';
  f = { name: '', email: '', phone: '', company: '', organization: '', notes: '', website: '' };
  touched = false;
  busy = false;
  error = '';
  /** El correo de confirmación no salió (SMTP o APP_URL sin configurar). */
  mailFailed = false;
  invalidMsg = '';

  constructor(private route: ActivatedRoute, private api: ApiService, private app: AppComponent) {
    addIcons({ alertCircleOutline, businessOutline, callOutline, checkmarkCircleOutline, chatbubbleOutline, homeOutline, mailOutline,
      mailUnreadOutline, personAddOutline, personOutline });
  }

  async ionViewWillEnter() {
    this.app.showMenu = false;
    const token = this.route.snapshot.paramMap.get('token');
    if (!token) { this.state = 'form'; return; }
    this.state = 'confirming';
    const r = await this.api.PostRequestRenderQuiet('public/access-requests/confirm', { token });
    if (r && r.status < 300 && !r.data?.errorsExistFlag) { this.state = 'confirmed'; return; }
    this.invalidMsg = r?.data?.message || 'No se pudo confirmar. Intenta más tarde.';
    this.state = 'invalid';
  }

  get errors(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!this.f.name.trim()) e['name'] = 'Escribe tu nombre';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.f.email.trim())) e['email'] = 'Correo no válido';
    if (!this.f.company.trim()) e['company'] = 'Escribe tu empresa';
    return e;
  }
  err(k: string) { return this.touched ? this.errors[k] || '' : ''; }

  async send() {
    this.touched = true;
    this.error = '';
    if (Object.keys(this.errors).length || this.busy) return;
    this.busy = true;
    const r = await this.api.PostRequestRenderQuiet('public/access-requests', {
      ...this.f, email: this.f.email.trim(), organization: this.f.organization.trim() || this.f.company.trim() });
    this.busy = false;
    if (r && r.status < 300 && !r.data?.errorsExistFlag) {
      this.mailFailed = r.data?.emailSent === false;
      this.state = 'sent';
      return;
    }
    this.error = r?.data?.message || 'No se pudo enviar. Intenta más tarde.';
  }
}
