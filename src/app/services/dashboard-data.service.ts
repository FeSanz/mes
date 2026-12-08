import { Injectable } from '@angular/core';
import { ApiService } from './api.service';
import { shareTokenFromUrl } from '../models/share-link';

/**
 * Carga de datos de widgets en lote.
 *
 * Los widgets piden datos como antes, pero en vez de una petición por widget, todas las que se
 * hacen en el mismo ciclo (p.ej. al abrir un dashboard) se agrupan en UNA llamada a
 * `POST dashboards/data`. Cada método devuelve la MISMA forma de respuesta que el endpoint viejo
 * equivalente, para que el código del widget no cambie.
 *
 * Carriles (2026-12-08): los últimos valores van en su propia petición y las series / mapas de calor en grupos de
 * HEAVY_CHUNK. Antes iba todo en una sola y los números (contador, métrica…) esperaban a la gráfica más lenta (~6 s).
 *
 * Red de seguridad: si la llamada batch falla (backend sin el endpoint, red, error) o un request
 * individual trae error (p.ej. sensor de otra organización), ese request se resuelve con el
 * endpoint viejo exactamente como antes. Interruptor: `localStorage.dashboardBatch = 'off'`.
 */

/** Puntos máximos por serie para gráficas (agrupa en el backend). null = sin agrupar. */
export const CHART_MAX_POINTS: number | null = 1000;

const CATALOG_TTL_MS = 60_000;
/** Series / mapas de calor por petición: cada widget se muestra en cuanto llega su grupo. */
const HEAVY_CHUNK = 4;

interface PendingRequest {
  key: string;
  body: any;                       // request para dashboards/data
  legacyUrl: string;               // endpoint viejo equivalente
  adapt: (item: any) => any;       // convierte el resultado batch a la forma vieja
  resolve: (value: any) => void;
  reject: (reason: any) => void;
}

@Injectable({ providedIn: 'root' })
export class DashboardDataService {
  private queue: PendingRequest[] = [];
  private flushTimer: any = null;
  private seq = 0;
  private batchUnavailable = false;
  private catalogCache = new Map<string, { at: number; promise: Promise<any> }>();

  constructor(private api: ApiService) { }

  /** Último valor de un sensor. Forma de `GET sensorData/:id`: `{ items: { sensor_name, data: [{value,time}] } }`. */
  latestOne(sensorId: any): Promise<any> {
    return this.enqueue(
      { kind: 'latest', sensors: [sensorId] },
      'sensorData/' + sensorId,
      (item) => {
        const row = item.items[0];
        return { existError: false, message: 'OK', totalResults: row ? 1 : 0,
          items: { sensor_name: row?.sensor_name ?? null, data: row ? [{ value: row.value, time: row.date_time }] : [] } };
      });
  }

  /** Último valor de varios sensores. Forma de `GET sensorsLatest`: `{ items: [{sensor_id,sensor_name,value,date_time}] }`. */
  latestMany(sensorIds: any[]): Promise<any> {
    return this.enqueue(
      { kind: 'latest', sensors: sensorIds },
      `sensorsLatest/?sensorIDs=${sensorIds.join(',')}`,
      (item) => ({ existError: false, message: 'OK', items: item.items, totalResults: item.items.length }));
  }

  /** Serie de tiempo. Forma de `GET sensorsData`: `{ items: [{sensor_id,sensor_name,data:[...]}] }`. */
  series(sensorIds: any[], start: string, end: string, opts: { maxPoints?: number | null; aggregation?: string } = {}): Promise<any> {
    const body: any = { kind: 'series', sensors: sensorIds, start, end };
    let legacyUrl = `sensorsData/?sensors=${sensorIds.join(',')}&start=${start}&end=${end}`;
    if (opts.maxPoints) { body.maxPoints = opts.maxPoints; legacyUrl += `&maxPoints=${opts.maxPoints}`; }
    // Agregación por bucket (avg por defecto en el backend). Solo aplica con maxPoints.
    if (opts.maxPoints && opts.aggregation) { body.aggregation = opts.aggregation; legacyUrl += `&aggregation=${opts.aggregation}`; }
    return this.enqueue(body, legacyUrl, (item) => ({
      errorsExistFlag: false, message: 'OK', totalSensors: item.items.length,
      // el endpoint viejo devuelve sensor_id como string
      items: item.items.map((s: any) => ({ ...s, sensor_id: String(s.sensor_id) }))
    }));
  }

