/**
 * Widgets de control (Interruptor, Botón, Deslizador): reglas sin Angular (pruebas en control-logic.spec.ts).
 * El servidor repite las mismas validaciones (iot-services-rd/services/iot/control.js): aquí solo evitan
 * enviar algo que de todos modos sería rechazado y deciden qué mostrar.
 */

/** `input` (2026-12-05) = «Entrada de valor»: el operador escribe un número (consigna, conteo, parámetro) y lo envía. */
export type ControlType = 'switch' | 'button' | 'slider' | 'input';
export const CONTROL_TYPES: ControlType[] = ['switch', 'button', 'slider', 'input'];
/** Sin límites escritos, la entrada acepta cualquier número razonable. */
export const INPUT_LIMIT = 1e12;

/** Segundos que se espera a que el equipo confirme (publicando su nuevo estado como lectura). */
export const CONFIRM_TIMEOUT_MS = 10000;

const num = (v: any, def: number): number => {
  const n = Number(v);
  return v === '' || v === null || v === undefined || !Number.isFinite(n) ? def : n;
};

export interface ControlConfig {
  type: ControlType;
  onValue: number;
  offValue: number;
  sendValue: number;
  min: number;
  max: number;
  step: number;
  confirm: boolean;
  operators: boolean;
}

export function readControl(p: Record<string, any>): ControlConfig {
  const type = (CONTROL_TYPES.includes(p?.['widgetType']) ? p['widgetType'] : 'switch') as ControlType;
  const min = num(p?.['min'], type === 'input' ? -INPUT_LIMIT : 0);
  const max = num(p?.['max'], type === 'input' ? INPUT_LIMIT : 100);
  return {
    type,
    onValue: num(p?.['onValue'], 1),
    offValue: num(p?.['offValue'], 0),
    sendValue: num(p?.['sendValue'], 1),
    min: Math.min(min, max),
    max: Math.max(min, max),
    step: Math.max(0, num(p?.['step'], type === 'input' ? 0 : 1)),
    // Interruptor y botón confirman por defecto; el deslizador no
    confirm: p?.['confirm'] ? p['confirm'] === 'Y' : type !== 'slider' && type !== 'input',
    operators: p?.['operators'] === 'Y',
  };
}

/**
 * Con rol nuevo (`controlLevel`): Control en Editar opera siempre; en Ver, solo con "Permitir a operadores".
 * Sin rol nuevo: Admin/SuperAdmin siempre; Visualizador/Andon solo con "Permitir a operadores". Igual que el backend.
 */
export function canOperate(role: string, cfg: ControlConfig, controlLevel?: string | null): boolean {
  if (controlLevel) return controlLevel === 'edit' || controlLevel === 'admin' || (controlLevel === 'view' && cfg.operators);
  if (role === 'Admin' || role === 'SuperAdmin') return true;
  return (role === 'Viewer' || role === 'Andon') && cfg.operators;
}

/** Ajusta un valor del deslizador al rango y al paso. */
export function snap(value: number, cfg: ControlConfig): number {
  const v = Math.min(cfg.max, Math.max(cfg.min, Number(value) || 0));
  if (!(cfg.step > 0)) return v;
  const k = Math.round((v - cfg.min) / cfg.step);
  const out = cfg.min + k * cfg.step;
  const decimals = (String(cfg.step).split('.')[1] || '').length;
  return Number(Math.min(cfg.max, out).toFixed(decimals));
}

export function valueAllowed(value: number, cfg: ControlConfig): boolean {
  if (!Number.isFinite(Number(value))) return false;
  if (cfg.type === 'switch') return value === cfg.onValue || value === cfg.offValue;
  if (cfg.type === 'button') return value === cfg.sendValue;
  return value >= cfg.min && value <= cfg.max && snap(value, cfg) === value;
}

/** Estado del interruptor según la última lectura (null = sin lectura). */
export function isOn(reading: number | null, cfg: ControlConfig): boolean | null {
  if (reading === null || !Number.isFinite(reading)) return null;
  if (reading === cfg.onValue) return true;
  if (reading === cfg.offValue) return false;
  // Valor intermedio: más cerca de encendido que de apagado
  return Math.abs(reading - cfg.onValue) < Math.abs(reading - cfg.offValue);
}

/** Valor que manda el interruptor al tocarlo. */
export function nextSwitchValue(reading: number | null, cfg: ControlConfig): number {
  return isOn(reading, cfg) ? cfg.offValue : cfg.onValue;
}

/** Posición 0–100 % del valor en el deslizador. */
export function percent(value: number | null, cfg: ControlConfig): number {
  if (value === null || cfg.max === cfg.min) return 0;
  return Math.min(100, Math.max(0, ((value - cfg.min) / (cfg.max - cfg.min)) * 100));
}

export type SendState = 'idle' | 'sending' | 'waiting' | 'confirmed' | 'timeout' | 'error';

/** ¿La lectura recibida confirma el valor enviado? */
export function confirms(reading: number, sent: number): boolean {
  return Number.isFinite(reading) && Math.abs(reading - sent) < 1e-9;
}
