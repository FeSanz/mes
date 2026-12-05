/**
 * Reduce una imagen elegida por el usuario para guardarla como data URL en la base de datos
 * (icono de dispositivo u organización). Baja el tamaño y la calidad hasta que quepa.
 *   maxSide   lado mayor en píxeles
 *   maxChars  largo máximo del data URL (el backend acepta hasta 200 000)
 */
export async function resizeImageFile(file: File, maxSide = 256, maxChars = 180000): Promise<string> {
  if (!file || !/^image\//.test(file.type)) throw new Error('El archivo no es una imagen');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('No se pudo leer la imagen'));
      i.src = url;
    });
    let side = maxSide;
    for (let attempt = 0; attempt < 6; attempt++) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      // PNG conserva transparencia (logos); si pesa mucho, WebP y luego JPEG con menos calidad
      for (const [type, q] of [['image/png', 1], ['image/webp', .85], ['image/jpeg', .8], ['image/jpeg', .6]] as [string, number][]) {
        const data = canvas.toDataURL(type, q);
        if (data.startsWith('data:' + type) && data.length <= maxChars) return data;
      }
      side = Math.round(side * .75);
    }
    throw new Error('La imagen es muy grande');
  } finally {
    URL.revokeObjectURL(url);
  }
}
