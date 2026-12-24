// Las pantallas como árboles de nodos de Kino. Puras: leen el frame y lo guardado, no piden nada a la red.
import { ART } from "./art.js";
import { COURSES, courseByKey, savedSection, savedStats } from "./api.js";

export const UNITS_PER_PAGE = 4; // Kino admite 600 nodos por pantalla
const NAMES = { skill: "Lección", story: "Cuento", chest: "Cofre", duo_radio: "Escucha", practice: "Práctica", unit_review: "Repaso" };
export const nodeName = (n) => (n.type === "story" && n.title) || NAMES[n.type] || "Práctica";
export const cefrName = (c) => (c === "INTRO" ? "Intro" : c);

const text = (key, value, extra) => ({ type: "Text", key, text: String(value).slice(0, 2000), ...extra });
const col = (key, children, extra) => ({ type: "Column", key, children, ...extra });
const row = (key, children, extra) => ({ type: "Row", key, crossAxisAlignment: "center", children, ...extra });
const list = (key, items, extra) => ({ type: "ListView", key, padding: 16, gap: 12, items, ...extra });
const big = (key, labelText, onPressed, variant = "primary") => ({ type: "Button", key, variant, fill: true, labelText, onPressed });

function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
// Suena en el reproductor de música de Kino; content.js resuelve la dirección.
const hear = (url, title) => ({ go: { play: { ref: url, kind: "music", id: "audio-" + hash(url), title: (title || "Audio").slice(0, 120) } } });
const speaker = (key, url, title, labelText = "Escuchar") => ({ type: "IconButton", key, icon: "play", labelText, onPressed: hear(url, title) });

/* ---------- cursos ---------- */
export function coursesView() {
  return list("courses", [
    { type: "Card", key: "hero", variant: "filled", background: "primaryContainer", borderRadius: "large", padding: 16, children: [
      row("hero-r", [text("hero-e", "🦜", { style: "hero" }), col("hero-c", [text("hero-t", "¿Qué quieres aprender hoy?", { style: "h3", bold: true }), text("hero-s", "Lecciones, cuentos, guías y audios. Un ratico al día basta.", { style: "p" })], { flex: 1, gap: 4 })], { gap: 16 }),
    ] },
    ...COURSES.map((c) => {
      const stats = savedStats(c);
      return { type: "Card", key: "c-" + c.key, variant: "outlined", borderRadius: "large", padding: 16, onTap: { event: "course", arg: c.key }, children: [
        row("cr-" + c.key, [
          text("cf-" + c.key, c.flag, { style: "h1" }),
          col("cc-" + c.key, [text("cn-" + c.key, c.label, { style: "h4", bold: true }), text("cs-" + c.key, stats ? `${stats.xp} EXP · racha de ${stats.streak}` : "Empieza desde cero", { style: "caption", color: "muted" })], { flex: 1, gap: 4 }),
          { type: "Icon", key: "ci-" + c.key, name: "arrow_forward", color: "primary" },
        ], { gap: 16 }),
      ] };
    }),
  ]);
}

/* ---------- secciones ---------- */
const banner = (key, cefr, height, children, extra) => ({ type: "Stack", key, height, fill: true, borderRadius: "large", ...extra, children: [
  { type: "Image", key: key + "-bg", url: ART["banner_" + cefr] || ART.banner_A1, alt: "", fit: "cover", aspect: "banner", positioned: { left: 0, right: 0, top: 0, bottom: 0 } },
  { ...children, positioned: { left: 16, right: 12, top: 0, bottom: 0 } },
] });

