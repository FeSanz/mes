/**
 * Modelo del widget SCADA (2026-12-04): diagrama guardado en `parameters.scada`.
 * Funciones puras (sin Angular) para normalizar, ubicar puertos y trazar tuberías.
 */
import { SCADA_SYMBOLS, ScadaKind, ScadaPortDir, symbolDef } from './scada-symbols';

export interface ScadaRange { sensor_id: any; min?: number; max?: number; }
export interface ScadaThreshold { sensor_id: any; above?: number; below?: number; }
export interface ScadaValueBind { sensor_id: any; decimals?: number; unit?: string; }

export interface ScadaNodeBind {
  level?: ScadaRange;      // tanque: 0–1 entre min y max
  run?: ScadaThreshold;    // bomba / motor / LED: encendido si pasa el umbral
  speed?: ScadaRange;      // motor: velocidad de giro
  open?: ScadaThreshold;   // válvula: abierta si pasa el umbral
  value?: ScadaValueBind;  // valor: número con unidad
  alarm?: ScadaThreshold;  // cualquiera: parpadeo rojo
}

export interface ScadaNode {
  id: string;
  kind: ScadaKind;
  x: number; y: number; w: number; h: number;
  rot: number;             // 0 | 90 | 180 | 270
  flip?: boolean;          // espejo horizontal (antes del giro)
  look?: 'plain' | 'chip'; // solo «Valor»: sin valor = tarjeta
  label?: string;
  color?: string;          // color de acento (líquido, encendido...)
  bind?: ScadaNodeBind;
}

/** Tipo de tubería: tubo (por defecto), línea delgada, señal (punteada) o ducto (ancho y hueco). */
export type ScadaLinkStyle = 'line' | 'signal' | 'duct';
export const LINK_STYLES: { id: '' | ScadaLinkStyle; label: string }[] = [
  { id: '', label: 'Tubo' }, { id: 'line', label: 'Línea' }, { id: 'signal', label: 'Señal' }, { id: 'duct', label: 'Ducto' },
];

export interface ScadaLink {
  id: string;
  from: [string, string];  // [nodo, puerto]
  to: [string, string];
  color?: string;
  width?: number;          // grosor del tubo
  style?: ScadaLinkStyle;  // sin valor = tubo
  always?: boolean;        // flujo animado sin sensor
  bind?: { flow?: ScadaRange & { above?: number } };
}

export interface ScadaModel {
  version: 1;
  view: { w: number; h: number; grid: number };
  /** Plantilla de estilo (scada-themes.ts); sin valor = como el tablero. */
  theme?: string;
  nodes: ScadaNode[];
  links: ScadaLink[];
}

export type Pt = [number, number];

const num = (v: any, d: number) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : d);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function emptyScada(): ScadaModel {
  return { version: 1, view: { w: 1000, h: 560, grid: 10 }, nodes: [], links: [] };
}

/** Lee lo guardado (o JSON de Avanzado) y lo deja válido: descarta nodos de tipo desconocido y tuberías sueltas. */
export function normalizeScada(raw: any): ScadaModel {
  let src = raw;
  if (typeof src === 'string') { try { src = JSON.parse(src); } catch { src = null; } }
  const out = emptyScada();
  if (!src || typeof src !== 'object') return out;
  const v = src.view || {};
  out.view = { w: clamp(num(v.w, 1000), 200, 4000), h: clamp(num(v.h, 560), 120, 4000), grid: clamp(num(v.grid, 10), 2, 100) };
  if (typeof src.theme === 'string' && /^[a-z0-9-]{1,30}$/.test(src.theme)) out.theme = src.theme;
  const ids = new Set<string>();
  for (const n of Array.isArray(src.nodes) ? src.nodes : []) {
    const def = SCADA_SYMBOLS.find(s => s.kind === n?.kind);
    if (!def || !n.id || ids.has(String(n.id))) continue;
    ids.add(String(n.id));
    out.nodes.push({
      id: String(n.id), kind: def.kind,
      x: num(n.x, 0), y: num(n.y, 0),
      w: Math.max(10, num(n.w, def.w)), h: Math.max(10, num(n.h, def.h)),
      rot: ((Math.round(num(n.rot, 0) / 90) * 90) % 360 + 360) % 360,
      ...(n.flip ? { flip: true } : {}),
      ...(def.kind === 'value' && (n.look === 'plain' || n.look === 'chip') ? { look: n.look } : {}),
      ...(n.label ? { label: String(n.label) } : {}),
      ...(n.color ? { color: String(n.color) } : {}),
      ...(n.bind && typeof n.bind === 'object' ? { bind: n.bind } : {}),
    });
  }
  const lids = new Set<string>();
  for (const l of Array.isArray(src.links) ? src.links : []) {
    if (!l?.id || lids.has(String(l.id)) || !Array.isArray(l.from) || !Array.isArray(l.to)) continue;
    const a = out.nodes.find(n => n.id === String(l.from[0])), b = out.nodes.find(n => n.id === String(l.to[0]));
    if (!a || !b || !symbolDef(a.kind).ports.some(p => p.id === l.from[1]) || !symbolDef(b.kind).ports.some(p => p.id === l.to[1])) continue;
    lids.add(String(l.id));
    out.links.push({
      id: String(l.id), from: [a.id, String(l.from[1])], to: [b.id, String(l.to[1])],
      ...(l.color ? { color: String(l.color) } : {}),
      ...(l.width ? { width: clamp(num(l.width, 10), 4, 30) } : {}),
      ...(['line', 'signal', 'duct'].includes(l.style) ? { style: l.style } : {}),
      ...(l.always ? { always: true } : {}),
      ...(l.bind && typeof l.bind === 'object' ? { bind: l.bind } : {}),
    });
  }
  return out;
}

