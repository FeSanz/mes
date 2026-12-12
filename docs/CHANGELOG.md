# CHANGELOG — mes (frontend)

Formato: `## AAAA-MM-DD — título` · qué cambió · por qué · archivos clave.



## 2026-12-12 — Conectar IA: permisos de cambio por conexión

- Al crear la conexión: «También puede cambiar: Tableros y widgets · Dispositivos y sensores» (solo las áreas que tu rol edita). Sin marcar = solo consulta.
- Cada conexión muestra «Solo consulta» o «Puede cambiar» con fichas para dar o quitar el permiso (dar: solo el dueño, con confirmación; quitar: dueño o quien administra usuarios).
- Paso 4: ejemplos de cambio («Crea un tablero con los sensores de mi dispositivo») y la lista de lo que puede cambiar. Barra de consumo con temas Tableros y Dispositivos; deshacer cuenta como modificación.
- `scripts/gen-widget-catalog.mjs` (nuevo): genera `iot-services-rd/services/ai/widget_catalog.json` desde el registro de widgets (tipos, campos, presets con sus parámetros, valores por defecto) para que el backend arme widgets igual que la app. Correrlo al cambiar widgets: `node scripts/gen-widget-catalog.mjs ../iot-services-rd/services/ai/widget_catalog.json`.
- Archivos: `settings/ai-connector/*`. Backend: `services/ai/mcp_write.js`.

## 2026-12-12 — Selector y vista previa con fondo sólido en oscuro

- En modo oscuro el tema define `--ion-card-background` transparente; el desplegable de `pick-select` y la vista previa de la guía (API para equipos) lo heredaban y se veían transparentes. Ahora llevan fondo sólido propio (claro #fff, oscuro #33374a / #2f3344).

## 2026-12-12 — Dispositivos, selector propio, API para equipos e iconos de sensores

- Dispositivos: tarjetas sin contorno ni franja, con sombra suave y esquinas de 16 px; el estado va en una píldora de color suave. Mosaicos de sensores sin borde; «Sin sensores» con borde punteado; pie con botones grises que se pintan al pasar el mouse. En oscuro la tarjeta toma el tono de la pantalla. Lista con el mismo tono y sombra.
- Dispositivos: filtro por organización (cuadrícula, lista, mapa y conteos), con el número de equipos por organización; se recuerda en el equipo (`localStorage.devicesOrg`). En el mapa, «Ningún dispositivo tiene ubicación» es una etiqueta legible.
- Dispositivos: en cada mosaico manda el icono, dentro de una insignia con el color del sensor o, si no tiene, el de su tipo (temperatura naranja, humedad azul, luz ámbar, sonido morado…); el valor va debajo, más chico.
- Dispositivos → «Histórico»: abre el histórico con los primeros 10 sensores del dispositivo marcados (antes solo el primero); se pueden agregar más a mano hasta 12. Tocar un mosaico sigue abriendo solo ese sensor.
- Histórico de datos: barra de navegación bajo la gráfica (la misma de los tableros) para acercar o recorrer el periodo; sigue al zoom de la gráfica y se conserva al cambiar de vista. Tarjetas con sombra y tono propio, y la gráfica en un panel aparte para que no se confunda con el fondo (también en oscuro). Tabla de un solo tono: la fecha ya no tiene otro fondo, encabezado discreto, fecha en gris con la hora marcada.
- Nuevo `components/pick-select`: selector con el estilo de la app (botón redondeado, lista con búsqueda desde 8 opciones, teclado). Sustituye al `<select>` nativo en Dispositivos y en API para equipos.
- API para equipos: «Vista previa» de la guía para IA antes de copiarla o descargarla (con o sin token); avisos al copiar.
- API para equipos: sección «Iconos de sensores» con tabla buscable (icono, uso, nombre para `icon`, variables que lo eligen); también en la guía Markdown. Al crear una variable nueva el equipo puede mandar `name` e `icon` (backend 2026-12-12).
- Catálogo de iconos: palabras nuevas (accel/acelerómetro, intervalo, pantalla/display, micrófono).

## 2026-12-11 — Conectar IA: guía en 4 pasos y responsiva

- La pantalla ahora guía sola: 1) elige tu IA (Claude Desktop, Claude Code, Cursor, VS Code u otra) con lo que necesitas instalado; 2) crea tu conexión; 3) pasos cortos para esa IA y la configuración en un bloque de código oscuro con «Copiar» (el token se pone solo); 4) preguntas de ejemplo para probar y lo que la IA puede consultar.
- Configuración correcta por cliente: VS Code usa `servers` con `type: http`; Claude Code se agrega con `--scope user` (sirve en todos los proyectos).
- Responsiva y a todo el ancho: desde 1100 px, pasos 1, 2 y 4 a la izquierda y la configuración (3) a la derecha; letra fluida (más grande en 2K). En celular los campos y botones van a lo ancho, las IAs se acomodan en dos renglones y el código hace salto de línea. Prefijo de estilos `cai-`.
- Claude Desktop: la versión actual ya no trae «Desarrollador → Editar configuración». Los pasos dicen abrir la carpeta con Windows + R (rutas para copiar: `%LOCALAPPDATA%\Claude-Data`, `%APPDATA%\Claude`, Mac) y cómo agregar «mcpServers» si el archivo ya tiene contenido, con ejemplo.
- «Copiar prompt» en el paso 3: un prompt por cliente para que una IA con acceso a archivos (pestaña Code de Claude Desktop, Claude Code, Cursor) haga respaldo, agregue el bloque «mes» sin borrar lo demás y valide el JSON.
- Pantalla ancha sin huecos: la columna izquierda lleva pasos 1, 2, 4 y las conexiones; la derecha, la configuración.
- Cupo diario: cada conexión muestra «Hoy N de M · quedan R» con barra (amarilla al 10 %). Quien administra usuarios fija las consultas por día de la empresa (junto al interruptor) y un límite propio por conexión (casilla en cada fila; vacía = el de la empresa).
- Letra de 14 px (15 px en 2K), como las demás pantallas. Interruptor de la empresa y «Consultas por día» en el mismo renglón. Quien administra usuarios ve una sola lista «Conexiones de la empresa» (las suyas marcadas «Tú», las de otros con su nombre) y ajusta el límite por día de cada una; los demás ven «Mis conexiones».
- Todo lo que se copia avisa con un toast («Copiado», «Pregunta copiada…», «Prompt copiado…»; si falla, «No se pudo copiar»). «Copiar prompt» se activa hasta crear la conexión del paso 2 (el prompt lleva el token). Los pasos a mano van en un recuadro con números marcados bajo «o hazlo a mano».
- Conexiones: el límite por conexión queda de solo lectura (chip «200/día»). Barra de consumo a todo el ancho de la tarjeta, por colores según el tipo de consulta (Panorama y turno, Producción, Paros y OEE, Sensores) con leyenda y conteo. «Ver actividad» abre una línea de tiempo de los últimos 7 días (hora, consulta, filtros, ms o error), agrupada por día.
- Selector «Por tema / Por acción» en la barra: por acción cuenta Consultas, Creaciones, Modificaciones y Eliminaciones (por el verbo de la herramienta: `crear_`, `pausar_`, `borrar_`…). Hoy todo es consulta; queda listo para acciones futuras. Cada renglón de la línea de tiempo lleva su etiqueta de acción.
- Archivos: `settings/ai-connector/*`.

## 2026-12-11 — «API para equipos» en blanco con bloqueador de anuncios

- La pantalla usaba clases `ad`, `ad-card`, `ad-side`… y los bloqueadores de anuncios (uBlock, AdBlock) las ocultan: en Chrome con bloqueador se veía vacía. Prefijo cambiado a `apd` (`settings/api-docs/*`). No usar clases que empiecen con `ad`/`ads` en ninguna pantalla.

## 2026-12-11 — Pantallas que no abrían en pestañas viejas

- Una pestaña abierta antes de un despliegue pedía archivos de pantalla que ya no existen y el clic no hacía nada (visto con «API para equipos»). Ahora, si una pantalla no se puede descargar, se recarga esa dirección una vez (`withNavigationErrorHandler` en `main.ts`, marca en `sessionStorage` para no repetir).
- Revisado: permisos de «API para equipos» correctos (Administrador, Integrador y Master tienen `api`).

## 2026-12-11 — Redimensionar solo desde las esquinas, estilo «recortar»

- Sin línea alrededor del widget: al pasar el mouse solo aparecen 4 escuadras finas en las esquinas (azules al tomarlas) y el asa de 6 puntos. Ya no hay asas en los lados.
- Archivos: `widgets/dashboard-grid/dashboard-grid.component.ts/scss` (asas `nw,ne,se,sw`).

## 2026-12-11 — Tablero: mover y redimensionar al pasar el mouse; barra en nuevo orden

- **Sin botón «Organizar»**: con mouse (pantalla de 12 columnas) y permiso de editar tableros, al pasar por un widget se ve una línea alrededor, el asa de 6 puntos arriba al centro (para moverlo) y cuadros en las esquinas. Se redimensiona desde las 4 esquinas y los lados. El acomodo se guarda solo, como antes.
- Secciones y tamaño de todos los widgets siguen en ⋮ → «Secciones y tamaño» (con «Listo» para terminar). En celular y táctil no cambia: «Organizar» sigue en ⋮.
- **Barra del tablero**: Agregar widget · fechas · en vivo · tema · configuración · ⋮.
- Archivos: `widgets/dashboard-grid/dashboard-grid.component.ts/scss` (`hoverEdit`, asa `.dg-grip`, asas `nw,ne,e,se,s,sw,w`), `production/monitoring/monitoring.page.html/ts` (`hoverEdit`).

## 2026-12-10 — Conectar IA (conector MCP de solo lectura)

- Pantalla nueva **Ajustes → Conectar IA** (`settings/ai-connector`): encender el acceso de la empresa (con `users·admin`), crear conexiones con nombre y vigencia (el token se ve una sola vez), configuración lista para Claude Code, Claude Desktop y Cursor/VS Code, lo que la IA puede consultar según el rol, mis conexiones y las de la empresa con «Revocar».
- Área de permiso nueva **Acceso por IA** (`ai`) en roles y permisos por usuario (grupo «Equipos y datos»).
- Menú: «Conectar IA» si el rol tiene `ai` o administra usuarios.
- Archivos: `settings/ai-connector/*`, `services/permissions.service.ts`, `settings/users/role-admin.ts`, `app.routes.ts`, `app.component.html`.

## 2026-12-09 — Formulario de eventos más simple

- Sin tarjetas ni bordes extra: nombre y estado arriba, severidad como opción neutra con un punto de color, descripción solo si se pide. Dos secciones: «Se dispara si» y «Avisar por».
- Tiempo único del evento «Durante al menos (min)» (antes un «Por (min)» por condición que el servidor no respetaba por separado) y nuevo «Se resuelve tras (min)».
- Operadores «entre» y «fuera de» con mínimo y máximo. Debajo del valor se ve el último dato («Ahora: 21.1»).
- Correo: «Para» sirve para ambos correos; botones para insertar `{valor}` `{variable}` `{dispositivo}` `{limite}` `{hora}` `{evento}`. Repetir en una línea («cada 30 min»).
- Grupos: «+ Condición» dentro de cada grupo; quitar la última condición quita el grupo. Validación con mensaje concreto (máximo ≥ mínimo, minutos ≥ 0, repetir ≥ 1).
- Archivos: `integrations/modules/events/events.page.*`, `models/event-rule.ts`.
## 2026-12-08 — Consumo de datos como tablero

- Ocupa todo el ancho (antes tope de 1400 px) y se acomoda en 2K, escritorio y móvil.
- Filtros: empresa (solo la plataforma), plantas (una, varias o todas) y periodo (Hoy por hora, 7 / 30 / 90 días o fechas, máx. 92 días). Se recuerdan en el equipo.
- Indicadores del periodo (lecturas, promedio por día u hora, tráfico guardado estimado, sensores con datos, guardado total, último dato; BD completa solo plataforma).
- Gráfica de tráfico por planta (barras apiladas en SVG propio, sin librería; promedio y detalle al pasar el cursor), dispositivos y sensores con más tráfico, tarjeta por planta con mini serie y su parte del periodo. El detalle en tabla sigue abajo, filtrado por las plantas elegidas, con columna «En el periodo».
- Archivos: `settings/usage/usage.page.*`.

## 2026-12-08 — Tableros: los números cargan sin esperar a las gráficas

- Causa: todos los widgets pedían sus datos en UNA sola petición (`POST dashboards/data`, 47 consultas en el catálogo) y el contador, la métrica, etc. esperaban a la gráfica más lenta: ~6 s.
- `DashboardDataService`: los últimos valores van en su propia petición y las series / mapas de calor en grupos de 4, en paralelo. Medido desde el equipo local contra la BD de Render: valores actuales listos en 1.8 s (antes 6.1 s); en Render la conexión a la BD es interna y es más rápido.
- Métrica: muestra el número en cuanto llega el último valor; la tendencia aparece después (si falla, el número se queda).
- Archivos: `services/dashboard-data.service.ts`, `widgets/metric/metric-widget.component.ts`.

## 2026-12-08 — Tableros: sin trabarse al volver de otra pestaña

- Causa: con la pestaña en segundo plano, cada dato en vivo redibujaba las gráficas completas (la de «Piezas por lectura» del catálogo, ~0.5 s por dato). El navegador acumula ese trabajo y al volver se ejecutaba todo junto (medido: 110 datos = 9.8 s congelado). Además, al reconectar el canal de cambios se reconstruía el tablero entero aunque no hubiera cambios.
- `RealtimeService`: con la pestaña oculta los datos no se entregan; se guardan hasta 120 y al volver se entregan de una vez (100 datos = 42 ms). Si fue más de 20 s, se llenó o la conexión estuvo caída (pestaña congelada) se avisa `realtime:stale` y el tablero refresca sus datos una sola vez. La reposición del último valor no corre con la pestaña oculta.
- Gráficas (`ChartsComponent`): el dato se guarda al momento y se redibuja como máximo una vez por segundo (más espaciado si dibujar tarda: 8× lo que tardó, hasta 10 s); sin animación cuando es pesada. Se quitó un recorrido de todos los puntos por dato que no se usaba.
- Tablero: al reconectar el canal de cambios compara los widgets guardados con los mostrados y solo reconstruye si cambiaron.
- Reloj, tiempos de alertas, disponibilidad y KPI no trabajan con la pestaña oculta.
- Archivos: `services/realtime.service.ts`, `services/web-socket.service.ts`, `components/charts/charts.component.ts`, `production/monitoring/monitoring.page.ts`, `components/alerts-feed`, `components/availability-card`, `widgets/kpi`, `widgets/content/clock-widget`.

## 2026-12-08 — Solicitudes de acceso (alta de clientes nuevos)

- Login: «¿No tienes cuenta? Solicitar acceso» abre `/solicitar-acceso` (sin sesión): nombre, correo, teléfono, compañía, primera planta y comentarios. El correo no puede existir en usuarios ni en otra solicitud viva.
- Llega un correo para confirmar; el enlace `/solicitar-acceso/:token` confirma y avisa a la plataforma.
- Nuevo «Solicitudes de acceso» en el menú (bajo Usuarios, con contador), solo para el equipo de la plataforma: pestañas Pendientes / Aprobadas / Rechazadas / Sin confirmar; Aprobar o Rechazar (con motivo). Revisa nuevas al navegar y cada 2 min, con aviso.
- Al aprobar se elige: **Unir a una organización** (compañía existente, una o varias de sus organizaciones y el rol; útil para compañeros sin usuario) o **Compañía propia** (crea compañía, planta y lo deja como Super Administrador con rol administrador; solo ve lo suyo). Si la empresa que escribió coincide con una existente, se propone unirlo. En ambos casos recibe la invitación para fijar contraseña. Las aprobadas muestran en qué compañía y organización quedaron.
- Consumo: la tarjeta «Base de datos» solo aparece si la API la envía (plataforma).
- Archivos: `request-access/*`, `settings/access-requests/*`, `app.routes.ts`, `app.component.*`, `login/login.page.*`, `settings/usage/usage.page.html`.

## 2026-12-08 — Mapa de ubicación: pantalla completa

- Botón de maximizar en el mapa de organizaciones y dispositivos (`app-map-picker` con `tools`): el mapa cubre toda la pantalla (se mueve a `<body>` para salir del modal) con buscador, satélite y «mi ubicación».
- Abajo: coordenadas, «Cancelar» y «Aceptar». Aceptar deja el punto en el formulario (falta Guardar del modal para guardarlo); Cancelar o Esc regresa al punto que había, sin cerrar el modal.
- El pin y el punto de referencia llevan su estilo en línea para verse igual fuera del componente.

## 2026-12-08 — Organizaciones y dispositivos: logo y mapa grande; logo en tableros y PDF

- Mapa para fijar puntos (`components/map-picker`): buscador de lugares o coordenadas («19.43, -99.13»), vista Mapa/Satélite (se recuerda), «mi ubicación» y pin arrastrable. Nuevo `app-location-field`: latitud y longitud escritas + mapa de 420–440 px.
- Registros → Organizaciones: un solo modal con logo (subir, cambiar, quitar), datos y mapa grande; ya no abre un segundo diálogo. La dirección se llena sola al fijar el punto mientras no la escriban. El logo se guarda con `PUT admin/organizations/:id` (solo Super Administrador). Se corrigió que al editar el método de trabajo siempre quedara «Procesos».
- Usuarios → Organizaciones: el modal suma «Ubicación en el mapa» (antes remitía a Registros).
- Los dos modales de organización son grandes (hasta 1400 px × 94 % del alto) y en dos columnas: datos a la izquierda y el mapa a todo lo alto a la derecha, sin scroll. En pantallas angostas pasan a una columna con el mapa de 60 vh. `app-location-field` / `app-map-picker` con `[height]="0"` llenan el alto disponible.
- Dispositivos: el editor muestra el mapa grande abierto (se puede ocultar y se recuerda); punto gris = la planta del dispositivo.
- Dispositivos en pantalla ancha (≥ 1000 px): el editor crece (hasta 1500 px × 94 % del alto) y pasa a dos columnas: datos y sensores a la izquierda (con su propio scroll), el mapa a todo lo alto a la derecha. «Ocultar mapa» lo regresa a una columna; en pantallas angostas el mapa sigue debajo de la ubicación.
- Tableros: logo de la organización junto al título (también en modo TV y enlace compartido). PDF: encabezado con logo, nombre de la organización, tablero y fecha.
- Archivos: `components/map-picker/*`, `settings/registros/organizations/*`, `settings/users/users.page.*`, `production/devices/devices.page.*`, `production/monitoring/monitoring.page.*`, `widgets/dashboard-snapshot.ts`.

## 2026-12-08 — Exportar PNG/PDF: fondo del tablero correcto

