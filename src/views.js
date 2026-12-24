// Las pantallas como árboles de nodos de Kino. Puras: leen el frame y lo guardado, no piden nada a la red.
// Cómo dibuja Kino (visto en su código): la tarjeta "filled" es gris propio de Kino, el color del tema es background "surface";
// una Image con aspect no llena un Stack, con height y sin aspect sí; el Stack mide lo que su hijo sin positioned.
import { ART } from "./art.js";
import { COURSES, courseByKey, savedSection, savedStats } from "./api.js";

export const UNITS_PER_PAGE = 4; // Kino admite 600 nodos por pantalla
const NAMES = { skill: "Lección", story: "Cuento", chest: "Cofre", duo_radio: "Radio", practice: "Práctica", unit_review: "Repaso" };
const STAGES = { INTRO: "Primeros pasos", A1: "Lo básico", A2: "El día a día", B1: "Conversar con confianza", B2: "Hablar con soltura" };
export const nodeName = (n) => n.title || NAMES[n.type] || "Práctica";

const text = (key, value, extra) => ({ type: "Text", key, text: String(value).slice(0, 2000), ...extra });
const col = (key, children, extra) => ({ type: "Column", key, children, ...extra });
const row = (key, children, extra) => ({ type: "Row", key, crossAxisAlignment: "center", children, ...extra });
const list = (key, items, extra) => ({ type: "ListView", key, padding: 16, gap: 16, flex: 1, items, ...extra });
const box = (key, children, extra) => ({ type: "Card", key, background: "surface", borderRadius: "large", padding: 16, children, ...extra });
const frame = (key, children, extra) => ({ type: "Card", key, variant: "outlined", border: { width: 2, color: "surface" }, borderRadius: "large", padding: 16, children, ...extra });
const img = (key, name, size, alt = "", extra) => ({ type: "Image", key, url: ART[name], alt, aspect: "1:1", width: size, height: size, ...extra });
const big = (key, labelText, onPressed, variant = "primary") => ({ type: "Button", key, variant, fill: true, labelText, onPressed });
const heading = (key, value) => text(key, value, { style: "h4", bold: true });
// Una Image ignora onTap sin avisar: el toque va en la fila que la envuelve.
const tapImage = (key, name, label, onTap) => ({ type: "Row", key, borderRadius: "medium", onTap, children: [img(key + "-i", name, 48, label)] });
const say = (key, url, label = "Escuchar", name = "speaker") => tapImage(key, name, label, { event: "say", arg: url });

// Una línea de conversación: lo ajeno a la izquierda, lo propio a la derecha y en verde. "on" la marca como elegida.
const chatRow = (key, mine, who, children, { on, ...extra } = {}) => {
  const tone = mine ? "primaryContainer" : "surface", said = box(key + "-c", children, {
    gap: 4, maxWidth: 240, padding: { x: 16, y: 12 }, background: tone, border: { width: 2, color: on ? "primary" : tone },
    borderRadius: { topStart: mine ? "large" : "small", topEnd: mine ? "small" : "large", bottomStart: "large", bottomEnd: "large" }, ...extra,
  });
  return { type: "Row", key, fill: true, crossAxisAlignment: "start", mainAxisAlignment: mine ? "end" : "start", gap: 8, children: mine ? [said, who] : [who, said] };
};
const face = (key, name, tone, label = name.slice(0, 1)) => ({ type: "CircleAvatar", key, text: label, labelText: name, radius: 20, backgroundColor: tone });

// Barra de progreso gruesa y redonda (la de Kino es una línea fina con su texto encima).
export const bar = (key, part, extra) => ({ type: "Stack", key, height: 16, fill: true, borderRadius: "full", background: "surface", ...extra, children: part ? [
  { type: "Stack", key: key + "-on", background: "primary", borderRadius: "full", animate: { duration: 300 }, positioned: { left: 0, top: 0, bottom: 0, width: Math.max(6, Math.round(part * 100)) + "%" }, children: [] },
] : [] });
const banner = (key, cefr, content, extra) => ({ type: "Stack", key, fill: true, borderRadius: "large", ...extra, children: [
  { type: "Image", key: key + "-bg", url: ART["banner_" + cefr] || ART.banner_A1, alt: "", fit: "cover", height: 96, borderRadius: "large", positioned: { left: 0, right: 0, top: 0, bottom: 0 } },
  content,
] });
const bubble = (key, children, extra) => box(key, children, { flex: 1, borderRadius: { topStart: "small", topEnd: "large", bottomStart: "large", bottomEnd: "large" }, ...extra });

