import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonIcon, IonSelect, IonSelectOption, IonSpinner, IonTextarea } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { sparklesOutline, checkmark, refreshOutline } from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { AiService } from 'src/app/services/ai.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { AiDraftDashboard, aiCatalog, aiThemeSettings, aiThemes, buildAiWidgets, packLayouts } from '../dashboard-ai';
import { getWidgetDefinition } from '../widget-registry';

interface Preview { dash: AiDraftDashboard; keep: boolean; rows: number; cells: { x: number; y: number; w: number; h: number; name: string; icon: string; plain: boolean }[]; }

/**
 * Crear tableros a partir de una descripción (2026-12-07).
 * Describir → «Generar» (el asistente propone un borrador) → vista previa → «Crear».
 * Nada se guarda hasta pulsar «Crear»; se crea con los mismos servicios que un tablero importado.
 */
@Component({
  selector: 'app-dashboard-ai',
  standalone: true,
  imports: [CommonModule, FormsModule, IonButton, IonIcon, IonSelect, IonSelectOption, IonSpinner, IonTextarea],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dai">
      <label class="dai-org" *ngIf="organizations.length > 1">
        <span>Organización</span>
        <ion-select interface="popover" aria-label="Organización" [ngModel]="org()" [disabled]="!!busy" (ionChange)="orgId = $event.detail.value; previews = []">
          <ion-select-option *ngFor="let o of organizations" [value]="o.OrganizationId">{{ o.Name }}</ion-select-option>
        </ion-select>
      </label>
      <p class="org-one dai-org-one" *ngIf="organizations.length === 1"><ion-icon name="business-outline" aria-hidden="true"></ion-icon>{{ organizations[0].Name }}</p>
      <ion-textarea class="dai-prompt" fill="outline" label="Describe el tablero" labelPlacement="stacked" [rows]="4" [counter]="true" maxlength="2000"
        placeholder="Un tablero de la línea 1 con temperatura y presión en indicadores, una gráfica del día y las alertas. Tema oscuro."
        [(ngModel)]="prompt" [disabled]="!!busy"></ion-textarea>
      <div class="dai-actions">
        <small>Se envían al asistente solo los nombres de tus equipos y sensores.</small>
        <ion-button fill="solid" color="primary" shape="round" [disabled]="!!busy || !prompt.trim()" (click)="generate()">
          <ion-spinner *ngIf="busy === 'draft'" name="crescent" slot="start"></ion-spinner>
          <ion-icon *ngIf="busy !== 'draft'" [name]="previews.length ? 'refresh-outline' : 'sparkles-outline'" slot="start"></ion-icon>
          {{ busy === 'draft' ? 'Generando…' : previews.length ? 'Volver a generar' : 'Generar' }}</ion-button>
      </div>
      <p class="dai-error" *ngIf="error">{{ error }}</p>

      <div class="dai-card" *ngFor="let p of previews" [class.off]="!p.keep">
        <div class="dai-head">
          <input type="checkbox" [(ngModel)]="p.keep" [disabled]="!!busy" [attr.aria-label]="'Crear ' + p.dash.name">
          <input type="text" class="dai-name" [(ngModel)]="p.dash.name" maxlength="80" [disabled]="!!busy" aria-label="Nombre del tablero">
          <span class="dai-count">{{ p.cells.length }} widgets</span>
        </div>
        <div class="dai-grid" [style.grid-template-rows]="'repeat(' + p.rows + ', 13px)'">
          <div *ngFor="let c of p.cells" class="dai-cell" [class.plain]="c.plain" [title]="c.name"
            [style.grid-column]="(c.x + 1) + ' / span ' + c.w" [style.grid-row]="(c.y + 1) + ' / span ' + c.h">
            <ion-icon [name]="c.icon" aria-hidden="true"></ion-icon><span>{{ c.name }}</span>
          </div>
        </div>
      </div>
      <p class="dai-note" *ngIf="dropped">{{ dropped }} widgets descartados por no ser válidos.</p>

      <div class="dai-foot" *ngIf="previews.length">
        <small>Podrás editarlo después como cualquier tablero.</small>
        <ion-button fill="solid" color="success" shape="round" [disabled]="!!busy || !selected" (click)="create()">
          <ion-spinner *ngIf="busy === 'create'" name="crescent" slot="start"></ion-spinner>
          <ion-icon *ngIf="busy !== 'create'" name="checkmark" slot="start"></ion-icon>
          {{ selected > 1 ? 'Crear ' + selected + ' tableros' : 'Crear tablero' }}</ion-button>
      </div>
    </div>
  `,
  styles: [`
    .dai { display: flex; flex-direction: column; gap: 12px; }
    .dai-org { display: flex; align-items: center; gap: 10px; font-size: 13px; }
    .dai-org ion-select { min-height: 36px; max-width: 320px; }
    .dai-actions, .dai-foot { display: flex; align-items: center; gap: 12px; justify-content: space-between; flex-wrap: wrap; }
    .dai-actions small, .dai-foot small, .dai-note { color: var(--ion-color-medium); font-size: 12px; margin: 0; }
    .dai-error { margin: 0; padding: 8px 12px; border-radius: 10px; font-size: 13px; background: rgba(220, 38, 38, .1); color: var(--ion-color-danger); }
    .dai-card { border: 1px solid rgba(128, 128, 128, .28); border-radius: 14px; padding: 10px 12px 12px; }
    .dai-card.off { opacity: .5; }
    .dai-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
    .dai-head input[type=checkbox] { width: 17px; height: 17px; accent-color: var(--ion-color-primary); }
    .dai-name { flex: 1; min-width: 0; border: 0; border-bottom: 1px dashed rgba(128, 128, 128, .5); background: transparent; color: inherit; font-weight: 600; font-size: 15px; padding: 3px 2px; }
    .dai-count { font-size: 12px; color: var(--ion-color-medium); white-space: nowrap; }
    .dai-grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: 3px; max-height: 320px; overflow: auto; }
    .dai-cell { display: flex; align-items: center; gap: 4px; min-width: 0; overflow: hidden; padding: 0 5px; border-radius: 5px; font-size: 10.5px; line-height: 1.1;
      background: rgba(var(--ion-color-primary-rgb), .12); border: 1px solid rgba(var(--ion-color-primary-rgb), .3); }
    .dai-cell.plain { background: rgba(128, 128, 128, .12); border-color: rgba(128, 128, 128, .3); }
    .dai-cell ion-icon { flex: none; font-size: 12px; }
    .dai-cell span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  `],
})
export class DashboardAiComponent {
  @Input() organizations: { OrganizationId: any; Name: string }[] = [];
  @Input() set organizationId(v: any) { if (v !== undefined && v !== null && v !== '') this.orgId = v; }
  @Input() userId: any;
  /** Ids de los tableros creados (el primero es el que se abre). */
  @Output() created = new EventEmitter<number[]>();

  orgId: any = null;
  prompt = '';
  busy: '' | 'draft' | 'create' = '';
  error = '';
  dropped = 0;
  previews: Preview[] = [];

  constructor(private api: ApiService, private ai: AiService, private alerts: AlertsService,
    private data: DashboardDataService, private cdr: ChangeDetectorRef) {
    addIcons({ sparklesOutline, checkmark, refreshOutline });
  }

  get selected(): number { return this.previews.filter(p => p.keep).length; }

  org(): any { return this.orgId ?? this.organizations[0]?.OrganizationId; }

  async generate() {
    if (this.busy || !this.prompt.trim()) return;
    this.busy = 'draft';
    this.error = '';
    this.cdr.markForCheck();
    const r = await this.ai.dashboardDraft({ prompt: this.prompt.trim(), organization_id: this.org(), catalog: aiCatalog(), themes: aiThemes() });
    this.busy = '';
    if (r.error) {
      this.error = r.error;
    } else {
      this.dropped = r.dropped;
      this.previews = r.dashboards.map(dash => this.preview(dash));
    }
    this.cdr.markForCheck();
  }

  private preview(dash: AiDraftDashboard): Preview {
    const layouts = packLayouts(dash.widgets);
    const cells = dash.widgets.map((w, i) => {
      const def = getWidgetDefinition(w.type);
      return { ...layouts[i], name: w.name, icon: def?.icon || 'square-outline', plain: def?.category === 'contenido' };
    });
    return { dash, keep: true, cells, rows: Math.max(1, ...cells.map(c => c.y + c.h)) };
  }

  async create() {
    if (this.busy || !this.selected) return;
    this.busy = 'create';
    this.error = '';
    this.cdr.markForCheck();
    const ids: number[] = [];
    try {
      const orgId = this.org();
      const cat: any = await this.data.catalog(orgId, false);
      const machines = Array.isArray(cat?.items) ? cat.items : [];
      for (const p of this.previews.filter(x => x.keep)) {
        const widgets = buildAiWidgets(p.dash, machines);
        if (!widgets.length) throw new Error('«' + p.dash.name + '» quedó sin widgets válidos');
        const made: any = await this.api.PostRequestRenderQuiet('dashboardsGroup', {
          group_name: (p.dash.name || 'Tablero').slice(0, 200), description: p.dash.description || '', created_by: this.userId, organization_id: orgId,
        });
        const groupId = made?.data?.items?.dashboard_group_id;
        if (!groupId) throw new Error(made?.data?.message || made?.data?.error || 'No se pudo crear el tablero');
        ids.push(groupId);
        const res: any = await this.api.PostRequestRenderQuiet('dashboardsGroup/' + groupId + '/import', { widgets });
        if (res?.status !== 201) throw new Error(res?.data?.message || 'No se pudieron agregar los widgets');
        const settings = aiThemeSettings(p.dash);
        if (settings) await this.api.PutRequestRenderQuiet('dashboardsGroup/' + groupId + '/settings', { settings });
        p.keep = false; // ya creado: si otro falla, no se repite al reintentar
      }
      this.alerts.Success(ids.length > 1 ? ids.length + ' tableros creados' : 'Tablero creado');
      this.previews = [];
      this.prompt = '';
    } catch (e: any) {
      this.error = e?.message || 'No se pudo crear el tablero';
    } finally {
      this.busy = '';
      this.cdr.markForCheck();
      if (ids.length) this.created.emit(ids);
    }
  }
}