- El fondo salía negro (parecía tema oscuro) en tableros con fondo degradado o con manchas: el lienzo solo acepta colores sólidos y ignoraba el CSS (`radial-gradient(...)`). Ahora `paintBackground` (`widgets/dashboard-snapshot.ts`) dibuja ese fondo con un div del mismo tamaño; si falla, usa el último color sólido o blanco.

## 2026-12-07 — Tableros: vista previa de tablero vacío

- «Sin widgets» pasa a un estado vacío: esqueleto punteado de un tablero y, al centro, un «+» con «Aún sin widgets · Ábrelo para agregar el primero».
- Si el tablero tiene fondo propio, los colores siguen a ese fondo (claro u oscuro); si no, al tema de la app.

## 2026-12-07 — Tableros: arrastre sin retraso

- La tarjeta completa sigue al cursor: la copia que se arrastra vive dentro de la cuadrícula (`cdkDragPreviewContainer="parent"`) para conservar su diseño, y sin la transición de `transform` que la hacía ir detrás del mouse.
- En su lugar queda la misma tarjeta tenue y punteada; las demás se acomodan con una transición corta.

## 2026-12-07 — Tableros: asa para reordenar; pausa más grande; escala de un color

- Vista Tableros: asa de 3×2 puntos arriba al centro de cada tarjeta, visible al pasar el mouse (en táctil, tenue). Se arrastra para cambiar el orden; guarda con `PUT dashboardsGroup/order` (el mismo de «Ordenar» del menú) y el menú se actualiza. Solo con «Orden del menú», sin filtros y con permiso de edición. Prueba para usarla luego en los widgets.
- Widgets: botón de pausa de 20 a 28 px (icono 15 px) y con más aire respecto a los tres puntos.
- Escala «Un color» (`unico`): un solo color en todo el rango, sin degradado; «Agregar color» suma el siguiente a la mitad del rango y la vuelve escala. Ahora se puede quitar tramos hasta dejar uno.

## 2026-12-07 — Widgets: siempre escala de color

- Gauge, termómetro, nivel, barra e indicador: sin «Degradado» ni «Por zonas»; siempre **Escala** (`colorMode: 'scale'`). Los widgets guardados con los modos anteriores se dibujan con escala.
- Escala por defecto según el dato (`guessScalePreset` en `widgets/color-scale.ts`): temperatura → Temperatura; nivel/agua/humedad/flujo → Frío; presión → Violeta; potencia/energía/corriente/vibración → Calor; velocidad/producción/% → Verde; si no se reconoce, Temperatura.
- Editor: se quitaron los colores de mínimo y máximo. La escala automática se rehace al cambiar sensor, mínimo o máximo mientras no se edite a mano; si se elige otra escala, se respeta.
- Escalas Calor, Frío, Verde, Semáforo y Violeta de los indicadores sin el tono casi blanco (el número no se leía). El mapa de calor conserva sus paletas.
- Tabla de sensores: el punto de cada fila usa la escala del dato; se quitaron sus colores de mín./máx. (también en el modal anterior del tablero).

## 2026-12-07 — Perfil: cuánto dura la sesión

- «Sesiones abiertas» dice «Se cierra sola tras 30 días sin uso; cada uso renueva el plazo» (plazo del servidor).
- Cada sesión muestra «Vence el … si no se usa».

## 2026-12-07 — Sesiones: 48 h sin uso, cerrar por equipo y conteo

- La sesión se cierra tras 48 h sin actividad (antes 8 h desde que se entró).
- Usuarios (Master): cada equipo con sesiones abiertas tiene «Cerrar sesión»; el de quien consulta dice «Este equipo».
- Perfil y Usuarios muestran cuántas sesiones abiertas hay.
- Si la sesión del navegador es anterior al registro, Perfil pide salir y volver a entrar para verla.

## 2026-12-07 — Históricos: explicar «Agrupar»

- «Cada lectura (dato crudo)», hasta 5 000 por sensor; el backend pone tope de 50 000.
- Al pasar el puntero sobre «Agrupar» se explica la opción; «Automático» dice el lapso que usa.

## 2026-12-07 — API para equipos: librerías y errores por protocolo

- Sección «Librerías» (ESP32 Arduino/IDF, Python, JS, terminal) para HTTP y MQTT.
- Errores separados: HTTP (códigos) y MQTT (CONNACK, SUBACK, desconexión y datos descartados sin aviso).
- La guía .md incluye ambas.

## 2026-12-07 — Eventos y dispositivos: textos más claros

- Reglas de Eventos: «Dispositivo» (el equipo) y «Variable» (antes «Sensor»); sin variables dice «Sin variables aún».
- Dispositivo: basta el nombre o el código (sin nombre se usa el código).
- Sin variables, el editor avisa que se crean solas con el primer dato.

## 2026-12-07 — Sesiones abiertas: ver y cerrar

- Perfil: tarjeta «Sesiones abiertas» (navegador/equipo, última actividad, inicio) con «Cerrar» y «Cerrar las demás».
- Usuarios (Master): la misma lista en «Actividad y tema» con «Cerrar todas»; la tabla muestra sesiones abiertas en lugar de ingresos.
- Restablecer contraseña: casilla «Cerrar sesión en todos los equipos» (marcada).
- Salir cierra la sesión también en el servidor.
- Componente `settings/user/sessions-list.component.ts`.

## 2026-12-07 — Contador: «Suma 1 por cada dato»

- «Cómo cuenta»: suma el valor de cada dato / suma 1 por cada dato (nuevo, `countMode: count`) / el dispositivo manda el total.
- El modo nuevo usa la agregación `count` del backend y en vivo suma 1 por lectura.

## 2026-12-07 — PNG/PDF del tablero sin congelar, con avance

- La captura va widget por widget sobre un lienzo y cede el hilo entre cada uno; el aviso muestra % y barra.
- Incluye las secciones y sus encabezados (antes solo la cuadrícula principal).
- Se omiten overlays cerrados (calendario de las gráficas): tablero de prueba de 19 s con trabas de 6.6 s a 6 s y trabas < 1 s.
- Las fuentes se incrustan una sola vez; el PNG se descarga como Blob.

## 2026-12-07 — Restaurar respaldo toma el último guardado

- Al salir de «Organizar» se crea un respaldo (el servidor no duplica si nada cambió).
- «Restaurar respaldo» muestra la lista (Guardado / Antes de restaurar / Antes de migrar, con fecha y widgets) para elegir.
- Restaurar respalda antes el estado actual, se puede deshacer.

## 2026-12-07 — Usuarios: el switch «Activo» ya no parece regresarse

- El estado sí se guardaba. Lo comprobé en la BD y con un clic real en el arnés.
- La causa: con el filtro «Activos», el usuario desactivado desaparecía de la lista y la fila de abajo, que está activa, ocupaba su lugar. Parecía que el switch se había regresado.
- Ahora quien cambia de estado se queda a la vista, atenuado y con la etiqueta «Inactivo», hasta que cambies el filtro o recargues (`justToggled`).
- Botón de editar más visible: borde, fondo de color, ícono relleno, junto al switch. La columna se llama «Editar».
- `settings/users/users.page.{ts,html,scss}`.

## 2026-12-07 — Organizar widgets: colocación libre

- La cuadrícula pasa del modo `top` (gravedad) a `float`:
  - Cada widget se queda donde se suelta, con huecos arriba o a los lados.
  - Si cae sobre otro, ese baja; ya no se intercambian.
  - Antes no se podía dejar un widget más abajo sin otro encima, y uno del mismo tamaño reemplazaba al existente.
- Al organizar, la página entera es cuadrícula: alto mínimo de 70vh (240 px en secciones).
- Al arrastrar, se agregan filas libres (60vh) debajo del último widget. Son parte de la cuadrícula: gridstack toma el `min-height` del CSS como filas.
- Lo que se arrastra a una zona libre de abajo o a la derecha se queda ahí. Los tableros guardados conservan su acomodo.
- `widgets/dashboard-grid/dashboard-grid.component.{ts,scss}`.
- Probado con arrastre real:
  - Un widget que se baja 5 filas se queda con el hueco.
  - Al soltar uno sobre otro del mismo tamaño, toma su lugar y el otro baja.

## 2026-12-07 — Usuarios: actividad, equipos y tema (solo Master)

- Solo el rol **Master** ve esto. El servidor lo confirma con `master: true` en `GET /users`. Los demás roles no reciben estos datos ni pueden cambiar temas.
- **Resumen**: tarjetas «En línea», «Sin su contraseña» y «Con la app». Al tocarlas, filtran la tabla.
- **Filtros**: contraseña (ya creó la suya o debe crearla), último ingreso (en línea, 7 días, 30 días, más de 30, nunca), equipos (con la app, solo navegador, sin registro) y tema.
- **Columnas**:
  - Último ingreso: relativo, con el número de ingresos y la fecha completa al pasar el cursor. Se puede ordenar.
  - Equipos: celulares y navegadores.
  - Tema: muestra el tema y lo cambia.
- **Editar usuario**: bloque «Actividad y tema» con:
  - Último ingreso, última actividad, ingresos, contraseña (con fecha), alta y tema.
  - La lista de equipos: modelo, sistema, versión de la app, última vez e ingresos.
- **Temas**:
  - El modal de tema define el tema de un usuario o el **tema por defecto** de la compañía, con la opción «aplicar a todos».
  - El tema asignado se aplica en la app del usuario en ≤ 1 min (`session-sync` + `assigned`). Su propio cambio reciente no se pisa.
- **Equipos**: `services/client-device.service.ts` reporta el equipo al entrar y al abrir con sesión (`POST /session/device`).
- Archivos: `settings/users/users.page.*`, `settings/users/user-activity.ts`, `services/session-sync.service.ts`, `services/theme.service.ts`, `services/client-device.service.ts`, `app.component.ts`.
- Notas de la revisión con Ángel: `docs/revision-angel-2026-12-07.md` (sin corregir aún).

## 2026-12-07 — Tema claro/oscuro en Tableros y esquinas del menú

- Página «Tableros»: botón de tema (`app-theme-toggle`) a la derecha de «Nuevo», como en las demás pantallas. `production/dashboards/dashboards.page.ts`.
- Menú: el contenedor interno de Ionic (`ion-menu::part(container)`) es rectangular y su sombra dibujaba esquinas cuadradas detrás del redondeado del panel. Se quita esa sombra, el contenedor toma el mismo redondeado y la sombra pasa al panel. En celular sigue sin redondeo. `app.component.scss`.
- Probado en el arnés: el botón cambia a oscuro; esquinas superior e inferior derechas limpias.

## 2026-12-07 — Tableros: lista o cuadrícula, opciones, orden y filtros

- **Vista:** cuadrícula (tarjeta con vista previa) o lista (una fila por tablero con vista previa pequeña; en celular sin vista previa). Se recuerda junto con el orden (`localStorage.dashListPrefs`).
- **Opciones (⋮)** en cada tablero: Abrir, Abrir en otra pestaña y, según permisos, Editar, Compartir y Eliminar. Las tres últimas reutilizan las del menú: la página manda `dashboards:action` y `AppComponent` abre el mismo modal / confirma igual.
- **Buscar** por nombre, descripción, organización o tipo de widget (sin acentos, todas las palabras). **Filtros:** organización (solo si hay más de una) y contenido (categorías de widget presentes). **Orden:** del menú, nombre, organización, más recientes, más widgets. «Quitar filtros» y el conteo «N de M».
- La tarjeta pasa de `<button>` a `div role="button"` (con Enter) para poder llevar el botón de opciones dentro.
- `production/dashboards/dashboards.page.ts`, `app.component.ts`.
- Probado en el arnés: buscar «scada», filtrar gráficas, ordenar por nombre y por widgets, opciones → Editar abre el modal; lista en escritorio y celular.

## 2026-12-07 — Menú: tablero abierto marcado otra vez

- Desde que la dirección usa el id público (`/dashboard/t…`), `routerLinkActive` comparaba contra `/dashboard/<número>` y ningún tablero quedaba marcado. Ahora el elemento se marca con `currentDashId` (id numérico de la dirección actual). También se quitó el `routerLink` numérico, que navegaba dos veces junto con `GoToDashboards`. `app.component.html`.
- Probado en el arnés: al abrir el tablero 30 se marca «Monitoreo de planta»; al cambiar a otro, se marca el nuevo.

## 2026-12-07 — Tableros: vista previa en cada tarjeta y «Ver todos» cierra el menú

- **«Ver todos»** (menú → Tableros) cierra el menú y abre `/dashboards`. `app.component.{html,ts}` (`openAllDashboards`).
- **Tarjetas a todo el ancho:** se quitó el ancho máximo de 1400 px; las columnas se multiplican en pantallas grandes (4 en 2K) en vez de dejar márgenes. En celular la tarjeta se apila.
- **Vista previa:** cada tarjeta lleva a un lado la información (nombre, organización, descripción, número de widgets y secciones) y al otro un esquema del tablero: posición y tamaño reales de cada widget, con los colores del tablero y un trazo según el tipo (gráfica, gauge, tabla, banner…). Es un SVG estático: una sola petición para todos (`GET dashboardsGroup/previews`), sin datos de sensores ni widgets montados; se guarda en memoria al volver a la página. `production/dashboards/dash-thumb.component.ts`, `dashboards.page.ts`.
- Probado en el arnés: 2560×1440 claro y oscuro, 1400×900 y celular; «Ver todos» termina en `/dashboards` con el menú cerrado.

## 2026-12-07 — Menú sin fondo y organización única como texto

- **Menú:** se quita el fondo propio del menú y el encabezado de color que había detrás; el panel queda pegado a la orilla izquierda, sin margen y solo con las esquinas derechas redondeadas. `app.component.{html,scss}`.
- **Una sola organización:** si el usuario tiene una organización, no se muestra el combo; aparece su nombre como texto (clase global `.org-one` en `global.scss`). Pantallas: Nuevo tablero, Generar con IA, Eventos, Histórico, KPIs, Alertas, Historial de alertas, Dispositivos (formulario) y Registros (turnos, centros de trabajo, órdenes, máquinas). Con dos o más, el combo sigue igual.
- Las pantallas de Fusion no se tocaron.
- Probado en el arnés: menú en tema claro y oscuro; cada pantalla con una organización forzada en el componente.

## 2026-12-07 — Métrica adaptable al alto de la celda

- En la cuadrícula la métrica elige qué mostrar según el alto: muy baja solo valor; baja + variación; media + tendencia; alta + nombre del sensor. El tamaño del valor sale del alto y del ancho, y la tendencia ocupa el espacio que sobra. Fuera de la cuadrícula (vista anterior) queda igual. `widgets/metric/metric-widget.component.ts`.
- Antes, en 3 filas el contenido completo no cabía y el ajuste automático la dejaba al ~42 %: se veía diminuta.
- Probado en el arnés: tableros 30 y 32 y vista previa a 90, 125, 170, 240 y 340 px; cabe sin reducirse de más en todos.

## 2026-12-07 — Sparkline: periodo en la barra

- El selector de periodo («Última hora», «Hoy»…) pasa del cuerpo a la barra del widget, junto al título, como en la gráfica de serie de tiempo; dentro del cuerpo se cortaba en celdas bajas. `components/sparkline/sparkline.component.html`.

## 2026-12-07 — Vista previa del editor igual al tablero y widgets bajos sin cortes

- **Causa del contador cortado:** dentro de la cuadrícula, el cuerpo de los widgets con encabezado (WidgetShell) conservaba un alto mínimo de 140 px de la vista de lista; en celdas bajas el valor se salía por abajo y el ajuste automático no lo veía. Ahora el cuerpo no tiene alto mínimo y recorta. `dashboard-grid.component.scss`.
- **Celdas bajas (≤ 170 px):** se oculta el pie «Última actualización» de los widgets con encabezado y, en la sparkline, el pie y el nombre repetido; así el valor no se encoge de más.
- **Vista previa a tamaño real:** el editor recibe las medidas de la cuadrícula (`PreviewBox`) y dibuja el widget con su tamaño en el tablero (al editar) o el tamaño con que nace (al crear), con las mismas reglas, zoom y ajuste automático; si no cabe a lo ancho se reduce y lo indica. `widget-editor.component.*`, `monitoring.page.ts`.
- `defaultWidth()` en `widget-layout.ts` (antes una tabla dentro de la página).
- La caché del ajuste automático cambia de clave (`dashFit2`) para que no se reutilicen los valores calculados con el alto mínimo anterior.
- Probado en el arnés (tableros 30 y 32, tema oscuro): contador y sparkline completos; auditoría sin textos fuera de su caja salvo la métrica de 3 filas, que sigue viéndose pequeña (su contenido no cabe ni al zoom mínimo).

## 2026-12-07 — Exportar a PNG/PDF: SVG con sus estilos y gráficas con leyenda

- **Causa 1 (SCADA y demás SVG):** `html-to-image` copia cada `<svg>` sin los estilos calculados de su interior; lo que venía de hojas de estilo (color y alineación de textos, `fill: none` de tuberías) se perdía: textos sin contraste y manchas negras. `captureElement` ahora fija esos estilos en línea antes de capturar y los quita después. `widgets/dashboard-snapshot.ts`.
- **Causa 2 (gráficas con leyenda):** ApexCharts pone `data:collapsed` en la leyenda; ese atributo invalida el XML de la captura y no salía ningún archivo («No se pudo generar»), ni del widget ni del tablero completo que lo contuviera. Se quita durante la captura y se devuelve.
- **Vista previa del editor** más ancha y alta para SCADA y mapa de planta. `widget-editor.component.{html,scss}`.
- Probado en el arnés, tema oscuro, tablero 32 (catálogo): los 33 widgets exportan uno por uno (antes fallaban 2) y el tablero completo también (antes fallaba).

## 2026-12-07 — Pasos para conseguir la llave

- Pantalla de la llave del asistente: desplegable «Pasos» por proveedor (cuenta, saldo, crear llave, pegarla). `widgets/dashboard-ai/ai-setup.component.ts`.

## 2026-12-07 — Enlace para conseguir la llave del proveedor

- Pantalla de la llave del asistente: bajo el proveedor sale el enlace a su página de llaves (Claude Console, OpenAI, Groq; Ollama a su descarga) con «Copiar enlace» y «Abrir» (pestaña nueva). `widgets/dashboard-ai/ai-setup.component.ts`.

## 2026-12-07 — Pizarra adaptable, modelo de Claude seleccionable y «Reorganizar con IA» siempre visible

- **Texto · Pizarra**: llena el contenedor a lo ancho y alto; si el texto no cabe se desplaza dentro y el marco inferior siempre se ve (antes se cortaba). `widgets/content/text-widget.component.ts`.
- **Llave del asistente**: con Anthropic el modelo se elige de una lista (Opus 5.5, Sonnet 5.5, Haiku 5.5, Fable 5.2); los demás proveedores siguen con texto libre.
- **Nuevo tablero**: el modal es más alto y «Generar con IA» ocupa un solo renglón; ya no hay scroll interno en escritorio.
- **Reorganizar con IA**: aparece en ⋮ y en Configuración para quien puede editar tableros, aunque el asistente esté apagado; en ese caso lo dice y al SuperAdmin le muestra la llave del proveedor ahí mismo.
- Probado en el arnés (tablero 30, solo lectura).

