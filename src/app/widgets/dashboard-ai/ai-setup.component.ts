import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonIcon, IonInput, IonSelect, IonSelectOption } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmark } from 'ionicons/icons';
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
      <ion-select fill="outline" label="Proveedor" labelPlacement="stacked" interface="popover" [(ngModel)]="form.provider">
        <ion-select-option *ngFor="let p of providers" [value]="p.provider">{{ p.provider }}</ion-select-option>
      </ion-select>
      <p class="ais-note" *ngIf="current as c">Llave guardada: ····{{ c.last4 }} · {{ c.model }}. Déjala vacía para conservarla.</p>
      <ion-input fill="outline" label="Llave" labelPlacement="stacked" type="password" autocomplete="off" [(ngModel)]="form.api_key"
        [placeholder]="current ? '(conservar la actual)' : 'Llave del proveedor'"></ion-input>
      <ion-input fill="outline" label="Modelo" labelPlacement="stacked" [(ngModel)]="form.model"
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
  /** Ejemplo de modelo según el proveedor elegido. */
  modelHint(): string {
    return ({ anthropic: 'claude-opus-5-5', ollama: 'El que tengas instalado' } as Record<string, string>)[this.form.provider] || 'Obligatorio con llave nueva';
  }
  loaded = false;
  busy = false;
  error = '';

  constructor(private ai: AiService, private alerts: AlertsService, private cdr: ChangeDetectorRef) {
    addIcons({ checkmark });
  }

  get current(): any { return this.credentials.find(c => c.provider === this.form.provider); }

  async ngOnInit() {
    [this.providers, this.credentials] = await Promise.all([this.ai.proveedores(), this.ai.credenciales(this.companyId)]);
    if (this.credentials[0]) this.form.provider = this.credentials[0].provider;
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
