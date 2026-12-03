import { NgZone } from '@angular/core';

/**
 * Observa el tamaño de un elemento fuera de la zona de Angular y avisa solo cuando cambia
 * (redondeado a px). Lo usan los widgets que ajustan tipografía y elementos visibles al tamaño
 * de su celda (On/Off, Contador). Devuelve la función para dejar de observar.
 */
export function observeSize(el: Element, zone: NgZone, cb: (w: number, h: number) => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => { };
  let lastW = -1, lastH = -1;
  let ro: ResizeObserver | null = null;
  zone.runOutsideAngular(() => {
    ro = new ResizeObserver(entries => {
      const r = entries[0]?.contentRect;
      if (!r) return;
      const w = Math.round(r.width), h = Math.round(r.height);
      if (w === lastW && h === lastH) return;
      lastW = w; lastH = h;
      cb(w, h);
    });
    ro.observe(el);
  });
  return () => ro?.disconnect();
}
