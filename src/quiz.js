// Ejercicios: de lo que manda Duolingo a tres formas que la pantalla sabe dibujar, y su corrección. Sin red ni kino.*.
//   choice: { options:[{t,a}], ok }     bank: { words:[..], voices:[..], accept:[..] }          match: { pairs:[[a,b,audio]], left, right }
// Todas llevan src (posición en la sesión), lead, q, sub, audio, slow, listen y sol (la respuesta que se enseña).

// Compara sin mayúsculas, espacios ni puntuación: "Bienvenidos." y "bienvenidos" son la misma respuesta. Las tildes sí cuentan.
export const normal = (s) => String(s || "").toLowerCase().replace(/[\s.,;:!?¡¿"“”«»…()\-–—]/g, "").replace(/[’‘]/g, "'");

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const order = (list) => list.map((t, i) => [normal(t), i]).sort((a, b) => byText(a[0], b[0])).map((x) => x[1]);
const textOf = (c) => (typeof c === "string" ? c : c.text || c.phrase || c.t || "");

function choice(options, ok, extra) {
  if (!options.length || !(ok >= 0 && ok < options.length) || options.some((o) => !o.t)) return null;
  return { kind: "choice", options, ok, sol: options[ok].t, ...extra };
}
// El servidor manda las palabras correctas primero y en orden: se reordenan para no regalar la respuesta.
function bank(list, solutions, extra) {
  const accept = [...new Set(solutions.filter(Boolean).map(normal))];
  if (!list.length || !accept.length) return null;
  const sorted = order(list.map(textOf)).map((i) => list[i]);
  return { kind: "bank", words: sorted.map(textOf), voices: sorted.map((w) => w.a || null), accept, sol: solutions.find(Boolean), ...extra };
}
function match(pairs, extra) {
  const seen = new Set();
  const list = pairs.filter((p) => p[0] && p[1] && !seen.has(normal(p[0])) && !seen.has("=" + normal(p[1])) && seen.add(normal(p[0])) && seen.add("=" + normal(p[1]))).slice(0, 5);
  if (list.length < 2) return null;
  return { kind: "match", pairs: list, left: order(list.map((p) => p[0])), right: order(list.map((p) => p[1])), ...extra };
}
const blanks = (tokens) => (tokens || []).map((t) => (t.isBlank ? "____" : t.text)).join("").replace(/(____)+/g, "____");
const means = (c) => (c.solutionTranslation ? `«${c.solutionTranslation}»` : "");

export function fromChallenge(ch, src) {
  const options = (ch.choices || []).map((c, i) => ({ t: textOf(c), a: (c && c.tts) || (ch.options && ch.options[i] && ch.options[i].tts) || null }));
  const base = { src, q: ch.prompt || "", audio: ch.tts || null };
  switch (ch.type) {
    case "assist": case "select":
      return choice(options, ch.correctIndex, { ...base, lead: "¿Cómo se dice?" });
    case "translate":
      return bank(options, [...(ch.correctSolutions || []), (ch.correctTokens || []).join(" ")], { ...base, lead: "Traduce esta oración" });
    case "listenTap":
      return bank(options, [ch.prompt, (ch.correctTokens || []).join(" ")], { src, q: "", audio: ch.tts, slow: ch.slowTts || null, listen: true, lead: "Escucha y arma lo que oyes", sub: ch.solutionTranslation || "" });
    case "gapFill": case "form":
      return choice(options, ch.correctIndex, { src, audio: null, q: ch.displayTokens ? blanks(ch.displayTokens) : (ch.promptPieces || []).join("____"), sub: means(ch), lead: "Completa la oración" });
    case "dialogue":
      return choice(options, ch.correctIndex, { src, q: "", chat: (ch.dialogue || []).map((d) => ({ t: blanks(d.displayTokens), a: d.tts || null })).filter((l) => l.t), audio: null, sub: means(ch) && "Responde: " + means(ch), lead: "¿Qué contestas?" });
    case "readComprehension":
      return choice(options, ch.correctIndex, { src, audio: ch.tts || null, q: ch.passage || "", sub: ch.question || "", lead: "Lee y responde" });
    case "match":
      return match((ch.pairs || []).map((p) => [p.learningToken, p.fromToken, p.tts]), { src, q: "", lead: "Empareja" });
    case "listenMatch":
      return match((ch.pairs || []).map((p) => [p.learningWord, p.translation, p.tts]), { src, q: "", lead: "Escucha y empareja" });
    default: return null;
  }
}

export function fromStory(raw) {
  const line = (i) => { const el = raw.elements.find((e) => e.line && e.line.lineIndex === i); return (el && el.line.content) || {}; };
  const items = [];
  raw.elements.forEach((e, src) => {
    const audio = (line(e.lineIndex).audio || {}).url || null;
    const options = (list) => list.map((t) => ({ t: textOf(t), a: null }));
    let item = null;
    if (e.type === "MULTIPLE_CHOICE") item = choice(options(e.answers), e.correctAnswerIndex, { src, q: e.question.text, audio: null, lead: "¿Qué pasó en el cuento?" });
    else if (e.type === "SELECT_PHRASE") item = choice(options(e.answers), e.correctAnswerIndex, { src, q: "", audio, listen: true, lead: "¿Qué parte oíste?" });
    else if (e.type === "ARRANGE") item = bank(e.selectablePhrases, [e.phraseOrder.map((p) => e.selectablePhrases[p]).join(" ")], { src, q: "", audio, listen: true, lead: "Escucha y ordena" });
    else if (e.type === "POINT_TO_PHRASE") {
      const parts = e.transcriptParts.filter((p) => p.selectable);
      item = choice(options(parts), e.correctAnswerIndex, { src, q: e.transcriptParts.map((p) => p.text).join(""), sub: e.question.text, audio, lead: "Encuentra la palabra" });
    } else if (e.type === "MATCH") item = match((e.matches || e.fallbackHints || []).map((p) => [p.phrase, p.translation, p.phraseTtsUrl]), { src, q: "", lead: "Empareja las palabras del cuento" });
    if (item && !(item.listen && !item.audio)) items.push(item);
  });
  return items;
}

// Un episodio de radio: tramos del programa (kind "air": solo se oyen) y preguntas entre uno y otro.
const orders = (list) => (list.length < 2 ? [list] : list.flatMap((x, i) => orders(list.filter((_, k) => k !== i)).map((rest) => [x, ...rest])));
export function fromRadio(elements) {
  return elements.map((e, src) => {
    if (e.type === "audio") return { kind: "air", src, q: "", audio: e.audioUrl, secs: Math.round(e.durationMillis / 1000), listen: true, lead: { intro: "¡Empieza el programa!", outro: "Hasta la próxima" }[e.audioType] || "Sigue el programa" };
    const base = { src, q: e.prompt || "", audio: e.audioUrl || null }, plain = (list) => list.map((t) => ({ t, a: null }));
    switch (e.challengeType) {
      case "listenMatch": return match(e.pairs.map((p) => [p.learningWord, p.translation, p.tts]), { src, q: "", lead: "Vas a oír estas palabras" });
      case "binary": case "binaryComprehension": return choice(plain(/\?\s*$/.test(base.q) ? ["Sí", "No"] : ["Verdadero", "Falso"]), e.isTrue ? 0 : 1, { ...base, lead: "¿Qué dijeron?" });
      case "select": return choice(plain(e.choices), e.correctIndex, { ...base, lead: "¿Qué entendiste?" });
      case "listenRecognize": return bank(plain(e.choices), orders(e.correctIndices.map((i) => e.choices[i])).map((w) => w.join(" ")), { ...base, q: "", listen: true, lead: base.q });
      default: return null; // las de imágenes vienen en SVG y Kino no lo dibuja
    }
  }).filter(Boolean);
}

// Escucha de la unidad, si el episodio de radio no llega: con las frases de su guía, que traen audio y traducción. Alterna armar lo que se oye y elegir qué significa.
export function fromGuide(entries) {
  const phrases = entries.filter((x) => x.audio && x.sub), words = (p) => p.text.split(/\s+/).filter(Boolean);
  return phrases.map((p, src) => {
    const others = phrases.filter((x) => normal(x.sub) !== normal(p.sub) && normal(x.text) !== normal(p.text));
    const near = [1, 2].map((k) => others[(src + k) % (others.length || 1)]).filter((x, i, all) => x && all.indexOf(x) === i);
    if (src % 2 && near.length) {
      const options = [p, ...near].map((x) => x.sub), at = order(options);
      return choice(at.map((i) => ({ t: options[i], a: null })), at.indexOf(0), { src, q: "", audio: p.audio, listen: true, lead: "Escucha: ¿qué significa?" });
    }
    const known = new Set(words(p).map(normal)), extra = near.flatMap(words).filter((w) => normal(w) && !known.has(normal(w)) && known.add(normal(w))).slice(0, 3);
    return bank([...words(p), ...extra], [p.text], { src, q: "", audio: p.audio, listen: true, sub: p.sub, lead: "Escucha y arma lo que oyes" });
  }).filter(Boolean);
}

export const isRight = (item, f) =>
  item.kind === "choice" ? f.sel === item.ok : item.kind === "bank" ? item.accept.includes(normal(f.built.map((i) => item.words[i]).join(""))) : f.matched.length === item.pairs.length;
