/** Utilidades comunes de los widgets de contenido. */

/** Solo enlaces http(s) o rutas internas ("/monitoring/3"); cualquier otro esquema (javascript:, data:) se descarta. */
export function safeLink(value: any): string | null {
  const s = String(value ?? '').trim();
  if (!s) return null;
  if (/^\/(?!\/)/.test(s)) return s;
  return /^https?:\/\/[^\s]+$/i.test(s) ? s : null;
}

/** Color hexadecimal válido o el valor por defecto (evita inyectar CSS arbitrario en style). */
export function safeColor(value: any, fallback: string): string {
  const s = String(value ?? '').trim();
  return /^#[0-9a-f]{3,8}$/i.test(s) ? s : fallback;
}

export function clampNum(value: any, min: number, max: number, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
