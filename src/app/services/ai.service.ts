import { Injectable } from '@angular/core';
import { CapacitorHttp, HttpResponse } from '@capacitor/core';
import { Subject } from 'rxjs';
import { ApiService } from './api.service';

export interface AiMensaje {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Una grafica lista para pintar, tal como la manda el backend.
 *
 * La arma la tool con los datos que acaba de leer -- el modelo no dicta ni un
 * numero. Formato propio y corto, no configuracion de ApexCharts: el backend no
 * sabe con que se pinta.
 */
export interface AiGrafica {
  tipo: 'linea' | 'barras';
  titulo: string;
  eje_x: (string | number)[];
  series: { nombre: string; datos: number[] }[];
  unidad: string | null;
}

/** El periodo de un reporte, no el archivo. El PDF se pide aparte. */
export interface AiReporte {
  desde: string;
  hasta: string;
  titulo: string;
}

/** Saca el "message" del backend de un cuerpo de error que se pidio como blob. */
async function mensajeDeError(datos: any): Promise<string | null> {
  try {
    // Aunque se pida blob, CapacitorHttp entrega el cuerpo YA PARSEADO cuando el
    // servidor manda application/json. Sin este caso, el mensaje del backend
    // --que viene redactado para leerse-- se perdia y el usuario veia un numero.
    if (datos && typeof datos === 'object' && !(datos instanceof Blob)) {
      return datos.message || null;
    }
    const texto = typeof datos === 'string'
      ? (datos.trim().startsWith('{') ? datos : atob(datos))   // en nativo llega en base64
      : await (datos as Blob).text();
    return JSON.parse(texto)?.message || null;
  } catch (e) {
    return null;
  }
}

export interface AiRespuesta {
  texto: string;
  graficas: AiGrafica[];
  reporte: AiReporte | null;
}

/**
 * Cliente del asistente IA (POST /api/ai/chat del backend IoT).
 *
 * NO pasa por ApiService a proposito, por dos razones concretas:
 *  - RequestStatusCode() saca un toast global por cada codigo != 2xx. Aqui el
 *    429 ("hay varias preguntas en curso") y el 503 ("apagado") son mensajes
 *    que van DENTRO de la conversacion, no una alerta de sistema.
 *  - Un turno del agente puede tardar hasta 90 s (10 vueltas de tool-calling).
 *    Necesita readTimeout propio; el resto del MES responde en milisegundos.
 *
 * El HTTP si va por CapacitorHttp, como todo en este frontend.
 * ponytail: la URL base se repite aqui (2 lineas); si aparece una tercera copia,
 * sacarla de ApiService a un environment.
 */
@Injectable({
  providedIn: 'root'
})
export class AiService {
  constructor(private api: ApiService) { }

  private urlRender: string =
    localStorage.getItem('remoteServer') == 'false'
      ? 'http://localhost:3000/api'
      : 'https://iot-services-rd-ww45.onrender.com/api';

  /**
   * La ultima respuesta de GET /ai/enabled. null = el servidor todavia no ha
   * contestado en esta sesion, y manda lo que llego en el login.
   *
   * Atado al token: este servicio es `providedIn: 'root'` y sobrevive a un
   * logout. Sin esto, saliendo de una compañia con el bot encendido y entrando
   * en otra que lo tiene apagado --sin recargar la pagina-- el boton seguia
   * dibujado hasta que venciera el plazo de abajo.
   */
  private delServidor: boolean | null = null;
  private paraToken = '';
  private preguntadoEn = 0;

  /** Cada cuanto se le vuelve a preguntar al servidor, como mucho. */
  private static readonly CADA_MS = 5 * 60 * 1000;

