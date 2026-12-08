# Documentación — Condor MES (frontend)

Índice de la documentación del proyecto. El sistema son **dos repos**:

| Repo | Rol | Docs |
|---|---|---|
| `mes` (este) | Frontend Angular 19 + Ionic 8 + Capacitor 7 | `mes/docs/` |
| `iot-services-rd` | Backend Node/Express + Postgres + WebSocket + MQTT | `iot-services-rd/docs/` |

## Documentos

| Archivo | Contenido |
|---|---|
| [arquitectura-general.md](arquitectura-general.md) | Visión del sistema completo: despliegue, flujo de datos sensor → BD → WS → widget |
| [frontend.md](frontend.md) | Rutas, páginas, servicios, módulos y componentes del front |
| [dashboards-actual.md](dashboards-actual.md) | Cómo funciona HOY el sistema de dashboards/widgets, esquema de `parameters`, problemas detectados |
| [plan-dashboards.md](plan-dashboards.md) | **Plan de acción** para dashboards configurables (estilo enfoque Ubidots) |
| [plan-scada.md](plan-scada.md) | Widget SCADA: modelo, símbolos, editor visual y fases (1 y 2 hechas) |
| [plan-roles.md](plan-roles.md) | Roles y permisos por área y tablero (propuesta) |
| [plan-distribucion-clientes.md](plan-distribucion-clientes.md) | **Estructura para distribuir al cliente final**: plataforma → cliente → plantas → usuarios, prueba de 7 días, límites y pagos (propuesta) |
| [plan-lote-2026-12-04.md](plan-lote-2026-12-04.md) | **Lote en curso** (dispositivos, fórmulas, eventos, histórico, SCADA, widgets, consola limpia): lista para retomar |
| [plan-lote-2026-12-04b.md](plan-lote-2026-12-04b.md) | **Lote en curso** (dispositivos, fórmulas, eventos, histórico, SCADA, widgets, consola limpia): lista para retomar |
| [ia-sugerencias.md](ia-sugerencias.md) | **Propuesta** de IA: tableros por instrucción, fallas/anomalías, API, privacidad y costo |
| [CHANGELOG.md](CHANGELOG.md) | Bitácora de cambios del front |

Backend: ver `../../iot-services-rd/docs/README.md` (API, base de datos, transportes).

## Convención para documentar cambios (ahorro de contexto/tokens)

El objetivo es que cualquier persona (o la IA) entienda el sistema leyendo estos archivos, **sin tener que recorrer todo el código**.

1. **Cada cambio relevante** agrega una entrada en `CHANGELOG.md` del repo afectado (fecha, qué, por qué, archivos clave). Si toca ambos repos, entrada en ambos.
2. Si el cambio altera algo descrito en un doc (endpoint, tabla, widget, ruta), **actualizar ese doc en el mismo commit**.
3. Docs cortos y factuales: tablas y listas > prosa. Nada de secretos (`.env`, credenciales).
4. Al avanzar el plan de dashboards, marcar las casillas en `plan-dashboards.md`.
5. Antes de explorar código, leer primero el doc del área; solo abrir archivos si el doc no alcanza.
