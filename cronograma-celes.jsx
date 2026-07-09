import { useState, useMemo, useRef, useCallback } from "react";

// ─────────────────────────────────────────────────────────────
// Fechas: días enteros desde la fecha base del proyecto
// ─────────────────────────────────────────────────────────────
const BASE = new Date(2026, 5, 8); // 8 jun 2026
const TODAY = 30; // 8 jul 2026
const DAY_W = 16;
const ROW_H = 36;
const LABEL_W = 300;

const dayToDate = (d) => {
  const dt = new Date(BASE);
  dt.setDate(dt.getDate() + d);
  return dt;
};
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fmt = (d) => {
  const dt = dayToDate(d);
  return `${dt.getDate()} ${MESES[dt.getMonth()]}`;
};
const dayToISO = (d) => {
  const dt = dayToDate(d);
  const p = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
};
const isoToDay = (iso) => {
  const [y, m, dd] = iso.split("-").map(Number);
  return Math.round((new Date(y, m - 1, dd) - BASE) / 86400000);
};

// ─────────────────────────────────────────────────────────────
// Datos de ejemplo (proyecto demo)
// ─────────────────────────────────────────────────────────────
const SPRINTS = [
  { id: "s1", name: "Sprint 1 · Integración datos", objetivo: "Pipeline de datos activo y validado" },
  { id: "s2", name: "Sprint 2 · Activación Forecast", objetivo: "Módulo Forecast configurado y validado" },
  { id: "s3", name: "Sprint 3 · Activación Distribución", objetivo: "Go-live del módulo de Distribución" },
  { id: "s4", name: "Sprint 4 · Activación Compras", objetivo: "Go-live de Compras y estabilización" },
];

const HITOS = [
  { id: "h1", sprintId: "s1", name: "Kick-off", prioridad: "Alta" },
  { id: "h2", sprintId: "s1", name: "Integración de datos", prioridad: "Alta" },
  { id: "h3", sprintId: "s2", name: "Project Zero · Forecast", prioridad: "Alta" },
  { id: "h4", sprintId: "s3", name: "Project Zero · Distribución", prioridad: "Media" },
  { id: "h5", sprintId: "s4", name: "Project Zero · Compras", prioridad: "Media" },
  { id: "h6", sprintId: "s4", name: "Estabilización", prioridad: "Baja" },
];

const T = (id, hitoId, name, resp, inicio, fin, estado, blockedBy = [], autoMove = true) => ({
  id, hitoId, name, resp, inicio, fin,
  inicioOriginal: inicio, finOriginal: fin,
  estado, blockedBy, autoMove,
});

const INITIAL_TASKS = [
  T("t1", "h1", "Reunión kick-off", "IA", 0, 1, "Listo"),
  T("t2", "h1", "Entrega documentación módulos", "IA", 2, 4, "Listo", ["t1"]),
  T("t3", "h2", "Data workshop con TI", "EF", 2, 3, "Listo", ["t1"]),
  T("t4", "h2", "Definición de data mapping", "EF", 4, 8, "Listo", ["t3"]),
  T("t5", "h2", "Habilitación de conexiones", "EF", 9, 13, "Listo", ["t4"]),
  T("t6", "h2", "Envío de histórico de ventas", "CL", 9, 15, "Listo", ["t4"]),
  T("t7", "h2", "Validación de calidad de datos", "VE", 16, 19, "Listo", ["t5", "t6"]),
  T("t8", "h2", "Pipeline de sincronización activo", "EF", 20, 22, "Listo", ["t7"]),
  T("t9", "h3", "Configuración de ambiente y accesos", "CY", 23, 26, "En progreso", ["t8"]),
  T("t10", "h3", "Validación de visualización de datos", "VE", 27, 29, "En progreso", ["t9"]),
  T("t11", "h3", "Configuración módulo Ventas y Forecast", "CY", 31, 37, "Sin empezar", ["t10"]),
  T("t12", "h3", "Validación de forecast con cliente", "IA", 38, 41, "Sin empezar", ["t11"]),
  T("t13", "h3", "Capacitación usuarios · Forecast", "CY", 38, 40, "Sin empezar", ["t11"]),
  T("t14", "h4", "Parametrización reglas de distribución", "CY", 42, 47, "Sin empezar", ["t12"]),
  T("t15", "h4", "Carga de restricciones operativas", "CL", 42, 45, "Sin empezar", ["t12"]),
  T("t16", "h4", "Pruebas funcionales de distribución", "VE", 48, 52, "Sin empezar", ["t14", "t15"]),
  T("t17", "h4", "Go-live Distribución", "IA", 53, 54, "Sin empezar", ["t16"], false),
  T("t18", "h5", "Parametrización módulo Compras", "CY", 55, 61, "Sin empezar", ["t17"]),
  T("t19", "h5", "Validación de órdenes sugeridas", "VE", 62, 66, "Sin empezar", ["t18"]),
  T("t20", "h5", "Go-live Compras", "IA", 67, 68, "Sin empezar", ["t19"], false),
  T("t21", "h6", "Monitoreo de estabilización", "EF", 69, 83, "Sin empezar", ["t20"]),
];

const INITIAL_PEOPLE = [
  { id: "IA", name: "Ingrid", color: "#087EFF", side: "celes" },
  { id: "CY", name: "Chadid", color: "#8B5CF6", side: "celes" },
  { id: "VE", name: "Virginia", color: "#E0679A", side: "celes" },
  { id: "EF", name: "Edgar", color: "#2E9E6B", side: "celes" },
  { id: "CL", name: "Líder Técnico Cliente", color: "#C98A2D", side: "cliente" },
];
const PALETTE = ["#C0533E", "#0E9AA7", "#6A5ACD", "#B8860B", "#D2527F", "#3E7CB1", "#7A9A01"];
const initials = (name) => name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

