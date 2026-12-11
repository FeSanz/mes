import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonTitle, IonToolbar, IonToggle,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkOutline, copyOutline, menuOutline, sparklesOutline, trashOutline, warningOutline, lockClosedOutline } from 'ionicons/icons';
import { Clipboard } from '@capacitor/clipboard';
import { ToggleMenu } from 'src/app/models/design';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

type Client = 'claude-code' | 'json' | 'claude-desktop';

/** Nombre corto de cada herramienta del conector (las del bot, solo lectura). */
const TOOL_LABELS: Record<string, string> = {
  panorama_planta: 'Panorama de planta', listar_ordenes: 'Órdenes', resumen_produccion: 'Producción',
  detalle_orden: 'Detalle de orden', cumplimiento_vs_plan: 'Cumplimiento del plan', comparar_periodos: 'Comparar periodos',
  top_items: 'Artículos más producidos', turno_vigente: 'Turno actual', paros_de_maquina: 'Paros',
  oee: 'OEE y MTBF', estado_sensores: 'Estado de sensores', historico_sensor: 'Histórico de sensor', tendencia_sensor: 'Tendencia de sensor',
};

/**
 * Conectar IA (2026-12-10): conector MCP de solo lectura. Cada usuario crea su propia conexión (token);
 * la IA ve solo lo que su rol permite. Quien administra usuarios enciende el acceso de la empresa y
 * puede revocar cualquier conexión. Backend: services/ai/mcp.js.
 */
@Component({
  selector: 'app-ai-connector',
  templateUrl: './ai-connector.page.html',
  styleUrls: ['./ai-connector.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, ThemeToggleComponent, IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonButton,
    IonIcon, IonMenuButton, IonToggle],
})
export class AiConnectorPage {
  ToggleMenu = ToggleMenu;
  loading = true;
  state: any = null;
  name = '';
  days = 90;
  readonly durations = [{ v: 30, l: '30 días' }, { v: 90, l: '90 días' }, { v: 365, l: '1 año' }, { v: 0, l: 'Sin vencimiento' }];
  /** Token recién creado: solo vive en esta pantalla. */
  newToken: string | null = null;
  client: Client = 'claude-code';
  readonly clients: { v: Client; l: string }[] = [
    { v: 'claude-code', l: 'Claude Code' }, { v: 'claude-desktop', l: 'Claude Desktop' }, { v: 'json', l: 'Cursor / VS Code / otros' },
  ];
  copied: string | null = null;
  busy = false;

  constructor(private api: ApiService, private alerts: AlertsService, private cdr: ChangeDetectorRef) {
    addIcons({ menuOutline, copyOutline, checkmarkOutline, sparklesOutline, trashOutline, warningOutline, lockClosedOutline });
  }

  ionViewDidEnter() { this.load(); }

  get url(): string { return `${this.api.getRenderBaseUrl()}/mcp`; }
  get tools(): string[] { return (this.state?.tools || []).map((t: string) => TOOL_LABELS[t] || t); }
  get others(): any[] {
    const mine = new Set((this.state?.items || []).map((t: any) => t.token_id));
    return (this.state?.all || []).filter((t: any) => !mine.has(t.token_id));
  }

  async load() {
    this.loading = true;
    const r: any = await this.api.GetRequestRender('mcp/tokens', false);
    this.loading = false;
    this.state = r && !r.errorsExistFlag ? r : null;
    if (!this.state && r?.message) this.alerts.Error(r.message);
    this.cdr.markForCheck();
  }

  async setEnabled(on: boolean) {
    const r: any = await this.api.PutRequestRender('mcp/settings', { enabled: on, company_id: this.state?.company_id });
    if (r && !r.errorsExistFlag) { this.alerts.Success(r.message); this.load(); }
    else { this.alerts.Error(r?.message); this.load(); }
  }

  async create() {
    if (this.busy) return;
    this.busy = true;
    const r: any = await this.api.PostRequestRender('mcp/tokens', { name: this.name.trim() || 'Mi IA', days: Number(this.days), company_id: this.state?.company_id });
    this.busy = false;
    if (r && !r.errorsExistFlag && r.token) {
      this.newToken = r.token;
      this.name = '';
      this.load();
    } else this.alerts.Error(r?.message);
  }

  async revoke(t: any) {
    const mine = (this.state?.items || []).some((x: any) => x.token_id === t.token_id);
    const who = !mine && t.user_name ? ` de ${t.user_name}` : '';
    if (!(await this.alerts.ShowAlert(`¿Revocar «${t.name}»${who}? La IA dejará de consultar en ese momento.`, 'Conectar IA', 'Atrás', 'Revocar'))) return;
    const r: any = await this.api.DeleteRequestRender(`mcp/tokens/${t.token_id}`);
    if (r && !r.errorsExistFlag) { this.alerts.Success('Conexión revocada'); this.load(); } else this.alerts.Error(r?.message);
  }

  /** Configuración lista para pegar en el cliente elegido (con el token nuevo, o un marcador). */
  snippet(c: Client = this.client): string {
    const tk = this.newToken || 'TU_TOKEN';
    if (c === 'claude-code') return `claude mcp add --transport http mes ${this.url} --header "Authorization: Bearer ${tk}"`;
    if (c === 'claude-desktop') return JSON.stringify({
      mcpServers: { mes: { command: 'npx', args: ['-y', 'mcp-remote', this.url, '--header', 'Authorization:${AUTH}'], env: { AUTH: `Bearer ${tk}` } } },
    }, null, 2);
    return JSON.stringify({ mcpServers: { mes: { url: this.url, headers: { Authorization: `Bearer ${tk}` } } } }, null, 2);
  }

  async copy(id: string, text: string) {
    try { await Clipboard.write({ string: text }); } catch { try { await navigator.clipboard.writeText(text); } catch { return; } }
    this.copied = id;
    this.cdr.markForCheck();
    setTimeout(() => { if (this.copied === id) { this.copied = null; this.cdr.markForCheck(); } }, 1500);
  }

  date(v: string | null): string {
    if (!v) return '—';
    return new Date(v).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  }
}
