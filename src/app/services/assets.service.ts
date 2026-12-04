import { Injectable } from '@angular/core';
import { ApiService } from './api.service';

/** Imagen guardada en el backend (tabla mes_assets). En `parameters` solo se guarda la `key`. */
export interface StoredAsset { key: string; mime: string; size: number; }

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_DIMENSION = 1920;
/** Peso buscado al comprimir (2026-12-04): se baja calidad y luego tamaño hasta quedar debajo. */
const TARGET_BYTES = 700 * 1024;

/** Recorte en píxeles de la imagen original. */
export interface CropRect { x: number; y: number; w: number; h: number; }

/**
 * Subida y descarga de imágenes de widgets (Banner, Imagen).
 * - Comprime en el navegador a WebP (máx. 1920 px de lado, ~700 KB) antes de subir; recorte opcional.
 *   GIF se sube tal cual si pesa ≤ 2 MB y no se recorta (si no, se convierte a WebP fijo).
 * - URL pública: `<api>/assets/<key>` (funciona en <img src> sin token).
 */
@Injectable({ providedIn: 'root' })
export class AssetsService {
  constructor(private api: ApiService) { }

  url(key: string | null | undefined): string | null {
    return key ? `${this.api.getRenderBaseUrl()}/assets/${encodeURIComponent(key)}` : null;
  }

  async upload(file: File, organizationId: any, crop?: CropRect | null): Promise<{ asset?: StoredAsset; error?: string }> {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return { error: 'Usa PNG, JPG, WebP o GIF' };
    let blob: Blob = file;
    let mime = file.type;
    const keepGif = file.type === 'image/gif' && !crop && file.size <= MAX_UPLOAD_BYTES;
    if (!keepGif) {
      try {
        const compressed = await this.compress(file, crop);
        if (compressed) { blob = compressed; mime = compressed.type; }
      } catch { /* si el navegador no puede comprimir, se sube el original */ }
    }
    if (blob.size > MAX_UPLOAD_BYTES) return { error: 'La imagen supera 2 MB aun reducida' };
    const data = await this.toBase64(blob);
    const res = await this.api.PostRequestRenderQuiet('assets', { organization_id: organizationId, name: file.name, mime, data });
    if (res && res.status >= 200 && res.status < 300 && res.data?.asset?.key) return { asset: res.data.asset };
    return { error: res?.data?.message || 'No se pudo subir la imagen' };
  }

  /** Descarga la imagen al equipo (export). */
  async download(key: string, fileName = 'imagen'): Promise<boolean> {
    const url = this.url(key);
    if (!url) return false;
    try {
      const res = await fetch(url);
      if (!res.ok) return false;
      const blob = await res.blob();
      const ext = (blob.type.split('/')[1] || 'img').replace('jpeg', 'jpg');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${fileName.replace(/[^\w\-]+/g, '_') || 'imagen'}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Recorta (opcional) y comprime a WebP: baja la calidad (0.85 → 0.6) y, si aún pesa más de ~700 KB,
   * el tamaño (1920 → 1600 → 1280 → 1024 px). Devuelve null si el original ya era más ligero y no hubo recorte.
   */
  async compress(file: Blob, crop?: CropRect | null): Promise<Blob | null> {
    const bitmap = await createImageBitmap(file);
    const src = crop && crop.w >= 1 && crop.h >= 1
      ? { x: Math.max(0, crop.x), y: Math.max(0, crop.y), w: Math.min(crop.w, bitmap.width), h: Math.min(crop.h, bitmap.height) }
      : { x: 0, y: 0, w: bitmap.width, h: bitmap.height };
    let best: Blob | null = null;
    try {
      for (const dim of [MAX_DIMENSION, 1600, 1280, 1024]) {
        const scale = Math.min(1, dim / Math.max(src.w, src.h));
        const w = Math.max(1, Math.round(src.w * scale)), h = Math.max(1, Math.round(src.h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, src.x, src.y, src.w, src.h, 0, 0, w, h);
        for (const quality of [0.85, 0.72, 0.6]) {
          const out = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/webp', quality));
          if (!out || out.type !== 'image/webp') return null;
          if (!best || out.size < best.size) best = out;
          if (out.size <= TARGET_BYTES) break;
        }
        if (best && best.size <= TARGET_BYTES) break;
      }
    } finally {
      bitmap.close?.();
    }
    if (!best) return null;
    return crop || best.size < file.size || file.size > MAX_UPLOAD_BYTES ? best : null;
  }

  private toBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).replace(/^data:[^;]+;base64,/, ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
}
