// Dibuja el arte propio del plugin (botones del camino, banners e icono) y lo deja en src/art.js como PNG embebidos.
// Kino no pinta SVG, por eso se rasteriza aquí. Uso: npm run art
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const glyph = (name) => fs.readFileSync(path.join(root, "node_modules", "lucide-static", "icons", name + ".svg"), "utf8")
  .replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
const png = (svg, width) => new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();
const uri = (buf) => "data:image/png;base64," + buf.toString("base64");

const LEVELS = {
  skill: ["star", "#58CC02", "#46A302"], story: ["book-open", "#CE82FF", "#A568CC"], chest: ["gift", "#FF9600", "#CC7800"],
  duo_radio: ["headphones", "#1CB0F6", "#1899D6"], practice: ["dumbbell", "#FF86D0", "#D867AF"], unit_review: ["trophy", "#2BD9C5", "#1FA898"],
};
const button = (icon, top, side, ink) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
<ellipse cx="60" cy="68" rx="54" ry="48" fill="${side}"/><ellipse cx="60" cy="56" rx="54" ry="48" fill="${top}"/>
<path d="M20 44a44 38 0 0 1 34-24" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="7" stroke-linecap="round"/>
<g transform="translate(33 29) scale(2.25)" fill="${icon === "star" ? ink : "none"}" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${glyph(icon)}</g></svg>`;

const art = {};
for (const [type, [icon, top, side]] of Object.entries(LEVELS)) {
  art[type] = uri(png(button(icon, top, side, "#fff"), 120));
  art[type + "_off"] = uri(png(button(icon, "#37464F", "#2A363D", "#6B7F89"), 120));
}
art.done = uri(png(button("check", "#FFC800", "#D9A400", "#fff"), 120));

const BANNERS = { INTRO: ["#2F7D0B", "#3F9A12"], A1: ["#2F7D0B", "#3F9A12"], A2: ["#0B5F8F", "#0F7AB5"], B1: ["#6B35A0", "#8447C0"], B2: ["#9A4600", "#B85A08"] };
for (const [level, [a, b]] of Object.entries(BANNERS)) {
  art["banner_" + level] = uri(png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="320" height="100" fill="url(#g)"/><circle cx="292" cy="12" r="46" fill="#fff" fill-opacity=".08"/><circle cx="246" cy="98" r="30" fill="#fff" fill-opacity=".07"/></svg>`, 480));
}
fs.writeFileSync(path.join(root, "src", "art.js"), "// Generado por scripts/art.mjs (npm run art). No editar a mano.\nexport const ART = " + JSON.stringify(art, null, 1) + ";\n");

// Icono propio: dos globos de diálogo. No usa el logo ni la mascota de Duolingo.
fs.writeFileSync(path.join(root, "icon.png"), png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" rx="58" fill="#58CC02"/>
<path d="M52 58h92a22 22 0 0 1 22 22v44a22 22 0 0 1-22 22H98l-30 26v-26H52a22 22 0 0 1-22-22V80a22 22 0 0 1 22-22z" fill="#fff"/>
<path d="M126 112h78a22 22 0 0 1 22 22v38a22 22 0 0 1-22 22h-10v26l-30-26h-38a22 22 0 0 1-22-22v-38a22 22 0 0 1 22-22z" fill="#1CB0F6"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="10"><path d="M66 122l20-44 20 44M73 108h26" stroke="#3C8A00"/><path d="M146 136h38M165 126v10M178 136c-4 18-16 30-32 38M152 148c6 12 18 22 32 26" stroke="#fff"/></g></svg>`, 256));
const total = Object.values(art).reduce((n, v) => n + v.length, 0);
console.log(Object.keys(art).length + " imágenes, " + Math.round(total / 1024) + " KB; botón mayor " + Math.round(Math.max(...Object.keys(LEVELS).map((k) => art[k].length)) / 1024) + " KB");
