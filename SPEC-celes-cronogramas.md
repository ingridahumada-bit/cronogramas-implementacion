# Spec — Celes Cronogramas: App de gestión de implementaciones
**Versión:** 1.0 · Julio 2026
**Autora:** Ingrid Ahumada — Líder de Implementaciones, Celes
**Stack:** Next.js 14+ (App Router) · Vercel Postgres (Neon) · Auth.js · Deploy en Vercel vía GitHub

---

## 1. Contexto y objetivo

Celes es un SaaS de planeación de demanda y reabastecimiento para retailers LATAM. El equipo de Implementaciones activa la plataforma en clientes nuevos siguiendo fases (Kick-off → Integración → Project Zero → Estabilización → Adopción Acompañada) y módulos secuenciales (Forecast → Distribución → Compras).

Hoy los cronogramas viven en Notion (3 bases de datos por cliente: Registro de tareas, Fases activación, Sprints). Esta app los reemplaza con un sistema propio multi-proyecto cuyo diferencial clave es la **propagación automática de fechas entre tareas dependientes**, y que además se convierte en la **fuente de datos del dashboard de métricas del área** (ya existente, hoy alimentado por un pipeline frágil Notion → GitHub Actions → HTML, que será reemplazado por lecturas directas a esta base de datos).

**Existe un prototipo React validado** (`cronograma-celes.jsx`, incluido en el repo) que implementa toda la mecánica de UI y el motor de cascada con datos en memoria. Es la referencia de comportamiento: portar su lógica, no reinventarla.

---

## 2. Modelo de datos (Postgres)

### users
- id, email, password_hash (o proveedor OAuth), nombre
- rol: `celes` | `cliente`
- project_id (nullable — usuarios cliente pertenecen a un proyecto; usuarios celes ven todos)

### projects
- id, nombre_cliente, país, especialista_asignado (ref people), estado_general, fecha_creación

### people (responsables asignables, por proyecto)
- id, project_id, nombre, color (hex), side: `celes` | `cliente`
- Nota: separado de `users`. Una persona puede existir como responsable sin tener cuenta de acceso. Opcionalmente un user puede vincularse a una person (user_id nullable en people).

### sprints
- id, project_id, nombre, objetivo, estado (`Planificación` | `En progreso` | `Completado`), orden
- Al crear un proyecto se generan 4 sprints por defecto: "Sprint 1 - Integración datos", "Sprint 2 - Activación Forecast", "Sprint 3 - Activación Distribución", "Sprint 4 - Activación Compras" (editables, se pueden agregar más)
- Fechas: **calculadas** (min/max de sus hitos), no almacenadas
- Contador tareas completadas/totales: calculado

### hitos
- id, sprint_id, nombre, estado (`Sin empezar` | `En progreso` | `Listo`), prioridad (`Alta` | `Media` | `Baja`), equipo (multi: Planeación, Abastecimiento, Compras, Sistemas, Comercial — lista editable), responsable (ref people), orden
- Fechas y progreso %: **calculados** de sus tareas

### tasks
- id, hito_id, nombre, descripción, estado (`Sin empezar` | `En progreso` | `Listo`), responsable (ref people), orden
- fecha_inicio (date)
- plazo_original (date) — **línea base, nunca se sobreescribe tras la creación**
- plazo_vigente (date)
- inicio_original (date) — línea base del inicio
- auto_move (boolean, default true) — si false, la tarea tiene "fecha fija" (candado)
- Derivados (calculados, no almacenados): `modificado` (inicio ≠ inicio_original OR plazo_vigente ≠ plazo_original), `con_retraso` (hoy > plazo_vigente AND estado ≠ Listo), `en_conflicto` (ver §3)
- checklist de subtareas simples: tabla `subtasks` (id, task_id, texto, done) o JSONB

### task_dependencies
- blocker_id, blocked_id (N:N; blocker debe terminar antes de que blocked inicie)
- **Restricción: no ciclos.** Validar en servidor con recorrido transitivo antes de insertar.

