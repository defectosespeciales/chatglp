// Cómo entiende ChatGLP una pregunta y dónde busca la respuesta.
//
// No hay respuestas escritas aquí: solo gramática. Una pregunta se desmonta en tres cosas, venga dicha como venga:
//   · qué clase de respuesta pide (una persona, un sitio, una fecha, un número, un color...)
//   · qué palabras tienen que aparecer sí o sí en lo que sepa ("pintó", "Meninas")
//   · de qué tipo es la cosa por la que preguntan ("¿qué PLANETA es rojo?")
// Después repasa todo lo que le han enseñado y se queda con la frase que encaja. Si no encaja ninguna, no lo sabe.
import { DETERMINANTES, VERBOS, esPasado, normalizar, pares, singular } from "./lengua.js";

const conjunto = (texto) => new Set(texto.trim().split(/\s+/));
const mapa = (texto) => new Map(texto.trim().split(/\n/).flatMap((l) => {
  const [a, b] = l.trim().split(": ");
  return b.split(" ").map((x) => [x, a]);
}));

// ---------- reducir cada palabra a su raíz ----------

const NUMERO = "(?:\\d[\\d.,]*|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\\w+|veint\\w+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|\\w+cient[oa]s|quinient[oa]s|mil|millon|millones|medi[oa]|ningun[oa]?|much[oa]s)";
const CIFRAS = new RegExp(`^${NUMERO}$`);
const ES_CIFRA = (p) => CIFRAS.test(p) && !/^(?:una?|much[oa]s|medi[oa])$/.test(p);

// Lo que no sale quitando terminaciones. Cada palabra suelta de la derecha vale lo mismo que la de la izquierda.
const IRREGULARES = mapa(`
  ser: ser es son era eran fue fueron sea sido seria somos eres soy
  estar: estar esta estan estaba estaban estuvo estuvieron
  hac: hacer hace hacen hizo hicieron hacia hacian hecho hecha hechos hechas haga hacemos
  tener: tener tiene tienen tenia tenian tuvo tuvieron tengan tenga lleva llevan llevaba con
  dec: decir dice dicen dijo dijeron decia decian
  da: dar da dan dio dieron daba daban
  ir: ir va van iba iban
  ver: ver ve ven veia vio vieron
  pod: poder puede pueden podia podian pudo pudieron
  pon: poner pone ponen puso pusieron ponia
  compon: componer compone componen compuso compusieron componia componian
  ca: caer cae caen cayo cayeron caigan caiga caia
  nac: nacer nace nacen nacio nacieron nacido nacida nacia
  mor: morir muere mueren murio murieron
  constr: construir construye construyen construyo construyeron construia
  destr: destruir destruye destruyen destruyo destruyeron
  cuadrad: cuadrado cuadrada cuadrados cuadradas
  hu: huir huye huyen huyo
  col: color colores
  rey: rey reyes
  pez: pez peces
  luz: luz luces
  mar: mar mares
  mas: mas
  primer: primer primero primera primeros primeras`);

// Palabras distintas que para él son la misma.
const IGUALES = mapa(`
  empez: empez comenz
  termin: termin acab finaliz
  animal: animal bich
  ave: ave av pajar
  sal: sal sac sald
  com: com aliment
  larg: larg
  mont: mont montañ
  piens: pens`);

// Si la pregunta dice lo de la izquierda, también le vale encontrar lo de la derecha.
const VALE_POR = new Map(Object.entries({
  autor: "pint escrib invent compon cre constr descubr", escritor: "escrib poet", escritora: "escrib", pintor: "pint", inventor: "invent descubr",
  descubridor: "descubr invent", creador: "cre invent pint escrib constr", compositor: "compon", constructor: "constr",
  hac: "pint escrib invent compon cre constr fabric", cre: "invent hac constr pint escrib", invent: "descubr cre", descubr: "invent lleg",
  fabric: "hac", constr: "hac", habl: "cont explic dec", cont: "dec explic habl", mand: "rey gobern presid", ca: "suel", ech: "escup sal", sal: "escup hac",
  mund: "planet", empez: "", nac: "", quem: "calient", viv: "", corr: "", dentr: "", us: "serv", val: "serv",
}).map(([k, v]) => [k, v.split(" ").filter(Boolean)]));

const recordadas = new Map();
/** "vuelan", "volar" y "vuela" → "vol"; "larguísimo" → "larg". */
export function canon(palabra) {
  let r = recordadas.get(palabra);
  if (r) return r;
  if (recordadas.size > 20000) recordadas.clear();
  r = reducir(palabra);
  recordadas.set(palabra, r);
  return r;
}
function reducir(p) {
  if (/\d/.test(p) || (CIFRAS.test(p) && !/^un[oa]?$/.test(p))) return p;
  if (IRREGULARES.has(p)) return IRREGULARES.get(p);
  let s = singular(p);
  if (IRREGULARES.has(s)) return IRREGULARES.get(s);
  s = s.replace(/(gu|qu|)isim[oa]$/, (_, x) => (x === "gu" ? "go" : x === "qu" ? "co" : "o"));
  if (s.length > 5) s = s.replace(/([aei]r)(?:se|lo|la|le)$/, "$1");
  if (s.length > 5) s = s.replace(/(?:ando|[iy]endo)$/, "");
  if (s.length > 5) s = s.replace(/ad[oa]$/, "");
  if (s.length > 5) s = s.replace(/(?:[aei]mos?|aban?|aron|[iy]eron)$/, "");
  if (s.length > 6) s = s.replace(/(?:ian?|io|yo)$/, "");
  const entera = s;
  if (s.length > 4) s = s.replace(/[ae]n$/, "");
  if (s.length > 3 && (s === entera || !/[aei]r$/.test(s))) s = s.replace(/(?:[aei]r|[aeo])$/, "");
  if (s.length > 4) s = s.replace(/i$/, ""); // "limpia" y "limpian"
  s = s.replace(/(?<![qg])ue/, "o").replace(/ie(?=.)/, "e").replace(/gu$/, "g").replace(/qu$/, "c").replace(/z$/, "c");
  return IGUALES.get(s) || (IGUALES.get(s.replace(/c$/, "z")) ?? s);
}

