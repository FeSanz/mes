import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { desktopOutline, phonePortraitOutline, logOutOutline } from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { ago, fullDate } from 'src/app/settings/users/user-activity';

/**
 * Sesiones abiertas (2026-12-07): una por inicio de sesión. Sin `userId` son las mías (Perfil);
 * con `userId` las de ese usuario (Usuarios, solo Master). Cada una se puede cerrar.
 */
@Component({
  selector: 'app-sessions-list',
  standalone: true,
  imports: [CommonModule, IonIcon, IonSpinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sl">
      <p class="sl-rule" *ngIf="idleText">Se cierra sola tras {{ idleText }} sin uso; cada uso renueva el plazo.</p>
      <div class="sl-empty" *ngIf="loading"><ion-spinner name="crescent"></ion-spinner></div>
      <p class="sl-empty" *ngIf="!loading && !items.length && tracked">Sin sesiones abiertas</p>
      <p class="sl-empty" *ngIf="!loading && !tracked">Tu sesión actual es anterior a este registro: sal y vuelve a entrar para verla aquí.</p>
      <div class="sl-row" *ngFor="let s of items">
        <ion-icon [name]="s.platform === 'android' || s.platform === 'ios' ? 'phone-portrait-outline' : 'desktop-outline'"></ion-icon>
        <div class="sl-txt">
          <b>{{ label(s) }}<span class="sl-here" *ngIf="s.current">Este equipo</span></b>
          <small [title]="'Inició ' + date(s.created_at)">Activa {{ when(s.last_seen) }} · inició {{ date(s.created_at) }}</small>
          <small *ngIf="s.expires_at">Vence el {{ day(s.expires_at) }} si no se usa</small>
        </div>
        <button type="button" class="sl-close" *ngIf="!s.current" [disabled]="busy" (click)="close(s)" title="Cerrar esta sesión">
          <ion-icon name="log-out-outline"></ion-icon>Cerrar</button>
      </div>
      <button type="button" class="sl-all" *ngIf="others > 0" [disabled]="busy" (click)="closeAll()">
        {{ userId ? 'Cerrar todas' : 'Cerrar las demás' }} ({{ others }})</button>
    </div>
  `,
  styles: [`
    .sl { display: flex; flex-direction: column; gap: 6px; }
    .sl-rule { margin: 0 0 2px; font-size: .8rem; color: var(--ion-color-medium); }
    .sl-empty { margin: 0; padding: 6px 0; font-size: .85rem; color: var(--ion-color-medium); text-align: center; }
    .sl-row { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px;
      background: rgba(var(--ion-text-color-rgb, 0, 0, 0), .04); }
    .sl-row > ion-icon { font-size: 20px; color: var(--ion-color-medium); flex: none; }
    .sl-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .sl-txt b { font-size: .9rem; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .sl-txt small { font-size: .75rem; color: var(--ion-color-medium); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sl-here { font-size: .7rem; font-weight: 700; padding: 1px 7px; border-radius: 999px; background: var(--ion-color-success, #2dd36f); color: #fff; }
    .sl-close, .sl-all { display: inline-flex; align-items: center; gap: 4px; height: 30px; padding: 0 10px; border-radius: 8px; font: inherit;
      font-size: .8rem; font-weight: 600; cursor: pointer; border: 1px solid rgba(var(--ion-color-danger-rgb, 197, 0, 15), .4);
      background: rgba(var(--ion-color-danger-rgb, 197, 0, 15), .08); color: var(--ion-color-danger, #c5000f); flex: none; }
    .sl-all { align-self: flex-end; }
    button:disabled { opacity: .5; cursor: default; }
  `],
})
export class SessionsListComponent implements OnInit, OnChanges {
  /** Usuario de otra persona (Master). Vacío = mis sesiones. */
  @Input() userId: number | null = null;
  /** Cambiarlo vuelve a leer la lista (p. ej. tras cerrar desde Equipos). */
  @Input() reloadKey = 0;
  /** Avisa cuántas quedan abiertas (para el conteo de la tabla). */
  @Output() count = new EventEmitter<number>();
  /** Se cerró alguna sesión desde aquí. */
  @Output() changed = new EventEmitter<void>();
  /** false: la sesión de este navegador es anterior al registro de sesiones y no aparece. */
  tracked = true;
  /** Plazo sin uso tras el que se cierra (del servidor). */
  idleHours = 0;
  get idleText(): string {
    const h = this.idleHours;
    if (!h) return '';
    if (h % 24 === 0) return h / 24 === 1 ? '1 día' : `${h / 24} días`;
    return h === 1 ? '1 hora' : `${h} horas`;
  }
  day(v: any): string { return v ? new Date(v).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) : ''; }

  items: any[] = [];
  loading = true;
  busy = false;

  constructor(private api: ApiService, private alerts: AlertsService, private cdr: ChangeDetectorRef) {
    addIcons({ desktopOutline, phonePortraitOutline, logOutOutline });
  }

  ngOnInit() { this.load(); }
  ngOnChanges(c: SimpleChanges) {
    if ((c['userId'] && !c['userId'].firstChange) || (c['reloadKey'] && !c['reloadKey'].firstChange)) this.load();
  }

  get others(): number { return this.items.filter(s => !s.current).length; }
  private get base(): string { return this.userId ? 'users/' + this.userId + '/sessions' : 'session'; }

  label(s: any): string {
    const parts = [s.browser || s.model, s.os].filter(Boolean);
    if (s.app_version && s.platform !== 'web') parts.push('app ' + s.app_version);
    return parts.join(' · ') || 'Equipo sin datos';
  }
  when(v: any) { return ago(v); }
  date(v: any) { return fullDate(v); }

  async load() {
    this.loading = true;
    this.cdr.markForCheck();
    const r: any = await this.api.GetRequestRenderQuiet(this.userId ? this.base : 'session/list');
    this.items = r?.status === 200 && !r.data?.errorsExistFlag ? (r.data.items || []) : [];
    this.tracked = this.userId ? true : r?.data?.tracked !== false;
    this.idleHours = Number(r?.data?.idleHours) || 0;
    this.loading = false;
    this.count.emit(this.items.length);
    this.cdr.markForCheck();
  }

  async close(s: any) {
    if (!(await this.alerts.ShowAlert('Ese equipo tendrá que iniciar sesión de nuevo.', 'Cerrar sesión', 'Cancelar', 'Cerrar'))) return;
    await this.revoke({ sid: s.session_id });
  }

  async closeAll() {
    const msg = this.userId ? 'Todos sus equipos tendrán que iniciar sesión de nuevo.' : 'Los demás equipos tendrán que iniciar sesión de nuevo.';
    if (!(await this.alerts.ShowAlert(msg, this.userId ? 'Cerrar todas' : 'Cerrar las demás', 'Cancelar', 'Cerrar'))) return;
    await this.revoke({ all: true });
  }

  private async revoke(body: any) {
    this.busy = true;
    this.cdr.markForCheck();
    const r: any = await this.api.PostRequestRenderQuiet(this.base + '/revoke', body);
    this.busy = false;
    if (r?.status === 200 && !r.data?.errorsExistFlag) this.alerts.Success(r.data.closed === 1 ? 'Sesión cerrada' : `${r.data.closed || 0} sesiones cerradas`);
    else this.alerts.Error(r?.data?.message || 'No se pudo cerrar');
    await this.load();
    this.changed.emit();
  }
}
