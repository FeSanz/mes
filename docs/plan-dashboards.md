# Plan de acción — Dashboards configurables

> Estado: **en curso** (2026-12-03): fases 1–4, 6 y 7 hechas; de la Fase 5, contenido y control hechos. Marcar `[x]` al completar cada punto y registrar en `CHANGELOG.md`.
> Contexto del estado actual: [dashboards-actual.md](dashboards-actual.md).

## Objetivo

Dashboards configurables con un **enfoque** similar a Ubidots (no copiar estilos, interfaces ni forma de sus widgets):

- Al agregar un widget, ver una **galería con iconos**, separada por categorías: **Métricas, Gráficas, Tablas, Mapas, Control, Indicadores, Contenido**.
- Widgets nuevos de contenido: **Banner** editable (texto, fondo, imagen importable/exportable), texto, imagen.
- **Secciones** dentro de un dashboard.
- Control de **ancho y alto** del widget y de su contenedor (grid 2D).
- Widgets **más simples y rápidos**: menos peticiones, menos conexiones, datos ya agregados desde el backend.

## Principios

1. **Compatibilidad**: los dashboards existentes deben seguir funcionando durante toda la migración (renderer legado detrás de una bandera hasta migrar).
2. **Primero rendimiento de datos**, luego UI: la nueva UI sobre la capa de datos actual heredaría la lentitud.
3. **Un widget = componente de presentación**. La carga de datos y el tiempo real los resuelve un servicio común, no cada widget.
4. **Agregar un tipo de widget = registrar una entrada** en un catálogo, sin tocar la página ni el modal.

## Regla de no-ruptura (obligatoria en todas las fases)

La estructura existente **no se mueve**: lo nuevo se agrega al lado, y lo viejo se retira solo al final (Fase 7), cuando nada lo use.

| Qué | Regla |
|---|---|
| Endpoints existentes | **No cambian** ruta, parámetros, forma de respuesta ni comportamiento por defecto. La lógica nueva va en **endpoints nuevos** o detrás de **parámetros opcionales nuevos**. |
| Ingesta (`POST /sensorData(s)`, MQTT cliente y broker, `sensor_data_handler.js`) | **Fuera de alcance**: no se toca. Dispositivos y ERP siguen enviando igual. |
| Tablas / columnas | Solo `ADD COLUMN` (nullable) y `CREATE TABLE` / `CREATE INDEX`. Nada de `DROP`, `RENAME` ni cambios de tipo. |
| `parameters` JSONB | Los widgets v1 se **leen** con `normalizeLegacy` pero **no se reescriben** hasta que el usuario migre ese dashboard (con respaldo del JSON original). |
| WebSocket | El mensaje actual `{typews:'sensor', sensor_id}` y el payload `{data:{sensorId,...}}` siguen idénticos; multi-sensor es un formato adicional. |
| Respuestas | Si se unifica el envelope, se **agrega** `errorsExistFlag` **sin quitar** `existError` (el front lo usa, p.ej. `monitoring.page.ts` al duplicar). |
| Seguridad (auth en lecturas de sensor) | No se activa sin antes verificar todos los consumidores (front, apps, integraciones externas). Primero en endpoints nuevos. |

Cada entrega se valida comparando la respuesta de endpoints existentes antes/después (mismo request → mismo JSON).

---

## Fase 1 — Capa de datos (backend + front) · *prioridad alta, base de todo*