## 2026-12-07 — Vista general de tableros, IA dentro de «Nuevo tablero» y «Reorganizar con IA»

- **Vista general** `/dashboards` (`production/dashboards/dashboards.page.ts`): todos los tableros en tarjetas; sin tableros ofrece «Nuevo tablero» y «Generar con IA». Se llega desde el icono de cuadrícula en el encabezado «Tableros» del menú. La lista viene de `DashboardListService` (la alimenta `app.component`).
- **Eliminar un tablero abierto**: se sale al primer tablero que quede; si no queda ninguno, a `/dashboards`. `homePath()` y `DashboardGuard` (tablero que no existe o no es tuyo) también llevan ahí en vez de a `/login`.
- **Se quitó el botón «Crear con IA» del menú.** Ahora es una sección «Generar con IA» dentro de «Nuevo tablero» (usa la organización elegida ahí). Con el asistente apagado, SuperAdmin ve «Configurar asistente».
- **Reorganizar con IA** (`widgets/dashboard-ai/dashboard-restructure.component.ts`): pestaña en Configuración del tablero y entrada en ⋮. Indicaciones → propuesta con vista previa → «Aplicar». Solo cambia orden y tamaño, puede agregar títulos (separador, encabezado, texto) y tema; no borra ni edita widgets. «Deshacer» devuelve el acomodo anterior (dura hasta recargar la página). Con secciones, solo la principal.
- Proveedor **Claude (Anthropic)** disponible en la pantalla de la llave (lo lista el servidor); ejemplo de modelo `claude-opus-5-5`.
- Probado en el arnés con el modelo simulado: vista general, estado vacío, aplicar y deshacer sobre un tablero de prueba (36 y 37, borrados por la app), salida al eliminar. Falta probar con un proveedor real.

## 2026-12-07 — Configurar el asistente desde «Crear con IA»

- SuperAdmin: el modal «Crear con IA» muestra la llave del proveedor (proveedor, llave, modelo) y «Guardar y encender» cuando el asistente está apagado; encendido, se abre con «Configurar». `widgets/dashboard-ai/ai-setup.component.ts`.
- Antes esa pantalla solo existía en el editor antiguo de widgets (tipo «Asistente IA»), que ya no se abre.

## 2026-12-07 — Crear tablero con IA

- Menú → Tableros → «Crear con IA» (solo con el asistente encendido y permiso de editar tableros): se describe el tablero, «Generar» muestra una vista previa y «Crear» lo guarda. Puede proponer hasta 5 tableros.
- `widgets/dashboard-ai.ts`: catálogo que se envía al servidor (del registro de widgets), acomodo en 12 columnas y conversión del borrador al formato de importar. `widgets/dashboard-ai/dashboard-ai.component.ts`: la pantalla. `AiService.dashboardDraft()`.
- Nada se guarda hasta «Crear»; se usa `POST dashboardsGroup` + `/import` + `/settings` (tema), igual que un tablero importado.
- El asistente no puede usar widgets de control, SCADA, mapa ni imagen.
- Probado con un modelo simulado (el asistente no está instalado en la base de pruebas).

## 2026-12-07 — Pausa por widget alineada con los tres puntos y más discreta

- `WidgetHostComponent` mide el botón de los tres puntos y coloca la pausa a su misma altura y pegada a él (`--wl-top`, `--wl-right`); se vuelve a medir al dibujar, al cambiar de tamaño y al pasar el cursor.
- Botón más pequeño (20 px), sin sombra y gris tenue; conserva el ámbar con «En pausa · hora» (`src/global.scss`).

## 2026-12-07 — Pausa por widget arriba, junto a los tres puntos

- El botón de pausa de cada widget pasa de la esquina inferior izquierda a la parte de arriba, a la izquierda de los tres puntos (`src/global.scss`).
- El encabezado le aparta su hueco (más ancho mientras muestra «En pausa · hora»), así no tapa el selector de rango de las gráficas.

## 2026-12-07 — Cambios de acceso sin volver a entrar

- `services/session-sync.service.ts`: consulta `GET /session/me` cada minuto (con la app a la vista), al navegar y al volver a la pestaña. Si cambió el rol, los permisos, los tableros o las organizaciones del usuario, se guarda en `userData`, se actualizan el menú y la lista de tableros y se avisa «Tu acceso se actualizó». Si ya no puede ver el tablero abierto, sale a su primera pantalla permitida. Cuenta desactivada o borrada → se cierra la sesión.
- `AuthGuard` usa ese servicio (antes solo pedía `permissions/me`, sin organizaciones). Con un backend sin `/session/me` se sigue con `permissions/me`.

## 2026-12-07 — Volver a cargar tableros en el menú

- Sección **Tableros** del menú: botón «Volver a cargar» (gira mientras consulta) que pide de nuevo la lista. Lo ve cualquiera con permiso de ver tableros; «Ordenar» sigue siendo de quien edita. Si la consulta falla se conserva la lista que ya había.

## 2026-12-07 — Compartir desde el menú

- Menú → tres puntos del tablero → **Compartir**: modal solo con los enlaces de ese tablero y sus permisos (crear, guardar, pausar, copiar, eliminar), sin abrir el tablero.
- El panel de compartir pasó a un componente (`widgets/dashboard-share/dashboard-share.component.ts`) que usan el menú y Configuración del tablero → Compartir.
- Permiso: sigue siendo el de **editar tableros** (no hay un permiso aparte para compartir).

## 2026-12-07 — Versión 2.0.0 y redimensionado estable

- **Versión 2.0.0** (antes 0.0.1 en `package.json` y 1.0 en Android/iOS): diseño nuevo de tableros, cuadrícula, roles, compartir, eventos y app móvil. Android `versionCode 2`, iOS compilación 2.
- **Redimensionar widgets**: con las asas laterales (solo ancho) el alto ya no cambia. gridstack sumaba al alto lo que la página se desplazara (rueda o borde de pantalla) con cualquier asa, y el widget crecía o se encogía sin orden. Además, con esas asas la página ya no se desplaza sola ni se abre espacio debajo (`dashboard-grid.component.ts`). La esquina y el asa inferior siguen igual.

## 2026-12-07 — Compartir con Generar/Guardar, identificador de tablero y contraste en tarjetas invisibles

- **Compartir**: «Nuevo enlace» abre una tarjeta sin enlace; se elige nombre y permisos y se da **Generar enlace**. En un enlace existente los cambios (nombre, activo, permisos) quedan como «Cambios sin guardar» hasta dar **Guardar** (o «Descartar»); al guardar avisa «Enlace guardado».
- **Dirección del tablero**: `/dashboard/<public_id>` (p. ej. `t3140989a1`) en lugar del id de la BD. Las direcciones con número siguen abriendo y se cambian solas (`guards/dashboard.guard.ts`, `models/dashboard-ids.ts`). El modo TV usa los mismos identificadores en `ids=`. Tres formas: número = BD, `t…` = tablero, uuid = enlace compartido. Con un backend sin `public_id` todo sigue con el número.
- **Tarjetas invisibles**: el texto heredado del tema se revisa contra el fondo del tablero (antes quedaba blanco sobre fondo claro) y el título usa ese mismo color (`mergeStyles` en `widget-style.ts`).

## 2026-12-07 — Un solo aviso al expirar la sesión

- **Sesión expirada**: un tablero lanza varias peticiones a la vez y cada una mostraba su aviso («Error 401» / «Error 440»), hasta 3 o 4 apilados. Ahora solo la primera avisa («Sesión expirada · Inicia sesión de nuevo») y manda al login (`ApiService.SessionLost`).
- **Avisos repetidos**: `AlertsService` no vuelve a mostrar un aviso idéntico (tipo, título y texto) dentro de 3 s.
- `monitoring.page.ts`: ya no falla en consola si la carga del tablero responde sin `items`.

## 2026-12-07 — Tarjetas invisibles sin encabezado y colores del On/Off

- **Tarjetas invisibles**: el encabezado de la tarjeta también queda transparente (clase `ws-ghost` cuando el fondo es transparente; `widget-style.ts`, `global.scss`).
- **On/Off**: «Color encendido» pasa a Apariencia junto a «Color apagado» (antes estaba en la fila del sensor, en Datos). Por defecto verde encendido y gris apagado. Los widgets existentes conservan su color (se toma del sensor si no hay `onColor`).
- **Piloto de los equipos (banda, etc.)**: usaba el color del sensor, por eso podía verse rojo estando encendido. Ahora usa «Color encendido»; con un «Color apagado» distinto del gris, el piloto se ilumina en ese color al apagar (`equip-art.component.ts`, `onoff.component.ts`).

## 2026-12-06 — Eventos: notificación en la app

- Editor de eventos: interruptor «Notificación en la app» (activo por defecto en eventos nuevos). «Repetir mientras siga activo» ya no depende del correo: aplica a correo y notificación.
- Tarjetas de eventos: etiquetas «App» y «Correo» según lo que manda cada uno.
- App móvil: con la app abierta, la notificación de un evento se muestra como aviso en pantalla y no cambia de página (las alertas de paro siguen abriendo Alertas); al tocarla desde la bandeja abre Eventos.

## 2026-12-06 — Icono en iOS y prueba de tiempo real

- iOS: `AppIcon` (1024 px, sin transparencia) con la misma pirámide del icono web y de Android.
- `realtime.service.spec.ts`: el servicio recibe ya dos argumentos; la prueba no compilaba. Ahora `tsc -p tsconfig.spec.json` pasa y la suite corre (5 de 5).

## 2026-12-06 — Entrada directa con sesión, barra única en celular y tarjetas invisibles

- **Sesión**: `/` y `/login` con sesión abierta van directo al último tablero abierto (`guards/session-start.guard.ts`, `localStorage.lastDashboard` por usuario; se borra al cerrar sesión). Sin último tablero se muestra el login como antes. Si el token venció, la primera petición regresa al login. En el celular las notificaciones se registran al arrancar con sesión.
- **Tablero en celular**: una sola barra (menú, nombre, tres puntos y tema). Fechas, pausar, agregar, organizar y configuración pasan al menú de los tres puntos; en pausa u organizando queda un botón visible para reanudar o terminar. Se quitó la segunda fila.
- **Tres puntos del widget**: con mouse solo aparecen al pasar el cursor por el widget (como la pausa); en táctil y al organizar siguen visibles.
- **Tarjetas invisibles**: casilla en Configuración → General que aplica la forma «Sin recuadro» (sin fondo, borde ni sombra) conservando colores y fondo del tablero.

## 2026-12-06 — Ajustes para celular

- **Tablero**: en celular la barra va en dos filas (menú, nombre y tema arriba; acciones abajo), así se ven el nombre y el botón de tema.
- **Tablero vacío**: tarjeta compacta y arriba; ya no hay desplazamiento.
- **Zoom con dos dedos**: nueva directiva `appPinchZoom` (pellizco, rueda, doble toque, arrastre) en el SCADA ampliado; el visor de imagen ya lo tenía y ahora lo indica en pantallas táctiles.
- **Editar tablero** (menú): el encabezado ya no se aplasta en celular; la organización baja al contenido y cerrar es un icono.
- **Menú**: cada opción navega con `routerDirection="root"` (no apila páginas), por el reporte de menú marcando otra página; no se pudo reproducir.
- **Usuarios**: en celular una sola columna (rol bajo el nombre) y hoja de opciones al mantener presionado o con ⋮: editar, activar/desactivar, restablecer contraseña y eliminar.

## 2026-12-05 — Icono de la app Android

- El icono de la app (lanzador, redondo y adaptable) usa ahora la pirámide del icono web (`assets/icon/isa_95.png`) sobre fondo blanco.

## 2026-12-05 — Pausa por widget, mapa con puntos, entrada de valor, editor sin scroll y consumo de datos

- **Pausa de tiempo real por widget**: `WidgetHostComponent` provee `WIDGET_LIVE` (`widgets/widget-live.ts`) y dibuja el botón ⏸/▶ (abajo a la izquierda, al pasar el cursor; fijo y ámbar «En pausa · HH:mm» mientras está en pausa). `RealtimeService.scope()` y `WebSocketService.SuscribeById(..., live)` dejan de entregar mensajes a ese widget; al reanudar se vuelve a crear y trae lo último. El pie pasa a «En pausa · último dato: …» (shell y heredados). No aplica a widgets de contenido ni a la vista previa. La recarga periódica del tablero tampoco lo toca en pausa.
- **Mapa de planta**: planta opcional (`showPlant`), dispositivos en **su propia ubicación** (`latitude`/`longitude`; sin ella, alrededor de la planta), **puntos propios** (hasta 20, con etiqueta y color; campo nuevo `mappoints` con `app-map-picker`), zoom inicial (automático o fijo), estilo (calles, satélite, oscuro), etiquetas fijas y botones de zoom.
- **Entrada de valor** (control `input`): campo numérico + botón «Enviar» que manda el valor al dispositivo (mismo camino que Interruptor/Deslizador: `POST control/command` → MQTT `comandos/<máquina>/<var>`). Mínimo y máximo opcionales, confirmación y operadores.
- **Texto · pizarra**: color de la pizarra (6 muestras + color libre).
- **Editor de widgets sin scroll**: modal más ancho (`min(1320px, 96vw)`), campos en dos columnas (`.fgrid`), el estilo del Texto bajo los datos, rango en un renglón, iconos de equipo más chicos; con más de 3 sensores la lista se desplaza por dentro. Auditado en 1600×900: todos los tipos en 0 px de desborde.
- **Disponibilidad**: el anillo crece al pasar el cursor, como los demás.
- **Consumo de datos** (`/settings/usage`, menú solo Super Administrador): peso estimado por planta, dispositivo, sensor, tablero, usuario y tablas; lee `GET admin/usage`.

## 2026-12-05 — Contraseña por enlace, SCADA ampliado con su estilo y mapa de calor clásico

- **Usuarios**: al crear o editar a otro usuario ya no se escribe contraseña. Nace con la inicial y, al intentar entrar, el login muestra «Debes restablecer tu contraseña» y le llega el enlace a su correo. Botón **«Restablecer contraseña»** en el formulario (manda el enlace; no entra hasta crearla). Etiqueta «Debe crear su contraseña» en la lista. La contraseña inicial solo la ve un Super Administrador (con el ojo); las reales no las ve nadie (van con hash). Requiere el backend del mismo día.
- **SCADA en pantalla completa**: conserva el fondo y el color de texto que el widget tiene en el tablero (antes tomaba el tema claro/oscuro de la app).
- **Mapa de calor (clásico)**: clic en una celda deja su globo fijo y la marca; otro clic lo quita. Los globos de ApexCharts (todas las gráficas) ahora tienen fondo opaco fijo: con temas de tarjeta translúcida no se leían.
- Probado en 1600×900 y 375×812: aviso en el login con un usuario de prueba, formulario de usuario, SCADA ampliado en el tablero 32 (tema oscuro) y 3 globos → 2 en el mapa clásico.

## 2026-12-05 — Gráfica: la barra de zoom ya no se corta

- `charts.component.scss`: en la cuadrícula, `apx-chart` reserva 10 px arriba para la barra de zoom/desplazar/menú (va con `toolbar.offsetY: -10` y el recorte del widget le cortaba la mitad superior). Probado en 1600×900 y 375×812, tema oscuro.

## 2026-12-05 — PNG por widget, globos fijos en el mapa de calor y API de ingesta con ESP32

- **Descargar PNG en todos los widgets**: nueva opción en el menú ⋮ de cada widget (los del marco común `WidgetShellComponent` y los 12 heredados). El widget solo avisa (`widgets/widget-png.ts`, evento `widget:png`); `MonitoringPage` hace la captura con la misma rutina de «Descargar un widget». En la vista compartida el menú ⋮ no existe: ahí sigue mandando el permiso «widget» del enlace.
- **Mapa de calor**: cada celda elegida lleva un **globo fijo** (día · hora y valor) que se quita al deseleccionarla; con más de 8 celdas el globo queda solo con el valor. Ajuste nuevo en Apariencia: **«Desactivar selección de celdas»** (`noSelect`); con él, el clic solo enseña el globo unos segundos.
- **API para equipos** (`settings/api-docs`): **ESP32 es el ejemplo por defecto** (primera pestaña y primero en la guía .md). Documenta el lote compacto `values`, `ts`, token por cabecera `X-Device-Token`, la respuesta única (`accepted`, `rejected`, `server_time`, `items[].code`) y los códigos 422 / por lectura. Requiere el backend del mismo día.
- Probado en 1600×900, 2560×1440 y 375×812 (navegador de pruebas): 4 globos → 3 al quitar una; PNG descargado desde el menú de un widget nuevo y desde uno heredado.

## 2026-12-05 — Compartir: lista de enlaces (hasta 5 por tablero)

- Pestaña *Compartir*: cada enlace en su tarjeta con nombre editable (para quién es), interruptor Activo/Pausado, copiar, eliminar y sus permisos como botones que se encienden. «Nuevo enlace» hasta llegar a 5 («3 de 5»).
- `monitoring.page.ts`: `shares`, `loadShares/addShare/patchShare/renameShare/toggleShareOption/removeShare`; `ShareLink` en `models/share-link.ts`. Rutas `dashboardsGroup/:id/shares[/:token]`.

## 2026-12-05 — Tablero en `/dashboard/:id`, enlace compartido de solo lectura, tiempo real que se repone, realce y tema

- **Ruta**: el tablero ahora es `dashboard/:groupId`; `monitoring/:groupId` redirige (favoritos y enlaces de TV siguen sirviendo). Menú, alta de tableros y modo TV usan la nueva.
- **Compartir** (Configuración del tablero → pestaña *Compartir*): enlace `…/dashboard/<uuid>` de solo lectura, sin cuenta. Se elige qué puede hacer quien lo abre: pausar en vivo, pantalla completa, tema, rango de fechas, ocultar barra (activos por defecto), modo TV, descargar PNG / PDF / un widget (apagados por defecto). Se puede pausar o generar uno nuevo (el anterior deja de servir).
  - `models/share-link.ts` (`shareTokenFromUrl`, opciones), `guards/dashboard.guard.ts` (uuid → sin sesión; número → `AuthGuard`).
  - Vista pública = `MonitoringPage` en modo `shared`: sin menú ni asistente, sin editar/mover/borrar widgets, una sola petición `GET public/dashboards/<uuid>` y los datos por `POST public/dashboards/<uuid>/data`. Con la dirección de un enlace, `ApiService` no manda al login por un 401 y `PermissionsService.can()` responde `false` (aunque haya sesión).
  - Límite conocido: los widgets que no leen sensores por el lote (KPIs de paros, alertas, disponibilidad, mapa de planta, control) no cargan en la vista pública.