const INITIAL_COMMENTS = [
  { id: "c1", taskId: "t9", authorId: "CL", text: "Ya enviamos los accesos VPN solicitados, quedamos atentos.", internal: false, time: "6 jul, 10:22" },
  { id: "c2", taskId: "t9", authorId: "CY", text: "Recibidos. Falta el ambiente QAS, lo escalé con sistemas del cliente.", internal: false, time: "7 jul, 09:15" },
  { id: "c3", taskId: "t9", authorId: "IA", text: "Ojo: este retraso ya consume el buffer del sprint 2. Revisar en el weekly.", internal: true, time: "7 jul, 16:40" },
];

const ESTADOS = ["Sin empezar", "En progreso", "Listo"];
const ESTADO_COLOR = { "Sin empezar": "#A8AEBF", "En progreso": "#087EFF", Listo: "#2E9E6B" };

// ─────────────────────────────────────────────────────────────
// Motor de cascada
// ─────────────────────────────────────────────────────────────
function simulateMove(taskId, newInicio, newFin, tasks) {
  const byId = Object.fromEntries(tasks.map((t) => [t.id, t]));
  const updates = new Map([[taskId, { inicio: newInicio, fin: newFin }]]);
  const stopped = []; // tareas fijas que no se movieron
  const queue = [taskId];
  while (queue.length) {
    const bId = queue.shift();
    const bOld = byId[bId];
    const bNew = updates.get(bId);
    if (bNew.fin === bOld.fin) continue;
    for (const d of tasks) {
      if (!d.blockedBy.includes(bId) || updates.has(d.id)) continue;
      if (d.autoMove) {
        const dur = d.fin - d.inicio;
        const gap = d.inicio - bOld.fin; // gap original respecto a la predecesora
        const nI = bNew.fin + gap;
        updates.set(d.id, { inicio: nI, fin: nI + dur });
        queue.push(d.id);
      } else {
        stopped.push(d.id); // la cascada no continúa detrás de ella
      }
    }
  }
  return { updates, stopped };
}

function getConflicts(tasks) {
  const byId = Object.fromEntries(tasks.map((t) => [t.id, t]));
  const set = new Set();
  for (const t of tasks) {
    for (const b of t.blockedBy) {
      if (byId[b] && byId[b].fin >= t.inicio) set.add(t.id);
    }
  }
  return set;
}

