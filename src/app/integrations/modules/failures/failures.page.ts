import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonModal, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, closeOutline, constructOutline, menuOutline, pencilOutline, refreshOutline, searchOutline, trashOutline } from 'ionicons/icons';
import { ToggleMenu } from 'src/app/models/design';
import { AlertsService } from 'src/app/services/alerts.service';
import { ApiService } from 'src/app/services/api.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

export const FAILURE_TYPES = ['Paro NO programado', 'Paro programado', 'Apagado'];
export const FAILURE_AREAS = ['Producción', 'Mantenimiento', 'Almacén', 'Calidad'];
const AREA_COLORS: Record<string, string> = { 'Mantenimiento': '#ef4444', 'Producción': '#22c55e', 'Calidad': '#f59e0b', 'Almacén': '#3b82f6' };

/** Catálogo de fallas (rediseño 2026-12-05): lista simple con búsqueda y filtro por área; alta y edición en un modal corto. */
@Component({
  selector: 'app-failures',
  templateUrl: './failures.page.html',
  styleUrls: ['./failures.page.scss'],
  standalone: true,
  imports: [ThemeToggleComponent, CommonModule, FormsModule, IonContent, IonHeader, IonTitle, IonToolbar, IonButton, IonIcon, IonButtons, IonMenuButton, IonModal],
})
export class FailuresPage {
  protected readonly ToggleMenu = ToggleMenu;
  readonly types = FAILURE_TYPES;
  readonly areas = FAILURE_AREAS;

  companyId: number | null = null;
  items: any[] = [];
  loading = false;
  search = '';
  area = '';

  form: { id: number | null; name: string; type: string; area: string } | null = null;
  saving = false;

  constructor(public alerts: AlertsService, private api: ApiService, public permissions: PermissionsService, private cd: ChangeDetectorRef) {
    addIcons({ addOutline, closeOutline, constructOutline, menuOutline, pencilOutline, refreshOutline, searchOutline, trashOutline });
  }

  get canEdit(): boolean { return this.permissions.canDo('maintenance', 'edit', this.permissions.isSuperAdmin()); }

  ionViewDidEnter() {
    let user: any = {};
    try { user = JSON.parse(String(localStorage.getItem('userData'))) || {}; } catch { /* sin sesión */ }
    this.companyId = Number(user?.Company?.CompanyId) || null;
    this.load(true);
  }

  async load(spinner = false) {
    if (!this.companyId) return;
    this.loading = true;
    try {
      const r: any = await this.api.GetRequestRender(`failuresByCompany/${this.companyId}`, spinner);
      if (r?.errorsExistFlag) this.alerts.Error(r.error || r.message || 'No se pudieron cargar las fallas');
      else this.items = (r?.items || []).slice().sort((a: any, b: any) => String(a.name).localeCompare(String(b.name), 'es'));
    } catch { this.alerts.Error('No se pudieron cargar las fallas'); }
    this.loading = false;
    this.cd.detectChanges();
  }

  // ---------------------------------------------------------------- vista
  get areasUsed(): string[] {
    const used = new Set(this.items.map(f => f.area).filter((a: any) => a && String(a).trim()));
    return [...this.areas.filter(a => used.has(a)), ...[...used].filter(a => !this.areas.includes(a))];
  }
  get shown(): any[] {
    const q = this.search.trim().toLowerCase();
    return this.items.filter(f => (!this.area || f.area === this.area) && (!q || [f.name, f.type, f.area].some(v => String(v ?? '').toLowerCase().includes(q))));
  }
  areaColor(a: string): string { return AREA_COLORS[a] || '#94a3b8'; }
  typeShort(t: string): string { return t === 'Paro programado' ? 'Programado' : t === 'Paro NO programado' ? 'No programado' : (t || '—'); }
  trackId(_: number, f: any) { return f.failure_id; }

  // ---------------------------------------------------------------- alta / edición
  openNew() { this.form = { id: null, name: '', type: this.types[0], area: this.area || this.areas[1] }; }
  openEdit(f: any) { this.form = { id: Number(f.failure_id), name: f.name || '', type: f.type || this.types[0], area: f.area || this.areas[1] }; }
  close() { this.form = null; this.saving = false; }
  get valid(): boolean { return !!(this.form && this.form.name.trim() && this.form.type && this.form.area); }

  async save() {
    if (!this.form || !this.valid || this.saving) return;
    this.saving = true;
    const f = this.form;
    const body = { CompanyId: this.companyId, Name: f.name.trim(), Type: f.type, Area: f.area };
    try {
      const r: any = f.id ? await this.api.PutRequestRender(`failures/${f.id}`, body) : await this.api.PostRequestRender('failures', body);
      if (r?.errorsExistFlag) { this.alerts.ToastZIndex(); this.alerts.Info(r.message || r.error); this.saving = false; return; }
      this.alerts.Success(f.id ? 'Falla actualizada' : 'Falla creada');
      this.close();
      this.load();
    } catch {
      this.alerts.ToastZIndex(); this.alerts.Error('No se pudo guardar');
      this.saving = false;
    }
  }

  async remove(f: any) {
    if (!(await this.alerts.ShowAlert(`¿Eliminar «${f.name}»?`, 'Eliminar falla', 'Atrás', 'Eliminar'))) return;
    const r: any = await this.api.DeleteRequestRender('failures/' + f.failure_id);
    if (r?.errorsExistFlag) { this.alerts.Info(r.message || r.error || 'No se pudo eliminar (¿tiene alertas?)'); return; }
    this.alerts.Success('Falla eliminada');
    this.items = this.items.filter(x => x.failure_id !== f.failure_id);
    this.cd.detectChanges();
  }
}
