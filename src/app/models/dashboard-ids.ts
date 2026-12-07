/**
 * Identificador público del tablero (2026-12-07): la dirección es /dashboard/<public_id> (p. ej. t3140989a1)
 * y ya no muestra el id de la BD. Por dentro la app sigue usando el id numérico; aquí se guarda la equivalencia.
 * Tres formas distintas a simple vista: número = id de la BD, t+9 = tablero, uuid = enlace compartido.
 */
const PUBLIC = /^t[0-9a-f]{9}$/;
const byNum = new Map<string, string>();
const byPub = new Map<string, string>();

export function isDashPublicId(v: any): boolean { return PUBLIC.test(String(v ?? '').toLowerCase()); }

/** Aprende equivalencias de filas del servidor ({ dashboard_group_id | id, public_id }). */
export function learnDashIds(rows: any[] | null | undefined) {
  for (const r of rows || []) {
    const num = r?.dashboard_group_id ?? r?.id, pub = r?.public_id;
    if (num === null || num === undefined || !isDashPublicId(pub)) continue;
    byNum.set(String(num), String(pub).toLowerCase());
    byPub.set(String(pub).toLowerCase(), String(num));
  }
}
export function dashPublicId(num: any): string | null { return byNum.get(String(num ?? '')) ?? null; }
/** Id numérico de lo que venga en la dirección (public_id conocido → número; lo demás se deja igual). */
export function dashNumericId(key: any): string | null {
  if (key === null || key === undefined) return null;
  return byPub.get(String(key).toLowerCase()) ?? String(key);
}
export function dashKnown(key: any): boolean {
  const k = String(key ?? '').toLowerCase();
  return byNum.has(k) || byPub.has(k);
}
/** Dirección del tablero: con su identificador público si ya se conoce. */
export function dashPath(num: any): string { return '/dashboard/' + (dashPublicId(num) ?? num); }
