# Kinolingo para Kino

Plugin de [Kino](https://kinotvapp.github.io/kino-plugins/) para aprender idiomas con el contenido de Duolingo: el camino
de cada curso, la lección de cada nivel, los cuentos con sus preguntas, los programas de radio, la guía de cada unidad y los audios.

No es de Duolingo ni tiene relación con Duolingo. No desbloquea funciones de pago.

- Cada curso usa una cuenta anónima gratuita que se crea al abrirlo y queda guardada solo en ese dispositivo. Si se
  desinstala el plugin, ese avance se pierde.
- Al terminar una lección, el resultado (según tu primer intento en cada ejercicio) se guarda en esa cuenta.
- Las palabras, frases y programas de radio suenan en la misma pantalla. Los sonidos de acierto, error, final y cofre son
  propios (carpeta `sfx/`), no de Duolingo. Las preguntas de radio con imágenes se saltan: vienen en SVG y Kino no lo dibuja.
- Pide Kino 0.9.95 o más nuevo.
- Vibra al tocar, acertar y fallar en los Kino que dan vibración a los plugins (después de la 1.1.1).

## Desarrollo

    npm install
    npm run art        # vuelve a dibujar src/art.js e icon.png
    npm run sfx        # vuelve a crear los sonidos de sfx/ (pide ffmpeg)
    npm test
    npm run validate
    npm run push                # instala el plugin en el dispositivo conectado por adb (Kino en modo desarrollador)
    npm run push -- --watch     # lo vuelve a instalar cada vez que guardas
