# Dashboards — estado actual (2026-12-03)

## Modelo

- **Grupo de dashboards** (`mes_dashboards_group`) = una página de dashboard, por organización. CRUD y orden desde el menú lateral (`app.component`).
- **Widget** (`mes_dashboards`) = una fila: `index` (orden), `col_size` (1–12, ancho en grid bootstrap-like), `date_range`, `name`, `color`, `border_flag`, `parameters JSONB` (toda la config específica).
- No existe alto (height), posición 2D, secciones ni configuración a nivel dashboard (rango global, fondo, etc.).

## Endpoints usados (backend `services/iot/dashboards.js`, `dashboardGroups.js`)

| Método | Ruta | Uso |
|---|---|---|
| GET | `dashboards/group/:groupId?user_id=` | Widgets + datos del grupo (valida pertenencia a org) |
| POST | `dashboards` | Crear widget |
| POST | `dashboardsDuplicate/:id` | Duplicar widget |
| PUT | `dashboards/:id` | Editar widget (name, color, border_flag, parameters) |
| PUT | `dashboards/size` | Ancho (`colSize`) |
| PUT | `dashboards/order` | Orden (`index`) |
| PUT | `dashboards/dateRange` | Rango de fechas del widget |
| PUT | `dashboards/multiple` | Colores/borde masivo |
| DELETE | `dashboards/:id` | Eliminar |
| GET/POST/PUT/DELETE | `dashboardsGroup/*` | CRUD de grupos + `order` |

## Página `MonitoringPage` (`src/app/production/monitoring/`)

- Carga widgets, mapea a `{ id, colSize, jsonParams: {...parameters, dateRange, borderFlag, dashboard_id, organization_id, name, color} }`.
- Render vía `<app-widget-host>` (Fase 2): busca `jsonParams.widgetType` en `widgets/widget-registry.ts` y carga el componente bajo demanda. (Antes: `ngSwitch`.)
- Layout (Fase 3): `<app-dashboard-grid>` (gridstack) con `parameters.layout` {x,y,w,h} en 12 columnas, modo vista/edición; guarda con `PUT dashboards/layout`. Con `localStorage.dashboardLayout='legacy'`: lista CDK drag-drop (1 dimensión) + `angular-resizable-element` (ancho en pasos de 0.5 col, `PUT dashboards/size` / `order`).
- Alta y edición (Fase 2): `WidgetEditorComponent` en un `ion-modal` (galería por categoría → formulario por pestañas + vista previa). Guarda con `buildCreateBody`/`buildUpdateBody` (mismo formato de siempre). Modal "general" para colores masivos. Fullscreen.
- Con `localStorage.widgetEditor='legacy'`: modal "nuevo widget" anterior (`ion-select` + `*ngIf` por tipo) y modal de edición propio de cada widget.

## Tipos de widget (`widgetType`)

> Desde Fase 1: los widgets de sensor piden datos vía `DashboardDataService` (lote → `POST dashboards/data`, con fallback al endpoint de la tabla) y el tiempo real vía `RealtimeService` (un solo WebSocket compartido). Alerts/availability/plantmap siguen con su WS `alerts` propio.

| widgetType | Componente | Datos iniciales | Tiempo real |
|---|---|---|---|
| `chart` (area/line/bar) | `ChartsComponent` | `sensorsData` (multi-sensor, rango; `maxPoints=1000` vía batch) | WS por sensor |
| `heatmap` | `HeatmapComponent` | `sensorsDataHM` (agregado día×hora) | WS |
| `thermo` | `ThermometerComponent` | `sensorData/:id` | WS |
| `gauge` | `GaugeComponent` | `sensorData/:id` | WS |
| `onoff` | `OnoffComponent` (rehecho 2026-12-03 con `WidgetShell`; estilos icono / indicador / etiqueta) | último valor (batch) | WS |
| `watertank` | `WaterTankComponent` | `sensorData/:id` | WS |
| `counter` | `CounterComponent` (rehecho 2026-12-03: total, ritmo, meta, barras) | `series` con `aggregation` `sum` o `min`+`max` (batch, 40 buckets) + último valor | WS |
| `number` | `NumericComponent` | `sensorsLatest` (multi) | WS por sensor |
| `progressbar` | `ProgressBarComponent` | `sensorData/:id` | WS |
| `table` | `SensorTableComponent` | `sensorsLatest` | WS por sensor |
| `sparkline` | `SparklineComponent` | `sensorsData` | WS |
| `alerts` | `AlertsFeedComponent` | `alertsByOrganizations/*` | WS `alerts` + polling |
| `availability` | `AvailabilityCardComponent` | alertas pendientes/finalizadas | WS `alerts` + polling |
| `plantmap` | `PlantMapComponent` | organizaciones, máquinas, alertas | WS `alerts` |
| `scada` | `ScadaWidgetComponent` | `sensorsLatest` (último valor de los sensores del diagrama) | `RealtimeService` por sensor |
| `metric` *(nuevo)* | `widgets/metric/` | `latestOne` + `series` (60 pts) | WS |
| `indicator` *(nuevo)* | `widgets/indicator/` | `latestOne` | WS |

