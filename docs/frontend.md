# Frontend (`mes`)

Angular 19 standalone (sin NgModules) + Ionic 8 + Capacitor 7. UI mezcla Ionic + PrimeNG 19. Gráficas: ApexCharts (`ng-apexcharts`) principalmente; `chart.js` y `uplot` están instalados. Mapas: Leaflet. Drag & drop: Angular CDK; resize: `angular-resizable-element`.

Comandos: ver `CLAUDE.md` (`npm start`, `npm run build`, `npx cap sync`).

## Shell de la app

- `app.component.*` — menú lateral siempre oculto (overlay `menuId="main"`): lo abre el botón o el mouse junto a la orilla izquierda (`.menu-glow`: brillo a la altura del mouse que se intensifica al acercarse); lista y CRUD de **grupos de dashboards** (`dashboardsGroup/*`), reordenamiento, navegación a `/monitoring/:groupId`, selector de organización. Buscador (más de 5 grupos) y paginación: la lista ocupa como máximo ~50 % del alto de la ventana (`models/list-pager.ts` + spec: `filterByText`, `pageSizeFor`, `paginate`); al reordenar se muestran todos con scroll.
- `AuthGuard` — `localStorage.isLogged === 'true'`.
- `models/design.ts` — `ToggleMenu()` para el split-pane (sin efecto desde 2026-12-03: el menú ya no se fija a un lado).

## Rutas (`app.routes.ts`)

| Ruta | Página | Área |
|---|---|---|
| `login`, `setup-page`, `select-location-modal` | Login, alta inicial (código de verificación), selección de ubicación | Acceso (sin guard) |
| `dashboard/:groupId` | `MonitoringPage` — dashboard de widgets. Con un uuid en vez del número es el **enlace compartido** de solo lectura, sin sesión (`DashboardGuard`). `monitoring/:groupId` redirige aquí | IoT / Dashboards |
| `devices` | Máquinas y sensores con último valor; filtros por estado y organización (cuadrícula, lista y mapa), buscador; tocar un sensor abre su histórico | IoT |
| `historical-details` | Histórico de **varios sensores** (hasta 12) o dispositivo completo: resumen exacto por sensor, gráfica junta/separada con barra de navegación, tabla por lapso, export Excel/CSV/PDF/imagen; acepta `?org=&machine=&sensor=` (solo `machine`: marca sus primeros 10 sensores) | IoT |
| `alerts`, `alert-history`, `failures` | Andon/mantenimiento: alertas activas (tarjetas por paso, en vivo), histórico, catálogo de fallas (lista + modal). Rehechas 2026-12-05 sin PrimeNG | Mantenimiento |
| `events` | Reglas de eventos (WIP) | IoT |
| `kpis` | KPIs de paros con plantilla fija (disponibilidad, MTBF, MTTR, MTTA, tendencia, fallas, línea de tiempo) desde `GET /kpis/summary`; formatos en `kpi-format.ts`; widget de tablero en `widgets/kpi` | Mantenimiento |
| `fusion_connection` | Configurar conexión a Oracle Fusion | ERP |
| `organizations`, `shifts`, `resources`, `items`, `wo`, `wc` | Módulos de sincronización con Fusion | ERP |
| `production-campaign` | Campañas de producción / secuencia de OTs | ERP |
| `fusion_production`, `costs` | Monitoreo de producción y costos | ERP |
| `dispatch_transaction`, `movil` | Transacciones de despacho (web / móvil) | ERP |
| `settings`, `settings/users`, `settings/user`, `verification-codes` | Configuración, usuarios, perfil, códigos | Admin |
| `settings/ai-connector` | Conectar IA: conexiones MCP por usuario (token una vez, configuración por cliente, revocar; permisos de cambio por conexión para tableros/widgets y dispositivos); encender el acceso de la empresa | `ai·view` o `users·admin` |
| `api-docs` | API para equipos: cómo mandar valores (HTTP/MQTT), comandos y errores, con ejemplos de la máquina elegida; índice lateral fijo en pantallas anchas | Admin (`canEdit`) |

