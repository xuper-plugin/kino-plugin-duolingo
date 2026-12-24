// API de Duolingo con kino.fetch. Auth: solo Authorization: Bearer <jwt> de una cuenta anónima que se crea una vez
// por curso y queda guardada en este dispositivo (kino.storage).

const API = "https://android-api-cf.duolingo.com";
const STORIES = "https://stories.duolingo.com/api2/stories/";
const USER_AGENT = "Duodroid/6.110.2 Dalvik/2.1.0 (Linux; U; Android 12)";

export const COURSES = [
  { key: "en_es", courseId: "DUOLINGO_EN_ES", from: "es", learning: "en", art: "en", label: "Inglés" },
  { key: "fr_es", courseId: "DUOLINGO_FR_ES", from: "es", learning: "fr", art: "fr", label: "Francés" },
  { key: "it_es", courseId: "DUOLINGO_IT_ES", from: "es", learning: "it", art: "it", label: "Italiano" },
  { key: "pt_es", courseId: "DUOLINGO_PT_ES", from: "es", learning: "pt", art: "pt", label: "Portugués" },
  { key: "de_es", courseId: "DUOLINGO_DE_ES", from: "es", learning: "de", art: "de", label: "Alemán" },
  { key: "ja_es", courseId: "DUOLINGO_JA_ES", from: "es", learning: "ja", art: "ja", label: "Japonés" },
  { key: "ko_es", courseId: "DUOLINGO_KO_ES", from: "es", learning: "ko", art: "ko", label: "Coreano" },
  { key: "zh_es", courseId: "DUOLINGO_ZH-CN_ES", from: "es", learning: "zh-CN", art: "zh", label: "Chino" },
  { key: "ru_es", courseId: "DUOLINGO_RU_ES", from: "es", learning: "ru", art: "ru", label: "Ruso" },
  { key: "sv_es", courseId: "DUOLINGO_SV_ES", from: "es", learning: "sv", art: "sv", label: "Sueco" },
  { key: "ca_es", courseId: "DUOLINGO_CA_ES", from: "es", learning: "ca", art: "ca", label: "Catalán" },
  { key: "gn_es", courseId: "DUOLINGO_GN_ES", from: "es", learning: "gn", art: "gn", label: "Guaraní" },
];
export const courseByKey = (key) => COURSES.find((c) => c.key === key) || COURSES[0];

// Solo los tipos que quiz.js sabe dibujar y corregir.
const CHALLENGE_TYPES = ["assist", "select", "translate", "match", "gapFill", "form", "dialogue", "readComprehension", "listenTap", "listenMatch"];

const fail = (code, message, userMessage) => kino.error(code, message, userMessage ? { userMessage } : undefined);

const read = (key) => { try { return JSON.parse(kino.storage.get(key) || "null"); } catch (e) { return null; } };
const write = (key, value) => kino.storage.set(key, JSON.stringify(value));

async function call(url, { acc, method = "GET", params, body } = {}) {
  const query = Object.entries(params || {}).map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v)).join("&");
  const headers = { "user-agent": USER_AGENT, accept: "application/json", "x-amzn-trace-id": "User=" + (acc ? acc.userId : 0) };
  if (acc) headers.authorization = "Bearer " + acc.jwt;
  if (body) headers["content-type"] = "application/json";
  return kino.fetch(url + (query ? "?" + query : ""), { method, headers, body: body ? JSON.stringify(body) : undefined, timeoutMs: 18000 });
}
async function callJson(what, url, options) {
  const res = await call(url, options);
  if (!res.ok) throw fail("http_error", `${what}: HTTP ${res.status}`, "Duolingo no respondió. Intenta de nuevo en un momento.");
  return res.json();
}

/* ---------- cuenta ---------- */
export async function account(course) {
  const saved = read("acc:" + course.key);
  if (saved && saved.jwt && saved.userId) return saved;
  const res = await call(API + "/2023-05-23/users", {
    method: "POST", params: { fields: "id" },
    body: { currentCourseId: course.courseId, distinctId: kino.crypto.uuid(), fromLanguage: course.from, timezone: "America/Bogota", zhTw: false },
  });
  const jwt = res.headers && res.headers.jwt;
  if (!res.ok || !jwt) throw fail("http_error", `registro: HTTP ${res.status}`, "No se pudo abrir el curso. Intenta de nuevo en un momento.");
  const acc = { jwt, userId: String(res.json().id) };
  write("acc:" + course.key, acc);
  return acc;
}

