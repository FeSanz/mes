import { Component, OnInit } from '@angular/core';
import { ThemeService } from '../services/theme.service';
import { isLocalDev } from '../models/env';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonContent,
  IonButton,
  IonCheckbox,
  IonInput,
  IonIcon,
  IonInputPasswordToggle,
  IonToggle
  } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { businessOutline, lockClosedOutline, mailOutline, personOutline } from 'ionicons/icons';
import { ApiService } from '../services/api.service';
import { NavController } from '@ionic/angular';
import { EndpointsService } from '../services/endpoints.service';
import { AlertsService } from '../services/alerts.service';
import { AppComponent } from '../app.component';
import { WebSocketService } from '../services/web-socket.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [RouterLink, IonContent, CommonModule, FormsModule, IonButton, IonCheckbox,
    IonInput, IonIcon, IonInputPasswordToggle, IonToggle]
})
export class LoginPage {
  entity: string = ""
  username: string = ""
  password: string = ""
  authRemember: boolean = false
  remoteServer = true
  /** «Servidor remoto» solo se muestra corriendo en local. */
  readonly localDev = isLocalDev()
  /** Evita dos envíos seguidos (clic + Enter). */
  busy = false
  /** «forgot» = pedir el enlace para cambiar la contraseña. */
  mode: 'login' | 'forgot' = 'login'
  resetSent = false

  constructor(private api: ApiService, 
    private navCtrl: NavController, 
    private endPoints: EndpointsService, 
    private alerts: AlertsService, 
    private app: AppComponent, 
    private ws: WebSocketService,
    private theme: ThemeService) {
    addIcons({ businessOutline, personOutline, lockClosedOutline, mailOutline });
    this.authRemember = localStorage.getItem("authRemember") == "true" ? true : false
    this.remoteServer = this.localDev ? localStorage.getItem('remoteServer') === 'true' : true // igual que AppComponent
    const credentials: any = this.authRemember ? this.GetCredentials() : {}
    this.username = credentials.user
    this.password = credentials.password
    localStorage.getItem('isLogged') === 'true' ? this.LogIn() : null//si no ha cerrado sesión e ingresa al login se vuelve a iniciar sesión
  }

  LogIn() {
    if (this.busy) return;
    this.busy = true;
    this.api.AuthRequestDatabase('login', this.username, this.password).then((response: any) => {//obtener resultado del intento de login
      this.busy = false;
      if (response?.code === 'PASSWORD_RESET_REQUIRED') {
        // Contraseña inicial o restablecimiento pedido: no entra; el enlace ya va a su correo
        this.mustReset = { sent: !!response.mailSent, email: response.email || '' };
        this.password = '';
        localStorage.removeItem('pwd');
      } else if (!response || response.errorsExistFlag) {
        this.alerts.Info(response?.message || 'Sin conexión con el servidor');
      } else {
        this.app.username = this.username
        localStorage.setItem("isLogged", "true")
        localStorage.setItem("tk", response.token)
        localStorage.setItem("user", this.username)
        localStorage.setItem("userData", JSON.stringify(response.items))//Se guarda la información del usuario
        this.theme.applyPreferences(response.items?.Preferences)//tema guardado del usuario
        // La contraseña solo se guarda si se marcó "Recordar" (antes se guardaba siempre)
        if (this.authRemember) localStorage.setItem("pwd", this.password)
        else localStorage.removeItem("pwd")
        localStorage.setItem("authRemember", String(this.authRemember))//Recordar usuario
        this.alerts.Success("Bienvenido")
        this.app.SaveLogin(response.items, this.username)
      }
    }).catch(() => { this.busy = false; })
  }

  /** Pide el enlace por correo. El servidor responde igual exista o no el correo. */
  async SendReset() {
    const email = (this.username || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { this.alerts.Info('Escribe tu correo'); return; }
    if (this.busy) return;
    this.busy = true;
    const r = await this.api.PostRequestRenderQuiet('auth/forgot-password', { email });
    this.busy = false;
    if (!r) { this.alerts.Error('Sin conexión con el servidor'); return; }
    if (r.data?.errorsExistFlag) { this.alerts.Info(r.data.message); return; }
    this.resetSent = true;
  }
  /** Aviso «debes restablecer tu contraseña» tras intentar entrar. */
  mustReset: { sent: boolean; email: string } | null = null;
  SetMode(m: 'login' | 'forgot') { this.mode = m; this.resetSent = false; this.mustReset = null; }

  GetCredentials() {//Retorna el usuario y contraseña
    const credentials = {
      user: localStorage.getItem("user"),
      password: localStorage.getItem("pwd")
    }
    return credentials
  }

  ionViewWillEnter() {
    this.app.showMenu = false
  }
  ChangeServerMode() {
    localStorage.setItem('remoteServer', String(this.remoteServer));
    this.api.setUrlRender(this.remoteServer)
    this.ws.setSocketServer(this.remoteServer)
    this.app.remoteServer = this.remoteServer
  }

}
