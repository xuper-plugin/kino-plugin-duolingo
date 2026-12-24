// El lugar de este plugin es su propia pantalla: no agrega filas a Inicio.
export async function home() {
  return [];
}

// Un audio de Duolingo (palabra, frase de la guía, línea de un cuento o tramo de la radio): la ref es su dirección.
const AUDIO = /^https:\/\/(d1vq87e9lcf771\.cloudfront\.net|dyvwhs7jlfw68\.cloudfront\.net|stories-cdn\.duolingo\.com)\/[\w./%-]+$/;
export async function resolve(ref) {
  const url = String(ref).split("#")[0]; // el #n solo sirve para repetir la misma palabra
  if (!AUDIO.test(url)) throw kino.error("not_found", "ref de audio desconocida");
  return { url, mime: "audio/mpeg" };
}