export function courseView(f) {
  const stat = (key, value, label) => ({ type: "Card", key, variant: "filled", background: "surfaceVariant", borderRadius: "large", padding: 12, flex: 1, children: [col(key + "c", [text(key + "v", value, { style: "h3", bold: true }), text(key + "l", label, { style: "caption", color: "muted" })], { crossAxisAlignment: "center" })] });
  return list("sections", [
    row("stats", [stat("st-x", "⚡ " + f.stats.xp, "EXP"), stat("st-r", "🔥 " + f.stats.streak, f.stats.streak === 1 ? "día de racha" : "días de racha")], { gap: 12, fill: true }),
    ...(f.tips ? [{ type: "ListTile", key: "tips", title: "Consejos de gramática", subtitle: "Reglas cortas con ejemplos", leading: { type: "Icon", key: "tips-i", name: "magic", color: "primary" }, trailing: { type: "Icon", key: "tips-a", name: "arrow_forward", color: "muted" }, background: "surfaceVariant", borderRadius: "large", onTap: { event: "tips" } }] : []),
    ...f.sections.map((s, i) => banner("s-" + s.index, s.cefr, 120, col("sc-" + s.index, [
      text("sk-" + s.index, `SECCIÓN ${i + 1}`, { style: "label", bold: true }),
      text("st-" + s.index, `Nivel ${cefrName(s.cefr)}`, { style: "h3", bold: true }),
      text("su-" + s.index, `${s.done} de ${s.total} unidades`, { style: "caption" }),
      { type: "LinearProgressIndicator", key: "sp-" + s.index, value: s.total ? s.done / s.total : 0, labelText: `${s.done} de ${s.total} unidades` },
    ], { gap: 4, mainAxisAlignment: "center" }), { onTap: { event: "section", arg: String(s.index) } })),
  ]);
}

/* ---------- camino ---------- */
const BEND = [6, 8, 9, 8, 6, 4, 3, 4]; // cuánto espacio va a la izquierda de cada botón (de 12)
export const isDone = (n) => n.state === "passed" || n.state === "legendary" || n.done >= n.total;
export const isOpen = (n) => n.state === "active" || isDone(n);

export function currentPage(section) {
  const i = section.units.findIndex((u) => u.nodes.some((n) => n.state === "active"));
  return Math.floor(Math.max(0, i) / UNITS_PER_PAGE);
}

export function pathView(f) {
  const section = savedSection(courseByKey(f.key), f.index);
  if (!section) return { type: "errorState", key: "path-none", title: "No se pudo mostrar esta sección", text: "Vuelve atrás y ábrela de nuevo." };
  const first = f.page * UNITS_PER_PAGE;
  const items = [];
  if (f.page > 0) items.push(big("prev", "Unidades anteriores", { event: "page", arg: String(f.page - 1) }, "secondary"));
  section.units.slice(first, first + UNITS_PER_PAGE).forEach((u, k) => {
    const ui = first + k;
    items.push(banner("u-" + ui, f.cefr, 96, row("ur-" + ui, [
      col("uc-" + ui, [text("uk-" + ui, `UNIDAD ${u.number}`, { style: "label", bold: true }), text("ut-" + ui, u.objective || "Practica lo aprendido", { style: "h4", bold: true, maxLines: 2 })], { flex: 1, gap: 4 }),
      ...(u.guide ? [{ type: "Button", key: "ug-" + ui, variant: "secondary", icon: "help", labelText: "Guía", onPressed: { event: "guide", arg: String(ui) } }] : []),
    ], { gap: 8 })));
    u.nodes.forEach((n, ni) => {
      const key = `n-${ui}-${ni}`, left = BEND[ni % BEND.length], done = isDone(n), active = n.state === "active" && !done;
      items.push({ type: "Row", key, fill: true, children: [
        { type: "Spacer", key: key + "a", flex: left },
        col(key + "c", [
          ...(active ? [{ type: "Badge", key: key + "s", text: "COMIENZA" }] : []),
          { type: "Image", key: key + "i", url: ART[done ? "done" : isOpen(n) ? n.type : n.type + "_off"] || ART.practice_off, alt: `${nodeName(n)}${isOpen(n) ? "" : ", bloqueado"}`, aspect: "1:1", width: active ? 96 : 80, height: active ? 96 : 80 },
          text(key + "t", nodeName(n) + (n.total > 1 ? ` ${n.done}/${n.total}` : ""), { style: "caption", bold: active, textAlign: "center", maxLines: 2, maxWidth: 160, ...(isOpen(n) ? {} : { color: "muted" }) }),
        ], { crossAxisAlignment: "center", gap: 4, onTap: { event: "level", arg: `${ui}:${ni}` } }),
        { type: "Spacer", key: key + "b", flex: 12 - left },
      ] });
    });
  });
  if (first + UNITS_PER_PAGE < section.units.length) items.push(big("next-page", "Unidades siguientes", { event: "page", arg: String(f.page + 1) }, "secondary"));
  return list("path-" + f.index + "-" + f.page, items);
}

