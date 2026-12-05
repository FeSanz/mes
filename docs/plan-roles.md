# Plan — Roles y permisos (propuesta, 2026-12-04)

## Hoy

- Cada usuario tiene **un rol fijo** en `mes_users.role` (texto): `SuperAdmin`, `Admin`, `Viewer`, `Andon`, `AccessManager`.
- Acceso por organización: `mes_users_org`.
- Frontend: `PermissionsService` (`isAdmin()`, `isViewer()`, `canEdit()`…) y `*ngIf` en el menú y algunas páginas. Las rutas solo piden sesión (`AuthGuard`).
- Backend: `middleware/roles.js` → `requireRole(...)` solo en usuarios, organizaciones y MQTT. Tableros, widgets y control **no** revisan rol (control sí revisa la organización).
- Problemas: no se puede tener "admin solo de tableros" ni "visualizador que opera controles"; no se puede limitar a ciertos tableros; ocultar en el menú no impide llamar la API.

## Propuesta

### Permisos por área y nivel

Niveles: **Ninguno** (se oculta) · **Ver** · **Editar** · **Administrar** (incluye borrar y configurar).

| Área | Ver | Editar | Administrar |
|---|---|---|---|
| Tableros | ver tableros | crear/editar widgets y tableros, organizar | borrar, importar/exportar, estilo de la organización |
| Control de equipos | ver estado de controles | **operar** Interruptor/Botón/Deslizador | configurar qué sensor controla |
| Dispositivos y sensores | lista, último valor | crear/editar máquinas y sensores | borrar, ver/regenerar token |
| Histórico | consultar | exportar | borrar datos |
| Eventos y alertas | ver | crear reglas, atender alertas | borrar |
| Mantenimiento (fallas, KPIs) | ver | registrar | configurar catálogos |
| Manufactura (Fusion) | ver | operar | configurar conexión |
| Usuarios y roles | ver | invitar, asignar roles | crear roles, borrar usuarios |
| API y dispositivos (documentación, tokens) | ver documentación | — | ver tokens |

### Alcance

- Organizaciones: como hoy (`mes_users_org`).
- **Tableros**: todos, o solo una lista (los demás no aparecen en el menú ni responden en la API).

### Roles de partida (plantillas)

| Rol | Resumen |
|---|---|
| Administrador | Todo en Administrar |
| Administrador de tableros | Tableros: Administrar · Control: Ver · Histórico: Ver · lo demás: Ninguno |
| Operador | Tableros: Ver · Control: Editar (opera) · Alertas: Editar |
| Visualizador | Tableros: Ver · lo demás: Ninguno |
| Andon | Alertas y Mantenimiento: Editar · lo demás: Ninguno |
| Integrador | Dispositivos: Editar · API: Administrar · Histórico: Ver |

Cada compañía puede copiar una plantilla y ajustar la matriz.

### Base de datos (aditivo)

```sql
CREATE TABLE IF NOT EXISTS mes_roles (
  role_id     SERIAL PRIMARY KEY,
  company_id  INTEGER REFERENCES mes_companies(company_id),  -- NULL = plantilla del sistema
  name        TEXT NOT NULL,
  description TEXT,
  permissions JSONB NOT NULL DEFAULT '{}',   -- { "dashboards": "admin", "control": "edit", ... }
  dashboards  INTEGER[],                     -- NULL = todos; lista = solo esos dashboard_group_id
  is_system   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE mes_users ADD COLUMN IF NOT EXISTS role_id INTEGER REFERENCES mes_roles(role_id);
ALTER TABLE mes_users ADD COLUMN IF NOT EXISTS dashboards INTEGER[];  -- NULL = los del rol; lista = recorta más
```

- `mes_users.role` se queda; si `role_id` es NULL se usa el rol viejo con su equivalencia (SuperAdmin/Admin → Administrador, Viewer → Visualizador, Andon → Andon). Nada deja de funcionar.

### Backend

- `/login` devuelve `Permissions` (matriz resuelta) y `Dashboards` (alcance).
- `requirePermission(area, nivel)` (junto a `requireRole`) en: tableros/widgets (escribir), control (`/control/command` = Control: Editar), máquinas/sensores, histórico (export/borrar), usuarios, alertas.
- Listas de tableros filtradas por alcance.
- CRUD `/roles` (Usuarios y roles: Administrar).

### Frontend

- `PermissionsService.can(area, nivel)`; los `isViewer()`… pasan a usarlo.
- Menú y botones (Agregar widget, Organizar, Editar, Borrar, controles) según la matriz.
- `AuthGuard` con `data: { perm: ['dashboards', 'view'] }` en las rutas.
- Pantalla **Roles** en Usuarios: matriz área × nivel con botones, alcance de tableros y plantillas.

## Fases

1. ✅ Tabla, plantillas y login con permisos (sin cambiar lo que ve nadie). 2026-12-04: `mes_roles` (ids 1–6 = plantillas), `services/iot/permissions.js`, `/login` + `GET /permissions/me`, `PermissionsService.can()`.
2. ✅ Middleware en el backend + `can()` en el frontend, menú y botones. 2026-12-04: `middleware/permissions.js` en tableros, máquinas, sensores y control; menú, `AuthGuard` con `data.perm` y widget de control con la matriz. Falta gatear en el backend histórico, alertas, eventos y usuarios por área (hoy siguen con `requireRole` o solo sesión).
3. ✅ Pantalla de roles y alcance por tablero. 2026-12-04: pestaña Roles en Usuarios (copiar plantillas, matriz, alcance) y rol/tableros por usuario; CRUD `/roles` con «nadie da más de lo que tiene».
4. ✅ Pasar usuarios a `role_id` y retirar los `isViewer()` sueltos. 2026-12-04: `canDo()` en pantallas; backend de usuarios, histórico, alertas y fallas por matriz; script `migrate-user-roles.js`. Aplicado en Render el 2026-12-04: los 18 usuarios tienen rol nuevo con los mismos permisos (deben volver a entrar para recibirlo).

## Decisiones (2026-12-04)

- **Alcance de tableros en el rol y en el usuario**: el rol trae su lista (o todos) y al usuario se le puede recortar más; ve la intersección.
- **«Manejar el random» = operar controles**: un rol de solo ver puede tener *Control de equipos: Editar* (Interruptor, Botón, Deslizador) sin poder editar tableros.
- **Roles propios por compañía**: las seis plantillas se copian y se ajusta la matriz.
- **Master** (2026-12-04): plantilla de control total; un Master edita las plantillas (todas las compañías). Asignado al usuario 1.
- **Ajustes por usuario (2026-12-04)**: además del rol, cada usuario puede subir o bajar áreas (`mes_users.permissions`); permisos finales = rol + ajustes.
