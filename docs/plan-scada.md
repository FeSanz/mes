# Propuesta: widget SCADA (diagrama de proceso animado)

Estado: **propuesta** (2026-12-04), sin código. Un widget más del tablero (`type: 'scada'`) que muestra un diagrama de proceso (tanques, bombas, válvulas, motores, tuberías) con datos en vivo, animado e interactivo, y que se dibuja con un editor visual dentro de la app.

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
      { "id": "l1", "from": ["t1", "out"], "to": ["p1", "in"], "points": [[200, 300], [260, 300]],
        "bind": { "flow": { "sensor_id": 297, "min": 0, "max": 60 } } }
    ],
    "labels": [ { "id": "v1", "x": 300, "y": 400, "sensor_id": 294, "format": "0.0 'bar'" } ]
  }
  ```
- **Motor de dibujo**: un solo `<svg>` por widget (Angular, `OnPush`), un `<g>` por nodo. Animaciones con CSS (`stroke-dashoffset` para el flujo, `transform` para el giro), sin librerías pesadas. Con muchos datos: actualizar solo atributos (sin redibujar).
- **Datos**: el `WebSocketService` que ya usan las gráficas (suscripción por sensor), más el último valor al cargar. Reglas evaluadas en un archivo puro (`scada-bindings.ts`) con pruebas.
- **Catálogo de símbolos** (`scada-symbols.ts`): cada símbolo declara sus puertos (entradas/salidas para tuberías), sus "propiedades animables" (`level`, `run`, `open`, `speed`, `alarm`, `value`) y su SVG. Primer set: tanque (vertical, horizontal, silo), bomba, válvula (2 vías, 3 vías), motor, ventilador, compresor, intercambiador, banda transportadora, sensor/medidor, indicador LED, texto/valor, imagen de fondo.
- **Editor**: modal a pantalla casi completa (como el visor de imagen): paleta a la izquierda, lienzo al centro (zoom/arrastre con el mismo código del visor), propiedades y ligas a la derecha. Tuberías con trazo ortogonal automático entre puertos y puntos editables.

## Fases sugeridas

1. **Visor + símbolos base**: modelo, render, 6 símbolos (tanque, bomba, válvula, motor, valor, LED), tuberías con flujo, ligas a sensores y tema claro/oscuro. Diagrama de ejemplo para Planta Demo. *Ya sirve en tableros, editando el JSON desde Avanzado.*
2. **Editor visual**: paleta, arrastrar/mover/rotar/escalar, unir puertos con tuberías, imán a cuadrícula, deshacer/rehacer, copiar/pegar.
3. **Interacción y control**: detalle al clic (valor + mini tendencia), acciones de control con confirmación y permisos, alarmas visibles (parpadeo, borde rojo).
4. **Más símbolos y plantillas**: banda, ventilador, compresor, intercambiador, silos; plantillas de proceso (llenado, compresión de aire, bombeo) y fondo con imagen (plano subido).
5. **Pulido**: modo TV, rendimiento con 100+ símbolos, exportar como imagen, accesibilidad (teclado y lectores de pantalla).

## Decisiones a tomar

- ¿Fase 1 sola primero (rápido de ver en el tablero) o fases 1 y 2 juntas?
- ¿Control desde el SCADA desde el inicio o solo vista?
- Estilo de símbolos: **plano moderno** (como la maqueta) o **más realista** (degradados, metal). Se pueden ofrecer ambos como tema del widget.

## Riesgos

- Editor visual es la parte más grande (fase 2): conviene hacerlo después de validar el visor.
- Control remoto: mismas reglas que Interruptor/Botón (confirmación, rol `operators`) y bitácora de acciones.
- Rendimiento en TV/tableros con muchos widgets: animaciones solo CSS y pausa cuando el widget no está visible.
