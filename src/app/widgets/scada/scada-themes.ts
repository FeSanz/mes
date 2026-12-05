/**
 * Plantillas del SCADA (2026-12-04): estilos (colores del diagrama, `model.theme`)
 * y objetos (grupos de símbolos con tuberías, listos para insertar desde el editor).
 */
import { ScadaLink, ScadaNode } from './scada-model';

export interface ScadaTheme {
  id: string;
  label: string;
  /** null = como el tablero (sin fondo propio, colores derivados del texto). */
  bg: string | null;
  text?: string;
  line?: string;
  body?: string;
  pipe?: string;
  muted?: string;
}

export const SCADA_THEMES: ScadaTheme[] = [
  { id: '', label: 'Como el tablero', bg: null },
  { id: 'planta', label: 'Planta', bg: '#f8fafc', text: '#1e293b', line: '#64748b', body: '#e2e8f0', pipe: '#cbd5e1', muted: '#94a3b8' },
  { id: 'acero', label: 'Acero', bg: '#e5e7eb', text: '#111827', line: '#4b5563', body: '#d1d5db', pipe: '#9ca3af', muted: '#6b7280' },
  { id: 'control', label: 'Sala de control', bg: '#0f172a', text: '#e2e8f0', line: '#64748b', body: '#1e293b', pipe: '#334155', muted: '#64748b' },
  { id: 'plano', label: 'Plano técnico', bg: '#0b2a4a', text: '#dbeafe', line: '#7fb3e6', body: '#12406b', pipe: '#1d5a8f', muted: '#5f8fbf' },
  { id: 'contraste', label: 'Alto contraste', bg: '#000000', text: '#ffffff', line: '#ffffff', body: '#111111', pipe: '#3f3f46', muted: '#a1a1aa' },
];

export function scadaTheme(id: string | null | undefined): ScadaTheme {
  return SCADA_THEMES.find(t => t.id === (id || '')) || SCADA_THEMES[0];
}

/** Variables CSS del tema para el `<svg>` (vacío = como el tablero). */
export function themeVars(id: string | null | undefined): Record<string, string> {
  const t = scadaTheme(id);
  if (!t.bg) return {};
  return { color: t.text!, '--sc-line': t.line!, '--sc-body': t.body!, '--sc-pipe': t.pipe!, '--sc-muted': t.muted! };
}

/** Materiales de tubería: fijan color y grosor de una vez. */
export const PIPE_MATERIALS: { id: string; label: string; color?: string; width: number }[] = [
  { id: 'tema', label: 'Tema', width: 10 },
  { id: 'acero', label: 'Acero', color: '#9ca3af', width: 12 },
  { id: 'cobre', label: 'Cobre', color: '#b87333', width: 8 },
  { id: 'pvc', label: 'PVC', color: '#e2e8f0', width: 12 },
  { id: 'cpvc', label: 'CPVC', color: '#fde68a', width: 10 },
  { id: 'agua', label: 'Agua', color: '#3b82f6', width: 10 },
  { id: 'gas', label: 'Gas', color: '#facc15', width: 8 },
  { id: 'vapor', label: 'Vapor', color: '#ef4444', width: 10 },
  { id: 'manguera', label: 'Hule', color: '#111827', width: 6 },
];

const N = (id: string, kind: ScadaNode['kind'], x: number, y: number, w: number, h: number, label?: string): ScadaNode =>
  ({ id, kind, x, y, w, h, rot: 0, ...(label ? { label } : {}) });

/** Grupos listos (coordenadas relativas; se insertan al centro de la vista). */
export interface ScadaObjectTemplate { id: string; label: string; icon: string; nodes: ScadaNode[]; links: ScadaLink[] }