// Palabras que no ayudan a encontrar nada.
const PAJA = conjunto(`
  el la los las un una unos unas lo al del de a en y e o u que se su sus mi tu me te le les nos por para sobre desde hasta como si no es muy
  algun alguna alguno algunos hay cosa cosas tipo clase tan bastante eso esto este esta cual cuales quien quienes cuando donde cuanto cuantos cuantas cuanta
  ya entonces tambien verdad cierto ahi alli ella ellos ellas suele suelen puede pueden poder podia sabe saben saber haber cuenta`);
// Verbos y nombres de relleno: si están, no hace falta que la respuesta los repita.
const OPCIONALES = conjunto(`
  ser estar tener pod sab llam qued encontr dedic pas ocurr suced famos conocid especial signific trat consist funcion util utiliz serv us val import falt deb
  ir numer cantidad nombr sirv servi usa usan and col nec proced ven vino barc`);

const INTERROGATIVOS = conjunto("que quien quienes cual cuales cuando cuanto cuanta cuantos cuantas donde adonde como");
const PREPOSICIONES = conjunto("a de en con para por sobre desde");
const COLORES = /\b(?:roj|azul|verd|amarill|negr|blanc|gris|marron|naranja|morad|rosa|violeta|dorad|platead)\p{L}*/u;
const FECHA = /\b\d{3,4}\b|\bsiglo\b|\bhace (?:\S+ ){0,3}(?:años|siglos|dias|meses)\b|\b(?:noche|amanecer|anochecer|mediodia|dia|mañana|tarde|madrugada|lunes|martes|miercoles|jueves|viernes|sabado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|primavera|verano|otoño|invierno|navidad)\b/;
const CREAR = /^(?:pint|escrib|invent|compon|cre|constr|descubr|fabric|hac|explic)$/;

/** Las palabras de una frase que cuentan, ya reducidas. */
const utiles = (ps) => ps.filter((x) => !PAJA.has(x.n) || x.n === "con").map((x) => canon(x.n));

const esInterrogativo = (x) => INTERROGATIVOS.has(x.n);
const conTilde = (x) => /[áéíóú]/i.test(x.o);

const verboClaro = (x) => VERBOS.has(x.n) || esPasado(x.o);
function enMedio(ps, k) {
  if (!k || ps.length - k > 5) return false;
  // "El juez decide quién...": aunque no conozca el verbo, está en su sitio.
  const verboRaro = k === 3 && DETERMINANTES.has(ps[0].n) && /^qu/.test(ps[k].n) && /[ae]n?$/.test(ps[2].n) && !PREPOSICIONES.has(ps[2].n);
  if (!verboRaro && !ps.slice(0, k).some(verboClaro)) return true;
  return (PREPOSICIONES.has(ps[k - 1].n) && ps.length - k <= 2) || (k === ps.length - 1 && /^quien/.test(ps[k].n));
}

const COLETILLA = conjunto("porfa porfi porfavor tio tia hombre mujer anda colega macho chaval eh venga listo amigo majo glp chatglp");

/**
 * ¿Está preguntando aunque no ponga interrogaciones? Mucha gente escribe "quien pinto el guernica".
 * 2 si seguro (lleva la tilde de preguntar), 1 si tiene pinta.
 */
export function pareceInterrogacion(texto) {
  const ps = pares(texto);
  while (ps.length > 2 && /^(?:oye|y|pero|pues|a|ver|eh|bueno|tio)$/.test(ps[0].n) && !(ps[0].n === "a" && esInterrogativo(ps[1]))) ps.shift();
  if (ps.length < 2) return 0;
  const delante = esInterrogativo(ps[0]) || (PREPOSICIONES.has(ps[0].n) && esInterrogativo(ps[1])) || (ps[0].n === "alrededor" && ps[2] && esInterrogativo(ps[2]));
  if (delante && ps.slice(0, 3).some((x) => esInterrogativo(x) && conTilde(x))) return 2;
  // "que planeta tiene mas lunas" pregunta; "que los perros ladran", no.
  if (delante) return /^(?:que|cual|cuant[oa]s|quien)$/.test(ps[0].n) && ps[1] && !DETERMINANTES.has(ps[1].n) && !/^(?:no|si|se|me|te|le|yo|tu|va)$/.test(ps[1].n) && ps.length > 3 ? 2 : 1;
  // En medio solo pregunta si aún no ha salido el verbo ("el Quijote quién lo escribió") o si va al final
  // ("Roma está en qué país"). "El juez decide quién tiene razón" es una afirmación.
  const j = ps.findIndex((x, k) => esInterrogativo(x) && enMedio(ps, k));
  return j < 0 ? 0 : conTilde(ps[j]) || /^(?:quien|cuant)/.test(ps[j].n) ? 2 : 1;
}

