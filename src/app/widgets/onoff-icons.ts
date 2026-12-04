/**
 * Iconos del widget On/Off: trazos SVG de 24×24 (stroke, sin relleno), ~3 KB en total.
 * Reemplazan los PNG/SVG vectorizados anteriores (≈130 KB solo en la plantilla).
 * `spin`: el grupo gira mientras está encendido (ventilador, motor).
 */
export interface OnOffIcon {
  value: string;
  label: string;
  paths: string[];
  /** Partes que giran cuando está encendido (centradas en 12,12). */
  spinPaths?: string[];
}

export const ONOFF_ICONS: OnOffIcon[] = [
  { value: 'power', label: 'Encendido', paths: ['M12 3v8', 'M6.3 6.3a8 8 0 1 0 11.4 0'] },
  {
    value: 'motor', label: 'Motor',
    paths: ['M3 8h11v8H3z', 'M14 10h3v4h-3', 'M17 12h4', 'M6 8V6h5v2', 'M6 16v2', 'M11 16v2', 'M6 10v4', 'M8.5 10v4', 'M11 10v4'],
  },
  {
    value: 'pump', label: 'Bomba',
    paths: ['M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10z', 'M15 8V4h5', 'M7 12H3', 'M7 20h10', 'M9.5 16.5 8 20', 'M14.5 16.5 16 20'],
    spinPaths: ['M12 10v4', 'M10 12h4'],
  },
  {
    value: 'fan', label: 'Ventilador',
    paths: ['M12 2.5a9.5 9.5 0 1 0 0 19a9.5 9.5 0 1 0 0-19z'],
    spinPaths: [
      'M12 12C12 8.5 13 5 15.5 5.5S16.5 10 12 12z',
      'M12 12C15 13.8 17.6 16.3 16 18.2S11.5 16.9 12 12z',
      'M12 12C9 13.7 5.5 14.6 4.7 12.2S8.2 9.2 12 12z',
    ],
  },
  {
    value: 'bulb', label: 'Luz',
    paths: ['M9 18h6', 'M10 21h4', 'M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z'],
  },
  { value: 'valve', label: 'Válvula', paths: ['M4 8v8l8-4z', 'M20 8v8l-8-4z', 'M12 12V6', 'M9 6h6'] },
  {
    value: 'conveyor', label: 'Banda',
    paths: ['M4 14h16a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4z', 'M7 16h.01', 'M12 16h.01', 'M17 16h.01', 'M5 9h5v5H5z', 'M13 7h5v7h-5z'],
  },
  {
    value: 'heater', label: 'Calor',
    paths: ['M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5.5C10 10 11 11 12 11c0-3-1-5 0-8z'],
  },
  {
    value: 'tank', label: 'Compresor',
    paths: ['M7 6h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z', 'M8 18v2', 'M16 18v2', 'M12 6V3', 'M10 3h4', 'M8 12h8'],
  },
  { value: 'alarm', label: 'Alarma', paths: ['M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z', 'M10 20a2 2 0 0 0 4 0'] },
  { value: 'door', label: 'Puerta', paths: ['M6 3h10v18H6z', 'M13 12h.01', 'M3 21h18'] },
  { value: 'plug', label: 'Conexión', paths: ['M9 3v5', 'M15 3v5', 'M7 8h10v3a5 5 0 0 1-10 0z', 'M12 16v5'] },
  { value: 'check', label: 'Estado', paths: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z', 'M8 12.5l2.5 2.5L16 9.5'] },
  /** Círculo de color con medio tono (antes era el estilo "Indicador"). */
  { value: 'indicator', label: 'Indicador', paths: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z', 'M5.6 8.4 15.6 18.4'] },
];

/** Valores guardados por la versión anterior → icono nuevo. */
const ALIASES: Record<string, string> = { idea: 'bulb' };

export function getOnOffIcon(value: string | null | undefined): OnOffIcon {
  const v = ALIASES[value || ''] || value;
  return ONOFF_ICONS.find(i => i.value === v) || ONOFF_ICONS[0];
}
