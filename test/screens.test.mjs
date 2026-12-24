// Cada pantalla pasa por el mismo validador que usa la app: si Kino fuera a descartar algo, la prueba falla.
import test from "node:test";
import assert from "node:assert/strict";
import { checkScreenTree } from "../sdk/screen.mjs";

const store = new Map();
globalThis.kino = { storage: { get: (k) => store.get(k) ?? null, set: (k, v) => store.set(k, v), remove: (k) => store.delete(k) }, crypto: { uuid: () => "u" }, log: { warn() {} }, error: (code, m, o) => Object.assign(new Error(m), { code, ...o }) };
const { screen, screenEvent } = await import("../src/screen.js");
const { fromChallenge } = await import("../src/quiz.js");

const node = (type, i, extra) => ({ id: "n" + i, type, state: i ? "locked" : "active", done: 0, total: type === "skill" ? 4 : 1, title: type === "story" ? "Un día largo" : null, story: "s", skill: "k", skills: null, crown: 0, meta: {}, ...extra });
const units = Array.from({ length: 60 }, (_, u) => ({ number: u + 1, objective: "Habla de tus planes para el fin de semana", guide: "https://x/g.json", nodes: ["skill", "story", "chest", "duo_radio", "practice", "unit_review", "skill", "skill", "story", "tipo_nuevo", "chest", "skill", "unit_review"].map((t, i) => node(t, u * 20 + i)) }));
store.set("sec:en_es:0", JSON.stringify({ units }));
const audio = "https://d1vq87e9lcf771.cloudfront.net/a/b";
const items = [
  { type: "assist", prompt: "gato", choices: ["dog", "cat"], options: [{ tts: audio }, { tts: audio }], correctIndex: 1 },
  { type: "translate", prompt: "I have two cats", tts: audio, choices: ["Tengo", "dos", "gatos", "perro"].map((text) => ({ text })), correctSolutions: ["Tengo dos gatos."] },
  { type: "listenTap", prompt: "Tea.", tts: audio, slowTts: audio, choices: [{ text: "Tea" }, { text: "water" }], correctTokens: ["Tea"], solutionTranslation: "Té." },
  { type: "match", pairs: [{ learningToken: "cat", fromToken: "gato", tts: audio }, { learningToken: "dog", fromToken: "perro" }] },
].map(fromChallenge);
const base = [{ v: "courses", title: "Kinolingo" }], at = { key: "en_es", index: 0, ui: 0, ni: 0 };
const quiz = { v: "quiz", title: "Lección", items, queue: [0, 1, 2, 3], total: 4, passed: 0, results: {}, step: 0, start: 1, phase: "ask", sel: null, built: [], matched: [], half: null, missed: false, ok: false, kind: "lesson", at, sid: "s" };

