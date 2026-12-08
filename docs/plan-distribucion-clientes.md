# Plan — Distribución al cliente final (multi-cliente, prueba, límites y pagos)

Propuesta del 2026-12-08. Es la estructura a seguir para que cada cliente administre su plataforma sin ver lo nuestro.

**¿Es viable?** Sí. La base ya existe: hay empresas (`mes_companies`), plantas (`mes_organizations`), relación usuario↔planta (`mes_users_org`) y roles con matriz de permisos (`mes_roles`).
- **Lo que falta:** el nivel **Plataforma** (nosotros) por encima del cliente, planes con límites, un contador de datos, la prueba autoservicio y los pagos.
- **Esfuerzo:** de **6 a 10 semanas** para una persona, en 6 fases que se pueden entregar por separado (ver «Fases»).
- **Lo más delicado:** el **aislamiento entre clientes** (que ninguna ruta devuelva datos de otro) y los casos raros del cobro (pago fallido, cancelación, cambio de plan).

## Hoy (2026-12-08)

| Tema | Estado |
|---|---|
| Inquilino | `mes_companies` es el único nivel. No hay nada por encima. |
| Empresa del usuario | No está guardada: se deduce con `MIN(company_id)` de sus plantas (`middleware/roles.js` `companyOf`). |
| Master | Es un rol **dentro de una empresa** (`mes_roles.key='master'`), no de plataforma. `GET /users` solo devuelve usuarios de su empresa. Por eso un Master «solo ve sus usuarios». |
| SuperAdmin | Es el rol viejo en texto (`mes_users.role='SuperAdmin'`). Controla organizaciones, consumo de datos y el alta inicial. |
| Alta de clientes | Solo la instalación inicial (`setup-page` + código de verificación). Después nadie puede darse de alta solo. |
| Límites, planes, prueba, pagos | No existen. «Consumo de datos» (`GET /admin/usage`) solo mide; no limita. |
| Entrada de datos | MQTT (`mqtt_broker.js`, token de la máquina) y HTTP (`POST /sensorData(s)`). Ahí se aplicaría el límite. |

**Hallazgos de seguridad a corregir en la Fase 0:**
- **Códigos de verificación:** las rutas de `codes.js` solo piden sesión. Cualquier usuario de cualquier cliente podría crear códigos.
- **Credenciales de Fusion:** viven en texto plano en `mes_settings` y llegan completas al navegador (`userData.Company.Settings`). Hay que cifrarlas como las de IA. Fusion no se toca sin aprobación explícita; aquí solo queda anotado.
- **Rol viejo:** varias rutas siguen revisando el texto `SuperAdmin` en lugar de la matriz de permisos.

## Estructura propuesta

```
Plataforma (nosotros)            ← equipo de desarrollo y soporte; ve a todos los clientes
└── Cliente (empresa)            ← su equipo administrador; ve solo lo suyo
    ├── Planta A (organización)
    │   └── usuarios (pueden estar en varias plantas)
    └── Planta B
```

| Nivel | Quién | Ve | No ve |
|---|---|---|---|
| **Plataforma** | Nosotros: Dueño, Soporte, Facturación | Todos los clientes, su estructura, uso, plan y pagos. Puede «entrar como cliente» (solo lectura, queda en auditoría). | — |
| **Cliente** | Administrador del cliente | Sus plantas, usuarios, roles, tableros, uso y factura | Otros clientes ni a nuestro equipo |
| **Planta** | Admin de planta, operadores, visualizadores | Solo las plantas asignadas | Las demás plantas del cliente |

Reglas:
- **Nuestros usuarios no pertenecen a ningún cliente.** Nunca aparecen en las listas del cliente, ni en actividad ni en sesiones.
- **Un usuario pertenece a un solo cliente**, y puede estar en una o varias de sus plantas.
- **El administrador del cliente puede serlo de todas las plantas o solo de algunas** (alcance por planta). Así un cliente con varias plantas reparte la administración.
- **Los roles siguen siendo los de hoy:** la matriz de áreas × niveles, por cliente. Las plantillas del sistema las editamos solo nosotros.

## Base de datos (aditiva)

```sql
-- Fase 0: inquilino explícito y nivel plataforma
ALTER TABLE mes_users ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES mes_companies(company_id);  -- NULL solo para equipo plataforma
ALTER TABLE mes_users ADD COLUMN IF NOT EXISTS platform_role TEXT;  -- 'owner' | 'support' | 'billing' | NULL
ALTER TABLE mes_companies ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';  -- trial | active | past_due | suspended | canceled
CREATE TABLE IF NOT EXISTS mes_platform_audit (
  id BIGSERIAL PRIMARY KEY, actor_user_id INTEGER, company_id INTEGER, action TEXT, detail JSONB, created_at TIMESTAMPTZ DEFAULT now());

-- Fase 1: alcance por planta del rol (NULL = el rol aplica en todas sus plantas)
ALTER TABLE mes_users_org ADD COLUMN IF NOT EXISTS role_id INTEGER REFERENCES mes_roles(role_id);

-- Fase 3: planes, suscripción y consumo
CREATE TABLE IF NOT EXISTS mes_plans (
  plan_id SERIAL PRIMARY KEY, code TEXT UNIQUE, name TEXT, price_month NUMERIC, currency TEXT DEFAULT 'MXN',
  limits JSONB NOT NULL, is_trial BOOLEAN DEFAULT FALSE, active BOOLEAN DEFAULT TRUE);
-- limits: {"users":5,"plants":1,"devices":10,"sensors":50,"points_day":200000,"points_month":5000000,
--          "retention_days":30,"ai":false,"api":true,"control":true,"dashboards":10}
CREATE TABLE IF NOT EXISTS mes_subscriptions (
  company_id INTEGER PRIMARY KEY REFERENCES mes_companies(company_id), plan_id INTEGER REFERENCES mes_plans(plan_id),
  status TEXT, trial_ends_at TIMESTAMPTZ, current_period_end TIMESTAMPTZ, limits_override JSONB,
  provider TEXT, provider_customer_id TEXT, provider_subscription_id TEXT, updated_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS mes_usage_daily (
  company_id INTEGER, day DATE, points BIGINT DEFAULT 0, rejected BIGINT DEFAULT 0, PRIMARY KEY (company_id, day));

-- Fase 4: solicitudes de prueba
CREATE TABLE IF NOT EXISTS mes_trial_requests (
  id SERIAL PRIMARY KEY, company_name TEXT, contact_name TEXT, email TEXT, phone TEXT, plants INTEGER, notes TEXT,
  status TEXT DEFAULT 'pending', reviewed_by INTEGER, company_id INTEGER, created_at TIMESTAMPTZ DEFAULT now());
```