- **Widgets que decían «Sin datos hace…» y al recargar sí tenían dato**: si el socket se caía, lo publicado en ese hueco no volvía a llegar. `RealtimeService` ahora pide el último valor de los sensores activos al reconectar, al volver a la pestaña, al quitar la pausa y cada 3 min, y entrega solo lo más nuevo; la conexión colgada se suelta de inmediato en vez de esperar su cierre.
- **Realce al pasar el puntero**: solo reacciona lo principal, por separado: la cifra (`.ix-val`), el cuerpo que la representa (`.ix-body`: arco, tubo, tanque, esfera) y la aguja (`.ix-needle`, crece desde su eje). Escalas, bandas de color, nombres, metas y tendencias ya no se mueven. Igual en barra, contador, métrica, KPI y Número.
- **Reloj**: la hora (o la carátula) crece al pasar y tiene globo con hora, fecha y zona.
- **Mapa de calor**: al hacer clic en una celda su globo queda fijo unos segundos (también en táctil) y, con una sola celda elegida, el pie muestra su día, hora y valor (con varias, el resumen de antes). `WidgetTipDirective.pin()`.
- **Tema**: un tablero con plantilla que sigue el modo de la app (`theme: 'auto'`) o con «Tema general» ya no hereda los fondos fijos de la organización (un fondo claro fijo lo dejaba claro con la app en oscuro). Los fondos que el propio tablero define se respetan.

## 2026-12-05 — Perfil sin scroll

- `profile-panel`: la cuenta (avatar, nombre, rol, tipo y empresa) va en una sola tarjeta compacta; se quitaron las listas "Cuenta" y "Empresa", que repetían el nombre y el rol.
- Temas en 3 columnas siempre; filas de notificaciones y organizaciones más bajas. Con muchas organizaciones, la lista se desplaza por dentro (máx. 280 px).
- Modal: 1180×610 en escritorio y pantalla completa en teléfono (<768 px). Medido sin desbordar en 2560×1440, 1366×768 y 375×812.

## 2026-12-05 — Realce por pieza, globo opaco y selección en el mapa de calor

- **Realce por pieza**: en los indicadores (gauge, termómetro, nivel) cada trazo del dibujo crece por separado al pasar el puntero (marco, líquido, escala, cifra); las agujas se quedan quietas para no perder su giro. En contador, métrica, KPI, On/Off y barra, cada bloque crece por separado. Reglas en `global.scss`.
- **Globo de los widgets**: fondo fijo y opaco (`#0f172a`, texto claro). Antes tomaba el color de tarjeta del tema, que puede ser transparente.
- **Widget Número**: ahora tiene globo por sensor (valor y hora de lectura) y su cifra crece al pasar. `components/numeric`.
- **Mapa de calor**: clic en una celda la elige y se acumulan; el pie muestra horas elegidas, promedio, mínimo, máximo (y suma si el cálculo es suma o conteo). Clic en un día elige toda la fila; clic en una hora, esa hora de todos los días; ✕ limpia. `widgets/heatgrid`.
- Probado en navegador (tablero 32, consola limpia). En el teléfono solo se instaló: la app pedía iniciar sesión.

## 2026-12-05 — El realce al pasar el puntero ya no agranda todo el widget

- Antes, al acercar el puntero (o tocar) crecía el widget completo. Ahora crece solo la pieza de contenido bajo el puntero: el gráfico del indicador (gauge, termómetro, tanque), la cifra, la tendencia, el icono o piloto de encendido/apagado.
- **SCADA**: crece el símbolo sobre el que pasa el puntero, no el diagrama.
- Reglas en `global.scss` (`.wt-host …`); la directiva `appWidgetTip` no cambió. Probado en navegador: la pieza escala 1.06 (símbolo SCADA 1.14) y el contenedor queda sin transformación.

## 2026-12-05 — Gráficas: leyenda compacta y barra de zoom sin encimarse

- **Leyenda** (las series de colores que se tachan al tocarlas): letra y marcadores más chicos, renglón de 23 px con toda su altura tocable (antes solo respondía el texto). `components/charts` y `global.scss`.
- **Barra de zoom**: sube al hueco bajo el encabezado y ya no tapa la primera línea de la cuadrícula.
- Probado en el teléfono: las burbujas de la gráfica desaparecen al soltar y tocar una serie la oculta o la muestra.
- **PrimeNG se conserva**: lo usan 22 tablas (11 de Fusion, que no se tocan) además de diálogos, selectores y avisos; quitar el plugin las rompería.

## 2026-12-05 — Ajustes tras probar la app en el teléfono

- **Widgets con fondo propio claro**: el texto va oscuro aunque la app esté en modo oscuro (antes los títulos salían claros sobre tarjeta clara). `bgTone()` en `widgets/widget-appearance.ts`, clase `.wa-on-light` en `widget-host` y `global.scss`.
- **Cuadrícula en una columna (móvil)**: la fila no baja de la altura base (52 px), así los tableros con filas compactas ya no recortan los widgets; un diagrama SCADA apaisado toma la altura que pide su proporción. `widgets/dashboard-grid`.
- **Texto en móvil**: en una columna, un widget de texto que no cabe crece hasta mostrarse completo (antes se cortaba abajo, p. ej. «Indicaciones del turno»). `widgets/dashboard-grid`.
- Probado en el teléfono (SM-F711U1): barras del sistema, menú, dispositivos (cuadrícula, lista y mapa) y tableros 30–32.

## 2026-12-05 — App móvil: barras del sistema, menú compacto, gráficas con más ancho y dispositivos en lista o mapa
- **Barras del sistema** (`services/theme.service.ts` → `syncSystemBars()`): la barra de estado y la de navegación ya no son azules; toman el color de la barra de la pantalla (claro u oscuro) con los iconos del tono contrario. Se actualiza al cambiar de tema.
- **Menú**: al desplegar una sección se desliza hasta dejar su contenido a la vista (`accordionChanged`). En celular va pegado al borde, sin esquinas, con filas más bajas y el botón «Salir» siempre visible (el nombre largo ya no lo empuja).
- **Gráficas** (`components/charts`): eje Y compacto (`compactAxis`: 150.00 → 150, 15300 → 15.3k), etiquetas pegadas al borde y menos margen arriba y a los lados: la gráfica gana ancho en celular y PC.
- **Globos**: al soltar el dedo desaparecen de inmediato (los propios de los widgets y los de ApexCharts) y también al abrir el menú.
- **Tableros**: espacio al final para que el último widget no quede bajo el botón flotante de pantalla completa.
- **Histórico**: al deslizar la tabla, la columna fija de fecha tiene fondo sólido y sombra (ya no se encima el texto).
- **Dispositivos**: vistas **Cuadrícula / Lista / Mapa** (se recuerda la elegida). La barra de resumen, búsqueda y vistas queda fija arriba al desplazar. El mapa (`devices-map.component.ts`) pinta un punto por dispositivo con ubicación, del color de su estado.
- Datos de prueba: SCADA de planta completo (54 símbolos, 16 tuberías) en el widget 393; ver `iot-services-rd/docs/CHANGELOG.md` para los dispositivos, histórico y paros sembrados.

## 2026-12-05 — SCADA con equipos ilustrados
- **Símbolos con volumen** (`widgets/scada/scada-symbol.component.ts`): se cambió el dibujo plano por ilustraciones con degradados (pintura, acero, brillos): tanque y tolva de acero con nivel, bomba centrífuga, motor aletado, ventilador, compresor, intercambiador con mirilla, válvula con bridas, medidor de carátula, banda con rodillos, lámpara de panel y valores como pantalla de instrumento. Mismo tamaño y mismos puertos: los diagramas guardados no cambian.
- **Colores**: en bomba, motor, ventilador y compresor el color del nodo es la **pintura** (sin color = azul industrial); el estado lo da el **piloto** (verde en marcha, rojo detenido, gris sin dato). La válvula sigue tomando el color de su estado.
- **Tuberías** con brillo de tubo (`scada-diagram.component.ts`).
- Se corrigió la etiqueta de la forma «Etiqueta» del valor (salía diminuta y encimada).
- `angular.json`: el límite de estilos por componente sube de 20 kB a 40 kB (la compilación de producción fallaba por `devices.page.scss`, 26 kB).
- Datos: el SCADA de ejemplo (widget 393, tablero 32) ahora usa compresor, medidor en línea, etiqueta y materiales de tubería.

## 2026-12-05 — SCADA con más equipos y materiales, widget de KPI y pestaña de correos
- **SCADA** (`widgets/scada`): símbolos nuevos **Compresor** (encendido/velocidad), **Intercambiador** (serpentín, muestra su valor) y **Medidor** en línea (burbuja con el valor, va sobre la tubería). **Materiales de tubería** en un clic (Tema, Acero, Cobre, PVC, CPVC, Agua, Gas, Vapor, Hule): fijan color y grosor. **Valor** con tres formas: Tarjeta, Etiqueta (una línea) y Solo número. Plantillas nuevas «Aire comprimido» e «Intercambiador».
- **Widget «KPI de paros»** (`widgets/kpi`): un indicador de `GET /kpis/summary` (disponibilidad, MTBF, MTTR, MTTA, paros o tiempo de paro) de toda la organización o de una máquina, con **meta** (color por cumplimiento) y mini-tendencia. Se actualiza con las alertas y cada minuto. El campo «Máquina» del editor acepta `optional` («Todas»).
- **Usuarios → Correos** (`settings/users/email-templates.component.ts`): editar asunto, título, mensaje, botón y color de cada correo, insertar datos con un clic, vista previa real, restaurar y enviarse una prueba. Solo quien administra usuarios.

## 2026-12-05 — Contraseña por enlace, invitación de usuarios y documento de IA
- **Login**: «Olvidé mi contraseña» ya funciona: pide el correo y manda un enlace (`POST /auth/forgot-password`).
- **Página nueva** `/reset-password/:token` (`src/app/reset-password`, sin sesión ni menú): crear o cambiar la contraseña desde el enlace del correo; avisa si el enlace venció.
- **Usuarios**: al crear, la contraseña puede ir **vacía** → se manda una invitación para que el usuario cree la suya. Al editar, «Enviarle un enlace para cambiarla».
- **Documento** [ia-sugerencias.md](ia-sugerencias.md): cómo sumar un asistente (tableros por instrucción con colores de marca, fallas/anomalías/predictivo, API oficial, privacidad y ahorro de tokens). Solo propuesta.
- Qué configurar para que salgan los correos: `iot-services-rd/docs/correos-y-acceso.md`.

## 2026-12-05 — KPIs, Alertas y Fallas rehechos
- **KPIs** (`integrations/modules/kpis`): plantilla fija, sin PrimeNG ni ApexCharts. Arriba organización, periodo (Hoy, 24 h, 7 días, 30 días, Este mes, Rango) y máquinas como fichas (toca para elegir; vacío = todas). Después: disponibilidad con desglose de OEE, Paros, Tiempo de paro, MTBF, MTTR, MTTA y tiempo operando; tendencia por lapso; fallas principales (por tiempo o por veces, con acumulado); paro por área; línea de tiempo y tabla por máquina (tocar una = verla sola). Todo sale de `GET /kpis/summary`. **Rendimiento, calidad y OEE salen «—»**: no hay conteo de piezas todavía. Se actualiza solo por WebSocket (`alerts`).
- **Alertas** (`integrations/modules/alerts`): las activas son tarjetas con un solo botón por paso (**Asignar falla → Atender → Finalizar**), reloj de respuesta y de reparación, y contador «sin atender / en atención». Finalizadas en lista corta (últimas 5, 7 o 30 días) con enlace al historial. La falla se elige en un modal con búsqueda y filtro por área. Indicador **En vivo** del WebSocket; la lista se recarga con cada aviso y también tras cada acción (antes dependía solo del aviso). Se quitó un filtro de fecha para andón que iba mal formado y nunca se aplicaba.
- **Fallas** (`integrations/modules/failures`): lista simple con búsqueda y filtro por área; alta y edición en un modal de tres campos; eliminar pide confirmación. Se quitaron selección múltiple, exportación y paginación.
- `kpi-format.ts`: periodos y formatos (duración, porcentaje) reutilizables.

## 2026-12-05 — API para equipos, perfil en modal y organizaciones con icono y mapa
- **API para equipos** (`settings/api-docs`): usa todo el ancho (en 2K las secciones van en dos columnas), el selector de dispositivo ya no se sale, y solo documenta **lo que puede hacer el dispositivo** con su token (se quitó lo de sesión/JWT). **Guía para IA**: copia o descarga un Markdown con los datos reales del dispositivo elegido (URLs, variables, cuerpos, ejemplos, comandos, errores), con o sin token.
- **Perfil en modal ancho** (`settings/user/profile-panel.component`): cuenta a la izquierda, apariencia y notificaciones a la derecha. El avatar son las **iniciales con el color del tema**. La ruta `/settings/user` sigue funcionando con el mismo panel.
- **Menú**: el usuario abre el perfil; a su lado, **botón directo de salir** (ya no hay tres puntos).
- **Organizaciones** (Usuarios → Organizaciones): vista **Tarjetas** o **Mapa** (las que tienen coordenadas; las demás se listan debajo), con **icono** a elegir o **imagen** subida (se reduce a 256 px). Editar nombre, ubicación y método desde la tarjeta (`PUT /admin/organizations/:id`).

## 2026-12-04 — Widgets: globos al pasar el puntero, plantillas de gráfica, texto con editor partido y SCADA ampliado
- **Interacción** (`widgets/widget-tip.directive.ts`, `[appWidgetTip]`): al pasar el puntero (o tocar) el dibujo se resalta y sale un globo con el valor, estado, límites y hora. En indicadores (bomba, tanque, termómetro, motor…), on/off, métrica, contador, mapa de calor y **cada símbolo del SCADA**.
- **Tooltip y menú de las gráficas** con los colores del tema (antes fondo blanco con texto blanco en oscuro) — `global.scss`.
- **Gráfica — plantillas** (`widgets/chart-style.ts`): área degradada, área, línea, recta, escalón, puntos, gruesa, punteada, barras y barras degradadas; **paletas** de color (incluye alto contraste). Campos nuevos «Curva» y «Marcadores».
- **Texto**: editor partido — **datos a la izquierda** (nombre y texto) y **estilo a la derecha** bajo la vista previa (`split` en la definición del widget). «Color de la plantilla» cambia el color de la pizarra, aviso, destacado, lista y pasos; la pizarra tiene además «Color del marco» y aclara u oscurece el texto sola.
- **Vista previa inmediata** (120 ms en vez de 700).
- **Varios sensores**: icono, dispositivo, sensor, unidad, color y quitar en **una fila**; un sensor ya usado sale **deshabilitado**; «Agregar sensor» toma el siguiente libre y **propone el color del sensor**. Los colores de mínimo/máximo solo aparecen cuando se usan (degradado).
- **SCADA**: símbolos **Tolva**, **Ventilador**, **Banda** y **Unión** (para ramificar tuberías); **Espejo** (botón y tecla F) además del giro; **tipo de tubería**: tubo, línea, señal (punteada) o ducto; plantillas «Tolva y banda» y «Ventilación».

## 2026-12-04 — Tableros: plantillas que cambian la forma, botón de color, «Tema», nombre en la configuración y sin reescalado a la vista
- **Configuración del tablero**: primera pestaña **General** con el **nombre** (ahora se cambia ahí) y el **estilo**; después Tablero, Organización y Colores masivos. El editor detallado (formas y colores uno por uno) queda plegado en «Ajuste fino».
- **Plantillas** (`widgets/dashboard-themes.ts`): cada una cambia la presentación, no solo el color — Tema, Clásico, Sólido, Noche, Limpio, Grafito, Cristal, **Sala de control** (recta, compacta, monoespaciada), **Cartel** (grande, redondeada, títulos centrados) y **Contorno** (sin relleno). Las que proponen separación la aplican (`density`).
- **«Tema»**: forma básica sin colores propios; los pone el tema de la app (claro/oscuro).
- **Botón de color**: Aurora, Atardecer, Océano y Bosque eran la misma plantilla con otro color → ahora es **Cristal** con colores a elegir (y uno propio). Sólido, Noche, Sala de control, Cartel y Contorno también cambian de color (`tintTheme`). Los tableros guardados con las plantillas anteriores se siguen reconociendo (`matchTheme` compara la presentación).
- **Sin reescalado a la vista** (`dashboard-grid`): la cuadrícula ya no anima al cargar (solo al organizar), el ajuste del contenido a su caja se calcula enseguida y se **recuerda** por widget/tamaño (`localStorage.dashFit`, 24 h) para dibujarlo ya en su tamaño final.
- **Tablero desde un dispositivo** (`deviceTemplate` en `widgets/dashboard-templates.ts`): en «Empezar con» y en «Usar plantilla». Un widget por sensor según lo que mide (`sensorKind`: termómetro, nivel, gauge, contador, on/off, métrica) más una gráfica de tendencia; usa los sensores reales y su color.

## 2026-12-04 — Histórico de datos con varios sensores
- **Varios sensores a la vez** (hasta 12) o el **dispositivo completo**: botón «Sensores» abre un selector con buscador, dispositivos plegables y casilla de «todo el dispositivo». Cada sensor queda como una etiqueta con su color (el del sensor o uno de la paleta); tocarla lo oculta, la × lo quita.
- **Resumen por sensor**: último valor, lecturas, mín, promedio y máx **exactos** del periodo (`GET /sensorsData/stats`).
- **Gráfica**: «Juntas» (una sola, con opción «Escalas propias» para valores muy distintos) o «Separadas» (una por sensor, sincronizadas); línea, área, barras o escalón.
- **Periodo y agrupación**: hoy, ayer, 7/30 días, mes o rango propio; agrupar automático (según el rango), sin agrupar o por minuto…día, con promedio/máx/mín/mediana/suma/conteo.
- **Tabla**: agrupada = una fila por lapso y una columna por sensor; sin agrupar = una fila por lectura (con borrar si hay permiso). 25/50/100/250 filas.
- **Exportar**: Excel (resumen + datos, `GET /sensorsData/exportMulti`), CSV, PDF e imagen de la gráfica.
- Recuerda sensores, periodo y vista por organización; sigue aceptando `?org=&machine=&sensor=`.

## 2026-12-04 — Lote 2: fórmulas con reglas, apariencia de dispositivos, tiempo real y pausa