### comments
- id, task_id, author_person_id, texto, internal (boolean), created_at
- `internal = true` solo puede crearlo un autor del lado celes

---

## 3. Motor de cascada (núcleo de la app — portar del prototipo)

Reglas validadas:

1. **Relación fin→inicio**: una tarea no debería iniciar antes de que terminen todas las que la bloquean.
2. Al editar fecha_inicio o plazo_vigente de una tarea (o arrastrar su barra en el Gantt), simular la cascada:
   - Para cada dependiente con `auto_move = true`: conserva su **duración** y conserva el **gap en días** que tenía respecto a la predecesora que cambió. Nuevo inicio = nuevo fin de predecesora + gap. Escribe en plazo_vigente/fecha_inicio; **nunca toca plazo_original ni inicio_original**.
   - La cascada recorre toda la cadena (dependientes de dependientes).
   - Si una tarea de la cadena tiene `auto_move = false`: **no se mueve y la cascada no continúa detrás de ella.** Si queda iniciando antes del fin de su predecesora → estado visual de CONFLICTO (⚠, borde ámbar) hasta que el usuario la resuelva manualmente.
3. **Confirmación**: si la simulación mueve más de 5 tareas, mostrar modal con: cantidad de tareas a mover, fecha fin del proyecto antes → después, y lista de tareas fijas que quedarán en conflicto. Confirmar aplica; cancelar descarta.
4. Fechas de hito = min(inicio)/max(fin) de sus tareas; fechas de sprint = min/max de sus hitos.
5. Días **calendario** (sin lógica de días hábiles en v1).
6. La cascada se ejecuta y persiste **en el servidor** en una transacción (no solo en el cliente).

---

## 4. Interfaz