/**
 * Desmonta la pregunta. Devuelve null si no le ve forma de pregunta.
 *   { tipo, clase, quiere, sinoes, sujeto, junto }
 */
export function entender(texto, conocidos = {}) {
  const signo = /[¿?]/.test(texto);
  let ps = pares(String(texto).replace(/[¿?¡!,;:.]+/g, " "));
  const quita = (n) => { ps = ps.slice(n); };
  // "..., por favor", "..., tío", "..., ¿eh?"
  for (let v = 0; v < 3 && ps.length > 2; v++) {
    if (/^(?:por favor|si puedes|lo sabes|a ver)$/.test(`${ps.at(-2).n} ${ps.at(-1).n}`)) ps = ps.slice(0, -2);
    else if (COLETILLA.has(ps.at(-1).n)) ps = ps.slice(0, -1);
    else break;
  }
  let pide = "";
  for (let v = 0; v < 6 && ps.length > 1; v++) {
    const dos = `${ps[0].n} ${ps[1].n}`;
    if (/^(?:a ver|me dices|tu sabes|tu dime|me dirias|sabes decirme|puedes decirme|quiero saber|me explicas)$/.test(dos) && ps.length > 2) { quita(2); pide = "que"; }
    else if (/^(?:oye|y|pero|pues|eh|bueno|entonces|venga|anda|ahora|vale|perdona|hola|tio|tia|colega|macho)$/.test(ps[0].n)) quita(1);
    else if (/^(?:sabes|sabrias|recuerdas)$/.test(ps[0].n) && ps.length > 2) { quita(ps[1].n === "si" ? 2 : 1); pide = "que"; }
    else if (/^(?:dime|di|define|explica|explicame|cuentame|nombra|nombrame|dame)$/.test(ps[0].n)) { quita(1); pide = "que"; }
    else break;
  }
  if (!ps.length) return null;

  const cabeza = ps.map((x) => x.n).join(" ");
  const verdad = cabeza.match(/^(?:(?:no )?es (?:verdad|cierto) que|verdad que|a que(?= (?:el|la|los|las|un|una|si) ))/);
  if (verdad && !/^a qué/i.test(ps.slice(0, 2).map((x) => x.o).join(" "))) {
    quita(verdad[0].split(" ").length);
    return { tipo: "sino", ps, quiere: utiles(ps) };
  }

  // La palabra que pregunta puede ir delante ("¿quién pintó...?") o detrás ("¿Las Meninas quién las pintó?").
  const esVerbo = (x) => x && (VERBOS.has(x.n) || Object.hasOwn(conocidos, x.n) || esPasado(x.o) || /^(?:ser|estar|hac|tener|pod|dec|da|ir)$/.test(IRREGULARES.get(x.n) || ""));
  let i = ps.findIndex((x, j) => esInterrogativo(x) && (j === 0 || (j <= 2 && ps.slice(0, j).every((y) => PREPOSICIONES.has(y.n) || y.n === "alrededor"))));
  if (i < 0 && signo) i = ps.findIndex((x) => esInterrogativo(x) && (conTilde(x) || /^(?:quien|quienes|cuant[oa]s)$/.test(x.n)));
  if (i < 0) i = ps.findIndex((x, j) => esInterrogativo(x) && enMedio(ps, j));
  if (i < 0) {
    if (signo && ps.length > 1) return { tipo: "sino", ps, quiere: utiles(ps) };
    if (!pide && !signo && ps.length < 2) return null;
    return conClase({ tipo: "cual", prep: "", resto: ps, ps, verbo: true });
  }
  const prep = i > 0 && PREPOSICIONES.has(ps[i - 1].n) ? ps[i - 1].n : "";
  const que = ps[i].n;
  const antes = ps.slice(0, prep ? i - 1 : i);
  let tras = ps.slice(i + 1);
  // "¿qué es lo que tiene?", "¿quién fue el que pintó?" sobran.
  const muletilla = tras.map((x) => x.n).join(" ").match(/^(?:es|fue|era|son|fueron) (?:lo|el|la|los|las) que /);
  if (muletilla && que !== "cual") tras = tras.slice(3);
  const resto = [...antes, ...tras];
  // "¿fue Velázquez quien pintó Las Meninas?" se contesta con un sí o un no.
  if (signo && i > 1 && canon(ps[0].n) === "ser" && /^quien/.test(que)) return { tipo: "sino", ps, quiere: utiles(ps) };
  const p = { prep, resto, ps, antes, que, primero: tras[0] };

  if (/^quien/.test(que)) p.tipo = "persona";
  else if (que === "que" && !prep && /^(?:hace|hizo|hacia)$/.test(tras[0]?.n) && tras[1]?.n === "que") {
    p.tipo = "causa";
    p.resto = tras.slice(2);
  } else if (/^cuant/.test(que)) {
    p.tipo = "numero";
    const n = tras[0];
    if (n && /^(?:cuantos|cuantas|cuanta)$/.test(que) && !esVerbo(n)) p.unidad = canon(n.n);
  } else if (que === "cuando") p.tipo = "fecha";
  else if (/donde$/.test(que)) p.tipo = "lugar";
  else if (que === "como") {
    if (tras[0]?.n === "se" && canon(tras[1]?.n || "") === "llam") return conClase({ ...p, tipo: "cual", resto: [...antes, ...tras.slice(2)], verbo: true });
    if (tras[0]?.n === "de") { p.tipo = "medida"; p.resto = [...antes, ...tras.slice(2)]; } else p.tipo = "como";
  } else if (/^cual/.test(que) && esVerbo(tras[0]) && canon(tras[0].n) !== "ser") {
    p.tipo = "que";
  } else if (/^cual/.test(que)) {
    return conClase({ ...p, tipo: "cual", verbo: true });
  } else if (prep === "por") p.tipo = "causa";
  else if (prep === "para") p.tipo = "uso";
  else {
    p.tipo = "que";
    const s = tras[0];
    const nombre = s && !esVerbo(s) && !PAJA.has(s.n) && !OPCIONALES.has(canon(s.n)) && !(DETERMINANTES.has(tras[1]?.n) && !/^est/.test(tras[1].n) && /[ae]n?$/.test(s.n)) && s.n !== "se" && (tras.length > 1 || antes.length) ? s : tras[0] && tras[1] && !/^(?:ser|estar)$/.test(canon(s.n)) && !DETERMINANTES.has(tras[1].n) && !PAJA.has(s.n) && !/^(?:es|son|era|fue|eran|fueron|hace|hacen|hizo|hacia|tiene|tienen|se)$/.test(s.n) && esVerbo(tras[1]) ? s : null;
    if (nombre) {
      const c = canon(nombre.n);
      p.resto = [...antes, ...tras.slice(1)];
      p.claseEntera = singular(nombre.n);
      if (/^(?:año|fecha|epoca|dia|siglo|hora|momento|mes)$/.test(nombre.n)) p.tipo = "fecha";
      else if (/^(?:pais|continente|ciudad|sitio|lugar|region|parte|pueblo)$/.test(nombre.n) && (prep || antes.length)) p.tipo = "lugar";
      else if (c === "col") p.tipo = "color";
      else if (/^(?:velocidad|temperatura|altura|distancia|edad|precio)$/.test(nombre.n)) p.tipo = "medida";
      else if (/^(?:tiempo|cosa|utilidad|uso)$/.test(nombre.n)) p.tipo = nombre.n === "tiempo" || nombre.n === "cosa" ? "que" : "uso";
      else p.clase = c;
    }
  }
  return cerrar(p);
}

