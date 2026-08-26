import { Injectable } from '@angular/core';
import { CapacitorHttp, HttpResponse } from '@capacitor/core';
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
   * Interruptor por compañia. Vive en mes_settings y llega en el login dentro de
   * userData.Company.Settings -- sin endpoint nuevo y sin migracion de esquema.
   *
   * Fila esperada:  name = 'AI_FLAG', value = 'true', enabled_flag = 'Y', type = 'AI'
   *
   * Ojo: los settings solo se refrescan al iniciar sesion. Encender el bot para
   * una compañia le pide a sus usuarios volver a entrar.
   */
  habilitado(): boolean {
    if (localStorage.getItem('isLogged') != 'true') return false;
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
}
