import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonButton, IonIcon, IonToggle } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { add, checkmark, closeOutline, copyOutline, linkOutline, trashOutline } from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { SHARE_DEFAULTS, SHARE_OPTION_LABELS, ShareLink, ShareOptions, shareUrl } from 'src/app/models/share-link';

/**
 * Enlaces de solo lectura de un tablero (hasta 5, cada uno con sus permisos). 2026-12-07: salió de la página del
 * tablero para usarse también desde el menú (tres puntos del tablero → Compartir).
 * Nuevo enlace → se elige qué permite → «Generar enlace». En uno existente los cambios se guardan con «Guardar».
 */
@Component({
  selector: 'app-dashboard-share',
  standalone: true,
  imports: [CommonModule, IonButton, IonIcon, IonToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="share-pane">
      <p class="org-warning" *ngIf="shares.loaded && !shares.available">Aún no disponible en el servidor</p>
      <div class="share-top">
        <span><b>Enlaces de solo lectura</b><small>Sin cuenta y sin poder cambiar nada. {{ shares.items.length }} de {{ shares.max }}.</small></span>
        <ion-button fill="solid" color="primary" shape="round" class="share-new"
          [disabled]="!canEdit || !shares.loaded || !shares.available || shareDraftOpen || shares.items.length >= shares.max" (click)="addShare()">
          <ion-icon name="add" slot="start"></ion-icon>Nuevo enlace</ion-button>
      </div>
      <p class="share-empty" *ngIf="shares.loaded && shares.available && !shares.items.length">Este tablero no está compartido.</p>
      <div class="share-card" *ngFor="let sh of shares.items; trackBy: trackShare" [class.off]="!sh.enabled" [class.pending]="sh.isNew || sh.dirty">
        <div class="share-head">
          <input type="text" class="share-name" [value]="sh.name" maxlength="60" placeholder="Nombre (para quién es)" [disabled]="!canEdit"
            aria-label="Nombre del enlace" (input)="editShare(sh, { name: $any($event.target).value })">
          <ng-container *ngIf="!sh.isNew">
            <span class="share-state">{{ sh.enabled ? 'Activo' : 'Pausado' }}</span>
            <ion-toggle [checked]="sh.enabled" [disabled]="!canEdit" (ionChange)="editShare(sh, { enabled: $event.detail.checked })"
              [attr.aria-label]="'Activar ' + (sh.name || 'enlace')"></ion-toggle>
          </ng-container>
          <span class="share-state" *ngIf="sh.isNew">Nuevo</span>
          <button type="button" class="share-del" *ngIf="canEdit" (click)="removeShare(sh)" [title]="sh.isNew ? 'Cancelar' : 'Eliminar enlace'" [attr.aria-label]="sh.isNew ? 'Cancelar' : 'Eliminar enlace'">
            <ion-icon [name]="sh.isNew ? 'close-outline' : 'trash-outline'"></ion-icon></button>
        </div>
        <div class="share-link" *ngIf="!sh.isNew">
          <input type="text" readonly [value]="linkOf(sh)" aria-label="Enlace del tablero" (focus)="$any($event.target).select()">
          <ion-button fill="outline" shape="round" (click)="copyShareLink(sh)"><ion-icon name="copy-outline" slot="start"></ion-icon>Copiar</ion-button>
        </div>
        <div class="share-chips" role="group" aria-label="Quien lo abre puede">
          <button type="button" *ngFor="let o of shareLabels" [class.on]="sh.options[o.key]" [attr.aria-pressed]="sh.options[o.key]"
            [disabled]="!canEdit" (click)="toggleShareOption(sh, o.key)">{{ o.label }}</button>
        </div>
        <div class="share-foot" *ngIf="canEdit && (sh.isNew || sh.dirty)">
          <small>{{ sh.isNew ? 'Elige qué permite y genera el enlace' : 'Cambios sin guardar' }}</small>
          <ion-button fill="clear" shape="round" *ngIf="!sh.isNew" [disabled]="sh.busy" (click)="revertShare(sh)">Descartar</ion-button>
          <ion-button fill="solid" color="primary" shape="round" class="share-save" [disabled]="sh.busy" (click)="saveShare(sh)">
            <ion-icon [name]="sh.isNew ? 'link-outline' : 'checkmark'" slot="start"></ion-icon>{{ sh.isNew ? 'Generar enlace' : 'Guardar' }}</ion-button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .share-pane { display: flex; flex-direction: column; gap: 12px; }
    .share-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
      > span { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      small { color: var(--ion-color-medium); font-size: .82rem; }
    }
    .share-empty { margin: 8px 0; color: var(--ion-color-medium); }
    .share-card { display: flex; flex-direction: column; gap: 10px; padding: 12px 16px; border-radius: 14px; background: var(--ion-color-card, #fff);
      border: 1px solid rgba(127, 127, 127, .18);
      &.off .share-link, &.off .share-chips { opacity: .5; }
      &.pending { border-color: var(--ion-color-primary); box-shadow: 0 0 0 1px var(--ion-color-primary); }
    }
    .share-foot { display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
      small { flex: 1; min-width: 120px; color: var(--ion-color-medium); font-size: .82rem; }
      ion-button { margin: 0; }
    }
    .share-head { display: flex; align-items: center; gap: 10px; }
    .share-name { flex: 1; min-width: 0; height: 34px; padding: 0 10px; border-radius: 8px; font: inherit; font-weight: 600; color: inherit;
      border: 1px solid transparent; background: rgba(127, 127, 127, .1);
      &:focus { outline: none; border-color: var(--ion-color-primary); }
    }
    .share-state { font-size: .8rem; color: var(--ion-color-medium); white-space: nowrap; }
    .share-del { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; padding: 0; border: 0; border-radius: 8px; cursor: pointer;
      background: rgba(var(--ion-color-danger-rgb, 235, 68, 90), .12); color: var(--ion-color-danger, #eb445a); font-size: 18px; flex: none; }
    .share-link { display: flex; align-items: center; gap: 8px;
      input { flex: 1; min-width: 0; height: 36px; padding: 0 12px; border-radius: 10px; font: inherit; font-size: .85rem;
        border: 1px solid rgba(127, 127, 127, .35); background: transparent; color: inherit; }
      ion-button { flex: none; margin: 0; }
    }
    .share-chips { display: flex; flex-wrap: wrap; gap: 6px;
      button { height: 30px; padding: 0 12px; border-radius: 15px; font: inherit; font-size: .82rem; cursor: pointer; color: inherit;
        border: 1px solid rgba(127, 127, 127, .35); background: transparent; opacity: .7; }
      button.on { background: var(--ion-color-primary); border-color: var(--ion-color-primary); color: var(--ion-color-primary-contrast, #fff); opacity: 1; font-weight: 600; }
      button:disabled { cursor: default; }
    }
    .org-warning { margin: 0 0 8px; padding: 8px 10px; border-radius: 6px; background: rgba(var(--ion-color-warning-rgb, 255, 196, 9), .18); font-size: .85rem; }
    .share-new { --box-shadow: 0 3px 10px rgba(var(--ion-color-primary-rgb, 56, 128, 255), 0.35); margin: 0; }
  `],
})
export class DashboardShareComponent implements OnChanges {
  /** Id (numérico) del tablero. */
  @Input() groupId: string | number | null = null;
  /** Puede crear, cambiar y eliminar enlaces (permiso de editar tableros); si no, solo los ve. */
  @Input() canEdit = false;

  constructor(private api: ApiService, private alerts: AlertsService, private cdr: ChangeDetectorRef) {
    addIcons({ add, checkmark, closeOutline, copyOutline, linkOutline, trashOutline });
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['groupId']) {
      this.shares = { loaded: false, available: true, max: 5, items: [], busy: false };
      if (this.groupId !== null && this.groupId !== undefined && this.groupId !== '') this.loadShares();
    }
  }

  private okRes(res: { status: number; data: any } | null): boolean {
    return !!res && res.status >= 200 && res.status < 300 && !res.data?.errorsExistFlag;
  }

  // ---- Compartir (Configuración del tablero → Compartir): hasta 5 enlaces, cada uno con sus permisos ----
  readonly shareLabels = SHARE_OPTION_LABELS;
  shares: { loaded: boolean; available: boolean; max: number; items: ShareLink[]; busy: boolean } = { loaded: false, available: true, max: 5, items: [], busy: false };
  linkOf(sh: ShareLink): string { return shareUrl(sh.token); }
  trackShare = (_: number, sh: ShareLink) => sh.token || 'nuevo';
  private shareSnap(sh: ShareLink): string { return JSON.stringify([(sh.name || '').trim(), sh.enabled, sh.options]); }
  private toShare(x: any): ShareLink {
    const sh: ShareLink = { token: x.token, name: x.name || '', enabled: !!x.enabled, options: { ...SHARE_DEFAULTS, ...(x.options || {}) } };
    sh.orig = this.shareSnap(sh);
    return sh;
  }
  async loadShares() {
    const id = this.groupId;
    const res = await this.api.GetRequestRenderQuiet('dashboardsGroup/' + id + '/shares');
    if (id !== this.groupId) return;
    const ok = this.okRes(res);
    this.shares = { loaded: true, available: ok && res!.data.available !== false, max: Number(res?.data?.max) || 5,
      items: ok ? (res!.data.items || []).map((x: any) => this.toShare(x)) : [], busy: false };
    this.cdr.markForCheck();
  }
  get shareDraftOpen(): boolean { return this.shares.items.some(x => x.isNew); }
  /** Paso 1: tarjeta nueva sin enlace; se elige qué permite y luego «Generar enlace». */
  addShare() {
    if (!this.canEdit || this.shareDraftOpen || this.shares.items.length >= this.shares.max) return;
    this.shares.items = [...this.shares.items, { token: '', name: 'Enlace ' + (this.shares.items.length + 1), enabled: true, options: { ...SHARE_DEFAULTS }, isNew: true }];
    this.cdr.markForCheck();
  }
  /** Cambios en pantalla (nombre, activo o permisos): no se guardan hasta dar «Guardar». */
  editShare(sh: ShareLink, change: Partial<Pick<ShareLink, 'name' | 'enabled' | 'options'>>) {
    if (!this.canEdit) return;
    Object.assign(sh, change);
    sh.dirty = !sh.isNew && this.shareSnap(sh) !== sh.orig;
  }
  toggleShareOption(sh: ShareLink, k: keyof ShareOptions) {
    this.editShare(sh, { options: { ...sh.options, [k]: !sh.options[k] } });
  }
  revertShare(sh: ShareLink) {
    if (!sh.orig) return;
    const [name, enabled, options] = JSON.parse(sh.orig);
    Object.assign(sh, { name, enabled, options, dirty: false });
  }
  /** Genera el enlace (nuevo) o guarda los cambios de uno que ya existe. */
  async saveShare(sh: ShareLink) {
    if (!this.canEdit || sh.busy) return;
    sh.busy = true;
    const isNew = !!sh.isNew;
    const body = { name: (sh.name || '').trim().slice(0, 60), enabled: sh.enabled, options: sh.options };
    const base = 'dashboardsGroup/' + this.groupId + '/shares';
    const res = isNew ? await this.api.PostRequestRenderQuiet(base, body) : await this.api.PutRequestRenderQuiet(base + '/' + sh.token, body);
    sh.busy = false;
    if (!this.okRes(res) || !res!.data?.share) {
      this.alerts.Error(res?.data?.message || (isNew ? 'No se pudo generar el enlace' : 'No se pudo guardar el enlace'));
    } else {
      const saved = this.toShare(res!.data.share);
      this.shares.items = this.shares.items.map(x => x === sh ? saved : x);
      this.alerts.Success(isNew ? 'Enlace generado' : 'Enlace guardado');
    }
    this.cdr.markForCheck();
  }
  async removeShare(sh: ShareLink) {
    if (!this.canEdit) return;
    if (sh.isNew) { this.shares.items = this.shares.items.filter(x => x !== sh); return; }
    if (!(await this.alerts.ShowAlert('Quien lo tenga ya no podrá ver el tablero.', 'Eliminar enlace', 'Cancelar', 'Eliminar'))) return;
    const res = await this.api.DeleteRequestRenderQuiet('dashboardsGroup/' + this.groupId + '/shares/' + sh.token);
    if (!this.okRes(res)) { this.alerts.Error(res?.data?.message || 'No se pudo eliminar el enlace'); return; }
    this.shares.items = this.shares.items.filter(x => x !== sh);
    this.cdr.markForCheck();
  }
  async copyShareLink(sh: ShareLink) {
    const link = this.linkOf(sh);
    try { await navigator.clipboard.writeText(link); this.alerts.Success('Enlace copiado'); }
    catch { this.alerts.Info(link, 'Copia el enlace', 8000); }
  }
}