/** "¿cuál es EL PLANETA más grande?": lo primero que nombra es la clase de cosa que busca. */
function conClase(p) {
  let r = p.resto;
  const antes = r;
  while (r.length && /^(?:es|son|era|eran|fue|fueron|seria)$/.test(r[0].n)) r = r.slice(1);
  if (r.length && /^(?:es|son|era|fue)$/.test(r.at(-1).n)) r = r.slice(0, -1);
  while (r.length && DETERMINANTES.has(r[0].n)) r = r.slice(1);
  if (/^(?:color)$/.test(r[0]?.n)) return cerrar({ ...p, tipo: "color", resto: r.slice(1) });
  if (/^(?:velocidad|temperatura|altura|distancia)$/.test(r[0]?.n)) return cerrar({ ...p, tipo: "medida", resto: r.slice(1) });
  const nombre = r[0];
  const suelto = utiles(r.slice(1)).filter((c) => !OPCIONALES.has(c));
  p.entero = r.map((x) => x.n).join(" ");
  // "el animal DE la trompa" es el que tiene trompa.
  const suyo = /^(?:de|del|con)$/.test(r[1]?.n || "");
  if (nombre && suelto.length) return cerrar({ ...p, clase: canon(nombre.n), claseEntera: singular(nombre.n), resto: r.slice(1), suyo });
  return cerrar({ ...p, resto: r.length ? r : antes });
}

function cerrar(p) {
  const todas = utiles(p.resto);
  // Viena no es de venir.
  const ciudades = p.resto.filter((x) => /^\p{Lu}\p{Ll}/u.test(x.o) && !PAJA.has(x.n) && !VERBOS.has(x.n)).map((x) => canon(x.n));
  p.pideTener = todas.includes("tener");
  p.quiere = [...new Set(todas.filter((c) => !OPCIONALES.has(c) || ciudades.includes(c)))];
  if (p.tipo === "color") p.quiere = p.quiere.filter((c) => c !== "col");
  // "¿qué HACE el corazón?" no busca la palabra "hace", pero "¿quién HACE la miel?" sí.
  const s = p.primero;
  const hace = (x) => x && canon(x.n) === "hac";
  p.haciendo = (p.tipo === "que" && !p.clase && !p.prep && p.resto.some(hace)) || (p.tipo === "como" && hace(s));
  if (p.haciendo || p.tipo === "causa" || (p.tipo === "que" && p.prep) || p.tipo === "lugar" || p.tipo === "fecha") {
    const sin = p.quiere.filter((c) => c !== "hac");
    if (sin.length) p.quiere = sin;
  }
  if (p.tipo === "lugar" && p.quiere.length > 1) p.quiere = p.quiere.filter((c) => c !== "nac");
  if (p.tipo === "persona" && p.prep === "de") p.deQuien = true;
  p.sujeto = p.tipo === "persona" ? !/^(?:a|para)$/.test(p.prep) : p.tipo === "que" && !p.prep && Boolean(s) && !p.haciendo;
  return p;
}

