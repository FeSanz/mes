/**
 * Identidad de esta pestaña para los avisos de «algo cambió» (2026-12-04).
 * El backend (middleware/changeNotifier.js) avisa por WebSocket a los demás clientes cuando alguien guarda
 * configuración; con estas cabeceras sabe quién lo hizo (para no avisarle a él) y qué tablero tenía abierto.
 */
export const CLIENT_ID: string = (() => {
  try { return crypto.randomUUID(); } catch { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
})();

let scope: string | null = null;
/** El tablero (grupo) que se está viendo; null al salir. */
export function setChangeScope(value: string | number | null | undefined) {
  scope = value === null || value === undefined || value === '' ? null : String(value);
}
export function getChangeScope(): string | null { return scope; }

export function currentCompanyId(): string | null {
  try { const id = JSON.parse(localStorage.getItem('userData') || '{}')?.Company?.CompanyId; return id == null ? null : String(id); }
  catch { return null; }
}

/** Cabeceras que acompañan a las peticiones al backend IoT. */
export function changeHeaders(): Record<string, string> {
  const h: Record<string, string> = { 'X-Client-Id': CLIENT_ID };
  const company = currentCompanyId();
  if (company) h['X-Change-Company'] = company;
  if (scope) h['X-Change-Scope'] = scope;
  return h;
}
