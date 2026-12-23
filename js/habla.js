// Cómo ChatGLP aprende a hablar por imitación, sin plantillas.
//
// De cada frase que oye solo apunta qué palabra sigue a cuál y cuántas veces:
//   habla: { "^": { el: 2 }, el: { perro: 1, sol: 1 }, perro: { ladra: 1 }, ladra: { ".": 1 } }
// "^" es el principio de una frase y "." el final. Para inventar, va saltando de palabra en palabra.
import { normalizar, trocear, claveDe, analizar, DETERMINANTES, VERBOS, RELLENO } from "./lengua.js";
import { motivoVeto, acusa } from "./filtro.js";

const MAX_PALABRAS = 3000;
const MAX_SALIDAS = 30;
const MAX_FUERZA = 9;
const MINIMO = 20;

const tiene = (o, k) => Object.hasOwn(o, k);
const INTIMO =
  /\b(?:mis?|nuestr[oa]s?|soy|estoy|vivo|trabajo|naci|tengo|cobro|gano|me (?:llamo|duele|han|he)|novi[oa]|marido|exmujer|ex|calle|telefono|movil|direccion|dni|contraseña|clave|enferm[oa]|cancer|embarazada|medico|hospital|sueldo|cuenta)\b/;

export const vocabulario = (c) => Object.keys(c.habla).length;

/** ¿Se puede imitar esta frase sin airear la vida de nadie? */
function imitable(c, texto, nombre) {
  const n = normalizar(texto);
  const p = n.split(" ");
  if (p.length < 3 || p.length > 18 || /[¿?\d@/]/.test(texto)) return false;
  if (motivoVeto(texto) || INTIMO.test(n)) return false;
  if (/^(?:olvida|borra|cuando|si te|te llamas|tu nombre|ayuda|pon|busca|eso es|no es|muy bien|di algo|dime|habla|inventa)\b/.test(n)) return false;
  if (nombre && (" " + n + " ").includes(" " + normalizar(nombre) + " ")) return false;
  // Un nombre propio solo vale si ya es algo que le han enseñado. El resto podría ser gente.
  const palabras = texto.match(/[\p{L}]+/gu) || [];
  const propio = (w) => /^\p{Lu}/u.test(w) && !tiene(c.conceptos, claveDe(w));
  if (palabras.slice(1).some(propio)) return false;
  const w = palabras[0];
  const comun = (x) => DETERMINANTES.has(x) || RELLENO.has(x) || VERBOS.has(x);
  return !(propio(w) && !comun(normalizar(w)) && analizar(texto)?.sujeto?.det === "");
}

function limpiar(c, texto) {
  return (texto.match(/\p{L}+/gu) || []).map((w) => {
    const k = claveDe(w);
    const nombre = tiene(c.conceptos, k) && c.conceptos[k].d === "" ? c.conceptos[k].n : "";
    return /^\p{Lu}/u.test(nombre) ? nombre : w.toLowerCase();
  });
}

function enlazar(c, a, b, cuanto = 1) {
  if (!tiene(c.habla, a)) {
    if (cuanto < 0) return;
    if (vocabulario(c) >= MAX_PALABRAS) olvidarPalabra(c, laMasFloja(c));
    c.habla[a] = {};
  }
  const s = c.habla[a];
  if (!tiene(s, b)) {
    if (cuanto < 0) return;
    const ks = Object.keys(s);
    if (ks.length >= MAX_SALIDAS) delete s[ks.reduce((x, y) => (s[y] < s[x] ? y : x))];
    s[b] = 0;
  }
  s[b] = Math.min(MAX_FUERZA, s[b] + cuanto);
  if (s[b] <= 0) delete s[b];
  if (!Object.keys(s).length) delete c.habla[a];
}

function laMasFloja(c) {
  const peso = (k) => Object.values(c.habla[k]).reduce((a, b) => a + b, 0);
  return Object.keys(c.habla).filter((k) => k !== "^").reduce((a, b) => (peso(b) < peso(a) ? b : a));
}

function olvidarPalabra(c, palabra) {
  delete c.habla[palabra];
  for (const k of Object.keys(c.habla)) {
    delete c.habla[k][palabra];
    if (!Object.keys(c.habla[k]).length) delete c.habla[k];
  }
}

/** Olvidar un concepto también borra sus palabras de lo que inventa. */
export function olvidarHabla(c, texto) {
  const claves = new Set(trocear(texto).filter((p) => !RELLENO.has(p)).map(claveDe));
  for (const k of Object.keys(c.habla)) if (k !== "^" && claves.has(claveDe(k))) olvidarPalabra(c, k);
}

/** Aprende de lo que le dicen, frase a frase. Devuelve si ha aprendido algo. */
export function escuchar(c, mensaje, nombre = "") {
  let algo = false;
  for (const f of mensaje.split(/(?<=[.;!?])\s+/).slice(0, 5)) {
    if (!imitable(c, f, nombre)) continue;
    const p = ["^", ...limpiar(c, f), "."];
    for (let i = 1; i < p.length; i++) enlazar(c, p[i - 1], p[i]);
    algo = true;
  }
  return algo;
}

