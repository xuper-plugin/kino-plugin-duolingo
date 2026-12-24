// screen dibuja el frame de arriba de state.nav; screenEvent lo cambia. El estado admite 64 KB: lo pesado (secciones, sesión) va en kino.storage.
import { courseByKey, overview, savedSection, loadSection, startSession, envelope, finishSession, radio, finishRadio, openChest, guide, story, finishStory, tips, pending } from "./api.js";
import { fromChallenge, fromStory, fromRadio, fromGuide, isRight } from "./quiz.js";
import { coursesView, courseView, pathView, guideView, storyView, tipsView, quizView, quizTitle, doneView, currentPage, nodeName, isDone, isOpen } from "./views.js";

const VIEWS = { courses: coursesView, course: courseView, path: pathView, guide: guideView, tips: tipsView, story: storyView, quiz: quizView, done: doneView };
const stack = (state) => (Array.isArray(state.nav) && state.nav.length ? state.nav : [{ v: "courses", title: "Kinolingo" }]);

export async function screen({ state = {} } = {}) {
  const nav = stack(state), f = nav[nav.length - 1], root = nav.length === 1, quiz = f.v === "quiz";
  return {
    type: "Scaffold", key: "root",
    ...(root ? {} : { onBack: { event: quiz ? "leave" : "back" } }),
    appBar: {
      type: "AppBar", key: "bar", mergeWithKinoBar: true, dense: true, divider: false, backgroundColor: "onPrimary", /* onAccent del tema = su fondo: la cabecera se funde con la pantalla */ title: quiz ? quizTitle(f) : f.title,
      leading: root ? { type: "IconButton", key: "lead", icon: "close", labelText: "Cerrar", onPressed: { go: { close: true } } }
        : { type: "IconButton", key: "lead", icon: quiz ? "close" : "arrow_back", labelText: quiz ? "Salir de la lección" : "Atrás", onPressed: { event: quiz ? "leave" : "back" } },
    },
    body: { type: "Column", key: "body", fill: true, children: [...(VIEWS[f.v] || coursesView)(f), { type: "video", key: "voice", source: state.say ? { ref: state.say } : null, width: 16, height: 16, opacity: 0 }] },
    ...(state.then ? { every: { ms: 1500, event: "then" } } : {}),
  };
}

// La voz: el reproductor incrustado de Kino suena al cambiarle la fuente. El #n hace sonar de nuevo la misma palabra.
// "then" es lo que suena después (el efecto de acierto y luego la frase): Kino no avisa cuando termina un audio, así que va por tiempo.
const voice = (url, then) => ({ say: url ? `${url}#${Date.now()}` : null, then: then || null });

// Vibración: solo en los Kino que la dan a los plugins (después de 1.1.1); en los demás no pasa nada.
const BUZZ = { tap: 20, ok: [25, 70, 25], bad: 160, done: [30, 70, 30, 70, 120] };
const buzz = (kind) => { if (kino.haptics && kino.haptics.vibrate) kino.haptics.vibrate(BUZZ[kind]).catch(() => {}); };

const quizFrame = (title, items, extra) => ({ v: "quiz", title, items, queue: items.map((_, i) => i), total: items.length, passed: 0, results: {}, step: 0, start: Date.now(), ...clean(), ...extra });
const clean = () => ({ phase: "ask", sel: null, built: [], matched: [], half: null, missed: false, ok: false });

