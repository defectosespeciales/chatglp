// El perceptrón multicapa de ChatGLP, desde cero y sin librerías.
//
//   mensaje → 1024 entradas (trozos de palabras) → 24 neuronas → 15 intenciones
//
// Viene entrenado de fábrica con red/ejemplos.js (ver red/entrenar.js) y sigue aprendiendo
// con cada corrección. En el cerebro solo se guarda la diferencia con la fábrica:
//   red: { base, n, W: { fila: "3,-1,…" }, V: "…", bh: "…", bo: "…" }  (centésimas)
import { normalizar, raiz } from "./lengua.js";
import { BASE } from "./red-base.js";
import { REPASO, INTOCABLES } from "./red-repaso.js";

export const CLASES = [
  "ensenar", "preguntar", "insultar", "saludar", "despedirse", "agradecer", "piropear", "reir",
  "negar", "asentir", "musica", "video", "inventar", "disculparse", "charlar",
];
export const ENTRADAS = 1024;
export const OCULTAS = 24;
const SALIDAS = CLASES.length;
const TOPE = 1.5; // Cuánto puede alejarse cada peso de la fábrica.

function hueco(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0 & (ENTRADAS - 1);
}

/** Qué entradas se encienden con un mensaje. Todas valen lo mismo y suman norma 1. */
export function rasgos(texto) {
  const crudo = String(texto).slice(0, 400);
  const p = normalizar(crudo).split(" ").filter(Boolean).slice(0, 40);
  const s = new Set();
  const pon = (k) => s.add(hueco(k));
  p.forEach((w, i) => {
    pon("p" + w);
    pon("r" + raiz(w));
    if (i < 3) pon(i + "_" + w);
    pon("b" + (p[i - 1] || "^") + " " + w);
    const g = `<${w}>`;
    if (w.length > 3) for (let j = 0; j + 4 <= g.length; j++) pon("g" + g.slice(j, j + 4));
  });
  if (p.length) pon("f" + p.at(-1));
  if (/[¿?]/.test(crudo)) ["?1", "?2", "?3", "?4"].forEach(pon);
  if (/!|¡/.test(crudo)) pon("!");
  pon("l" + Math.min(6, Math.ceil(p.length / 2)));
  const filas = [...s];
  return { filas, valor: 1 / Math.sqrt(filas.length) };
}

export const pesosVacios = () => ({
  W: new Float32Array(ENTRADAS * OCULTAS),
  V: new Float32Array(OCULTAS * SALIDAS),
  bh: new Float32Array(OCULTAS),
  bo: new Float32Array(SALIDAS),
});

export function propagar(w, { filas, valor }) {
  const h = new Float32Array(OCULTAS);
  for (let j = 0; j < OCULTAS; j++) {
    let z = w.bh[j];
    for (const f of filas) z += w.W[f * OCULTAS + j] * valor;
    h[j] = Math.tanh(z);
  }
  const o = new Float32Array(SALIDAS);
  let max = -Infinity;
  for (let k = 0; k < SALIDAS; k++) {
    let z = w.bo[k];
    for (let j = 0; j < OCULTAS; j++) z += h[j] * w.V[j * SALIDAS + k];
    o[k] = z;
    if (z > max) max = z;
  }
  let suma = 0;
  for (let k = 0; k < SALIDAS; k++) suma += o[k] = Math.exp(o[k] - max);
  for (let k = 0; k < SALIDAS; k++) o[k] /= suma;
  return { h, o };
}

/** Un paso de retropropagación. */
export function corregirPesos(w, x, clase, ritmo, suave = 0.08) {
  // "suave" evita que se crea infalible: así la seguridad que dice tener significa algo.
  const { h, o } = propagar(w, x);
  const dh = new Float32Array(OCULTAS);
  for (let k = 0; k < SALIDAS; k++) {
    const d = o[k] - ((k === clase ? 1 - suave : 0) + suave / SALIDAS);
    for (let j = 0; j < OCULTAS; j++) {
      dh[j] += d * w.V[j * SALIDAS + k];
      w.V[j * SALIDAS + k] -= ritmo * d * h[j];
    }
    w.bo[k] -= ritmo * d;
  }
  for (let j = 0; j < OCULTAS; j++) {
    const d = ritmo * dh[j] * (1 - h[j] * h[j]);
    w.bh[j] -= d;
    for (const f of x.filas) w.W[f * OCULTAS + j] -= d * x.valor;
  }
  return -Math.log(o[clase] + 1e-9);
}

// ---------- fábrica ----------

const PARTES = ["W", "V", "bh", "bo"];
let fabrica = null;
export function deFabrica() {
  if (fabrica) return fabrica;
  fabrica = pesosVacios();
  for (const p of PARTES) {
    const bytes = atob(BASE[p].datos);
    for (let i = 0; i < fabrica[p].length; i++) fabrica[p][i] = ((bytes.charCodeAt(i) << 24) >> 24) * BASE[p].escala;
  }
  return fabrica;
}

