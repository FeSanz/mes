import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline, checkmarkOutline, copyOutline, eyeOffOutline, eyeOutline, gitPullRequestOutline, globeOutline, informationCircleOutline,
  keyOutline, menuOutline, radioOutline, shieldCheckmarkOutline, sparklesOutline, downloadOutline, libraryOutline,
  closeOutline, hardwareChipOutline, colorPaletteOutline, searchOutline,
} from 'ionicons/icons';
import { Clipboard } from '@capacitor/clipboard';
import { ToggleMenu } from 'src/app/models/design';
import { ApiService } from 'src/app/services/api.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';
import { PickOption, PickSelectComponent } from 'src/app/components/pick-select/pick-select.component';
import { AlertsService } from 'src/app/services/alerts.service';
import { norm, SENSOR_ICONS, SensorIcon } from 'src/app/models/sensor-icons';

type Lang = 'curl' | 'js' | 'python' | 'esp32';

/**
 * Documentación de la API para integrar equipos (2026-12-04): cómo mandar valores por HTTP o MQTT,
 * recibir comandos, cuerpos, autorización y errores. Los ejemplos se llenan con la máquina elegida.
 * Solo documenta lo que puede hacer el dispositivo con su token; «Guía para IA» lo junta todo en Markdown.
 * Requiere permiso "API" (el token de la máquina es una credencial).
 */
