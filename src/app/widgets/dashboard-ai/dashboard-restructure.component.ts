import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonIcon, IonSpinner, IonTextarea } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { sparklesOutline, checkmark, refreshOutline, arrowUndoOutline } from 'ionicons/icons';
import { ApiService } from 'src/app/services/api.service';
import { AiService } from 'src/app/services/ai.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { aiThemeSettings, aiThemes, buildAiWidgets } from '../dashboard-ai';
import { getWidgetDefinition } from '../widget-registry';
import { GRID_COLUMNS, readLayout } from '../widget-layout';

interface Current { id: number; type: string; name: string; x: number; y: number; w: number; h: number; }
interface Item { id?: number; new?: string; name?: string; w: number; h: number; }
interface Cell { x: number; y: number; w: number; h: number; name: string; icon: string; plain: boolean; added: boolean; }

/** Acomoda en orden, de izquierda a derecha; baja de renglón cuando no cabe. */
export function flowLayouts(sizes: { w: number; h: number }[]): { x: number; y: number; w: number; h: number }[] {
  const out: { x: number; y: number; w: number; h: number }[] = [];
  let x = 0, y = 0, rowH = 0;
  for (const s of sizes) {
    const w = Math.min(Math.max(Math.round(s.w) || 4, 1), GRID_COLUMNS);
    const h = Math.min(Math.max(Math.round(s.h) || 4, 1), 24);
    if (x + w > GRID_COLUMNS) { x = 0; y += rowH; rowH = 0; }
    out.push({ x, y, w, h });
    x += w;
    rowH = Math.max(rowH, h);
  }
  return out;
}

type Undo = { layouts: Current[]; ids: Set<number>; settings: Record<string, any> | null };
/** Último acomodo anterior por tablero: sobrevive a cerrar la configuración (no a recargar la página). */
const UNDO = new Map<string, Undo>();

/**
 * Reorganizar un tablero con indicaciones (2026-12-07).
 * Indicaciones → «Proponer» → vista previa → «Aplicar». El asistente solo cambia orden y tamaño,
 * y puede agregar títulos de sección; no borra ni edita widgets. «Deshacer» devuelve el acomodo anterior.
 */
