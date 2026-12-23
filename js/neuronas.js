// El dibujo de la red: entradas, las 24 neuronas y lo que ha decidido.
// No es un adorno: cada punto se enciende con la activación real de ese mensaje.
import { CLASES, OCULTAS, rasgos } from "./red.js";

const CREE = {
  ensenar: "es una lección", preguntar: "es una pregunta", insultar: "es un insulto", saludar: "es un saludo", despedirse: "es una despedida",
  agradecer: "es un agradecimiento", piropear: "es un piropo", reir: "es una risa", negar: "me corriges", asentir: "me das la razón",
  musica: "quieres música", video: "quieres un vídeo", inventar: "quieres que hable", disculparse: "es una disculpa", charlar: "es charla de ascensor",
};
// Lo que se le dice al elegir cada opción. Es un mensaje normal: también vale escribirlo a mano.
const CORRIGE = {
  ensenar: "te estaba enseñando algo", preguntar: "eso era una pregunta", insultar: "eso era un insulto", saludar: "eso era un saludo",
  despedirse: "eso era una despedida", agradecer: "eso era un agradecimiento", piropear: "eso era un piropo", reir: "eso era una risa",
  negar: "eso era una corrección", asentir: "te estaba dando la razón", musica: "quería música", video: "quería un vídeo",
  inventar: "quería una frase", disculparse: "eso era una disculpa", charlar: "eso era por hablar",
};
const NS = "http://www.w3.org/2000/svg";
const GRUPOS = 12;
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

function pinta(padre, tipo, datos) {
  const e = document.createElementNS(NS, tipo);
  for (const [k, v] of Object.entries(datos)) e.setAttribute(k, v);
  padre.append(e);
  return e;
}

export function montarNeuronas(decir) {
  const svg = document.getElementById("red");
  const texto = document.getElementById("cree");
  const lista = document.getElementById("corrige");
  const fila = (i, n) => 8 + (i * 134) / (n - 1);
  const posO = (j) => [96 + (j % 2) * 34, fila(j, OCULTAS)];
  const posS = (k) => [236, fila(k, CLASES.length)];

  const cables = pinta(svg, "g", { class: "cables" });
  const entradas = Array.from({ length: GRUPOS }, (_, i) => pinta(svg, "circle", { cx: 46, cy: fila(i, GRUPOS), r: 3.5 }));
  const ocultas = Array.from({ length: OCULTAS }, (_, j) => pinta(svg, "circle", { cx: posO(j)[0], cy: posO(j)[1], r: 4.5 }));
  const salidas = CLASES.map((_, k) => pinta(svg, "circle", { cx: posS(k)[0], cy: posS(k)[1], r: 3.5 }));
  const enciende = (c, v) => (c.style.fillOpacity = Math.max(0.08, Math.min(1, Math.abs(v))));
  [...entradas, ...ocultas, ...salidas].forEach((c) => enciende(c, 0));

  for (const c of CLASES) lista.add(new Option(CORRIGE[c][0].toUpperCase() + CORRIGE[c].slice(1), c));
  lista.addEventListener("change", () => {
    const c = lista.value;
    lista.value = "";
    if (c) decir(CORRIGE[c]);
  });

  let reloj;
  function cavilar(mensaje) {
    clearInterval(reloj);
    lista.hidden = true;
    texto.textContent = "Pensando… me duele";
    cables.replaceChildren();
    const x = new Set(rasgos(mensaje).filas.map((f) => f % GRUPOS));
    entradas.forEach((c, i) => enciende(c, x.has(i) ? 1 : 0));
    salidas.forEach((c) => enciende(c, 0));
    if (!quieto) reloj = setInterval(() => ocultas.forEach((c) => enciende(c, Math.random() ** 2)), 110);
  }

  function mostrar(red) {
    clearInterval(reloj);
    if (!red) {
      ocultas.forEach((c) => enciende(c, 0));
      texto.textContent = "Neuronas en huelga";
      return;
    }
    ocultas.forEach((c, j) => enciende(c, red.ocultas[j]));
    salidas.forEach((c, k) => enciende(c, red.salidas[k]));
    const [x2, y2] = posS(CLASES.indexOf(red.clase));
    red.ocultas.forEach((h, j) => {
      const [x1, y1] = posO(j);
      if (Math.abs(h) > 0.3) pinta(cables, "line", { x1, y1, x2, y2, "stroke-opacity": Math.abs(h) * 0.35 });
    });
    texto.textContent = `Creo que ${CREE[red.clase]}` + ` (${Math.round(red.seguridad * 100)} %)`;
    lista.hidden = false;
  }
  return { cavilar, mostrar };
}