/* ---------- cursos ---------- */
export function coursesView() {
  const all = COURSES.map((c) => ({ c, stats: savedStats(c) })), started = all.filter((x) => x.stats), fresh = all.filter((x) => !x.stats);
  return [list("courses", [
    row("hero", [img("hero-b", "bird", 120), bubble("hero-c", [text("hero-t", started.length ? "¡Qué bueno verte!" : "¡Hola!", { style: "h3", bold: true }), text("hero-s", started.length ? "¿Seguimos donde quedamos?" : "¿Qué idioma quieres aprender?", { style: "p" })], { gap: 4 })], { gap: 8 }),
    ...started.map(({ c, stats }) => box("c-" + c.key, [row("cr-" + c.key, [
      img("cf-" + c.key, "flag_" + c.art, 64, "", { aspect: "4:3", height: 48 }),
      col("cc-" + c.key, [text("cn-" + c.key, c.label, { style: "h4", bold: true }), text("cs-" + c.key, `⚡ ${stats.xp}   🔥 ${stats.streak}`, { style: "p", bold: true, color: "muted" })], { flex: 1, gap: 4 }),
      { type: "Icon", key: "ci-" + c.key, name: "arrow_forward", color: "primary" },
    ], { gap: 16 })], { onTap: { event: "course", arg: c.key } })),
    ...(started.length && fresh.length ? [heading("more", "Empieza otro idioma")] : []),
    { type: "Row", key: "grid", wrap: true, gap: 12, children: fresh.map(({ c }) => frame("c-" + c.key, [
      img("cf-" + c.key, "flag_" + c.art, 80, "", { aspect: "4:3", height: 64, fit: "contain" }), text("cn-" + c.key, c.label, { style: "h5", bold: true, textAlign: "center" }),
    ], { span: { compact: 6, medium: 4, expanded: 3 }, fill: true, crossAxisAlignment: "center", gap: 12, onTap: { event: "course", arg: c.key } })) },
  ])];
}

