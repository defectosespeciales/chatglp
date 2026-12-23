# ChatGLP

Estupidez Artificial. Una IA tonta de remate, borde y maleducada que empieza sin saber nada y solo aprende lo que le explicas. No usa ningún modelo de lenguaje.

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
| `pon música` / `pon un vídeo` | Algo al azar de Bandcamp / YouTube |

Cuanto más sabe, mejor habla: pasa de gruñir a dar la chapa como un cuñado de 1985.

## Qué hay aquí

- `index.html`, `css/`, `img/`, `sfx/`: la web, que sirve GitHub Pages.
- `js/cerebro.js`: el motor que aprende. `js/lengua.js` entiende frases, `js/frases.js` es su repertorio y `js/filtro.js` lo que se niega a aprender.
- `js/red.js`: una red neuronal hecha desde cero (1.024 entradas, 24 neuronas, 15 salidas) que adivina qué le quieres decir. `js/neuronas.js` la dibuja en la web.
- `red/`: los ejemplos con los que se entrena de fábrica. Se rehace con `node red/entrenar.js`; al hacerlo se pierden las correcciones que haya aprendido hablando, pero no lo demás.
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