@Component({
  selector: 'app-api-docs',
  templateUrl: './api-docs.page.html',
  styleUrls: ['./api-docs.page.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [PickSelectComponent, ThemeToggleComponent, CommonModule, FormsModule, IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonButton, IonIcon, IonMenuButton],
})
export class ApiDocsPage {
  ToggleMenu = ToggleMenu;
  machines: any[] = [];
  machineId: string = '';
  showToken = false;
  lang: Lang = 'esp32';
  copied: string | null = null;
  readonly langs: { v: Lang; l: string }[] = [{ v: 'esp32', l: 'ESP32' }, { v: 'curl', l: 'cURL' }, { v: 'js', l: 'JavaScript' }, { v: 'python', l: 'Python' }];
  readonly sections = [
    { id: 'auth', l: 'Autorización', icon: 'key-outline' }, { id: 'http', l: 'Enviar por HTTP', icon: 'globe-outline' },
    { id: 'mqtt', l: 'Enviar por MQTT', icon: 'radio-outline' }, { id: 'cmd', l: 'Recibir comandos', icon: 'git-pull-request-outline' },
    { id: 'ico', l: 'Iconos', icon: 'color-palette-outline' },
    { id: 'lib', l: 'Librerías', icon: 'library-outline' }, { id: 'err', l: 'Errores', icon: 'alert-circle-outline' },
  ];
  /** Librerías recomendadas por plataforma (2026-12-07). */
  readonly libs = [
    { p: 'ESP32 (Arduino)', http: 'HTTPClient + WiFiClientSecure (incluidas)', mqtt: 'mqtt_client.h de ESP-IDF (incluida; soporta WebSocket). PubSubClient solo sirve por TCP 1883' },
    { p: 'ESP32 (ESP-IDF)', http: 'esp_http_client', mqtt: 'esp_mqtt_client' },
    { p: 'Python', http: 'requests', mqtt: 'paho-mqtt 2.x (transport="websockets")' },
    { p: 'JavaScript / Node', http: 'fetch (incluida)', mqtt: 'mqtt (MQTT.js)' },
    { p: 'Terminal', http: 'curl', mqtt: 'mosquitto_pub / mosquitto_sub (solo TCP)' },
  ];
  /** k = color de la etiqueta: warn (4xx), bad (5xx / MQTT rechazado). */
  readonly errors = [
    { c: '400', k: 'warn', t: 'Cuerpo incompleto, valor o fecha no válidos, o más de 200 lecturas' },
    { c: '404', k: 'warn', t: 'Token o variable no existe' },
    { c: '422', k: 'warn', t: 'Lote sin ninguna lectura válida' },
    { c: '429', k: 'warn', t: 'Demasiado seguido (comandos)' },
    { c: '500', k: 'bad', t: 'Error del servidor: reintentar con espera' },
  ];
  /** MQTT no contesta cada dato: lo que se ve en el cliente. */
  readonly mqttErrors = [
    { c: 'CONNACK 4', k: 'bad', t: 'Token inválido: la conexión se rechaza' },
    { c: 'CONNACK 5', k: 'bad', t: 'No se pudo validar el token: reintentar' },
    { c: 'SUBACK 0x80', k: 'warn', t: 'Suscripción negada (comandos de otro dispositivo)' },
    { c: 'Desconexión', k: 'bad', t: 'Se publicó en comandos/ (solo el servidor puede)' },
    { c: 'Sin aviso', k: 'warn', t: 'Cuerpo no JSON, variable inexistente o valor no válido: el dato se descarta. Revísalo en Históricos' },
  ];

  constructor(private api: ApiService, public permissions: PermissionsService, private cdr: ChangeDetectorRef, private alerts: AlertsService) {
    addIcons({
      alertCircleOutline, checkmarkOutline, copyOutline, eyeOffOutline, eyeOutline, gitPullRequestOutline, globeOutline, informationCircleOutline,
      keyOutline, menuOutline, radioOutline, shieldCheckmarkOutline, sparklesOutline, downloadOutline, libraryOutline,
      closeOutline, hardwareChipOutline, colorPaletteOutline, searchOutline,
    });
  }

  get allowed() { return this.permissions.can('api'); }

  ionViewDidEnter() {
    this.permissions.reloadUserData();
    if (this.allowed) this.load();
  }

  private async load() {
    const user = JSON.parse(localStorage.getItem('userData') || '{}');
    const orgs = (user?.Company?.Organizations || []).map((o: any) => o.OrganizationId).join(',');
    if (!orgs) return;
    const res: any = await this.api.GetRequestRender('machinesAndSensorsByOrganizations?organizations=' + orgs, false);
    this.machines = (res?.items || []).filter((m: any) => m?.token);
    if (!this.machineId && this.machines.length) this.machineId = String(this.machines[0].machine_id);
    this.cdr.markForCheck();
  }

  // ------------------------------------------------------------ datos de los ejemplos
  get machine(): any { return this.machines.find(m => String(m.machine_id) === String(this.machineId)) || null; }
  get token(): string { return this.machine?.token || '<TOKEN_DE_LA_MAQUINA>'; }
  get shownToken(): string {
    const t = this.machine?.token;
    if (!t) return '<TOKEN_DE_LA_MAQUINA>';
    return this.showToken ? t : t.slice(0, 4) + '••••••••' + t.slice(-4);
  }
  get vars(): string[] {
    const v = (this.machine?.sensors || []).map((s: any) => s.var || s.sensor_var).filter(Boolean);
    return v.length ? v : ['temp', 'presion'];
  }
  get var1() { return this.vars[0]; }
  get var2() { return this.vars[1] || this.vars[0]; }
  get machineIdNum() { return this.machine?.machine_id ?? '<machine_id>'; }
  get apiBase(): string { return this.api.getRenderBaseUrl(); }
  get host(): string { try { return new URL(this.apiBase).host; } catch { return 'localhost:3000'; } }
  get secure(): boolean { return this.apiBase.startsWith('https'); }
  get wsUrl(): string { return `${this.secure ? 'wss' : 'ws'}://${this.host}/mqtt`; }
  get tcpHost(): string { return this.host.split(':')[0]; }

  /** Cuerpos (con el token visible u oculto, según el botón del ojo). */
  private body1(t: string) { return `{\n  "token": "${t}",\n  "sensor_var": "${this.var1}",\n  "value": 21.5,\n  "comment": "opcional"\n}`; }
  private bodyN(t: string) {
    return `{\n  "token": "${t}",\n  "items": [\n    { "sensor_var": "${this.var1}", "value": 21.5 },\n    { "sensor_var": "${this.var2}", "value": 3.2 }\n  ]\n}`;
  }
  private bodyV(t: string) {
    const pairs = this.var2 === this.var1 ? `"${this.var1}": 21.5` : `"${this.var1}": 21.5, "${this.var2}": 3.2`;
    return `{\n  "token": "${t}",\n  "values": { ${pairs} }\n}`;
  }
  /** Plantilla de respuesta: la misma en /sensorData y /sensorsData. */
  get response() {
    return `{\n  "errorsExistFlag": false,\n  "message": "OK",\n  "accepted": 1,\n  "rejected": 0,\n  "server_time": "2026-12-05T18:00:00.000Z",\n  "items": [\n    { "sensor_var": "${this.var1}", "status": "OK", "code": "ok", "value": 21.5, "time": "2026-12-05T18:00:00.000Z" }\n  ]\n}`;
  }
  /** Resultado por lectura (`items[].code`). */
  readonly codes = [
    { c: 'ok', k: 'ok', t: 'Guardada' },
    { c: 'created', k: 'ok', t: 'Guardada; el sensor se creó (solo en lote)' },
    { c: 'invalid_value', k: 'warn', t: 'El valor no es número' },
    { c: 'invalid_ts', k: 'warn', t: 'Fecha con mal formato o fuera de rango' },
    { c: 'invalid_var', k: 'warn', t: 'Nombre de variable no válido' },
    { c: 'sensor_not_found', k: 'warn', t: 'La variable no existe' },
    { c: 'error', k: 'bad', t: 'No se pudo guardar' },
  ];
  get bodyVShown() { return this.bodyV(this.shownToken); }
  get body1Shown() { return this.body1(this.shownToken); }
  get bodyNShown() { return this.bodyN(this.shownToken); }
  get mqttPayload() { return `{ "value": 21.5 }`; }
  get mqttBatch() { return this.var2 === this.var1 ? `{ "values": { "${this.var1}": 21.5 } }` : `{ "values": { "${this.var1}": 21.5, "${this.var2}": 3.2 } }`; }
  get cmdPayload() { return `{ "value": 1, "command_id": 12, "sensor_id": 7, "machine_id": ${this.machineIdNum}, "ts": "2026-12-04T18:00:00.000Z" }`; }

  /** Ejemplo completo en el lenguaje elegido (`t` = token a mostrar). */
  example(kind: 'http' | 'mqtt', t: string): string {
    const url = `${this.apiBase}/sensorData`;
    const v = this.var1, mid = this.machineIdNum, v2 = this.var2 === this.var1 ? this.var1 + '_2' : this.var2;
    if (kind === 'http') {
      switch (this.lang) {
        case 'curl': return `curl -X POST "${url}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"token":"${t}","sensor_var":"${v}","value":21.5}'`;
        case 'js': return `await fetch("${url}", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ token: "${t}", sensor_var: "${v}", value: 21.5 }),\n});`;
        case 'python': return `import requests\n\nr = requests.post("${url}", json={\n    "token": "${t}", "sensor_var": "${v}", "value": 21.5,\n})\nprint(r.status_code, r.json())`;
        case 'esp32': return `#include <WiFi.h>\n#include <HTTPClient.h>\n\nconst char* URL   = "${this.apiBase}/sensorsData";\nconst char* TOKEN = "${t}";\n\n// Manda las lecturas en un solo envío. true = guardadas.\nbool enviar(float a, float b) {\n  if (WiFi.status() != WL_CONNECTED) return false;\n  HTTPClient http;\n  http.begin(URL);\n  http.setTimeout(8000);\n  http.addHeader("Content-Type", "application/json");\n  http.addHeader("X-Device-Token", TOKEN);\n  String body = String("{\\"values\\":{\\"${v}\\":") + a + ",\\"${v2}\\":" + b + "}}";\n  int code = http.POST(body);   // 200 = guardado · 422 = nada válido · 404 = token\n  http.end();\n  return code == 200;\n}\n\nvoid loop() {\n  enviar(21.5, 3.2);\n  delay(5000);\n}`;
      }
    }
    switch (this.lang) {
      case 'curl': return `# mosquitto: solo TCP 1883 (servidor propio o red local; en la nube usa WebSocket)\nmosquitto_pub -h ${this.tcpHost} -p 1883 -u "${t}" \\\n  -t "sensores/${v}/data" -m '{"value":21.5}'\n\n# escuchar comandos\nmosquitto_sub -h ${this.tcpHost} -p 1883 -u "${t}" -t "comandos/${mid}/#"`;
      case 'js': return `import mqtt from "mqtt";\n\nconst c = mqtt.connect("${this.wsUrl}", { username: "${t}" });\nc.on("connect", () => {\n  c.publish("sensores/${v}/data", JSON.stringify({ value: 21.5 }));\n  c.subscribe("comandos/${mid}/#");\n});\nc.on("message", (topic, msg) => console.log(topic, JSON.parse(msg.toString())));`;
      case 'python': return `import json, paho.mqtt.client as mqtt\n\nc = mqtt.Client(transport="websockets")\nc.username_pw_set("${t}")\n${this.secure ? 'c.tls_set()\n' : ''}c.ws_set_options(path="/mqtt")\nc.on_message = lambda cl, u, m: print(m.topic, json.loads(m.payload))\nc.connect("${this.tcpHost}", ${this.secure ? 443 : (this.host.split(':')[1] || 80)})\nc.subscribe("comandos/${mid}/#")\nc.publish("sensores/${v}/data", json.dumps({"value": 21.5}))\nc.loop_forever()`;
      case 'esp32': return `// ESP-IDF: esp_mqtt_client (soporta WebSocket)\nesp_mqtt_client_config_t cfg = {\n  .broker.address.uri = "${this.wsUrl}",\n  .credentials.username = "${t}",\n};\nesp_mqtt_client_handle_t c = esp_mqtt_client_init(&cfg);\nesp_mqtt_client_start(c);\n// al conectar:\nesp_mqtt_client_subscribe(c, "comandos/${mid}/#", 1);\nesp_mqtt_client_publish(c, "sensores/${v}/data", "{\\"value\\":21.5}", 0, 1, 0);`;
    }
  }

  /** Etiqueta de la barra del bloque de código. */
  langLabel(kind: 'http' | 'mqtt'): string {
    if (kind === 'mqtt' && this.lang === 'curl') return 'Shell · Mosquitto';
    return { curl: 'Shell · cURL', js: 'JavaScript', python: 'Python', esp32: 'C++ · ESP32' }[this.lang];
  }

  async copy(id: string, text: string) {
    try { await Clipboard.write({ string: text }); } catch {
      try { await navigator.clipboard.writeText(text); } catch { this.alerts.Error('No se pudo copiar'); return; }
    }
    this.alerts.Success(id === 'tk' ? 'Token copiado' : id === 'ai' ? 'Guía copiada' : 'Copiado al portapapeles', 'Copiado', 1800);
    this.copied = id;
    this.cdr.markForCheck();
    setTimeout(() => { if (this.copied === id) { this.copied = null; this.cdr.markForCheck(); } }, 1500);
  }
  /** Copiar siempre lleva el token real (si hay máquina elegida). */
  copyExample(kind: 'http' | 'mqtt') { this.copy(kind, this.example(kind, this.token)); }
  copyBody(which: '1' | 'n' | 'v') { this.copy('b' + which, which === '1' ? this.body1(this.token) : which === 'n' ? this.bodyN(this.token) : this.bodyV(this.token)); }

  // ------------------------------------------------------------ guía en Markdown (para un agente de IA)
  aiWithToken = false;
  // ------------------------------------------------------------ iconos de sensores (2026-12-12)
  /** Catálogo para la tabla y la guía (sin «Sin tipo»). */
  readonly icons: SensorIcon[] = SENSOR_ICONS.filter(i => i.name !== 'help-outline');
  iconQuery = '';
  get iconRows(): SensorIcon[] {
    const q = norm(this.iconQuery).trim();
    return q ? this.icons.filter(i => norm(`${i.label} ${i.group} ${i.name} ${i.kw.join(' ')}`).includes(q)) : this.icons;
  }
  trackIcon = (_: number, i: SensorIcon) => i.name;
  get iconSample(): string {
    return `{ "token": "…", "items": [\n  { "sensor_var": "luz", "value": 12, "name": "Luz", "icon": "sunny-outline" },\n  { "sensor_var": "accel_x", "value": 0.13, "name": "Aceleración X", "icon": "mes-vibration" }\n] }`;
  }

  /** Vista previa de la guía antes de copiarla o descargarla. */
  preview = false;
  get guideLines(): number { return this.guide(this.aiWithToken).split('\n').length; }
  /** Opciones del selector de dispositivo. */
  private machOptsSrc: any = null;
  private machOpts: PickOption[] = [];
  get machineOptions(): PickOption[] {
    if (this.machOptsSrc !== this.machines) {
      this.machOptsSrc = this.machines;
      this.machOpts = this.machines.map((m: any) => ({ value: String(m.machine_id), label: m.machine_name, sub: 'ID ' + m.machine_id }));
    }
    return this.machOpts;
  }

  /** Todo lo que puede hacer el dispositivo, en un solo texto con sus datos reales. */
  guide(withToken: boolean): string {
    const t = withToken ? this.token : '<TOKEN_DEL_DISPOSITIVO>';
    const m = this.machine, mid = this.machineIdNum, keep = this.lang;
    const ex = (kind: 'http' | 'mqtt', lang: Lang) => { this.lang = lang; const out = this.example(kind, t); this.lang = keep; return out; };
    const sensors = (m?.sensors || []).map((x: any) => `| \`${x.var || x.sensor_var || ''}\` | ${x.sensor_name || ''} | ${x.uom || x.sensor_uom || ''} |`).join('\n');
    const F = '```';
    return [
      `# API para dispositivos — ${m?.machine_name || 'dispositivo'}`,
      '',
      'Guía para programar un equipo (ESP32, PLC, gateway, script) que envía lecturas y recibe comandos. Solo incluye lo que el dispositivo puede hacer con su token.',
      '',
      '## Datos',
      `- Base HTTP: \`${this.apiBase}\``,
      `- MQTT por WebSocket: \`${this.wsUrl}\` (subprotocolo \`mqtt\`)`,
      `- MQTT por TCP: \`${this.tcpHost}:1883\` (solo servidor propio o red local)`,
      `- ID del dispositivo: \`${mid}\``,
      `- Token: \`${t}\`` + (withToken ? ' (secreto: no publicarlo)' : ' (pedirlo al usuario; está en Dispositivos)'),
      '',
      '## Sensores (variables)',
      sensors ? '| Variable | Nombre | Unidad |\n|---|---|---|\n' + sensors : `Variables de ejemplo: ${this.vars.join(', ')}`,
      '',
      'En `/sensorsData` y en el lote MQTT, una variable nueva crea el sensor.',
      '',
      '## Iconos de sensores',
      'Al crear una variable nueva, en `items` se puede mandar su `name` (máx. 60) e `icon` (solo la primera vez; luego se ignoran). Elige el icono según lo que mide el sensor, con esta tabla. Sin `icon` se elige por el nombre de la variable; si nada coincide queda `help-outline` (sin icono).',
      F + 'json', this.iconSample.replace('…', t), F,
      '| icon | Uso | Variables que lo eligen |',
      '|---|---|---|',
      ...this.icons.map(i => `| \`${i.name}\` | ${i.label} (${i.group}) | ${i.kw.slice(0, 6).join(', ')} |`),
      '',
      '## Autorización',
      '- HTTP: el token va en el cuerpo JSON (`token`) o en la cabecera `X-Device-Token` (también `Authorization: Bearer <token>`).',
      '- MQTT: el token es el **usuario** al conectar; contraseña vacía.',
      '',
      '## HTTP',
      '### POST /sensorsData — varios valores (recomendado)',
      F + 'json', this.bodyV(t), F,
      'Forma larga, con comentario o fecha por lectura:',
      F + 'json', this.bodyN(t), F,
      '- `values` **o** `items` (1 a 200 lecturas). `value`: número, texto numérico o booleano (true = 1).',
      '- `ts` opcional (en la raíz o por lectura): ISO 8601 o epoch en s/ms; de 30 días atrás a 5 min adelante. Sin `ts` se usa la hora del servidor.',
      '- 200 si se guardó al menos una · 422 si ninguna · 400 cuerpo mal formado · 404 token no existe.',
      '',
      '### POST /sensorData — un valor',
      F + 'json', this.body1(t), F,
      '- `sensor_var`, `value`: obligatorios. `comment`, `ts`: opcionales. La variable debe existir.',
      '- 201 guardado · 400 campos o valor · 404 token o variable no existen.',
      '',
      '### Respuesta (igual en los dos)',
      F + 'json', this.response, F,
      'Códigos por lectura (`items[].code`):',
      ...this.codes.map(c => `- \`${c.c}\`: ${c.t}`),
      '',
      '### Ejemplos',
      F + 'cpp', ex('http', 'esp32'), F,
      F + 'bash', ex('http', 'curl'), F,
      F + 'python', ex('http', 'python'), F,
      '',
      '## MQTT',
      '| Topic | Cuerpo |',
      '|---|---|',
      `| \`sensores/<variable>/data\` | \`${this.mqttPayload}\` |`,
      `| \`sensores/batch/<id>\` | \`${this.mqttBatch}\` |`,
      '',
      'El lote acepta `values` o `items`, y `ts`, igual que HTTP.',
      '',
      F + 'c', ex('mqtt', 'esp32'), F,
      F + 'javascript', ex('mqtt', 'js'), F,
      F + 'python', ex('mqtt', 'python'), F,
      '',
      '## Recibir comandos',
      `1. Conectar por MQTT con el token.`,
      `2. Suscribirse a \`comandos/${mid}/#\` (o \`comandos/${mid}/<variable>\`).`,
      `3. Llega: \`${this.cmdPayload}\``,
      '4. Aplicar el valor y reportarlo como dato normal del mismo sensor (así se confirma en pantalla).',
      '',
      'Un dispositivo no puede escuchar comandos de otro ni publicar en `comandos/`.',
      '',
      '## Librerías',
      '| Plataforma | HTTP | MQTT |',
      '|---|---|---|',
      ...this.libs.map(l => `| ${l.p} | ${l.http} | ${l.mqtt} |`),
      '',
      '## Errores HTTP',
      ...this.errors.map(e => `- **${e.c}**: ${e.t}`),
      '',
      'Todas las respuestas HTTP traen `errorsExistFlag`, `message`, `accepted`, `rejected`, `server_time` e `items`.',
      '',
      '## Errores MQTT',
      ...this.mqttErrors.map(e => `- **${e.c}**: ${e.t}`),
      '',
      '## Buenas prácticas',
      '- Enviar valores numéricos; reintentar con espera creciente si hay 5xx o se cae la red (no reintentar 4xx).',
      '- Si el equipo guarda lecturas sin red, mandarlas después con su `ts`.',
      '- Preferir el lote cuando hay varios sensores; no enviar más seguido de lo necesario (1 s o más).',
      '- En MQTT, reconectar y volver a suscribirse a los comandos.',
      '',
    ].join('\n');
  }
  copyGuide() { this.copy('ai', this.guide(this.aiWithToken)); }
  downloadGuide() {
    const blob = new Blob([this.guide(this.aiWithToken)], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `api-dispositivo-${this.machineIdNum}.md`.replace(/[<>]/g, '');
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  go(id: string) { document.getElementById('apd-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
