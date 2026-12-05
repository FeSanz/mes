import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { AlertsService } from 'src/app/services/alerts.service';
import { ApiService } from 'src/app/services/api.service';

interface Tpl { key: string; name: string; subject: string; title: string; body: string; button: string; accent: string; vars: string[]; custom: boolean }

/**
 * Redacción de los correos por compañía (2026-12-05): lista a la izquierda, texto y vista previa a la derecha.
 * API: `/email-templates` (ver iot-services-rd/docs/correos-y-acceso.md).
 */
@Component({
  selector: 'app-email-templates',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="et">
      <p class="et-warn" *ngIf="loaded && !smtp">El correo no está configurado en el servidor: nada se envía todavía.</p>
      <div class="et-grid" *ngIf="items.length">
        <nav class="et-list">
          <button type="button" *ngFor="let t of items" [class.on]="t.key === cur?.key" (click)="pick(t)">
            <i [style.background]="t.accent"></i><span>{{ t.name }}</span><em *ngIf="t.custom">Editada</em>
          </button>
        </nav>

        <section class="et-form" *ngIf="cur as t">
          <label><span>Asunto</span><input type="text" maxlength="200" [(ngModel)]="t.subject" (ngModelChange)="touch()"></label>
          <label><span>Título</span><input type="text" maxlength="200" [(ngModel)]="t.title" (ngModelChange)="touch()"></label>
          <label><span>Mensaje</span><textarea #body rows="7" maxlength="4000" [(ngModel)]="t.body" (ngModelChange)="touch()"></textarea></label>
          <div class="et-vars">
            <small>Datos:</small>
            <button type="button" *ngFor="let v of t.vars" (click)="insert(v, body)" [title]="'Insertar ' + v">{{ '{' + '{' + v + '}' + '}' }}</button>
          </div>
          <div class="et-row">
            <label class="grow"><span>Botón</span><input type="text" maxlength="200" [(ngModel)]="t.button" (ngModelChange)="touch()"></label>
            <label><span>Color</span><input type="color" [(ngModel)]="t.accent" (ngModelChange)="touch()"></label>
          </div>
          <div class="et-actions">
            <button type="button" class="ghost" *ngIf="t.custom" [disabled]="busy" (click)="restore()">Restaurar</button>
            <button type="button" class="ghost" [disabled]="busy || dirty || !smtp" (click)="sendTest()" [title]="dirty ? 'Guarda primero' : ''">Enviarme prueba</button>
            <button type="button" class="main" [disabled]="busy || !dirty" (click)="save()">Guardar</button>
          </div>
        </section>

        <section class="et-preview" *ngIf="cur">
          <small>Vista previa · {{ previewSubject }}</small>
          <iframe title="Vista previa del correo" sandbox="" [srcdoc]="previewHtml"></iframe>
        </section>
      </div>
      <p class="et-empty" *ngIf="loaded && !items.length">No se pudieron leer las plantillas</p>
    </div>
  `,
  styles: [`
    .et { --l: rgba(var(--ion-text-color-rgb, 15, 23, 42), .14); --m: rgba(var(--ion-text-color-rgb, 15, 23, 42), .6); font-size: .9rem; }
    .et-warn { margin: 0 0 12px; padding: 10px 12px; border-radius: 10px; background: rgba(217, 119, 6, .14); border: 1px solid rgba(217, 119, 6, .4); }
    .et-empty { color: var(--m); text-align: center; margin: 24px 0; }
    .et-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
    @media (min-width: 900px) { .et-grid { grid-template-columns: 220px minmax(0, 1fr); } .et-preview { grid-column: 1 / -1; } }
    @media (min-width: 1500px) { .et-grid { grid-template-columns: 240px minmax(320px, 1fr) minmax(380px, 1.1fr); } .et-preview { grid-column: auto; } }
    .et-list { display: flex; flex-direction: column; gap: 4px; }
    @media (max-width: 899px) { .et-list { flex-direction: row; overflow-x: auto; padding-bottom: 4px; } .et-list button { flex: none; } }
    .et-list button { display: flex; align-items: center; gap: 8px; padding: 9px 10px; border-radius: 10px; border: 1px solid transparent; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; white-space: nowrap; }
    .et-list button:hover { background: rgba(var(--ion-text-color-rgb, 15, 23, 42), .06); }
    .et-list button.on { border-color: var(--ion-color-primary); background: rgba(var(--ion-color-primary-rgb), .1); font-weight: 600; }
    .et-list i { flex: none; width: 10px; height: 10px; border-radius: 50%; }
    .et-list span { flex: 1; overflow: hidden; text-overflow: ellipsis; }
    .et-list em { font-style: normal; font-size: .72rem; padding: 1px 7px; border-radius: 999px; background: rgba(var(--ion-color-primary-rgb), .15); color: var(--ion-color-primary); }
    .et-form { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
    .et-form label { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .et-form label > span { font-size: .74rem; font-weight: 700; letter-spacing: .03em; text-transform: uppercase; color: var(--m); }
    .et-form input[type=text], .et-form textarea { padding: 9px 11px; border-radius: 10px; border: 1px solid var(--l); background: var(--ion-background-color, #fff); color: inherit; font: inherit; width: 100%; box-sizing: border-box; }
    .et-form textarea { resize: vertical; line-height: 1.45; }
    .et-form input[type=color] { width: 56px; height: 38px; padding: 2px; border-radius: 10px; border: 1px solid var(--l); background: transparent; }
    .et-row { display: flex; gap: 10px; align-items: flex-end; } .et-row .grow { flex: 1; }
    .et-vars { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; margin-top: -4px; }
    .et-vars small { color: var(--m); }
    .et-vars button { padding: 2px 8px; border-radius: 999px; border: 1px solid var(--l); background: transparent; color: inherit; font: inherit; font-size: .78rem; font-family: ui-monospace, Consolas, monospace; cursor: pointer; }
    .et-vars button:hover { border-color: var(--ion-color-primary); color: var(--ion-color-primary); }
    .et-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-top: 4px; }
    .et-actions button { height: 38px; padding: 0 16px; border-radius: 10px; font: inherit; font-weight: 600; cursor: pointer; border: 1px solid var(--l); background: transparent; color: inherit; }
    .et-actions button.main { background: var(--ion-color-primary); border-color: transparent; color: var(--ion-color-primary-contrast, #fff); }
    .et-actions button:disabled { opacity: .5; cursor: default; }
    .et-preview { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .et-preview small { color: var(--m); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .et-preview iframe { width: 100%; height: 460px; border: 1px solid var(--l); border-radius: 12px; background: #f1f5f9; }
  `],
})
export class EmailTemplatesComponent implements OnInit {
  items: Tpl[] = [];
  cur: Tpl | null = null;
  smtp = true;
  loaded = false;
  busy = false;
  dirty = false;
  previewSubject = '';
  previewHtml: SafeHtml = '';
  private timer: any = null;
  private seq = 0;

  constructor(private api: ApiService, private alerts: AlertsService, private cd: ChangeDetectorRef, private sanitizer: DomSanitizer) {}

  ngOnInit() { this.load(); }

  async load(keep?: string) {
    const r = await this.api.GetRequestRenderQuiet('email-templates');
    this.loaded = true;
    if (r && r.status === 200 && !r.data?.errorsExistFlag) {
      this.items = r.data.items || [];
      this.smtp = r.data.smtp !== false;
      const t = this.items.find(x => x.key === (keep || this.cur?.key)) || this.items[0] || null;
      if (t) this.pick(t);
    } else { this.items = []; }
    this.cd.detectChanges();
  }

  pick(t: Tpl) { this.cur = { ...t, vars: [...t.vars] }; this.dirty = false; this.preview(); }
  touch() { this.dirty = true; clearTimeout(this.timer); this.timer = setTimeout(() => this.preview(), 500); }

  insert(v: string, el: HTMLTextAreaElement) {
    if (!this.cur) return;
    const token = '{{' + v + '}}', at = el.selectionStart ?? this.cur.body.length, to = el.selectionEnd ?? at;
    this.cur.body = this.cur.body.slice(0, at) + token + this.cur.body.slice(to);
    this.touch();
    setTimeout(() => { el.focus(); el.setSelectionRange(at + token.length, at + token.length); });
  }

  private fields(t: Tpl) { return { subject: t.subject, title: t.title, body: t.body, button: t.button, accent: t.accent }; }

  private async preview() {
    const t = this.cur;
    if (!t) return;
    const seq = ++this.seq;
    const r = await this.api.PostRequestRenderQuiet(`email-templates/${t.key}/preview`, this.fields(t));
    if (seq !== this.seq) return;
    if (r && r.status === 200 && !r.data?.errorsExistFlag) {
      this.previewSubject = r.data.subject || '';
      // el HTML lo arma el servidor escapando los textos; se muestra en un iframe aislado (sandbox, sin scripts)
      this.previewHtml = this.sanitizer.bypassSecurityTrustHtml(r.data.html || '');
    }
    this.cd.detectChanges();
  }

  async save() {
    const t = this.cur;
    if (!t || this.busy) return;
    this.busy = true;
    const r = await this.api.PutRequestRenderQuiet('email-templates/' + t.key, this.fields(t));
    this.busy = false;
    if (r && r.status === 200 && !r.data?.errorsExistFlag) { this.alerts.Success('Plantilla guardada'); await this.load(t.key); }
    else this.alerts.Info(r?.data?.message || 'No se pudo guardar');
    this.cd.detectChanges();
  }

  async restore() {
    const t = this.cur;
    if (!t || this.busy) return;
    if (!(await this.alerts.ShowAlert('Vuelve al texto original de «' + t.name + '».', 'Restaurar', 'Cancelar', 'Restaurar'))) return;
    this.busy = true;
    const r = await this.api.DeleteRequestRenderQuiet('email-templates/' + t.key);
    this.busy = false;
    if (r && r.status === 200 && !r.data?.errorsExistFlag) { this.alerts.Success('Restaurada'); await this.load(t.key); }
    else this.alerts.Info(r?.data?.message || 'No se pudo restaurar');
    this.cd.detectChanges();
  }

  async sendTest() {
    const t = this.cur;
    if (!t || this.busy) return;
    this.busy = true;
    const r = await this.api.PostRequestRenderQuiet(`email-templates/${t.key}/preview`, { send: true });
    this.busy = false;
    if (r?.data?.sent?.ok) this.alerts.Success('Prueba enviada a tu correo');
    else this.alerts.Info('No se pudo enviar' + (r?.data?.sent?.reason ? ': ' + r.data.sent.reason : ''));
    this.cd.detectChanges();
  }
}