- **Fórmula en modal aparte y ancho** (`devices.page`): paleta arriba (valores, operadores, funciones) y panel de la fórmula abajo. Se agrega con clic o **arrastrando** al lugar exacto; los bloques se mueven dentro del panel. La fórmula empieza **apagada**; prenderla sin fórmula abre el editor. Solo «Aplicar fórmula» la pasa al sensor.
- **Reglas de calculadora** (`models/sensor-formula.ts` → `checkFormula`): sin dos valores u operadores seguidos, sin paréntesis vacíos ni dobles, coma solo dentro de funciones, número de argumentos por función, variables desconocidas, paréntesis sin cerrar. Lo que rompe la regla no se inserta (aviso corto) y el bloque con error se marca en rojo; no se puede aplicar ni guardar una fórmula inválida.
- **Tooltip que se quedaba pegado** (`app-tooltip.directive.ts`): se quita al salir, al hacer clic/arrastrar, al desplazar y cuando el elemento se destruye; ya no usa `innerHTML`. La paleta de variables ya no se recrea en cada ciclo.
- **Dispositivo**: icono propio (los ~100 del catálogo) o **imagen subida** (se reduce a 256 px, `models/image-resize.ts`), y **ubicación** por latitud/longitud o clic en el mapa (`components/map-picker`). **Color por sensor** (Tema por defecto, 10 colores o uno a elegir); se exporta/importa en el JSON.
- **Tiempo real de cambios**: `WebSocketService.changes$(area, alcance)` (un socket compartido). El tablero se recarga solo cuando otro cliente lo cambia; si aquí se está editando aparece el botón **Actualizar**. Dispositivos también se recarga. `ApiService` manda `X-Client-Id`, `X-Change-Company` y `X-Change-Scope` (`models/change-origin.ts`).
- **Conexión persistente**: `SuscribeById` (alertas, eventos, OT…) ahora se reconecta sola (1 s → 30 s), vuelve a suscribirse, manda latido y reacciona al volver la red o la pestaña. `RealtimeService` (sensores) detecta sockets colgados.
- **Pausar datos en vivo** en el tablero (botón «En vivo» / «Reanudar»): los widgets conservan lo último; al reanudar se recargan.
- `ion-datetime` ya no avisa de fecha vacía (`nowDate` de gráficas y mapa de calor).
- Los avisos **NG0912** desaparecen al reiniciar `ng serve` / `ionic serve` (el `prebundle: false` de `angular.json` solo se lee al arrancar); comprobado con consola limpia en Usuarios, Histórico, Dispositivos y Eventos.

## 2026-12-04 — Dispositivos: tarjetas iguales, ~100 iconos, editor nuevo y fórmulas

- **Tarjetas del mismo tamaño** (272 px; 300 en 2K). Hasta 6 sensores: mosaicos grandes (3×2); hasta 12: medianos (4 columnas); más de 12: 11 y **«+N ver todos»**, que abre un modal con la cuadrícula completa (buscador, clic → histórico). También en ⋮ → Ver sensores.
- **Iconos de sensor** (`models/sensor-icons.ts`): 101 en 8 grupos (Ambiente, Eléctrico, Fluidos, Mecánico, Producción, Seguridad, Posición, Conectividad). 36 son propios `mes-*` (voltaje, corriente, caudal, nivel, tanque, válvula, bomba, motor, vibración, torreta…) dibujados como Ionicons (512 px, trazo 32, puntas redondas). Se registran una vez en `main.ts` y sirven en toda la app. Buscador en el selector; al escribir el nombre de un sensor nuevo se propone el icono.
- **Editor de dispositivo**: datos + token en una tarjeta; token oculto (4 primeros y 4 últimos) con Ver y Copiar; sensores como filas que se abren (buscador con más de 6); un solo botón **Guardar dispositivo** abajo (como el editor de widgets), sin Cancelar. Valida nombre, variable faltante o repetida y fórmula.
- **Variable**: se arma sola del nombre en minúsculas, sin acentos (`Temp. del horno` → `temp_del_horno`); en sensores ya guardados no cambia sola.
- **Fórmulas** (`models/sensor-formula.ts`, motor en el backend `lib/formula.js`): interruptor por sensor (apagada = guardada pero no se aplica); bloques que se arrastran, clic en un número para cambiarlo, modo texto; paleta con Valor, Anterior, **variables de otros sensores**, operadores y 38 funciones en 6 grupos (escala, límites, redondeo, lógica, matemáticas, unidades); una función sobre una fórmula completa la envuelve. **Prueba en vivo** con el motor del servidor («Si llega 183.5 se guarda 3,291.52»).
- **Exportar / Importar** sensores en JSON (nombre, variable, icono, fórmula); importar agrega los nuevos y actualiza los de la misma variable.
- Guardar ahora sí cambia la organización del dispositivo (backend).
- `production/devices/*`, `models/sensor-icons.ts`, `models/sensor-formula.ts`, `main.ts`.

## 2026-12-04 — Sin Ajustes, versión abajo, activos por defecto y consola limpia

- Se quitó la pantalla **Ajustes** (`/settings` redirige a Perfil). Sus interruptores (Alertas, Push, Correo) están en Perfil → **Notificaciones** (solo con permiso de editar Eventos).
- Menú: la versión queda siempre abajo (el panel es una columna de alto completo; ya no hay alto fijo en la lista).
- Usuarios: filtro **Activos** por defecto; los conteos por rol siguen al estado elegido.
- Consola: se quitaron los 49 avisos `TS-998113` (imports sin usar en 14 componentes).
- `ng serve` con `"prebundle": false` (`angular.json`): el pre-empaquetado de Vite dejaba copias duplicadas de librerías al re-optimizar → `NG0912` (`_InputIcon`) y `NullInjectorError ... DocumentToken` al abrir pantallas (Histórico). **Reiniciar `ng serve`/`ionic serve`** para que aplique.
- Queda un aviso de compilación ajeno al código (`empty-glob` de `@stencil/core`, viene de Ionic 8.5); se va al subir Ionic.

## 2026-12-04 — Usuarios: la tabla siempre aparece

- Si falla la carga de roles u organizaciones, la tabla de usuarios se muestra igual (antes quedaba oculta). `settings/users/users.page.ts` (`load` con try/finally).
- Revisado con sesión nueva en local: Usuarios (16) y gráficas del tablero cargan bien. Lo que fallaba venía de una sesión guardada dañada (localStorage apuntando a Render); se corrige al volver a entrar.

## 2026-12-04 — Servidor local por defecto al correr en local

- Corriendo en local, sin elección guardada, la app usa el backend local (`localhost:3000`); «Servidor remoto» solo si se activa en el login. Antes el valor por defecto era Render, que aún no tiene esta versión y bloquea (CORS) las llamadas desde localhost: no cargaban usuarios ni gráficas y el login fallaba.
- `AppComponent` aplica la URL al arrancar y ya no truena si el servidor no responde (tableros, conteo de usuarios, login).

## 2026-12-04 — Tema general (claro/oscuro + plantillas) por usuario

- `ThemeService`: plantillas **Clásico** (colores de siempre), Océano, Esmeralda, Índigo, Grafito y Atardecer, cada una en claro y oscuro. Cambian color principal (Ionic y PrimeNG), fondos, tarjetas, barra superior y menú (encabezado y elemento elegido). Variables CSS en `<body>`; Clásico no pone ninguna.
- Se guarda por usuario: localStorage + `PUT /preferences` (backend); al entrar se aplica lo guardado (`Preferences` del login).
- **Sol / luna** (`app-theme-toggle`) a la derecha de la barra en todas las pantallas con menú. Se quitaron del menú «Modo oscuro» y «Servidor remoto».
- Perfil → **Apariencia**: modo, plantilla (miniaturas claro/oscuro) y **Tableros: Su estilo / Tema general**. Con Tema general los tableros conservan la forma de sus recuadros y toman los colores del tema (Configuración del tablero sigue mostrando su estilo propio).
- «Servidor remoto» solo en el login corriendo en local (`models/env.ts` → `isLocalDev`); desplegado o en el celular siempre el remoto (si quedó guardado el local, se corrige al abrir).
- Menú: Sensores en una sola lista (Dispositivos ya no queda separado de Histórico por su propia línea).
- Texto del botón principal: blanco si llega a 3:1, si no oscuro. Pruebas: `theme.service.spec.ts`.

## 2026-12-04 — Avisos abajo al centro, rol Master y plantillas editables

- Avisos (toasts): abajo al centro, compactos y con franja de color; en móvil quedan sobre el pie. Antes salían arriba a la derecha y tapaban las acciones de la barra.
- Rol **Master** (control total): edita las plantillas de roles (aviso: aplica a todas las compañías; sin alcance ni eliminar). Solo un Master da ese rol o edita a un usuario Master.
- Los permisos se refrescan solos: `AuthGuard` pide `/permissions/me` al navegar (máx. 1 vez por minuto) y al guardar un rol; un cambio de rol o plantilla se aplica sin volver a entrar.
- Botones «Nuevo usuario / rol / organización» con el estilo de Dispositivos (redondo, sin mayúsculas, con sombra).
- `app.component.html` (p-toast), `global.scss`, `guards/auth.guard.ts`, `permissions.service.ts` (`isMaster`, `applyAccess`), `settings/users/*`.

## 2026-12-04 — API para equipos: legible en 2K, colores y móvil

- Letra que escala con el ancho (14 px en móvil → 17 px en 2K) y ancho máximo de 1640 px (antes 980 px fijos y 14 px).
- Desde 1200 px: columna lateral fija con la máquina de los ejemplos y el índice; desde 1700 px los dos endpoints van lado a lado.
- Secciones con ícono de color; endpoints con borde verde (POST); código con barra de lenguaje y botón «Copiar»; etiquetas Obligatorio/Opcional y códigos de respuesta por color (2xx verde, 4xx ámbar, 5xx rojo), con tonos claros en tema oscuro.
- Tablas con encabezado sombreado y desplazables en móvil; índice en píldoras desplazables; texto secundario más oscuro (mejor contraste).
- `settings/api-docs/api-docs.page.html|scss|ts`.

## 2026-12-04 — Login sin recuadros raros

- Los campos iban dentro de `ion-item`, que dibujaban fondo y borde detrás de cada input (y de la fila «Recordarme»). Ahora son campos propios: ícono + input, borde suave y anillo de color al enfocar; sin espaciadores vacíos.
- Tarjeta de vidrio oscura, título «Iniciar sesión», Recordarme y «Olvidé mi contraseña» en una fila, «Servidor remoto» como píldora abajo a la derecha. Ojo de la contraseña en blanco; autorrelleno sin fondo amarillo.
- Enter en la contraseña entra; el botón se bloquea mientras responde («Entrando…») para no enviar dos veces.
- `login/login.page.html|scss|ts`.

## 2026-12-04 — Usuarios: permisos por usuario, colores por rol y pestañas nuevas

- Tabla: columna **Permisos** (un ícono por área con acceso; gris Ver, azul Editar, verde Admin; punto amarillo = ajuste del usuario). Rol, avatar y filtros con el **color de su rol** (plantillas con color fijo, roles propios por id).
- Formulario de usuario: rol de permisos + **permisos agrupados** (Tableros, Equipos y datos, Planta, Administración). Cambiar un nivel crea un ajuste sobre el rol («quitar ajuste» / «Usar los del rol»). Ej.: Integrador + Tableros: Editar. Backend: `mes_users.permissions`.
- Pestañas Usuarios / Roles / Organizaciones con ícono y conteo; caben las tres y en pantalla chica se desplazan.
- Íconos de permisos y filtros se calculan al cargar (una lista nueva en cada pasada dejaba la vista actualizándose sin fin).
- `role-admin.ts`: `AREA_GROUPS`, `roleColor`, `userColor`, `basePerms`, `effectivePerms`, `setOverride`, `cleanOverrides` (+ pruebas, 20/20).

## 2026-12-04 — Roles y permisos, fase 4 (sin revisiones sueltas por rol)

- `PermissionsService.canDo(área, nivel, reglaVieja)`: con rol nuevo manda la matriz; sin él, la regla de antes. Borrar tablero usa lo mismo.
- Alertas (atender, editar, finalizar) = Eventos: Editar; Fallas (editar) = Mantenimiento: Editar; Dispositivos (nuevo, activo, guardar) = Editar y borrar máquina o sensor = Administrar; borrar dato del histórico = Histórico: Administrar; Usuarios (nuevo, editar) = Usuarios: Editar.
- Quedan con rol base: Registros, Integraciones, Organizaciones y asignar SuperAdmin (SuperAdmin), Códigos (AccessManager), «Servidor remoto» y filtro de Andon.
- Andon (rol viejo) con Histórico en Administrar, igual que hoy (borra datos).
- Al migrar a rol nuevo, un Admin pasa a poder borrar tableros, máquinas y sensores (antes solo SuperAdmin en pantalla). Migración: `iot-services-rd/scripts/db/migrate-user-roles.js`.

## 2026-12-04 — Roles y permisos, fase 3 (pantalla de roles)

- Usuarios → pestaña **Roles** (Usuarios: Ver; crear/editar con Usuarios: Administrar): roles de la compañía y las 6 plantillas como tarjetas con resumen. **Copiar** una plantilla o rol, **Editar** y **Eliminar** los propios.
- Modal de rol: nombre, descripción, matriz área × No/Ver/Editar/Admin (los niveles por encima de los tuyos salen desactivados) y alcance de tableros (Todos / Solo algunos).
- Formulario de usuario → **Permisos**: «Rol de permisos» (o «Según el rol» = el de siempre) y tableros del usuario (Los del rol / Solo algunos). Solo se mandan si cambian. En la tabla, el rol nuevo sale en verde con sus tableros.
- `settings/users/role-admin.ts` + spec (17/17 con user-admin, permissions y control). Backend: `iot-services-rd` 5fcbf9d.

## 2026-12-04 — Roles y permisos, fase 2 (menú, botones y rutas)

- Menú por matriz: Tableros (`dashboards`), Sensores → Dispositivos / Histórico / Eventos, Manufactura, Mantenimiento → Fallas y KPIs (`maintenance`) / Alertas (`events`), Configuraciones → Usuarios (`users`) / API para equipos (`api`). Nuevo tablero, editar y organizar = `dashboards:edit`; borrar tablero = `dashboards:admin` con rol nuevo (sin él, solo SuperAdmin como antes).
- `AuthGuard` con `data: { perm: [área, nivel] }` y `dashboardParam` (alcance en `monitoring/:groupId`). Sin permiso → `PermissionsService.homePath()` (Alertas, Dispositivos, Histórico, Usuarios o Perfil). `kpis` e `historical-details` ahora piden sesión.
- Tras entrar: sin `dashboards` va a `homePath()` (Andon sigue yendo a Alertas); la lista de tableros se filtra por alcance.
- Tablero: `canEditLayout` = `dashboards:edit`. Widget de control: con rol nuevo manda el nivel de Control (Editar opera; Ver solo con «Permitir a operadores»). API para equipos = `api`.
- La matriz del rol viejo reproduce el menú de hoy (verificado en el navegador con Viewer, Andon y SuperAdmin simulados). Único cambio: AccessManager ya no ve Sensores, Manufactura, Mantenimiento ni «Nuevo tablero» (no hay usuarios con ese rol).
- Pruebas: `permissions.service.spec.ts`, `control-logic.spec.ts` (8/8).

## 2026-12-04 — Roles y permisos, fase 1

- Backend: tabla `mes_roles` con 6 plantillas, `mes_users.role_id`/`dashboards`; `/login` y `GET /permissions/me` devuelven `Permissions` (área → `none|view|edit|admin`) y `Dashboards` (null = todos). Ver `iot-services-rd/docs/CHANGELOG.md`.
- `PermissionsService.can(area, nivel)`, `permissions` y `canSeeDashboard(id)`: usan la matriz del login o, si no viene (backend viejo o sesión anterior), la equivalencia del rol viejo. Spec `permissions.service.spec.ts`.
- Nada cambia en pantalla todavía: el menú y los botones siguen con `isViewer()`/`canEdit()` (fase 2).

## 2026-12-04 — SCADA a la medida, recorte de imágenes, widgets sin scroll y API para equipos

- **SCADA se ajusta a la caja**: el SVG ya no aporta altura propia (va en una capa absoluta). Angosto: se centra en vertical; ancho y bajo: respeta la altura y se centra en horizontal (`scada-widget.component.ts`).
- **Imágenes (Imagen, Banner)**: al elegir una imagen se abre **Recortar** (libre, 16:9, 4:3, 1:1; *Completa* o *Subir* sin mover = solo reducir). Al subir se comprime a WebP bajando calidad y luego tamaño (1920 → 1024 px) hasta ~700 KB; GIF grande o recortado pasa a WebP fijo. `ImageCropComponent` (`widgets/content/image-crop.component.ts`), `AssetsService.upload(file, org, crop)`.
- **Sin scroll dentro de los widgets**: el contenido de las tarjetas de la cuadrícula ya no hace scroll (`overflow: hidden`); se quitan los altos mínimos de la vista vieja en Alertas y Sparkline, y la leyenda de ApexCharts no hace scroll (`dashboard-grid.component.scss`).
- **API para equipos** (`/api-docs`, menú Configuraciones, solo administradores): autorización, `POST /sensorData` y `/sensorsData` (cuerpos, campos, respuestas), MQTT por WebSocket y TCP (topics y cuerpos), comandos y errores. Ejemplos en cURL, JavaScript, Python y ESP32 llenos con la máquina elegida; token oculto hasta mostrarlo, copiar lleva el real. `settings/api-docs/`.
- **Propuesta de roles y permisos**: [plan-roles.md](plan-roles.md).

## 2026-12-04 — Escala de color por valor (termómetro) y plantillas del SCADA

- **Indicadores: color *Escala*** (Apariencia → Color, junto a *Degradado* y *Por zonas*): el color cambia por tramos de valor. Plantillas **Temperatura** (azul → verde fuerte → verde → amarillo → naranja → rojo), Calor, Frío, Verde, Semáforo y Violeta, repartidas entre el mínimo y el máximo del sensor. Los cortes se **arrastran en la barra** o se escriben ("Desde 35 °C"); se agregan o quitan colores. *Cambio de color*: **Por tramos** o **Suave** (mezcla entre tramos).
  - Parámetros nuevos opcionales: `colorMode: 'scale'`, `colorStops` (`[{ value, color }]`, cada tramo va de su valor al siguiente) y `scaleBlend` (`'steps'` | `'smooth'`). Sin tramos se ve como *Degradado*.
  - El termómetro (tubo y plano) muestra la **banda de colores** junto al tubo; el gauge y la barra, en su franja de zonas.
  - Lógica en `widgets/color-scale.ts` (`stopColor`, `stopSegments`, `stopsFromPreset`; spec `color-scale.spec.ts`), `indicator-logic.ts`, campo `colorScale` en `widget-types.ts` y el editor de widgets.
- **SCADA: plantillas de estilo** (editor del diagrama → Lienzo → *Estilo*): Como el tablero, Planta, Acero, Sala de control, Plano técnico y Alto contraste. Cambian fondo, contornos, cuerpos, tuberías y texto; se guarda en `scada.theme`.
- **SCADA: plantillas de objetos** (paleta → *Plantillas*, clic o arrastrar): Bombeo, Dos tanques, Dosificación, Motor (con estado y velocidad) y Mediciones. Entran ya unidas con tuberías y seleccionadas; si no se suelta en un punto y chocan con lo dibujado, van debajo y el lienzo crece.
  - Archivos: `scada/scada-themes.ts` (`SCADA_THEMES`, `themeVars`, `SCADA_OBJECTS`), `scada-model.ts` (`theme`), `scada-widget.component.ts`, `scada-editor.component.*`, `scada.spec.ts`.