- `company_id` se llena con la deducción de hoy (`MIN(company_id)` de sus plantas). A partir de ahí manda la columna.
- Recomendado: **una sola BD compartida** con `company_id` en todo, en lugar de una BD por cliente. Es más barato y simple de operar. Más adelante se puede reforzar con *Row Level Security* de Postgres.

## Límites: cómo se aplican

| Límite | Dónde se revisa | Al llegar al tope |
|---|---|---|
| Usuarios, plantas, dispositivos, sensores, tableros | Al crear (rutas `POST` de cada uno) | Error claro: «Tu plan permite 5 usuarios. Mejora tu plan.» |
| Datos por día y por mes | Al recibir datos (MQTT y HTTP). Contador en memoria por cliente que se guarda cada minuto en `mes_usage_daily` | Aviso al 80 % y al 100 %; arriba del 100 % se rechaza (HTTP 429 / MQTT sin guardar) y se cuenta en `rejected` |
| Retención | Tarea diaria que borra lecturas más viejas que `retention_days` | Automático |
| IA, API, control | Interruptor por plan en la matriz de permisos | Se oculta en el menú y la API responde 403 |

## Prueba de 7 días (autoservicio)

1. **Página pública** «Solicitar prueba» con empresa, contacto, correo, número de plantas y aceptación de términos.
2. **Revisión:** nosotros aprobamos desde el panel de Plataforma. Se puede volver automática con verificación de correo.
3. **Al aprobar** se crean el cliente, su primera planta y su administrador (con el correo de invitación que ya existe). La suscripción queda en `trial`, con `trial_ends_at` = +7 días.
4. **Plan de prueba sugerido:** 3 usuarios, 1 planta, 5 dispositivos, 20 sensores, 50 000 datos al día, 7 días de retención, sin IA.
5. **Durante la prueba** se ve un banner con los días restantes y el botón «Contratar».
6. **Al vencer,** 7 días en solo lectura y luego suspendido. Los datos se borran a los 30 días si no contrata.

## Pagos

- **Proveedor:** Stripe, con Checkout, el portal del cliente y *webhooks*. Nosotros nunca tocamos tarjetas. Alternativa en México: Mercado Pago o Conekta (OXXO / SPEI).
- **Flujo:** «Contratar» → Checkout → el *webhook* `checkout.session.completed` / `invoice.paid` pone la suscripción en `active`. Si llega `invoice.payment_failed`, pasa a `past_due` con 7 días de gracia y luego a `suspended`.
- **Cambio de plan y cancelación:** desde el portal de Stripe. El *webhook* actualiza `plan_id` y los límites.
- **Factura CFDI (México):** requiere un PAC (Facturama, FacturAPI…). Es una pieza aparte, Fase 5b.

## Pantallas

| Quién | Pantalla |
|---|---|
| Plataforma | **Clientes:** lista, estado, plan, uso y vencimiento; detalle con su estructura (plantas → usuarios). Acciones: aprobar prueba, cambiar plan o límites, suspender, «entrar como». Más **Solicitudes de prueba** y **Planes**. |
| Cliente | **Mi empresa:** plantas, usuarios, roles, uso contra límites y plan. **Facturación:** contratar, portal y facturas. |
| Público | Página de inicio + «Solicitar prueba». |

## Fases

| Fase | Contenido | Esfuerzo |
|---|---|---|
| **0. Base de inquilino** | `company_id` en usuarios, rol de plataforma, filtro por cliente revisado en **todas** las rutas, auditoría, códigos de verificación protegidos y pruebas de aislamiento | 1–2 sem |
| **1. Admin del cliente** | Alcance por planta, «Mi empresa», usuarios en varias plantas y nuestros usuarios ocultos | 1–2 sem |
| **2. Panel de plataforma** | Clientes, su estructura, uso, suspender y «entrar como» (solo lectura, con auditoría) | 1 sem |
| **3. Planes y límites** | `mes_plans`, `mes_subscriptions`, contador de datos, topes al crear y al recibir, retención y avisos | 1–2 sem |
| **4. Prueba autoservicio** | Página pública, solicitudes, aprobación, correos, banner y vencimiento | 1 sem |
| **5. Pagos** | Stripe (Checkout, portal, *webhooks*) y estados de cobro. **5b:** CFDI con PAC | 1–2 sem (+1 CFDI) |

## Decisiones pendientes

- **Planes y precios:** nombres, límites y precio de cada uno.
- **Aprobación de la prueba:** manual o automática con verificación de correo.
- **Proveedor de pago** y si se necesita factura CFDI desde el inicio.
- **Dominio:** uno solo (`app.…`) o subdominio por cliente (`cliente.…`) con su logo.
- **Al pasar el tope de datos:** rechazar o seguir guardando con cargo extra.
- **Retención por plan** y qué pasa con los datos al cancelar.