  /**
   * Le pregunta al servidor si el bot esta encendido, y se queda con la
   * respuesta. Nunca lanza.
   *
   * Existe porque el login NO es el unico momento en que esto cambia: AI_FLAG
   * se enciende en la base y el servidor lo aplica en el siguiente turno,
   * mientras que userData.Company.Settings se queda con la foto del login. Sin
   * esto, encender el bot en una compañia le pedia a todos sus usuarios volver
   * a entrar para ver la burbuja.
   *
   * Se llama al navegar, asi que se limita sola: una peticion cada CADA_MS, no
   * una por pantalla. Si falla, se queda con lo que ya tenia -- un parpadeo de
   * red no es motivo para quitarle el boton a nadie.
   */
  async refrescar(): Promise<boolean> {
    const token = localStorage.getItem('tk') || '';
    this.olvidarSiCambioLaSesion();
    if (!token || localStorage.getItem('isLogged') != 'true') return false;

    // El plazo corre pase lo que pase, tambien si la peticion fallo. Atado a
    // "todavia no ha contestado", un servidor caido daba una peticion por cada
    // navegacion; y no contestar deja el boton como estaba, que es lo de antes.
    const ahora = Date.now();
    if (ahora - this.preguntadoEn < AiService.CADA_MS) return this.habilitado();
    this.preguntadoEn = ahora;

    try {
      const response = await this.pedirEstado(token);
      // La respuesta llega hasta diez segundos despues de pedirla. En ese hueco
      // cabe un logout y entrar como otro: esta respuesta seria de la sesion
      // anterior --de otro usuario y quiza de otra compañia-- y estaria pisando
      // la que si vale. Se tira. Es la misma comprobacion de arriba, pero DESPUES
      // del await, que es donde cambia el mundo.
      if (token !== (localStorage.getItem('tk') || '')) return this.habilitado();

      // Un 403 aqui es una respuesta, no un fallo: el usuario no tiene
      // organizaciones o la compañia no lo tiene encendido. Boton fuera.
      if (response.status === 403) {
        this.delServidor = false;
      } else if (response.status >= 200 && response.status <= 202) {
        this.delServidor = response.data?.items?.enabled === true;
      }
      // Cualquier otro codigo --401, 5xx, un proxy de por medio-- no dice nada
      // del interruptor. No se toca lo que hay. El 401 lo cierra el chat, que
      // es donde hay una conversacion en la que avisar; aqui no.
    } catch (e) {
      // Sin red. Idem.
    }
    return this.habilitado();
  }

  /**
   * La peticion, y nada mas. Aparte por un motivo practico: CapacitorHttp es un
   * Proxy de registerPlugin() y spyOn() no lo agarra --el espia se instala sin
   * quejarse y el servicio sigue llamando al de verdad--, asi que la prueba
   * sustituye ESTO. Lo que hay que probar es lo de arriba: quien manda entre la
   * foto del login y la respuesta del servidor, el plazo y el cambio de token.
   */
  protected async pedirEstado(token: string): Promise<{ status: number; data: any }> {
    const response: HttpResponse = await CapacitorHttp.get({
      url: `${this.urlRender}/ai/enabled`,
      headers: { 'Authorization': 'Bearer ' + token },
      connectTimeout: 10000,
      readTimeout: 10000,
    });
    return { status: response.status, data: response.data };
  }

  /**
   * Tira la respuesta guardada si ya no es de esta sesion.
   *
   * El servicio es `providedIn: 'root'` y sobrevive a un logout, asi que la
   * respuesta tiene que ir atada al token que la pidio. Lo consultan los dos
   * caminos --refrescar() y habilitado()-- porque entre que cambia la sesion y
   * la siguiente llamada a refrescar() hay una ventana en la que habilitado()
   * contestaba con lo del usuario anterior.
   */
  private olvidarSiCambioLaSesion(): void {
    const token = localStorage.getItem('tk') || '';
    if (token === this.paraToken) return;
    this.paraToken = token;
    this.delServidor = null;
    this.preguntadoEn = 0;
  }

  /**
   * Interruptor por compañia. Vive en mes_settings.
   *
   * Fila esperada:  name = 'AI_FLAG', value = 'true', enabled_flag = 'Y', type = 'AI'
   *
   * Manda la respuesta del servidor (refrescar()) si ya la hay; si no, la foto
   * que llego en el login dentro de userData.Company.Settings. En ese orden y
   * no al reves: el login es la copia vieja.
   */
  habilitado(): boolean {
    if (localStorage.getItem('isLogged') != 'true') return false;
    this.olvidarSiCambioLaSesion();
    if (this.delServidor !== null) return this.delServidor;
    try {
      const userData = JSON.parse(localStorage.getItem('userData') || '{}');
      const settings = userData?.Company?.Settings;
      if (!Array.isArray(settings)) return false;
      const s = settings.find((item: any) => item.Name === 'AI_FLAG');
      // Exactamente lo mismo que acepta el servidor (asistenteEncendido, en
      // router.js). Antes el cliente era mas tolerante -- 'Y' y '1' tambien
      // valian -- y eso no es amabilidad, es un desacuerdo: con value='Y' se
      // dibujaba la burbuja y cada pregunta se iba en 403. Los otros flags de
      // mes_settings (ALERTS_FLAG, PUSH_FLAG) usan 'true'/'false'; este igual.
      return !!s && s.EnabledFlag === 'Y' && String(s.Value).trim().toLowerCase() === 'true';
    } catch (e) {
      return false;
    }
  }

