import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { menuOutline, refreshOutline, searchOutline, lockClosedOutline } from 'ionicons/icons';
import { ToggleMenu } from 'src/app/models/design';
import { ApiService } from 'src/app/services/api.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

type Tab = 'organizations' | 'devices' | 'sensors' | 'dashboards' | 'users' | 'tables';
interface Col { key: string; label: string; kind?: 'text' | 'num' | 'bytes' | 'date'; }

/** Bytes legibles: 1,2 GB · 340 MB · 12 kB. */
export function formatBytes(n: number): string {
  const v = Number(n) || 0;
  if (v < 1000) return v + ' B';
  const units = ['kB', 'MB', 'GB', 'TB'];
  let x = v / 1000, i = 0;
  while (x >= 1000 && i < units.length - 1) { x /= 1000; i++; }
  return x.toLocaleString('es-MX', { maximumFractionDigits: x < 10 ? 2 : x < 100 ? 1 : 0 }) + ' ' + units[i];
}

/**
 * Consumo de datos (2026-12-05), solo Super Administrador: cuánto ocupa lo guardado por planta, dispositivo,
 * sensor, tablero y usuario. Lee `GET admin/usage` (estimación; el servidor la guarda 30 min).
 */
@Component({
  selector: 'app-usage',
  templateUrl: './usage.page.html',
  styleUrls: ['./usage.page.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [ThemeToggleComponent, CommonModule, FormsModule, IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonButton, IonIcon,
    IonMenuButton, IonSpinner],
})
export class UsagePage {
  ToggleMenu = ToggleMenu;
  fmt = formatBytes;
  data: any = null;
  loading = false;
  error = '';
  tab: Tab = 'organizations';
  search = '';
  sortKey = 'bytes';
  sortDir: 1 | -1 = -1;
  limit = 50;

  readonly tabs: { v: Tab; l: string }[] = [
    { v: 'organizations', l: 'Plantas' }, { v: 'devices', l: 'Dispositivos' }, { v: 'sensors', l: 'Sensores' },
    { v: 'dashboards', l: 'Tableros' }, { v: 'users', l: 'Usuarios' }, { v: 'tables', l: 'Tablas' },
  ];
  private readonly columns: Record<Tab, Col[]> = {
    organizations: [{ key: 'name', label: 'Planta' }, { key: 'devices', label: 'Dispositivos', kind: 'num' }, { key: 'sensors', label: 'Sensores', kind: 'num' },
      { key: 'dashboards', label: 'Tableros', kind: 'num' }, { key: 'readings', label: 'Lecturas', kind: 'num' }, { key: 'readings_24h', label: '24 h', kind: 'num' },
      { key: 'last', label: 'Último dato', kind: 'date' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
    devices: [{ key: 'name', label: 'Dispositivo' }, { key: 'organization', label: 'Planta' }, { key: 'sensors', label: 'Sensores', kind: 'num' },
      { key: 'readings', label: 'Lecturas', kind: 'num' }, { key: 'readings_24h', label: '24 h', kind: 'num' }, { key: 'readings_30d', label: '30 días', kind: 'num' },
      { key: 'last', label: 'Último dato', kind: 'date' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
    sensors: [{ key: 'name', label: 'Sensor' }, { key: 'machine', label: 'Dispositivo' }, { key: 'readings', label: 'Lecturas', kind: 'num' },
      { key: 'readings_24h', label: '24 h', kind: 'num' }, { key: 'readings_30d', label: '30 días', kind: 'num' }, { key: 'first', label: 'Primer dato', kind: 'date' },
      { key: 'last', label: 'Último dato', kind: 'date' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
    dashboards: [{ key: 'name', label: 'Tablero' }, { key: 'organization', label: 'Planta' }, { key: 'created_by', label: 'Creó' },
      { key: 'widgets', label: 'Widgets', kind: 'num' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
    users: [{ key: 'name', label: 'Usuario' }, { key: 'role', label: 'Rol' }, { key: 'dashboards', label: 'Tableros', kind: 'num' },
      { key: 'widgets', label: 'Widgets', kind: 'num' }, { key: 'commands', label: 'Comandos', kind: 'num' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
    tables: [{ key: 'name', label: 'Tabla' }, { key: 'rows', label: 'Filas (aprox.)', kind: 'num' }, { key: 'bytes', label: 'Peso', kind: 'bytes' }],
  };

  constructor(private api: ApiService, public permissions: PermissionsService, private cdr: ChangeDetectorRef) {
    addIcons({ menuOutline, refreshOutline, searchOutline, lockClosedOutline });
  }

  get allowed(): boolean { return this.permissions.isSuperAdmin(); }
  get cols(): Col[] { return this.columns[this.tab]; }

  ionViewWillEnter() { if (this.allowed && !this.data) this.load(false); }

  async load(refresh: boolean) {
    if (this.loading) return;
    this.loading = true; this.error = '';
    const r = await this.api.GetRequestRenderQuiet('admin/usage' + (refresh ? '?refresh=1' : ''));
    this.loading = false;
    if (r && r.status === 200 && r.data && !r.data.errorsExistFlag) this.data = this.decorate(r.data);
    else this.error = r?.data?.message || 'No se pudo calcular el consumo';
    this.cdr.markForCheck();
  }

  /** Nombre de la planta en dispositivos (el servidor manda solo el id). */
  private decorate(d: any) {
    const org = new Map<number, string>((d.organizations || []).map((o: any) => [o.id, o.name]));
    (d.devices || []).forEach((m: any) => m.organization = org.get(m.organization_id) || '');
    d.tables = d.database?.tables || [];
    return d;
  }

  setTab(t: Tab) { this.tab = t; this.search = ''; this.sortKey = 'bytes'; this.sortDir = -1; this.limit = 50; }

  sortBy(c: Col) {
    if (this.sortKey === c.key) this.sortDir = this.sortDir === 1 ? -1 : 1;
    else { this.sortKey = c.key; this.sortDir = c.kind && c.kind !== 'text' ? -1 : 1; }
  }

  get all(): any[] { return this.data?.[this.tab] || []; }

  get rows(): any[] {
    const q = this.search.trim().toLowerCase();
    const k = this.sortKey, dir = this.sortDir;
    const list = !q ? [...this.all] : this.all.filter(r => this.cols.some(c => (!c.kind || c.kind === 'text') && String(r[c.key] ?? '').toLowerCase().includes(q)));
    return list.sort((a, b) => {
      const x = a[k], y = b[k];
      if (typeof x === 'number' || typeof y === 'number') return ((Number(x) || 0) - (Number(y) || 0)) * dir;
      return String(x ?? '').localeCompare(String(y ?? ''), 'es', { numeric: true }) * dir;
    });
  }

  /** Parte del total de la pestaña (ancho de la barra). */
  share(r: any): number {
    const max = this.all.reduce((m, x) => Math.max(m, Number(x.bytes) || 0), 0);
    return max ? Math.max(1.5, (Number(r.bytes) || 0) / max * 100) : 0;
  }

  trackRow = (_: number, r: any) => r.id ?? r.name;
}