/** Premia o castiga una frase que inventó: así acaba hablando como le gusta a la gente. */
export function valorar(c, frase, cuanto) {
  const p = ["^", ...limpiar(c, frase), "."];
  for (let i = 1; i < p.length; i++)
    if (tiene(c.habla, p[i - 1]) && tiene(c.habla[p[i - 1]], p[i])) enlazar(c, p[i - 1], p[i], cuanto);
}

/** Inventa una frase, a ser posible sobre `tema`. Devuelve null si no le sale ninguna decente. */
export function inventar(c, azar, tema = "") {
  if (vocabulario(c) < MINIMO) return null;
  const palabraTema = tema && Object.keys(c.habla).find((k) => claveDe(k) === tema);
  for (let intento = 0; intento < 30; intento++) {
    const sobreTema = palabraTema && intento < 12;
    const frase = tirar(c, azar, sobreTema ? palabraTema : "");
    if (frase) return frase;
  }
  return null;
}

/** Va saltando de palabra en palabra, desde el principio o desde `palabra`. Null si no sale nada decente. */
function tirar(c, azar, palabra) {
  const frase = [];
  let en = "^";
  let cruces = 0;
  if (palabra) {
    const antes = Object.keys(c.habla).filter((k) => DETERMINANTES.has(normalizar(k)) && tiene(c.habla[k], palabra));
    if (antes.length) frase.push(antes[Math.floor(azar() * antes.length)]);
    frase.push((en = palabra));
  }
  while (en !== "." && frase.length < 16) {
    const salidas = tiene(c.habla, en) ? Object.entries(c.habla[en]) : [[".", 1]];
    if (en !== "^" && salidas.length > 1) cruces++;
    let x = azar() * salidas.reduce((s, [, f]) => s + f, 0);
    en = (salidas.find(([, f]) => (x -= f) < 0) || salidas.at(-1))[0];
    if (en !== ".") frase.push(en);
  }
  return en === "." && vale(c, frase, cruces) ? frase.join(" ") : null;
}

const COLGADA = /\s(?:quien|cuando|como|se|no|su|sus|si|cada|mas|sin|sobre|donde|le|lo|me|te|casi)$/;

/**
 * Una ida de olla que toque alguna de estas palabras. Van por orden: primero lo que le han preguntado y luego lo que se le parece.
 * `pasa` descarta lo que no venga a cuento. Si no conoce ninguna palabra, desvaría de lo que sea.
 */
export function desvariar(c, azar, palabras, pasa = () => true) {
  if (vocabulario(c) < MINIMO) return null;
  const claves = [...new Set(palabras.map((p) => claveDe(p)))];
  const conocidas = Object.keys(c.habla).filter((k) => k !== "^" && !VERBOS.has(normalizar(k)) && !RELLENO.has(normalizar(k)));
  const semillas = claves.map((x) => conocidas.filter((k) => claveDe(k) === x)).filter((l) => l.length);
  const sirve = (f) => f && f.split(" ").length <= 11 && !COLGADA.test(normalizar(f)) && pasa(f);
  // La primera semilla sale más, pero no siempre, para que no se repita.
  for (let i = 0; semillas.length && i < 60; i++) {
    const lista = semillas[azar() < 0.4 ? 0 : Math.floor(azar() * semillas.length)];
    const palabra = lista[Math.floor(azar() * lista.length)];
    let frase = tirar(c, azar, palabra);
    if (!frase) continue;
    const ficha = c.conceptos[claveDe(palabra)];
    if (frase.startsWith(palabra) && ficha?.d && normalizar(ficha.n) === normalizar(palabra)) frase = `${ficha.d} ${frase}`;
    if (sirve(frase)) return frase.replace(/ Dos\b/g, " dos");
  }
  for (let i = 0; i < 20; i++) {
    const frase = tirar(c, azar, "");
    if (sirve(frase)) return frase;
  }
  return null;
}

function vale(c, frase, cruces) {
  // Sin cruces estaría repitiendo palabra por palabra lo que dijo alguien.
  if (!cruces || frase.length < 3 || frase.length > 14) return false;
  if (/^(?:de|del|a|al|en|con|para|por|que|y|o|el|la|los|las|un|una|es|son|muy)$/.test(normalizar(frase.at(-1)))) return false;
  if (frase.some((p, i) => p === frase[i - 1])) return false;
  if (new Set(frase).size < frase.length - 2) return false;
  const texto = frase.join(" ");
  if (motivoVeto(texto)) return false;
  // Mezclando palabras inocentes puede salir una acusación que nadie ha hecho.
  const nombraAlguien = frase.some((p) => /^\p{Lu}/u.test(p) || (tiene(c.conceptos, claveDe(p)) && c.conceptos[claveDe(p)].d === ""));
  return !(nombraAlguien && acusa(texto));
}