  /**
   * Baja el PDF del reporte.
   *
   * NO va por ApiService.GetRequestExport: ese devuelve response.data pase lo
   * que pase y tira el codigo y las cabeceras. Con eso, un 403 en JSON --que
   * pesa 90 bytes-- se guardaba como "reporte-produccion.pdf", y un 500 con una
   * pagina de error de HTML, que pesa mas, tambien. El usuario se llevaba un
   * archivo con extension .pdf que su lector no sabe abrir, y ni el codigo ni
   * el motivo aparecian por ningun lado.
   *
   * Aqui se miran las tres cosas antes de entregar nada: el codigo, el
   * Content-Type y que empiece por %PDF-.
   *
   * @returns null si salio bien; el texto del error si no.
   */
  /**
   * Quita el asistente de la compañia (DELETE /ai/enabled -> AI_FLAG en false).
   * Devuelve null si salio bien, o el mensaje de error.
   *
   * Solo SuperAdmin: el backend lo exige y contesta 403 al resto. El menu del
   * chat no le ofrece la opcion a nadie mas, para no enseñar un boton que ya se
   * sabe que va a fallar.
   */
  async quitar(): Promise<string | null> {
    const respuesta: any = await this.api.DeleteRequestRender('ai/enabled');
    if (!respuesta || respuesta.errorsExistFlag) {
      return respuesta?.message || 'No se pudo eliminar el asistente';
    }
    // La burbuja se dibuja con la respuesta guardada de /ai/enabled. Si no se
    // tira aqui, el asistente vuelve a aparecer al cambiar de pantalla y no se
    // va hasta que venza CADA_MS.
    this.delServidor = false;
    this.preguntadoEn = 0;
    return null;
  }

  /**
   * Avisa cuando el interruptor cambia SIN navegar. app.component recalcula
   * aiHabilitado en cada NavigationEnd, pero encender desde el modal de
   * "Agregar widget" no navega a ningun lado: sin esto, la burbuja no aparece
   * hasta la siguiente pantalla.
   */
  readonly cambio = new Subject<boolean>();

  /** Catalogo de proveedores de LLM (GET /ai/providers). */
  async proveedores(): Promise<any[]> {
    const respuesta: any = await this.api.GetRequestRender('ai/providers', false);
    return Array.isArray(respuesta?.items) ? respuesta.items : [];
  }

  /** Que llave hay configurada, sin la llave (GET /ai/credentials). */
  async credenciales(companyId: number): Promise<any[]> {
    const respuesta: any = await this.api.GetRequestRender('ai/credentials?company_id=' + companyId, false);
    return Array.isArray(respuesta?.items) ? respuesta.items : [];
  }

  /**
   * Guarda o rota la llave del LLM (POST /ai/credentials). La validacion fina
   * --prefijo, largo, model con llave nueva, base_url de ollama, anti-SSRF--
   * vive en el backend y sus mensajes llegan legibles; aqui no se duplica.
   * Devuelve null si salio bien, o el mensaje de error.
   */
  async guardarCredencial(datos: { company_id: number; provider: string; api_key: string; model?: string; base_url?: string }): Promise<string | null> {
    const respuesta: any = await this.api.PostRequestRender('ai/credentials', datos);
    if (!respuesta || respuesta.errorsExistFlag) {
      return respuesta?.message || 'No se pudo guardar la llave';
    }
    return null;
  }

  /**
   * Enciende el asistente de la compañia (POST /ai/enabled). El espejo de
   * quitar(): al exito la burbuja aparece YA, sin esperar CADA_MS ni navegar.
   * Devuelve null si salio bien, o el mensaje de error.
   */
  async encender(companyId: number): Promise<string | null> {
    const respuesta: any = await this.api.PostRequestRender('ai/enabled', { company_id: companyId });
    if (!respuesta || respuesta.errorsExistFlag) {
      return respuesta?.message || 'No se pudo habilitar el asistente';
    }
    // Atado al token actual, o el siguiente habilitado() lo tiraria por sesion
    // desconocida (olvidarSiCambioLaSesion).
    this.paraToken = localStorage.getItem('tk') || '';
    this.delServidor = true;
    this.preguntadoEn = Date.now();
    this.cambio.next(true);
    return null;
  }

