// Entrena la red de fábrica: node red/entrenar.js
// Con un cerebro delante (node red/entrenar.js cerebro.json) no empieza de cero: sigue desde esa red
// con sus correcciones puestas, que así pasan a ser de fábrica en vez de perderse.
// Escribe js/red-base.js (los pesos) y js/red-repaso.js (lo que repasa al corregirla).
import { writeFileSync, existsSync, readFileSync } from "node:fs";
const aqui = (p) => new URL(p, import.meta.url);
if (!existsSync(aqui("../js/red-base.js"))) writeFileSync(aqui("../js/red-base.js"), "export const BASE = {};\n");
if (!existsSync(aqui("../js/red-repaso.js"))) writeFileSync(aqui("../js/red-repaso.js"), "export const REPASO = [], INTOCABLES = [];\n");
const { CLASES, OCULTAS, pesosVacios, rasgos, corregirPesos, propagar, empaquetar, cargar, vigente } = await import("../js/red.js");
const { generar } = await import("./ejemplos.js");
const { EXAMEN } = await import("./examen.js");

let s = 1985;
const azar = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
const mezclar = (l) => {
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
};
const nota = (w, l) => l.filter(([k, x]) => { const { o } = propagar(w, x); return o.indexOf(Math.max(...o)) === k; }).length / l.length;

const ejemplos = generar(azar);
const datos = ejemplos.map(([c, t]) => [CLASES.indexOf(c), rasgos(t)]);
const examen = EXAMEN.map(([c, t]) => [CLASES.indexOf(c), rasgos(t)]);
// Cada intención pesa parecido aunque tenga menos ejemplos.
const porClase = CLASES.map((_, k) => datos.filter((d) => d[0] === k));

let previa = null;
if (process.argv[2]) {
  previa = JSON.parse(readFileSync(process.argv[2], "utf8")).red;
  if (!vigente(previa)) throw new Error("Ese cerebro no tiene correcciones hechas sobre la red actual de js/red-base.js.");
}
const w = previa ? cargar(previa) : pesosVacios();
if (!previa) for (const p of ["W", "V"]) for (let i = 0; i < w[p].length; i++) w[p][i] = (azar() - 0.5) * (p === "W" ? 0.6 : 2 / Math.sqrt(OCULTAS));

// Si ya venía enseñada se repasa con suavidad, para que no olvide lo corregido.
const VUELTAS = previa ? 8 : 25;
const RITMO = previa ? 0.05 : 0.25;
for (let v = 0; v < VUELTAS; v++) {
  const ritmo = RITMO * (1 - v / VUELTAS) + 0.01;
  const tanda = mezclar(porClase.flatMap((l) => Array.from({ length: 250 }, () => l[Math.floor(azar() * l.length)])));
  let coste = 0;
  for (const [k, x] of tanda) {
    // Se apagan entradas al azar para que no dependa de una sola palabra.
    const filas = x.filas.filter(() => azar() > 0.25);
    coste += corregirPesos(w, { filas: filas.length ? filas : x.filas, valor: x.valor }, k, ritmo);
  }
  for (const p of ["W", "V"]) for (let i = 0; i < w[p].length; i++) w[p][i] *= 0.997;
  if (v % 8 === 0) console.log(`vuelta ${v + 1}: coste ${(coste / tanda.length).toFixed(3)}, entrenamiento ${(100 * nota(w, datos)).toFixed(1)} %, examen ${(100 * nota(w, examen)).toFixed(1)} %`);
}

const base = empaquetar(w);
const version = Number(String(Math.round(w.W.reduce((a, x) => a + Math.abs(x), 0) * 1000)));
writeFileSync(aqui("../js/red-base.js"), `// Generado por red/entrenar.js. No editar a mano.\nexport const BASE = ${JSON.stringify({ version, ...base })};\n`);

const repaso = CLASES.flatMap((c) => mezclar(ejemplos.filter((e) => e[0] === c && acierta(e))).slice(0, 10));
function acierta([c, t]) { const { o } = propagar(w, rasgos(t)); return o.indexOf(Math.max(...o)) === CLASES.indexOf(c); }
const INTOCABLES = [
  ["saludar", "hola"], ["despedirse", "adiós"], ["agradecer", "gracias"], ["asentir", "sí"], ["negar", "no"], ["negar", "eso es mentira"],
  ["musica", "pon música"], ["musica", "ponme una canción"], ["video", "pon un vídeo"], ["preguntar", "¿qué es un perro?"], ["preguntar", "¿los perros ladran?"],
  ["ensenar", "un perro es un animal"], ["ensenar", "los gatos comen ratones"], ["insultar", "eres tonto"], ["insultar", "imbécil"],
  ["piropear", "eres muy listo"], ["disculparse", "perdona"], ["reir", "jajaja"], ["inventar", "di algo"], ["charlar", "tengo hambre"],
];
for (const e of INTOCABLES) if (!acierta(e)) console.log("¡Intocable fallado!", e);
writeFileSync(aqui("../js/red-repaso.js"), `// Generado por red/entrenar.js. No editar a mano.\n// Lo que la red repasa y de lo que se examina cada vez que la corrigen.\nexport const REPASO = ${JSON.stringify(repaso)};\nexport const INTOCABLES = ${JSON.stringify(INTOCABLES)};\n`);
console.log(ejemplos.length, "ejemplos");
for (const [c, t] of EXAMEN) { const { o } = propagar(w, rasgos(t)); const k = o.indexOf(Math.max(...o)); if (CLASES[k] !== c) console.log(`falla: "${t}" → ${CLASES[k]} ${o[k].toFixed(2)} (era ${c})`); }
