# IA en la plataforma — sugerencia

Propuesta, **nada de esto está construido**. Cómo sumar un asistente (chat) que arme tableros por instrucción y ayude a rastrear fallas, usando la API oficial y cuidando costo y privacidad. (2026-12-05)

## 1. Qué haría

| Uso | Ejemplo | Dificultad |
|---|---|---|
| **Crear tableros por instrucción** | «Hazme un tablero del horno 2 con temperatura, presión y un semáforo, con los colores de la marca» | Media: es lo más directo |
| **Editar un tablero** | «Cambia la gráfica a barras y pon el límite en 80» | Media |
| **Explicar un paro** | «¿Qué pasó con la ensacadora ayer?» → cruza alertas, fallas y sensores | Media |
| **Detectar anomalías** | Avisar cuando una variable se sale de su patrón | Alta: primero estadística, luego IA |
| **Predictivo** | «Esta banda suele fallar tras 3 días de vibración alta» | Alta: necesita historial etiquetado |

Recomendación: empezar por tableros (valor inmediato, riesgo bajo) y por «explicar un paro».

## 2. Cómo se conecta (API oficial)

El navegador **nunca** habla con la IA directo: la llave vive en el backend.

```
App (chat) → POST /ai/chat (backend, con sesión) → API de Claude → backend ejecuta herramientas → respuesta
```

- **Proveedor**: API de Claude (Anthropic), con su SDK oficial para Node. Variable `ANTHROPIC_API_KEY` solo en el servidor.
- **Modelos**: uno rápido y barato para lo común (familia Haiku), uno intermedio para armar tableros (Sonnet) y el más capaz solo para análisis difíciles (Opus / Fable). Dejar el modelo en una variable de entorno para cambiarlo sin tocar código.
- **Herramientas (tool use)**: la IA no escribe en la BD. Pide acciones y el backend las ejecuta **con los permisos del usuario**:

| Herramienta | Hace | Ya existe |
|---|---|---|
| `listar_dispositivos(org)` | Dispositivos y sus variables | `machinesByOrganizations`, sensores |
| `leer_historico(sensor, rango, lapso)` | Datos resumidos (no crudos) | `sensorsData/stats` |
| `leer_kpis(org, rango)` | Disponibilidad, MTBF, MTTR, fallas | `GET /kpis/summary` |
| `leer_alertas(org, rango)` | Paros y su atención | `alertsByOrganizations/*` |
| `proponer_tablero(json)` | Devuelve el tablero **sin guardarlo** | validador de widgets |
| `guardar_tablero(json)` | Lo crea tras confirmar el usuario | importación de tableros |

- **Salida estructurada**: el tablero sale como JSON con el mismo formato de exportar/importar tableros; el backend lo valida (tipos de widget, sensores que existen, límites) antes de mostrarlo.
- **Siempre con vista previa**: la IA propone, la persona acepta. Nada se guarda ni se borra sin un clic.

## 3. Tableros con colores de la marca

1. Guardar por compañía una **marca**: 1 color principal, 1–2 secundarios, logo y modo claro/oscuro (los temas de tablero ya aceptan colores).
2. Pasarle a la IA el catálogo de widgets (qué es cada uno, qué pide, cuándo usarlo) y la marca. Reglas simples: valor actual → indicador; tendencia → gráfica; estado → semáforo/on-off; proceso → SCADA.
3. La IA elige widgets, tamaño y orden; el backend rellena colores desde la marca (que no los invente la IA) y revisa contraste.
4. Plantillas: guardar los tableros aceptados como ejemplos para que los siguientes salgan con el mismo estilo.

## 4. Fallas, anomalías y predictivo

Por etapas, de lo barato a lo caro:

1. **Sin IA** (base): límites por variable (ya hay eventos), y una regla estadística por sensor (media móvil y desviación; avisar a más de 3 desviaciones, o cambio brusco de pendiente). Corre en el servidor, cuesta nada.
2. **IA para explicar**: cuando hay un paro o una anomalía, mandar a la IA solo el **resumen** (variable, valor, cuánto se desvió, qué más cambió 30 min antes, fallas parecidas del historial) y pedir causa probable y qué revisar. Sirve para el turno y para el reporte.
3. **Predictivo**: necesita meses de datos con las fallas bien asignadas (por eso importa que en Alertas se asigne la falla correcta). Primero buscar patrones previos a cada tipo de falla con estadística; la IA redacta y prioriza. Modelos propios solo si el volumen lo justifica.

También falta **conteo de piezas** (buenas y malas) para tener rendimiento, calidad y OEE reales; sin eso cualquier análisis de eficiencia queda cojo.

## 5. Privacidad

- La llave solo en el backend; nunca en la app ni en el repo.
- Mandar lo **mínimo**: nombres de variables y números agregados; nada de correos, contraseñas, tokens de dispositivos ni datos de Fusion.
- Opción por compañía para **apagar la IA** y para sustituir nombres reales por alias («Máquina A») antes de enviar.
- Con la API comercial los datos no se usan para entrenar modelos por omisión; confirmar las condiciones vigentes y la retención antes de contratar, y mencionarlo en el aviso de privacidad.
- Registrar quién preguntó qué y qué herramientas se ejecutaron (auditoría), sin guardar de más.
- El texto que viene de los datos (nombres de sensores, notas) se trata como **dato**, no como instrucción: la IA solo puede hacer lo que las herramientas permiten y con los permisos del usuario.

## 6. Ahorro de tokens (costo)

- **Resumir antes de enviar**: nunca series crudas; mandar mínimos, máximos, promedio y 20–50 puntos por lapso (`sensorsData/stats` ya lo hace).
- **Caché de instrucciones**: el catálogo de widgets y las reglas son iguales en cada llamada; marcarlos para caché baja mucho el costo y la espera.
- **Modelo según la tarea**: el barato para clasificar la petición y para respuestas cortas; el caro solo cuando haga falta.
- **Contexto corto**: mandar solo la organización y el tablero en uso; resumir el chat cuando crezca.
- **Límites**: tope de mensajes por usuario y de gasto por compañía al mes, con aviso al 80 %.
- **Lotes** para lo que no urge (reporte semanal de fallas): más barato que en vivo.
- **Sin IA cuando no hace falta**: lo que resuelve una regla o una consulta, que no pase por el modelo.

## 7. Orden sugerido

1. Marca por compañía + catálogo de widgets en texto (sirve aunque no haya IA).
2. `POST /ai/chat` con herramientas de solo lectura y `proponer_tablero` → chat en la página de tableros con vista previa.
3. «Explicar este paro» en Alertas y KPIs.
4. Anomalías estadísticas → explicación con IA.
5. Reporte semanal automático; después, predictivo.

Qué habría que proporcionar: una cuenta en la consola de Anthropic con método de pago y una llave de API, y decidir el tope mensual de gasto.