/* ---------- guía ---------- */
export function guideView(f) {
  return list("guide", [
    text("g-t", f.objective || "Guía de la unidad", { style: "h3", bold: true }),
    ...f.items.map((x, i) => x.head
      ? text("gh-" + i, x.text, { style: "label", bold: true, color: "primary" })
      : { type: "Card", key: "g-" + i, variant: "filled", background: "surfaceVariant", borderRadius: "large", padding: 12, children: [row("gr-" + i, [
        ...(x.audio ? [speaker("ga-" + i, x.audio, x.text)] : []),
        col("gc-" + i, [text("gx-" + i, x.text, { style: x.sub ? "h5" : "p", bold: !!x.sub }), ...(x.sub ? [text("gs-" + i, x.sub, { style: "p", color: "muted" })] : [])], { flex: 1, gap: 4 }),
      ], { gap: 12 })] }),
  ]);
}

/* ---------- consejos ---------- */
export function tipsView(f) {
  const turn = (key, label, page) => big(key, label, { event: "tipsPage", arg: String(page) }, "secondary");
  return list("tips-" + f.page, [
    ...(f.items.length ? [] : [{ type: "emptyState", key: "t-none", icon: "magic", title: "No hay consejos en esta parte", text: "Mira los siguientes." }]),
    ...f.items.map((t, i) => ({ type: "Card", key: "t-" + i, variant: "filled", background: "surfaceVariant", borderRadius: "large", padding: 16, children: [col("tc-" + i, [
      row("tr-" + i, [text("te-" + i, "💡", { style: "h3" }), text("tx-" + i, t.rule, { style: "p", bold: true, flex: 1 })], { gap: 12 }),
      ...t.examples.slice(0, 6).map((x, k) => text(`ts-${i}-${k}`, "• " + x, { style: "p", color: "muted" })),
    ], { gap: 8 })] })),
    ...(f.more ? [turn("t-next", "Más consejos", f.page + 1)] : []),
    ...(f.page ? [turn("t-prev", "Anteriores", f.page - 1)] : []),
  ]);
}

/* ---------- cuento ---------- */
export function storyView(f) {
  return list("story", [
    text("s-help", "Escucha cada línea. Toca una para ver qué significan sus palabras.", { style: "caption", color: "muted" }),
    ...f.lines.map((l, i) => {
      if (l.title) return row("l-" + i, [...(l.audio ? [speaker("la-" + i, l.audio, l.text)] : []), text("lt-" + i, l.text, { style: "h3", bold: true, flex: 1 })], { gap: 12 });
      const hints = (f.open || []).includes(i) && l.hints;
      return { type: "Card", key: "l-" + i, variant: l.who ? "outlined" : "filled", borderRadius: "large", padding: 12, ...(l.hints ? { onTap: { event: "hints", arg: String(i) } } : {}), children: [row("lr-" + i, [
        ...(l.who ? [{ type: "CircleAvatar", key: "lv-" + i, text: l.who.slice(0, 1), labelText: l.who, backgroundColor: l.tone % 2 ? "secondary" : "primary" }] : []),
        col("lc-" + i, [...(l.who ? [text("lw-" + i, l.who, { style: "label", bold: true, color: "primary" })] : []), text("lt-" + i, l.text, { style: "p", ...(l.who ? {} : { color: "muted" }) }), ...(hints ? [text("lh-" + i, l.hints, { style: "caption", color: "secondary" })] : [])], { flex: 1, gap: 4 }),
        ...(l.audio ? [speaker("la-" + i, l.audio, l.text)] : []),
      ], { gap: 12 })] };
    }),
    big("story-go", f.items.length ? "Responder las preguntas" : "Terminar el cuento", { event: "storyQuiz" }),
  ]);
}