**Usuarios (`settings/users`)**: resumen, filtros por rol/estado, tabla y formulario por secciones (Datos · Acceso · Organizaciones). Pestaña *Organizaciones* (solo SuperAdmin): crear organización y elegir miembros (`/admin/organizations`); tras guardar refresca `userData.Company` con `/admin/company`. Lógica pura en `settings/users/user-admin.ts` (+ spec). Al editar, contraseña vacía = no cambia (se manda vacía; el backend guarda hashes). Tu propio usuario: sin cambiar rol, estado ni eliminar.
| `machines`, `RegOrganizations`, `RegShifts`, `work-centers`, `work-orders`, `RegItems`, `grid-data` | Registros (catálogos locales) | Admin |
| `test` | Página de pruebas | — |

## Servicios (`src/app/services/`)

| Servicio | Notas |
|---|---|
| `ApiService` | Todo HTTP vía **CapacitorHttp** (no `HttpClient`, intencional por CORS en nativo). `Get/Post/Put/Patch/DeleteRequestRender`, `Post/Get/PutRequestRenderQuiet` (sin toasts; devuelven `{status, data}`; solo 401/440 hacen logout), `getRenderBaseUrl()`, `GetRequestExport`, `*Fusion` (paginación automática de 500). 401/440 → logout. |
| `WebSocketService` | `SuscribeById(params, typews, onMessage)` abre **un WebSocket nuevo por llamada**. Tipos: `sensor`, `alerts`, `events`, `workorders-new`, `workorders-advance`. Los widgets de sensor ya no lo usan directo. |
| `RealtimeService` | Un solo WebSocket compartido para sensores (`sensor-subscribe`/`sensor-unsubscribe`), reconexión con backoff, conteo de referencias. En componentes: `private rt = inject(RealtimeService).scope(inject(DestroyRef))` → `rt.sensor(id, cb)`, `rt.clear()`; se libera solo al destruirse. Con la pestaña oculta retiene los datos (hasta 120) y los entrega al volver; si fue más de 20 s avisa `realtime:stale` (el tablero refresca sus datos). Emergencia: `localStorage.realtimeMode='legacy'`. |
| `DashboardDataService` | Agrupa en lote las cargas de widgets (`latestOne`, `latestMany`, `series`, `heatmap`) hacia `POST dashboards/data` devolviendo la forma de los endpoints viejos; si falla, usa el endpoint viejo. `catalog(orgId)` cachea `machinesAndSensorsByOrganizations` 60 s. Carriles: últimos valores en su propia petición y series / mapas de calor en grupos de 4 (los números no esperan a las gráficas). Emergencia: `localStorage.dashboardBatch='off'`. |
| `AssetsService` | Imágenes de widgets: `upload(file, orgId)` comprime a WebP y hace `POST assets` → `{ key }`; `url(key)` = `<api>/assets/<key>` (público, sirve en `<img>`); `download(key, nombre)` exporta al equipo. Usa `ApiService.getRenderBaseUrl()`. |
| `AlertsService` | Toasts PrimeNG, loading Ionic, diálogos de confirmación. |
| `CredentialsService` / `EndpointsService` | Host/credenciales Fusion y catálogo de endpoints con `{n}`. |
| `PermissionsService` | `isAdmin/isSuperAdmin/isViewer/isAndon/isAccessManager/canEdit`. |

## Componentes de widget (`src/app/components/`)

Ver detalle en [dashboards-actual.md](dashboards-actual.md). Ya no se importan en la página: los carga `widget-registry.ts` bajo demanda; cada uno expone `@Output() edit` (si alguien lo escucha, su "Editar" delega al editor genérico). Además de los widgets del dashboard hay componentes "simple-*" (`simple-column-bar`, `simple-donut`, `simple-heatmap`, `simple-stacked-columns`, `simple-timeline`) usados en páginas de KPIs/alertas, sin WebSocket. `map-editor.component.ts/` es un esqueleto sin uso real.