// ─────────────────────────────────────────────────────────────
// Componente principal
// ─────────────────────────────────────────────────────────────
export default function CronogramaCeles() {
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [people, setPeople] = useState(INITIAL_PEOPLE);
  const [comments, setComments] = useState(INITIAL_COMMENTS);
  const [openSprints, setOpenSprints] = useState(new Set(["s1", "s2", "s3", "s4"]));
  const [openHitos, setOpenHitos] = useState(new Set(HITOS.map((h) => h.id)));
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(null); // {updates, stopped, sourceId}
  const [tab, setTab] = useState("gantt");
  const [drag, setDrag] = useState(null); // {id, startX, delta}
  const [showTeam, setShowTeam] = useState(false);
  const [newPerson, setNewPerson] = useState({ name: "", side: "cliente" });
  const [commentForm, setCommentForm] = useState({ authorId: "IA", text: "", internal: false });
  const scrollRef = useRef(null);

  const conflicts = useMemo(() => getConflicts(tasks), [tasks]);
  const byId = useMemo(() => Object.fromEntries(tasks.map((t) => [t.id, t])), [tasks]);
  const RESP = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p])), [people]);

  const hitoAgg = useMemo(() => {
    const m = {};
    for (const h of HITOS) {
      const ts = tasks.filter((t) => t.hitoId === h.id);
      m[h.id] = ts.length
        ? {
            inicio: Math.min(...ts.map((t) => t.inicio)),
            fin: Math.max(...ts.map((t) => t.fin)),
            done: ts.filter((t) => t.estado === "Listo").length,
            total: ts.length,
          }
        : { inicio: 0, fin: -1, done: 0, total: 0 };
    }
    return m;
  }, [tasks]);

  const sprintAgg = useMemo(() => {
    const m = {};
    for (const s of SPRINTS) {
      const hs = HITOS.filter((h) => h.sprintId === s.id);
      m[s.id] = {
        inicio: Math.min(...hs.map((h) => hitoAgg[h.id].inicio)),
        fin: Math.max(...hs.map((h) => hitoAgg[h.id].fin)),
        done: hs.reduce((a, h) => a + hitoAgg[h.id].done, 0),
        total: hs.reduce((a, h) => a + hitoAgg[h.id].total, 0),
      };
    }
    return m;
  }, [hitoAgg]);

  const projectEnd = Math.max(...tasks.map((t) => t.fin));
  const totalDays = projectEnd + 8;

  // ── filas visibles (jerarquía colapsable) ──
  const rows = useMemo(() => {
    const out = [];
    for (const s of SPRINTS) {
      out.push({ type: "sprint", s });
      if (!openSprints.has(s.id)) continue;
      for (const h of HITOS.filter((h) => h.sprintId === s.id)) {
        out.push({ type: "hito", h });
        if (!openHitos.has(h.id)) continue;
        for (const t of tasks.filter((t) => t.hitoId === h.id)) out.push({ type: "task", t });
        out.push({ type: "add", h });
      }
    }
    return out;
  }, [openSprints, openHitos, tasks]);

  const rowIndexOfTask = useMemo(() => {
    const m = {};
    rows.forEach((r, i) => { if (r.type === "task") m[r.t.id] = i; });
    return m;
  }, [rows]);

  // ── aplicar / confirmar movimientos ──
  const attemptMove = useCallback((taskId, newInicio, newFin) => {
    const { updates, stopped } = simulateMove(taskId, newInicio, newFin, tasks);
    if (updates.size > 6) {
      setPending({ updates, stopped, sourceId: taskId });
    } else {
      applyUpdates(updates);
    }
  }, [tasks]);

  const applyUpdates = (updates) => {
    setTasks((prev) => prev.map((t) => (updates.has(t.id) ? { ...t, ...updates.get(t.id) } : t)));
    setPending(null);
  };

  const patchTask = (id, patch) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  // ── CRUD de tareas ──
  const addTask = (hitoId) => {
    const ts = tasks.filter((t) => t.hitoId === hitoId);
    const start = ts.length ? Math.max(...ts.map((t) => t.fin)) + 1 : TODAY;
    const id = "t" + Date.now();
    setTasks((prev) => [...prev, {
      id, hitoId, name: "Nueva tarea", resp: "IA",
      inicio: start, fin: start + 3, inicioOriginal: start, finOriginal: start + 3,
      estado: "Sin empezar", blockedBy: [], autoMove: true,
    }]);
    setSelected(id);
  };

  const deleteTask = (id) => {
    setTasks((prev) => prev
      .filter((t) => t.id !== id)
      .map((t) => (t.blockedBy.includes(id) ? { ...t, blockedBy: t.blockedBy.filter((b) => b !== id) } : t)));
    setComments((prev) => prev.filter((c) => c.taskId !== id));
    setSelected(null);
  };

  // ── personas ──
  const addPerson = () => {
    const name = newPerson.name.trim();
    if (!name) return;
    const id = "p" + Date.now();
    const color = PALETTE[people.length % PALETTE.length];
    setPeople((prev) => [...prev, { id, name, color, side: newPerson.side }]);
    setNewPerson({ name: "", side: newPerson.side });
  };
  const deletePerson = (id) => {
    if (tasks.some((t) => t.resp === id)) return; // no borrar si tiene tareas asignadas
    setPeople((prev) => prev.filter((p) => p.id !== id));
  };

  // ── comentarios ──
  const addComment = () => {
    const text = commentForm.text.trim();
    if (!text || !selected) return;
    const author = RESP[commentForm.authorId];
    const now = new Date();
    setComments((prev) => [...prev, {
      id: "c" + Date.now(), taskId: selected,
      authorId: commentForm.authorId, text,
      internal: author.side === "celes" ? commentForm.internal : false,
      time: `${now.getDate()} ${MESES[now.getMonth()]}, ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
    }]);
    setCommentForm((f) => ({ ...f, text: "" }));
  };

  // ¿"a" depende (transitivamente) de "b"? — evita ciclos al agregar dependencias
  const dependsOn = (a, b) => {
    const seen = new Set();
    const stack = [a];
    while (stack.length) {
      const c = stack.pop();
      if (c === b) return true;
      if (seen.has(c)) continue;
      seen.add(c);
      for (const x of byId[c]?.blockedBy || []) stack.push(x);
    }
    return false;
  };

  // ── drag de barras ──
  const onBarPointerDown = (e, t) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ id: t.id, startX: e.clientX, delta: 0 });
  };
  const onBarPointerMove = (e) => {
    if (!drag) return;
    setDrag((d) => ({ ...d, delta: Math.round((e.clientX - d.startX) / DAY_W) }));
  };
  const onBarPointerUp = () => {
    if (!drag) return;
    const t = byId[drag.id];
    if (drag.delta === 0) setSelected(drag.id);
    else attemptMove(t.id, t.inicio + drag.delta, t.fin + drag.delta);
    setDrag(null);
  };

  const toggle = (set, setFn, id) => {
    const n = new Set(set);
    n.has(id) ? n.delete(id) : n.add(id);
    setFn(n);
  };

  const sel = selected ? byId[selected] : null;

  // ─────────────────────────────────────────
  return (
    <div style={{ fontFamily: "'Space Grotesk','Rubik',system-ui,sans-serif", background: "#F5F6FA", minHeight: "100vh", color: "#1B1E30" }}>
      {/* header */}
      <div style={{ background: "#1B1E30", color: "#fff", padding: "14px 22px", display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ width: 30, height: 30, borderRadius: 8, background: "#087EFF", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 15 }}>C</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 16, letterSpacing: 0.2 }}>Cronograma de activación · Proyecto Demo</div>
          <div style={{ fontSize: 12, opacity: 0.65 }}>Fin de proyecto: {fmt(projectEnd)} · {tasks.filter((t) => t.estado === "Listo").length}/{tasks.length} tareas listas</div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          <button onClick={() => setShowTeam(true)}
            style={{ padding: "6px 16px", borderRadius: 7, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 13, fontFamily: "inherit", background: "rgba(255,255,255,.1)", color: "#fff" }}>
            Equipo ({people.length})
          </button>
          {["gantt", "tabla"].map((k) => (
            <button key={k} onClick={() => setTab(k)}
              style={{ padding: "6px 16px", borderRadius: 7, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 13, fontFamily: "inherit", background: tab === k ? "#087EFF" : "rgba(255,255,255,.1)", color: "#fff" }}>
              {k === "gantt" ? "Cronograma" : "Tabla"}
            </button>
          ))}
        </div>
      </div>

      {/* leyenda */}
      <div style={{ display: "flex", gap: 18, padding: "10px 22px", fontSize: 12, color: "#5A6072", flexWrap: "wrap" }}>
        {ESTADOS.map((e) => (
          <span key={e} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: ESTADO_COLOR[e] }} /> {e}
          </span>
        ))}
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, border: "2px solid #D9483B" }} /> Con retraso</span>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, border: "2px solid #E5A422" }} /> Conflicto de dependencia</span>
        <span>🔒 fecha fija (no se mueve en cascada)</span>
        <span style={{ marginLeft: "auto", fontStyle: "italic" }}>Arrastra una barra para mover fechas · clic para ver detalle</span>
      </div>

      <div style={{ display: "flex", gap: 0 }}>
        {/* ══════════ GANTT ══════════ */}
        {tab === "gantt" && (
          <div style={{ flex: 1, margin: "0 0 20px 22px", background: "#fff", borderRadius: 12, border: "1px solid #E3E6EE", overflow: "hidden" }}>
            <div ref={scrollRef} style={{ overflowX: "auto" }}>
              <div style={{ width: LABEL_W + totalDays * DAY_W, position: "relative" }}>
                {/* encabezado de semanas */}
                <div style={{ display: "flex", borderBottom: "1px solid #E3E6EE", position: "sticky", top: 0, background: "#fff", zIndex: 3 }}>
                  <div style={{ width: LABEL_W, flexShrink: 0, padding: "8px 12px", fontSize: 12, fontWeight: 700, color: "#5A6072", borderRight: "1px solid #E3E6EE" }}>
                    Sprint ▸ Hito ▸ Tarea
                  </div>
                  <div style={{ position: "relative", height: 32, flex: 1 }}>
                    {Array.from({ length: Math.ceil(totalDays / 7) }, (_, w) => (
                      <div key={w} style={{ position: "absolute", left: w * 7 * DAY_W, top: 0, bottom: 0, borderLeft: "1px solid #EEF0F5", paddingLeft: 6, fontSize: 11, color: "#8B90A0", display: "flex", alignItems: "center" }}>
                        {fmt(w * 7)}
                      </div>
                    ))}
                  </div>
                </div>

                {/* cuerpo */}
                <div style={{ position: "relative" }}>
                  {/* línea hoy */}
                  <div style={{ position: "absolute", left: LABEL_W + TODAY * DAY_W, top: 0, bottom: 0, width: 2, background: "#087EFF", opacity: 0.55, zIndex: 2 }}>
                    <div style={{ position: "absolute", top: 2, left: 4, fontSize: 10, fontWeight: 700, color: "#087EFF" }}>HOY</div>
                  </div>

                  {/* flechas de dependencia */}
                  <svg style={{ position: "absolute", left: LABEL_W, top: 0, width: totalDays * DAY_W, height: rows.length * ROW_H, pointerEvents: "none", zIndex: 1 }}>
                    {tasks.map((t) =>
                      t.blockedBy.map((bId) => {
                        const ri = rowIndexOfTask[t.id], rb = rowIndexOfTask[bId];
                        if (ri == null || rb == null) return null;
                        const b = byId[bId];
                        const x1 = (b.fin + 1) * DAY_W, y1 = rb * ROW_H + ROW_H / 2;
                        const x2 = t.inicio * DAY_W, y2 = ri * ROW_H + ROW_H / 2;
                        const bad = conflicts.has(t.id);
                        const mid = Math.max(x1 + 8, x2 - 8);
                        return (
                          <g key={t.id + bId} stroke={bad ? "#E5A422" : "#B7BDCE"} fill="none" strokeWidth="1.5">
                            <path d={`M${x1},${y1} L${mid},${y1} L${mid},${y2} L${x2 - 4},${y2}`} />
                            <path d={`M${x2 - 4},${y2} l-5,-4 v8 z`} fill={bad ? "#E5A422" : "#B7BDCE"} stroke="none" />
                          </g>
                        );
                      })
                    )}
                  </svg>

                  {rows.map((r, i) => {
                    // ── fila agregar tarea ──
                    if (r.type === "add") {
                      return (
                        <div key={"add-" + r.h.id} style={{ display: "flex", height: ROW_H, borderBottom: "1px solid #F2F4F8", background: "#fff" }}>
                          <div onClick={() => addTask(r.h.id)}
                            style={{ width: LABEL_W, flexShrink: 0, display: "flex", alignItems: "center", gap: 6, padding: "0 12px 0 48px", fontSize: 12, color: "#087EFF", fontWeight: 600, cursor: "pointer", borderRight: "1px solid #E3E6EE" }}>
                            + Agregar tarea
                          </div>
                          <div style={{ flex: 1 }} />
                        </div>
                      );
                    }
                    // ── fila sprint ──
                    if (r.type === "sprint") {
                      const a = sprintAgg[r.s.id];
                      return (
                        <div key={r.s.id} style={{ display: "flex", height: ROW_H, background: "#F0F2F8", borderBottom: "1px solid #E3E6EE" }}>
                          <div onClick={() => toggle(openSprints, setOpenSprints, r.s.id)}
                            style={{ width: LABEL_W, flexShrink: 0, display: "flex", alignItems: "center", gap: 6, padding: "0 12px", cursor: "pointer", fontWeight: 700, fontSize: 13, borderRight: "1px solid #E3E6EE" }}>
                            <span style={{ transform: openSprints.has(r.s.id) ? "rotate(90deg)" : "none", transition: "transform .15s", fontSize: 10 }}>▶</span>
                            {r.s.name}
                            <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 600, color: "#8B90A0" }}>{a.done}/{a.total}</span>
                          </div>
                          <div style={{ position: "relative", flex: 1 }}>
                            <div style={{ position: "absolute", left: a.inicio * DAY_W, width: (a.fin - a.inicio + 1) * DAY_W, top: 14, height: 6, borderRadius: 3, background: "#1B1E30", opacity: 0.8 }} />
                          </div>
                        </div>
                      );
                    }
                    // ── fila hito ──
                    if (r.type === "hito") {
                      const a = hitoAgg[r.h.id];
                      const pct = a.total ? Math.round((a.done / a.total) * 100) : 0;
                      return (
                        <div key={r.h.id} style={{ display: "flex", height: ROW_H, borderBottom: "1px solid #EEF0F5", background: "#FAFBFD" }}>
                          <div onClick={() => toggle(openHitos, setOpenHitos, r.h.id)}
                            style={{ width: LABEL_W, flexShrink: 0, display: "flex", alignItems: "center", gap: 6, padding: "0 12px 0 28px", cursor: "pointer", fontWeight: 600, fontSize: 12.5, borderRight: "1px solid #E3E6EE" }}>
                            <span style={{ transform: openHitos.has(r.h.id) ? "rotate(90deg)" : "none", transition: "transform .15s", fontSize: 9, color: "#8B90A0" }}>▶</span>
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.h.name}</span>
                            <span style={{ marginLeft: "auto", fontSize: 10.5, fontWeight: 700, color: pct === 100 ? "#2E9E6B" : "#087EFF" }}>{pct}%</span>
                          </div>
                          <div style={{ position: "relative", flex: 1 }}>
                            <div style={{ position: "absolute", left: a.inicio * DAY_W, width: (a.fin - a.inicio + 1) * DAY_W, top: 10, height: 14, borderRadius: 7, background: "#DCE4F2", overflow: "hidden" }}>
                              <div style={{ width: `${pct}%`, height: "100%", background: "#1B1E30", opacity: 0.75 }} />
                            </div>
                          </div>
                        </div>
                      );
                    }
                    // ── fila tarea ──
                    const t = r.t;
                    const isDrag = drag && drag.id === t.id;
                    const off = isDrag ? drag.delta : 0;
                    const retraso = t.estado !== "Listo" && t.fin < TODAY;
                    const conflict = conflicts.has(t.id);
                    const mod = t.inicio !== t.inicioOriginal || t.fin !== t.finOriginal;
                    return (
                      <div key={t.id} style={{ display: "flex", height: ROW_H, borderBottom: "1px solid #F2F4F8", background: selected === t.id ? "#EAF3FF" : "#fff" }}>
                        <div onClick={() => setSelected(t.id)}
                          style={{ width: LABEL_W, flexShrink: 0, display: "flex", alignItems: "center", gap: 7, padding: "0 12px 0 48px", fontSize: 12.5, cursor: "pointer", borderRight: "1px solid #E3E6EE" }}>
                          <span style={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, background: ESTADO_COLOR[t.estado] }} />
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</span>
                          {!t.autoMove && <span style={{ fontSize: 11 }}>🔒</span>}
                          {conflict && <span style={{ fontSize: 11 }}>⚠️</span>}
                          {comments.some((c) => c.taskId === t.id) && (
                            <span style={{ fontSize: 9.5, color: "#8B90A0", fontWeight: 700 }}>💬{comments.filter((c) => c.taskId === t.id).length}</span>
                          )}
                          <span title={RESP[t.resp]?.name} style={{ marginLeft: "auto", width: 20, height: 20, borderRadius: "50%", flexShrink: 0, background: RESP[t.resp]?.color || "#A8AEBF", color: "#fff", fontSize: 9.5, fontWeight: 700, display: "grid", placeItems: "center" }}>{initials(RESP[t.resp]?.name || "?")}</span>
                        </div>
                        <div style={{ position: "relative", flex: 1 }}>
                          {/* barra línea base (fantasma) si fue modificada */}
                          {mod && (
                            <div style={{ position: "absolute", left: t.inicioOriginal * DAY_W, width: (t.finOriginal - t.inicioOriginal + 1) * DAY_W, top: 15, height: 5, borderRadius: 3, background: "#C6CBDA", opacity: 0.7 }} />
                          )}
                          <div
                            onPointerDown={(e) => onBarPointerDown(e, t)}
                            onPointerMove={onBarPointerMove}
                            onPointerUp={onBarPointerUp}
                            style={{
                              position: "absolute",
                              left: (t.inicio + off) * DAY_W,
                              width: (t.fin - t.inicio + 1) * DAY_W,
                              top: 8, height: 20, borderRadius: 6,
                              background: ESTADO_COLOR[t.estado],
                              opacity: isDrag ? 0.7 : 1,
                              cursor: "grab", touchAction: "none",
                              boxShadow: retraso ? "0 0 0 2px #D9483B" : conflict ? "0 0 0 2px #E5A422" : "none",
                              display: "flex", alignItems: "center", padding: "0 6px",
                              fontSize: 10, color: "#fff", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden",
                              zIndex: isDrag ? 5 : "auto",
                            }}>
                            {fmt(t.inicio + off)} – {fmt(t.fin + off)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══════════ TABLA ══════════ */}
        {tab === "tabla" && (
          <div style={{ flex: 1, margin: "0 0 20px 22px", background: "#fff", borderRadius: 12, border: "1px solid #E3E6EE", overflow: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "#F0F2F8", textAlign: "left" }}>
                  {["Tarea", "Estado", "Resp.", "Inicio", "Plazo vigente", "Plazo original", "Auto", "Flags"].map((h) => (
                    <th key={h} style={{ padding: "9px 12px", fontWeight: 700, color: "#5A6072", borderBottom: "1px solid #E3E6EE" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  if (r.type === "add")
                    return (
                      <tr key={"add-" + r.h.id}>
                        <td colSpan={8} onClick={() => { addTask(r.h.id); setTab("gantt"); }}
                          style={{ padding: "7px 12px 7px 48px", fontSize: 12, color: "#087EFF", fontWeight: 600, cursor: "pointer", borderBottom: "1px solid #F2F4F8" }}>
                          + Agregar tarea
                        </td>
                      </tr>
                    );
                  if (r.type === "sprint")
                    return (
                      <tr key={r.s.id} style={{ background: "#F0F2F8", cursor: "pointer" }} onClick={() => toggle(openSprints, setOpenSprints, r.s.id)}>
                        <td colSpan={8} style={{ padding: "8px 12px", fontWeight: 700 }}>
                          <span style={{ display: "inline-block", transform: openSprints.has(r.s.id) ? "rotate(90deg)" : "none", fontSize: 10, marginRight: 6 }}>▶</span>
                          {r.s.name} <span style={{ fontWeight: 400, color: "#8B90A0", marginLeft: 8 }}>{r.s.objetivo}</span>
                        </td>
                      </tr>
                    );
                  if (r.type === "hito")
                    return (
                      <tr key={r.h.id} style={{ background: "#FAFBFD", cursor: "pointer" }} onClick={() => toggle(openHitos, setOpenHitos, r.h.id)}>
                        <td colSpan={8} style={{ padding: "7px 12px 7px 28px", fontWeight: 600 }}>
                          <span style={{ display: "inline-block", transform: openHitos.has(r.h.id) ? "rotate(90deg)" : "none", fontSize: 9, marginRight: 6, color: "#8B90A0" }}>▶</span>
                          {r.h.name}
                          <span style={{ marginLeft: 10, fontSize: 11, color: "#087EFF", fontWeight: 700 }}>
                            {hitoAgg[r.h.id].total ? Math.round((hitoAgg[r.h.id].done / hitoAgg[r.h.id].total) * 100) : 0}%
                          </span>
                          <span style={{ marginLeft: 10, fontSize: 11, color: "#8B90A0" }}>Prioridad {r.h.prioridad}</span>
                        </td>
                      </tr>
                    );
                  const t = r.t;
                  const retraso = t.estado !== "Listo" && t.fin < TODAY;
                  const conflict = conflicts.has(t.id);
                  const mod = t.inicio !== t.inicioOriginal || t.fin !== t.finOriginal;
                  return (
                    <tr key={t.id} style={{ borderBottom: "1px solid #F2F4F8", background: selected === t.id ? "#EAF3FF" : "transparent" }}>
                      <td onClick={() => setSelected(t.id)}
                        style={{ padding: "6px 12px 6px 48px", cursor: "pointer", color: "#1B1E30", fontWeight: selected === t.id ? 600 : 400 }}>
                        {t.name}
                        {comments.some((c) => c.taskId === t.id) && (
                          <span style={{ fontSize: 10, color: "#8B90A0", fontWeight: 700, marginLeft: 6 }}>💬{comments.filter((c) => c.taskId === t.id).length}</span>
                        )}
                      </td>
                      <td style={{ padding: "6px 12px" }}>
                        <select value={t.estado} onChange={(e) => patchTask(t.id, { estado: e.target.value })}
                          style={{ fontFamily: "inherit", fontSize: 12, padding: "3px 6px", borderRadius: 6, border: "1px solid #E3E6EE", color: ESTADO_COLOR[t.estado], fontWeight: 600 }}>
                          {ESTADOS.map((e) => <option key={e}>{e}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: "6px 12px" }}>{RESP[t.resp]?.name || "—"}</td>
                      <td style={{ padding: "6px 12px" }}>
                        <input type="date" value={dayToISO(t.inicio)}
                          onChange={(e) => { const d = isoToDay(e.target.value); attemptMove(t.id, d, d + (t.fin - t.inicio)); }}
                          style={{ fontFamily: "inherit", fontSize: 12, border: "1px solid #E3E6EE", borderRadius: 6, padding: "3px 5px" }} />
                      </td>
                      <td style={{ padding: "6px 12px" }}>
                        <input type="date" value={dayToISO(t.fin)}
                          onChange={(e) => attemptMove(t.id, t.inicio, isoToDay(e.target.value))}
                          style={{ fontFamily: "inherit", fontSize: 12, border: "1px solid #E3E6EE", borderRadius: 6, padding: "3px 5px" }} />
                      </td>
                      <td style={{ padding: "6px 12px", color: "#8B90A0" }}>{fmt(t.finOriginal)}</td>
                      <td style={{ padding: "6px 12px" }}>
                        <button onClick={() => patchTask(t.id, { autoMove: !t.autoMove })}
                          style={{ border: "none", cursor: "pointer", borderRadius: 12, padding: "3px 10px", fontSize: 11, fontWeight: 700, fontFamily: "inherit", background: t.autoMove ? "#E3F0FF" : "#F0F2F8", color: t.autoMove ? "#087EFF" : "#5A6072" }}>
                          {t.autoMove ? "Auto" : "🔒 Fija"}
                        </button>
                      </td>
                      <td style={{ padding: "6px 12px", fontSize: 11 }}>
                        {retraso && <span style={{ color: "#D9483B", fontWeight: 700, marginRight: 6 }}>Retraso</span>}
                        {conflict && <span style={{ color: "#E5A422", fontWeight: 700, marginRight: 6 }}>⚠ Conflicto</span>}
                        {mod && <span style={{ color: "#8B90A0" }}>Modificado</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ══════════ PANEL DETALLE ══════════ */}
        {sel && (
          <div style={{ width: 290, flexShrink: 0, background: "#fff", borderLeft: "1px solid #E3E6EE", margin: "0 0 20px 0", padding: 18, borderRadius: "12px 0 0 12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 6 }}>
              <input value={sel.name} onChange={(e) => patchTask(sel.id, { name: e.target.value })}
                style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.3, fontFamily: "inherit", border: "1px solid transparent", borderRadius: 6, padding: "3px 5px", width: "100%", background: "transparent" }}
                onFocus={(e) => (e.target.style.borderColor = "#087EFF")}
                onBlur={(e) => (e.target.style.borderColor = "transparent")} />
              <button onClick={() => setSelected(null)} style={{ border: "none", background: "none", cursor: "pointer", fontSize: 16, color: "#8B90A0" }}>✕</button>
            </div>
            <div style={{ fontSize: 11, color: "#8B90A0", margin: "2px 0 0 5px" }}>
              {HITOS.find((h) => h.id === sel.hitoId)?.name}
            </div>

            <div style={{ display: "flex", gap: 5, margin: "10px 0", flexWrap: "wrap" }}>
              {sel.estado !== "Listo" && sel.fin < TODAY && <Badge bg="#FCE8E6" fg="#D9483B">Con retraso</Badge>}
              {conflicts.has(sel.id) && <Badge bg="#FDF3DC" fg="#B07E13">⚠ Conflicto de dependencia</Badge>}
              {(sel.inicio !== sel.inicioOriginal || sel.fin !== sel.finOriginal) && <Badge bg="#EEF0F5" fg="#5A6072">Modificado</Badge>}
            </div>

            <Field label="Estado">
              <select value={sel.estado} onChange={(e) => patchTask(sel.id, { estado: e.target.value })}
                style={{ width: "100%", fontFamily: "inherit", fontSize: 13, padding: "6px 8px", borderRadius: 7, border: "1px solid #E3E6EE", fontWeight: 600, color: ESTADO_COLOR[sel.estado] }}>
                {ESTADOS.map((e) => <option key={e}>{e}</option>)}
              </select>
            </Field>

            <Field label="Responsable">
              <select value={sel.resp} onChange={(e) => patchTask(sel.id, { resp: e.target.value })}
                style={{ width: "100%", fontFamily: "inherit", fontSize: 13, padding: "6px 8px", borderRadius: 7, border: "1px solid #E3E6EE" }}>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name} {p.side === "cliente" ? "· Cliente" : "· Celes"}</option>)}
              </select>
            </Field>

            <Field label="Fecha inicio">
              <input type="date" value={dayToISO(sel.inicio)}
                onChange={(e) => { const d = isoToDay(e.target.value); attemptMove(sel.id, d, d + (sel.fin - sel.inicio)); }}
                style={{ width: "100%", fontFamily: "inherit", fontSize: 13, padding: "6px 8px", borderRadius: 7, border: "1px solid #E3E6EE" }} />
            </Field>
            <Field label="Plazo vigente">
              <input type="date" value={dayToISO(sel.fin)}
                onChange={(e) => attemptMove(sel.id, sel.inicio, isoToDay(e.target.value))}
                style={{ width: "100%", fontFamily: "inherit", fontSize: 13, padding: "6px 8px", borderRadius: 7, border: "1px solid #E3E6EE" }} />
            </Field>
            <Field label="Plazo original (línea base)">
              <div style={{ fontSize: 13, color: "#8B90A0" }}>{fmt(sel.inicioOriginal)} – {fmt(sel.finOriginal)}</div>
            </Field>

            <Field label="Mover automáticamente en cascada">
              <button onClick={() => patchTask(sel.id, { autoMove: !sel.autoMove })}
                style={{ border: "none", cursor: "pointer", borderRadius: 14, padding: "6px 14px", fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", background: sel.autoMove ? "#E3F0FF" : "#F0F2F8", color: sel.autoMove ? "#087EFF" : "#5A6072" }}>
                {sel.autoMove ? "Activado" : "🔒 Desactivado · fecha fija"}
              </button>
            </Field>

            <Field label="Bloqueada por">
              {sel.blockedBy.length === 0 ? <Empty /> : sel.blockedBy.map((b) => (
                <Chip key={b} onClick={() => setSelected(b)} warn={byId[b].fin >= sel.inicio}
                  onRemove={() => patchTask(sel.id, { blockedBy: sel.blockedBy.filter((x) => x !== b) })}>
                  {byId[b].name}
                </Chip>
              ))}
              <select value="" onChange={(e) => { if (e.target.value) patchTask(sel.id, { blockedBy: [...sel.blockedBy, e.target.value] }); }}
                style={{ width: "100%", fontFamily: "inherit", fontSize: 12, padding: "5px 7px", borderRadius: 7, border: "1px dashed #B7BDCE", color: "#5A6072", marginTop: 3 }}>
                <option value="">+ agregar dependencia…</option>
                {tasks
                  .filter((t) => t.id !== sel.id && !sel.blockedBy.includes(t.id) && !dependsOn(t.id, sel.id))
                  .map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </Field>
            <Field label="Bloqueando a">
              {tasks.filter((t) => t.blockedBy.includes(sel.id)).length === 0 ? <Empty /> :
                tasks.filter((t) => t.blockedBy.includes(sel.id)).map((t) => (
                  <Chip key={t.id} onClick={() => setSelected(t.id)}>{t.name}{!t.autoMove ? " 🔒" : ""}</Chip>
                ))}
            </Field>

            <Field label="Comentarios">
              {comments.filter((c) => c.taskId === sel.id).length === 0 && <Empty />}
              {comments.filter((c) => c.taskId === sel.id).map((c) => (
                <div key={c.id} style={{ background: c.internal ? "#FFF8E8" : "#F6F7FB", border: c.internal ? "1px solid #F0DFAE" : "1px solid #EDEFF5", borderRadius: 8, padding: "7px 9px", marginBottom: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                    <span style={{ width: 16, height: 16, borderRadius: "50%", background: RESP[c.authorId]?.color || "#A8AEBF", color: "#fff", fontSize: 8, fontWeight: 700, display: "grid", placeItems: "center", flexShrink: 0 }}>{initials(RESP[c.authorId]?.name || "?")}</span>
                    <span style={{ fontSize: 11.5, fontWeight: 700 }}>{RESP[c.authorId]?.name || "—"}</span>
                    <span style={{ fontSize: 10, color: "#8B90A0" }}>{c.time}</span>
                    {c.internal && <span style={{ marginLeft: "auto", fontSize: 9.5, fontWeight: 700, color: "#B07E13", background: "#FDF3DC", borderRadius: 4, padding: "1px 5px" }}>INTERNO</span>}
                  </div>
                  <div style={{ fontSize: 12, lineHeight: 1.4, color: "#3A4055" }}>{c.text}</div>
                </div>
              ))}
              <div style={{ marginTop: 4 }}>
                <div style={{ display: "flex", gap: 5, marginBottom: 5 }}>
                  <select value={commentForm.authorId} onChange={(e) => setCommentForm((f) => ({ ...f, authorId: e.target.value }))}
                    style={{ flex: 1, fontFamily: "inherit", fontSize: 11.5, padding: "4px 6px", borderRadius: 6, border: "1px solid #E3E6EE", color: "#5A6072" }}>
                    {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  {RESP[commentForm.authorId]?.side === "celes" && (
                    <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "#B07E13", cursor: "pointer", whiteSpace: "nowrap" }}>
                      <input type="checkbox" checked={commentForm.internal}
                        onChange={(e) => setCommentForm((f) => ({ ...f, internal: e.target.checked }))} />
                      Interno
                    </label>
                  )}
                </div>
                <textarea value={commentForm.text} onChange={(e) => setCommentForm((f) => ({ ...f, text: e.target.value }))}
                  placeholder="Escribe un comentario…" rows={2}
                  style={{ width: "100%", fontFamily: "inherit", fontSize: 12, padding: "6px 8px", borderRadius: 7, border: "1px solid #E3E6EE", resize: "vertical", boxSizing: "border-box" }} />
                <button onClick={addComment}
                  style={{ marginTop: 4, padding: "5px 14px", borderRadius: 7, border: "none", background: "#087EFF", color: "#fff", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 12 }}>
                  Comentar
                </button>
              </div>
            </Field>

            <button onClick={() => deleteTask(sel.id)}
              style={{ width: "100%", marginTop: 6, padding: "8px 0", borderRadius: 8, border: "1px solid #F3D2CF", background: "#FDF4F3", color: "#D9483B", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 12.5 }}>
              Eliminar tarea
            </button>
          </div>
        )}
      </div>

      {/* ══════════ MODAL EQUIPO ══════════ */}
      {showTeam && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(27,30,48,.5)", display: "grid", placeItems: "center", zIndex: 50 }} onClick={() => setShowTeam(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 14, padding: 24, width: 400, maxWidth: "92vw", maxHeight: "80vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(27,30,48,.3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>Equipo del proyecto</div>
              <button onClick={() => setShowTeam(false)} style={{ border: "none", background: "none", cursor: "pointer", fontSize: 16, color: "#8B90A0" }}>✕</button>
            </div>
            {["celes", "cliente"].map((side) => (
              <div key={side} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6, color: "#8B90A0", marginBottom: 6 }}>
                  {side === "celes" ? "Equipo Celes" : "Lado cliente"}
                </div>
                {people.filter((p) => p.side === side).map((p) => {
                  const assigned = tasks.filter((t) => t.resp === p.id).length;
                  return (
                    <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderBottom: "1px solid #F2F4F8" }}>
                      <span style={{ width: 24, height: 24, borderRadius: "50%", background: p.color, color: "#fff", fontSize: 10, fontWeight: 700, display: "grid", placeItems: "center" }}>{initials(p.name)}</span>
                      <span style={{ fontSize: 13, flex: 1 }}>{p.name}</span>
                      <span style={{ fontSize: 11, color: "#8B90A0" }}>{assigned} tarea{assigned !== 1 ? "s" : ""}</span>
                      <button onClick={() => deletePerson(p.id)} disabled={assigned > 0}
                        title={assigned > 0 ? "Tiene tareas asignadas" : "Eliminar"}
                        style={{ border: "none", background: "none", cursor: assigned > 0 ? "not-allowed" : "pointer", color: assigned > 0 ? "#D5D9E4" : "#D9483B", fontSize: 13, fontWeight: 700 }}>✕</button>
                    </div>
                  );
                })}
              </div>
            ))}
            <div style={{ background: "#F6F7FB", borderRadius: 10, padding: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#5A6072", marginBottom: 6 }}>Agregar persona</div>
              <div style={{ display: "flex", gap: 6 }}>
                <input value={newPerson.name} onChange={(e) => setNewPerson((f) => ({ ...f, name: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && addPerson()}
                  placeholder="Nombre" style={{ flex: 1, fontFamily: "inherit", fontSize: 12.5, padding: "6px 8px", borderRadius: 7, border: "1px solid #E3E6EE" }} />
                <select value={newPerson.side} onChange={(e) => setNewPerson((f) => ({ ...f, side: e.target.value }))}
                  style={{ fontFamily: "inherit", fontSize: 12.5, padding: "6px 6px", borderRadius: 7, border: "1px solid #E3E6EE" }}>
                  <option value="celes">Celes</option>
                  <option value="cliente">Cliente</option>
                </select>
                <button onClick={addPerson}
                  style={{ padding: "6px 14px", borderRadius: 7, border: "none", background: "#087EFF", color: "#fff", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 12.5 }}>+</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════ MODAL DE CONFIRMACIÓN ══════════ */}
      {pending && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(27,30,48,.5)", display: "grid", placeItems: "center", zIndex: 50 }}>
          <div style={{ background: "#fff", borderRadius: 14, padding: 24, width: 420, maxWidth: "92vw", boxShadow: "0 20px 60px rgba(27,30,48,.3)" }}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>Confirmar recálculo en cascada</div>
            <div style={{ fontSize: 13.5, color: "#5A6072", lineHeight: 1.5 }}>
              Este cambio moverá <b style={{ color: "#1B1E30" }}>{pending.updates.size} tareas</b>.
              La fecha fin del proyecto pasaría de <b>{fmt(projectEnd)}</b> a{" "}
              <b style={{ color: "#087EFF" }}>
                {fmt(Math.max(...tasks.map((t) => (pending.updates.has(t.id) ? pending.updates.get(t.id).fin : t.fin))))}
              </b>.
            </div>
            {pending.stopped.length > 0 && (
              <div style={{ marginTop: 12, background: "#FDF3DC", borderRadius: 8, padding: "10px 12px", fontSize: 12.5, color: "#B07E13" }}>
                <b>⚠ Tareas con fecha fija que no se moverán</b> (pueden quedar en conflicto):
                <ul style={{ margin: "6px 0 0 16px", padding: 0 }}>
                  {pending.stopped.map((id) => <li key={id}>{byId[id].name}</li>)}
                </ul>
              </div>
            )}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 18 }}>
              <button onClick={() => setPending(null)}
                style={{ padding: "8px 18px", borderRadius: 8, border: "1px solid #E3E6EE", background: "#fff", cursor: "pointer", fontFamily: "inherit", fontWeight: 600, fontSize: 13 }}>
                Cancelar
              </button>
              <button onClick={() => applyUpdates(pending.updates)}
                style={{ padding: "8px 18px", borderRadius: 8, border: "none", background: "#087EFF", color: "#fff", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13 }}>
                Mover {pending.updates.size} tareas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── piezas pequeñas ──
const Field = ({ label, children }) => (
  <div style={{ marginBottom: 13 }}>
    <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6, color: "#8B90A0", marginBottom: 5 }}>{label}</div>
    {children}
  </div>
);
const Badge = ({ bg, fg, children }) => (
  <span style={{ background: bg, color: fg, borderRadius: 6, padding: "3px 8px", fontSize: 11.5, fontWeight: 700 }}>{children}</span>
);
const Chip = ({ children, onClick, warn, onRemove }) => (
  <div style={{ background: warn ? "#FDF3DC" : "#F0F2F8", color: warn ? "#B07E13" : "#3A4055", borderRadius: 7, padding: "5px 9px", fontSize: 12, marginBottom: 4, lineHeight: 1.3, display: "flex", alignItems: "center", gap: 6 }}>
    <span onClick={onClick} style={{ cursor: "pointer", flex: 1 }}>{children}</span>
    {onRemove && (
      <span onClick={(e) => { e.stopPropagation(); onRemove(); }}
        style={{ cursor: "pointer", color: "#8B90A0", fontWeight: 700, fontSize: 11 }}>✕</span>
    )}
  </div>
);
const Empty = () => <div style={{ fontSize: 12, color: "#B7BDCE" }}>— ninguna</div>;
