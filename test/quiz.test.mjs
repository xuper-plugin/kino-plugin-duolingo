import test from "node:test";
import assert from "node:assert/strict";
import { fromChallenge, fromStory, fromGuide, isRight, normal } from "../src/quiz.js";

test("la puntuación y las mayúsculas no vuelven imposible una respuesta correcta", () => {
  const it = fromChallenge({ type: "translate", prompt: "Hi.", choices: [{ text: "Hola" }, { text: "adiós" }], correctSolutions: ["¡Hola!"], correctTokens: ["Hola"] }, 0);
  assert.equal(isRight(it, { built: [it.words.indexOf("Hola")] }), true);
  assert.equal(isRight(it, { built: [it.words.indexOf("adiós")] }), false);
  assert.notEqual(normal("si"), normal("sí"));
});
test("una palabra repetida se puede usar dos veces y el orden importa", () => {
  const it = fromChallenge({ type: "translate", prompt: "dos y dos", choices: ["two", "and", "two", "cat"].map((text) => ({ text })), correctSolutions: ["two and two"], correctTokens: ["two", "and", "two"] }, 0);
  const twos = it.words.flatMap((w, i) => (w === "two" ? [i] : [])), and = it.words.indexOf("and");
  assert.equal(twos.length, 2);
  assert.equal(isRight(it, { built: [twos[0], and, twos[1]] }), true);
  assert.equal(isRight(it, { built: [and, twos[0], twos[1]] }), false);
});
test("las palabras no salen en el orden de la respuesta", () => {
  const it = fromChallenge({ type: "translate", choices: ["Yo", "tengo", "gatos", "azul"].map((text) => ({ text })), correctSolutions: ["Yo tengo gatos"] }, 0);
  assert.deepEqual(it.words, ["azul", "gatos", "tengo", "Yo"]);
});
test("elegir, completar, diálogo y emparejar", () => {
  assert.equal(fromChallenge({ type: "assist", prompt: "gato", choices: ["dog", "cat"], correctIndex: 1 }, 3).sol, "cat");
  assert.equal(fromChallenge({ type: "gapFill", displayTokens: [{ text: "I am " }, { text: "x", isBlank: true }], choices: ["a", "b"], correctIndex: 0 }, 0).q, "I am ____");
  assert.match(fromChallenge({ type: "dialogue", dialogue: [{ displayTokens: [{ text: "Hi" }] }, { displayTokens: [{ text: "?", isBlank: true }] }], choices: ["a", "b"], correctIndex: 0 }, 0).q, /— Hi\n— ____/);
  const m = fromChallenge({ type: "match", pairs: [{ learningToken: "cat", fromToken: "gato" }, { learningToken: "dog", fromToken: "perro" }, { learningToken: "puppy", fromToken: "perro" }] }, 0);
  assert.equal(m.pairs.length, 2, "dos pares con la misma traducción serían ambiguos");
});
test("lo que no se sabe corregir se omite", () => {
  assert.equal(fromChallenge({ type: "speak", prompt: "x" }, 0), null);
  assert.equal(fromChallenge({ type: "assist", prompt: "x", choices: ["a"], correctIndex: 4 }, 0), null);
});
test("preguntas de un cuento", () => {
  const items = fromStory({ elements: [
    { type: "LINE", line: { lineIndex: 1, content: { text: "Eva is not a cook", audio: { url: "https://x/a.mp3" } } } },
    { type: "MULTIPLE_CHOICE", lineIndex: 1, question: { text: "¿Eva cocina?" }, answers: [{ text: "Sí" }, { text: "No" }], correctAnswerIndex: 1 },
    { type: "ARRANGE", lineIndex: 1, phraseOrder: [1, 2, 0], selectablePhrases: ["a cook", "Eva", "is not"] },
    { type: "SELECT_PHRASE", lineIndex: 9, answers: ["a", "b"], correctAnswerIndex: 0 },
  ] });
  assert.deepEqual(items.map((i) => i.kind), ["choice", "bank"], "sin audio, la de escuchar no se puede contestar");
  const w = items[1].words;
  assert.equal(isRight(items[1], { built: ["Eva", "is not", "a cook"].map((x) => w.indexOf(x)) }), true);
});
test("la escucha se arma con las frases de la guía", () => {
  const g = [["Hi there!", "¡Hola!"], ["Good night", "Buenas noches"], ["Tea, please", "Té, por favor"]].map(([text, sub], i) => ({ text, sub, audio: "https://x/" + i }));
  const items = fromGuide([{ head: true, text: "FRASES" }, ...g]);
  assert.deepEqual(items.map((i) => i.kind), ["bank", "choice", "bank"]);
  assert.equal(items[1].options[items[1].ok].t, "Buenas noches");
  assert.equal(isRight(items[0], { built: ["Hi", "there!"].map((w) => items[0].words.indexOf(w)) }), true);
  assert.ok(items[0].words.length > 2, "lleva palabras de otras frases");
});