async function draw(name, frame) {
  const tree = await screen({ state: { nav: frame ? [...base, frame] : base } });
  const out = checkScreenTree(tree, "es", undefined, { apiVersion: 36 });
  const dropped = out.dropped || out.log || out.logs || [];
  assert.deepEqual(dropped, [], name);
  const json = JSON.stringify(out);
  let nodes = 0; (function walk(o) { if (o && typeof o === "object") { if (typeof o.type === "string") nodes++; assert.ok(!(o.type === "Image" && o.onTap), `${name}: Kino ignora onTap en una Image (${o.key})`); Object.values(o).forEach(walk); } })(tree);
  assert.ok(nodes < 600, `${name}: ${nodes} nodos`);
  return json;
}
test("el validador sí detecta un nodo que no existe", () => {
  const out = checkScreenTree({ type: "Column", children: [{ type: "ProgressBar" }] }, "es", undefined, { apiVersion: 36 });
  assert.ok((out.dropped || out.log || out.logs || []).length > 0, "claves: " + Object.keys(out));
});
test("todas las pantallas se dibujan completas", async () => {
  await draw("cursos");
  await draw("secciones", { v: "course", key: "en_es", title: "Inglés", stats: { xp: 20, streak: 1 }, tips: true, sections: ["INTRO", "A1", "A2", "B1", "B2"].map((cefr, index) => ({ index, cefr, done: 1, total: 10 })) });
  for (const page of [0, 5, 14]) await draw("camino " + page, { v: "path", key: "en_es", index: 0, cefr: "A1", title: "Sección 1", page });
  await draw("guía", { v: "guide", title: "Guía", objective: "x", items: [{ head: true, text: "FRASES" }, { text: "Hi", sub: "Hola", audio }, { text: "Nota" }] });
  await draw("consejos", { v: "tips", key: "en_es", title: "Consejos", page: 1, more: true, items: [{ rule: "El verbo va antes del objeto.", examples: ["I have a cat."] }] });
  await draw("consejos vacío", { v: "tips", key: "en_es", title: "Consejos", page: 0, more: false, items: [] });
  await draw("cuento", { v: "story", title: "Cuento", items: [], line: 2, lines: [{ text: "T", title: true, audio }, { text: "Narra", who: "", audio }, { text: "Hi", who: "Eva", tone: 1, audio, hints: "Hi = hola" }] });
  for (let i = 0; i < 4; i++) for (const phase of ["ask", "checked"]) for (const ok of [true, false]) await draw(`ejercicio ${i} ${phase}`, { ...quiz, queue: [i], phase, ok, sel: 0, built: items[i].words ? [0, 1] : [], matched: [0], half: phase === "ask" ? "L1" : null });
  await draw("final", { v: "done", title: "Lección", saved: true, xp: 10, right: 3, total: 4 });
  await draw("final sin guardar", { v: "done", title: "Lección", saved: false, xp: 0, right: 3, total: 4 });
});
test("lo que se falla vuelve al final y cuenta como fallo", async () => {
  let state = { nav: [...base, { ...quiz, queue: [0, 1] , total: 2 }] };
  const send = async (name, arg) => { const a = await screenEvent({ name, arg, state }); if (a.state) state = { ...state, ...a.state }; return a; };
  assert.ok((await send("check")).toast, "sin elegir no se corrige");
  await send("pick", "0"); await send("check"); await send("next");
  const f = state.nav.at(-1);
  assert.deepEqual([f.queue, f.passed, f.results], [[1, 0], 0, { 0: false }]);
  assert.ok(Buffer.byteLength(JSON.stringify(state)) < 65536);
});
test("un nivel bloqueado avisa y un cofre no se abre", async () => {
  const state = { nav: [...base, { v: "path", key: "en_es", index: 0, page: 0 }] };
  assert.ok((await screenEvent({ name: "level", arg: "0:1", state })).dialog);
  assert.match((await screenEvent({ name: "level", arg: "0:2", state })).toast, /cuando llegues/);
});
test("tocar una opción la elige y la pronuncia", async () => {
  const state = { nav: [...base, { ...quiz, queue: [0] }] }, a = await screenEvent({ name: "pick", arg: "1", state });
  assert.equal(a.state.nav.at(-1).sel, 1);
  assert.match(a.state.say, /^https:.*#\d+$/);
});
test("en una conversación se ve dónde va tu respuesta y lo que elegiste", async () => {
  const say = (text) => ({ displayTokens: [{ text, isBlank: false }] }), item = fromChallenge({ type: "dialogue", dialogue: [say("Coffee or tea?"), { displayTokens: [{ text: "Coffee", isBlank: true }, { text: "please", isBlank: true }] }], choices: ["Welcome.", "Coffee, please."], correctIndex: 1, solutionTranslation: "Un café, por favor." }, 0);
  const frame = { ...quiz, items: [item], queue: [0] };
  assert.match(await draw("diálogo", frame), /Elige tu respuesta abajo/);
  const chosen = await draw("diálogo elegido", { ...frame, sel: 1 });
  assert.ok(!/Elige tu respuesta abajo/.test(chosen) && chosen.split("Coffee, please.").length === 3);
});
test("al comprobar suena el acierto o el error y después la respuesta", async () => {
  const at = (sel) => ({ nav: [...base, { ...quiz, queue: [0], sel }] }), good = await screenEvent({ name: "check", state: at(1) }), bad = await screenEvent({ name: "check", state: at(0) });
  assert.match(good.state.say, /^sfx:ok#/);
  assert.match(bad.state.say, /^sfx:bad#/);
  assert.equal(good.state.then, audio);
  const after = await screenEvent({ name: "then", state: { ...at(1), ...good.state } });
  assert.ok(after.state.say.startsWith(audio + "#") && after.state.then === null);
});
test("las palabras se reparten en líneas sin perder ninguna", async () => {
  const { lines } = await import("../src/views.js"), words = ["I", "am", "from", "Canada", "supercalifragilisticoespialidoso", "日本語", "yes"];
  const got = lines(words, 200);
  assert.deepEqual(got.flat(), words.map((_, i) => i));
  assert.ok(got.length > 2 && got.every((l) => l.length));
});
test("si el camino falla una vez, se pide de nuevo", async () => {
  const { loadSection, courseByKey } = await import("../src/api.js"), course = courseByKey("en_es"), before = { ...kino }, reply = (status, body) => ({ ok: status < 400, status, headers: {}, text: () => body, json: () => JSON.parse(body) });
  store.set("acc:en_es", JSON.stringify({ userId: 1, jwt: "x" }));
  let sections = 0;
  kino.fetch = async (url) => (url.includes("x-999") ? reply(400, "Valid IDs are: [a-0, b-1]") : sections++ ? reply(200, JSON.stringify({ units: [{ unitIndex: 0, levels: [] }] })) : reply(400, "no"));
  const saved = store.get("sec:en_es:0");
  assert.equal((await loadSection(course, 0)).units.length, 1);
  assert.equal(sections, 2);
  store.set("sec:en_es:0", saved); Object.assign(kino, before);
});
test("vibra al tocar, al acertar y al fallar, y el temporizador no vibra", async () => {
  const felt = [], at = (sel) => ({ nav: [...base, { ...quiz, queue: [0], sel }] });
  kino.haptics = { vibrate: async (pattern) => { felt.push(pattern); return true; } };
  await screenEvent({ name: "pick", arg: "1", state: at(null) });
  await screenEvent({ name: "check", state: at(1) });
  await screenEvent({ name: "check", state: at(0) });
  await screenEvent({ name: "then", state: { ...at(1), then: audio } });
  delete kino.haptics;
  assert.deepEqual(felt, [20, [25, 70, 25], 160]);
});