/** Sensores que usa el diagrama (sin repetir), para cargar el último valor y suscribirse. */
export function scadaSensorIds(m: ScadaModel): string[] {
  const out = new Set<string>();
  const add = (b: any) => { if (b && b.sensor_id !== undefined && b.sensor_id !== null && b.sensor_id !== '') out.add(String(b.sensor_id)); };
  for (const n of m.nodes) for (const b of Object.values(n.bind || {})) add(b);
  for (const l of m.links) add(l.bind?.flow);
  return [...out];
}

/** Siguiente id libre con prefijo (t1, t2...). */
export function nextId(m: ScadaModel, prefix: string): string {
  const used = new Set([...m.nodes.map(n => n.id), ...m.links.map(l => l.id)]);
  let i = 1;
  while (used.has(prefix + i)) i++;
  return prefix + i;
}

export const snap = (v: number, grid: number, on = true) => (on && grid > 0 ? Math.round(v / grid) * grid : Math.round(v));

/** Gira (x, y) `rot` grados (múltiplo de 90) alrededor de (cx, cy). */
function rotPt(x: number, y: number, cx: number, cy: number, rot: number): Pt {
  const dx = x - cx, dy = y - cy;
  switch (rot) {
    case 90: return [cx - dy, cy + dx];
    case 180: return [cx - dx, cy - dy];
    case 270: return [cx + dy, cy - dx];
    default: return [x, y];
  }
}
const DIRS: ScadaPortDir[] = ['right', 'down', 'left', 'up'];
function rotDir(d: ScadaPortDir, rot: number): ScadaPortDir {
  return DIRS[(DIRS.indexOf(d) + Math.round(rot / 90)) % 4];
}
export const dirVec = (d: ScadaPortDir): Pt => (d === 'right' ? [1, 0] : d === 'left' ? [-1, 0] : d === 'down' ? [0, 1] : [0, -1]);

/** Posición y dirección de un puerto en coordenadas del diagrama (con el giro del nodo). */
export function portPos(n: ScadaNode, portId: string): { p: Pt; dir: ScadaPortDir } | null {
  const port = symbolDef(n.kind).ports.find(p => p.id === portId);
  if (!port) return null;
  const px = n.flip ? 1 - port.x : port.x;
  const dir = n.flip && port.dir === 'left' ? 'right' : n.flip && port.dir === 'right' ? 'left' : port.dir;
  const p = rotPt(n.x + px * n.w, n.y + port.y * n.h, n.x + n.w / 2, n.y + n.h / 2, n.rot);
  return { p: [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10], dir: rotDir(dir, n.rot) };
}

/** Caja que ocupa el nodo ya girado (para seleccionar y ajustar la vista). */
export function nodeBox(n: ScadaNode) {
  const sw = n.rot === 90 || n.rot === 270;
  const w = sw ? n.h : n.w, h = sw ? n.w : n.h;
  return { x: n.x + n.w / 2 - w / 2, y: n.y + n.h / 2 - h / 2, w, h };
}

/**
 * Trazo ortogonal entre dos puertos: sale `stub` px en la dirección de cada puerto
 * y une con uno o dos codos. Quita puntos repetidos y colineales.
 */
export function routeOrtho(a: Pt, da: ScadaPortDir, b: Pt, db: ScadaPortDir, stub = 18): Pt[] {
  const va = dirVec(da), vb = dirVec(db);
  const a1: Pt = [a[0] + va[0] * stub, a[1] + va[1] * stub];
  const b1: Pt = [b[0] + vb[0] * stub, b[1] + vb[1] * stub];
  const ha = va[0] !== 0, hb = vb[0] !== 0;
  let mid: Pt[];
  if (ha && hb) { const mx = (a1[0] + b1[0]) / 2; mid = [[mx, a1[1]], [mx, b1[1]]]; }
  else if (!ha && !hb) { const my = (a1[1] + b1[1]) / 2; mid = [[a1[0], my], [b1[0], my]]; }
  else if (ha) mid = [[b1[0], a1[1]]];
  else mid = [[a1[0], b1[1]]];
  return simplify([a, a1, ...mid, b1, b]);
}