@Component({
  selector: 'app-dashboard-restructure',
  standalone: true,
  imports: [CommonModule, FormsModule, IonButton, IonIcon, IonSpinner, IonTextarea],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dai">
      <ion-textarea class="dai-prompt" fill="outline" label="¿Cómo lo quieres?" labelPlacement="stacked" [rows]="3" [counter]="true" maxlength="2000"
        placeholder="Indicadores arriba en una fila, las gráficas a todo el ancho y un título por cada línea."
        [(ngModel)]="prompt" [disabled]="!!busy"></ion-textarea>
      <div class="dai-actions">
        <small>{{ hasSections ? 'Solo reorganiza la sección principal.' : 'Solo cambia orden y tamaño; no borra widgets.' }}</small>
        <ion-button fill="solid" color="primary" shape="round" [disabled]="!!busy || !prompt.trim() || !widgets.length" (click)="propose()">
          <ion-spinner *ngIf="busy === 'draft'" name="crescent" slot="start"></ion-spinner>
          <ion-icon *ngIf="busy !== 'draft'" [name]="cells.length ? 'refresh-outline' : 'sparkles-outline'" slot="start"></ion-icon>
          {{ busy === 'draft' ? 'Pensando…' : cells.length ? 'Otra propuesta' : 'Proponer' }}</ion-button>
      </div>
      <p class="dai-error" *ngIf="error">{{ error }}</p>

      <div class="dai-card" *ngIf="cells.length">
        <div class="dai-head"><b>Propuesta</b><span class="dai-count">{{ summary }}</span></div>
        <div class="dai-grid" [style.grid-template-rows]="'repeat(' + rows + ', 13px)'">
          <div *ngFor="let c of cells" class="dai-cell" [class.plain]="c.plain" [class.added]="c.added" [title]="c.name"
            [style.grid-column]="(c.x + 1) + ' / span ' + c.w" [style.grid-row]="(c.y + 1) + ' / span ' + c.h">
            <ion-icon [name]="c.icon" aria-hidden="true"></ion-icon><span>{{ c.name }}</span>
          </div>
        </div>
      </div>

      <div class="dai-foot" *ngIf="cells.length || undo">
        <ion-button *ngIf="undo" fill="outline" color="medium" shape="round" [disabled]="!!busy" (click)="revert()">
          <ion-spinner *ngIf="busy === 'undo'" name="crescent" slot="start"></ion-spinner>
          <ion-icon *ngIf="busy !== 'undo'" name="arrow-undo-outline" slot="start"></ion-icon>Deshacer</ion-button>
        <span></span>
        <ion-button *ngIf="cells.length" fill="solid" color="success" shape="round" [disabled]="!!busy" (click)="apply()">
          <ion-spinner *ngIf="busy === 'apply'" name="crescent" slot="start"></ion-spinner>
          <ion-icon *ngIf="busy !== 'apply'" name="checkmark" slot="start"></ion-icon>Aplicar</ion-button>
      </div>
    </div>
  `,
  styles: [`
    .dai { display: flex; flex-direction: column; gap: 12px; }
    .dai-actions, .dai-foot { display: flex; align-items: center; gap: 12px; justify-content: space-between; flex-wrap: wrap; }
    .dai-actions small { color: var(--ion-color-medium); font-size: 12px; margin: 0; }
    .dai-error { margin: 0; padding: 8px 12px; border-radius: 10px; font-size: 13px; background: rgba(220, 38, 38, .1); color: var(--ion-color-danger); }
    .dai-card { border: 1px solid rgba(128, 128, 128, .28); border-radius: 14px; padding: 10px 12px 12px; }
    .dai-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 8px; font-size: 14px; }
    .dai-count { font-size: 12px; color: var(--ion-color-medium); }
    .dai-grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: 3px; max-height: 340px; overflow: auto; }
    .dai-cell { display: flex; align-items: center; gap: 4px; min-width: 0; overflow: hidden; padding: 0 5px; border-radius: 5px; font-size: 10.5px; line-height: 1.1;
      background: rgba(var(--ion-color-primary-rgb), .12); border: 1px solid rgba(var(--ion-color-primary-rgb), .3); }
    .dai-cell.plain { background: rgba(128, 128, 128, .12); border-color: rgba(128, 128, 128, .3); }
    .dai-cell.added { border-style: dashed; border-color: var(--ion-color-success); }
    .dai-cell ion-icon { flex: none; font-size: 12px; }
    .dai-cell span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  `],
})
export class DashboardRestructureComponent {
  @Input() groupId: any;
  @Input() organizationId: any;
  /** Widgets de la sección principal, tal como los tiene la página. */
  @Input() widgets: any[] = [];
  @Input() hasSections = false;
  /** Ajustes guardados del tablero: el tema propuesto se mezcla con ellos. */
  @Input() savedSettings: Record<string, any> | null = null;
  @Input() canTheme = true;
  /** Se aplicó o se deshizo: la página vuelve a cargar el tablero. */
  @Output() applied = new EventEmitter<{ settings: boolean }>();

  prompt = '';
  busy: '' | 'draft' | 'apply' | 'undo' = '';
  error = '';
  summary = '';
  cells: Cell[] = [];
  rows = 1;
  /** Acomodo anterior de la última aplicación en este tablero. */
  get undo(): Undo | null { return UNDO.get(String(this.groupId)) || null; }
  set undo(v: Undo | null) { v ? UNDO.set(String(this.groupId), v) : UNDO.delete(String(this.groupId)); }
  private proposal: { items: Item[]; theme: string | null; tint: string | null } | null = null;

  constructor(private api: ApiService, private ai: AiService, private alerts: AlertsService, private cdr: ChangeDetectorRef) {
    addIcons({ sparklesOutline, checkmark, refreshOutline, arrowUndoOutline });
  }

  private current(): Current[] {
    return (this.widgets || []).map((w: any, i: number) => {
      const l = readLayout(w.jsonParams) || { x: 0, y: 1000 + i, w: Number(w.colSize) || 4, h: 4 };
      return { id: Number(w.id), type: String(w.jsonParams?.widgetType || 'widget'), name: String(w.name || ''), ...l };
    }).filter(w => w.id > 0).sort((a, b) => a.y - b.y || a.x - b.x);
  }

  async propose() {
    if (this.busy || !this.prompt.trim()) return;
    this.busy = 'draft';
    this.error = '';
    this.cdr.markForCheck();
    const now = this.current();
    const r = await this.ai.dashboardRestructure({
      prompt: this.prompt.trim(), organization_id: this.organizationId,
      widgets: now.map(w => ({ id: w.id, type: w.type, name: w.name, w: w.w, h: w.h })), themes: this.canTheme ? aiThemes() : [],
    });
    this.busy = '';
    if (r.error || !r.data) {
      this.error = r.error || 'No se pudo reorganizar.';
    } else {
      // Solo ids que siguen en el tablero; el servidor ya repuso los que faltaban.
      const byId = new Map(now.map(w => [w.id, w]));
      const items: Item[] = r.data.items.filter((it: Item) => it.new ? true : byId.has(Number(it.id)));
      this.proposal = { items, theme: r.data.theme, tint: r.data.tint };
      const layouts = flowLayouts(items);
      this.cells = items.map((it, i) => {
        const type = it.new || byId.get(Number(it.id))!.type;
        const def = getWidgetDefinition(type);
        return {
          ...layouts[i], name: it.new ? (it.name || '') : (byId.get(Number(it.id))!.name || def?.label || ''),
          icon: def?.icon || 'square-outline', plain: def?.category === 'contenido', added: !!it.new,
        };
      });
      this.rows = Math.max(1, ...this.cells.map(c => c.y + c.h));
      const added = items.filter(i => i.new).length;
      this.summary = r.data.summary || (added ? `${added} títulos nuevos` : '');
    }
    this.cdr.markForCheck();
  }

  private ok(res: any) { return !!res && res.status >= 200 && res.status < 300 && !res.data?.errorsExistFlag; }

  async apply() {
    if (this.busy || !this.proposal) return;
    this.busy = 'apply';
    this.error = '';
    this.cdr.markForCheck();
    const before = this.current();
    const { items, theme, tint } = this.proposal;
    const layouts = flowLayouts(items);
    try {
      const moved = items.map((it, i) => ({ it, l: layouts[i] })).filter(p => !p.it.new)
        .map(p => ({ dashboard_id: Number(p.it.id), ...p.l }));
      if (moved.length) {
        const res = await this.api.PutRequestRenderQuiet('dashboards/layout', { dashboard_group_id: Number(this.groupId), items: moved });
        if (!this.ok(res)) throw new Error(res?.data?.message || 'No se pudo guardar el acomodo');
      }
      const fresh = items.map((it, i) => ({ it, l: layouts[i] })).filter(p => p.it.new).map(p => {
        const [w] = buildAiWidgets({ name: '', description: '', theme: null, tint: null,
          widgets: [{ type: p.it.new, name: p.it.name || '', w: p.l.w, h: p.l.h }] } as any, []);
        if (!w) return null;
        w.parameters = { ...w.parameters, layout: p.l };
        w.colSize = p.l.w;
        return w;
      }).filter(Boolean);
      if (fresh.length) {
        const res: any = await this.api.PostRequestRenderQuiet('dashboardsGroup/' + this.groupId + '/import', { widgets: fresh });
        if (res?.status !== 201) throw new Error(res?.data?.message || 'No se pudieron agregar los títulos');
      }
      let settings = false;
      const themed = this.canTheme && theme ? aiThemeSettings({ theme, tint } as any) : null;
      if (themed) {
        const res = await this.api.PutRequestRenderQuiet('dashboardsGroup/' + this.groupId + '/settings', { settings: { ...(this.savedSettings || {}), ...themed } });
        settings = this.ok(res);
      }
      this.undo = { layouts: before, ids: new Set(before.map(w => w.id)), settings: settings ? this.savedSettings : null };
      this.cells = [];
      this.proposal = null;
      this.alerts.Success('Tablero reorganizado');
      this.applied.emit({ settings });
    } catch (e: any) {
      this.error = e?.message || 'No se pudo aplicar';
      this.applied.emit({ settings: false });   // puede haber quedado a medias: que la página muestre lo real
    } finally {
      this.busy = '';
      this.cdr.markForCheck();
    }
  }

  /** Devuelve posiciones y tema anteriores, y quita los títulos que agregó la última aplicación. */
  async revert() {
    const u = this.undo;
    if (this.busy || !u) return;
    this.busy = 'undo';
    this.error = '';
    this.cdr.markForCheck();
    try {
      const added = this.current().filter(w => !u.ids.has(w.id) && ['separator', 'banner', 'text'].includes(w.type));
      for (const w of added) await this.api.DeleteRequestRenderQuiet('dashboards/' + w.id);
      const res = await this.api.PutRequestRenderQuiet('dashboards/layout', {
        dashboard_group_id: Number(this.groupId),
        items: u.layouts.map(w => ({ dashboard_id: w.id, x: w.x, y: Math.min(w.y, 999), w: w.w, h: w.h })),
      });
      if (!this.ok(res)) throw new Error(res?.data?.message || 'No se pudo deshacer');
      if (u.settings) await this.api.PutRequestRenderQuiet('dashboardsGroup/' + this.groupId + '/settings', { settings: u.settings });
      this.undo = null;
      this.alerts.Success('Acomodo anterior restaurado');
      this.applied.emit({ settings: !!u.settings });
    } catch (e: any) {
      this.error = e?.message || 'No se pudo deshacer';
    } finally {
      this.busy = '';
      this.cdr.markForCheck();
    }
  }
}
