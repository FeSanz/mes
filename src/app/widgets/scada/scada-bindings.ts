/**
 * Reglas del SCADA (2026-12-04): de los últimos valores de los sensores al estado que se dibuja.
 * Puro, con pruebas en scada-bindings.spec.ts.
 */
import { ScadaLink, ScadaModel, ScadaNode, ScadaRange, ScadaThreshold } from './scada-model';

export type ScadaValues = Record<string, number>;

export interface NodeState {
  /** Nivel 0–1 (tanque) o null sin sensor. */
  level: number | null;
  /** Encendido (bomba, motor, LED). null = sin sensor. */
  run: boolean | null;
  /** 0–1 (motor): duración del giro. */
  speed: number | null;
  /** Válvula abierta. */
  open: boolean | null;
  /** Número a mostrar (ya redondeado) o null. */
  value: number | null;
  text: string;
  alarm: boolean;
}

export interface LinkState {
  /** 0–1: velocidad del flujo; 0 = quieto. */
  flow: number;
  /** Segundos por ciclo de la animación (0 = sin animar). */
  dur: number;
}

const has = (b: any) => !!b && b.sensor_id !== undefined && b.sensor_id !== null && b.sensor_id !== '';
const read = (vals: ScadaValues, b: any): number | null => {
  if (!has(b)) return null;
  const v = vals[String(b.sensor_id)];
  return Number.isFinite(v) ? v : null;
};

/** Fracción 0–1 entre min y max (por defecto 0–100). */
export function rangeRatio(v: number | null, r: Partial<ScadaRange> | undefined): number | null {
  if (v === null) return null;
  const min = Number.isFinite(Number(r?.min)) && r?.min !== null ? Number(r!.min) : 0;
  const max = Number.isFinite(Number(r?.max)) && r?.max !== null ? Number(r!.max) : 100;
  if (max === min) return v >= max ? 1 : 0;
  return Math.max(0, Math.min(1, (v - min) / (max - min)));
}

/** Encendido: mayor que `above` (por defecto 0). Con `below`, menor que `below`. */
export function onState(v: number | null, t: Partial<ScadaThreshold> | undefined): boolean | null {
  if (v === null) return null;
  if (t && Number.isFinite(Number(t.below)) && t.below !== null && (t.above === undefined || t.above === null)) return v < Number(t.below);
  const above = Number.isFinite(Number(t?.above)) && t?.above !== null ? Number(t!.above) : 0;
  return v > above;
}

/** Alarma: fuera de los límites que tenga (`above` y/o `below`). Sin límites, nunca. */
export function alarmState(v: number | null, t: Partial<ScadaThreshold> | undefined): boolean {
  if (v === null || !t) return false;
  const hasAbove = Number.isFinite(Number(t.above)) && t.above !== null && (t.above as any) !== '';
  const hasBelow = Number.isFinite(Number(t.below)) && t.below !== null && (t.below as any) !== '';
  return (hasAbove && v > Number(t.above)) || (hasBelow && v < Number(t.below));
}

export function formatValue(v: number | null, decimals = 1, unit = ''): string {
  if (v === null) return '—' + (unit ? ' ' + unit : '');
  const d = Math.max(0, Math.min(4, Math.round(Number(decimals) || 0)));
  const s = v.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d });
  return unit ? `${s} ${unit}` : s;
}

export function nodeState(n: ScadaNode, vals: ScadaValues): NodeState {
  const b = n.bind || {};
  const vb = b.value;
  const value = read(vals, vb);
  const decimals = vb?.decimals ?? 1;
  return {
    level: rangeRatio(read(vals, b.level), b.level),
    run: onState(read(vals, b.run), b.run),
    speed: rangeRatio(read(vals, b.speed), b.speed),
    open: onState(read(vals, b.open), b.open),
    value,
    text: formatValue(value, decimals, vb?.unit || ''),
    alarm: alarmState(read(vals, b.alarm), b.alarm),
  };
}

/** Flujo de una tubería: con sensor, proporcional al valor (0 si no pasa `above`); sin sensor, `always`. */
export function linkState(l: ScadaLink, vals: ScadaValues): LinkState {
  const f = l.bind?.flow;
  let flow = 0;
  if (has(f)) {
    const v = read(vals, f);
    const above = Number.isFinite(Number(f!.above)) && f!.above !== null ? Number(f!.above) : 0;
    flow = v === null || v <= above ? 0 : Math.max(0.15, rangeRatio(v, f) ?? 0);
  } else if (l.always) flow = 0.6;
  return { flow, dur: flow > 0 ? flowDuration(flow) : 0 };
}

/** Más flujo, ciclo más corto: de 2.4 s (lento) a 0.4 s. */
export const flowDuration = (flow: number) => Math.round((2.4 - 2 * Math.max(0, Math.min(1, flow))) * 100) / 100;
/** Giro del motor/bomba: de 3 s a 0.5 s por vuelta. */
export const spinDuration = (speed: number | null) => Math.round((3 - 2.5 * Math.max(0, Math.min(1, speed ?? 0.6))) * 100) / 100;

/** Estado de demostración (editor): todo encendido, nivel a medias. */
export function demoState(n: ScadaNode): NodeState {
  return { level: 0.6, run: true, speed: 0.6, open: true, value: null, text: formatValue(null, 0, n.bind?.value?.unit || ''), alarm: false };
}

export function computeStates(m: ScadaModel, vals: ScadaValues, demo = false) {
  const nodes: Record<string, NodeState> = {};
  const links: Record<string, LinkState> = {};
  for (const n of m.nodes) nodes[n.id] = demo ? demoState(n) : nodeState(n, vals);
  for (const l of m.links) links[l.id] = demo ? { flow: 0.6, dur: flowDuration(0.6) } : linkState(l, vals);
  return { nodes, links };
}
