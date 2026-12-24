// Sonidos propios del plugin, hechos de notas puras (ninguno sale de la app de Duolingo). Necesita ffmpeg. Uso: npm run sfx
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const RATE = 44100, note = (n) => 440 * 2 ** ((n - 69) / 12);
// [nota MIDI, inicio en s, duración en s, volumen]
const SOUNDS = {
  ok: [[76, 0, 0.16, 0.5], [83, 0.1, 0.5, 0.6]],
  bad: [[58, 0, 0.2, 0.55], [52, 0.15, 0.45, 0.6]],
  done: [[72, 0, 0.2, 0.45], [76, 0.13, 0.2, 0.45], [79, 0.26, 0.2, 0.45], [84, 0.39, 0.9, 0.5], [76, 0.39, 0.9, 0.25], [79, 0.39, 0.9, 0.25]],
  chest: [[79, 0, 0.12, 0.35], [83, 0.07, 0.12, 0.35], [86, 0.14, 0.12, 0.35], [91, 0.21, 0.7, 0.45], [95, 0.29, 0.6, 0.25]],
};
fs.mkdirSync("sfx", { recursive: true });
for (const [name, notes] of Object.entries(SOUNDS)) {
  const total = Math.max(...notes.map(([, at, len]) => at + len)) + 0.05, pcm = Buffer.alloc(Math.ceil(total * RATE) * 2);
  for (let i = 0; i < pcm.length / 2; i++) {
    const t = i / RATE;
    let v = 0;
    for (const [n, at, len, gain] of notes) {
      const x = t - at;
      if (x < 0 || x > len) continue;
      const w = 2 * Math.PI * note(n) * x, env = Math.min(1, x / 0.006) * Math.exp((-4.5 * x) / len) * Math.min(1, (len - x) / 0.02);
      v += gain * env * (Math.sin(w) + 0.35 * Math.sin(2 * w) + 0.12 * Math.sin(3 * w));
    }
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * 0.7)) * 32767), i * 2);
  }
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", "-", "-b:a", "64k", `sfx/${name}.mp3`], { input: pcm });
}
