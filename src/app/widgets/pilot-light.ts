/**
 * Colores del "Piloto realista" del On/Off: lente de vidrio sobre un aro metálico.
 * Encendido: centro claro → color → borde más oscuro, con resplandor alrededor.
 * Apagado: la misma lente de color pero oscura y opaca (como un piloto real sin luz), sin resplandor.
 * Todo como colores hex (atributos SVG), así la captura PNG/PDF sale igual que en pantalla.
 */

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

function toRgb(hex: string): [number, number, number] | null {
  const m = HEX.exec(String(hex ?? '').trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1];
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

const toHex = (rgb: number[]) => '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

/** Mezcla `a` hacia `b` (t = 0 → a, t = 1 → b). Colores inválidos → gris. */
export function mixHex(a: string, b: string, t: number): string {
  const x = toRgb(a) || [154, 160, 166];
  const y = toRgb(b) || [0, 0, 0];
  const k = Math.min(1, Math.max(0, t));
  return toHex(x.map((v, i) => v + (y[i] - v) * k));
}

export interface PilotColors {
  /** Centro de la lente (punto más brillante). */
  core: string;
  /** Color principal de la lente. */
  mid: string;
  /** Borde de la lente (más oscuro, da volumen). */
  edge: string;
  /** Resplandor exterior; null = sin resplandor. */
  glow: string | null;
  /** Opacidad del reflejo superior (el vidrio apagado refleja menos). */
  highlight: number;
}

export function pilotColors(color: string, on: boolean): PilotColors {
  const base = toRgb(color) ? (color.startsWith('#') ? color : '#' + color) : '#22c55e';
  if (on) {
    return { core: mixHex(base, '#ffffff', 0.65), mid: base, edge: mixHex(base, '#000000', 0.45), glow: base, highlight: 0.55 };
  }
  return { core: mixHex(base, '#000000', 0.55), mid: mixHex(base, '#000000', 0.72), edge: mixHex(base, '#000000', 0.86), glow: null, highlight: 0.28 };
}