## Widgets (`src/app/widgets/`)

Fase 2 del plan. Todo nuevo tipo de widget se registra aquí.

| Archivo | Rol |
|---|---|
| `widget-types.ts` | Tipos: `WidgetDefinition`, `ConfigField` (text, number, color, toggle, select, range, icon, statuses, machine, sensors, rules, annotations), categorías. |
| `widget-registry.ts` | `WIDGET_REGISTRY` (24 tipos), `getWidgetDefinition`, `widgetsByCategory`. Cada tipo: categoría, icono, `load: () => import(...)`, `fields`, `defaults`, `presets` (plantillas con miniatura), `colorPresets` (combinaciones de color), `legacy`, `acceptsRefresh`, `dateRangeOptions`. |
| `widget-config.ts` | Funciones puras: `normalizeLegacy` (fila BD → widget de página), `createDraft`, `draftFromWidget`, `buildCreateBody`/`buildUpdateBody` (formato BD actual; el update fusiona sobre params existentes), `applyDraftToJsonParams`, `validateDraft`. |
| `widget-host/` | `<app-widget-host [widget]="jsonParams">`: carga perezosa, pasa `data`/`refreshData`/`preview`, reenvía `remove`/`duplicate`/`edit`. Nueva referencia en `widget` → recrea. |
| `widget-shell/` | Marco de los widgets nuevos (toolbar con color, menú, estados cargando/vacío/error, handle de arrastre). Opciones `headerless` (menú flotante) y `flush` (sin relleno). |
| `widget-tip.directive.ts` | `[appWidgetTip]="tip"`: globo con título y renglones «etiqueta · valor» que sigue al puntero (táctil: al tocar). Va en `body`, estilos `.widget-tip` en `global.scss`. |
| `chart-style.ts` | Plantillas de gráfica: `CHART_PALETTES`, `seriesColor`, `chartLook(params)` (tipo, trazo, relleno, marcadores). |
| `widget-editor/` | Galería + formulario por pestañas generado desde `fields` + vista previa (host con `preview=true`, `dashboard_id=-1`). Emite `save(draft)`; la página llama al backend. Arriba, plantillas del tipo (`preset-thumb.component.ts`, `applyPreset`/`matchPreset`); Apariencia con botones; reglas con barra de colores. |
| `metric/`, `indicator/` | Widgets nuevos (OnPush, `DashboardDataService` + `RealtimeService`). |
| `widget-style.ts` | Estilo personalizado: `STYLE_SPEC` (lista cerrada, igual a la del backend), `sanitizeStyle`, `parseCssText` / `styleToCssText` (modo CSS), `mergeStyles` (tablero → widget), `styleToCss` (clases `ws-*` + variables `--ws-*`), `pageBackground`, `styleWarnings` (contraste). |
| `style-editor/` | Editor de estilo (campos o CSS) usado en Configuración general (tablero) y en el editor de widgets (Apariencia). Input `value`, output `styleChange` (ya validado). |
| `content/` | Widgets de contenido sin datos: `banner-`, `text-`, `image-`, `clock-`, `separator-widget`. Utilidades: `mini-markdown.ts` (HTML escapado), `content-utils.ts` (`safeLink`, `safeColor`). |
| `widget-time.ts` | `rangeFromOption`, `interpolateColor`. |
| `chart-navigator/` | Barra para acercar/recortar el tiempo de la *Serie de tiempo*: miniatura SVG (`seriesPaths`, reduce a mín./máx. por columna) y ventana arrastrable (`clampRange`). |
| `heatgrid/` | Mapa de calor día × hora (`heatgrid`): `buildHeatGrid`, paletas `HEAT_PALETTES`, reglas de color (`normRules`, `ruleColor`; `colorMode: 'rules'`), componente sin ApexCharts que llena la celda. |
| `dashboard-themes.ts` | Plantillas del tablero (Tema, Clásico, Sólido, Noche, Limpio, Grafito, Cristal, Sala de control, Cartel, Contorno): cada una cambia forma, tipografía, encabezado y separación; colores claro y oscuro. Color aparte con `tints` + `tintTheme` (deriva los tonos de un color con `hexToHsl`/`hsl`). `themePreview` (miniatura), `pickStyle`, `matchTheme` (reconoce la plantilla por su presentación, con cualquier color), `themeSettings` (tablero nuevo). Fondo con manchas: `pagePattern: 'blobs'`. Formas sueltas: `SHAPE_PRESETS`, `applyShape`, `matchShape`, `shapeOnly`. |
| `widget-appearance.ts` | Apariencia: `OrgDashboardSettings` (tema, fondos, encabezado, título, esquinas) + claves del widget `headerStyle`/`titleAlign`/`cardRadius` → `resolveAppearance`. Se aplica con el contenedor `.wa` del host y las reglas de `global.scss`. |
| `widget-layout.ts` | Fase 3: `readLayout`, `resolveLayouts` (migración en flujo desde `index`/`col_size`), `nextFreeLayout`, constantes de la cuadrícula (12 col, celda 52 px). |
| `dashboard-grid/` | Fase 3: `<app-dashboard-grid [widgets] [editMode] [hoverEdit]>` sobre gridstack (`hoverEdit`: mover con el asa `.dg-grip` y redimensionar desde las 4 esquinas (escuadras tipo «recortar») al pasar el mouse, sin modo edición); Angular dibuja los items y gridstack los posiciona. Emite `layoutChange` (foto completa, solo en 12 col y con `editMode` o `hoverEdit`) y `resized`. Estilos globales acotados a `.dashboard-grid`. `edge-autoscroll.ts`: desplaza el `ion-content` al arrastrar/redimensionar en la franja de 80 px junto a los bordes y reenvía un `mousemove` para que gridstack recoloque el widget. |
| `control/` | Interruptor, Botón y Deslizador (`control-widget.component.ts`, un componente para los 3). Reglas puras en `control-logic.ts` (permisos, rango/paso, estado, confirmación). Envía `POST control/command { widget_id, value }`; confirma con la siguiente lectura del sensor vía `RealtimeService`. En `preview` no envía. |