export function simplify(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (q && Math.abs(q[0] - p[0]) < 0.01 && Math.abs(q[1] - p[1]) < 0.01) continue;
    out.push(p);
  }
  for (let i = out.length - 2; i > 0; i--) {
    const [p, q, r] = [out[i - 1], out[i], out[i + 1]];
    if ((Math.abs(p[0] - q[0]) < 0.01 && Math.abs(q[0] - r[0]) < 0.01) || (Math.abs(p[1] - q[1]) < 0.01 && Math.abs(q[1] - r[1]) < 0.01)) out.splice(i, 1);
  }
  return out;
}

/** Puntos de una tubería (o null si le falta un extremo). */
export function linkPoints(m: ScadaModel, l: ScadaLink): Pt[] | null {
  const a = m.nodes.find(n => n.id === l.from[0]), b = m.nodes.find(n => n.id === l.to[0]);
  const pa = a && portPos(a, l.from[1]), pb = b && portPos(b, l.to[1]);
  if (!pa || !pb) return null;
  return routeOrtho(pa.p, pa.dir, pb.p, pb.dir);
}

/** Trazo SVG con esquinas redondeadas (radio `r`). */
export function pathD(pts: Pt[], r = 8): string {
  if (!pts.length) return '';
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (i === pts.length - 1) { d += ` L${p[0]} ${p[1]}`; break; }
    const prev = pts[i - 1], next = pts[i + 1];
    const l1 = Math.hypot(p[0] - prev[0], p[1] - prev[1]), l2 = Math.hypot(next[0] - p[0], next[1] - p[1]);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const s: Pt = [p[0] - ((p[0] - prev[0]) / (l1 || 1)) * rr, p[1] - ((p[1] - prev[1]) / (l1 || 1)) * rr];
    const e: Pt = [p[0] + ((next[0] - p[0]) / (l2 || 1)) * rr, p[1] + ((next[1] - p[1]) / (l2 || 1)) * rr];
    d += ` L${round1(s[0])} ${round1(s[1])} Q${p[0]} ${p[1]} ${round1(e[0])} ${round1(e[1])}`;
  }
  return d;
}
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Quita los nodos indicados y las tuberías que los tocaban. */
export function removeNodes(m: ScadaModel, ids: Set<string>): ScadaModel {
  return {
    ...m,
    nodes: m.nodes.filter(n => !ids.has(n.id)),
    links: m.links.filter(l => !ids.has(l.id) && !ids.has(l.from[0]) && !ids.has(l.to[0])),
  };
}

/** Copia nodos (y las tuberías entre ellos) con ids nuevos, desplazados `dx, dy`. Devuelve el modelo y los ids nuevos. */
export function pasteNodes(m: ScadaModel, nodes: ScadaNode[], links: ScadaLink[], dx: number, dy: number) {
  let out: ScadaModel = { ...m, nodes: [...m.nodes], links: [...m.links] };
  const map = new Map<string, string>();
  const added: string[] = [];
  for (const n of nodes) {
    const id = nextId(out, symbolDef(n.kind).prefix);
    map.set(n.id, id);
    out.nodes.push({ ...JSON.parse(JSON.stringify(n)), id, x: n.x + dx, y: n.y + dy });
    added.push(id);
  }
  for (const l of links) {
    const f = map.get(l.from[0]), t = map.get(l.to[0]);
    if (!f || !t) continue;
    const id = nextId(out, 'l');
    out.links.push({ ...JSON.parse(JSON.stringify(l)), id, from: [f, l.from[1]], to: [t, l.to[1]] });
    added.push(id);
  }
  return { model: out, added };
}

/** Diagrama inicial de un widget nuevo: tanque → bomba → válvula, sin sensores (se ligan en el editor). */
export function starterScada(): ScadaModel {
  return normalizeScada({
    version: 1, view: { w: 760, h: 340, grid: 10 },
    nodes: [
      { id: 't1', kind: 'tank', x: 60, y: 60, w: 120, h: 200, label: 'Tanque' },
      { id: 'p1', kind: 'pump', x: 300, y: 170, w: 90, h: 90, label: 'Bomba' },
      { id: 'v1', kind: 'valve', x: 480, y: 180, w: 70, h: 70, label: 'Válvula' },
      { id: 'n1', kind: 'value', x: 600, y: 60, w: 120, h: 64, label: 'Flujo' },
    ],
    links: [
      { id: 'l1', from: ['t1', 'out'], to: ['p1', 'in'], always: true },
      { id: 'l2', from: ['p1', 'out'], to: ['v1', 'in'], always: true },
    ],
  });
}