export async function screenEvent({ name, arg, value, state = {} } = {}) {
  const nav = stack(state).slice(), f = { ...nav[nav.length - 1] }, v = String(arg ?? value ?? "");
  const answer = (extra) => ({ state: { nav }, ...extra });
  const save = (extra) => { nav[nav.length - 1] = f; return answer(extra); };
  const push = (frame) => { nav.push(frame); return heard(frame, answer()); };
  if (name !== "then" && name !== "check") buzz("tap"); // "then" es un temporizador; "check" vibra según el resultado
  try {
    switch (name) {
      case "then": return state.then ? { state: voice(state.then) } : null;
      case "say": return { state: voice(v) };
      case "back": case "quit": if (nav.length > 1) nav.pop(); await refresh(nav); return { state: { nav, ...voice(null) } };
      case "leave": return { dialog: { title: "¿Salir de la lección?", body: "Si sales ahora, pierdes el avance de esta lección.", buttons: [{ label: "Seguir aquí", variant: "primary" }, { label: "Salir", event: "quit", variant: "text" }] } };
      case "course": { const c = courseByKey(v); return push({ v: "course", key: c.key, title: c.label, ...(await overview(c)) }); }
      case "section": {
        const c = courseByKey(f.key), index = Number(v), at = f.sections.findIndex((s) => s.index === index);
        const section = await loadSection(c, index);
        return push({ v: "path", key: c.key, index, cefr: f.sections[at].cefr, title: `Sección ${at + 1}`, page: currentPage(section) });
      }
      case "page": f.page = Number(v); return save();
      case "guide": { const u = unitOf(f, Number(v)); return push({ v: "guide", title: `Guía de la unidad ${u.number}`, objective: u.objective, items: await guide(u.guide) }); }
      case "tips": return push({ v: "tips", key: f.key, title: "Consejos de gramática", page: 0, ...(await tips(courseByKey(f.key), 0)) });
      case "tipsPage": Object.assign(f, { page: Number(v) }, await tips(courseByKey(f.key), Number(v))); return save();
      case "level": case "force": return await openNode(f, v, name === "force", push);

      case "line": f.line = Number(v); return speak(save(), f.lines[f.line].audio);
      case "storyQuiz": {
        if (!f.items.length) { nav.pop(); return push(await finish({ ...f, results: {} })); }
        nav.pop(); return push(quizFrame(f.title, f.items, { kind: "story", at: f.at, start: f.start }));
      }

      case "pick": f.sel = Number(v); return speak(save(), f.items[f.queue[0]].options[f.sel].a);
      case "sayOption": return { state: voice(f.items[f.queue[0]].options[Number(v)].a) };
      case "add": if (!f.built.includes(Number(v))) f.built = [...f.built, Number(v)]; return speak(save(), f.items[f.queue[0]].voices[Number(v)]);
      case "drop": f.built = f.built.filter((_, i) => i !== Number(v)); return save();
      case "pair": return pair(f, v, save);
      case "check": {
        const item = f.items[f.queue[0]];
        if (item.kind === "choice" ? f.sel == null : !f.built.length) return { toast: "Elige una respuesta primero" };
        f.ok = isRight(item, f); f.phase = "checked"; buzz(f.ok ? "ok" : "bad");
        return speak(save(), f.ok ? "sfx:ok" : "sfx:bad", item.kind === "choice" ? item.options[item.ok].a || item.audio : item.audio);
      }
      case "next": {
        const i = f.queue[0], rest = f.queue.slice(1);
        if (f.items[i].kind === "air") f.ok = true;
        else if (f.results[i] === undefined) f.results = { ...f.results, [i]: f.ok };
        if (f.ok) f.passed++; else rest.push(i); // lo que se falla vuelve al final
        return await advance(f, rest, nav, save, answer);
      }
      case "mute": { // sin audio: se quitan los ejercicios de escucha que falten
        const rest = f.queue.filter((i) => !f.items[i].listen);
        f.total -= f.queue.length - rest.length;
        return await advance(f, rest, nav, save, answer);
      }
      case "retrySave": { const again = await finish(f.redo); if (!again.saved) return { toast: "Todavía no se pudo guardar. Revisa tu conexión." }; nav[nav.length - 1] = again; return answer(); }
      default: return null;
    }
  } catch (e) {
    kino.log.warn(`${name}: ${(e && e.message) || e}`);
    return { toast: { text: (e && e.userMessage) || "Algo falló. Revisa tu conexión e intenta de nuevo.", role: "error" } };
  }
}

const speak = (out, url, then) => { if (url) Object.assign(out.state, voice(url, then)); return out; };
// Al llegar a un ejercicio con audio suena solo; al cambiar de pantalla se corta lo que sonaba.
const heard = (f, out) => { if (f.v === "done") buzz("done"); Object.assign(out.state, voice(f.v === "quiz" ? f.items[f.queue[0]].audio : f.v === "done" ? "sfx:done" : null)); return out; };
const unitOf = (f, ui) => savedSection(courseByKey(f.key), f.index).units[ui];

// Al volver al curso se refrescan EXP, racha y unidades completas; si falla, queda lo que ya se veía.
async function refresh(nav) {
  const f = nav[nav.length - 1];
  if (f.v === "course") try { nav[nav.length - 1] = { ...f, ...(await overview(courseByKey(f.key))) }; } catch (e) { kino.log.warn("refresh: " + e.message); }
}