// ---------- lo que sabe, preparado para buscar ----------

/** Cada cosa aprendida: qué raíces menciona, de qué clase dice que es... */
// Con miles de cosas en la cabeza, releerlas todas en cada pregunta sale caro: cada ficha se hace una vez.
const HECHAS = new WeakMap();

function fichaDe(k, c, h) {
  const hecha = HECHAS.get(h);
  if (hecha && hecha.t === h.t && hecha.f.nombre === c.n && hecha.f.k === k && hecha.clase === `${h.k}${h.no || ""}`) return hecha.f;
  const suyas = new Set(raicesDeNombre(c));
  const ps = pares(h.t);
  const propias = utiles(ps);
  const f = { k, h, nombre: c.n, suyas, plano: normalizar(h.t), propias, hay: new Set([...suyas, ...propias]) };
  if (h.k === "ser" && !h.no) f.es = cabezaDe(ps);
  HECHAS.set(h, { t: h.t, clase: `${h.k}${h.no || ""}`, f });
  return f;
}
function fichas(conceptos) {
  const lista = [];
  for (const k in conceptos) for (const h of conceptos[k].h) lista.push(fichaDe(k, conceptos[k], h));
  return lista;
}

const NOMBRES = new WeakMap();
/** Las raíces del nombre de un concepto, sin volver a calcularlas en cada pregunta. */
export function raicesDeNombre(c) {
  const hecho = NOMBRES.get(c);
  if (hecho?.n === c.n) return hecho.raices;
  const raices = raicesDe(c.n);
  NOMBRES.set(c, { n: c.n, raices });
  return raices;
}
/** "es un planeta rojo" → "planet"; "son mamíferos que vuelan" → "mamifer". */
function cabezaDe(ps) {
  const r = ps.slice(1).filter((x) => !DETERMINANTES.has(x.n) && x.n !== "muy");
  if (!r.length || /^(?:cuando|como|de|para|que|lo|algo|alguien|donde)$/.test(r[0].n)) return "";
  const x = /^primer/.test(r[0].n) && r[1] ? r[1] : r[0];
  return canon(x.n);
}

/** Todo lo que es una cosa, tirando del hilo: perro, animal, ser... */
function ascendencia(todas, suyas, hondo = 0, vistas = new Set()) {
  if (hondo > 5) return vistas;
  for (const f of todas) {
    if (!f.es || vistas.has(f.es) || f.suyas.size !== suyas.size || ![...suyas].every((x) => f.suyas.has(x))) continue;
    vistas.add(f.es);
    ascendencia(todas, new Set([f.es]), hondo + 1, vistas);
  }
  return vistas;
}

const igualQue = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

/** ¿Menciona `c`? 0 si tal cual, 1 si con una palabra equivalente, -1 si no. */
function menciona(hay, c) {
  if (hay.has(c)) return 0;
  return (VALE_POR.get(c) || []).some((x) => hay.has(x)) ? 1 : -1;
}

/** ¿Es la clase de respuesta que pedían? */
function encaja(p, f, todas) {
  const { plano } = f;
  switch (p.tipo) {
    case "numero":
      if (!p.unidad && /\buna? (?:segundo|minuto|hora|dia|semana|mes|año|siglo)\b/.test(plano)) return true;
      if (!p.unidad) return new RegExp(`\\b${NUMERO}\\b`).test(plano.replace(/\b(?:una?)\b/g, ""));
      return plano.split(" ").some((w, i, t) => canon(w) === p.unidad && [t[i - 1], t[i - 2]].some((x) => x && CIFRAS.test(x)));
    case "medida":
      return plano.split(" ").some(ES_CIFRA);
    case "fecha":
      return FECHA.test(plano) || FECHA.test(normalizar(f.k)) || (p.que === "cuando" && !p.quiere.includes("nac") && /\bgrados\b/.test(plano)) || (f.es === "estacion" && true);
    case "causa":
      return /\b(?:porque|fuerza|causa|culpa|provoca|hacen? que|tira)\b/.test(plano);
    case "color":
      return COLORES.test(plano);
    case "lugar":
      // "¿Dónde está Dakar?": si es la capital de algo, ya está dicho.
      if (f.k.startsWith("capital de ") && !p.quiere.includes("capital")) return true;
      if (p.resto.some((x) => canon(x.n) === "nac")) return /\bnaci(?:o|eron) en (?!\d)/.test(plano) || (p.prep === "de" && /\bnacen? de una? /.test(plano)) || f.h.k === "ser" && /\sde \p{Lu}/u.test(f.h.t);
      if (p.prep === "de" && /\b(?:se (?:hace|saca|obtiene)|hacen|fabrican|viene|vienen)\b/.test(plano)) return true;
      if (/ de \p{Lu}/u.test(f.nombre) && f.h.k === "ser" && p.prep === "de") return true;
      // "Llevan a sus crías en una bolsa", "respiran por las branquias": si preguntan por ellos, eso es un sitio.
      if (f.h.k !== "ser" && f.suyas.size && [...f.suyas].every((x) => p.quiere.includes(x)) && (p.prep === "de" ? /\bdel? \D/ : /\b(?:en|por|bajo|sobre|entre) (?!\d|cuando)/).test(plano)) return true;
      return /(?:^|\s)(?:en|de|del|a|al|por|desde) (?:(?:el|la|los|las|un|una) )?\p{Lu}/u.test(f.h.t) || /\b(?:viven?|esta|estan|salen?|crecen?|nacen?|queda|quedan)\b.*\ben\b/.test(plano) || /\b(?:se saca|saca) del?\b/.test(plano);
    case "que":
      return !(p.prep === "de" || p.prep === "con") || !p.quiere.includes("hac") || /\bcon\b|\bde\b/.test(plano);
    default:
      return true;
  }
}