/* ---------- ejercicios ---------- */
const STATUS = { good: ["check", "¡Muy bien!"], bad: ["close", "Casi. La respuesta es:"] };

export function quizView(f) {
  const item = f.items[f.queue[0]], checked = f.phase === "checked";
  const top = row("q-top", [
    { type: "LinearProgressIndicator", key: "q-bar", value: f.passed / f.total, flex: 1, labelText: `${f.passed} de ${f.total}` },
    text("q-n", `${f.passed}/${f.total}`, { style: "label", color: "muted" }),
  ], { gap: 12, fill: true });
  const ask = [text("q-lead", item.lead, { style: "h4", bold: true })];
  if (item.sub && item.kind === "choice") ask.push(text("q-sub", item.sub, { style: "p", color: "muted" }));
  if (item.q || item.audio) ask.push({ type: "Card", key: "q-card", variant: "filled", background: "surfaceVariant", borderRadius: "large", padding: 16, children: [row("q-row", [
    ...(item.audio ? [speaker("q-play", item.audio, item.listen ? "Ejercicio" : item.q)] : []),
    ...(item.slow ? [{ type: "Button", key: "q-slow", variant: "secondary", labelText: "Lento", onPressed: hear(item.slow, "Ejercicio, lento") }] : []),
    text("q-text", item.q || "Toca para escuchar", { style: "h4", bold: true, flex: 1 }),
  ], { gap: 12 })] });

  const body = item.kind === "choice" ? choiceBody(f, item, checked) : item.kind === "bank" ? bankBody(f, item, checked) : matchBody(f, item);
  const end = checked ? [resultCard(f, item), big("q-next", "Continuar", { event: "next" })] : [
    ...(item.kind === "match" ? [] : [big("q-check", "Comprobar", { event: "check" })]),
    ...(item.listen ? [{ type: "TextButton", key: "q-mute", labelText: "No puedo escuchar ahora", onPressed: { event: "mute" } }] : []),
  ];
  return list("quiz-" + f.step, [top, ...ask, ...body, ...end], { gap: 16 });
}

const choiceBody = (f, item, checked) => [col("q-opts", item.options.map((o, i) => {
  const right = checked && i === item.ok, wrong = checked && f.sel === i && !right, on = f.sel === i;
  return { type: "Card", key: "o-" + i, variant: "outlined", borderRadius: "large", padding: 16, fill: true,
    ...(on || right ? { background: "primaryContainer" } : {}),
    border: { width: on || right || wrong ? 2 : 1, ...(wrong ? { color: "error" } : on || right ? { color: "primary" } : {}) },
    ...(checked ? {} : { onTap: { event: "pick", arg: String(i) } }),
    children: [row("or-" + i, [text("ot-" + i, o.t, { style: "p", bold: true, flex: 1 }), ...(right ? [{ type: "Icon", key: "oi-" + i, name: "check", color: "primary" }] : wrong ? [{ type: "Icon", key: "oi-" + i, name: "close", color: "error" }] : o.a ? [speaker("oa-" + i, o.a, o.t)] : [])], { gap: 12 })] };
}), { gap: 12, fill: true })];

const word = (key, label, event, arg, off) => ({ type: "Card", key, variant: "outlined", borderRadius: "medium", padding: { x: 16, y: 12 }, ...(off ? { opacity: 0.25 } : event ? { onTap: { event, arg } } : {}), children: [text(key + "t", label, { style: "p", bold: true })] });

