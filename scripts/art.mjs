// Dibuja el arte propio del plugin (botones, banners, banderas, mascota e icono) y lo deja en src/art.js como PNG embebidos.
// Kino no pinta SVG, por eso se rasteriza aquí. Uso: npm run art
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const png = (source, width) => new Resvg(source, { fitTo: { mode: "width", value: width } }).render().asPng();
const art = {};
const add = (name, source, width) => { art[name] = "data:image/png;base64," + png(source, width).toString("base64"); };
const glyph = (name, x, y, scale, ink, { fill = "none", width = 2.4 } = {}) => `<g transform="translate(${x} ${y}) scale(${scale})" fill="${fill}" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${
  fs.readFileSync(path.join(root, "node_modules", "lucide-static", "icons", name + ".svg"), "utf8").replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "")}</g>`;

/* ---------- botones del camino ---------- */
const LEVELS = {
  skill: ["star", "#58CC02", "#46A302"], story: ["book-open", "#CE82FF", "#A568CC"], chest: ["gift", "#FF9600", "#CC7800"],
  duo_radio: ["headphones", "#1CB0F6", "#1899D6"], practice: ["dumbbell", "#FF86D0", "#D867AF"], unit_review: ["trophy", "#2BD9C5", "#1FA898"],
};
const level = (icon, top, side, ink, shine = 0.35) => `<ellipse cx="60" cy="67" rx="52" ry="46" fill="${side}"/><ellipse cx="60" cy="56" rx="52" ry="46" fill="${top}"/>
<path d="M22 46a42 36 0 0 1 32-24" fill="none" stroke="#fff" stroke-opacity="${shine}" stroke-width="7" stroke-linecap="round"/>${glyph(icon, 33, 29, 2.25, ink, { fill: icon === "star" ? ink : "none" })}`;
for (const [type, [icon, top, side]] of Object.entries(LEVELS)) {
  add(type, svg(120, 120, level(icon, top, side, "#fff")), 132);
  add(type + "_on", svg(152, 152, `<circle cx="76" cy="76" r="70" fill="none" stroke="${top}" stroke-width="8" stroke-opacity=".55"/><g transform="translate(16 14)">${level(icon, top, side, "#fff")}</g>`), 176);
  add(type + "_off", svg(120, 120, level(icon, "#37464F", "#2A363D", "#5E717B", 0.08)), 132);
}
add("radio", svg(120, 120, level("headphones", "#1CB0F6", "#1899D6", "#fff")), 420);
add("done", svg(120, 120, level("check", "#FFC800", "#D9A400", "#fff")), 132);

/* ---------- botones cuadrados ---------- */
const square = (icon, top, side, ink) => svg(100, 100, `<rect x="4" y="12" width="92" height="84" rx="26" fill="${side}"/><rect x="4" y="4" width="92" height="84" rx="26" fill="${top}"/>${glyph(icon, 23, 19, 2.25, ink)}`);
add("speaker", square("volume-2", "#1CB0F6", "#1899D6", "#fff"), 144);
add("slow", square("turtle", "#1CB0F6", "#1899D6", "#fff"), 144);
add("guide", svg(100, 100, `<rect x="4" y="4" width="92" height="92" rx="26" fill="#000" fill-opacity=".22"/>${glyph("notebook-text", 23, 23, 2.25, "#fff")}`), 120);
add("voice", svg(24, 24, glyph("volume-2", 0, 0, 1, "#1CB0F6", { width: 2.2 })), 72);
add("tip", svg(100, 100, `<circle cx="50" cy="50" r="46" fill="#FFC800"/>${glyph("lightbulb", 22, 21, 2.35, "#5B4300")}`), 120);

/* ---------- banners por nivel ---------- */
const BANNERS = { INTRO: ["#3C8C0C", "#57B80F"], A1: ["#0E7F86", "#17A9A0"], A2: ["#0B63A8", "#1C8FE0"], B1: ["#6B35B5", "#9A55E0"], B2: ["#B3480A", "#E8740F"] };
for (const [name, [a, b]] of Object.entries(BANNERS)) add("banner_" + name, svg(360, 120, `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="360" height="120" fill="url(#g)"/><circle cx="330" cy="8" r="58" fill="#fff" fill-opacity=".09"/><circle cx="272" cy="126" r="40" fill="#fff" fill-opacity=".07"/>`), 540);

