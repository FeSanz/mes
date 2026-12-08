import { Type } from '@angular/core';

/** Categorías de la galería de widgets. */
export type WidgetCategory = 'metricas' | 'graficas' | 'tablas' | 'mapas' | 'indicadores' | 'control' | 'contenido';

export const CATEGORY_LABELS: Record<WidgetCategory, string> = {
  metricas: 'Métricas',
  graficas: 'Gráficas',
  tablas: 'Tablas',
  mapas: 'Mapas',
  indicadores: 'Indicadores',
  control: 'Control',
  contenido: 'Contenido',
};

/** Pestaña del editor donde aparece un campo. */
export type EditorTab = 'datos' | 'apariencia' | 'avanzado';

export interface SelectOption { value: any; label: string; }

/**
 * Campo del formulario de configuración. `key` es la clave dentro de `parameters`
 * (formato actual, plano), salvo los campos comunes `name`, `color`, `borderFlag`, `dateRange`.
 */
export type ConfigField = (
  | { kind: 'text'; key: string; label: string; tab: EditorTab; placeholder?: string }
  | { kind: 'textarea'; key: string; label: string; tab: EditorTab; rows?: number; placeholder?: string }
  | { kind: 'image'; key: string; label: string; tab: EditorTab }          // guarda la clave pública de mes_assets
  | { kind: 'number'; key: string; label: string; tab: EditorTab; placeholder?: string; min?: number; max?: number }
  | { kind: 'color'; key: string; label: string; tab: EditorTab }
  | { kind: 'toggle'; key: string; label: string; tab: EditorTab; defaultOn?: boolean } // guarda 'Y' | 'N'; defaultOn: sin valor se ve activo
  | { kind: 'select'; key: string; label: string; tab: EditorTab; options: SelectOption[] }
  | { kind: 'range'; key: string; label: string; tab: EditorTab; min: number; max: number }
  | { kind: 'icon'; key: string; label: string; tab: EditorTab; options: { value: string; label?: string; file?: string; paths?: string[] }[];
      /** Con este parámetro en este valor, el selector muestra los equipos realistas (`EquipArtComponent`). */
      equipArtWhen?: { key: string; value: string } }
  | { kind: 'statuses'; key: string; label: string; tab: EditorTab; options: SelectOption[] }
  | { kind: 'machine'; key: string; label: string; tab: EditorTab; optional?: boolean }           // machine_id + machine_name
  | { kind: 'sensors'; key: 'sensors'; label: string; tab: EditorTab; sensors: SensorFieldConfig }
  | { kind: 'rules'; key: 'rules'; label: string; tab: EditorTab }            // reglas de color (heatmap)
  | { kind: 'annotations'; key: 'annotations'; label: string; tab: EditorTab } // anotaciones eje Y (chart)
  | { kind: 'segment'; key: string; label: string; tab: EditorTab; options: SelectOption[] } // como select, en botones
  | { kind: 'swatches'; key: string; label: string; tab: EditorTab; options: (SelectOption & { css: string })[] } // muestras de color
  | { kind: 'mappoints'; key: 'points'; label: string; tab: EditorTab }      // puntos del mapa: etiqueta, color y lugar (clic en el mapa)
  | { kind: 'scada'; key: 'scada'; label: string; tab: EditorTab }           // diagrama SCADA (abre el editor visual)
  | { kind: 'colorScale'; key: 'colorStops'; label: string; tab: EditorTab } // escala de color por valor (indicadores)
) & {
  /** Mostrar el campo solo cuando otro parámetro tiene uno de estos valores. */
  showWhen?: { key: string; in: any[] };
};

/** Qué sub-campos pide cada sensor del widget. */
export interface SensorFieldConfig {
  multiple: boolean;
  uom?: boolean;
  color?: boolean;
  minMax?: boolean;        // min, minColor, max, maxColor
  onOff?: boolean;         // señal 0/1 (max vacío) o umbral «encendido desde» (max) + maxColor
  target?: boolean;
}

/**
 * Plantilla de un tipo (2026-12-04): variante lista para elegir con vista previa.
 * `params` se aplican encima del borrador; `null` quita la clave. `thumb` = dibujo de la miniatura.
 */
export interface WidgetPreset {
  id: string;
  label: string;
  params: Record<string, any>;
  thumb: string;
}

export interface WidgetDefinition {
  /** Valor de `parameters.widgetType`. */
  type: string;
  category: WidgetCategory;
  label: string;
  description: string;
  /** Nombre de ionicon para la galería. */
  icon: string;
  /** Carga perezosa del componente. */
  load: () => Promise<Type<unknown>>;
  /** El componente acepta el input `refreshData` (para redibujar al cambiar tamaño). */
  acceptsRefresh?: boolean;
  /** El componente acepta `@Input() fillHeight` (ocupar todo el alto de la celda en la cuadrícula 2D). */
  acceptsFill?: boolean;
  /** Componente heredado con su propia tarjeta/encabezado/menú (no usa WidgetShell). */
  legacy?: boolean;
  /** Ancho por defecto (1–12) al crearlo. */
  defaultColSize: number;
  /** Campos editables (además de nombre, color y borde, que son comunes). */
  fields: ConfigField[];
  /** Valores iniciales propios del tipo al crearlo (se suman a los comunes). */
  defaults?: () => Record<string, any>;
  /** Ventana inicial al crear el widget (si no, 'last1h'). */
  defaultDateRange?: string;
  /** Plantillas para elegir rápido (la primera coincide con `defaults`). */
  presets?: WidgetPreset[];
  /** Combinaciones de color (suelen poner `style`; la primera = "como el tablero"). */
  colorPresets?: WidgetPreset[];
  /** Editor partido: datos a la izquierda; a la derecha la vista previa con sus plantillas y opciones de estilo debajo. */
  split?: boolean;
  /** Ventana de tiempo guardada en la columna date_range (no en parameters). */
  dateRangeOptions?: SelectOption[];
}

/** Claves que la página agrega a `jsonParams` y NO pertenecen a `parameters`. */
export const PAGE_LEVEL_KEYS = ['dateRange', 'borderFlag', 'dashboard_id', 'organization_id', 'name', 'color'] as const;
