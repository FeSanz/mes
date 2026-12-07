import { Injectable } from '@angular/core';
import { shareTokenFromUrl } from '../models/share-link';
import { changeHeaders } from 'src/app/models/change-origin';
import { Capacitor, CapacitorHttp, HttpResponse } from '@capacitor/core';
import { AlertsService } from "./alerts.service";
import { CredentialsService } from "./credentials.service";
import { NavController } from '@ionic/angular';
import { logOut, server } from 'ionicons/icons';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private credentials: string = '';
  private urlFusion: string = '';
  private urlRender: string = 'http://localhost:3000/api';
  //private urlRender: string = 'https://iot-services-rd-ww45.onrender.com/api';

  offset: number = 0;

  constructor(public alerts: AlertsService, private credentialService: CredentialsService,
    private navCtrl: NavController) {
    const credentialsData = this.credentialService.Fusion();
    this.urlFusion = `https://${credentialsData[0]}/fscmRestApi/resources/latest`;
    this.credentials = credentialsData[1];

    const remoteServer = localStorage.getItem('remoteServer') == 'false' ? false : true
    //console.log(remoteServer);

    this.urlRender = remoteServer ? 'https://iot-services-rd-ww45.onrender.com/api' : 'http://localhost:3000/api';
  }
  /******************* HttpRequest FUSION Capacitor *******************/
  async GetRequestFusion(endPoint: string, show: boolean = true) {
    this.offset = 0;
    let allItems: any[] = [];
    let totalResults = 0;
    let hasMore = true;
    let isFirstRequest = true;
    if (show) { await this.alerts.ShowLoading(); }

    try {
      while (hasMore) {
        const url = this.offset === 0
          ? this.urlFusion + endPoint
          : `${this.urlFusion}${endPoint}&offset=${this.offset}`;
        const options = {
          url: url,
          headers: {
            'Authorization': `Basic ${this.credentials}`,
            'Content-Type': 'application/json',
            'REST-framework-version': '4',
            'Accept-Language': 'en-US'
          },
        };

        const response: HttpResponse = await CapacitorHttp.get(options);

        //Arrojar alerta si existe error solo en la primera petición
        if (isFirstRequest) {
          this.RequestStatusCode(response.status);
          isFirstRequest = false;
        }

        const data: any = JSON.parse(response.data);
        totalResults = data.totalResults;

        console.log(`Offset ${this.offset}:`, data.hasMore);

        // Acumular los items de esta página
        if (data.items && Array.isArray(data.items)) {
          allItems = allItems.concat(data.items);
        }

        // Mostrar progreso basado en items ya obtenidos
        if (show) {
          if (totalResults < 500) {
            await this.alerts.ShowLoading(`Procesando datos [${totalResults} / ${totalResults}]`);
          } else {
            await this.alerts.ShowLoading(`Procesando datos [${allItems.length} / ${totalResults}]`);
          }
        }

        // Verificar si existen más datos e incrementar offset
        hasMore = data.hasMore || false;
        if (hasMore) {
          this.offset += 500;
        }
      }

      // Construir respuesta final con todos los datos acumulados
      const finalResponse = {
        items: allItems,
        totalResults: totalResults,
        count: allItems.length,
      };

      console.log(`Total de resultados: ${totalResults}`);
      return JSON.stringify(finalResponse);

    } catch (error: any) {
      console.log('Error:', error);
      await this.alerts.Error(`Error de conexión: ${error.message || error}`);
      return null;
    } finally {
      if (show) { await this.alerts.HideLoading(); }
    }
  }

  async PostRequestFusion(endPoint: string, payload: any, show: boolean = true) {
    try {
      if (show) { await this.alerts.ShowLoading(); }
      const options = {
        url: `${this.urlFusion}/${endPoint}`,
        headers: {
          'Authorization': `Basic ${this.credentials}`,
          'Content-Type': 'application/json',
          'REST-framework-version': '4',
          'Accept-Language': 'en-US'
        },
        data: payload
      };
      const response: HttpResponse = await CapacitorHttp.post(options);
      this.RequestStatusCode(response.status);
      return response.data;

    } catch (error: any) {
      console.log('Error:', error);
      await this.alerts.Error(`Error de conexión: ${error.message || error}`);
      return null;
    } finally {
      if (show) { await this.alerts.HideLoading(); }
    }
  }
  async PostRequestBatchFusion(endPoint: string, payload: any) {
    try {
      await this.alerts.ShowLoading()
      const options = {
        url: `${this.urlFusion}/${endPoint}`,
        headers: {
          'Authorization': `Basic ${this.credentials}`,
          'Content-Type': 'application/vnd.oracle.adf.batch+json',
          'REST-framework-version': '4',
          'Accept-Language': 'en-US'
        },
        data: payload
      };
      const response: HttpResponse = await CapacitorHttp.post(options);
      this.RequestStatusCode(response.status);
      return response.data;

    } catch (error: any) {
      console.log('Error:', error);
      await this.alerts.Error(`Error de conexión: ${error.message || error}`);
      return null;
    } finally {
      await this.alerts.HideLoading()
    }
  }

  async AuthRequestFusion(endPoint: string, credentialsTemp: string) {
    await this.alerts.ShowLoading();
    try {
      const options = {
        url: endPoint,
        headers: {
          'Authorization': `Basic ${credentialsTemp}`,
          'Content-Type': 'application/json',
          'REST-framework-version': '4',
          'Accept-Language': 'en-US'
        },
      };
      const response: HttpResponse = await CapacitorHttp.get(options);
      return response.status;
    }
    catch (error: any) {
      console.log('Error:', error);
      if (error?.status) {
        return error.status;
      } else if (error?.response?.status) {
        return error.response.status; // Algunas versiones lo ponen en response
      }

      await this.alerts.Error(`Error de conexión: ${error.message || error}`);
      return -401;
    }
    finally {
      await this.alerts.HideLoading();
    }
  }

  /******************* HttpRequest RENDER Capacitor *******************/

  async GetRequestRender(endPoint: string, show: boolean = true) {
    try {
      if (show) await this.alerts.ShowLoading()
      const token = localStorage.getItem('tk')
      const options = {
        url: `${this.urlRender}/${endPoint}`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token, ...changeHeaders(),
        }
      };
      const response: HttpResponse = await CapacitorHttp.get(options);
      this.RequestStatusCode(response.status);
      return response.data;
    } catch (error: any) {
      console.log('Error (PG):', error);
      await this.alerts.Error(`Error de conexión render: ${error.message || error}`);
      return null;
    } finally {
      if (show) await this.alerts.HideLoading()
    }
  }
  async GetRequestExport(endPoint: string, show: boolean = true) {
    try {
      if (show) await this.alerts.ShowLoading();

      const token = localStorage.getItem('tk');
      const options = {
        url: `${this.urlRender}/${endPoint}`,
        headers: { 'Authorization': 'Bearer ' + token, ...changeHeaders() },
        responseType: 'blob' as const // Esto es clave
      };

      const response: HttpResponse = await CapacitorHttp.get(options);

      // VERIFICACIÓN IMPORTANTE: 
      // Si la respuesta es un Blob, lo retornamos. 
      // Si viene como string base64 (a veces pasa en Capacitor), hay que convertirlo.
      return response.data;

    } catch (error: any) {
      console.log('Error (Export):', error);
      return null;
    } finally {
      if (show) await this.alerts.HideLoading();
    }
  }
  async PostRequestRender(endPoint: string, payload: any, show: boolean = true) {
    try {
      if (show) await this.alerts.ShowLoading()
      const token = localStorage.getItem('tk')
      const options = {
        url: `${this.urlRender}/${endPoint}`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token, ...changeHeaders(),
        },
        data: payload
      };
      const response: HttpResponse = await CapacitorHttp.post(options);
      this.RequestStatusCode(response.status);
      return response.data;

    } catch (error: any) {
      console.log('Error (PG):', error);
      await this.alerts.Error(`Error de conexión render: ${error.message || error}`);
      return null;
    } finally {
      if (show) await this.alerts.HideLoading()
    }
  }

  /**
   * POST silencioso: sin loading ni toasts de error (el llamador decide qué hacer, p.ej. un fallback).
   * Solo 401/440 se tratan como siempre (logout). Devuelve null si falla.
   */
  async PostRequestRenderQuiet(endPoint: string, payload: any): Promise<{ status: number, data: any } | null> {
    try {
      const token = localStorage.getItem('tk')
      const response: HttpResponse = await CapacitorHttp.post({
        url: `${this.urlRender}/${endPoint}`,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token, ...changeHeaders() },
        data: payload
      });
      if (response.status == 401 || response.status == 440) this.RequestStatusCode(response.status);
      return { status: response.status, data: response.data };
    } catch (error: any) {
      console.warn('Error (PG quiet):', error);
      return null;
    }
  }

  /** GET sin toasts ni loading. Solo 401/440 cierran sesión. */
  async GetRequestRenderQuiet(endPoint: string): Promise<{ status: number, data: any } | null> {
    try {
      const token = localStorage.getItem('tk')
      const response: HttpResponse = await CapacitorHttp.get({
        url: `${this.urlRender}/${endPoint}`,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token, ...changeHeaders() },
      });
      if (response.status == 401 || response.status == 440) this.RequestStatusCode(response.status);
      return { status: response.status, data: response.data };
    } catch (error: any) {
      console.warn('Error (GET quiet):', error);
      return null;
    }
  }

  /** PUT sin toasts ni loading (para guardados en segundo plano, p.ej. layout). Solo 401/440 cierran sesión. */
  async PutRequestRenderQuiet(endPoint: string, payload: any): Promise<{ status: number, data: any } | null> {
    try {
      const token = localStorage.getItem('tk')
      const response: HttpResponse = await CapacitorHttp.put({
        url: `${this.urlRender}/${endPoint}`,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token, ...changeHeaders() },
        data: payload
      });
      if (response.status == 401 || response.status == 440) this.RequestStatusCode(response.status);
      return { status: response.status, data: response.data };
    } catch (error: any) {
      console.warn('Error (PUT quiet):', error);
      return null;
    }
  }

  /** DELETE sin toasts ni loading. Solo 401/440 cierran sesión. */
  async DeleteRequestRenderQuiet(endPoint: string): Promise<{ status: number, data: any } | null> {
    try {
      const token = localStorage.getItem('tk')
      const response: HttpResponse = await CapacitorHttp.delete({
        url: `${this.urlRender}/${endPoint}`,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token, ...changeHeaders() },
      });
      if (response.status == 401 || response.status == 440) this.RequestStatusCode(response.status);
      return { status: response.status, data: response.data };
    } catch (error: any) {
      console.warn('Error (DELETE quiet):', error);
      return null;
    }
  }

  async PutRequestRender(endPoint: string, payload: any, show: boolean = true) {
    try {
      if (show) await this.alerts.ShowLoading()
      const token = localStorage.getItem('tk')
      const options = {
        url: `${this.urlRender}/${endPoint}`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token, ...changeHeaders(),
        },
        data: payload
      };
      const response: HttpResponse = await CapacitorHttp.put(options);
      this.RequestStatusCode(response.status);
      return response.data;
    } catch (error: any) {
      console.log('Error (PG):', error);
      await this.alerts.Error(`Error de conexión render: ${error.message || error}`);
      return null;
    } finally {
      if (show) await this.alerts.HideLoading()
    }
  }

  async PatchRequestRender(endPoint: string, payload: any, show: boolean = true) {
    try {
      if (show) await this.alerts.ShowLoading()
      const token = localStorage.getItem('tk')
      const options = {
        url: `${this.urlRender}/${endPoint}`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token, ...changeHeaders(),
        },
        data: payload
      };
      const response: HttpResponse = await CapacitorHttp.patch(options);
      this.RequestStatusCode(response.status);
      return response.data;
    } catch (error: any) {
      console.log('Error (PG):', error);
      await this.alerts.Error(`Error de conexión render: ${error.message || error}`);
      return null;
    } finally {
      if (show) await this.alerts.HideLoading()
    }
  }

  async DeleteRequestRender(endPoint: string) {
    await this.alerts.ShowLoading();
    const token = localStorage.getItem('tk')
    try {
      const options = {
        url: `${this.urlRender}/${endPoint}`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token, ...changeHeaders(),
        }
      };
      const response: HttpResponse = await CapacitorHttp.delete(options);
      this.RequestStatusCode(response.status);
      return response.data;

    } catch (error: any) {
      console.log('Error (PG):', error);
      await this.alerts.Error(`Error de conexión render: ${error.message || error}`);
      return null;
    } finally {
      await this.alerts.HideLoading();
    }
  }

  async DeleteMultipleRequestRender(endPoint: string, payload: any) {
    await this.alerts.ShowLoading();
    const token = localStorage.getItem('tk')
    try {
      const options = {
        url: `${this.urlRender}/${endPoint}`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token, ...changeHeaders(),
        },
        data: payload
      };
      const response: HttpResponse = await CapacitorHttp.delete(options);
      this.RequestStatusCode(response.status);
      return response.data;

    } catch (error: any) {
      console.log('Error (PG):', error);
      await this.alerts.Error(`Error de conexión render: ${error.message || error}`);
      return null;
    } finally {
      await this.alerts.HideLoading();
    }
  }

  RequestStatusCode(statusCode: number) {
    if (statusCode >= 200 && statusCode <= 202) {
      return;
    }
    // Tablero compartido por enlace: quien lo ve no tiene sesión; un 401 no lo manda al login ni avisa
    if (shareTokenFromUrl()) return;
    else if (statusCode == 400) {
      this.alerts.Error("Solicitud incorrecta del cliente", "Error 400");
    }
    else if (statusCode == 401) {
      this.SessionLost()
    }
    else if (statusCode == 403) {
      this.alerts.Warning("Autorizado pero sin acceso a datos", "Error 403");
    }
    else if (statusCode == 404) {
      this.alerts.Error("Solicitud no encontrada", "Error 404");
    }
    else if (statusCode == 405) {
      this.alerts.Error("Método de la solicitud no admitido", "Error 405");
    }
    else if (statusCode == 440) {
      this.SessionLost()
    }
    else if (statusCode == 500) {
      this.alerts.Error("Error interno del servidor", "Error 500");
    }
    else {
      this.alerts.Error(`Error al procesar la solicitud (${statusCode})`, "Error");
    }
  }
  /** Sesión vencida o sin permiso (401/440). Un tablero lanza muchas peticiones a la vez y todas
   *  fallan juntas: solo la primera avisa y manda al login; el resto no hace nada. */
  private SessionLost() {
    if (localStorage.getItem('isLogged') !== 'true') return;
    this.LogOut();
    this.alerts.Warning('Inicia sesión de nuevo', 'Sesión expirada', 5000);
  }
  LogOut() {
    if (shareTokenFromUrl()) return;
    localStorage.setItem("isLogged", "false")
    this.navCtrl.navigateRoot('/login');
  }
  /*******************************Authentication************************** */
  async AuthRequestDatabase(url: string, user: string, password: string) {
    await this.alerts.ShowLoading("Autenticando...");
    password = btoa(password)
    try {
      const options = {
        url: `${this.urlRender}/${url}`,
        headers: {
          'Content-Type': 'application/json'
        },
        data: {
          "email": user,
          "password": password
        }
      };
      const response: HttpResponse = await CapacitorHttp.post(options);
      //this.RequestStatusCode(response.status);
      return response.data;

    } catch (error: any) {
      console.log('Error (PG):', error);
      //await this.alerts.Error(`Error de conexión (PG): ${error.message || error}`);
      return null;
    } finally {
      await this.alerts.HideLoading();
    }
  }


  async GetRequestFusionOnceTime(endPoint: string, credentials: String) {
    this.offset = 0;
    let allItems: any[] = [];
    let totalResults = 0;
    let hasMore = true;
    let isFirstRequest = true;
    await this.alerts.ShowLoading();

    try {
      while (hasMore) {
        const url = this.offset === 0
          ? endPoint
          : `${endPoint}&offset=${this.offset}`;
        const options = {
          url: url,
          headers: {
            'Authorization': `Basic ${credentials}`,
            'Content-Type': 'application/json',
            'REST-framework-version': '4',
            'Accept-Language': 'en-US'
          },
        };

        const response: HttpResponse = await CapacitorHttp.get(options);

        //Arrojar alerta si existe error solo en la primera petición
        if (isFirstRequest) {
          this.RequestStatusCode(response.status);
          isFirstRequest = false;
        }

        const data: any = JSON.parse(response.data);
        totalResults = data.totalResults;

        console.log(`Offset ${this.offset}:`, data.hasMore);

        // Acumular los items de esta página
        if (data.items && Array.isArray(data.items)) {
          allItems = allItems.concat(data.items);
        }

        // Mostrar progreso basado en items ya obtenidos
        if (totalResults < 500) {
          await this.alerts.ShowLoading(`Procesando datos [${totalResults} / ${totalResults}]`);
        } else {
          await this.alerts.ShowLoading(`Procesando datos [${allItems.length} / ${totalResults}]`);
        }

        // Verificar si existen más datos e incrementar offset
        hasMore = data.hasMore || false;
        if (hasMore) {
          this.offset += 500;
        }
      }

      // Construir respuesta final con todos los datos acumulados
      const finalResponse = {
        items: allItems,
        totalResults: totalResults,
        count: allItems.length,
      };

      console.log(`Total de resultados: ${totalResults}`);
      return JSON.stringify(finalResponse);

    } catch (error: any) {
      console.log('Error:', error);
      await this.alerts.Error(`Error de conexión: ${error.message || error}`);
      return null;
    } finally {
      await this.alerts.HideLoading();
    }
  }

  getUrlRender() {
    return this.urlRender;
  }
  /** URL base del backend IoT actual (local o Render), p.ej. para armar URLs de imágenes. */
  getRenderBaseUrl(): string {
    return this.urlRender;
  }
  setUrlRender(remoteServer: boolean) {
    this.urlRender = remoteServer ? 'https://iot-services-rd-ww45.onrender.com/api' : 'http://localhost:3000/api';
  }
}
