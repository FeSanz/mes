import { Injectable } from '@angular/core';
import { ApiService } from './api.service';

/** Imagen guardada en el backend (tabla mes_assets). En `parameters` solo se guarda la `key`. */
export interface StoredAsset { key: string; mime: string; size: number; }

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_DIMENSION = 1920;

/**
 * Subida y descarga de imágenes de widgets (Banner, Imagen).
 * - Comprime en el navegador a WebP (máx. 1920 px de lado) antes de subir; GIF se sube tal cual.
 * - URL pública: `<api>/assets/<key>` (funciona en <img src> sin token).
 */
@Injectable({ providedIn: 'root' })
export class AssetsService {
  constructor(private api: ApiService) { }

  url(key: string | null | undefined): string | null {
    return key ? `${this.api.getRenderBaseUrl()}/assets/${encodeURIComponent(key)}` : null;
  }

  async upload(file: File, organizationId: any): Promise<{ asset?: StoredAsset; error?: string }> {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return { error: 'Usa PNG, JPG, WebP o GIF' };
    let blob: Blob = file;
    let mime = file.type;
    if (file.type !== 'image/gif') {
      try {
        const compressed = await this.compress(file);
        if (compressed) { blob = compressed; mime = compressed.type; }
      } catch { /* si el navegador no puede comprimir, se sube el original */ }
    }
    if (blob.size > MAX_UPLOAD_BYTES) return { error: 'La imagen supera 2 MB' };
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

  private async compress(file: File): Promise<Blob | null> {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    for (const quality of [0.85, 0.7, 0.55]) {
      const out = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/webp', quality));
      if (out && out.type === 'image/webp' && out.size <= MAX_UPLOAD_BYTES) return out.size < file.size || file.size > MAX_UPLOAD_BYTES ? out : null;
    }
    return null;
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
