/**
 * Captura del tablero como PNG o PDF (Fase 6). Las librerías se cargan solo al usarlas.
 * Elementos con la clase `no-export` se omiten de la captura.
 */
export interface Snapshot { dataUrl: string; width: number; height: number; canvas?: HTMLCanvasElement; }

/** Overlays cerrados (calendarios de las gráficas, menús): no se ven y clonarlos tardaba segundos. */
const OVERLAYS = new Set(['ION-MODAL', 'ION-POPOVER', 'ION-ACTION-SHEET', 'ION-ALERT', 'ION-DATETIME']);
const keepNode = (node: any) => !(node?.classList?.contains?.('no-export')) && !OVERLAYS.has(node?.tagName);

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** Propiedades de presentación que un SVG suele recibir por CSS (clases, variables, currentColor). */
const SVG_PROPS = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-dashoffset',
  'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'opacity', 'color', 'visibility', 'display', 'paint-order', 'vector-effect',
  'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'dominant-baseline', 'text-decoration-line',
  'stop-color', 'stop-opacity', 'filter', 'mix-blend-mode'];

/**
 * html-to-image copia cada `<svg>` tal cual, sin los estilos calculados de lo que lleva dentro: lo que venía de
 * una hoja de estilos (color del texto, `fill: none` de las tuberías, alineación) se perdía en la imagen.
 * Aquí se fijan en línea antes de capturar; la función devuelta los quita.
 */
function inlineSvgStyles(root: HTMLElement): () => void {
  const added: { el: SVGElement; props: string[] }[] = [];
  root.querySelectorAll<SVGElement>('svg *').forEach(el => {
    if (!(el instanceof SVGElement) || !el.style) return;
    const cs = getComputedStyle(el);
    const props: string[] = [];
    for (const p of SVG_PROPS) {
      if (el.style.getPropertyValue(p)) continue;        // ya venía en línea (enlaces de Angular): no se toca
      const v = cs.getPropertyValue(p);
      if (!v) continue;
      el.style.setProperty(p, v);
      props.push(p);
    }
    if (props.length) added.push({ el, props });
  });
  return () => added.forEach(a => a.props.forEach(p => a.el.style.removeProperty(p)));
}

/**
 * La captura pasa por XML: un atributo HTML con «:» y sin espacio de nombres (ApexCharts pone `data:collapsed`
 * en la leyenda) lo invalida y no sale ninguna imagen. Se quitan mientras dura la captura.
 */
function stripColonAttrs(root: HTMLElement): () => void {
  const removed: { el: Element; name: string; value: string }[] = [];
  root.querySelectorAll('*').forEach(el => {
    if (!(el instanceof HTMLElement)) return;
    for (const a of Array.from(el.attributes)) {
      if (a.name.includes(':') && !a.namespaceURI) { removed.push({ el, name: a.name, value: a.value }); el.removeAttribute(a.name); }
    }
  });
  return () => removed.forEach(r => r.el.setAttribute(r.name, r.value));
}

export async function captureElement(el: HTMLElement, background: string): Promise<Snapshot> {
  const { toPng } = await import('html-to-image');
  const restoreStyles = inlineSvgStyles(el);
  const restoreAttrs = stripColonAttrs(el);
  try {
    return await capture(el, background, toPng);
  } finally {
    restoreAttrs();
    restoreStyles();
  }
}

async function capture(el: HTMLElement, background: string, toPng: typeof import('html-to-image').toPng): Promise<Snapshot> {
  const width = el.scrollWidth;
  const height = el.scrollHeight;
  const dataUrl = await toPng(el, {
    width, height,
    pixelRatio: Math.min(2, Math.max(1, window.devicePixelRatio || 1)),
    style: { background },
    cacheBust: true,
    imagePlaceholder: BLANK,          // imágenes de otro origen que no se puedan leer (p. ej. mapas)
    filter: keepNode,
  });
  return { dataUrl, width, height };
}

/** Límite del lienzo (navegadores móviles fallan arriba de ~16k px por lado o ~100 M px). */
const MAX_SIDE = 16000, MAX_AREA = 100e6;
const nextFrame = () => new Promise<void>(r => setTimeout(r, 0));

/**
 * Captura por partes: cada bloque (widget o encabezado de sección) se dibuja por separado en un lienzo y
 * entre uno y otro se cede el hilo, así la página no se congela y se puede mostrar el avance.
 * Las posiciones se leen todas al inicio. Un bloque que falle se deja en blanco en vez de cancelar todo.
 */
export async function captureBlocks(blocks: HTMLElement[], background: string, onProgress?: (done: number, total: number) => void): Promise<Snapshot> {
  const { toCanvas, getFontEmbedCSS } = await import('html-to-image');
  const items = blocks.map(el => ({ el, r: el.getBoundingClientRect() })).filter(b => b.r.width > 0 && b.r.height > 0);
  if (!items.length) throw new Error('Nada que capturar');
  const pad = 12;
  const left = Math.min(...items.map(b => b.r.left)) - pad, top = Math.min(...items.map(b => b.r.top)) - pad;
  const width = Math.ceil(Math.max(...items.map(b => b.r.right)) - left + pad);
  const height = Math.ceil(Math.max(...items.map(b => b.r.bottom)) - top + pad);
  let ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  ratio = Math.min(ratio, MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_AREA / (width * height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  onProgress?.(0, items.length);
  // Las fuentes se incrustan una vez para todos (por bloque era lo más lento).
  const fontEmbedCSS = await getFontEmbedCSS(items[0].el).catch(() => '');
  for (let i = 0; i < items.length; i++) {
    const { el, r } = items[i];
    const restoreStyles = inlineSvgStyles(el);
    const restoreAttrs = stripColonAttrs(el);
    try {
      const c = await toCanvas(el, {
        width: r.width, height: r.height, pixelRatio: ratio,
        imagePlaceholder: BLANK, fontEmbedCSS,
        filter: keepNode,
      });
      ctx.drawImage(c, Math.round((r.left - left) * ratio), Math.round((r.top - top) * ratio), Math.round(r.width * ratio), Math.round(r.height * ratio));
    } catch (e) {
      console.warn('[export] bloque omitido', e);
    } finally {
      restoreAttrs();
      restoreStyles();
    }
    onProgress?.(i + 1, items.length);
    await nextFrame();
  }
  await nextFrame();
  return { dataUrl: '', width, height, canvas };
}

/** PNG del lienzo como archivo (Blob, no data URL: más ligero en tableros grandes). */
export function downloadCanvas(canvas: HTMLCanvasElement, fileName: string): Promise<void> {
  return new Promise((resolve, reject) => canvas.toBlob(b => {
    if (!b) return reject(new Error('Sin imagen'));
    const url = URL.createObjectURL(b);
    downloadDataUrl(url, fileName);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    resolve();
  }, 'image/png'));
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
  const jpeg = snap.canvas ? snap.canvas.toDataURL('image/jpeg', 0.9) : await toJpeg(snap.dataUrl);
  pdf.addImage(jpeg, 'JPEG', margin, margin + header, snap.width, snap.height);
  const url = URL.createObjectURL(pdf.output('blob'));
  downloadDataUrl(url, fileName);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