/* ---------- banderas ---------- */
const star = (cx, cy, r, fill) => `<polygon fill="${fill}" points="${Array.from({ length: 10 }, (_, i) => { const a = (Math.PI / 5) * i - Math.PI / 2, q = i % 2 ? r * 0.4 : r; return (cx + q * Math.cos(a)).toFixed(1) + "," + (cy + q * Math.sin(a)).toFixed(1); }).join(" ")}"/>`;
const bands = (colors, vertical) => colors.map((c, i) => (vertical ? `<rect x="${(i * 120) / colors.length}" width="${120 / colors.length + 0.5}" height="90" fill="${c}"/>` : `<rect y="${(i * 90) / colors.length}" width="120" height="${90 / colors.length + 0.5}" fill="${c}"/>`)).join("");
const FLAGS = {
  en: bands(["#D22F3A", "#fff", "#D22F3A", "#fff", "#D22F3A", "#fff", "#D22F3A"]) + `<rect width="56" height="51.5" fill="#28407F"/>` + [14, 28, 42].flatMap((x) => [13, 26, 39].map((y) => star(x, y, 5, "#fff"))).join(""),
  fr: bands(["#2C4DA8", "#fff", "#E5333F"], true), it: bands(["#18924A", "#fff", "#D22F3A"], true), de: bands(["#2B2B2B", "#DD2233", "#FFCC1A"]), ru: bands(["#fff", "#2A4FB0", "#D9303C"]),
  pt: `<rect width="120" height="90" fill="#1D9A47"/><polygon points="60,10 110,45 60,80 10,45" fill="#FFD91F"/><circle cx="60" cy="45" r="19" fill="#26408F"/><path d="M42 41q20-5 36 9" fill="none" stroke="#fff" stroke-width="4"/>`,
  ja: `<rect width="120" height="90" fill="#fff"/><circle cx="60" cy="45" r="25" fill="#D8203A"/>`,
  zh: `<rect width="120" height="90" fill="#DE2A24"/>` + star(28, 30, 16, "#FFDE1A") + [[54, 12], [64, 24], [64, 40], [54, 52]].map(([x, y]) => star(x, y, 6, "#FFDE1A")).join(""),
  ko: `<rect width="120" height="90" fill="#fff"/><path d="M38 45a22 22 0 0 1 44 0a11 11 0 0 1-22 0a11 11 0 0 0-22 0" fill="#CF3040"/><path d="M82 45a22 22 0 0 1-44 0a11 11 0 0 1 22 0a11 11 0 0 0 22 0" fill="#26479B"/>` + [[22, 20, -35], [98, 20, 35], [22, 70, 35], [98, 70, -35]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r + 90})" stroke="#222" stroke-width="3.4"><path d="M-8-6h16M-8 0h16M-8 6h16"/></g>`).join(""),
  sv: `<rect width="120" height="90" fill="#1F6BB5"/><path d="M42 0v90M0 45h120" stroke="#FFCF1F" stroke-width="17"/>`,
  ca: bands(["#FFD21F", "#D8263A", "#FFD21F", "#D8263A", "#FFD21F", "#D8263A", "#FFD21F", "#D8263A", "#FFD21F"]),
  gn: bands(["#D8263A", "#fff", "#2A4FB0"]) + `<circle cx="60" cy="45" r="10" fill="none" stroke="#1D9A47" stroke-width="3"/>` + star(60, 45, 5, "#FFCF1F"),
};
for (const [name, body] of Object.entries(FLAGS)) add("flag_" + name, svg(120, 90, `<defs><clipPath id="c"><rect width="120" height="90" rx="18"/></clipPath></defs><g clip-path="url(#c)">${body}</g><rect x="1.5" y="1.5" width="117" height="87" rx="17" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="3"/>`), 144);

/* ---------- mascota: una guacamaya ---------- */
const mirror = (s) => s + `<g transform="translate(200 0) scale(-1 1)">${s}</g>`;
const bird = (happy) => `<ellipse cx="100" cy="193" rx="46" ry="6" fill="#000" fill-opacity=".18"/><path d="M84 150q-8 38 6 43h20q14-5 6-43z" fill="#1C8FE0"/><path d="M95 152q-4 34 2 41h6q6-7 2-41z" fill="#1CB0F6"/>
<path d="M84 58q-10-28 8-24q2-18 14-6q14-8 12 10q10 2 0 22z" fill="#E8413A"/><path d="M100 46c36 0 57 30 57 70s-24 66-57 66s-57-26-57-66s21-70 57-70z" fill="#FF5A4F"/><ellipse cx="100" cy="143" rx="33" ry="33" fill="#FF8B7C"/>
${mirror(happy ? `<path d="M50 112Q14 92 10 52Q40 58 62 92z" fill="#FFC800"/><path d="M34 90Q14 74 10 52Q34 56 50 76z" fill="#1CB0F6"/>` : `<path d="M49 100Q26 130 46 166Q66 150 64 112z" fill="#FFC800"/><path d="M39 130Q34 152 46 166Q60 156 63 134z" fill="#1CB0F6"/>`)}
${mirror(`<circle cx="76" cy="90" r="25" fill="#fff"/>${happy ? `<path d="M66 92q12-15 23 0" fill="none" stroke="#27323A" stroke-width="7" stroke-linecap="round"/>` : `<circle cx="81" cy="91" r="12" fill="#27323A"/><circle cx="85" cy="86" r="4.5" fill="#fff"/>`}<path d="M78 183q-4 9-9 9M86 184v9" stroke="#FF9600" stroke-width="6" stroke-linecap="round"/>`)}
<path d="M100 92q19 1 17 18q-2 20-17 24q-15-4-17-24q-2-17 17-18z" fill="#33414B"/><path d="M91 103q4-6 10-6" fill="none" stroke="#7B8D99" stroke-width="4" stroke-linecap="round"/>${happy ? star(28, 34, 11, "#FFC800") + star(172, 30, 9, "#FFC800") + star(150, 12, 6, "#58CC02") + star(50, 10, 6, "#CE82FF") : ""}`;
add("bird", svg(200, 200, bird(false)), 280);
add("bird_happy", svg(200, 200, bird(true)), 320);

fs.writeFileSync(path.join(root, "src", "art.js"), "// Generado por scripts/art.mjs (npm run art). No editar a mano.\nexport const ART = " + JSON.stringify(art, null, 1) + ";\n");
// Icono propio: la guacamaya. No usa el logo ni la mascota de Duolingo.
fs.writeFileSync(path.join(root, "icon.png"), png(svg(256, 256, `<rect width="256" height="256" rx="58" fill="#58CC02"/><circle cx="128" cy="150" r="92" fill="#fff" fill-opacity=".16"/><g transform="translate(18 26) scale(1.1)">${bird(false)}</g>`), 256));
console.log(`${Object.keys(art).length} imágenes, ${Math.round(Object.values(art).reduce((n, v) => n + v.length, 0) / 1024)} KB`);