  async descargarReporte(reporte: AiReporte): Promise<string | null> {
    const token = localStorage.getItem('tk');
    if (!token) {
      this.api.LogOut();
      return 'Tu sesion expiro. Vuelve a iniciar sesion.';
    }

    let response: HttpResponse;
    try {
      response = await CapacitorHttp.get({
        url: `${this.urlRender}/ai/reporte`
           + `?desde=${encodeURIComponent(reporte.desde)}&hasta=${encodeURIComponent(reporte.hasta)}`,
        headers: { 'Authorization': 'Bearer ' + token },
        responseType: 'blob',
        connectTimeout: 15000,
        readTimeout: 120000,
      });
    } catch (error: any) {
      console.log('Error (IA reporte):', error?.message || error);
      return 'No pude bajar el reporte. Revisa tu conexion e intenta de nuevo.';
    }

    if (response.status === 401 || response.status === 440) {
      this.api.LogOut();
      return 'Tu sesion expiro. Vuelve a iniciar sesion.';
    }
    if (response.status < 200 || response.status > 202) {
      // El cuerpo de un error es JSON, aunque se haya pedido blob. Se intenta
      // sacar el "message" del backend, que ya viene redactado para leerse.
      return (await mensajeDeError(response.data)) || `No pude generar el reporte (error ${response.status}).`;
    }

    // En nativo CapacitorHttp devuelve base64; en el navegador, un Blob. Mismo
    // trato que en historical-details.page.ts, que es donde el MES ya baja PDF.
    // ponytail: si aparece una tercera copia de esto, a un helper compartido.
    let blob: Blob;
    if (typeof response.data === 'string') {
      const bytes = Uint8Array.from(atob(response.data), (c) => c.charCodeAt(0));
      blob = new Blob([bytes], { type: 'application/pdf' });
    } else {
      blob = response.data;
    }

    // El 200 tampoco basta: un proxy puede devolver 200 con una pagina de
    // "servicio no disponible". Si no empieza por %PDF- no es un PDF.
    const firma = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
    if (String.fromCharCode(...firma) !== '%PDF-') {
      return 'Lo que llego no es un PDF. Avisa a soporte.';
    }

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-produccion-${reporte.desde}-a-${reporte.hasta}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    return null;
  }

  /**
   * Manda una pregunta. Nunca lanza: devuelve el texto a pintar en la burbuja.
   * El alcance (compañia y organizaciones) lo resuelve el servidor desde el JWT
   * -- aqui no se manda ni organization_id ni company_id.
   */
  async chat(pregunta: string, historial: AiMensaje[] = []): Promise<AiRespuesta> {
    const soloTexto = (texto: string): AiRespuesta => ({ texto, graficas: [], reporte: null });

    const token = localStorage.getItem('tk');
    if (!token) {
      // Sin token la peticion solo puede acabar en 401. Se corta aqui.
      this.api.LogOut();
      return soloTexto('Tu sesion expiro. Vuelve a iniciar sesion.');
    }

    try {
      const response: HttpResponse = await CapacitorHttp.post({
        url: `${this.urlRender}/ai/chat`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token,
        },
        // Solo role y content: lo que el componente le cuelgue al mensaje
        // (graficas, por ejemplo) no tiene por que viajar.
        data: {
          message: pregunta,
          history: historial.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        },
        connectTimeout: 15000,
        readTimeout: 120000,
      });

      // Un proxy o la plataforma pueden contestar HTML en un 502/503. Si el
      // cuerpo no es JSON no se pierde el codigo: se responde por el estado.
      let data: any = null;
      try {
        data = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
      } catch (e) {
        data = null;
      }

      if (response.status >= 200 && response.status <= 202) {
        // Si viene 2xx sin texto NO se cae al else: ahi data.message es "OK" y
        // la burbuja pintaria "OK" como si fuera la respuesta del asistente.
        return {
          texto: data?.items?.reply?.trim() || 'No obtuve respuesta. Intenta de nuevo.',
          graficas: Array.isArray(data?.items?.charts) ? data.items.charts : [],
          reporte: data?.items?.report || null,
        };
      }

      if (response.status === 401 || response.status === 440) {
        // Mismo comportamiento que ApiService.RequestStatusCode(): con el token
        // vencido, seguir preguntando repite el error para siempre.
        //
        // El 440 es el caso REAL y el que casi se me escapa: middleware/
        // authenticateToken.js devuelve 440 -- no 401 -- cuando el token
        // expiro. El 401 es para el token ausente o falso.
        this.api.LogOut();
        return soloTexto('Tu sesion expiro. Vuelve a iniciar sesion.');
      }

      // 400/403/429/503 traen su propio mensaje, ya redactado para leerse.
      return soloTexto(data?.message || `No pude responder (error ${response.status}).`);
    } catch (error: any) {
      // Solo el mensaje: el objeto de error de Capacitor puede traer las
      // opciones de la peticion, y ahi va el token en un header.
      console.log('Error (IA):', error?.message || error);
      return soloTexto('No pude conectarme con el asistente. Revisa tu conexion e intenta de nuevo.');
    }
  }