**Backend (`iot-services-rd`)**
- [x] Índice compuesto `CREATE INDEX CONCURRENTLY idx_sensor_data_sensor_time ON mes_sensor_data (sensor_id, date_time DESC);` — SQL en `indices.sql` (2026-12-03). **⚠️ Falta ejecutarlo en Render.**
- [ ] `sensorsData` / `sensorsDataHM`: *(se decidió no tocarlo en el punto 1; se resuelve con el endpoint batch)* (opcional) reemplazar el `for` por sensor con **una sola query** `WHERE sensor_id = ANY($1)`, **solo si la respuesta queda idéntica** (mismo orden, campos y tipos; verificar con requests reales). Si hay duda, no tocarlos y usar el endpoint batch.
- [x] **Agregación automática** (downsampling) — hecho: parámetro opcional `maxPoints` en `sensorsData` (2026-12-03); el endpoint batch lo reutilizará. Los widgets aún no lo envían (se conecta en el punto 3). Sin ese parámetro, `sensorsData` devuelve exactamente lo de hoy (lo usan `historical-details` y los widgets actuales). Buckets sugeridos: 1h→raw/minuto, 24h→5 min, 7d→30 min/hora, 30d→día.
- [x] *(2026-12-03, `services/iot/dashboard_data.js` + `sensor_queries.js`; valida acceso por `mes_users_org`)* Endpoint **batch** de datos de dashboard: `POST /api/dashboards/data` con `{ requests: [{ key, kind: 'latest'|'series'|'heatmap'|'aggregate', sensors, range, aggregation }] }` → una respuesta con todos los resultados. La página hace **1 petición** al cargar en lugar de 1 por widget.
- [x] *(2026-12-03)* WebSocket **multi-sensor**: `{ typews:'sensor-subscribe', sensors:[1,2,3] }` y `{ typews:'sensor-unsubscribe', sensors:[...] }` guardando un `Set` por socket. Mantener `sensor_id` (uno) por compatibilidad.
- [x] *(batch ya con auth)* Endpoints nuevos (batch, layout, secciones, assets) nacen con `authenticateToken`. Agregarlo a `sensorData`, `sensorsLatest`, `sensorsData`, `sensorsDataHM` queda **diferido** hasta inventariar consumidores (riesgo de cortar apps/integraciones).
- [x] *(2026-12-03)* Envelope en `dashboards.js`: **agregar** `errorsExistFlag` junto a `existError` (no quitar el viejo).
- [ ] (Opcional, después) Tabla de rollups horarios/diarios o TimescaleDB si `mes_sensor_data` sigue creciendo; política de retención.

**Frontend (`mes`)**
- [x] *(2026-12-03, `services/realtime.service.ts`; interruptor `localStorage.realtimeMode='legacy'`)* `RealtimeService` nuevo: **un solo WebSocket** compartido, multiplexado, con reconexión y conteo de referencias por sensor; expone `sensor$(id): Observable`. Reemplaza `WebSocketService.SuscribeById` en los widgets.
- [x] *(2026-12-03, `services/dashboard-data.service.ts`; fallback automático a endpoints viejos; interruptor `localStorage.dashboardBatch='off'`; gráficas piden `maxPoints=1000`)* `DashboardDataService`: arma la petición batch con la config de todos los widgets, cachea el catálogo `machinesAndSensors` una vez por dashboard y reparte resultados (signals/observables por widget).
- [x] *(2026-12-03, `RealtimeService.scope(DestroyRef)` en los 11 widgets de sensor)* Limpieza garantizada: `takeUntilDestroyed()`/`DestroyRef` en todos los widgets (hoy 15 de 20 no liberan sockets).
- [ ] *(pendiente: requiere medir en un dashboard real tras desplegar)* Métrica base antes/después: nº de peticiones, sockets abiertos y tiempo hasta pintar un dashboard típico (anotarlo aquí).

## Fase 2 — Arquitectura de widgets (front)

