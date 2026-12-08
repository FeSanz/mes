# Revisión con Ángel (2026-12-07)

Puntos de la primera sesión de revisión. **Visto bueno de Brando (2026-12-07)** a la lista «Corregir». En ON/OFF se conserva la unidad de medida; solo se quitan los comparadores numéricos.

## Acuerdos

- **Ángel** prueba:
  - La conexión de dispositivos: MQTT por TCP 1883, HTTP, librerías y ESP32.
  - La comunicación bidireccional y el encendido de bombas desde widgets.
  - La documentación y la publicación de datos con el token.
- **Brando** corrige los fallos y sigue ajustando según las pruebas. También prueba él la comunicación bidireccional y MQTT.
- Ángel tiene el rol **integrador**: dispositivos, KPIs, alertas, Andon y eventos, sin usuarios.
- Pendiente: consultar a Diego sobre SCADA; el ingeniero quiere mostrar la plataforma en planeación.

## Propuesta: corregir

| # | Punto | Nota |
|---|---|---|
| 1 | Mover widgets libremente: a cualquier celda, también abajo o a la derecha del último y en zonas vacías, sin reemplazar al que está. | Ya pedido por Brando. En curso. |
| 2 | Widget de número: texto centrado y tamaño automático. | Error visual. |
| 3 | Selección de sensores (máx. 12): deshabilitar uno por uno. | Error de lógica. |
| 4 | Exportar imagen/PDF: no trabar la interfaz y mostrar el progreso. | Primero en el navegador (por partes y con barra). En el servidor, después. |
| 5 | Restaurar respaldo no tomó el último guardado. | Reproducir y corregir. |
| 6 | Selector de color con tonalidades en todos los widgets. | Unificar el componente. |
| 7 | El dispositivo nuevo no aparece sin recargar. | Error. |
| 8 | Alertas: distinguir «dispositivo» de «variable» al crear y quitar los widgets de ejemplo. | Textos y limpieza. |
| 9 | ON/OFF (0/1): sin comparadores numéricos. **La unidad se queda** (Brando). | Simplificar. |
| 10 | Contador configurable: «el dispositivo manda el total» o «sumar 1 por dato». | Opción nueva. |
| 11 | Imágenes de widgets: reducirlas solas (hasta 2 MB) o avisar. | Ya existe el reductor de imágenes. |
| 12 | Documentación de API: errores HTTP y MQTT por separado, qué librerías usar, descarga en Markdown. | Documentación. |
| 13 | Formulario de dispositivo: pedir solo nombre o código y aclarar que las variables nacen con el primer dato. | Ajuste de formulario. |
| 14 | Históricos: opción de dato crudo con límite y explicar «automático». | Requiere límite en el backend. |

## Estado (2026-12-07, noche)

- Hechos: 1 a 7 y 9 a 14 (ver CHANGELOG).
- 8: hecho «Dispositivo» / «Variable» en Eventos. Quitar «widgets de ejemplo»: omitido por decisión de Brando.
- 4: la exportación en el servidor queda para después.

## Propuesta: después o no

- **Entrada manual**: es una función nueva (variables sintéticas o bidireccional). Va después de probar la bidireccional.
- **Exportar desde el servidor**: requiere un navegador sin interfaz en Render, que es costoso. Solo si lo del punto 4 no basta.
- **Exportar varios widgets a la vez**: después.
- **Pagos y prueba de 7 días** (estilo Ubidots): es producto o negocio, no corrección.
- **Chat de IA en el centro de IA** y **SCADA con IA vía API**: futuro. Ya existe la base del asistente.
- **Conectores y canales (WhatsApp)**: probablemente innecesarios para el usuario final. No hacer.