/* ---------- curso ---------- */
export async function overview(course) {
  const acc = await account(course);
  const [u, urls] = await Promise.all([
    callJson("curso", API + "/2017-06-30/users/" + acc.userId, { acc, params: { fields: "totalXp,streak,currentCourse{pathSectioned{index,type,completedUnits,totalUnits,cefr{level}}}" } }),
    tipUrls(course).catch(() => []),
  ]);
  const sections = (u.currentCourse.pathSectioned || []).filter((s) => s.type === "learning")
    .map((s) => ({ index: s.index, cefr: (s.cefr && s.cefr.level) || "A1", done: s.completedUnits || 0, total: s.totalUnits || 0 }));
  const stats = { xp: u.totalXp || 0, streak: u.streak || 0 };
  write("stats:" + course.key, stats);
  return { stats, sections, tips: urls.length > 0 }; // casi todos los cursos vienen sin consejos
}
export const savedStats = (course) => read("stats:" + course.key);

// El árbol del curso no trae los ids de sección, pero al pedir uno inválido el servidor contesta 400 con los válidos.
async function sectionId(acc, course, index) {
  const pick = (ids) => (ids || []).find((id) => id.endsWith("-" + index));
  const hit = pick(read("ids:" + course.key));
  if (hit) return hit;
  const res = await call(`${API}/2023-05-23/users/${acc.userId}/courses/${course.courseId}/sections/x-999`, { acc, params: { fromLanguage: course.from } });
  const found = /Valid IDs are:\s*\[([^\]]*)\]/.exec(res.text());
  const ids = found ? found[1].split(",").map((s) => s.trim()) : [];
  if (!pick(ids)) throw fail("not_found", "sección " + index + " sin id", "Esa sección no está disponible.");
  write("ids:" + course.key, ids);
  return pick(ids);
}

// Una sección pesa hasta 2 MB: se guarda recortada a lo que usan las pantallas.
function compact(raw) {
  return {
    units: (raw.units || []).map((u) => ({
      number: u.unitIndex + 1, objective: u.teachingObjective || "", guide: (u.guidebook && u.guidebook.url) || null,
      nodes: (u.levels || []).map((lv) => {
        const data = lv.pathLevelClientData || {}, meta = lv.pathLevelMetadata || {};
        return {
          id: lv.id, type: lv.type, state: lv.state, done: lv.finishedSessions || 0, total: lv.totalSessions || 1,
          title: data.storyName || (data.duoRadioSummary ? "Radio: " + data.duoRadioSummary.name.replace(/^Radio\s*:\s*/, "") : null), story: data.storyId || null, skill: data.skillId || null, skills: data.skillIds || null,
          crown: data.crownLevelIndex || 0, review: !!lv.hasLevelReview, meta,
        };
      }),
    })),
  };
}
const sectionKey = (course, index) => `sec:${course.key}:${index}`;
export const savedSection = (course, index) => read(sectionKey(course, index));
export async function loadSection(course, index) {
  const acc = await account(course);
  const get = async () => callJson("sección", `${API}/2023-05-23/users/${acc.userId}/courses/${course.courseId}/sections/${await sectionId(acc, course, index)}`, { acc, params: { fromLanguage: course.from } });
  // Justo después de guardar, el servidor a veces contesta 400: se pide otra vez, con los ids frescos.
  const raw = await get().catch((e) => { kino.log.warn("sección, otro intento: " + e.message); kino.storage.remove("ids:" + course.key); return get(); });
  const section = compact(raw);
  write(sectionKey(course, index), section);
  return section;
}