/** Busca la frase que contesta. Devuelve [{ k, h }] o null. */
/** Lo mismo dicho como él lo guarda: "¿Qué se habla en Brasil?" es preguntar por el idioma de Brasil. */
export function enClaro(m) {
  return m
    .replace(/(^|[¿\s])(?:\p{Lu}\. ?)+(?=\p{Lu}\p{Ll}{2})/gu, "$1") // H. G. Wells
    .replace(/(^|[¿\s])(?:[Ee]n )?[Qq]u[eé] (?:(?:idioma|lengua) )?(?:se habla|hablan) en (?=\p{Lu})/u, "$1cuál es el idioma de ")
    .replace(/^En (\p{Lu}[\p{L} ]*?) (?:se habla|hablan) (?:(?:el|en) )?(\p{Ll}+)([.!]*)$/u, "El idioma de $1 es el $2$3")
    .replace(/(^|[¿\s])[Cc][oó]mo se (?:les? )?llaman? a? ?(?:los|la gente|los habitantes) de (?=\p{Lu})/u, "$1cuál es el gentilicio de ")
    .replace(/(^|[¿\s])[Cc]on qu[eé] (?:moneda )?se paga en (?=(?:el |la |los )?\p{Lu})/u, "$1cuál es la moneda de ")
    .replace(/(^|[¿\s])[Dd][oó]nde juega el (?=\p{Lu})/u, "$1cuál es el estadio del ")
    .replace(/(^|\s)(s[ií]mbolo) qu[ií]mico del? /iu, (x, a, b) => `${a}${b} ${/del $/i.test(x) ? "del" : "de"} `)
    .replace(/\b(mundial) de f[uú]tbol de(?:l)? (?=(?:a[nñ]o )?\d{4})/i, "$1 de ")
    .replace(/\bhijo (?=del? (?:la |los |las )?\p{Ll}+[?\s]*$)/iu, (x) => (/c[oó]mo se llama/i.test(m) ? "cría " : x)).replace(/llama el cr[ií]a/i, "llama la cría")
    .replace(/(^|[¿\s])[Cc]u[aá]ndo cay[oó] (?=\p{Lu})/u, "$1cuándo fue la caída de ")
    .replace(/\blo contrario de\b/gi, (x) => (x[0] === "L" ? "El contrario de" : "el contrario de"));
}

