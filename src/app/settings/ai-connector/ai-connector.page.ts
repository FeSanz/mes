import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonTitle, IonToolbar, IonToggle,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  checkmarkOutline, copyOutline, menuOutline, sparklesOutline, trashOutline, warningOutline, lockClosedOutline,
  informationCircleOutline, chatbubbleEllipsesOutline, openOutline, timeOutline, gridOutline, hardwareChipOutline, eyeOutline,
} from 'ionicons/icons';
import { Clipboard } from '@capacitor/clipboard';
import { ToggleMenu } from 'src/app/models/design';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';

type Client = 'claude-desktop' | 'claude-code' | 'cursor' | 'vscode' | 'other';

interface ClientGuide {
  v: Client;
  l: string;
  /** Lo que hay que tener instalado antes. */
  need: string;
  needLink?: { text: string; href: string };
  /** Pasos cortos para pegar la configuración. */
  steps: string[];
  /** Etiqueta del bloque de código (archivo o terminal). */
  file: string;
  /** Rutas para copiar (dónde está el archivo de configuración). */
  paths?: { l: string; v: string }[];
  /** El archivo ya tiene contenido: cómo debe quedar al agregar el bloque. */
  merge?: boolean;
}

/** Tipo de consulta (color en la barra y en la línea de tiempo). */
const CATS = [
  { k: 'general', l: 'Panorama y turno', c: '#8b5cf6', tools: ['panorama_planta', 'turno_vigente'] },
  { k: 'prod', l: 'Producción', c: '#3b82f6', tools: ['listar_ordenes', 'resumen_produccion', 'detalle_orden', 'cumplimiento_vs_plan', 'comparar_periodos', 'top_items'] },
  { k: 'mant', l: 'Paros y OEE', c: '#f59e0b', tools: ['paros_de_maquina', 'oee'] },
  { k: 'sens', l: 'Sensores', c: '#14b8a6', tools: ['estado_sensores', 'historico_sensor', 'tendencia_sensor'] },
  { k: 'tab', l: 'Tableros', c: '#ec4899', tools: ['listar_tableros', 'ver_tablero', 'catalogo_widgets', 'crear_tablero', 'editar_tablero', 'agregar_widgets', 'editar_widget', 'quitar_widget', 'deshacer_cambio'] },
  { k: 'disp', l: 'Dispositivos', c: '#64748b', tools: ['listar_dispositivos', 'iconos_sensores', 'crear_dispositivo', 'editar_dispositivo', 'editar_sensor'] },
];
const OTROS = { k: 'otros', l: 'Otros', c: '#94a3b8', tools: [] as string[] };

/** Tipo de acción de cada herramienta: se reconoce por su verbo (lo demás es consulta). */
const ACTS = [
  { k: 'consulta', l: 'Consultas', one: 'Consulta', c: '#3b82f6', re: /.*/ },
  { k: 'creacion', l: 'Creaciones', one: 'Creación', c: '#22c55e', re: /^(crear|agregar|registrar|alta|programar|generar)_/ },
  { k: 'modificacion', l: 'Modificaciones', one: 'Modificación', c: '#f59e0b', re: /^(actualizar|modificar|editar|cambiar|pausar|reanudar|cerrar|asignar|postear|publicar|deshacer)_/ },
  { k: 'eliminacion', l: 'Eliminaciones', one: 'Eliminación', c: '#ef4444', re: /^(borrar|eliminar|quitar|cancelar)_/ },
];
const actDe = (tool: string) => ACTS.slice(1).find(a => a.re.test(tool)) || ACTS[0];

/** Nombre corto de cada herramienta del conector. */
const TOOL_LABELS: Record<string, string> = {
  panorama_planta: 'Panorama de planta', listar_ordenes: 'Órdenes', resumen_produccion: 'Producción',
  detalle_orden: 'Detalle de orden', cumplimiento_vs_plan: 'Cumplimiento del plan', comparar_periodos: 'Comparar periodos',
  top_items: 'Artículos más producidos', turno_vigente: 'Turno actual', paros_de_maquina: 'Paros',
  oee: 'OEE y MTBF', estado_sensores: 'Estado de sensores', historico_sensor: 'Histórico de sensor', tendencia_sensor: 'Tendencia de sensor',
  listar_tableros: 'Tableros', ver_tablero: 'Ver tablero', catalogo_widgets: 'Tipos de widget', crear_tablero: 'Crear tablero',
  editar_tablero: 'Renombrar tablero', agregar_widgets: 'Agregar widgets', editar_widget: 'Editar widget', quitar_widget: 'Quitar widget',
  deshacer_cambio: 'Deshacer cambio', listar_dispositivos: 'Dispositivos', iconos_sensores: 'Iconos de sensores',
  crear_dispositivo: 'Alta de dispositivo', editar_dispositivo: 'Editar dispositivo', editar_sensor: 'Editar sensor',
};