/* ---------- lección ---------- */
// skill = la lección que sigue en ese nodo (la última, si el nodo lo dice, es su repaso); lo demás repasa las habilidades de la unidad.
export async function startSession(course, unit, node) {
  const acc = await account(course);
  const skills = node.skills || [...new Set(unit.nodes.map((n) => n.skill).filter(Boolean))];
  const step = Math.min(node.done, node.total - 1);
  const request = node.type === "skill"
    ? { type: node.review && step === node.total - 1 ? "LEVEL_REVIEW" : "LESSON", skillId: node.skill, levelIndex: node.crown, levelSessionIndex: step }
    : { type: "UNIT_REVIEW", skillIds: skills, unitIndex: unit.number - 1, levelSessionIndex: 0 };
  return callJson("lección", API + "/2017-06-30/sessions", {
    acc, method: "POST",
    body: {
      ...request, fromLanguage: course.from, learningLanguage: course.learning,
      challengeTypes: CHALLENGE_TYPES,
      juicy: true, smartTipsVersion: 2, isV2: true, isFinalLevel: false, isCustomIntroSkill: false, isGrammarSkill: false,
      pathExperiments: [], showGrammarSkillSplash: false,
    },
  });
}

// Lo mínimo que hay que devolverle al servidor al terminar.
export function envelope(session) {
  const out = {};
  for (const k of ["id", "type", "learningLanguage", "fromLanguage", "metadata", "trackingProperties", "skillId", "skillIds", "unitIndex", "lessonIndex", "levelIndex", "levelSessionIndex", "isV2", "beginner"]) if (session[k] !== undefined) out[k] = session[k];
  out.challenges = session.challenges.map((c) => ({ id: c.id, type: c.type, metadata: c.metadata, challengeGeneratorIdentifier: c.challengeGeneratorIdentifier }));
  return out;
}

// Lo común a todo cierre. Solo el nivel activo se marca en el camino: practicar uno bloqueado no lo da por hecho.
const closing = (course, node, startedAt) => ({
  courseId: course.courseId, startTime: Math.floor(startedAt / 1000), endTime: Math.floor(Date.now() / 1000),
  failed: false, heartsLeft: 0, shouldLearnThings: true, enableBonusPoints: false, hasBoost: false,
  ...(node.state === "active" ? { pathLevelId: node.id, pathLevelSpecifics: node.meta } : {}),
});

// results[i]: true/false según el primer intento de la persona; undefined = no se hizo (se saltó o no se pudo mostrar).
export async function finishSession(course, node, saved, results, startedAt) {
  const acc = await account(course);
  const body = {
    ...saved, ...closing(course, node, startedAt), maxInLessonStreak: results.filter(Boolean).length,
    challenges: saved.challenges.filter((_, i) => results[i] !== undefined).map((c) => ({ ...c, correct: results[saved.challenges.indexOf(c)], guess: null, numHintsTapped: 0 })),
  };
  const res = await callJson("guardar lección", API + "/2017-06-30/sessions/" + saved.id, { acc, method: "PUT", params: { fields: "xpGain" }, body });
  return res.xpGain || 0;
}

/* ---------- radio ---------- */
// El episodio se pide como una sesión más, con su id corto: con el largo (episode_id) el servidor contesta null.
export async function radio(course, node) {
  const show = await callJson("radio", API + "/2017-06-30/sessions", {
    acc: await account(course), method: "POST",
    body: { type: "DUORADIO", duoRadioSessionId: node.meta.duoRadioSummary.id, challengeTypes: [], isV2: true, fromLanguage: course.from, learningLanguage: course.learning },
  });
  return (show && show.elements) || [];
}
export async function finishRadio(course, node, startedAt) {
  const acc = await account(course), id = node.meta.duoRadioSummary.episode_id;
  const res = await callJson("guardar escucha", API + "/2017-06-30/sessions/" + id, {
    acc, method: "PUT", params: { fields: "xpGain" },
    body: {
      ...closing(course, node, startedAt), id, type: "DUORADIO", duoRadioSessionId: id, fromLanguage: course.from, learningLanguage: course.learning,
      maxInLessonStreak: 0, challenges: [], trackingProperties: {}, metadata: { id, type: "duoradio", language: course.learning, from_language: course.from },
    },
  });
  return res.xpGain || 0;
}

export async function openChest(course, node) {
  const acc = await account(course), user = API + "/2017-06-30/users/" + acc.userId;
  const { rewardBundles } = await callJson("cofre", user, { acc, params: { fields: "rewardBundles" } });
  const chest = (rewardBundles || []).find((b) => b.rewardBundleType === "PATH_CHEST"), reward = chest && chest.rewards.find((r) => !r.consumed);
  if (!reward) throw fail("not_found", "sin recompensa PATH_CHEST", "No se pudo abrir el cofre. Intenta más tarde.");
  await callJson("abrir cofre", user + "/rewards/" + reward.id, {
    acc, method: "PATCH", body: { consumed: true, fromLanguage: course.from, learningLanguage: course.learning, pathLevelId: node.id, pathLevelSpecifics: node.meta },
  });
}

