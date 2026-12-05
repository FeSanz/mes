/**
 * Captura del tablero como PNG o PDF (Fase 6). Las librerías se cargan solo al usarlas.
 * Elementos con la clase `no-export` se omiten de la captura.
 */
export interface Snapshot { dataUrl: string; width: number; height: number; }

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export async function captureElement(el: HTMLElement, background: string): Promise<Snapshot> {
  const { toPng } = await import('html-to-image');
  const width = el.scrollWidth;
  const height = el.scrollHeight;
  const dataUrl = await toPng(el, {
    width, height,
    pixelRatio: Math.min(2, Math.max(1, window.devicePixelRatio || 1)),
    style: { background },
    cacheBust: true,
    imagePlaceholder: BLANK,          // imágenes de otro origen que no se puedan leer (p. ej. mapas)
    filter: (node: any) => !(node?.classList?.contains?.('no-export')),
  });
  return { dataUrl, width, height };
}

export function downloadDataUrl(dataUrl: string, fileName: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadText(text: string, fileName: string, mime = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  downloadDataUrl(url, fileName);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** PNG → JPEG (el PDF pesa ~10 veces menos). */
function toJpeg(dataUrl: string, quality = 0.9): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/** PDF de una página del tamaño de la captura, con título opcional. */
export async function snapshotToPdf(snap: Snapshot, fileName: string, title?: string) {
  const { jsPDF } = await import('jspdf');
  const margin = 24;
  const header = title ? 30 : 0;
  const w = snap.width + margin * 2;
  const h = snap.height + margin * 2 + header;
  const pdf = new jsPDF({ orientation: w >= h ? 'landscape' : 'portrait', unit: 'pt', format: [w, h] });
  if (title) {
    pdf.setFontSize(16);
    pdf.text(title, margin, margin + 16);
  }
  pdf.addImage(await toJpeg(snap.dataUrl), 'JPEG', margin, margin + header, snap.width, snap.height);
  const url = URL.createObjectURL(pdf.output('blob'));
  downloadDataUrl(url, fileName);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