### Vista Gantt por proyecto (principal)
- Eje horizontal por semanas, línea vertical "HOY".
- Jerarquía colapsable con toggles estilo Notion: **Sprint ▸ Hito ▸ Tareas**. Hito colapsado = una barra resumen con % de progreso; sprint colapsado = solo su fila. El estado abierto/cerrado se recuerda.
- Barras por estado (gris = sin empezar, azul #087EFF = en progreso, verde = listo). Borde rojo = con retraso; borde ámbar + ⚠ = conflicto; 🔒 = fecha fija; 💬n = contador de comentarios.
- **Barra fantasma de línea base**: cuando una tarea fue modificada, mostrar debajo una barra gris delgada con las fechas originales (visualiza el desvío vs. plan).
- Flechas SVG entre tareas dependientes (ámbar si hay conflicto).
- Arrastrar barra = mover fechas → dispara cascada. Clic = abrir panel de detalle.
- Fila "+ Agregar tarea" al final de cada hito expandido. La tarea nueva inicia por defecto el día siguiente a la última tarea del hito.

### Vista tabla
- Misma jerarquía colapsable. Edición inline: estado (select), fechas (datepicker → dispara cascada), toggle Auto/🔒 Fija. Clic en el nombre abre el panel de detalle.
- Filtros: estado, responsable, sprint, prioridad, con retraso, en conflicto.

### Panel de detalle de tarea (lateral)
- Nombre editable, hito padre, badges (Retraso / Conflicto / Modificado)
- Estado, responsable (select de people del proyecto), fecha inicio, plazo vigente, plazo original (solo lectura)
- Toggle "Mover automáticamente"
- Dependencias: "Bloqueada por" (chips con ✕ para quitar; selector para agregar que **excluye opciones que crearían ciclo**) y "Bloqueando a" (solo lectura, navegable)
- **Comentarios**: hilo cronológico (autor con avatar de iniciales y color, hora, badge INTERNO en fondo ámbar). Composer con checkbox "Interno" visible solo para usuarios celes.
- Eliminar tarea (limpia sus dependencias y comentarios)

### Gestión de equipo (por proyecto)
- Modal/página: personas separadas en "Equipo Celes" y "Lado cliente". Crear con nombre + lado (color e iniciales automáticos). No permitir eliminar personas con tareas asignadas.

### Vista de proyectos (home para usuarios celes)
- Lista/tarjetas de todos los proyectos: cliente, país, especialista, fase actual, % avance, tareas en retraso/conflicto, fecha fin proyectada vs. línea base. Crear proyecto nuevo (genera los 4 sprints por defecto).

### Diseño
- Marca Celes: navy `#1B1E30` (header/fondos oscuros), azul `#087EFF` (acento). Fondo claro, estilo limpio tipo Linear/Notion. Tipografías: Space Grotesk (display), Rubik (cuerpo). Interfaz en español. Responsive.
- El prototipo `cronograma-celes.jsx` es la referencia visual exacta.

---

## 5. Autenticación y permisos

- Auth.js (NextAuth) con credenciales email/contraseña (v1). Roles: `celes` y `cliente`.
- **Rol celes**: acceso total a todos los proyectos.
- **Rol cliente** (asociado a UN proyecto):
  - Ve solo su proyecto: cronograma completo, fechas, estados, progreso
  - NO puede: mover fechas, editar dependencias, crear/eliminar tareas, tocar candados, gestionar equipo
  - SÍ puede: cambiar el **estado** de cualquier tarea cuyo responsable sea del lado cliente (permiso organizacional, no individual), y **comentar en cualquier tarea** (siempre público)
  - **Los comentarios internos se filtran en el servidor**: jamás se incluyen en respuestas de API para usuarios cliente. No basta ocultarlos en el frontend.
- Toda mutación se autoriza en el servidor según rol; la UI solo refleja los permisos.

---

## 6. Integración con el dashboard existente (Etapa 2)

El dashboard de métricas del área ya existe (HTML público, hoy alimentado por script Python + Notion API + GitHub Actions). **No se rediseña**: se reemplaza su fuente de datos por esta base.

- Exponer endpoint(s) de solo lectura (o vistas SQL) con los agregados por proyecto:
  - **TtFF** = kickoff → fecha fin del hito de activación del módulo Forecast (meta ≤ 8 semanas)
  - **TtA** = kickoff → fecha fin del hito de activación de Distribución (meta ≤ 10 semanas)
  - **TTV** (North Star) = kickoff → fecha fin del hito de activación de Compras (meta ≤ 24 semanas)
  - Kickoff = fecha inicio del primer hito del cronograma
  - Valores **proyectados** (con plazo_vigente) y **de línea base** (con plazo_original) para mostrar desvío
  - % avance, tareas con retraso, tareas en conflicto, estado por cliente
- Para identificar los hitos de activación: campo `tipo_hito` opcional en hitos (`forecast_golive` | `distribucion_golive` | `compras_golive` | null) que marca cuál hito define cada métrica — más robusto que buscar por nombre.
- El dashboard puede quedar como página del mismo Next.js (ruta pública o protegida) o seguir siendo el HTML actual consumiendo el endpoint JSON. Decidir en etapa 2 con la autora.

---

## 7. Plan de implementación por etapas

**Etapa 1 (esta):**
1. Setup: Next.js + Vercel Postgres + esquema SQL con seed de un proyecto demo (usar los datos de ejemplo del prototipo)
2. Motor de cascada en servidor + tests unitarios (cadenas de 3+ niveles, candados, conflictos, gaps, anti-ciclos)
3. Gantt + tabla + panel de detalle + CRUD (portar del prototipo)
4. Gestión de equipo y comentarios (sin auth aún: selector de "actuar como" temporal)
5. Vista de proyectos y creación de proyectos

**Etapa 2:** endpoints de métricas + conexión del dashboard existente

**Etapa 3:** Auth.js, roles, permisos de cliente, filtrado servidor de comentarios internos, invitaciones de usuarios cliente

**Criterios de aceptación clave de la etapa 1:**
- Arrastrar una tarea con 6+ dependientes muestra el modal de confirmación con el resumen correcto
- Una tarea 🔒 detiene la cascada y queda en conflicto si corresponde; sus dependientes no se mueven
- La barra fantasma de línea base aparece tras cualquier movimiento
- No es posible crear una dependencia circular ni desde la UI ni por API
- El plazo_original nunca cambia después de creada la tarea
