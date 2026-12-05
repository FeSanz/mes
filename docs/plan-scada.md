# Propuesta: widget SCADA (diagrama de proceso animado)

Estado: **fases 1 y 2 hechas** (2026-12-04): visor animado con datos en vivo y editor visual. Faltan las fases 3–5. Un widget más del tablero (`type: 'scada'`) que muestra un diagrama de proceso (tanques, bombas, válvulas, motores, tuberías) con datos en vivo, animado e interactivo, y que se dibuja con un editor visual dentro de la app.

## Qué debe lograr

| Meta | Cómo |
|---|---|
| Verse muy bien | Símbolos SVG propios (vector, nítidos a cualquier tamaño), con el tema del tablero (claro/oscuro) y animaciones suaves. |
| Configurable | Cada símbolo se liga a sensores con reglas: valor → nivel, color, giro, parpadeo, texto. |
| Editable | Editor visual: arrastrar símbolos desde una paleta, mover, rotar, escalar, unir con tuberías; deshacer/rehacer; cuadrícula e imán. |
| Interactivo | Clic en un símbolo: detalle del sensor (valor, mini gráfica) y, si es de control, enviar valor (con confirmación y permisos, como los widgets Interruptor/Botón/Deslizador). |
| Animado | Flujo en tuberías (velocidad según caudal), aspas que giran según velocidad, nivel con oleaje, válvula abre/cierra, alarmas que parpadean. |

## Arquitectura

- **Modelo** guardado en `parameters.scada` del widget (sin tablas nuevas):
  ```jsonc
  {
    "version": 1,
    "view": { "w": 1200, "h": 700, "grid": 10, "bg": "none" },
    "nodes": [
      { "id": "t1", "kind": "tank", "x": 80, "y": 120, "w": 120, "h": 200, "rot": 0, "label": "Tanque",
        "bind": { "level": { "sensor_id": 295, "min": 0, "max": 100 }, "alarm": { "sensor_id": 295, "above": 90 } } },
      { "id": "p1", "kind": "pump", "x": 260, "y": 260, "bind": { "run": { "sensor_id": 296 } },
        "action": { "type": "toggle", "sensor_id": 296, "confirm": true } }
    ],
    "links": [
      { "id": "l1", "from": ["t1", "out"], "to": ["p1", "in"], "color": "#3b82f6",
        "bind": { "flow": { "sensor_id": 297, "min": 0, "max": 60 } } }
    ]
  }
  ```
- **Motor de dibujo**: un solo `<svg>` por widget (Angular, `OnPush`), un `<g>` por nodo. Animaciones con CSS (`stroke-dashoffset` para el flujo, `transform` para el giro), sin librerías pesadas. Con muchos datos: actualizar solo atributos (sin redibujar).
- **Datos**: el `WebSocketService` que ya usan las gráficas (suscripción por sensor), más el último valor al cargar. Reglas evaluadas en un archivo puro (`scada-bindings.ts`) con pruebas.
- **Catálogo de símbolos** (`scada-symbols.ts`): cada símbolo declara sus puertos (entradas/salidas para tuberías), sus "propiedades animables" (`level`, `run`, `open`, `speed`, `alarm`, `value`) y su SVG. Primer set: tanque (vertical, horizontal, silo), bomba, válvula (2 vías, 3 vías), motor, ventilador, compresor, intercambiador, banda transportadora, sensor/medidor, indicador LED, texto/valor, imagen de fondo.
- **Editor**: modal a pantalla casi completa (como el visor de imagen): paleta a la izquierda, lienzo al centro (zoom/arrastre con el mismo código del visor), propiedades y ligas a la derecha. Tuberías con trazo ortogonal automático entre puertos y puntos editables.

## Lo implementado (fases 1 y 2)

Código en `src/app/widgets/scada/`:

| Archivo | Qué hace |
|---|---|
| `scada-model.ts` | Tipos, `normalizeScada` (descarta tipos desconocidos, ids repetidos y tuberías sueltas), puertos con giro (`portPos`), trazo ortogonal (`routeOrtho`, `pathD`), pegar/borrar, diagrama inicial. |
| `scada-symbols.ts` | Catálogo: tamaño, si se estira, puertos y propiedades ligables. |
| `scada-bindings.ts` | Reglas puras: `level`/`speed` por rango (`min`/`max`, 0–100 por defecto), `run`/`open` si el valor es mayor que `above` (0), `alarm` con `above` y/o `below`, flujo de tubería y formato. |
| `scada-symbol.component.ts` | Dibujo de cada símbolo (`<g scadaSymbol>`), animaciones CSS. |
| `scada-diagram.component.ts` | Tuberías + símbolos + etiquetas; lo comparten widget y editor. |
| `scada-widget.component.ts` | Widget: datos en vivo y pantalla completa. En la vista previa del editor, sin datos, se ve animado como demostración. |
| `scada-editor.component.*` | Editor visual. |
| `scada-themes.ts` | Plantillas de estilo (`SCADA_THEMES`, se guarda en `scada.theme`) y de objetos (`SCADA_OBJECTS`: bombeo, dos tanques, dosificación, motor, mediciones). |
| `scada.spec.ts` | Pruebas del modelo, las reglas y las plantillas. |