export function empaquetar(w) {
  const r = {};
  for (const p of PARTES) {
    const max = w[p].reduce((a, x) => Math.max(a, Math.abs(x)), 0) || 1;
    let s = "";
    for (const x of w[p]) s += String.fromCharCode(Math.round((x / max) * 127) & 255);
    r[p] = { escala: Number((max / 127).toPrecision(6)), datos: btoa(s) };
  }
  return r;
}

// ---------- lo que aprende hablando ----------

const leer = (s) => (typeof s === "string" && s ? s.split(",").map((n) => Number(n) / 100 || 0) : []);
const escribir = (v) => (v.some((x) => Math.abs(x) >= 0.005) ? Array.from(v, (x) => Math.round(x * 100)).join(",") : "");

/** Las correcciones solo valen sobre la red de fábrica con la que se hicieron. */
export function vigente(red) {
  return red && red.base === BASE.version ? red : null;
}

export function cargar(red) {
  const f = deFabrica();
  const w = { W: f.W.slice(), V: f.V.slice(), bh: f.bh.slice(), bo: f.bo.slice() };
  if (vigente(red)) {
    for (const [fila, s] of Object.entries(red.W)) leer(s).forEach((x, j) => (w.W[fila * OCULTAS + j] += x));
    for (const p of ["V", "bh", "bo"]) leer(red[p]).forEach((x, i) => (w[p][i] += x));
  }
  return w;
}

function guardar(w, n) {
  const f = deFabrica();
  const dif = (p) => w[p].map((x, i) => x - f[p][i]);
  const W = {};
  const d = dif("W");
  for (let i = 0; i < ENTRADAS; i++) {
    const s = escribir(d.subarray(i * OCULTAS, (i + 1) * OCULTAS));
    if (s) W[i] = s;
  }
  return { base: BASE.version, n, W, V: escribir(dif("V")), bh: escribir(dif("bh")), bo: escribir(dif("bo")) };
}

/** Qué cree que le están diciendo. */
export function mirar(red, texto) {
  const f = deFabrica();
  const x = rasgos(texto);
  let w = f;
  if (vigente(red)) {
    // Solo hacen falta las filas encendidas, así que no se copia la red entera.
    const W = {};
    for (const fila of x.filas) {
      const extra = leer(red.W[fila]);
      for (let j = 0; j < OCULTAS; j++) W[fila * OCULTAS + j] = f.W[fila * OCULTAS + j] + (extra[j] || 0);
    }
    const mas = (p) => {
      const e = leer(red[p]);
      return e.length ? f[p].map((v, i) => v + (e[i] || 0)) : f[p];
    };
    w = { W, V: mas("V"), bh: mas("bh"), bo: mas("bo") };
  }
  const { h, o } = propagar(w, x);
  const k = o.indexOf(Math.max(...o));
  return { clase: CLASES[k], seguridad: o[k], ocultas: h, salidas: o };
}

let examen = null;
function preparar() {
  examen ||= {
    repaso: REPASO.map(([c, t]) => [CLASES.indexOf(c), rasgos(t)]),
    intocables: INTOCABLES.map(([c, t]) => [CLASES.indexOf(c), rasgos(t)]),
  };
  return examen;
}
const acierta = (w, [k, x]) => {
  const { o } = propagar(w, x);
  return o.every((v, i) => i === k || v < o[k]);
};

/**
 * Aprende que `texto` era `clase`. Mientras tanto repasa ejemplos de fábrica para no olvidarlos,
 * y al final se examina: si ha empeorado, lo deja como estaba y devuelve null.
 */
export function aprender(red, texto, clase, azar = Math.random) {
  const k = CLASES.indexOf(clase);
  const x = rasgos(texto);
  if (k < 0 || !normalizar(texto)) return null;
  const { repaso, intocables } = preparar();
  const f = deFabrica();
  const estudio = [...repaso, ...intocables, ...intocables];
  // Primero con ganas; si así se estropea, otra vez más despacio.
  for (const ritmo of [0.25, 0.1]) {
    const w = cargar(red);
    for (let v = 0; v < 60; v++) {
      corregirPesos(w, x, k, ritmo);
      for (let i = 0; i < 6; i++) {
        const [c, y] = estudio[Math.floor(azar() * estudio.length)];
        corregirPesos(w, y, c, ritmo / 2);
      }
      if (v > 3 && propagar(w, x).o[k] > 0.8) break;
    }
    for (const p of PARTES) for (let i = 0; i < w[p].length; i++) w[p][i] = Math.max(f[p][i] - TOPE, Math.min(f[p][i] + TOPE, w[p][i]));
    const sano = intocables.every((e) => acierta(w, e)) && repaso.filter((e) => acierta(w, e)).length >= repaso.length * 0.93;
    if (sano) return guardar(w, (vigente(red)?.n || 0) + 1);
  }
  return null;
}