- 131 pruebas de widgets en verde. Sin cambios en el backend.

## 2026-12-04 — Redimensionar hacia abajo sin tope y Duplicar a otro tablero

- **Redimensionar más allá de lo visible**: gridstack suma lo desplazado a la altura buscando el contenedor con scroll por `parentElement`, pero en Ionic es `.inner-scroll` (shadow DOM de `ion-content`) y nunca lo encontraba: el widget no crecía aunque la página bajara. Se parchea `Utils.getScrollElement` solo para el widget que se redimensiona (`dashboard-grid.component.ts`).
- Mientras se arrastra o redimensiona, la cuadrícula deja **60vh libres abajo** (`dg-growing`) para que el último widget pueda crecer o bajar.
- **Desplazamiento automático más natural**: solo baja (o sube) la página si el puntero se movió hacia ese borde desde donde se tomó el widget (`armedStep`, con spec). Antes, al tomar el asa inferior de un widget al fondo de la pantalla, la página bajaba sola y al subir se sentía extraño.
- **Duplicar widget** abre un diálogo: *En este tablero* (por defecto, como antes) o *En otro tablero* de la organización, con **Copiar** o **Mover**. Usa `POST dashboardsGroup/:id/import` (mismo formato que exportar) y queda al final del tablero destino con su tamaño; *Mover* borra el original. Sin cambios en el backend.

## 2026-12-04 — Widget SCADA: visor animado y editor visual (fases 1 y 2)

- **Widget `scada`** (categoría Mapas): diagrama de proceso en un solo SVG, con datos en vivo (último valor con `latestMany` y suscripción por sensor en `RealtimeService`). Modelo en `parameters.scada` (`version`, `view`, `nodes`, `links`; ver [plan-scada.md](plan-scada.md)).
- **Símbolos** (estilo plano, salen de `currentColor` y sirven en claro y oscuro): tanque (nivel con oleaje), bomba (rodete que gira), válvula (abierta/cerrada), motor (ventilador con velocidad), valor (tarjeta con unidad), indicador LED y texto. Alarma = marco rojo que parpadea.
- **Tuberías** entre puertos con trazo ortogonal automático y esquinas redondeadas; flujo animado según un sensor (más caudal, más rápido) o siempre animado.
- **Reglas puras** (`scada-bindings.ts`): nivel/velocidad por rango, encendido/abierta por umbral, alarma por límites (mayor/menor que), formato del valor.
- **Pantalla completa** desde el botón del widget.
- **Editor visual** (botón *Editar diagrama* en Datos del editor de widgets, modal casi a pantalla completa): paleta (clic o arrastrar), mover, girar 90°, cambiar tamaño (los símbolos fijos mantienen proporción), unir puertos con tuberías, selección por área (Shift), imán a cuadrícula, deshacer/rehacer, copiar/pegar/duplicar (también entre widgets), teclas (Ctrl+Z/Y/C/V/D/A, Supr, R, flechas, + − 0), zoom y arrastre del lienzo, panel de propiedades con ligas a sensores y lienzo *Ajustar al contenido*. Cerrar con cambios pide confirmación.
- **Diagrama de ejemplo** en el tablero 32 (widget 393 *Proceso en vivo (SCADA)*, Planta Demo): tanque de agua, válvula, bomba, compresor y pulmón de aire, motor de la línea, indicador de paro y lecturas, con los sensores 286–298.
- Archivos: `src/app/widgets/scada/` (`scada-model.ts`, `scada-symbols.ts`, `scada-bindings.ts`, `scada-symbol.component.ts`, `scada-diagram.component.ts`, `scada-widget.component.ts`, `scada-editor.component.*`, `scada.spec.ts`), `widget-registry.ts`, `widget-types.ts` (campo `scada`), `widget-editor.component.*`, `global.scss`. 120 pruebas de widgets en verde.

## 2026-12-04 — Disponibilidad sin recorte, visor de imagen y propuesta SCADA

- **Disponibilidad**: el brillo del anillo usaba el color del texto (halo gris) y se cortaba en el borde del SVG; ahora usa el color del anillo, suave, y el SVG no recorta (`overflow: visible`). Se quitó la sombra grande al pasar el mouse, que la cuadrícula recortaba.
- **Imagen: ver en grande** con botón (aparece al pasar el mouse; siempre visible en táctil) o clic en la imagen si no tiene enlace. Visor en modal (`ImageViewerComponent`): zoom con rueda, pellizco, doble clic, botones y teclas + − 0; arrastre limitado a la imagen; Esc cierra. Al organizar el tablero el clic no abre el visor. `zoomAt` con spec.
- **Propuesta del widget SCADA** en [plan-scada.md](plan-scada.md) (modelo, símbolos, editor, fases).

## 2026-12-04 — Icono del tablero, organización en el encabezado y tablero Catálogo de widgets

- **Icono por tablero**: en *Información* del modal se elige entre 20 iconos (`DashboardIconPickerComponent`, `DASHBOARD_ICONS`); el menú lo muestra en lugar del icono fijo. Se guarda en `settings.icon` (al crear, junto con el estilo; al editar, se leen los ajustes y se vuelven a guardar con el icono). Requiere el backend del mismo día (`byOrganizations` devuelve `icon` y el PUT de ajustes conserva el icono); sin él se ve el icono de siempre.
- **Organización en el encabezado** del modal (pastilla con selector; al editar solo se muestra): ya no ocupa una tarjeta aparte.
- Separador: también quita el borde del estilo del tablero (se veía un recuadro con estilos con borde).
- **Tablero 32 "Catálogo de widgets"** (Planta Demo, datos en la BD; ver bitácora del backend): los 25 tipos de widget con sensores reales, estilo propio *carbono y ámbar* (claro y oscuro), seis secciones con separadores distintos e imagen de plano de planta.

## 2026-12-04 — Tablero nuevo: estilo inicial y modal sin scroll

- **Estilo del tablero nuevo**: además de *Empezar con*, se elige el estilo: **Como este** (copia `appearance`, `style`, `styleDark` y `view` del tablero abierto; es la opción por defecto si se crea desde un tablero) o cualquiera de los temas (Original, De la app, Índigo, Noche…), con miniatura en el modo actual. Se guarda con `PUT dashboardsGroup/:id/settings` justo después de crear. `themeSettings(t)` en `dashboard-themes.ts` (+ spec) da lo mismo que aplicar el tema en *Configuración del tablero*.
- **Modal más ancho y sin scroll**: al crear, dos columnas (plantilla | datos) y el estilo en una fila completa abajo; plantillas en tarjetas horizontales. Editar usa un modal más pequeño. En pantallas angostas pasa a una columna (ahí sí puede desplazarse).

## 2026-12-04 — Modal de tablero con plantillas y menú más claro

- **Nuevo / editar tablero** (desde el menú): encabezado claro con icono, nombre e ID; secciones en tarjetas (*Empezar con*, *Información*, *Organización*) con campos de contorno; abajo, botón redondo *Crear tablero* / *Guardar* y *Eliminar* a la izquierda (solo superadmin, igual que en el menú) en lugar de los FAB.
- **Empezar con una plantilla**: En blanco, Monitoreo de máquina, Producción del turno o Pantalla Andon (`DashboardTemplatePickerComponent`). Al crear se abre el tablero nuevo con `?tpl=<id>`; el tablero muestra la plantilla en el modal de importación (*Agregar aquí*) para asignar sensores e *Importar*, y limpia la URL. Antes, al crear no se navegaba al tablero.
- **Menú**: la guía vertical del acordeón ya no cruza el tablero seleccionado (fondo opaco por encima de ella). *Nuevo grupo de tableros* pasa a ser el botón punteado **Nuevo tablero**.
- La guía vertical del acordeón termina antes del botón *Nuevo tablero* (ya no lo atraviesa).
- **Tablero vacío**: en lugar de la tarjeta "Agregar Widget", un panel centrado con ilustración, *Este tablero está vacío* y botones *Agregar widget*, *Usar plantilla* (abre las plantillas para agregarlas aquí) e *Importar* (JSON). Sin permiso de edición solo se ve el mensaje.
- Eliminar desde el modal ahora quita el tablero de la lista y cierra el modal (antes recibía `dashId = 0`).

## 2026-12-04 — Plantillas de banner y separador

- **Banner**: plantillas de forma Clásico, Centrado (título grande, subtítulo en mayúsculas), Con franja (barra clara a la izquierda y rayas), Moderno (círculos translúcidos) y Sin fondo (título en color con subrayado; la tarjeta queda transparente y el texto toma el de la página). Colores: Azul, Índigo, Atardecer, Bosque, Violeta, Grafito, Claro. Parámetro `bannerStyle`.
- **Separador**: plantillas Línea, Difuminada, Pastilla, Pestaña, Franja y Título, y colores Gris, Azul, Verde, Ámbar, Rojo, Violeta (`lineColor`). Parámetro `sepStyle`. La etiqueta lleva el color en línea porque el texto del tema le ganaba.
- Las muestras de color del editor ahora sirven para cualquier widget (fondo del banner o color de línea, texto con contraste automático).
- **Barra de zoom**: la línea de la serie se ve más marcada (antes quedó muy tenue).

## 2026-12-04 — Barra de zoom de la gráfica con marco

- La barra para acercar/recortar bajo la *Serie de tiempo* baja de 40 a 28 px, lleva marco, fondo con cuadrícula tenue y la serie atenuada, separada 8 px de la gráfica: ya no se confunde con ella cuando la gráfica es baja (`chart-navigator.component.ts`).

## 2026-12-04 — Fila fija con el banner, F9 y plantillas de texto

- **Encabezado fijo con su fila**: al ocultar la barra, los widgets que empiezan y terminan a la misma altura que el banner/imagen/separador (p. ej. el reloj al lado) también se quedan fijos arriba, en su misma posición.
- **F9** oculta/muestra la barra del tablero (libre en Chrome y Firefox; en Edge, F9 abre el lector inmersivo y puede ganarle). Se indica en el menú y en el botón para mostrarla.
- **Texto: plantillas** Nota, Aviso (franja ámbar con ⚠), Destacado (títulos y viñetas en el color primario), Lista de verificación (✓ verdes), Pasos (números en círculo) y Pizarra (fondo verde con marco de madera y letra manuscrita). Parámetro `textStyle`.
- El widget de texto ya no encapsula sus estilos: antes no alcanzaban al HTML del texto (títulos y listas se veían sin formato); ahora sí, por eso los títulos `#` se ven más grandes.

## 2026-12-04 — Barra ocultable con encabezados fijos, esfera 3D, colores del reloj, copiar texto

- **Ocultar la barra del tablero** (*Más opciones → Ocultar barra*; se recuerda en `localStorage.dashToolbarHidden`). Un botón discreto arriba a la derecha la vuelve a mostrar. Sin barra, los **banners, imágenes y separadores** hacen de barra: el último que pasó por arriba se queda fijo (con el fondo del tablero) hasta que el siguiente lo reemplaza. No aplica en modo edición, en Modo TV ni con "Ajustar a la pantalla" (no hay desplazamiento).
- **Nivel: plantilla Esfera 3D** (`look: 'sphere'`): esfera de vidrio con brillo, líquido con superficie y burbujas, sobre una base.
- **Reloj: colores predefinidos** (Como el tablero, Noche, LCD, Neón, Azul, Cálido, Papel) además de la forma. Se guardan en `parameters.style`. Nuevo `WidgetDefinition.colorPresets`; `matchPreset` compara objetos y al cambiar de tipo se quitan sus claves.
- **Editor de widget** con el aspecto de los demás modales: encabezado claro con el icono y el **nombre del tipo** (p. ej. "Editar · Reloj"), "Cerrar" a la derecha y abajo el botón redondo *Agregar widget* / *Guardar widget* junto al nombre.
- **Configuración del tablero**: *Guardar* cierra el modal y usa el mismo botón redondo que *Agregar widget*.
- **Seleccionar y copiar texto**: Ionic bloqueaba la selección en toda la app (`user-select: none` en `ion-app` con `plt-mobile`). Se permite en general y se mantiene bloqueada en botones, controles, gráficas y al organizar (`global.scss`). Ojo: arrastrar desde la orilla izquierda abre el menú (gesto de Ionic).

## 2026-12-04 — Plantillas de widgets, reglas visibles, editor más simple

- **Plantillas con vista previa** arriba del editor (*Agregar/Editar widget*), para elegir rápido:
  - **Reloj**: Digital, Solo número, Analógico (nuevo), Analógico y fecha, Solo fecha. Formato 24 h, segundos, zona horaria y qué mostrar pasan a *Avanzado*.
  - **Termómetro**: Tubo de vidrio, Plano (nuevo) y Carátula.
  - **Nivel**: Cilindro, Plano (nuevo), Circular (nuevo, con onda) y Barra.
  - **Gauge**: Arco, Aguja y Carátula (reemplaza el selector "Estilo").
  - **Mapa de calor**: Escala de calor, fría o verde; **Semáforo** y **Encendido** con reglas listas.
  - `WidgetDefinition.presets` (`params` se aplican encima; `null` quita la clave), `applyPreset`/`matchPreset` en `widget-config.ts`, miniaturas en `widget-editor/preset-thumb.component.ts`. Nuevo parámetro `look` en indicadores (`flat` | `round`) y `clockStyle` (`digital` | `analog`) en el reloj.
- **Reglas del mapa de calor visibles**: el mapa nuevo acepta *Colores: Escala | Por reglas*. Las reglas están en *Datos* (antes en *Apariencia* en el clásico) con una barra que muestra cada color y su rango; el widget muestra las reglas como leyenda. Se guardan al crear (`rules` ya no se borra en `heatgrid`).
- **Apariencia más simple**: encabezado, título, esquinas, color y borde son botones con dibujo en lugar de listas. Decimales y animaciones pasan a *Avanzado*; las escalas de color se eligen con muestras.
- **Texto legible automático**: si un widget tiene fondo opaco y no se eligió color de texto (o el del tablero no se lee), se usa texto oscuro o claro según el fondo (`mergeStyles`). Arregla el reloj con letra blanca sobre fondo blanco.
- **Índigo**: tarjetas azules en claro y oscuro; solo cambia el fondo del tablero.
- **Configuración del tablero**: *Guardar* queda fijo abajo (sin scroll). Se quitaron los botones *Descartar*; cerrar el modal descarta.
- Correcciones tras revisarlo en el navegador: la miniatura del reloj no compilaba (SVG dentro de `ng-template` necesita `svg:`), la esfera analógica se colapsaba en la vista previa, el % del nivel con poco líquido usa el color del texto y al cambiar de tipo se conserva una ventana de tiempo válida.

## 2026-12-04 — Formas de los recuadros y plantilla Índigo (tablero 7)

- **Formas** (*Configuración → Estilo → Forma de los recuadros*): cambian bordes, esquinas, sombra, relleno y encabezado **sin tocar los colores**, en claro y oscuro: Tarjeta suave, Contorno, Recto, Flotante, Redondeado, Con encabezado y Sin recuadro. Si el estilo no tiene color de borde, Contorno/Recto usan un gris translúcido que se ve en ambos modos.
- **Colores**: nueva plantilla **Índigo**, copia del estilo del tablero 7 (tarjetas `#05022e`, encabezado de color, esquinas 6, sin sombra) con su versión clara. "Según la app" pasa a **De la app** y ya no quita la forma elegida.
- `widgets/dashboard-themes.ts` (`SHAPE_PRESETS`, `applyShape`, `matchShape`, `shapeOnly`, `stylePreview`) + spec, `monitoring.page.*`. Sin cambios en el backend (no hay propiedades nuevas).

## 2026-12-04 — Temas con vista previa y manchas, banner legible, tamaño en la barra, F11

- **Menú**: se desactivó temporalmente la apertura (y el brillo) al acercar el mouse a la orilla. Se abre con el botón. Para reactivar: `EDGE_HOVER = true` en `app.component.ts`.
- **Temas del tablero** (*Configuración → Estilo → Tema*):
  - Cada miniatura muestra el tema de verdad (fondo, tarjetas, bordes, título y texto) en **modo claro | modo oscuro**. Antes todas se veían iguales.
  - Nuevo **Según la app**: colores de la app (claro/oscuro), sin barra de color ni bordes.
  - Nuevas plantillas **Aurora, Atardecer, Océano y Bosque**: colores fijos para cada modo de la app, fondo con **manchas difuminadas** y tarjetas translúcidas; texto oscuro en claro y claro en oscuro.
  - Estilo: nuevas propiedades de tablero `pagePattern` (`none` | `blobs`), `pageAccent` y `pageAccent2` (colores de las manchas), también en el editor de estilo. `pageBackground` las dibuja con 6 degradados radiales.
  - `widgets/dashboard-themes.ts` (`themePreview`) + spec, `widget-style.ts` (`blobLayers`), `style-editor`, `monitoring.page.*`.
  - Necesita el backend con las nuevas propiedades; con el anterior la textura se descarta al guardar.
- **Banner legible**: el color de texto del tema del tablero ya no se impone al banner (era negro sobre azul oscuro en el tablero 30 en modo claro). Sin color elegido, el banner usa blanco o negro según su fondo (con imagen de portada, blanco). Los banners nuevos ya no traen blanco fijo.
- **Tamaño de widgets**: el control pasó a la barra superior (aparece al pulsar *Organizar*) y va de **10 en 10 %** (50–150) con marcas; no admite valores intermedios.
- **F11** en un tablero hace lo mismo que el botón de pantalla completa (Fullscreen API). El ícono del botón sigue el estado real (`fullscreenchange`). Si el navegador ya estaba en pantalla completa por su cuenta, el botón avisa que se sale con F11.

## 2026-12-03 — Gráficas: barra para acercar y recortar el tiempo

- **Barra de navegación** bajo la *Serie de tiempo* (como la de Ubidots): miniatura de todo el periodo con una ventana.
  - Arrastrar sobre la barra: elegir un periodo; arrastrar la ventana: moverlo; arrastrar sus orillas: estirarlo o recortarlo; clic: centrar la ventana ahí.
  - Doble clic o la etiqueta *"20:04 – 21:05 · Ver todo"*: quitar el acercamiento.
  - Sincronizada con el zoom, el desplazamiento y el botón de inicio de la propia gráfica. Los datos en vivo no quitan el acercamiento.
  - Activa por defecto; se apaga en *Editar → Apariencia → Barra para acercar y recortar el tiempo* (`parameters.navigator = 'N'`).
  - `widgets/chart-navigator/` (lógica + spec + componente SVG), `components/charts/charts.component.*`.