## `parameters` (JSONB) — forma actual (sin versión ni tipado)

```jsonc
{
  "widgetType": "chart", "chartType": "area", "size": "100px",
  "sensors": [{ "machine_id": 1, "sensor_id": 5, "sensor_name": "Temp", "color": "#c2185b",
                "min": 0, "max": 100, "uom": "°C", "minColor": "#ff8300", "maxColor": "#198bfd" }],
  "rules": [{ "from": 0, "to": 100, "name": "Regla 1", "color": "#003699" }],   // heatmap
  "border": "Y", "radius": 0, "annotations": [], "aggregation": "avg",
  "shades": "N", "yMax": "", "yMin": "", "selectedIcon": "motor", "showNumber": "N",
  "orientation": "horizontal", "statuses": ["open","attending","assigned","in_progress"],
  "limit": 8, "windowRange": "today", "machine_id": 1, "machine_name": "..."
}
```
Todos los widgets guardan todos los campos (se envía el objeto completo del formulario).

Claves añadidas (2026-12-03, opcionales): `layout` {x,y,w,h} (Fase 3), `headerStyle` ('color'|'none'), `titleAlign` ('left'|'center'), `cardRadius` (px). Si faltan se usan los ajustes de la organización (`mes_organizations.dashboard_settings`).

## Problemas detectados (rendimiento y mantenibilidad)

> Estado 2026-12-03 (Fase 1, sin desplegar): 1, 2, 3 (en el front), 5 (gráficas) y 7 resueltos en código; 4 con SQL listo pendiente de aplicar; 6 diferido; 8–9 son Fases 2–3; 10 mitigado (campo agregado).

1. **Un WebSocket por sensor por widget.** Un dashboard con 15 widgets / 25 sensores abre ~25 conexiones. El servidor solo permite **un** `suscribedSensorId` por socket.
2. **Fugas de suscripción**: 15 de 20 componentes no implementan `ngOnDestroy`; al cambiar de dashboard los sockets siguen abiertos y recibiendo.
3. **N+1 peticiones**: cada widget hace su propia carga inicial; en back `sensorsData` y `sensorsDataHM` ejecutan **una query por sensor** en un `for`.
4. **Sin índice compuesto** `(sensor_id, date_time)` en `mes_sensor_data` (solo `sensor_id`). Es la tabla más grande y todas las consultas filtran por rango de tiempo.
5. **Series crudas**: chart con `last7days` sin agregación descarga todos los puntos; ApexCharts se vuelve lento con miles de puntos.
6. Endpoints de lectura de datos de sensor (`sensorData`, `sensorsLatest`, `sensorsData`, `sensorsDataHM`) **sin `authenticateToken`**.
7. Catálogo `machinesAndSensorsByOrganizations` se pide en la página y otra vez en cada modal de edición.
8. Modal de alta con condiciones `*ngIf` encadenadas por tipo; agregar un widget nuevo implica tocar página, HTML y componente.
9. Layout solo en ancho; sin alto, sin posiciones libres, sin secciones; `simulateResizeForAllWidgets` es un parche.
10. Respuestas inconsistentes (`existError` vs `errorsExistFlag`) en dashboards/sensorData.