  /** Heatmap día×hora. Forma de `GET sensorsDataHM`. */
  heatmap(sensorIds: any[], start: string, end: string, aggregation: string): Promise<any> {
    return this.enqueue(
      { kind: 'heatmap', sensors: sensorIds, start, end, aggregation },
      `sensorsDataHM/?sensors=${sensorIds.join(',')}&start=${start}&end=${end}&aggregation=${aggregation}`,
      (item) => ({ errorsExistFlag: false, message: 'OK',
        items: item.items.map((s: any) => ({ ...s, sensor_id: String(s.sensor_id) })) }));
  }

  /**
   * Catálogo máquinas+sensores de una organización (`machinesAndSensorsByOrganizations`), en caché 60 s.
   * Evita repetir la petición en la página y en cada modal de edición de widget.
   */
  catalog(organizationId: any, show: boolean = true): Promise<any> {
    const key = String(organizationId);
    const hit = this.catalogCache.get(key);
    if (hit && Date.now() - hit.at < CATALOG_TTL_MS) return hit.promise.then(r => this.clone(r));
    const promise = this.api.GetRequestRender('machinesAndSensorsByOrganizations?organizations=' + organizationId, show)
      .then((r: any) => {
        if (!r || r.errorsExistFlag || !Array.isArray(r.items)) this.catalogCache.delete(key); // no cachear errores
        return r;
      })
      .catch((e) => { this.catalogCache.delete(key); throw e; });
    this.catalogCache.set(key, { at: Date.now(), promise });
    return promise.then(r => this.clone(r));
  }

  /** Invalida el catálogo (p.ej. tras dar de alta máquinas o sensores). */
  invalidateCatalog(organizationId?: any) {
    if (organizationId === undefined) this.catalogCache.clear();
    else this.catalogCache.delete(String(organizationId));
  }

  // ---------------------------------------------------------------- internos

  private enqueue(body: any, legacyUrl: string, adapt: (item: any) => any): Promise<any> {
    if (!shareTokenFromUrl() && (this.batchUnavailable || localStorage.getItem('dashboardBatch') === 'off')) {
      return this.api.GetRequestRender(legacyUrl, false);
    }
    return new Promise((resolve, reject) => {
      const key = 'r' + (++this.seq);
      this.queue.push({ key, body: { key, ...body }, legacyUrl, adapt, resolve, reject });
      if (!this.flushTimer) this.flushTimer = setTimeout(() => this.flush(), 0);
    });
  }

  private flush() {
    this.flushTimer = null;
    const all = this.queue.splice(0);
    if (!all.length) return;
    const latest = all.filter(p => p.body.kind === 'latest');
    const heavy = all.filter(p => p.body.kind !== 'latest');
    for (let i = 0; i < latest.length; i += 100) this.send(latest.slice(i, i + 100)); // límite del backend
    for (let i = 0; i < heavy.length; i += HEAVY_CHUNK) this.send(heavy.slice(i, i + HEAVY_CHUNK));
  }

  private async send(batch: PendingRequest[]) {
    let results: any = null;
    // Enlace compartido: los datos salen del endpoint público, limitado a los sensores de ese tablero
    const share = shareTokenFromUrl();
    const response = await this.api.PostRequestRenderQuiet(share ? 'public/dashboards/' + share + '/data' : 'dashboards/data', { requests: batch.map(p => p.body) });
    if (response && response.status === 200 && response.data?.errorsExistFlag === false && response.data.items) {
      results = response.data.items;
    } else {
      console.warn('[DashboardData] batch no disponible, usando endpoints individuales', response?.status);
      // Backend sin el endpoint: no reintentar en esta sesión.
      if (response?.status === 404 && !share) this.batchUnavailable = true;
    }

    for (const p of batch) {
      const item = results?.[p.key];
      if (item && !item.error) {
        try { p.resolve(p.adapt(item)); continue; } catch (e) { console.warn('[DashboardData] adaptación falló', e); }
      }
      if (share) { p.reject(new Error(item?.error || 'Sin acceso')); continue; }
      // Fallback: exactamente la petición que el widget hacía antes.
      this.api.GetRequestRender(p.legacyUrl, false).then(p.resolve, p.reject);
    }
  }

  private clone<T>(value: T): T {
    try { return structuredClone(value); } catch { return JSON.parse(JSON.stringify(value)); }
  }
}