- **Hora del eje y del tooltip en 24 h**: el formato era `hh:mm` (12 h sin a.m./p.m.), así que las 21:00 se mostraban como 09:00.
- Los estilos de "llenar la celda" de la gráfica solo aplican dentro de la cuadrícula (`:host(.fill)`); la gráfica se vuelve a medir al aparecer la barra.

## 2026-12-03 — Mapa de calor nuevo y gráficas sin scroll

- **Mapa de calor** (tipo `heatgrid`, galería → Gráficas): cuadrícula día × hora que llena el widget sin scroll. Paletas Calor, Frío, Verde, Semáforo y Violeta; leyenda con mínimo y máximo; horas sin datos en gris y horas futuras punteadas; al pasar el cursor muestra día, hora y valor. Opciones: cálculo por hora (promedio, máx., mín., mediana, suma, conteo), decimales, valor en cada celda, redondeo, escala fija opcional y ventana (hoy → este mes, también con el rango del tablero). Se actualiza en vivo (máx. una recarga por minuto). Respeta el estilo del tablero (claro/oscuro).
  - `widgets/heatgrid/heatgrid.ts` (+ spec), `heatgrid-widget.component.ts`; registro en `widget-registry.ts`, `dashboard-range.ts`, `widget-scale.ts`.
  - El anterior queda como *Mapa de calor (clásico)*; los widgets existentes no cambian.
- **Gráficas de serie de tiempo sin scroll**: el contenido de la tarjeta ya no muestra barras de scroll (la gráfica medía ~28 px más que su espacio). La gráfica toma el alto exacto de la celda y se vuelve a medir si se dibujó cuando la celda medía 0 (quedaba en blanco en celdas chicas) o si cambia de tamaño.
  - `components/charts/charts.component.scss` y `.ts` (`ngAfterViewInit` + `observeSize`).
- Planta Demo: mapas de calor en el tablero 30 (sellado) y 31 (sellado y temperatura ambiente).

## 2026-12-03 — Tableros: temas claro/oscuro

- **Tema automático**: nueva opción *Automático (como la app)* en *Tema de los widgets* (tablero u organización). El tablero cambia solo al pasar la app de claro a oscuro.
- **Temas predefinidos** (*Configuración del tablero → Estilo → Tema*): Original, Noche, Limpio (sin bordes) y Grafito. Cada uno trae colores para modo claro **y** oscuro, pone el tema en Automático y el encabezado sin color. Se marca el que coincide con lo guardado.
- **Colores para Modo claro / Modo oscuro**: el editor de estilo edita una u otra variante y muestra la vista previa de esa variante. Se guardan en `settings.style` y `settings.styleDark` (vacío = usa los del claro).
  - `widgets/dashboard-themes.ts` (+ spec), `widget-appearance.ts` (`'auto'`, `resolveTheme`), `appearance-fields`, `monitoring.page` (`styleDrafts`, `styleVariant`, `applyDashboardTheme`; `MutationObserver` sobre la clase `dark` del body).
  - Necesita el backend con `styleDark`/`auto`; con el anterior se ve pero se pierde al guardar.
- **Planta Demo**: el tablero 30 usa *Noche* (claro y oscuro). Nuevo tablero 31 *Monitoreo de planta (compacto)*: tema *Limpio*, sin bordes, widgets de 2 columnas (6 por fila) y densidad compacta.

## 2026-12-03 — Borde del menú con brillo, Usuarios a todo lo ancho

- **Borde del menú**: con el menú oculto, al acercar el mouse a la orilla izquierda (a menos de 240 px) aparece un brillo azul **a la altura del mouse**, más intenso entre más cerca. A 70 px (antes 10 px) se abre el menú. Al abrirse no se cierra solo: antes de cerrar se comprueba que el puntero de verdad salió del panel (mientras entra deslizándose, el mouse pasa un instante por el fondo). Corre fuera de Angular para no recalcular la pantalla en cada movimiento. No aplica en pantallas táctiles.
  - `app.component.ts` (`setupEdgeGlow`, `onEdgeMove`, `setGlow`; variables CSS `--gi` y `--gy`), `.menu-glow` en `app.component.scss` (reemplaza `.menu-edge`).
- **Acordeón**: la línea guía vertical ya no cruza el buscador de tableros: empieza debajo de él.
- **Usuarios**: sin ancho máximo (antes 2200 px centrado); usa todo el ancho con el mismo margen que Dispositivos y los tableros.

## 2026-12-03 — Tamaño de widgets, menú oculto y tema oscuro

- **Tamaño** (modo *Organizar*): control deslizante en la barra de organizar que achica o agranda **todos** los widgets a la vez (50–150 %, pasos de 5). Se guarda en el tablero (`settings.view.zoom`; 100 % no se guarda). Botón para volver a 100 %.
  - `widgets/dashboard-settings.ts` (`ZOOM_MIN/MAX`, `sanitizeView`) + spec; `monitoring.page` (`setZoom`, altura de fila × zoom).
  - Necesita el backend con `view.zoom`; con el backend viejo el cambio se ve pero no se guarda.
- **Menú siempre oculto**: el botón de menú lo abre y lo cierra. En PC, al pasar el mouse por el borde izquierdo se abre con animación y se cierra al salir (si se abrió con el botón, se queda). En pantallas táctiles no hay borde.
  - `app.component.*` (`edgeEnter`, `menuPointer`, `menuHoverOut`; split-pane `[when]="false"`).