/** Permisos de cambio que puede tener una conexión (write_scopes del backend). */
const SCOPES = [
  { v: 'dashboards', l: 'Tableros y widgets', icon: 'grid-outline' },
  { v: 'devices', l: 'Dispositivos y sensores', icon: 'hardware-chip-outline' },
];

/**
 * Conectar IA (2026-12-10): conector MCP. Cada usuario crea su propia conexión (token);
 * la IA ve solo lo que su rol permite. Quien administra usuarios enciende el acceso de la empresa y
 * puede revocar cualquier conexión. Backend: services/ai/mcp.js.
 * 2026-12-11: guía en 4 pasos (elegir IA, crear conexión, pegar configuración, probar) e instrucciones por cliente.
 * 2026-12-12: permisos de cambio por conexión (tableros y widgets, dispositivos); sin ellos la IA solo consulta.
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
  /** Permisos de cambio elegidos para la conexión nueva. */
  scopes: string[] = [];
  readonly durations = [{ v: 30, l: '30 días' }, { v: 90, l: '90 días' }, { v: 365, l: '1 año' }, { v: 0, l: 'Sin vencimiento' }];
  /** Token recién creado: solo vive en esta pantalla. */
  newToken: string | null = null;
  client: Client = 'claude-desktop';
  readonly clients: ClientGuide[] = [
    {
      v: 'claude-desktop', l: 'Claude Desktop',
      need: 'Claude Desktop y Node.js (versión LTS).', needLink: { text: 'Descargar Node.js', href: 'https://nodejs.org' },
      steps: [
        'Presiona Windows + R, pega la ruta de abajo y Enter. Entra a la carpeta claude_… si aparece.',
        'Abre claude_desktop_config.json con el Bloc de notas (si no existe, créalo con ese nombre).',
        'Archivo vacío: pega todo. Con contenido: pega solo «mcpServers» antes de la última } y pon una coma antes (ver ejemplo). Guarda.',
        'Cierra Claude por completo: clic derecho en su icono junto al reloj → Salir. Vuelve a abrirlo.',
      ],
      paths: [
        { l: 'Windows', v: '%LOCALAPPDATA%\\Claude-Data' },
        { l: 'Windows (otra instalación)', v: '%APPDATA%\\Claude' },
        { l: 'Mac', v: '~/Library/Application Support/Claude' },
      ],
      merge: true,
      file: 'claude_desktop_config.json',
    },
    {
      v: 'claude-code', l: 'Claude Code',
      need: 'Claude Code instalado en tu computadora.',
      steps: [
        'Abre una terminal (PowerShell, Terminal o la de tu editor).',
        'Pega el comando y presiona Enter.',
        'Abre «claude» y escribe /mcp: debe aparecer «mes» conectado.',
      ],
      file: 'Terminal',
    },
    {
      v: 'cursor', l: 'Cursor',
      need: 'Cursor instalado.',
      steps: [
        'En Cursor abre Settings → MCP → Add new global MCP server.',
        'Se abre mcp.json: pega la configuración y guarda.',
        'Revisa que «mes» aparezca encendido en la lista de MCP.',
      ],
      file: 'mcp.json',
    },
    {
      v: 'vscode', l: 'VS Code',
      need: 'VS Code con GitHub Copilot (modo agente).',
      steps: [
        'Presiona Ctrl+Shift+P y elige «MCP: Open User Configuration».',
        'Pega la configuración en el archivo mcp.json y guarda.',
        'En el chat de Copilot elige el modo Agent: «mes» aparece en las herramientas.',
      ],
      file: 'mcp.json',
    },
    {
      v: 'other', l: 'Otra IA',
      need: 'Una IA que acepte servidores MCP por HTTP con cabeceras.',
      steps: [
        'Busca en tu IA la opción para agregar un servidor MCP.',
        'Usa la dirección y el token, o pega esta configuración (formato «mcpServers»).',
      ],
      file: 'Configuración',
    },
  ];
  readonly readExamples = [
    'Dame un panorama de la planta hoy',
    '¿Qué sensores no han reportado?',
    '¿Qué paros hubo esta semana?',
  ];
  readonly writeExamples: Record<string, string> = {
    dashboards: 'Crea un tablero con los sensores de mi dispositivo',
    devices: 'Ponle icono y color a los sensores de mi dispositivo',
  };
  /** Ejemplos: si la conexión nueva cambia cosas, uno de cada permiso al principio. */
  get examples(): string[] {
    const w = this.scopes.map(s => this.writeExamples[s]).filter(Boolean);
    return w.concat(this.readExamples).slice(0, 4);
  }
  copied: string | null = null;
  busy = false;

  constructor(private api: ApiService, private alerts: AlertsService, private cdr: ChangeDetectorRef) {
    addIcons({
      menuOutline, copyOutline, checkmarkOutline, sparklesOutline, trashOutline, warningOutline, lockClosedOutline,
      informationCircleOutline, chatbubbleEllipsesOutline, openOutline, timeOutline, gridOutline, hardwareChipOutline, eyeOutline,
    });
  }

  ionViewDidEnter() { this.load(); }

  get url(): string { return `${this.api.getRenderBaseUrl()}/mcp`; }
  get guide(): ClientGuide { return this.clients.find(c => c.v === this.client) || this.clients[0]; }
  get tools(): string[] { return (this.state?.tools || []).map((t: string) => TOOL_LABELS[t] || t); }
  /** Permisos de cambio que este usuario puede dar (su rol edita esa área). */
  get scopeOptions() { return SCOPES.filter(s => (this.state?.write_scopes || []).includes(s.v)); }
  scopeLabel(v: string): string { return SCOPES.find(s => s.v === v)?.l || v; }
  /** Opciones a mostrar en una conexión: las que puedo dar más las que ya tiene. */
  connScopes(t: any) { return SCOPES.filter(s => (this.state?.write_scopes || []).includes(s.v) || (t.write_scopes || []).includes(s.v)); }
  hasScope(t: any, v: string): boolean { return (t.write_scopes || []).includes(v); }
  toggleNew(v: string) { this.scopes = this.scopes.includes(v) ? this.scopes.filter(x => x !== v) : this.scopes.concat(v); }

  /** Dar o quitar un permiso de cambio a una conexión existente (dar: solo el dueño). */
  async toggleScope(t: any, v: string) {
    const on = this.hasScope(t, v);
    if (!on && !this.isMine(t)) return;
    if (!on && !(await this.alerts.ShowAlert(`¿Permitir que «${t.name}» cambie ${this.scopeLabel(v).toLowerCase()}?`, 'Conectar IA', 'Atrás', 'Permitir'))) return;
    const next = on ? t.write_scopes.filter((x: string) => x !== v) : (t.write_scopes || []).concat(v);
    const r: any = await this.api.PutRequestRender(`mcp/tokens/${t.token_id}`, { write_scopes: next });
    if (r && !r.errorsExistFlag) { t.write_scopes = r.write_scopes; this.alerts.Success(r.message); this.cdr.markForCheck(); }
    else this.alerts.Error(r?.message);
  }
  /** Las mías; con users·admin, las de toda la empresa (las mías primero). */
  get conns(): any[] {
    const mias = this.state?.items || [];
    if (!this.state?.canManage) return mias;
    const ids = new Set(mias.map((t: any) => t.token_id));
    return mias.concat((this.state?.all || []).filter((t: any) => !ids.has(t.token_id)));
  }
  // ---- consumo por tipo y actividad
  readonly cats = CATS;
  readonly acts = ACTS;
  /** La barra se colorea por tema del dato o por tipo de acción. */
  view: 'tema' | 'accion' = 'tema';
  act(tool: string) { return actDe(tool); }
  get legend(): { l: string; c: string }[] { return this.view === 'tema' ? CATS : ACTS; }
  open: Record<number, boolean> = {};
  activity: Record<number, any[] | undefined> = {};

  cat(tool: string) { return CATS.find(c => c.tools.includes(tool)) || OTROS; }
  label(tool: string): string { return TOOL_LABELS[tool] || tool; }

  /** Segmentos de la barra de hoy: un color por tipo, ancho sobre el límite diario. */
  segs(t: any, view: 'tema' | 'accion' = 'tema'): { l: string; c: string; n: number; pct: number }[] {
    const by = t.today_by_tool || {};
    const lim = t.daily_limit || 1;
    const grupos: { l: string; c: string }[] = view === 'tema' ? [...CATS, OTROS] : ACTS;
    const de = (k: string) => view === 'tema' ? (CATS.find(x => x.tools.includes(k)) || OTROS) : actDe(k);
    const out = grupos.map(c => {
      const n = Object.keys(by).filter(k => de(k) === c).reduce((a, k) => a + by[k], 0);
      return { l: c.l, c: c.c, n, pct: Math.min(100, n * 100 / lim) };
    }).filter(g => g.n > 0);
    // Si la bitácora tiene menos que el contador (p. ej. consultas de antes), el resto va en gris
    const sum = out.reduce((a, g) => a + g.n, 0);
    if ((t.calls_today || 0) > sum) out.push({ l: 'Sin detalle', c: OTROS.c, n: t.calls_today - sum, pct: Math.min(100, (t.calls_today - sum) * 100 / lim) });
    return out;
  }

  async toggleActivity(t: any) {
    const id = t.token_id;
    this.open[id] = !this.open[id];
    if (this.open[id] && this.activity[id] === undefined) {
      const r: any = await this.api.GetRequestRender(`mcp/tokens/${id}/activity?days=7&limit=100`, false);
      this.activity[id] = r && !r.errorsExistFlag ? r.items : [];
    }
    this.cdr.markForCheck();
  }

  day(v: string): string {
    const d = new Date(v), hoy = new Date();
    const ayer = new Date(); ayer.setDate(hoy.getDate() - 1);
    if (d.toDateString() === hoy.toDateString()) return 'Hoy';
    if (d.toDateString() === ayer.toDateString()) return 'Ayer';
    return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  hour(v: string): string { return new Date(v).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false }); }
  /** Resumen corto de lo que pidió la IA (fechas, organización, sensor...). */
  argsText(a: any): string {
    if (!a || typeof a !== 'object') return '';
    return Object.entries(a).filter(([, v]) => v !== null && v !== '' && typeof v !== 'object')
      .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`).join(' · ').slice(0, 120);
  }

  isMine(t: any): boolean { return (this.state?.items || []).some((x: any) => x.token_id === t.token_id); }

  async load() {
    this.loading = true;
    const r: any = await this.api.GetRequestRender('mcp/tokens', false);
    this.loading = false;
    this.state = r && !r.errorsExistFlag ? r : null;
    this.limitInput = this.state?.daily_limit ?? null;
    if (!this.state && r?.message) this.alerts.Error(r.message);
    this.cdr.markForCheck();
  }

  limitInput: number | null = null;
  get range(): number[] { return this.state?.limit_range || [10, 5000]; }
  left(t: any): number { return Math.max(0, (t.daily_limit || 0) - (t.calls_today || 0)); }
  pct(t: any): number { return t.daily_limit ? Math.min(100, Math.round((t.calls_today || 0) * 100 / t.daily_limit)) : 0; }

  /** Límite diario por conexión de toda la empresa. */
  async saveLimit() {
    const n = Number(this.limitInput);
    if (!Number.isInteger(n) || n < this.range[0] || n > this.range[1]) { this.alerts.Error(`Usa un número de ${this.range[0]} a ${this.range[1]}`); return; }
    const r: any = await this.api.PutRequestRender('mcp/settings', { daily_limit: n, company_id: this.state?.company_id });
    if (r && !r.errorsExistFlag) { this.alerts.Success(r.message); this.load(); } else this.alerts.Error(r?.message);
  }

  async setEnabled(on: boolean) {
    const r: any = await this.api.PutRequestRender('mcp/settings', { enabled: on, company_id: this.state?.company_id });
    if (r && !r.errorsExistFlag) { this.alerts.Success(r.message); this.load(); }
    else { this.alerts.Error(r?.message); this.load(); }
  }

  async create() {
    if (this.busy) return;
    this.busy = true;
    const label = this.name.trim() || `${this.guide.l} · ${new Date().toLocaleDateString('es-MX')}`;
    const r: any = await this.api.PostRequestRender('mcp/tokens', {
      name: label, days: Number(this.days), company_id: this.state?.company_id,
      write_scopes: this.scopes.filter(v => this.scopeOptions.some(o => o.v === v)),
    });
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

  /** Ejemplo de cómo queda el archivo de Claude Desktop cuando ya tenía otros ajustes. */
  readonly mergeExample = '{\n  "preferences": { … },\n  "mcpServers": {\n    "mes": { … }\n  }\n}';

  /** Configuración lista para pegar en el cliente elegido (con el token nuevo, o un marcador). */
  snippet(c: Client = this.client): string {
    const tk = this.newToken || 'TU_TOKEN';
    const auth = `Bearer ${tk}`;
    switch (c) {
      case 'claude-code':
        return `claude mcp add --transport http --scope user mes ${this.url} --header "Authorization: ${auth}"`;
      case 'claude-desktop':
        return JSON.stringify({
          mcpServers: { mes: { command: 'npx', args: ['-y', 'mcp-remote', this.url, '--header', 'Authorization:${AUTH}'], env: { AUTH: auth } } },
        }, null, 2);
      case 'vscode':
        return JSON.stringify({ servers: { mes: { type: 'http', url: this.url, headers: { Authorization: auth } } } }, null, 2);
      default:
        return JSON.stringify({ mcpServers: { mes: { url: this.url, headers: { Authorization: auth } } } }, null, 2);
    }
  }

  /** Prompt para que una IA con acceso a archivos (pestaña Code de Claude, Claude Code, Cursor) haga la configuración. */
  prompt(c: Client = this.client): string {
    const end = 'No muestres el token en tu respuesta. Al terminar, dime en una línea qué cambiaste.';
    if (c === 'claude-code') {
      return [
        'Agrega el servidor MCP «mes» a Claude Code con mi usuario. Ejecuta este comando en la terminal:',
        '', this.snippet(c), '',
        'Si ya existe un servidor «mes», quítalo antes con: claude mcp remove mes --scope user',
        'Luego comprueba con «claude mcp list» que «mes» aparezca. ' + end,
      ].join('\n');
    }
    const block = JSON.stringify(JSON.parse(this.snippet(c)), null, 2);
    const where: Record<string, { app: string; file: string; paths: string[]; key: string; after: string }> = {
      'claude-desktop': {
        app: 'Claude Desktop', file: 'claude_desktop_config.json', key: 'mcpServers.mes',
        paths: ['%LOCALAPPDATA%\\Claude-Data\\claude_*\\ (Windows, instalación de la Store)', '%APPDATA%\\Claude\\ (Windows)', '~/Library/Application Support/Claude/ (Mac)'],
        after: 'Comprueba que Node.js esté instalado (node -v); si no, avísame. Dime que cierre Claude Desktop por completo (Salir desde el icono junto al reloj) y lo vuelva a abrir.',
      },
      cursor: {
        app: 'Cursor', file: 'mcp.json', key: 'mcpServers.mes',
        paths: ['~/.cursor/ (configuración global; en Windows %USERPROFILE%\\.cursor\\)'],
        after: 'Dime que revise en Cursor → Settings → MCP que «mes» esté encendido.',
      },
      vscode: {
        app: 'VS Code', file: 'mcp.json', key: 'servers.mes',
        paths: ['%APPDATA%\\Code\\User\\ (Windows)', '~/Library/Application Support/Code/User/ (Mac)', '~/.config/Code/User/ (Linux)'],
        after: 'Dime que abra el chat de Copilot en modo Agent para ver «mes» en las herramientas.',
      },
      other: {
        app: 'mi IA', file: 'su archivo de configuración de servidores MCP', key: 'mcpServers.mes',
        paths: ['la carpeta de configuración de la IA que uso (pregúntame cuál es si no la encuentras)'],
        after: 'Si mi IA usa otro formato, adapta el bloque manteniendo la dirección y la cabecera Authorization.',
      },
    };
    const w = where[c];
    return [
      `Configura el servidor MCP «mes» en ${w.app} de esta computadora.`,
      '',
      `1. Busca ${w.file} en: ${w.paths.join('; ')}. Si no existe, créalo en la carpeta correcta.`,
      '2. Antes de cambiarlo, haz un respaldo junto al original (.respaldo).',
      `3. Sin borrar ni cambiar lo que ya tiene, agrega (o reemplaza) «${w.key}» con este bloque:`,
      '', block, '',
      '4. Verifica que el archivo quede como JSON válido.',
      `5. ${w.after}`,
      '', end,
    ].join('\n');
  }

  async copy(id: string, text: string, aviso = 'Copiado al portapapeles') {
    try { await Clipboard.write({ string: text }); } catch {
      try { await navigator.clipboard.writeText(text); } catch { this.alerts.Error('No se pudo copiar'); return; }
    }
    this.alerts.Success(aviso, 'Copiado', 1800);
    this.copied = id;
    this.cdr.markForCheck();
    setTimeout(() => { if (this.copied === id) { this.copied = null; this.cdr.markForCheck(); } }, 1500);
  }

  date(v: string | null): string {
    if (!v) return '—';
    return new Date(v).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  }
}