  /**
   * Pide un borrador de tablero a partir de una descripcion (POST /ai/dashboard-draft).
   * No crea nada: devuelve la propuesta ya validada por el servidor. Nunca lanza.
   */
  async dashboardDraft(datos: { prompt: string; organization_id: any; catalog: any[]; themes: any[] }):
    Promise<{ dashboards: any[]; dropped: number; error: string | null }> {
    const fallo = (error: string) => ({ dashboards: [], dropped: 0, error });
    const token = localStorage.getItem('tk');
    if (!token) {
      this.api.LogOut();
      return fallo('Tu sesión expiró. Vuelve a iniciar sesión.');
    }
    try {
      const response: HttpResponse = await CapacitorHttp.post({
        url: `${this.urlRender}/ai/dashboard-draft`,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        data: datos,
        connectTimeout: 15000,
        readTimeout: 120000,
      });
      let data: any = null;
      try { data = typeof response.data === 'string' ? JSON.parse(response.data) : response.data; } catch (e) { data = null; }
      if (response.status === 401 || response.status === 440) {
        this.api.LogOut();
        return fallo('Tu sesión expiró. Vuelve a iniciar sesión.');
      }
      if (response.status >= 200 && response.status <= 202 && Array.isArray(data?.items?.dashboards)) {
        return { dashboards: data.items.dashboards, dropped: Number(data.items.dropped) || 0, error: null };
      }
      return fallo(data?.message || `No se pudo generar (error ${response.status}).`);
    } catch (error: any) {
      console.log('Error (IA tablero):', error?.message || error);
      return fallo('No se pudo conectar con el asistente.');
    }
  }

  /**
   * Propuesta para reorganizar un tablero existente (orden, tamaños, títulos nuevos, tema).
   * No cambia nada: la página la previsualiza y la aplica. Nunca lanza.
   */
  async dashboardRestructure(datos: { prompt: string; organization_id: any; widgets: any[]; themes: any[] }):
    Promise<{ data: { items: any[]; theme: string | null; tint: string | null; summary: string } | null; error: string | null }> {
    const fallo = (error: string) => ({ data: null, error });
    const token = localStorage.getItem('tk');
    if (!token) {
      this.api.LogOut();
      return fallo('Tu sesión expiró. Vuelve a iniciar sesión.');
    }
    try {
      const response: HttpResponse = await CapacitorHttp.post({
        url: `${this.urlRender}/ai/dashboard-restructure`,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        data: datos,
        connectTimeout: 15000,
        readTimeout: 120000,
      });
      let data: any = null;
      try { data = typeof response.data === 'string' ? JSON.parse(response.data) : response.data; } catch (e) { data = null; }
      if (response.status === 401 || response.status === 440) {
        this.api.LogOut();
        return fallo('Tu sesión expiró. Vuelve a iniciar sesión.');
      }
      if (response.status >= 200 && response.status <= 202 && Array.isArray(data?.items?.items)) {
        const it = data.items;
        return { data: { items: it.items, theme: it.theme || null, tint: it.tint || null, summary: String(it.summary || '') }, error: null };
      }
      return fallo(data?.message || `No se pudo reorganizar (error ${response.status}).`);
    } catch (error: any) {
      console.log('Error (IA reorganizar):', error?.message || error);
      return fallo('No se pudo conectar con el asistente.');
    }
  }
}
