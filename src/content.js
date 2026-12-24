// El lugar de este plugin es su propia pantalla: no agrega filas a Inicio.
export async function home() {
  return [];
}

// Un audio de Duolingo (palabra, frase de la guía, línea de un cuento o tramo de la radio): la ref es su dirección.
const AUDIO = /^https:\/\/(d1vq87e9lcf771\.cloudfront\.net|dyvwhs7jlfw68\.cloudfront\.net|stories-cdn\.duolingo\.com)\/[\w./%-]+$/;
export async function resolve(ref) {
  const url = String(ref).split("#")[0]; // el #n solo sirve para repetir la misma palabra
  const own = /^sfx:(ok|bad|done|chest)$/.exec(url); // sonidos propios, en la carpeta sfx/ del repositorio
  if (own) return { url: `https://raw.githubusercontent.com/xuper-plugin/kino-plugin-duolingo/main/sfx/${own[1]}.mp3`, mime: "audio/mpeg" };
  if (!AUDIO.test(url)) throw kino.error("not_found", "ref de audio desconocida");
  return { url, mime: "audio/mpeg" };
}
