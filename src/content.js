// El lugar de este plugin es su propia pantalla: no agrega filas a Inicio.
export async function home() {
  return [];
}

// Un audio de Duolingo (palabra, frase de la guía o línea de un cuento): la ref es su dirección.
const AUDIO = /^https:\/\/(d1vq87e9lcf771\.cloudfront\.net|stories-cdn\.duolingo\.com)\/[\w./-]+$/;
export async function resolve(ref) {
  if (!AUDIO.test(ref)) throw kino.error("not_found", "ref de audio desconocida");
  return { url: ref, mime: "audio/mpeg" };
}