/* ---------- secciones ---------- */
export function courseView(f) {
  const stat = (key, mark, value, label) => box(key, [row(key + "r", [text(key + "m", mark, { style: "h2" }), col(key + "c", [text(key + "v", value, { style: "h3", bold: true }), text(key + "l", label, { style: "caption", color: "muted" })])], { gap: 12 })], { flex: 1, padding: { x: 16, y: 12 } });
  const seen = {};
  return [list("sections", [
    row("stats", [stat("st-x", "⚡", f.stats.xp, "EXP total"), stat("st-r", "🔥", f.stats.streak, f.stats.streak === 1 ? "día seguido" : "días seguidos")], { gap: 12, fill: true }),
    ...(f.tips ? [box("tips", [row("tips-r", [img("tips-i", "tip", 48), col("tips-c", [text("tips-t", "Consejos de gramática", { style: "h5", bold: true }), text("tips-s", "Reglas cortas con ejemplos", { style: "caption", color: "muted" })], { flex: 1 }), { type: "Icon", key: "tips-a", name: "arrow_forward", color: "muted" }], { gap: 16 })], { padding: { x: 16, y: 12 }, onTap: { event: "tips" } })] : []),
    ...f.sections.map((s, i) => {
      const n = (seen[s.cefr] = (seen[s.cefr] || 0) + 1);
      return banner("s-" + s.index, s.cefr, col("sc-" + s.index, [
        text("sk-" + s.index, `SECCIÓN ${i + 1}${s.cefr === "INTRO" ? "" : " · NIVEL " + s.cefr}`, { style: "label", bold: true, opacity: 0.85 }),
        text("st-" + s.index, (STAGES[s.cefr] || "Sigue avanzando") + (n > 1 ? " " + n : ""), { style: "h3", bold: true }),
        row("sp-" + s.index, [
          { type: "Stack", key: "sb-" + s.index, height: 16, flex: 1, borderRadius: "full", children: [
            { type: "Stack", key: "sb1-" + s.index, background: "surface", opacity: 0.45, borderRadius: "full", positioned: { left: 0, right: 0, top: 0, bottom: 0 }, children: [] },
            ...(s.done ? [{ type: "Stack", key: "sb2-" + s.index, background: "warning", borderRadius: "full", positioned: { left: 0, top: 0, bottom: 0, width: Math.max(6, Math.round((s.done / s.total) * 100)) + "%" }, children: [] }] : []),
          ] },
          text("su-" + s.index, `${s.done}/${s.total}`, { style: "label", bold: true }),
        ], { gap: 12, fill: true }),
      ], { fill: true, padding: 16, gap: 8 }), { onTap: { event: "section", arg: String(s.index) } });
    }),
  ])];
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
  if (!section) return [{ type: "errorState", key: "path-none", title: "No se pudo mostrar esta sección", text: "Vuelve atrás y ábrela de nuevo." }];
  const first = f.page * UNITS_PER_PAGE, items = [];
  if (f.page > 0) items.push(big("prev", "Unidades anteriores", { event: "page", arg: String(f.page - 1) }, "secondary"));
  section.units.slice(first, first + UNITS_PER_PAGE).forEach((u, k) => {
    const ui = first + k, allDone = u.nodes.every(isDone);
    items.push(banner("u-" + ui, f.cefr, row("ur-" + ui, [
      col("uc-" + ui, [text("uk-" + ui, `UNIDAD ${u.number}`, { style: "label", bold: true, opacity: 0.85 }), text("ut-" + ui, u.objective || "Practica lo aprendido", { style: "h4", bold: true })], { flex: 1, gap: 4 }),
      ...(u.guide ? [tapImage("ug-" + ui, "guide", "Guía de la unidad", { event: "guide", arg: String(ui) })] : []),
    ], { fill: true, padding: 16, gap: 12 })));
    u.nodes.forEach((n, ni) => {
      const key = `n-${ui}-${ni}`, left = BEND[ni % BEND.length], done = isDone(n), active = n.state === "active" && !done, art = ART[n.type] ? n.type : "practice";
      // La mascota acompaña en el hueco que deja la curva, una vez por unidad.
      const gap = (side, flex) => (ni === 2 && side === "a" ? row(key + side, [img(key + "m", allDone ? "bird_happy" : "bird", 96)], { flex, mainAxisAlignment: "center" }) : { type: "Spacer", key: key + side, flex });
      items.push({ type: "Row", key, fill: true, crossAxisAlignment: "center", children: [
        gap("a", left),
        col(key + "c", [
          ...(active ? [frame(key + "s", [text(key + "st", n.done ? "SIGUE" : "EMPIEZA", { style: "label", bold: true, color: "primary" })], { padding: { x: 12, y: 8 }, borderRadius: "medium" })] : []),
          img(key + "i", done ? "done" : art + (active ? "_on" : "_off"), active ? 96 : 80, nodeName(n) + (isOpen(n) ? "" : ", bloqueado")),
          text(key + "t", nodeName(n) + (n.total > 1 && isOpen(n) ? ` ${Math.min(n.done, n.total)}/${n.total}` : ""), { style: "caption", bold: isOpen(n), textAlign: "center", maxLines: 2, maxWidth: 120, ...(isOpen(n) ? {} : { color: "muted" }) }),
        ], { crossAxisAlignment: "center", gap: 4, onTap: { event: "level", arg: `${ui}:${ni}` } }),
        gap("b", 12 - left),
      ] });
    });
  });
  if (first + UNITS_PER_PAGE < section.units.length) items.push(big("next-page", "Unidades siguientes", { event: "page", arg: String(f.page + 1) }, "secondary"));
  return [list("path-" + f.index + "-" + f.page, items, { gap: 12 })];
}

/* ---------- guía y consejos ---------- */
export function guideView(f) {
  return [list("guide", [
    row("g-top", [img("g-b", "bird", 96), bubble("g-c", [text("g-t", f.objective || "Guía de la unidad", { style: "h4", bold: true }), text("g-s", "Toca una frase para oírla", { style: "caption", color: "muted" })], { gap: 4 })], { gap: 8 }),
    ...f.items.map((x, i) => x.head ? text("gh-" + i, x.text, { style: "label", bold: true, color: "primary", padding: { top: 8 } })
      : frame("g-" + i, [row("gr-" + i, [
        ...(x.audio ? [img("ga-" + i, "speaker", 40)] : []),
        col("gc-" + i, [text("gx-" + i, x.text, { style: x.sub ? "h5" : "p", bold: !!x.sub }), ...(x.sub ? [text("gs-" + i, x.sub, { style: "p", color: "muted" })] : [])], { flex: 1 }),
      ], { gap: 16 })], { padding: { x: 16, y: 12 }, ...(x.audio ? { onTap: { event: "say", arg: x.audio } } : {}) })),
  ], { gap: 12 })];
}