**Agregar un tipo**: crear el componente (`@Input() data`, `@Input() preview`, outputs `remove`/`duplicate`/`edit`, usar `WidgetShell`) y añadir su entrada en `WIDGET_REGISTRY` con sus `fields`. No hay que tocar la página ni el editor.

Interruptores: `localStorage.widgetEditor='legacy'` → alta/edición con los modales anteriores; `localStorage.dashboardLayout='legacy'` → fila CDK en vez de la cuadrícula 2D.

## Modelos / utilidades (`src/app/models/`)

`date.format.ts`, `math.operations.ts`, `tables.prime.ts` (config PrimeNG tables), `dispatch.transactions.ts`, `on.hand.ts`, `event-rule.ts` (WIP).

## Tema

`src/global.scss` + `src/theme/*` (variables Ionic, PrimeNG, leaflet, swiper, alertify). Tema PrimeNG configurado en `main.ts`.


### Funciones de tablero (Fase 6)

| Archivo | Qué hace |
|---|---|
| `widgets/dashboard-range.ts` | Rangos globales, tipos que los soportan, `withDashboardRange()` |
| `widgets/dashboard-transfer.ts` | Formato `mes-dashboard` v1: `buildExport`, `parseExport`, `collectRefs`, `initialMapping`, `applyMapping` |
| `widgets/dashboard-snapshot.ts` | Captura PNG (`html-to-image`) y PDF (`jspdf`), descargas |
| `widgets/dashboard-settings.ts` | Vista del tablero (densidad, recarga, tamaño `zoom` 50–150 %) y apariencia del tablero sobre la de la organización |
| `widgets/dashboard-templates.ts` | Plantillas predefinidas (formato de importación) y `autoAssign` de sensores |
| `widgets/appearance-fields/` | Controles de apariencia (organización / tablero) |