Cambios respecto a la propuesta:
- Sin arreglo `labels`: los valores y textos son nodos (`value`, `text`).
- Las tuberías no guardan `points`: se trazan solas entre puertos (al mover un símbolo, se reacomodan). Puntos editables queda para después.
- Símbolos de la fase 1: tanque, bomba, válvula, motor, valor, LED y texto. Motor, valor, LED y texto no tienen puertos.
- Sin acciones de control (fase 3).

Ligas por propiedad (`node.bind`):

| Propiedad | Símbolos | Campos |
|---|---|---|
| `level` | tanque | `sensor_id`, `min`, `max` |
| `run` | bomba, motor, LED | `sensor_id`, `above` |
| `speed` | motor | `sensor_id`, `min`, `max` |
| `open` | válvula | `sensor_id`, `above` |
| `value` | valor | `sensor_id`, `decimals`, `unit` |
| `alarm` | todos menos texto | `sensor_id`, `above`, `below` |
| `flow` (tubería) | — | `sensor_id`, `min`, `max`, `above`; sin sensor, `always: true` = siempre animado |

Ejemplo en la BD: widget 393 del tablero 32 (Planta Demo).

## Fases sugeridas

1. ✅ **Visor + símbolos base**: modelo, render, 6 símbolos (tanque, bomba, válvula, motor, valor, LED), tuberías con flujo, ligas a sensores y tema claro/oscuro. Diagrama de ejemplo para Planta Demo.
2. ✅ **Editor visual**: paleta, arrastrar/mover/rotar/escalar, unir puertos con tuberías, imán a cuadrícula, deshacer/rehacer, copiar/pegar.
3. **Interacción y control**: detalle al clic (valor + mini tendencia), acciones de control con confirmación y permisos, alarmas visibles (parpadeo, borde rojo).
4. **Más símbolos y plantillas**: ✅ plantillas de estilo y de objetos (2026-12-04). Pendiente: banda, ventilador, compresor, intercambiador, silos y fondo con imagen (plano subido).
5. **Pulido**: modo TV, rendimiento con 100+ símbolos, exportar como imagen, accesibilidad (teclado y lectores de pantalla).

## Decisiones

- Fases 1 y 2 juntas (decidido 2026-12-04).
- Estilo **plano moderno** por ahora; un tema "realista" puede sumarse en la fase 4.
- Pendiente: control desde el SCADA (fase 3).

## Riesgos

- Editor visual es la parte más grande (fase 2): conviene hacerlo después de validar el visor.
- Control remoto: mismas reglas que Interruptor/Botón (confirmación, rol `operators`) y bitácora de acciones.
- Rendimiento en TV/tableros con muchos widgets: animaciones solo CSS y pausa cuando el widget no está visible.

## Ampliación 2026-12-04 (lote 2)
- Símbolos nuevos: `silo` (Tolva: nivel), `fan` (Ventilador: encendido/velocidad), `conveyor` (Banda: encendido/velocidad), `junction` (Unión con 4 puertos para ramificar).
- `node.flip`: espejo horizontal antes del giro; cambia de lado los puertos y voltea el dibujo de bomba, válvula, motor y ventilador (`MIRRORED`).
- `link.style`: sin valor = tubo; `line`, `signal` (punteada, se anima con flujo) o `duct` (ancho y hueco).
- El widget muestra un globo por símbolo con lo que tiene ligado (nivel, estado, velocidad, valor, alarma).

## Ampliación 2026-12-05
- Símbolos: `compressor` (Compresor: encendido/velocidad; se voltea con Espejo), `exchanger` (Intercambiador: 4 puertos, valor al centro, se estira) y `meter` (Medidor en línea: valor y alarma).
- `PIPE_MATERIALS` (`scada-themes.ts`): no agrega campos al modelo; cada material solo fija `color` y `width` de la tubería.
- `node.look` (solo `value`): sin valor = tarjeta; `chip` = etiqueta de una línea; `plain` = solo el número.
- Plantillas de objetos: `aire` (compresor → tanque pulmón → medidor → válvula) e `intercambio`.

## Estilo ilustrado (2026-12-05)
- Cada símbolo define sus degradados en `<defs>` con ids propios (`id('p')` pintura, `'s'`/`'sh'`/`'sr'` acero, `'d'` oscuro, `'scr'` pantalla, `'v'` válvula, `'l'` lámpara). Colores como atributos para que la captura PNG/PDF salga igual.
- `paint` = color del nodo o `#2563a8`; `pilotC` = estado (marcha/paro/sin dato). Los rotores llevan un círculo invisible para que giren centrados.
- Las variables del tema (`--sc-*`) ya solo afectan a tuberías, textos y fondo.