function bankBody(f, item, checked) {
  return [
    { type: "Card", key: "q-line", variant: "outlined", borderRadius: "large", padding: 12, minHeight: 80, fill: true, children: [f.built.length
      ? { type: "Row", key: "q-built", wrap: true, gap: 8, children: f.built.map((w, i) => word("b-" + i, item.words[w], checked ? null : "drop", String(i))) }
      : text("q-hint", "Toca las palabras en orden", { style: "p", color: "muted" })] },
    { type: "Row", key: "q-bank", wrap: true, gap: 8, children: item.words.map((w, i) => word("w-" + i, w, checked ? null : "add", String(i), f.built.includes(i))) },
  ];
}

function matchBody(f, item) {
  const side = (name, order, at) => col("m-" + name, order.map((p) => {
    const id = name + p, done = f.matched.includes(p), on = f.half === id;
    return { type: "Card", key: "m-" + id, variant: "outlined", borderRadius: "large", padding: 16, fill: true, ...(on ? { background: "primaryContainer", border: { width: 2, color: "primary" } } : {}),
      ...(done ? { opacity: 0.25 } : { onTap: { event: "pair", arg: id } }), children: [text("mt-" + id, item.pairs[p][at], { style: "p", bold: true, textAlign: "center" })] };
  }), { flex: 1, gap: 12 });
  const picked = f.half && f.half[0] === "L" ? item.pairs[+f.half.slice(1)] : null;
  return [
    ...(picked && picked[2] ? [row("m-hear", [speaker("m-play", picked[2], picked[0]), text("m-word", "Escuchar «" + picked[0] + "»", { style: "caption", color: "muted" })], { gap: 8 })] : []),
    { type: "Row", key: "m-cols", gap: 12, fill: true, crossAxisAlignment: "start", children: [side("L", item.left, 0), side("R", item.right, 1)] },
  ];
}

function resultCard(f, item) {
  const [icon, title] = STATUS[f.ok ? "good" : "bad"];
  const extra = !f.ok ? item.sol : item.kind === "bank" && item.sub ? item.sub : "";
  return { type: "Card", key: "q-res", variant: "filled", background: f.ok ? "primaryContainer" : "surfaceVariant", borderRadius: "large", padding: 16, animate: { duration: 200 }, ...(f.ok ? {} : { border: { width: 2, color: "error" } }), children: [
    row("q-res-r", [{ type: "Icon", key: "q-res-i", name: icon, color: f.ok ? "primary" : "error" }, col("q-res-c", [text("q-res-t", title, { style: "h5", bold: true }), ...(extra ? [text("q-res-s", extra, { style: "p" })] : [])], { flex: 1, gap: 4 })], { gap: 12 }),
  ] };
}

/* ---------- final ---------- */
export function doneView(f) {
  const pct = f.total ? Math.round((f.right / f.total) * 100) : 100;
  const tile = (key, value, label) => ({ type: "Card", key, variant: "filled", background: "surfaceVariant", borderRadius: "large", padding: 16, flex: 1, children: [col(key + "c", [text(key + "v", value, { style: "h3", bold: true, color: "primary" }), text(key + "l", label, { style: "caption", color: "muted" })], { crossAxisAlignment: "center" })] });
  return list("done", [
    col("d-top", [text("d-e", pct === 100 ? "🏆" : "🎉", { style: "hero" }), text("d-t", pct === 100 ? "¡Sin un solo error!" : "¡Terminaste!", { style: "h2", bold: true, textAlign: "center" }), text("d-s", f.title, { style: "p", color: "muted", textAlign: "center" })], { crossAxisAlignment: "center", gap: 8, padding: { y: 24 } }),
    row("d-tiles", [...(f.saved && f.xp ? [tile("d-x", "⚡ " + f.xp, "EXP ganada")] : []), ...(f.total ? [tile("d-p", pct + "%", "a la primera")] : [])], { gap: 12, fill: true }),
    ...(f.saved ? [] : [{ type: "MaterialBanner", key: "d-warn", role: "warning", text: "No se pudo guardar tu avance en Duolingo.", action: { label: "Reintentar", onTap: { event: "retrySave" } } }]),
    big("d-go", "Seguir en el camino", { event: "back" }),
  ], { gap: 16 });
}