async function openNode(f, v, force, push) {
  const [ui, ni] = v.split(":").map(Number), course = courseByKey(f.key), unit = unitOf(f, ui), node = unit.nodes[ni], title = nodeName(node);
  if (node.type === "chest") {
    if (isDone(node)) return { toast: "Ya abriste este cofre" };
    if (node.state !== "active") return { toast: "Este cofre se abre cuando llegues a él" };
    await openChest(course, node);
    buzz("done");
    await loadSection(course, f.index);
    return { state: { chest: node.id, ...voice("sfx:chest") }, toast: { text: "¡Cofre abierto! Tu camino sigue.", role: "success" } };
  }
  if (!isOpen(node) && !force) return { dialog: { title, body: "Todavía no llegas a este nivel. Puedes practicarlo de una vez, pero no quedará marcado como hecho en tu camino.", buttons: [{ label: "Practicar ya", event: "force", arg: v, variant: "primary" }, { label: "Cerrar", variant: "text" }] } };
  const at = { key: f.key, index: f.index, ui, ni };
  if (node.type === "story") {
    const raw = await story(course, node.story), items = fromStory(raw);
    return push({ v: "story", title, at, start: Date.now(), kind: "story", items, lines: storyLines(raw, course) });
  }
  if (node.type === "duo_radio") {
    let items = fromRadio(await radio(course, node));
    if (!items.length && unit.guide) items = fromGuide(await guide(unit.guide));
    return items.length ? push(quizFrame(title, items, { kind: "listen", at })) : { toast: "Esta unidad no trae audios para practicar." };
  }
  const session = await startSession(course, unit, node);
  const items = session.challenges.map(fromChallenge).filter(Boolean);
  if (!items.length) return { toast: "Este nivel no trae ejercicios que se puedan hacer aquí." };
  pending.set(envelope(session));
  return push(quizFrame(title, items, { kind: "lesson", at, sid: session.id }));
}

function storyLines(raw, course) {
  const tones = {};
  return raw.elements.filter((e) => e.type === "LINE" && e.line && e.line.content && e.line.content.text).map(({ line }) => {
    const c = line.content, names = line.characterNameMap || {}, who = line.type === "CHARACTER" ? names[course.from] || names[course.learning] || names.en || "" : "";
    if (who && !(who in tones)) tones[who] = Object.keys(tones).length;
    const words = (c.hintMap || []).map((h) => `${c.text.slice(h.rangeFrom, h.rangeTo + 1)} = ${(c.hints || [])[h.hintIndex]}`).filter((x) => !x.endsWith("undefined"));
    return { text: c.text, title: line.type === "TITLE", who, tone: tones[who] || 0, audio: (c.audio && c.audio.url) || null, hints: line.type === "CHARACTER" && words.length ? words.join(" · ").slice(0, 600) : null };
  });
}

function pair(f, id, save) {
  const item = f.items[f.queue[0]];
  const sound = (out) => (id[0] === "L" ? speak(out, item.pairs[Number(id.slice(1))][2]) : out);
  if (!f.half || f.half[0] === id[0]) { f.half = f.half === id ? null : id; return sound(save()); }
  const a = Number(f.half.slice(1)), b = Number(id.slice(1));
  f.half = null;
  if (a !== b) { f.missed = true; buzz("bad"); return save({ toast: "Esas dos no van juntas" }); }
  f.matched = [...f.matched, a];
  if (f.matched.length === item.pairs.length) { f.ok = true; f.phase = "checked"; if (f.missed) f.results = { ...f.results, [f.queue[0]]: false }; buzz("ok"); return speak(save(), "sfx:ok"); }
  return sound(save());
}

async function advance(f, rest, nav, save, answer) {
  if (rest.length) { Object.assign(f, clean(), { queue: rest, step: f.step + 1 }); return heard(f, save()); }
  nav[nav.length - 1] = await finish(f);
  return heard(nav[nav.length - 1], answer());
}

// Guarda el resultado en Duolingo y arma la pantalla final. Si no se puede guardar, lo dice y deja reintentar.
async function finish(f) {
  const course = courseByKey(f.at.key), node = savedSection(course, f.at.index).units[f.at.ui].nodes[f.at.ni];
  const results = Object.values(f.results), done = { v: "done", title: f.title, at: f.at, right: results.filter(Boolean).length, total: results.length };
  const redo = { title: f.title, at: f.at, kind: f.kind, start: f.start, sid: f.sid, results: f.results, items: f.items.map((x) => ({ src: x.src })) };
  if ((f.kind === "listen" && node.state !== "active") || (!results.length && f.kind === "lesson")) return { ...done, saved: true, xp: 0 };
  try {
    let xp;
    if (f.kind === "listen") xp = await finishRadio(course, node, f.start);
    else if (f.kind === "story") xp = await finishStory(course, node, done.right, done.total, f.start);
    else {
      const saved = pending.get();
      if (!saved || saved.id !== f.sid) throw new Error("la sesión guardada ya no está");
      const bySource = [];
      f.items.forEach((x, i) => { if (f.results[i] !== undefined) bySource[x.src] = f.results[i]; });
      xp = await finishSession(course, node, saved, bySource, f.start);
    }
    try { await loadSection(course, f.at.index); } catch (e) { kino.log.warn("camino: " + e.message); }
    return { ...done, saved: true, xp };
  } catch (e) {
    kino.log.warn("guardar: " + ((e && e.message) || e));
    return { ...done, saved: false, xp: 0, redo };
  }
}