/* ---------- guía de la unidad ---------- */
export async function guide(url) {
  const raw = await callJson("guía", url);
  const text = (t) => (t && t.styledString && t.styledString.text) || "";
  const items = [];
  for (const { type, element } of raw.elements || []) {
    if (type === "text" && text(element).trim()) items.push({ head: element.styledString.styling.some((s) => s.attributes.fontWeight === "bold"), text: text(element).trim() });
    else if (type === "dialogue") for (const p of element.phrases || []) items.push({ text: text(p.text), sub: text(p.subtext), audio: p.ttsURL || null });
    else if (type !== "verticalSpace") for (const t of collectText(element)) items.push({ text: t });
  }
  return items.slice(0, 80);
}
function collectText(node, out = []) {
  if (Array.isArray(node)) node.forEach((x) => collectText(x, out));
  else if (node && typeof node === "object") {
    if (node.styledString && String(node.styledString.text || "").trim()) out.push(node.styledString.text.trim());
    for (const [k, v] of Object.entries(node)) if (k !== "blockHints" && k !== "styledString") collectText(v, out);
  }
  return out;
}

/* ---------- consejos de gramática ---------- */
const TIPS_PER_PAGE = 6; // Kino deja 6 peticiones a la vez
async function tipUrls(course) {
  const saved = read("tips:" + course.key);
  if (saved) return saved;
  const acc = await account(course);
  const r = await callJson("consejos", `${API}/2023-05-23/users/${acc.userId}/courses/${course.courseId}`, { acc, params: { fromLanguage: course.from, fields: "smartTips{url}" } });
  const urls = (r.smartTips || []).map((t) => t.url).filter(Boolean);
  write("tips:" + course.key, urls);
  return urls;
}
export async function tips(course, page) {
  const urls = await tipUrls(course), from = page * TIPS_PER_PAGE;
  const raw = await Promise.all(urls.slice(from, from + TIPS_PER_PAGE).map((u) => callJson("consejo", u).catch(() => null)));
  return { items: raw.map((t) => t && readTip(t)).filter(Boolean), more: from + TIPS_PER_PAGE < urls.length };
}
// Los que traen huecos {{…}} dependen del error de cada persona y no se pueden mostrar sueltos.
export function readTip(raw) {
  const of = (type) => (raw.elements || []).filter((e) => e.type === type).flatMap((e) => collectText(e.element)).map((t) => t.replace(/[\u200b\u200e\ufeff]/g, "").replace(/[\s\u00a0]{4,}/g, " ____ ").trim());
  const [, ...rules] = of("text"), examples = of("example").filter(Boolean);
  return rules.length && ![...rules, ...examples].some((t) => t.includes("{{")) ? { rule: rules.join(" "), examples } : null;
}

/* ---------- cuentos ---------- */
const storyParams = (course) => ({ learningLanguage: course.learning, fromLanguage: course.from, illustrationFormat: "svg", masterVersion: "true", mode: "READ", type: "READ_MODE" });
export async function story(course, id) {
  const acc = await account(course);
  return callJson("cuento", STORIES + id, { acc, params: storyParams(course) });
}
export async function finishStory(course, node, score, maxScore, startedAt) {
  const acc = await account(course);
  const body = {
    ...storyParams(course), awardXp: true, completedBonusChallenge: true, hasXpBoost: false, happyHourBonusXp: 0, isFeaturedStoryInPracticeHub: false,
    isLegendaryMode: false, isV2Redo: false, isV2Story: false, masterVersion: true, score, maxScore,
    startTime: Math.floor(startedAt / 1000), endTime: Math.floor(Date.now() / 1000), courseId: course.courseId,
  };
  if (node.state === "active") Object.assign(body, { pathLevelId: node.id, pathLevelSpecifics: node.meta });
  const res = await callJson("guardar cuento", STORIES + node.story + "/complete", { acc, method: "POST", body });
  return res.awardedXp || 0;
}

export const pending = { get: () => read("pending"), set: (v) => write("pending", v) };