export function tipsView(f) {
  const turn = (key, label, page) => big(key, label, { event: "tipsPage", arg: String(page) }, "secondary");
  return [list("tips-" + f.page, [
    ...(f.items.length ? [] : [{ type: "emptyState", key: "t-none", icon: "magic", title: "No hay consejos en esta parte", text: "Mira los siguientes." }]),
    ...f.items.map((t, i) => box("t-" + i, [
      row("tr-" + i, [img("te-" + i, "tip", 40), text("tx-" + i, t.rule, { style: "p", bold: true, flex: 1 })], { gap: 12 }),
      ...(t.examples.length ? [{ type: "Divider", key: "td-" + i }] : []),
      ...t.examples.slice(0, 6).map((x, k) => text(`ts-${i}-${k}`, x, { style: "p", color: "muted" })),
    ], { gap: 12 })),
    ...(f.more ? [turn("t-next", "Más consejos", f.page + 1)] : []),
    ...(f.page ? [turn("t-prev", "Anteriores", f.page - 1)] : []),
  ])];
}

/* ---------- cuento ---------- */
const TONES = ["primary", "warning", "secondary", "error"];
export function storyView(f) {
  return [list("story", f.lines.map((l, i) => {
    const press = l.audio || l.hints ? { onTap: { event: "line", arg: String(i) } } : {}, voice = l.audio ? [img("la-" + i, "voice", 24)] : [], on = f.line === i;
    if (l.title) return row("l-" + i, [img("lb-" + i, "bird", 96), bubble("lc-" + i, [row("lr-" + i, [text("lt-" + i, l.text, { style: "h4", bold: true, flex: 1 }), ...voice], { gap: 8 }), text("lh-" + i, "Toca cada línea para oírla y ver qué significa", { style: "caption", color: "muted" })], { gap: 8, ...press })], { gap: 8 });
    if (!l.who) return row("l-" + i, [...voice, text("lt-" + i, l.text, { style: "p", color: "muted", textAlign: "center", flex: 1 })], { gap: 12, padding: { x: 16, y: 8 }, ...press });
    // El primero que habla va a la izquierda y el segundo a la derecha; si hay más personajes, se alternan.
    return chatRow("l-" + i, l.tone % 2 === 1, face("lv-" + i, l.who, TONES[l.tone % TONES.length]), [
      text("lw-" + i, l.who, { style: "caption", bold: true, color: "muted" }), row("lr-" + i, [...voice, text("lt-" + i, l.text, { style: "p", bold: true })], { gap: 8 }),
      ...(on && l.hints ? [text("lh-" + i, l.hints, { style: "caption" })] : []),
    ], { on, ...press });
  }), { gap: 12 }), foot("s", [big("story-go", f.items.length ? "Responder las preguntas" : "Terminar el cuento", { event: "storyQuiz" })])];
}

/* ---------- ejercicios ---------- */
const foot = (key, children, extra) => col(key + "-foot", children, { fill: true, padding: 16, gap: 12, ...extra });

export const quizTitle = (f) => row("q-top", [bar("q-bar", f.passed / f.total, { flex: 1 }), text("q-n", `${f.passed}/${f.total}`, { style: "label", bold: true, color: "muted" })], { gap: 12, fill: true, padding: { end: 16 } });