> **Estado 2026-12-03**: hecha la parte que no toca BD. Ver detalle en [frontend.md](frontend.md#widgets-src-app-widgets). Interruptor: `localStorage.widgetEditor='legacy'` vuelve al modal y editores viejos.

- [x] *(2026-12-03, `src/app/widgets/widget-registry.ts` + `widget-types.ts`; 16 tipos: 14 actuales + `metric`, `indicator`; sin `dataKind`/`minSize` aún → Fase 3)* **Catálogo/registro** `widget-registry.ts`:
  ```ts
  interface WidgetDefinition {
    type: string;                 // 'metric', 'line-chart', 'banner', ...
    category: 'metricas'|'graficas'|'tablas'|'mapas'|'control'|'indicadores'|'contenido';
    label: string; description: string; icon: string;     // icono para la galería
    defaultSize: { w: number; h: number }; minSize?: { w: number; h: number };
    dataKind: 'none'|'latest'|'series'|'heatmap'|'alerts'|'custom';
    defaults: () => WidgetConfig;                          // config inicial
    configSchema: ConfigField[];                           // genera el formulario de edición
    load: () => Promise<Type<unknown>>;                    // lazy loadComponent
  }
  ```
- [x] *(2026-12-03, `widget-shell/`; solo lo usan los widgets nuevos — los 14 actuales conservan su tarjeta para no cambiar su aspecto)* **`WidgetShellComponent`**: marco común (título, menú editar/duplicar/eliminar/exportar, borde/color/radio, estados cargando/vacío/error, handle de arrastre). Los widgets solo dibujan contenido.
- [x] *(2026-12-03, `widget-host/` con `ViewContainerRef.createComponent` + `import()` perezoso)* Render dinámico con `NgComponentOutlet` desde el registro (adiós `ngSwitch`).
- [ ] *(parcial: `normalizeLegacy` existe pero **no** se versiona ni se cambia el formato guardado — se sigue guardando v1 por la regla de no-ruptura; al editar se fusiona sobre los params existentes para no perder claves)* `parameters` **versionado** (`"v": 2`) y **tipado por widget**; guardar solo los campos del tipo. Función `normalizeLegacy(params)` que convierte la forma actual v1 → v2 al leer.
- [x] *(2026-12-03, `widget-editor/`; galería con iconos por categoría + pestañas + vista previa; los widgets actuales reenvían su "Editar" a este editor)* **Editor de configuración genérico** a partir de `configSchema` con pestañas *Datos / Apariencia / Avanzado* y **vista previa en vivo**. El modal único de edición vive en la página, no dentro de cada widget.
- [ ] *(parcial: `metric` e `indicator` creados como tipos nuevos **junto** a los actuales; no se migran widgets existentes; uPlot pospuesto)* **Simplificar/unificar widgets** (mismo flujo de datos, variantes visuales):
  - `number` + `counter` + `sparkline` → **Métrica** (valor, unidad, delta vs periodo anterior, mini-tendencia opcional).
  - `gauge`, `thermo`, `watertank`, `progressbar` → **Indicador** con variante (arco, termómetro, tanque, barra) y rangos de color comunes.
  - `chart` (area/line/bar) → **Gráfica de serie de tiempo**; evaluar **uPlot** (ya instalado, mucho más rápido con muchos puntos) para línea/área en tiempo real y dejar ApexCharts para barras/donas/heatmap.

## Fase 3 — Layout 2D (ancho + alto)

> **Estado 2026-12-03**: hecha sin cambios de esquema. Interruptor: `localStorage.dashboardLayout='legacy'` vuelve a la fila CDK.

- [x] *(2026-12-03, gridstack 14, `widgets/dashboard-grid/`)* Reemplazar CDK drag-list + `angular-resizable-element` por un **grid 2D**: recomendado **gridstack.js** (activo, agnóstico, soporta subgrids/secciones) o `angular-gridster2`. Decisión pendiente (ver abajo).
- [x] *(2026-12-03, en `parameters.layout` en vez de columna nueva — sin ALTER TABLE; `widgets/widget-layout.ts`)* Guardar `layout` por widget: `{ x, y, w, h }` en grid de 12 (o 24) columnas.
  - BD: `ALTER TABLE mes_dashboards ADD COLUMN layout JSONB;` (se conservan `index`/`col_size` para el renderer legado).
  - Migración al leer: `w = col_size`, `h = defaultSize.h` del tipo, posiciones en flujo según `index`.
- [x] *(2026-12-03, con fallback a `PUT dashboards/:id` si el backend no está desplegado)* Endpoint nuevo `PUT /api/dashboards/layout` (lote, en transacción) para dashboards v2. `size` y `order` se mantienen intactos para v1.
- [x] *(2026-12-03, botón en la barra, solo Admin/SuperAdmin)* **Modo edición / modo vista**: en vista no hay drag/resize (más rápido y sin movimientos accidentales; ideal para rol Andon/Viewer y TV).
- [x] *(2026-12-03, < 768 px → 1 columna; no se guarda ese acomodo)* Responsivo: en móvil apilar en 1 columna respetando el orden; opcional layout propio por breakpoint.
- [x] *(2026-12-03, solo se usa en modo legacy; tras redimensionar se emite `resize` global y pulso `refreshData`; serie de tiempo y mapa de calor llenan el alto con `fillHeight`)* Eliminar `simulateResizeForAllWidgets`; los widgets reaccionan a su tamaño con `ResizeObserver` en el shell.

## Fase 4 — Secciones *(hecha 2026-12-03, apiladas; pestañas queda para después)*

- [x] Tabla `mes_dashboard_sections` (`section_id, dashboard_group_id, name, index, collapsed, settings JSONB`) y `mes_dashboards.section_id` (nullable = sección por defecto).
- [x] *(selector "Sección" en cada widget al organizar)* Cada sección = encabezado (título, color, icono, colapsable) + **su propio grid**; los widgets se pueden mover entre secciones.
- [x] CRUD/orden de secciones: `GET/POST/PUT/DELETE /api/dashboards/sections`, `PUT /api/dashboards/sections/order` (+ `PUT /dashboards/sections/assign` para mover widgets).
- [ ] (Después) Vista en **pestañas** como alternativa a secciones apiladas.

## Fase 5 — Galería "Agregar widget" + widgets nuevos

- [ ] Diálogo en 2 pasos: **(1)** galería en cuadrícula con icono + nombre, filtros por categoría y buscador; **(2)** configuración con vista previa. Generado 100% desde el registro.
- [ ] Mapa inicial de categorías:

  | Categoría | Widgets |
  |---|---|
  | Métricas | Métrica (valor/delta/mini-tendencia), Contador, KPI de disponibilidad |
  | Gráficas | Serie de tiempo (línea/área/barras), Heatmap día×hora, Dona/columnas (agregados) |
  | Tablas | Tabla de sensores (últimos valores), Feed de alertas, (nuevo) Tabla de OTs |
  | Mapas | Mapa de planta (existente), (nuevo) mapa geográfico de organizaciones/máquinas con Leaflet |
  | Indicadores | Indicador (gauge/termómetro/tanque/barra), On/Off / estado |
  | Control | Interruptor, Botón, Deslizador → `POST /control/command` publica en `comandos/<máquina>/<var>`, con permisos, confirmación y registro *(hecho 2026-12-03)* |
  | Contenido | **Banner**, Texto/Markdown, Imagen, Reloj/fecha, Separador |

- [x] *(2026-12-03: `widgets/control/` + `services/iot/control.js` + tabla `mes_control_commands`; ACL del broker por máquina; `/mqtt/publish` solo SuperAdmin)* **Widgets de control**: Interruptor, Botón y Deslizador. Admin/SuperAdmin siempre; Visualizador/Andon solo si el widget lo permite. Confirmación opcional, límite de 1 comando cada 700 ms, el equipo confirma reportando su estado como lectura.

- [x] *(2026-12-03: Banner, Texto, Imagen, Reloj y Separador en `widgets/content/`; la altura se ajusta en la cuadrícula)* **Widget Banner**: título/subtítulo editables, alineación, color o degradado de fondo, **imagen de fondo/logo importable** (subir) y **exportable** (descargar), altura ajustable, enlace opcional.
- [x] *(2026-12-03: tabla `mes_assets` con `public_key` aleatoria + `organization_id`; GET público por clave, POST con auth; límite 2 MB; sin SVG)* **Almacenamiento de imágenes**: Render tiene disco efímero → no guardar en filesystem. Propuesta inicial: tabla `mes_assets (asset_id, company_id, mime, bytes BYTEA, size, created_by, created_at)` + `POST /api/assets` / `GET /api/assets/:id` (con cache headers), compresión a WebP en el cliente y límite ~1–2 MB. Migrar a almacenamiento de objetos (S3/Cloudinary/Supabase) si crece.

## Fase 6 — Funciones a nivel dashboard *(cerrada 2026-12-03; lo no hecho pasa a la Fase 6b)*

- [x] **Rango de fechas global** *(2026-12-03: selector en la barra; aplica a Serie de tiempo, Mapa de calor, Contador y Sparkline; el widget lo ignora con "Ignorar rango del tablero" (`parameters.ownRange`); se recuerda por tablero en el equipo (`localStorage.dashRange:<id>`) y por URL `?range=`; no se guarda en BD)*
- [ ] Ajustes del dashboard: fondo, densidad, intervalo de refresco, tema claro/oscuro. *(parcial 2026-12-03: a nivel **organización** — tema, fondo de dashboard y de widgets, encabezado, título, esquinas — en `mes_organizations.dashboard_settings`; falta densidad, refresco y ajustes por dashboard)*
- [x] **Exportar / importar dashboard** como JSON *(2026-12-03: menú ⋮; formato `mes-dashboard` v1 (`widgets/dashboard-transfer.ts`); importar agrega debajo o crea tablero nuevo, con remapeo de sensores/máquinas; `POST /dashboardsGroup/:id/import`)*
- [x] **Exportar dashboard como imagen** (PNG) y PDF *(2026-12-03: `html-to-image` + `jspdf`, carga diferida; por widget queda en 6b)*
- [x] Duplicar dashboard completo *(2026-12-03: `POST /dashboardsGroup/:id/duplicate`, copia widgets y `settings`)*. Plantillas predefinidas → 6b (por ahora, un JSON exportado sirve de plantilla).
- [x] Modo **kiosco/TV** *(2026-12-03: menú ⋮ → Modo TV; pantalla completa, rotación 30 s–5 min entre tableros elegidos; URL guardable `/monitoring/7?kiosk=1&rotate=60&ids=7,8&range=today`; Esc para salir)*
- [ ] Mover la configuración masiva de colores actual (modal "general") a ajustes del dashboard.
- [x] *(2026-12-03: hecho como se describe abajo, salvo el nivel organización para `style` — la organización sigue con su apariencia; y sin UI para sobrescribir la apariencia de la organización por tablero, aunque el backend ya la guarda en `settings.appearance`)* **Estilos personalizados por dashboard y por widget** (pedido 2026-12-03; referencia: tablero de Ubidots del equipo con fondo de widget propio).
  - Hoy: apariencia por organización (`mes_organizations.dashboard_settings`) y por widget (`headerStyle`, `titleAlign`, `cardRadius` en `parameters`).
  - Propuesta: **no guardar CSS libre**. Guardar un JSON con propiedades permitidas y valores validados, y aplicarlo como variables CSS (`--wa-*`) en el contenedor `.wa`, igual que la apariencia actual.
    - Propiedades: fondo del widget (color o degradado), color de texto, color de acento, fondo del encabezado, borde (color/ancho), sombra (ninguna/suave/fuerte), radio, tipografía (lista cerrada), tamaño de título, relleno, opacidad del fondo.
    - Validación en front y back con la misma lista: colores hex/rgba, números con rango, valores de una lista. Lo que no valida se ignora y se avisa en el editor ("propiedad no válida"). Vista previa en vivo.
  - Niveles (el más específico gana): organización → **dashboard** → widget.
  - BD (aditivo): `ALTER TABLE mes_dashboards_group ADD COLUMN IF NOT EXISTS settings JSONB NOT NULL DEFAULT '{}'`; por widget va en `parameters.style` (sin cambio de esquema). Endpoint `PUT /dashboardsGroup/:id/settings` (Admin/SuperAdmin + acceso a la organización).
  - Opcional después: modo "CSS avanzado" con un subconjunto de propiedades escrito como texto (`background: …; color: …`), que se convierte al mismo JSON validado; nunca `<style>` ni selectores libres (pueden romper la página o inyectar contenido).

## Fase 6b — Pendientes movidos de la Fase 6 *(cerrada 2026-12-03)*

- [x] Ajustes por tablero: densidad (compacta/normal/amplia = margen de la cuadrícula), recarga de widgets (30 s–15 min) y apariencia propia que sobrescribe a la organización (`settings.view` y `settings.appearance`).
- [x] Configuración masiva de colores movida a la pestaña "Colores masivos" del modal "Configuración del tablero" (con confirmación).
- [x] Plantillas predefinidas: Monitoreo de máquina, Producción del turno, Pantalla Andon (`widgets/dashboard-templates.ts`), con el flujo de importación.
- [x] Exportar un widget como PNG: menú ⋮ → "Descargar un widget" y clic sobre él (todos los tipos).
- [x] Captura del On/Off: colores también como atributos SVG.
- [x] Tamaño de todos los widgets (50–150 %) desde el modo Organizar (`settings.view.zoom`).
- [x] Temas con miniatura claro/oscuro, *Según la app* y plantillas con manchas difuminadas; tamaño de widgets en la barra (pasos de 10 %); F11 = pantalla completa (2026-12-04).
- [x] Formas de los recuadros que conservan los colores (contorno, recto, flotante, sin recuadro…) y plantilla *Índigo* tomada del tablero 7 (2026-12-04).
- [x] Plantillas por widget con vista previa (reloj, termómetro, nivel, gauge, mapa de calor), reglas del mapa de calor visibles y Apariencia con botones (2026-12-04).
- [x] Barra del tablero ocultable con banners/imágenes/separadores fijos arriba, esfera 3D, colores del reloj, editor con el tipo en el título y texto seleccionable (2026-12-04).
- [x] Fila del banner fija completa, F9 para la barra y plantillas del widget de texto (2026-12-04).
- [x] Plantillas de forma y color para banner y separador (2026-12-04).
- [x] Modal de nuevo/editar tablero con plantillas, tarjetas y botones; guía del menú, botón *Nuevo tablero* y nuevo aspecto del tablero vacío (2026-12-04).
- [x] Tablero nuevo con estilo inicial (copiar el abierto o un tema) y modal sin scroll (2026-12-04).
- [x] Icono por tablero en el menú (`settings.icon`), organización en el encabezado del modal y tablero 32 *Catálogo de widgets* (2026-12-04).
- [x] Visor con zoom para el widget Imagen y brillo de Disponibilidad sin recorte (2026-12-04).
- [x] Escala de color por valor en indicadores (plantilla Temperatura, cortes arrastrables) y plantillas de estilo y objetos del SCADA (2026-12-04).
- [x] Widget SCADA, fases 1 y 2: visor animado con datos en vivo, 7 símbolos, tuberías con flujo y editor visual ([plan-scada.md](plan-scada.md)) (2026-12-04).
- [x] Redimensionar widgets más allá de lo visible y Duplicar a otro tablero (copiar o mover) (2026-12-04).
- [ ] Widget SCADA, fases 3–5: detalle al clic y control, más símbolos y plantillas, fondo con imagen, modo TV.
- [x] Barra de navegación en la serie de tiempo para acercar y recortar el periodo (2026-12-03).
- [x] Mapa de calor nuevo (`heatgrid`) y gráficas de serie de tiempo sin scroll (2026-12-03).
- [x] Tema automático claro/oscuro: `appearance.theme = 'auto'`, `settings.styleDark` y temas predefinidos en *Estilo* (2026-12-03).

## Fase 7 — Migración, pruebas y despliegue

- [x] *(2026-12-03: `dashboard_migration.js` + tabla `mes_dashboard_backups`; menú ⋮ → "Migrar a nuevo formato" / "Restaurar respaldo". Migrar = guardar el layout de todos los widgets; un tablero v2 ignora `dashboardLayout='legacy'`)* Columna `mes_dashboards_group.version` (1 = legado, 2 = nuevo). Renderer nuevo solo para v2; botón "Migrar a nuevo formato" que convierte parámetros y layout (con respaldo del JSON original).
- [x] *(71 pruebas: `widget-config`, `widget-registry`, `realtime.service`, secciones, etc.; prueba manual de secciones y migración en una copia del tablero 7)* Pruebas unitarias de `normalizeLegacy`, registro de widgets y `RealtimeService`; prueba manual con un dashboard real por cada tipo.
- [ ] **Pendiente del usuario:** desplegar back antes que front (endpoints nuevos son aditivos; el SQL ya está aplicado en la BD de Render). Aplicar SQL en Render y anotarlo en `iot-services-rd/docs/CHANGELOG.md`.
- [ ] *(espera: primero migrar todos los tableros reales)* Al migrar todo, retirar renderer legado, `angular-resizable-element`, endpoints `size`/`order` y `sensor_data_original.js`.

---

## Orden sugerido y tamaño relativo

| # | Entregable | Tamaño | Depende de |
|---|---|---|---|
| 1 | Índice + query única + downsampling (back) | S | — |
| 2 | WS multi-sensor (back) + `RealtimeService` (front) + limpieza de suscripciones | M | — |
| 3 | Endpoint batch + `DashboardDataService` | M | 1 |
| 4 | Registro de widgets + shell + render dinámico + `parameters` v2 | L | 2, 3 |
| 5 | Grid 2D + layout JSONB + modo edición/vista | L | 4 |
| 6 | Galería "Agregar widget" + editor genérico | M | 4 |
| 7 | Banner + texto + imagen + `mes_assets` | M | 4, 6 |
| 8 | Secciones | M | 5 |
| 9 | Funciones de dashboard (rango global, export/import, kiosco) | M | 5 |
| 10 | Widgets de control (MQTT) ✅ 2026-12-03 | M | decisión |
| 11 | Migración v1→v2 y retiro de legado | M | todo lo anterior |

Los puntos 1–3 ya mejoran los dashboards actuales sin cambiar la UI.

## Decisiones pendientes

1. **Librería de grid**: gridstack.js (recomendado) vs angular-gridster2.
2. **Gráficas en tiempo real**: migrar línea/área a uPlot o quedarse con ApexCharts + downsampling.
3. **Imágenes**: Postgres `BYTEA` (simple, recomendado para empezar) vs almacenamiento de objetos externo.
4. ~~**Widgets de control**: ¿entran en alcance?~~ Sí, hechos 2026-12-03 (permisos, confirmación y registro en `mes_control_commands`).
5. **Secciones**: apiladas (recomendado) vs pestañas, o ambas.
6. ¿Unificar widgets (Métrica/Indicador) o mantener todos los tipos actuales como entradas separadas en la galería? (Se puede unificar internamente y aun así mostrarlos separados.)