export function buscarDato(conceptos, p) {
  if (!p.quiere.length) return null;
  const todas = fichas(conceptos);
  // "autor de..." cuenta como palabra que hay que explicar con un verbo: lo pintó, lo escribió...
  const oficio = p.clase && /^(?:autor|escritor|pintor|inventor|descubridor|creador|constructor)a?$/.test(p.clase) && p.tipo !== "que" ? p.clase.replace(/a$/, "") : "";
  const clase = oficio ? "" : p.clase || "";
  const claseConocida = clase && todas.some((f) => f.es === clase || f.k === p.claseEntera);
  // "La capital de Mongolia": conoce otras capitales, así que un guerrero de Mongolia no le vale.
  const papel = clase && p.tipo === "cual" && todas.some((f) => f.k.startsWith(`${p.claseEntera} de `));
  const pistas = utiles(p.resto || []).filter((c) => !p.quiere.includes(c) && !/^(?:ser|estar|tener)$/.test(c));
  const candidatas = [];
  for (const f of todas) {
    if (!encaja(p, f, todas)) continue;
    let nota = 0;
    let falta = false;
    for (const c of p.quiere) {
      const m = menciona(f.hay, c);
      if (m < 0) { falta = true; break; }
      nota += m * 4;
    }
    if (falta) continue;
    if (oficio) {
      const m = menciona(f.hay, oficio);
      if (m < 0) continue;
      nota += m;
    }
    const dentro = [...f.suyas].every((x) => p.quiere.includes(x) || x === clase); // La pregunta ya nombra esta ficha.
    if (p.deQuien || p.tipo === "persona") {
      const crea = f.propias.some((x) => CREAR.test(x));
      if (p.deQuien) {
        if (dentro && !/\bde (?:los|las|la|el)?\b|\bdel\b/.test(f.plano)) continue;
        if (!dentro && !crea) nota += 6;
        if (dentro) nota += 3;
      } else if (p.sujeto && dentro && !(p.quiere.length > f.suyas.size && !p.quiere.every((x) => f.suyas.has(x)))) nota += 30;
      else if (p.sujeto && dentro && !/^(?:lo|la|los|las) /.test(f.plano)) nota += 30;
    } else if (p.sujeto && dentro && !clase) nota += 5;
    else if (!p.sujeto && !dentro && !clase && p.tipo !== "cual") nota += 5;
    // "¿con qué se piensa?" pide el cerebro, no lo que es pensar.
    if (p.prep === "con" && dentro && f.h.k === "ser") nota += 7;
    if (p.tipo === "uso") nota += /\bpara\b|\bsirven?\b/.test(f.plano) ? -4 : 0;
    if (p.pideTener && !f.hay.has("tener")) nota += 3;
    if (clase) {
      const nombreEntero = p.quiere.length > 1 && p.quiere.every((c) => f.suyas.has(c));
      const esDeEsaClase = f.es === clase || f.suyas.has(clase) || ascendencia(todas, f.suyas).has(clase);
      if (esDeEsaClase && f.es !== clase && !f.suyas.has(clase)) nota += 1; // Un avestruz es un animal, pero antes es un ave.
      if (!esDeEsaClase) {
        if (papel && !f.hay.has(clase)) continue;
        // "¿qué planeta es azul?": si sabe lo que es un planeta, el cielo no le vale.
        const verbo = p.resto.find((x, j) => !PAJA.has(x.n) && !/^(?:ser|estar|tener)$/.test(canon(x.n)) && (VERBOS.has(x.n) || esPasado(x.o) || (!j && /[ae]n?$/.test(x.n) && DETERMINANTES.has(p.resto[1]?.n))));
        if (claseConocida && !verbo && !nombreEntero && !p.pideTener && !p.suyo && !(f.h.k === "hacer" && !ascendencia(todas, f.suyas).size && p.quiere.length > 1)) continue;
        nota += f.hay.has(clase) ? 2 : 6;
      }
    }
    // Lo que no es obligatorio que diga, pero lo dice: "¿de qué está HECHA el agua?"
    nota -= pistas.filter((c) => f.propias.includes(c)).length / 2;
    nota += f.hay.size / 10 - f.h.f / 20 + (f.h.no ? 1 : 0);
    candidatas.push({ f, nota, dentro });
  }
  if (!candidatas.length) return null;
  candidatas.sort((a, b) => a.nota - b.nota);
  const mejor = candidatas[0];
  // "¿quién fue Dalí?" no se contesta con el que lo mencione de pasada.
  if (mejor.nota >= 25) return null;
  return [{ k: mejor.f.k, h: mejor.f.h }];
}

/** De todo lo que sabe de una cosa, lo que viene a cuento. */
export function loQueToca(p, c) {
  const hechos = c.h;
  const elige = (f) => { const r = hechos.filter(f); return r.length ? r : null; };
  if (p.haciendo) return elige((h) => h.k === "hacer") || elige((h) => /\bque\b/.test(h.t)) || hechos;
  if (p.pideTener) return elige((h) => h.k === "tener" || /\bcon\b/.test(h.t)) || hechos;
  if (p.tipo === "uso") return elige((h) => /\bpara\b|\bsirven?\b/.test(h.t)) || hechos;
  if (p.tipo === "color") return elige((h) => COLORES.test(normalizar(h.t)));
  return hechos;
}

// ---------- sí o no ----------

/**
 * Comprueba una afirmación. Devuelve { si: true|false, frases: [{ k, h }] } o null si no tiene con qué decidir.
 * Dice que no cuando lo que sabe lo contradice: otro número, otro color, otro autor, otra clase de bicho.
 */