export function quizView(f) {
  const item = f.items[f.queue[0]], checked = f.phase === "checked", long = (item.q || "").length > 90 || (item.q || "").includes("\n");
  if (item.kind === "air") return airView(f, item);
  const ask = [text("q-lead", item.lead, { style: "h3", bold: true })];
  if (item.sub && item.kind === "choice") ask.push(text("q-sub", item.sub, { style: "p", color: "muted" }));
  // Lo elegido se escribe en el hueco de la oración o de tu burbuja.
  const picked = item.kind === "choice" && f.sel != null ? item.options[f.sel].t : null, filled = (t) => (picked ? t.replace("____", picked) : t);
  if (item.chat) ask.push(...item.chat.map((l, i) => {
    const mine = l.t.includes("____"), empty = l.t.trim() === "____" && !picked;
    return chatRow("d-" + i, mine, mine ? face("df-" + i, "Tú", "warning", "Tú") : img("df-" + i, "bird", 48), [
      row("dr-" + i, [...(l.a && !mine ? [img("da-" + i, "voice", 24)] : []), text("dt-" + i, empty ? "Elige tu respuesta abajo" : filled(l.t), { style: "p", bold: !empty })], { gap: 8 }),
    ], { on: mine, ...(l.a && !mine ? { onTap: { event: "say", arg: l.a } } : {}) });
  }));
  if (item.q || item.audio) {
    const content = row("q-row", [
      ...(item.audio ? [say("q-play", item.audio)] : []), ...(item.slow ? [say("q-slow", item.slow, "Escuchar lento", "slow")] : []),
      ...(item.q ? [text("q-text", filled(item.q), { style: long ? "p" : "h4", bold: true, flex: 1 })] : []),
    ], { gap: 12 });
    ask.push(long ? box("q-card", [content]) : row("q-who", [img("q-bird", checked && f.ok ? "bird_happy" : "bird", 96), bubble("q-card", [content])], { gap: 8 }));
  }
  const body = item.kind === "choice" ? choiceBody(f, item, checked) : item.kind === "bank" ? bankBody(f, item, checked) : matchBody(f, item);
  return [list("quiz-" + f.step, [...ask, ...body]), checked ? resultFoot(f, item) : foot("q", [
    ...(item.listen ? [{ type: "TextButton", key: "q-mute", fill: true, labelText: "No puedo escuchar ahora", onPressed: { event: "mute" } }] : []),
    ...(item.kind === "match" ? [] : [big("q-check", "Comprobar", { event: "check" }, item.kind === "choice" ? (f.sel == null ? "secondary" : "primary") : f.built.length ? "primary" : "secondary")]),
  ])];
}

// Un tramo del programa de radio: se oye y se sigue.
function airView(f, item) {
  return [list("quiz-" + f.step, [
    col("air", [img("air-i", "radio", 160), text("air-t", item.lead, { style: "h2", bold: true, textAlign: "center" }), text("air-s", f.title, { style: "p", color: "muted", textAlign: "center" })], { crossAxisAlignment: "center", fill: true, gap: 12, padding: { top: 32, bottom: 16 } }),
    text("air-n", `Este tramo dura ${item.secs} segundos`, { style: "p", textAlign: "center", fill: true }),
    big("air-go", "Volver a escuchar", { event: "say", arg: item.audio }, "secondary"),
  ]), foot("q", [
    { type: "TextButton", key: "q-mute", fill: true, labelText: "No puedo escuchar ahora", onPressed: { event: "mute" } },
    big("q-next", "Continuar", { event: "next" }),
  ])];
}

const choiceBody = (f, item, checked) => item.options.map((o, i) => {
  const right = checked && i === item.ok, wrong = checked && f.sel === i && !right, on = right || (f.sel === i && !wrong);
  return frame("o-" + i, [row("or-" + i, [
    text("ot-" + i, o.t, { style: "h5", bold: true, flex: 1, ...(right ? { color: "primary" } : wrong ? { color: "error" } : {}) }),
    ...(right ? [{ type: "Icon", key: "oi-" + i, name: "check", color: "primary" }] : wrong ? [{ type: "Icon", key: "oi-" + i, name: "close", color: "error" }] : o.a ? [img("oa-" + i, "voice", 24)] : []),
  ], { gap: 12 })], { ...(on ? { background: "primaryContainer" } : {}), border: { width: 2, color: wrong ? "error" : on ? "primary" : "surface" }, onTap: { event: checked ? "sayOption" : "pick", arg: String(i) } });
});

const word = (key, label, action, off) => frame(key, [text(key + "t", label, { style: "p", bold: true })], { padding: { x: 16, y: 12 }, borderRadius: "medium", ...(off ? { opacity: 0.2 } : action ? { onTap: action } : {}) });

