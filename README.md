# ChatGLP

Estupidez Artificial. Una IA tonta de remate, borde y maleducada que empieza sin saber nada y aprende lo que le explicas. Si no sabe algo, lo mira refunfuñando en la Wikipedia. No usa ningún modelo de lenguaje.

## Cómo se le habla

| Le dices | Hace |
|---|---|
| `un perro es un animal` | Se lo aprende |
| `¿qué es un perro?` | Lo suelta, o pregunta si no lo sabe |
| `eso es mentira` | Olvida lo último que ha dicho o aprendido |
| `cuando te diga hola, di qué pasa` | Aprende a contestar eso |
| `di algo` | Inventa una frase imitando cómo le hablan. Dile `bien` o `mal` y aprende |
| `eso era un insulto`, `te estaba saludando` | Corrige a sus neuronas y vuelve a contestar |
| `olvida el perro` | Lo borra de la cabeza |
| `olvida que el perro es un animal` | Borra solo ese dato |
| `no, es verde` | Cambia lo que acaba de decir por lo correcto |
| `pon música` / `pon un vídeo` | Algo al azar de Bandcamp / YouTube |

Cuanto más sabe, mejor habla: pasa de gruñir a dar la chapa como un cuñado de 1985.

## Qué hay aquí

- `index.html`, `css/`, `img/`, `sfx/`: la web, que sirve GitHub Pages.
- `js/cerebro.js`: el motor que aprende. `js/lengua.js` entiende frases, `js/frases.js` es su repertorio y `js/filtro.js` lo que se niega a aprender.
- `js/preguntas.js`: averigua qué le preguntas (quién, cuánto, dónde...), busca la respuesta en lo que sabe y detecta las trampas.
- `js/memoria.js`: compara lo que le cuentan con lo que ya sabía, para reforzarlo, corregirlo u olvidarlo.
- `js/enciclopedia.js`: cuando no sabe algo lo busca en la Wikipedia en español, se queda con una frase y enlaza el artículo (textos con licencia CC BY-SA 4.0). Lo que le enseña la gente manda sobre lo que lee, y de personas vivas no guarda nada.
- `js/idas.js`: cuenta lo leído a su manera. Primero el dato, sin adornos, y detrás una ida de olla que se inventa él sobre el mismo tema. Con muertes y desgracias, solo el dato.
- `js/red.js`: una red neuronal hecha desde cero (1.024 entradas, 24 neuronas, 15 salidas) que adivina qué le quieres decir. `js/neuronas.js` la dibuja en la web.
- `red/`: los ejemplos con los que se entrena de fábrica. Se rehace con `node red/entrenar.js cerebro.json`, que sigue desde la red actual y conserva el efecto de lo que se le haya corregido hablando (sin el archivo, empieza de cero). Se probó con 24, 48 y 96 neuronas y acertaban lo mismo con frases nuevas (116, 117 y 116 de 150 de media, con 5 entrenamientos cada una), así que se quedó en 24.
- `js/habla.js`: cómo inventa frases. Solo apunta qué palabra sigue a cuál, no guarda los mensajes. Se salta las frases con datos íntimos o nombres que no conoce.
- `worker/`: el servidor de Cloudflare. Guarda el cerebro común en JSON y busca canciones y vídeos.
- `js/config.js`: la dirección de ese servidor. Si está vacía, funciona en modo de prueba y lo olvida todo al cerrar.

El cerebro completo se puede ver y descargar en `/cerebro.json` del servidor. Es público: no le cuentes secretos.

## Probarlo en tu ordenador

    npm install
    npm test
    npm run worker   # el cerebro, en http://localhost:8787
    npm run web      # la web, en http://localhost:8080/?local

Para los vídeos en local, crea un archivo `.dev.vars` con `YOUTUBE_KEY=tu-clave`. No se sube a GitHub.
