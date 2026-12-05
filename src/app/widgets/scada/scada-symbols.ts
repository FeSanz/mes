/**
 * Catálogo de símbolos del SCADA (2026-12-04). El dibujo vive en `scada-symbol.component.ts`;
 * aquí: tamaño por defecto, puertos (x, y como fracción de la caja, sin girar) y propiedades ligables.
 */
export type ScadaKind = 'tank' | 'silo' | 'pump' | 'valve' | 'motor' | 'fan' | 'conveyor' | 'junction' | 'value' | 'led' | 'text';
export type ScadaPortDir = 'left' | 'right' | 'up' | 'down';
export type ScadaProp = 'level' | 'run' | 'speed' | 'open' | 'value' | 'alarm';

export interface ScadaPort { id: string; x: number; y: number; dir: ScadaPortDir; }

export interface ScadaSymbolDef {
  kind: ScadaKind;
  label: string;
  /** ionicon de la paleta. */
  icon: string;
  w: number; h: number;
  /** true: se estira libre (tanque, valor). false: escala manteniendo la proporción. */
  stretch: boolean;
  /** Prefijo de ids (t1, p1...). */
  prefix: string;
  /** Color de acento por defecto. */
  color: string;
  ports: ScadaPort[];
  props: ScadaProp[];
}

export const SCADA_SYMBOLS: ScadaSymbolDef[] = [
  {
    kind: 'tank', label: 'Tanque', icon: 'beaker-outline', w: 120, h: 200, stretch: true, prefix: 't', color: '#3b82f6',
    ports: [
      { id: 'in', x: 0.5, y: 0, dir: 'up' },
      { id: 'out', x: 1, y: 0.88, dir: 'right' },
      { id: 'side', x: 0, y: 0.88, dir: 'left' },
      { id: 'drain', x: 0.5, y: 1, dir: 'down' },
    ],
    props: ['level', 'alarm'],
  },
  {
    kind: 'silo', label: 'Tolva', icon: 'funnel-outline', w: 110, h: 190, stretch: true, prefix: 's', color: '#f59e0b',
    ports: [
      { id: 'in', x: 0.5, y: 0, dir: 'up' },
      { id: 'out', x: 0.5, y: 1, dir: 'down' },
    ],
    props: ['level', 'alarm'],
  },
  {
    kind: 'pump', label: 'Bomba', icon: 'sync-outline', w: 90, h: 90, stretch: false, prefix: 'p', color: '#22c55e',
    ports: [
      { id: 'in', x: 0, y: 0.58, dir: 'left' },
      { id: 'out', x: 1, y: 0.2, dir: 'right' },
    ],
    props: ['run', 'alarm'],
  },
  {
    kind: 'valve', label: 'Válvula', icon: 'git-commit-outline', w: 70, h: 70, stretch: false, prefix: 'v', color: '#22c55e',
    ports: [
      { id: 'in', x: 0, y: 0.68, dir: 'left' },
      { id: 'out', x: 1, y: 0.68, dir: 'right' },
    ],
    props: ['open', 'alarm'],
  },
  {
    kind: 'motor', label: 'Motor', icon: 'cog-outline', w: 120, h: 76, stretch: false, prefix: 'm', color: '#22c55e',
    ports: [],
    props: ['run', 'speed', 'alarm'],
  },
  {
    kind: 'fan', label: 'Ventilador', icon: 'aperture-outline', w: 80, h: 80, stretch: false, prefix: 'f', color: '#22c55e',
    ports: [
      { id: 'in', x: 0, y: 0.5, dir: 'left' },
      { id: 'out', x: 1, y: 0.5, dir: 'right' },
    ],
    props: ['run', 'speed', 'alarm'],
  },
  {
    kind: 'conveyor', label: 'Banda', icon: 'reorder-two-outline', w: 220, h: 44, stretch: true, prefix: 'c', color: '#22c55e',
    ports: [],
    props: ['run', 'speed', 'alarm'],
  },
  {
    kind: 'junction', label: 'Unión', icon: 'git-merge-outline', w: 20, h: 20, stretch: false, prefix: 'j', color: '#64748b',
    ports: [
      { id: 'l', x: 0, y: 0.5, dir: 'left' },
      { id: 'r', x: 1, y: 0.5, dir: 'right' },
      { id: 'u', x: 0.5, y: 0, dir: 'up' },
      { id: 'd', x: 0.5, y: 1, dir: 'down' },
    ],
    props: [],
  },
  {
    kind: 'value', label: 'Valor', icon: 'speedometer-outline', w: 120, h: 64, stretch: true, prefix: 'n', color: '#3b82f6',
    ports: [],
    props: ['value', 'alarm'],
  },
  {
    kind: 'led', label: 'Indicador', icon: 'radio-button-on-outline', w: 40, h: 40, stretch: false, prefix: 'i', color: '#22c55e',
    ports: [],
    props: ['run', 'alarm'],
  },
  {
    kind: 'text', label: 'Texto', icon: 'text-outline', w: 140, h: 30, stretch: true, prefix: 'x', color: '#64748b',
    ports: [],
    props: [],
  },
];

/** Símbolos cuyo dibujo se voltea con «Espejo» (los demás son simétricos o llevan texto: solo cambian sus puertos). */
export const MIRRORED = new Set<ScadaKind>(['pump', 'valve', 'motor', 'fan']);

export function symbolDef(kind: string): ScadaSymbolDef {
  return SCADA_SYMBOLS.find(s => s.kind === kind) || SCADA_SYMBOLS[0];
}

export const PROP_LABELS: Record<ScadaProp, string> = {
  level: 'Nivel', run: 'Encendido', speed: 'Velocidad', open: 'Abierta', value: 'Valor', alarm: 'Alarma',
};