// Kino acomoda "wrap" en una cuadrícula de 12 columnas y separa las palabras: aquí se arman las líneas con el ancho estimado de cada una.
// shortcut: ancho por letra aproximado (9 dp; 17 en chino, japonés y coreano); si Kino agrega filas que fluyen, usarlas.
export function lines(words, room) {
  const out = [];
  let used = Infinity;
  words.forEach((w, i) => {
    const width = 36 + [...w].reduce((n, c) => n + (c > "\u2e80" ? 17 : 9), 0);
    if (used + 8 + width > room) { out.push([i]); used = width; } else { out[out.length - 1].push(i); used += 8 + width; }
  });
  return out;
}
const flow = (key, words, room, draw) => col(key, lines(words, room).map((line, k) => row(key + k, line.map(draw), { gap: 8 })), { gap: 8, fill: true });

function bankBody(f, item, checked) {
  return [
    frame("q-line", [f.built.length
      ? flow("q-built", f.built.map((w) => item.words[w]), 296, (i) => word("b-" + i, item.words[f.built[i]], checked ? null : { event: "drop", arg: String(i) }))
      : text("q-hint", "Toca las palabras para responder", { style: "p", color: "muted", fill: true })], { fill: true, minHeight: 96, padding: 12, ...(checked ? { border: { width: 2, color: f.ok ? "primary" : "error" } } : {}) }),
    flow("q-bank", item.words, 328, (i) => word("w-" + i, item.words[i], checked ? null : { event: "add", arg: String(i) }, f.built.includes(i))),
  ];
}

function matchBody(f, item) {
  const side = (name, order, at) => col("m-" + name, order.map((p) => {
    const id = name + p, done = f.matched.includes(p), on = f.half === id;
    return frame("m-" + id, [text("mt-" + id, item.pairs[p][at], { style: "p", bold: true, textAlign: "center", fill: true })], { fill: true, ...(on ? { background: "primaryContainer", border: { width: 2, color: "primary" } } : {}), ...(done ? { opacity: 0.2 } : { onTap: { event: "pair", arg: id } }) });
  }), { flex: 1, gap: 12 });
  return [{ type: "Row", key: "m-cols", gap: 12, fill: true, crossAxisAlignment: "start", children: [side("L", item.left, 0), side("R", item.right, 1)] }];
}

function resultFoot(f, item) {
  const extra = !f.ok ? "Respuesta: " + item.sol : item.kind === "bank" && item.sub ? item.sub : "", tone = f.ok ? "primary" : "error";
  return foot("q", [
    row("q-res", [{ type: "Icon", key: "q-res-i", name: f.ok ? "check" : "close", color: tone }, text("q-res-t", f.ok ? "¡Muy bien!" : "Incorrecto", { style: "h4", bold: true, color: tone })], { gap: 12 }),
    ...(extra ? [text("q-res-s", extra, { style: "p", bold: true })] : []),
    big("q-next", "Continuar", { event: "next" }),
  ], { background: f.ok ? "primaryContainer" : "surface" });
}

/* ---------- final ---------- */
export function doneView(f) {
  const pct = f.total ? Math.round((f.right / f.total) * 100) : 100;
  const tile = (key, value, label, color) => frame(key, [text(key + "v", value, { style: "h2", bold: true, color }), text(key + "l", label, { style: "caption", color: "muted" })], { flex: 1, crossAxisAlignment: "center", gap: 4, border: { width: 2, color } });
  return [list("done", [
    col("d-top", [img("d-b", "bird_happy", 200), text("d-t", f.total && pct === 100 ? "¡Sin un solo error!" : "¡Lo lograste!", { style: "h2", bold: true, textAlign: "center" }), text("d-s", "Terminaste: " + f.title, { style: "p", color: "muted", textAlign: "center" })], { crossAxisAlignment: "center", fill: true, gap: 8, padding: { top: 24, bottom: 16 } }),
    row("d-tiles", [...(f.saved && f.xp ? [tile("d-x", "+" + f.xp, "EXP", "warning")] : []), ...(f.total ? [tile("d-p", pct + "%", "a la primera", "primary")] : [])], { gap: 12, fill: true }),
    ...(f.saved ? [] : [{ type: "MaterialBanner", key: "d-warn", role: "warning", text: "No se pudo guardar tu avance en Duolingo.", action: { label: "Reintentar", onTap: { event: "retrySave" } } }]),
  ]), foot("d", [big("d-go", "Continuar", { event: "back" })])];
}
