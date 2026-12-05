# Plan de cambios — lote 2 del 2026-12-04

Segunda lista que dejó el usuario (después de [plan-lote-2026-12-04.md](plan-lote-2026-12-04.md), que sigue vigente: mismas
reglas de commits, documentación y pruebas). **No tocar nada de Fusion.** Marcar cada casilla al terminar y anotar el commit en «Avance».

## A. Dispositivos (editor)
- [x] Fórmula **apagada por defecto**; habilitarla es la opción.
- [x] El tooltip de las variables (Level, Pump, Flow…) se queda pegado: corregir.
- [x] Poder **arrastrar** valores/operadores/funciones al panel y moverlos dentro.
- [x] **Reglas de calculadora**: argumentos válidos dentro del paréntesis, sin doble paréntesis vacío, sin dos operadores seguidos, etc.
- [x] Paleta (valores, operadores, funciones) **arriba** y panel de fórmula **abajo**; más ancho o **modal aparte** para la fórmula.
- [x] Cada dispositivo con **icono propio o imagen** subida; **ubicación** en mapa (clic o latitud/longitud).
- [x] Cada sensor con **color** (por defecto el primario del tema); los widgets lo proponen al elegir el sensor (opcional).

## B. Tiempo real (WebSockets)
- [x] Avisar por WebSocket los cambios de configuración (tableros, widgets, dispositivos…): otro cliente que ve lo mismo se actualiza al momento.
- [x] Conexión persistente: reconexión automática con espera creciente, latido, re-suscripción.
- [x] Botón **pausar tiempo real** en el tablero.

## C. Widgets
- [x] Todos con **interacción** al pasar el mouse / clic (resaltar parte, tooltip con el valor): bomba, tanque, termómetro, motor, mapa de calor…
- [x] Tooltip de las gráficas acorde al tema (hoy hay fondo blanco con texto blanco).
- [x] Widget de **texto**: cambiar el color de la pizarra de la plantilla; editor con estilos de un lado y datos del otro.
- [x] La vista previa debe reflejar los cambios **de inmediato**.
- [x] Varios sensores: no permitir **repetir** el mismo (deshabilitado); icono/color en la **misma fila** que dispositivo, sensor y basura.
- [x] Gráfica: **plantillas** (colores, contraste, forma: barras, líneas, área, degradado…).
- [x] (del lote 1) SCADA con más componentes y plantillas; plantillas en todos los widgets; quitar mín/máx sobrantes.

## D. Tableros
- [x] Configuración: primero **nombre + estilo**; después tablero, organización y colores masivos.
- [x] Estilo **«Tema»** (forma básica, colores del tema activo). Aurora/Atardecer/Océano/Bosque solo cambian color → un **botón de color**; las plantillas deben diferir en forma, escala y presentación.
- [x] Con escala: no reescalar poco a poco tras cargar; escalar al renderizar.
- [x] (del lote 1) Tablero nuevo vacío o **generado desde un dispositivo**.

## E. Histórico de datos
- [x] Varios sensores / dispositivo completo; distintas vistas si aporta; exportación a criterio; tamaño de tabla a criterio.

## F. APIs para equipos
- [x] En 2K el contenido queda centrado con márgenes: usar el ancho. El selector «Máquina» se sale del contenedor.
- [x] Documentación de endpoints **solo de lo que puede hacer el dispositivo**, con ejemplos; apta para dársela a un agente de IA. Mantener el selector de dispositivo que rellena los ejemplos.

## G. Perfil y menú
- [x] Perfil de usuario en un **modal ancho** (no página); cambiar la imagen de persona y que contraste con el tema.
- [x] En el menú, en vez de los 3 puntos + popover, botón directo de **cerrar sesión**.

## H. KPIs, alertas y fallas (hechos sin IA: rehacer apariencia)
- [x] KPIs: organización, periodo y filtros bien distribuidos; selección fácil de máquinas; por periodos; indicadores correctos (OEE, disponibilidad, rendimiento, calidad, MTBF, MTTR…); plantilla general no configurable.
- [x] Alertas: campos e interfaz más intuitivos; revisar su WebSocket.
- [x] Fallas: lista simple (modal si conviene), sin datos de sobra.
- [x] Que KPIs/alertas/fallas puedan usarse en tableros (widgets con sus límites): widgets «Feed de alertas», «Disponibilidad» y **«KPI de paros»** (con meta).

## I. Organizaciones (settings/users)
- [x] Ver organizaciones en **tarjetas o en mapa** (si tienen latitud/longitud), con su icono; icono editable o imagen subida (reducirla para que quepa).

## J. Notificaciones, correos y contraseñas
- [ ] Notificaciones en el móvil en segundo plano: revisar que sigan funcionando y que se vean bien. *Revisado el código (llegan con la app cerrada, «resuelta» reemplaza a «nueva»); **falta probar en un teléfono**.*
- [x] Roles: andón recibe paros; quien no tenga el rol no, salvo que un evento lo incluya. Ver si eventos IoT y andón se pueden agrupar para no duplicar.
- [x] Correos de alertas (andón) y eventos (IoT): buena plantilla HTML, adaptable, redacción editable en BD.
- [x] **Restablecer contraseña por correo** (enlace); alta de usuario sin que el admin defina la contraseña.
- [x] Lista de lo que el usuario debe proporcionar (SMTP de Google, etc.). Documentar a futuro el acceso con Google/redes.

## K. Consola
- [x] Siguen saliendo muchos **NG0912** (iconos y componentes de PrimeNG duplicados) y el aviso de `ion-datetime` con fecha vacía.

## L. IA (solo sugerencia documentada)
- [x] Documento: cómo usar IA (chat) para crear tableros por instrucción, con colores de marca; ayuda para rastrear fallas/anomalías/predictivo; API oficial, privacidad y ahorro de tokens.

## Avance

- 2026-12-04 · Eventos rediseñado (archivos del usuario, **sin commit**).
- 2026-12-04 · A Dispositivos (fórmula, icono/imagen, ubicación, color) + B Tiempo real y pausa → backend e08ce9a + frontend «Lote 2: fórmulas con reglas…». Falta: que los widgets propongan el color del sensor (va con C).
- K: los NG0912 se van reiniciando `ng serve`/`ionic serve` (ya estaba `prebundle: false`); aviso de `ion-datetime` corregido.
- 2026-12-05: **H** — KPIs (backend `GET /kpis/summary` + página nueva), Alertas y Fallas rehechas. Rendimiento/calidad/OEE quedan sin dato hasta tener conteo de piezas. Pendiente el widget de KPI para tableros.
- 2026-12-05: **J** — plantillas de correo editables por compañía (`mes_email_templates`), avisos de paros solo a quienes tienen el área Eventos, restablecer contraseña e invitación por enlace (`mes_password_resets`). Detalle y lista de lo que hay que configurar: `iot-services-rd/docs/correos-y-acceso.md`. Los correos de eventos IoT tienen plantilla lista, pero el motor de eventos (trabajo aparte) aún usa la suya. **No se envió ningún correo real**: `SMTP_PORT` está en 87.
- 2026-12-05: **L** — `docs/ia-sugerencias.md`.
- Pendiente del lote: widget de KPI para tableros (H), pantalla para editar las plantillas de correo (J), probar notificaciones en un teléfono (J).
- 2026-12-05: widget «KPI de paros», pestaña Usuarios → Correos y SCADA con compresor, intercambiador, medidor y materiales de tubería → 4fdfe13. Queda solo probar las notificaciones en un teléfono.