export const SCADA_OBJECTS: ScadaObjectTemplate[] = [
  {
    id: 'bombeo', label: 'Bombeo', icon: 'sync-outline',
    nodes: [N('t', 'tank', 0, 0, 120, 200, 'Tanque'), N('p', 'pump', 220, 110, 90, 90, 'Bomba'), N('v', 'valve', 380, 120, 70, 70, 'Válvula')],
    links: [{ id: 'a', from: ['t', 'out'], to: ['p', 'in'], always: true }, { id: 'b', from: ['p', 'out'], to: ['v', 'in'], always: true }],
  },
  {
    id: 'transferencia', label: 'Dos tanques', icon: 'swap-horizontal-outline',
    nodes: [N('t1', 'tank', 0, 0, 110, 180, 'Origen'), N('p', 'pump', 190, 90, 80, 80, 'Bomba'), N('t2', 'tank', 360, 0, 110, 180, 'Destino')],
    links: [{ id: 'a', from: ['t1', 'out'], to: ['p', 'in'], always: true }, { id: 'b', from: ['p', 'out'], to: ['t2', 'in'], always: true }],
  },
  {
    id: 'dosificacion', label: 'Dosificación', icon: 'flask-outline',
    nodes: [N('t1', 'tank', 0, 0, 80, 120, 'Aditivo'), N('v', 'valve', 140, 70, 60, 60, 'Dosis'), N('t2', 'tank', 260, 40, 140, 200, 'Mezcla'),
      N('n', 'value', 270, 270, 120, 56, 'Nivel')],
    links: [{ id: 'a', from: ['t1', 'out'], to: ['v', 'in'], always: true }, { id: 'b', from: ['v', 'out'], to: ['t2', 'side'], always: true }],
  },
  {
    id: 'motor', label: 'Motor', icon: 'cog-outline',
    nodes: [N('m', 'motor', 0, 0, 120, 76, 'Motor'), N('i', 'led', 140, 18, 40, 40, 'Estado'), N('n', 'value', 0, 110, 180, 56, 'Velocidad')],
    links: [],
  },
  {
    id: 'llenado', label: 'Tolva y banda', icon: 'funnel-outline',
    nodes: [N('s', 'silo', 40, 0, 110, 170, 'Tolva'), N('c', 'conveyor', 0, 200, 300, 44, 'Banda'), N('m', 'motor', 320, 180, 100, 63, 'Motor')],
    links: [],
  },
  {
    id: 'ventilacion', label: 'Ventilación', icon: 'aperture-outline',
    nodes: [N('f', 'fan', 0, 30, 80, 80, 'Ventilador'), N('j', 'junction', 170, 60, 20, 20), N('n1', 'value', 250, 0, 130, 56, 'Zona 1'), N('n2', 'value', 250, 90, 130, 56, 'Zona 2'),
      N('v1', 'valve', 130, -40, 50, 50, 'Compuerta')],
    links: [{ id: 'a', from: ['f', 'out'], to: ['j', 'l'], style: 'duct', always: true }],
  },
  {
    id: 'aire', label: 'Aire comprimido', icon: 'contract-outline',
    nodes: [N('k', 'compressor', 0, 55, 110, 90, 'Compresor'), N('t', 'tank', 190, 0, 100, 200, 'Tanque pulmón'), N('g', 'meter', 360, 144, 64, 64, 'Presión'),
      N('v', 'valve', 490, 128, 70, 70, 'Salida')],
    links: [{ id: 'a', from: ['k', 'out'], to: ['t', 'side'], always: true }, { id: 'b', from: ['t', 'out'], to: ['g', 'in'], always: true },
      { id: 'c', from: ['g', 'out'], to: ['v', 'in'], always: true }],
  },
  {
    id: 'intercambio', label: 'Intercambiador', icon: 'swap-vertical-outline',
    nodes: [N('p', 'pump', 0, 44, 80, 80, 'Bomba'), N('e', 'exchanger', 150, 50, 170, 84, 'Intercambiador'), N('g', 'meter', 390, 60, 64, 64, 'Salida'),
      { ...N('n1', 'value', 150, -50, 150, 32, 'Entrada fría'), look: 'chip' }, { ...N('n2', 'value', 220, 170, 150, 32, 'Salida fría'), look: 'chip' }],
    links: [{ id: 'a', from: ['p', 'out'], to: ['e', 'in'], always: true, color: '#b87333' }, { id: 'b', from: ['e', 'out'], to: ['g', 'in'], always: true, color: '#b87333' }],
  },
  {
    id: 'medicion', label: 'Mediciones', icon: 'speedometer-outline',
    nodes: [N('x', 'text', 0, 0, 260, 30, 'Variables'), N('n1', 'value', 0, 40, 125, 60, 'Temperatura'), N('n2', 'value', 135, 40, 125, 60, 'Presión'),
      N('n3', 'value', 0, 110, 125, 60, 'Flujo'), N('n4', 'value', 135, 110, 125, 60, 'Nivel')],
    links: [],
  },
];