export function comprobar(conceptos, p) {
  const todas = fichas(conceptos);
  const no = p.ps.some((x) => x.n === "no");
  const quiere = [...new Set(p.quiere.filter((c) => !/^(?:ser|estar|pod|sab|verdad|ciert)$/.test(c)))];
  if (!quiere.length) return null;
  const quiereSolido = quiere.filter((c) => c !== "tener" || quiere.length < 2);
  const veredicto = (f, camino) => {
    const niega = Boolean(f.h.no) !== niegaAlgo(f.plano, quiereSolido.filter((c) => !f.suyas.has(c)));
    return { si: no ? niega : !niega, frases: [...camino, f].map(({ k, h }) => ({ k, h })) };
  };
  const cubre = (hay, cs) => cs.every((c) => menciona(hay, c) === 0 || (c === "tener" && hay.has("tener")));

  // 1. Hay una frase que lo dice entero.
  const enteras = todas.filter((f) => cubre(f.hay, quiereSolido));
  if (enteras.length) {
    const buena = enteras.sort((a, b) => a.hay.size - b.hay.size)[0];
    if (!numerosDistintos(p, buena)) return veredicto(buena, []);
  }

  // 2. Lo hereda: los pingüinos son aves, y las aves tienen plumas.
  const sujetos = todas.filter((f) => f.suyas.size && [...f.suyas].every((x) => quiere.includes(x))).sort((a, b) => b.suyas.size - a.suyas.size);
  // El sujeto suele ser lo primero que se nombra.
  const puesto = (f) => Math.min(...[...f.suyas].map((x) => quiere.indexOf(x)));
  const orden = [...sujetos].sort((a, b) => puesto(a) - puesto(b) || b.suyas.size - a.suyas.size);
  for (const f of orden) {
    const resto = quiereSolido.filter((c) => !f.suyas.has(c));
    if (!resto.length) continue;
    const r = heredar(todas, f.suyas, resto, [], new Set());
    if (r) return veredicto(r.f, r.camino);
  }

  // 3. Lo que sabe dice otra cosa.
  for (const f of orden) {
    const resto = quiereSolido.filter((c) => !f.suyas.has(c));
    const mias = todas.filter((g) => igualQue(g.suyas, f.suyas) && !g.h.no);
    const contra = mias.find((g) => numerosDistintos(p, g) || coloresDistintos(p, g) || papelUnico(p, g));
    if (contra) return { si: no, frases: [{ k: contra.k, h: contra.h }] };
    const dice = p.ps.some((x) => canon(x.n) === "ser") && resto.length === 1 && resto[0];
    const esDe = /\b(?:es|son|era|eran) (?:de|del) /.test(p.ps.map((x) => x.n).join(" "));
    if (dice && !esDe && !COLORES.test(dice)) {
      const g = mias.find((y) => y.es);
      const clases = new Set([dice]);
      const conocida = todas.some((y) => y.es === dice || (y.suyas.size === 1 && y.suyas.has(dice)));
      // Si lo que sabe es más general ("un perro es un animal"), no puede negar que sea un mamífero.
      if (g && conocida && !ascendencia(todas, clases).has(g.es)) return { si: no, frases: [{ k: g.k, h: g.h }] };
    }
  }
  // "¿Goya pintó el Guernica?" No: fue otro.
  const verbo = quiere.find((c) => CREAR.test(c)) || (/\bde\b/.test(p.ps.map((x) => x.n).join(" ")) ? "autor" : "");
  if (verbo) {
    // Los nombres propios: por la mayúscula, o porque ya sabe de alguien que se llama así.
    const gente = new Set(todas.filter((f) => f.propias.some((x) => CREAR.test(x)) && /^\p{Lu}/u.test(conceptos[f.k].n)).flatMap((f) => [...f.suyas]));
    const propios = new Set([...gente, ...p.ps.filter((x) => /^\p{Lu}/u.test(x.o) && !DETERMINANTES.has(x.n)).map((x) => canon(x.n))]);
    const otro = todas.find((f) => {
      if (!f.propias.some((x) => CREAR.test(x)) || menciona(f.hay, verbo) < 0 || f.h.no) return false;
      const obra = f.propias.filter((x) => !CREAR.test(x) && x !== "teori" && x !== "primer");
      const faltan = quiere.filter((c) => c !== verbo && !f.hay.has(c));
      return obra.length && obra.every((x) => quiere.includes(x)) && faltan.length && faltan.every((c) => propios.has(c)) && ![...f.suyas].some((x) => quiere.includes(x));
    });
    if (otro) return { si: no, frases: [{ k: otro.k, h: otro.h }] };
  }
  return null;
}

function heredar(todas, suyas, resto, camino, vistas) {
  if (camino.length > 5) return null;
  const mias = todas.filter((f) => igualQue(f.suyas, suyas));
  const directa = mias.find((f) => resto.every((c) => f.hay.has(c)));
  if (directa) return { f: directa, camino };
  for (const f of mias) {
    if (!f.es || f.h.no || vistas.has(f.es)) continue;
    vistas.add(f.es);
    // Lo que ya dice esta frase no hace falta que lo diga la siguiente.
    const r = heredar(todas, new Set([f.es]), resto, [...camino, f], vistas);
    if (r) return r;
  }
  return null;
}

/** "aves que NO vuelan", "sin esquinas", "casi nunca llueve". */
function niegaAlgo(plano, cs) {
  const t = plano.split(" ");
  return t.some((w, i) => /^(?:no|nunca|sin)$/.test(w) && t.slice(i + 1, i + 3).some((x, j) => cs.includes(canon(x)) && (!j || /^(?:se|le|les|lo|la|me)$/.test(t[i + 1]))));
}

const cifrasDe = (t) => t.split(" ").filter(ES_CIFRA);
function numerosDistintos(p, f) {
  const a = cifrasDe(p.ps.map((x) => x.n).join(" "));
  const b = cifrasDe(f.plano);
  if (!a.length || !b.length || a.join() === b.join()) return false;
  // Tienen que contar lo mismo: patas con patas, no patas con corazones.
  return p.quiere.filter((c) => !ES_CIFRA(c) && c !== "tener" && !/^(?:ser|estar)$/.test(c) && !a.some((x) => canon(x) === c)).every((c) => menciona(f.hay, c) >= 0);
}
const coloresDe = (t) => t.split(" ").filter((w) => COLORES.test(w)).map(canon);
function coloresDistintos(p, f) {
  const a = coloresDe(p.ps.map((x) => x.n).join(" "));
  const b = coloresDe(f.plano);
  return a.length > 0 && b.length > 0 && !a.some((x) => b.includes(x)) && p.quiere.every((c) => a.includes(c) || c === "ser" || c === "estar" || c === "col" || f.hay.has(c));
}
/** "La capital de Italia es Roma": solo hay una, así que cualquier otro nombre está mal. */
function papelUnico(p, f) {
  if (!/ de | del /.test(` ${f.k} `) || f.h.k !== "ser" || !/^(?:es|fue|era) \p{Lu}/u.test(f.h.t)) return false;
  return p.quiere.some((c) => c !== "ser" && !f.hay.has(c)) && p.ps.some((x) => canon(x.n) === "ser");
}

export const raicesDe = (texto) => [...new Set(utiles(pares(texto)))];
