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
const base = [{ v: "courses", title: "Duolingo" }], at = { key: "en_es", index: 0, ui: 0, ni: 0 };
const quiz = { v: "quiz", title: "Lección", items, queue: [0, 1, 2, 3], total: 4, passed: 0, results: {}, step: 0, start: 1, phase: "ask", sel: null, built: [], matched: [], half: null, missed: false, ok: false, kind: "lesson", at, sid: "s" };

async function draw(name, frame) {
  const tree = await screen({ state: { nav: frame ? [...base, frame] : base } });
  const out = checkScreenTree(tree, "es", undefined, { apiVersion: 36 });
  const dropped = out.dropped || out.log || out.logs || [];
  assert.deepEqual(dropped, [], name);
  const json = JSON.stringify(out);
  let nodes = 0; (function walk(o) { if (o && typeof o === "object") { if (typeof o.type === "string") nodes++; Object.values(o).forEach(walk); } })(tree);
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
test("tocar una opción la elige y la pronuncia; el audio se apaga antes de que Kino lo repita", async () => {
  const state = { nav: [...base, { ...quiz, queue: [0] }] }, a = await screenEvent({ name: "pick", arg: "1", state });
  assert.equal(a.state.nav.at(-1).sel, 1);
  assert.match(a.state.say, /^https:.*#\d+$/);
  assert.equal(await screenEvent({ name: "hush", state: { ...state, ...a.state } }), null, "recién empezó a sonar");
  assert.deepEqual(await screenEvent({ name: "hush", state: { ...state, ...a.state, saidAt: Date.now() - 8000 } }), { state: { say: null } });
});
