import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonIcon, IonInput, IonSelect, IonSelectOption } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmark, copyOutline, openOutline } from 'ionicons/icons';
import { AiService } from 'src/app/services/ai.service';
import { AlertsService } from 'src/app/services/alerts.service';

/**
 * Llave del proveedor de IA de la compañía y encendido del asistente (solo SuperAdmin). 2026-12-07.
 * Antes solo se llegaba aquí desde el editor antiguo de widgets (tipo «Asistente IA»).
 * La llave nunca vuelve del servidor: solo se muestran sus últimos 4 caracteres.
 */
@Component({
  selector: 'app-ai-setup',
  standalone: true,
  imports: [CommonModule, FormsModule, IonButton, IonIcon, IonInput, IonSelect, IonSelectOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ais">
      <p class="ais-note">Vale para toda la compañía: enciende el chat y «Crear con IA».</p>
      <ion-select fill="outline" label="Proveedor" labelPlacement="stacked" interface="popover" [ngModel]="form.provider" (ionChange)="setProvider($event.detail.value)">
        <ion-select-option *ngFor="let p of providers" [value]="p.provider">{{ p.provider }}</ion-select-option>
      </ion-select>
      <div class="ais-link" *ngIf="keyLink as k">
        <span>{{ k.label }}</span>
        <ion-button fill="clear" size="small" (click)="copyLink(k.url)"><ion-icon name="copy-outline" slot="start"></ion-icon>{{ copied ? 'Copiado' : 'Copiar enlace' }}</ion-button>
        <ion-button fill="clear" size="small" [href]="k.url" target="_blank" rel="noopener noreferrer"><ion-icon name="open-outline" slot="start"></ion-icon>Abrir</ion-button>
      </div>
      <details class="ais-steps" *ngIf="steps.length">
        <summary>Pasos</summary>
        <ol><li *ngFor="let st of steps">{{ st }}</li></ol>
      </details>
      <p class="ais-note" *ngIf="current as c">Llave guardada: ····{{ c.last4 }} · {{ c.model }}. Déjala vacía para conservarla.</p>
      <ion-input fill="outline" label="Llave" labelPlacement="stacked" type="password" autocomplete="off" [(ngModel)]="form.api_key"
        [placeholder]="current ? '(conservar la actual)' : 'Llave del proveedor'"></ion-input>
      <ion-select *ngIf="models.length" fill="outline" label="Modelo" labelPlacement="stacked" interface="popover" [(ngModel)]="form.model">
        <ion-select-option *ngFor="let m of models" [value]="m.id">{{ m.label }}</ion-select-option>
      </ion-select>
      <ion-input *ngIf="!models.length" fill="outline" label="Modelo" labelPlacement="stacked" [(ngModel)]="form.model"
        [placeholder]="current?.model || modelHint()"></ion-input>
      <ion-input *ngIf="form.provider === 'ollama'" fill="outline" label="URL base" labelPlacement="stacked" [(ngModel)]="form.base_url"
        [placeholder]="current?.base_url || 'https://… de tu servidor Ollama'"></ion-input>
      <p class="ais-error" *ngIf="error">{{ error }}</p>
      <div class="ais-foot">
        <ion-button fill="solid" color="primary" shape="round" [disabled]="busy || !loaded" (click)="save()">
          <ion-icon name="checkmark" slot="start"></ion-icon>{{ busy ? 'Guardando…' : 'Guardar y encender' }}</ion-button>
      </div>
    </div>
  `,
  styles: [`
    .ais { display: flex; flex-direction: column; gap: 12px; }
    .ais-link { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; font-size: 12.5px; color: var(--ion-color-medium); margin: -4px 0; }
    .ais-link span { margin-right: auto; } .ais-link ion-button { margin: 0; text-transform: none; }
    .ais-steps { font-size: 13px; border: 1px solid rgba(128, 128, 128, .28); border-radius: 10px; padding: 6px 12px; }
    .ais-steps summary { cursor: pointer; font-weight: 600; } .ais-steps ol { margin: 6px 0 4px; padding-left: 20px; } .ais-steps li { margin-bottom: 4px; }
    .ais-note { margin: 0; font-size: 12.5px; color: var(--ion-color-medium); }
    .ais-error { margin: 0; padding: 8px 12px; border-radius: 10px; font-size: 13px; background: rgba(220, 38, 38, .1); color: var(--ion-color-danger); }
    .ais-foot { display: flex; justify-content: flex-end; }
  `],
})
export class AiSetupComponent implements OnInit {
  @Input() companyId: any;
  @Output() saved = new EventEmitter<void>();

  providers: any[] = [];
  credentials: any[] = [];
  form = { provider: 'groq', api_key: '', model: '', base_url: '' };
  /** Página de cada proveedor donde se crea la llave. */
  static readonly KEY_LINKS: Record<string, { label: string; url: string }> = {
    anthropic: { label: 'Consigue tu llave en Claude Console', url: 'https://console.anthropic.com/settings/keys' },
    openai: { label: 'Consigue tu llave en OpenAI', url: 'https://platform.openai.com/api-keys' },
    groq: { label: 'Consigue tu llave en Groq', url: 'https://console.groq.com/keys' },
    ollama: { label: 'Ollama no usa llave; instálalo aquí', url: 'https://ollama.com/download' },
  };
  /** Cómo conseguir la llave, paso a paso. */
  static readonly STEPS: Record<string, string[]> = {
    anthropic: [
      'Abre el enlace e inicia sesión (o crea la cuenta).',
      'En «¿Cómo usarás la Claude API?» elige Individual. Organización solo si varias personas compartirán la facturación.',
      'En Billing agrega saldo: la API se cobra aparte de la suscripción de Claude.',
      'En API keys pulsa «Create key», ponle un nombre y copia la llave (empieza con sk-ant- y solo se muestra una vez).',
      'Pégala aquí, elige el modelo y pulsa «Guardar y encender».',
    ],
    openai: [
      'Abre el enlace e inicia sesión.',
      'En Billing agrega saldo: la API se cobra aparte de ChatGPT.',
      'Pulsa «Create new secret key» y copia la llave (empieza con sk-; solo se muestra una vez).',
      'Pégala aquí, escribe el modelo y pulsa «Guardar y encender».',
    ],
    groq: [
      'Abre el enlace e inicia sesión.',
      'Pulsa «Create API Key» y copia la llave (empieza con gsk_; solo se muestra una vez).',
      'Pégala aquí, escribe el modelo y pulsa «Guardar y encender».',
    ],
    ollama: [
      'Instala Ollama en un servidor que el backend pueda alcanzar y descarga un modelo.',
      'Escribe aquí el modelo y la URL base de ese servidor, y pulsa «Guardar y encender».',
    ],
  };
  get steps(): string[] { return AiSetupComponent.STEPS[this.form.provider] || []; }
  get keyLink() { return AiSetupComponent.KEY_LINKS[this.form.provider] || null; }
  copied = false;
  async copyLink(url: string) {
    try { await navigator.clipboard.writeText(url); } catch { this.alerts.Info(url); return; }
    this.copied = true;
    this.cdr.markForCheck();
    setTimeout(() => { this.copied = false; this.cdr.markForCheck(); }, 1800);
  }
  /** Proveedores con lista cerrada de modelos: se elige, no se escribe. */
  static readonly MODELS: Record<string, { id: string; label: string }[]> = {
    anthropic: [
      { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (recomendado)' },
      { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (equilibrado)' },
      { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (rápido y económico)' },
      { id: 'claude-fable-5-2', label: 'Claude Fable 5.2 (el más capaz)' },
    ],
  };
  get models() {
    const list = AiSetupComponent.MODELS[this.form.provider] || [];
    const saved = this.current?.model;   // un modelo guardado que ya no está en la lista se conserva
    return saved && list.length && !list.some(m => m.id === saved) ? [{ id: saved, label: saved }, ...list] : list;
  }
  setProvider(p: string) {
    this.form.provider = p;
    const list = AiSetupComponent.MODELS[p];
    this.form.model = list ? (this.current?.model || list[0].id) : '';
  }
  /** Ejemplo de modelo según el proveedor elegido. */
  modelHint(): string {
    return ({ anthropic: 'claude-opus-5-5', ollama: 'El que tengas instalado' } as Record<string, string>)[this.form.provider] || 'Obligatorio con llave nueva';
  }
  loaded = false;
  busy = false;
  error = '';

  constructor(private ai: AiService, private alerts: AlertsService, private cdr: ChangeDetectorRef) {
    addIcons({ checkmark, copyOutline, openOutline });
  }

  get current(): any { return this.credentials.find(c => c.provider === this.form.provider); }

  async ngOnInit() {
    [this.providers, this.credentials] = await Promise.all([this.ai.proveedores(), this.ai.credenciales(this.companyId)]);
    if (this.credentials[0]) this.setProvider(this.credentials[0].provider);
    this.loaded = true;
    this.cdr.markForCheck();
  }

  async save() {
    if (this.busy) return;
    const key = this.form.api_key.trim();
    this.error = '';
    if (!key && !this.current) { this.error = 'Captura la llave del proveedor'; return; }
    this.busy = true;
    this.cdr.markForCheck();
    try {
      if (key) {
        const e = await this.ai.guardarCredencial({
          company_id: this.companyId, provider: this.form.provider, api_key: key,
          model: this.form.model.trim() || undefined,
          base_url: this.form.provider === 'ollama' ? (this.form.base_url.trim() || undefined) : undefined,
        });
        if (e) { this.error = e; return; }
        this.form.api_key = '';
        this.credentials = await this.ai.credenciales(this.companyId);
      }
      const e = await this.ai.encender(this.companyId);
      if (e) { this.error = e; return; }
      this.alerts.Success('Asistente encendido');
      this.saved.emit();
    } finally {
      this.busy = false;
      this.cdr.markForCheck();
    }
  }
}