- **Ancho del menú**: igual que cuando estaba fijo (28 % de la pantalla, entre 300 y 400 px; en celular hasta 85 %). Los encabezados del acordeón ya no se parten en dos líneas.
- **Acordeón del menú**: los encabezados (Tableros, Producción, etc.) tienen fondo, icono en recuadro y texto en mayúsculas; su contenido va con sangría y una línea guía.
- **Tema oscuro**: texto secundario más legible (`--ion-color-medium` #a9adbb), bordes y divisores más visibles; se corrigieron valores `-rgb` mal escritos (`tab-border`, `grey-nav`, `footer-label`).

## 2026-12-03 — Dispositivos e Histórico: ancho completo

- Se quitó el ancho máximo (1800px centrado): ambas pantallas ocupan todo el ancho, igual que los tableros. Revisado en 2K (2560×1440) y HD (1366×768).
- Dispositivos: los sensores de cada tarjeta se acomodan según su ancho (más columnas en tarjetas anchas).
- Histórico: filtros en fila flexible (sin huecos); el botón de actualizar queda junto a los filtros.

## 2026-12-03 — Dispositivos e Histórico: nuevo diseño

- Mismo estilo que los tableros: tarjetas de 12px, botones redondos en la barra y textos cortos.
- **Dispositivos** (`production/devices`):
  - Barra con conteos por estado (Todos / En línea / Sin señal / Desactivados): al tocar uno se filtra la lista. También hay buscador por nombre, código, token o sensor.
  - Botón *Agregar dispositivo* en la barra; se quitó la tarjeta punteada del final.
  - Tarjeta más clara: el icono y su punto muestran el estado, hasta 6 sensores (más un "+N") sin scroll interno y valores con máximo 2 decimales.
  - Al tocar un sensor se abre su **histórico**. Pie de tarjeta con *Histórico* y *Editar*; el menú también tiene *Copiar token*.
  - Editor:
    - campos con etiqueta arriba y token con botón de copiar;
    - cada sensor en su tarjeta, con botón visible para quitarlo (antes había que deslizar);
    - fórmula plegable con vista previa;
    - abajo, *Cancelar*, *Guardar* y *Eliminar*, en lugar de los botones flotantes.
- **Histórico** (`production/historical-details`):
  - Filtros en una sola tarjeta y organización en la barra; *Exportar* (Excel/PDF) también en la barra.
  - Fila de 4 indicadores: Muestras, Máximo, Mínimo y Promedio.
  - Gráfica a todo lo ancho, con selector Área/Línea/Barras. El resto de los ajustes queda en un menú.
  - Tabla de lecturas con buscador y conteo.
  - Acepta `?org=&machine=&sensor=` para abrir con el dispositivo y el sensor ya elegidos (enlace desde Dispositivos).
- Sin cambios de backend ni de datos.

## 2026-12-03 — Indicadores: caben en la celda, termómetro de una pieza y opción de animaciones

- Los indicadores **nunca rebasan su celda**: el dibujo se ajusta al contenedor (pantallas 2K o celdas agrandadas a mano). El SVG ya no aporta altura al layout; la barra usa tamaños relativos a la celda (`container-type: size`).
- Termómetro: tubo y bulbo son **una sola pieza** (contorno y líquido en un solo trazo, sin la "rueda" del medio).
- Opción **Animaciones** (`parameters.animate`, 'N' = apagadas) en Indicadores y On/Off: quita valor animado, destello, onda/burbujas, giros y pulso. Sin valor = activas.
- Editor: los `toggle` aceptan `defaultOn` (se ven activos si no hay valor guardado).

## 2026-12-03 — Indicadores renovados (Gauge, Termómetro, Nivel, Barra)

- Un solo componente SVG para los 4 (`widgets/indicator/indicator-widget.component.ts` + reglas en `indicator-logic.ts`). Usan los **mismos parámetros guardados**; los widgets existentes se ven mejor sin tocarlos.
- **Gauge**: se ajusta a la celda; estilos *Arco*, *Aguja* y *Carátula* (realista, con lectura digital); marca de meta.
- **Termómetro**: tubo de vidrio, color según el valor, escala clara, líneas de límite, llenado animado.
- **Nivel (tanque)**: cilindro con onda y burbujas, valor + %, líneas de límite, escala más grande.
- **Barra**: más gruesa, degradado, meta ("Meta X"), escala; horizontal o vertical.
- Todos: valor animado, destello con lectura nueva, flecha de tendencia, aviso "Sin datos hace X", colores *Degradado* o *Por zonas* (bajo/normal/alto).
- Parámetros nuevos opcionales: `gaugeStyle`, `colorMode`, `lowLimit`, `highLimit`, `decimals`, `showTrend`, `showPercent`, `staleMinutes`.
- Los componentes anteriores (`components/gauge`, `thermometer`, `water-tank`, progress bar) ya no se cargan desde el tablero; quedan sin uso.

## 2026-12-03 — On/Off: estilos en segmento e icono "Indicador"

- *Estilo* ahora es un segmento: **Equipo · Icono · Etiqueta · Piloto**. Campo nuevo `segment` en el editor.
- Los campos solo aparecen cuando aplican (`showWhen`): el *Icono* no sale con Piloto; *Color del equipo* solo con Equipo; *Pulso* con Equipo y Piloto.
- "Indicador" deja de ser estilo y pasa a ser un **icono** (círculo con medio tono) y un **equipo realista** (lámpara de panel con domo). Los widgets guardados con `variant: indicator` se ven igual (se leen como Icono + icono Indicador).

## 2026-12-03 — On/Off: estilo "Equipo realista"

- Nuevo estilo del On/Off (Apariencia → *Estilo* → Equipo realista): cada icono tiene su equipo dibujado a color, con volumen y sombra (`widgets/onoff-art/equip-art.component.ts`, un solo componente con degradados compartidos).
- Al encender **solo cambia la parte "viva"**; el resto del equipo se ve igual:
  - Encendido: botón luminoso · Motor y Bomba: piloto + acoplamiento girando · Ventilador: aspas + piloto · Luz: foco y haz.
  - Válvula: piloto del actuador + flujo en la mirilla · Banda: cajas y rodillos avanzan + piloto · Calor: resistencias al rojo + piloto.
  - Compresor: volante girando, manómetro sube + piloto · Alarma: torreta con reflector giratorio · Puerta: luz encima · Conexión: piloto de la toma · Estado: segmento de la torre de señalización.
- Opción nueva *Color del equipo* (`parameters.equipColor`, por defecto azul). La luz usa el *color encendido* del sensor. *Pulso al encender* también aplica.
- Colores como atributos SVG: la captura PNG/PDF sale igual. Animaciones desactivadas con "reducir movimiento". Los widgets existentes no cambian.
- Fix: Interruptor, Botón y Deslizador no mostraban icono en *Agregar widget* (faltaba registrar `toggle-outline`, `radio-button-on-outline` y `options-outline` en `widget-registry.ts`).
- Editor: con *Equipo realista*, el selector de *Icono* muestra cada equipo a color con su nombre (`equipArtWhen` en el campo `icon`). Los On/Off **nuevos** empiezan con este estilo; los existentes conservan el suyo (cambiar *Estilo* en Apariencia).

## 2026-12-03 — Widgets de control y autoscroll al organizar

- **Control** (categoría nueva en la galería): **Interruptor**, **Botón** y **Deslizador** (`widgets/control/`). Mandan un valor al equipo por MQTT con `POST control/command`.
  - Estado: Enviando → Esperando al equipo → Confirmado (cuando llega una lectura con el valor enviado, máx. 10 s) o "Enviado, sin confirmación".
  - Confirmación antes de enviar (activa por defecto en Interruptor y Botón). Sin permiso se ve "Solo lectura".
  - Opción "Permitir a Visualizador y Andon"; Admin/SuperAdmin siempre pueden. El servidor repite todas las validaciones.
- **Autoscroll**: al arrastrar o redimensionar un widget cerca del borde superior o inferior, la página se desplaza sola (más rápido cuanto más cerca del borde) y el widget la sigue (`dashboard-grid/edge-autoscroll.ts`). gridstack no lo lograba porque en Ionic el contenedor que se desplaza está dentro del shadow DOM de `ion-content`.
- **Desplegar después del backend** con `services/iot/control.js`.

## 2026-12-03 — Seguridad de usuarios y Usuarios en 2K

- Al editar un usuario sin escribir contraseña se manda vacía (el backend `65533fa` guarda hashes y conserva la actual). Ya no se usa la contraseña que antes devolvía el servidor.
- No puedes cambiar tu propio rol, desactivarte ni eliminarte (también lo impide el servidor). Un Admin no ve el botón de editar en un SuperAdmin.
- Login: la contraseña solo se guarda en el dispositivo si se marca "Recordar" (antes siempre).
- Usuarios en pantallas grandes: usa todo el ancho (hasta 2200 px), resumen en 4 columnas (2 en celular), columnas repartidas.
- **Desplegar después del backend** `65533fa`.

## 2026-12-03 — Menú de tableros con buscador · Usuarios y organizaciones

- **Menú**: buscador de tableros (desde 6 grupos; sin acentos, por nombre u organización) y paginación: la lista no pasa de ~50 % del alto de la ventana (página según el alto). Nombres en una línea con "…". Al reordenar se ven todos.
- **Usuarios** rediseñado: tarjetas de resumen, búsqueda, filtro por rol y estado, tabla limpia, formulario por secciones con validación, botones Guardar/Cancelar/Eliminar al pie. Al editar, la contraseña vacía no se cambia. Solo un SuperAdmin asigna el rol SuperAdmin.
- **Organizaciones** (pestaña nueva, solo SuperAdmin): tarjetas con miembros; *Nueva organización* (código, nombre, ubicación y método; coordenadas en Registros) y *Miembros* para ligar usuarios. La sesión se actualiza sin volver a entrar. Requiere el backend `316cce2`.
- `models/list-pager.ts`, `settings/users/user-admin.ts` (+ specs).

## 2026-12-03 — On/Off: estilo "Piloto realista"

- Nuevo estilo en el editor del On/Off (Apariencia → *Estilo* → Piloto realista): aro metálico, lente de vidrio con reflejo, resplandor al encender y placa grabada con el estado. Apagado = lente oscura del mismo color.
- *Pulso al encender (piloto)*: el resplandor late suave (`parameters.pulse = 'Y'`; se desactiva con "reducir movimiento").
- Colores como atributos SVG (`widgets/pilot-light.ts` + spec): la captura PNG/PDF sale igual. Los widgets existentes no cambian.

## 2026-12-03 — Sin scroll dentro de los widgets

- El ajuste a la caja ahora mide alto **y ancho**, cuenta desde 1 px de desborde y aplica también con escala manual.
- Se recalcula desde cero cuando cambia el ancho de la cuadrícula (ventana, menú lateral, celular) o el alto de fila, esperando a que el tamaño se asiente (antes podía quedarse pequeño tras agrandar la ventana).
- Tablas, alertas y texto no se encogen para caber (son listas que deben desplazarse).
- Mapa de planta: el mapa llena su caja (sin alto mínimo fijo).
- Probado: 1920×1080, 1366×768, 1024×700 y 375×812 → 0 de 19 widgets con scroll interno.

## 2026-12-03 — Widgets que se adaptan a la pantalla y contraste de controles

- **Fila adaptable**: el alto de fila de la cuadrícula baja en pantallas con poca altura (52 px desde ~1150 px de alto, mínimo 32 px). En HD caben más filas. Tablero → Configuración → *Tamaño*: "Ajustar a la pantalla" (por defecto) o "Tamaño fijo" (`settings.view.fit`).
- **Contenido escalado**: el contenido (no el contenedor) se reduce en la misma proporción con CSS `zoom`; si aun así no cabe, se ajusta solo hasta caber (solo con escala "Normal"). Gráficas, mapas, imágenes y separadores no se escalan (ya se ajustan solos).
- **Escala por widget**: en "Organizar", botones − / + (50 %–150 %) en cada widget; también en el editor → Apariencia → *Tamaño del contenido* (`parameters.contentScale`, '' = normal). Ej.: termómetro menos alto.
- `widgets/widget-scale.ts` (+ spec). Cuadrícula: inputs `cellHeight`, output `scaleChange`.
- **Modo oscuro**: ya no depende del tema del sistema operativo (antes, con Windows en claro y la app en oscuro, quedaba a medias). Nuevo `theme/controls.scss`: primario más claro en oscuro (#4f8cff), cada fila con control (input, select, rango, toggle, checkbox) con fondo y borde propios y separación, pista visible en rangos/toggles, segmentos y popovers con borde, foco de teclado visible.

## 2026-12-03 — Fase 4 secciones y Fase 7 migración

- **Secciones apiladas**: encabezado con color, icono, contador y colapsar. En "Organizar": renombrar, color, icono, subir/bajar, eliminar, "+ Sección" y selector "Sección" en cada widget para moverlo. `widgets/dashboard-sections.ts` (+ spec).
- **Migrar a nuevo formato** (menú ⋮, si el tablero es v1): guarda el acomodo de todos los widgets con respaldo; **Restaurar respaldo** lo regresa. Un tablero v2 siempre usa la cuadrícula nueva.
- `ApiService.DeleteRequestRenderQuiet`. `PageWidget.sectionId` (de `section_id`).
- Requiere el backend nuevo (`dashboard_sections.js`, `dashboard_migration.js`); sin él no cambia nada visible.

## 2026-12-03 — Carga sin parpadeo y vista previa del On/Off

- `monitoring.page`: los widgets se muestran cuando ya llegaron los ajustes de organización y tablero (antes se veían sin estilo y luego con estilo). Los ajustes quedan en memoria de la sesión: al volver a un tablero se pintan al instante y se actualizan en segundo plano.
- `WidgetShell`: input `previewWhileLoading` (contenido atenuado + indicador encima). El On/Off lo usa: muestra su icono con "Cargando…" en vez de un tablero vacío.

## 2026-12-03 — Fase 6b: ajustes por tablero, plantillas, PNG de un widget

- **Configuración del tablero** (antes "Configuración general") en pestañas: *Tablero* (densidad, recarga, apariencia propia), *Estilo*, *Organización*, *Colores masivos* (ya sin botón flotante; pide confirmación).
- `widgets/dashboard-settings.ts` (+ spec): `sanitizeView`, `densityMargin`, `mergeAppearance`. La página pasa `pageAppearance` (organización + tablero) a los widgets.
- `widgets/appearance-fields/` — controles de apariencia reutilizados por organización y tablero ("Como la organización").
- Cuadrícula: input `margin` (densidad). Host y cuadrícula: input `reloadKey` (recarga periódica; se pausa al editar o con la pestaña oculta).
- **Plantillas**: `widgets/dashboard-templates.ts` (+ spec); menú ⋮ → "Nuevo desde plantilla"; sensores asignados en orden del catálogo.
- **Descargar un widget**: modo selección (clic en el widget, Esc cancela).
- Fix: las capturas buscan la cuadrícula dentro de la página (Ionic puede conservar otra página de tablero oculta). On/Off con atributos SVG para que salga bien en PNG/PDF.
- Back: `settings.view` en `PUT /dashboardsGroup/:id/settings` (requiere reiniciar/desplegar el back).

## 2026-12-03 — Fase 6 cerrada: rango global, exportar/importar, duplicar, PNG/PDF, modo TV

- **Rango del tablero**: selector en la barra (solo si hay widgets con rango). `widgets/dashboard-range.ts` (+ spec); el host (`rangeOverride`) recrea solo los widgets cuyo rango cambia. Campo "Ignorar rango del tablero" (`ownRange`) en Serie de tiempo, Mapa de calor, Contador y Sparkline.
- **Menú ⋮**: Modo TV, Descargar PNG/PDF, Exportar JSON, Importar JSON y Duplicar tablero (estos dos con permiso de edición).
- **Exportar/importar**: `widgets/dashboard-transfer.ts` (+ spec). Importar valida el archivo, remapea sensores/máquinas (los que faltan se marcan; sin destino se quitan del widget) y agrega debajo o crea tablero nuevo (con su estilo si eres Admin).
- **PNG/PDF**: `widgets/dashboard-snapshot.ts`; dependencias nuevas `html-to-image` y `jspdf` (import dinámico). PDF en JPEG (~300 KB). Clase `no-export` excluye elementos.
- **Modo TV**: oculta barra y menú lateral (`body.kiosk-mode`), rota entre tableros sin recargar la página, URL guardable. Esc o "Salir".
- `app.component` escucha `dashboards:changed` para refrescar el menú tras duplicar/importar.
- Back: `services/iot/dashboard_transfer.js` (ver CHANGELOG del back). **Requiere reiniciar/desplegar el back** para duplicar e importar.

## 2026-12-03 — Barra del tablero y contraste en tema oscuro

- Barra de `/monitoring/:groupId`: "Agregar widget" redondo con sombra; "Organizar" (icono `move-outline`) reemplaza a `grid-outline` y cambia a "Listo" (verde) al activarse; el lápiz pasa a `settings-outline` ("Configuración del tablero"). En celular solo iconos.
- Modal de widgets en oscuro: borde y sombra del modal, buscador, tarjetas, chips y vista previa con colores derivados de `--ion-text-color-rgb` (`--we-surface`, `--we-line`, `--we-muted`). Editor de estilo con bordes adaptativos.
- Nota: las variables oscuras de `theme/variables.scss` siguen dentro de `@media (prefers-color-scheme: dark)` (comportamiento previo, sin cambio).

## 2026-12-03 — Estilo personalizado por tablero y por widget (tipo Ubidots)
- Sin CSS libre: lista cerrada de propiedades validadas (`widgets/widget-style.ts`, igual que `iot-services-rd/services/iot/style_sanitizer.js`):
  - fondo (color o degradado con ángulo), texto, texto secundario, fondo y texto del encabezado, borde (color y grosor), esquinas, sombra, tipografía (6 opciones del sistema), tamaño y grosor del título, relleno;
  - solo para el tablero: fondo de la página (color o degradado).
  - Colores: `#hex`, `rgb()/rgba()` con rangos válidos o `transparent`. Números con rango. Lo que no valida se descarta y se lista.
- **Herencia**: organización (apariencia) → **tablero** → **widget**; el más específico gana.
- **Editor reutilizable** `widgets/style-editor/` con dos modos:
  - **Campos**: un control por propiedad.
  - **CSS**: texto `propiedad: valor;` que se convierte al mismo estilo validado. Se rechazan selectores, llaves, `@`, `url()`, y las propiedades no permitidas se listan.
  - Avisa poco contraste entre texto y fondo.
- **Tablero**: lápiz → Configuración general → "Estilo de este tablero" (vista previa en vivo; Descartar / Guardar; al cerrar sin guardar se descarta). Se guarda con `PUT dashboardsGroup/:id/settings` en `mes_dashboards_group.settings` (**columna aplicada 2026-12-03**).
- **Widget**: editor → Apariencia → "Estilo personalizado"; se guarda en `parameters.style` (sin cambio de esquema; vacío = hereda del tablero).
- Aplicación: el host agrega clases `ws-*` y variables `--ws-*` al contenedor `.wa`; `global.scss` ("Estilo personalizado") las aplica a los 21 tipos sin tocar sus componentes. `radius` del estilo reemplaza a "Esquinas".
- Requiere reiniciar/desplegar el backend con `dashboard_group_settings.js`; sin él, el editor de tablero queda en "vista previa".
- Pruebas: 52/52 (nuevas: `widget-style.spec.ts`).

## 2026-12-03 — On/Off y Contador rehechos
- **On/Off** (`components/onoff/`): plantilla de ~130 KB (vectores convertidos) reemplazada por un componente de ~9 KB con iconos SVG de trazo (`widgets/onoff-icons.ts`, ~3 KB, 13 iconos: encendido, motor, bomba, ventilador, luz, válvula, banda, calor, compresor, alarma, puerta, conexión, estado). Ventilador y bomba giran cuando están encendidos (se desactiva con "reducir movimiento").
  - Estilos (`variant`): **Icono** (con halo), **Indicador** (círculo de color con medio tono, como el de referencia de Ubidots) y **Etiqueta** (pastilla).
  - Opcionales nuevos: `onLabel`, `offLabel`, `offColor`, `showValue`, `invert` (encendido bajo el umbral). Se conservan `sensors[0].max` (umbral), `sensors[0].maxColor` (color encendido) y `selectedIcon` (`idea` → `bulb`).
  - Se adapta a la celda: el icono crece con el espacio y pasa a horizontal cuando la celda es baja.
- **Contador** (`components/counter/`): antes sumaba en el navegador todas las lecturas crudas del rango y mostraba 6 dígitos fijos que no cabían al achicar.
  - Ahora el total lo calcula el backend por bucket (`aggregation: sum`, o `min`+`max` para totalizadores) en la petición en lote; el tiempo real suma encima. Cálculos en `counter-math.ts` (con pruebas).
  - Modo del sensor (`countMode`): **piezas por lectura** (suma) o **total acumulado** del equipo (cuenta lo que creció, incluso con reinicios).
  - Muestra total, **ritmo por hora**, **meta** opcional con barra de avance y **barras por intervalo** (40). El número se ajusta al ancho (formato compacto "12.5 mil" si no cabe) y oculta detalles en celdas bajas.
  - Ventana en el editor (columna `date_range`): hoy, última hora, 24 h, esta semana, 7 días, 30 días, este mes. Se recarga sola al cambiar el día/semana/mes y cada 5 min en ventanas móviles. Los valores anteriores `current` y `custom` se leen como "Hoy"; ya no hay selector en el encabezado del widget.
- Ambos pasan a `WidgetShell` (`legacy: false`): menú, apariencia por organización y vista previa iguales a los widgets nuevos. Con `widgetEditor='legacy'` ya no tienen su modal propio.
- `DashboardDataService.series` acepta `aggregation`; `rangeFromOption` agrega `thisWeek` y `last30days`; `WidgetShell` oculta de verdad el contenido mientras carga; selector de iconos SVG en el editor; `defaultDateRange` por tipo.
- Pruebas: 43/43.

## 2026-12-03 — Widgets de contenido: Banner, Texto, Imagen, Reloj, Separador
- Nueva categoría **Contenido** en la galería (completa el punto 6 del plan: galería con iconos por categoría). Ninguno usa sensores ni hace peticiones de datos.
  - **Banner**: título, subtítulo, fondo color/degradado (2 colores + ángulo), imagen (cubrir / ajustar / logo junto al texto), oscurecer imagen, color de texto, alineación, enlace opcional.
  - **Texto**: markdown mínimo seguro (`content/mini-markdown.ts`: escapa todo el HTML; títulos, negrita, cursiva, código, listas).
  - **Imagen**: ajuste contener/cubrir/estirar, enlace opcional, texto alternativo.
  - **Reloj**: hora y/o fecha, zona horaria, 24 h, segundos, tamaño, color. El intervalo corre fuera de la zona de Angular.
  - **Separador**: línea (continua/guiones/puntos/sin línea) con etiqueta opcional; sin tarjeta.
- **Imágenes**: `services/assets.service.ts` comprime en el navegador a WebP (máx. 1920 px, ≤ 2 MB; GIF tal cual), sube con `POST assets` y guarda solo la clave en `parameters.imageKey`. URL pública `<api>/assets/<key>`. Botón **Descargar** (exportar) en el editor.
- Editor: campos nuevos `image` (subir / cambiar / descargar / quitar) y `textarea`.
- `WidgetShell`: opciones `headerless` (sin barra de título; menú ⋮ flotante al pasar el cursor) y `flush` (sin relleno).
- Fix: al cambiar de tipo en el editor ya no se heredan claves propias del tipo anterior (p.ej. `textColor` blanco del Banner al pasar a Texto). `changeDraftType` conserva solo las claves comunes.
- Enlaces solo `http(s)://` o rutas internas (`/monitoring/3`); colores solo hex (`content/content-utils.ts`).
- Pruebas: 38/38 (nuevas: `mini-markdown.spec.ts`, `content-utils.spec.ts`, cambio de tipo).
- Requiere el backend con `POST/GET /api/assets` y la tabla `mes_assets` (**ya creada** el 2026-12-03).

## 2026-12-03 — Textos de UI más cortos
- Indicaciones reducidas al mínimo (barra de modo edición, modal de apariencia, vista previa del editor, descripciones de la galería). Criterio: etiquetas cortas, sin párrafos en pantalla; lo explicativo va en `docs/`.

## 2026-12-03 — Apariencia de widgets y de la organización; fixes
- **Por widget** (editor → pestaña Apariencia): encabezado con color / sin color, título a la izquierda / centrado, esquinas (rectas a 20 px). Claves nuevas en `parameters`: `headerStyle`, `titleAlign`, `cardRadius`; sin ellas el widget hereda de la organización.
- **Por organización** (lápiz → "Configuración general" → Apariencia de la organización): tema claro/oscuro, fondo del dashboard, fondo de widgets y los mismos tres valores por defecto. Vista previa en vivo; se guarda con `PUT organizations/:id/dashboard-settings`. Columna `mes_organizations.dashboard_settings` **ya aplicada** (2026-12-03); requiere reiniciar el backend con el código nuevo.
- Implementación: `widgets/widget-appearance.ts` (resolución org → widget) + contenedor `.wa` en `widget-host` + reglas en `global.scss` ("Apariencia de widgets") que ajustan los 14 widgets anteriores sin modificarlos.
- **Botón "Agregar widget"** siempre visible en la barra (Admin/SuperAdmin), no solo en modo edición.
- **Fix NG0100** en `alerts-feed`: el tiempo transcurrido usaba `new Date()` en el template; ahora un reloj `now` que avanza cada segundo.
- `ApiService.GetRequestRenderQuiet` (aditivo). Pruebas: `widget-appearance.spec.ts` (30/30 total).

## 2026-12-03 — Dashboards Fase 3: cuadrícula 2D (ancho + alto)
- **Nuevo** `widgets/dashboard-grid/` (gridstack 14): widgets con posición y tamaño libres en 12 columnas; **modo vista** fijo y **modo edición** (botón ▦ en la barra, Admin/SuperAdmin) para arrastrar y estirar desde los bordes; móvil apila en 1 columna.
- **Nuevo** `widgets/widget-layout.ts`: layout en `parameters.layout` {x,y,w,h}. Dashboards existentes sin layout se acomodan como antes (orden `index`, ancho `col_size`, alto 9 filas ≈ 450 px). Nada se guarda hasta que el usuario mueve algo en modo edición.
- **Guardado**: `PUT dashboards/layout` en lote (backend nuevo), agrupado 800 ms; si el backend no lo tiene, guarda widget por widget con `PUT dashboards/:id` (conservando todos los params). Altas nuevas nacen con su lugar debajo de todo.
- **Widgets**: tarjetas actuales llenan su celda (contenido con scroll si no cabe); `chart` y `heatmap` aceptan `fillHeight` (aditivo) y crecen con la celda. `ApiService.PutRequestRenderQuiet` (aditivo).
- **Interruptor**: `localStorage.dashboardLayout='legacy'` → fila CDK anterior.
- **Pruebas**: `widget-layout.spec.ts` + anteriores: 26/26. Verificado en navegador con datos simulados (acomodo, estirar → un PUT, modo vista estático, móvil y regreso, interruptor). **No verificado** con datos reales ni guardado contra el backend.

## 2026-12-03 — Fix Fase 2: pantalla congelada al agregar widget y widgets encogidos
- **Congelamiento**: la galería del editor usaba getters (`filteredCategories`, `fieldsFor`) que devolvían arreglos nuevos en cada detección de cambios → `ngFor` recreaba las tarjetas sin fin y bloqueaba el hilo principal. Ahora son listas en caché + `trackBy` (`widget-editor.component.ts/html`).
- **Separación entre widgets**: `.widget-container > * { transform: scale(.8) }` de `monitoring.page.scss` antes no tenía efecto (los widgets eran elementos inline); el host nuevo era `display:block` y sí se encogía al 80 % dejando huecos. `app-widget-host` ahora es `display: contents` → mismo layout que antes.
- Verificado en navegador (dev, datos simulados): abrir galería, filtrar, elegir tipo, pestañas, cerrar, "Editar" desde un widget, tamaño de widgets.

## 2026-12-03 — Dashboards Fase 2: catálogo de widgets, host dinámico y editor genérico
- **Nuevo** `src/app/widgets/`: `widget-registry.ts` (catálogo con categoría, icono, campos de edición, carga perezosa), `widget-config.ts` (conversión BD ↔ página ↔ borrador, cuerpos POST/PUT), `widget-host/` (reemplaza el `ngSwitch` de la página), `widget-shell/` (marco común de widgets nuevos), `widget-editor/` (galería por categoría + formulario Datos/Apariencia/Avanzado + vista previa en vivo).
- **Widgets nuevos**: `metric` (valor, unidad, delta y mini-tendencia) e `indicator` (arco/barra/tanque/termómetro con color por rango). Los 14 tipos actuales siguen igual.
- **Formato en BD sin cambios** (mismas claves de `parameters`, mismos endpoints). Al editar se fusiona sobre los parámetros existentes → ya no se pierden claves (bug de los editores viejos). `updated_by` usa el usuario real.
- **Widgets actuales**: `@Output() edit` aditivo; si la página lo escucha, su "Editar" abre el editor genérico; si no, abre su modal propio como antes.
- **Página**: componentes de widget cargados bajo demanda (bundle inicial más chico); editor en `ion-modal.widget-editor-modal`.
- **Interruptor de emergencia**: `localStorage.widgetEditor='legacy'` → modal de alta y editores por widget anteriores (el render vía host se mantiene).
- **Pruebas**: `widgets/widget-config.spec.ts` + specs Fase 1: 21/21. Build dev OK. **No verificado visualmente** en un dashboard real.

## 2026-12-03 — Dashboards Fase 1 (front): tiempo real compartido + carga en lote
- **Nuevo** `services/realtime.service.ts`: un solo WebSocket para todos los sensores (antes uno por sensor por widget), reconexión, conteo de referencias, liberación automática con `DestroyRef` (antes 15 de 20 componentes no cerraban sus sockets).
- **Nuevo** `services/dashboard-data.service.ts`: agrupa las cargas iniciales de todos los widgets en `POST dashboards/data`; respuestas adaptadas a la forma de los endpoints viejos; fallback automático por request; catálogo de máquinas/sensores en caché 60 s.
- **Widgets migrados** (solo cambia la línea de petición/suscripción): charts, counter, gauge, heatmap, numeric, onoff, progress-bar, sensor-table, sparkline, thermometer, watertank. `monitoring.page.ts` usa el catálogo en caché. `ApiService.PostRequestRenderQuiet` (aditivo).
- **Cambio visible**: las gráficas (`chart`) piden `maxPoints=1000` → en rangos largos se ven promedios por intervalo (el CSV del toolbar exporta esos puntos). Para datos crudos: `historical-details`. Ajustable en `CHART_MAX_POINTS`.
- **Interruptores de emergencia** (sin redeploy): `localStorage.realtimeMode='legacy'`, `localStorage.dashboardBatch='off'`.
- **Despliegue**: backend primero (si el front llega antes, el batch cae solo a endpoints viejos, pero el WS compartido necesita `sensor-subscribe` → usar `realtimeMode='legacy'` mientras tanto).
- **Pruebas**: `realtime.service.spec.ts` y `dashboard-data.service.spec.ts` (10/10). La suite completa no compila por specs viejos rotos (`watertank.component.spec.ts`, `auth.guard.spec.ts`), ajenos a este cambio.

## 2026-12-03 — Plan dashboards: punto 1 completado (backend)
- Sin cambios en el front. Backend: índice compuesto (pendiente de aplicar en Render) y `maxPoints` opcional en `GET /sensorsData`. Ver `iot-services-rd/docs/CHANGELOG.md`.

## 2026-12-03 — Plan: regla de no-ruptura
- `plan-dashboards.md`: se agrega la "Regla de no-ruptura" (endpoints, ingesta, tablas, JSONB, WS y envelope no cambian; todo es aditivo). Se ajustan los puntos de Fase 1 que podían alterar respuestas existentes (downsampling por defecto, auth, envelope, query única) y `layout` ya no reemplaza `size`/`order`.

## 2026-12-03 — Documentación inicial y plan de dashboards
- Se crea `docs/` (README, arquitectura-general, frontend, dashboards-actual, plan-dashboards, CHANGELOG). Sin cambios de código.
- Estado al documentar: módulo Eventos sin commit (`integrations/modules/events/`, `models/event-rule.ts`, cambios en `app.routes.ts`, `app.component.*`, `api.service.ts`).
