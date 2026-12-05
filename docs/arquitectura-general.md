# Arquitectura general

## Componentes y despliegue (Render)

```
 Dispositivos / PLC / gateways
   │  HTTP POST /api/sensorData(s)        (token de máquina + var)
   │  MQTT  mes/{companyId}/iot/sensorData(s)   → broker externo (cliente MQTT)
   │  MQTT  broker propio Aedes :1883             (token de máquina)
   ▼
 iot-services-rd  (Node/Express, Render)  https://iot-services-rd-ww45.onrender.com
   ├─ REST  /api/*   (JWT en header)
   ├─ WebSocket (mismo puerto HTTP)  → push de datos de sensor, alertas, eventos, OTs
   ├─ Rule engine (eventos) → email / WS
   ├─ Push FCM (firebase-admin) / Email (nodemailer)
   └─ Postgres (Render)
   ▲
   │ CapacitorHttp (REST) + WebSocket nativo
 mes  (Angular/Ionic, Render web)  https://mes-r495.onrender.com  + apps iOS/Android (Capacitor)
   │
   └─ Oracle Fusion ERP (REST, Basic auth) — llamado DIRECTO desde el front
```

- El front habla con **dos backends**: el IoT propio (`*Render` en `ApiService`) y **Oracle Fusion** directamente (`*Fusion`). Credenciales de Fusion vienen en `userData.Company.Settings` tras el login.
- Local vs remoto: `localStorage.remoteServer` (`'false'` = `localhost:3000`). Aplica a REST y WebSocket.

## Jerarquía de datos

```
Company ─┬─ Settings (Fusion, MQTT, ...)
         ├─ Failures (catálogo de fallas)
         └─ Organizations ─┬─ Users (via mes_users_org)
                           ├─ Machines ── Sensors ── SensorData (serie de tiempo)
                           ├─ DashboardGroups ── Dashboards (= widgets, JSONB parameters)
                           ├─ Shifts, WorkCenters, Resources
                           ├─ WorkOrders ── WorkExecution / WorkDispatch
                           ├─ Alerts (andon/mantenimiento por máquina)
                           └─ EventRules ── Conditions / ActiveStates / Logs
```

> Ojo con la nomenclatura: en BD **`mes_dashboards` = un widget**, y **`mes_dashboards_group` = un dashboard** (página `/monitoring/:groupId`).

## Flujo de un dato de sensor

1. Entra por HTTP o MQTT → `sensor_data_handler.js` (lógica compartida).
2. Busca `sensor_id` por `machine.token + sensor.var`, aplica fórmula opcional (mathjs), `INSERT` en `mes_sensor_data`.
3. `notifySensorData(sensorId, {data})` → WebSocket a clientes suscritos a ese sensor.
4. `evaluateSensorRules(sensorId)` → reglas de eventos (email/WS).
5. En el front cada widget: carga inicial por REST (`sensorData/:id`, `sensorsLatest`, `sensorsData`) + **un WebSocket propio por sensor** para tiempo real.

## Roles (front, `PermissionsService`)

`SuperAdmin`, `Admin` (pueden editar), `Viewer`, `Andon`, `AccessManager`. Los permisos son solo de UI; el backend valida JWT y, en algunos endpoints, pertenencia a organización.

## Trabajo en curso (sin commit al 2026-12-03)

Módulo **Eventos** (reglas de alerta configurables por sensor): `events.page` + `models/event-rule.ts` en front; `services/iot/events.js`, `handlers/rule_engine.js` y tablas `MES_EVENT_*` en back (ya creadas en producción).