En `monitoring.page`: `dashRange`, `exportJson/openImport/runImport`, `duplicateDashboard`, `exportImage`, modo TV (`enterKiosk/exitKiosk`, parámetros `kiosk`, `rotate`, `ids`, `range`).

### Tamaño del contenido y fila adaptable

| Archivo | Qué hace |
|---|---|
| `widgets/widget-scale.ts` (+ spec) | `responsiveCellHeight(alto de ventana)`, `contentZoom(tipo, escala, alto de fila)`, `stepScale`, `SCALE_OPTIONS`, `canScale` |
| `widgets/onoff-art/equip-art.component.ts` (+ spec) | On/Off estilo "Equipo realista" (`variant: 'real'`): 13 equipos SVG (viewBox 200×140), uno por icono de `ONOFF_ICONS` (`EQUIP_ART_KINDS`). Inputs `kind`, `on`, `light`, `body` (`equipColor`), `pulse`. Solo la parte "viva" cambia al encender. |
| `widgets/indicator/indicator-widget.component.ts` + `indicator-logic.ts` (+ spec) | Gauge (arco/aguja/carátula), Termómetro, Nivel y Barra en SVG. Lee `sensors[0].min/max/minColor/maxColor/uom/target`; opcionales `gaugeStyle`, `colorMode` (`gradient`, `zones` o `scale` con `colorStops` y `scaleBlend`, ver `color-scale.ts`), `lowLimit`, `highLimit`, `decimals`, `showTrend`, `showPercent`, `staleMinutes`. Valor animado, destello, tendencia y aviso de dato viejo. |
| `widgets/pilot-light.ts` (+ spec) | Colores del On/Off estilo "Piloto realista" (`variant: 'pilot'`, `pulse`): `pilotColors(color, encendido)`, `mixHex` |
| `widgets/dashboard-grid` | `--wz` por widget = zoom × ajuste a la caja (`runFit`, solo reduce); botones − / + en modo edición |
| `theme/controls.scss` | Contraste y separación de controles de formulario (claro y oscuro) |

En `monitoring.page`: `gridCellHeight` (se recalcula al cambiar el tamaño de la ventana), `onScaleChange` guarda `parameters.contentScale` con un PUT por widget.

### Secciones (Fase 4) y migración (Fase 7)

| Archivo | Qué hace |
|---|---|
| `widgets/dashboard-sections.ts` (+ spec) | `sortSections`, `groupBySection` (sin sección o sección borrada → principal), `layoutInSection`, `moveItem` |
| `widgets/dashboard-grid` | Inputs `moveTargets` y `sectionId`; output `move` (selector "Sección" en modo edición) |

En `monitoring.page`: `widgets` es getter/setter y reparte en `mainWidgets` + `sectionWidgets` (`regroup()`). Una cuadrícula por sección; los cambios de layout de todas se juntan antes de guardar. `addSection/updateSection/moveSection/deleteSection/moveToSection`. Migración: `loadMigration`, `migrateDashboard`, `restoreBackup` (menú ⋮). Sin el backend nuevo todo se ve como antes (una sola cuadrícula).

## Tema general (2026-12-04)

`services/theme.service.ts` (plantillas y modo por usuario, variables CSS en `<body>`), `components/theme-toggle` (sol/luna en cada barra; agrégalo en `ion-buttons slot="end"` de páginas nuevas), Perfil → Apariencia. Tableros: preferencia «Su estilo / Tema general».
