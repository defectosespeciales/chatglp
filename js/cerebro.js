// El cerebro de ChatGLP. Sin modelos de lenguaje: solo sabe lo que le han contado.
//
// Todo lo aprendido es un objeto JSON corriente:
//   conceptos: { perro: { n: "perro", d: "el", h: [ { t: "es un animal", k: "ser", f: 2 } ] } }
//     n nombre · d artículo · h hechos (t texto, k familia del verbo, f fuerza, no negado, pl plural)
//   respuestas: [ { si: "que pasa", di: "tu tia la coja", f: 1 } ]
//   verbos / insultos: palabras que ha pillado por su cuenta
//   habla: qué palabra suele seguir a cuál, para inventar frases (ver habla.js)
//   red: lo que han cambiado sus neuronas respecto a las de fábrica (ver red.js)
//
// `responder` recibe el cerebro compartido y el contexto privado de una conversación,
// modifica ambos y devuelve lo que contesta.
import {
  normalizar, trocear, claveDe, raices, raiz, analizar, esPasado, esTeclazo, partirClausulas, pares, unir, plural, singular,
  RELLENO, DETERMINANTES, VERBOS, INFINITIVOS, INFINITIVO_DE,
} from "./lengua.js";
import { INSULTOS, FRASES, AYUDA_SERIA } from "./frases.js";
import { deQueVa, elDato, esSerio } from "./idas.js";
import { desvariar, escuchar, inventar, olvidarHabla, valorar, vocabulario } from "./habla.js";
import { aprender, mirar } from "./red.js";
import { buscarDato, canon, comprobar, enClaro, entender, loQueToca, pareceInterrogacion, raicesDe, raicesDeNombre } from "./preguntas.js";
import { choca, desmiente, encajar, mismoHecho, niegaSinMas, ponerTildes, queOlvidar, sinRodeos, sinSino, trasLaReplica } from "./memoria.js";
import { motivoVeto, esOdio, pideAyuda } from "./filtro.js";

const RECIENTES = 40;
const MAX = { conceptos: 12000, hechos: 20, respuestas: 500, insultos: 200, verbos: 1000, mensaje: 400, hecho: 140, lecciones: 200, frases: 600 };
const UMBRALES = [4, 14, 40];
const PARTE_CUNAO = [0, 0.35, 0.75, 1];

export const cerebroVacio = () => ({
  version: 1, nombre: "ChatGLP", total: 0, conceptos: {}, respuestas: [], verbos: {}, insultos: [], habla: {},
});

export function contextoLimpio(c) {
  const o = c && typeof c === "object" ? c : {};
  const txt = (v, n = 80) => (typeof v === "string" ? v.slice(0, n) : "");
  const p = o.pendiente && typeof o.pendiente === "object" ? o.pendiente : null;
  return {
    tema: txt(o.tema),
    inventada: txt(o.inventada, 200),
    previo: txt(o.previo, MAX.mensaje),
    pregunta: txt(o.pregunta, 160),
    nombre: txt(o.nombre, 30),
    ultimo: txt(o.ultimo, MAX.mensaje),
    dicho: Array.isArray(o.dicho) ? o.dicho.slice(0, 5).map((d) => ({ c: txt(d?.c), t: txt(d?.t, 160), ...(/^(?:no|otra)$/.test(d?.s) && { s: d.s }) })) : [],
    pendiente: p ? { tipo: txt(p.tipo, 10), clave: txt(p.clave), nombre: txt(p.nombre), det: txt(p.det, 12), t: txt(p.t, 160) } : null,
    recientes: Array.isArray(o.recientes) ? o.recientes.slice(-RECIENTES).map((r) => txt(r, 40)) : [],
    enfado: Math.max(0, Math.min(6, Number(o.enfado) || 0)),
  };
}

export function nivel(cerebro) {
  return UMBRALES.filter((u) => cerebro.total >= u).length;
}

// Con esta seguridad la red manda. Por debajo prueban primero las reglas, y si no saben, vuelve a opinar ella.
const SEGURA = 0.75;
const DUDOSA = 0.4;

/** Lo que la web necesita para dibujar las neuronas. */
const retrato = ({ clase, seguridad, ocultas, salidas }) => {
  const corto = (v) => Array.from(v, (x) => Math.round(x * 100) / 100);
  return { clase, seguridad: Math.round(seguridad * 100) / 100, ocultas: corto(ocultas), salidas: corto(salidas) };
};

/** "eso era un insulto", "te estaba saludando"… → la intención que tocaba. */
const ACLARACIONES = [
  ["preguntar", /\bpregunt/, "una pregunta"], ["insultar", /\binsult/, "un insulto"], ["saludar", /\bsalud/, "un saludo"],
  ["despedirse", /\bdesped/, "una despedida"], ["agradecer", /\b(?:agradec|gracias)/, "un agradecimiento"],
  ["piropear", /\b(?:cumplido|piropo|halago)/, "un piropo"], ["reir", /\b(?:risa|riendo|reia)/, "una risa"],
  ["ensenar", /\b(?:enseñ|explica|leccion)/, "una lección"], ["negar", /\b(?:correccion|corrigiendo|corregia|que no\b)/, "una corrección"],
  ["asentir", /\b(?:la razon|que si\b|afirma)/, "darte la razón"], ["musica", /\b(?:musica|cancion|tema)\b/, "música"], ["video", /\bvideos?\b/, "un vídeo"],
  ["inventar", /\b(?:frase|inventa)/, "que dijera algo"], ["disculparse", /\b(?:disculp|perdon)/, "una disculpa"],
  ["charlar", /\b(?:charla|comentario|conversacion|por hablar)/, "charla de ascensor"],
];
function aclaracion(n) {
  const x = n.match(/^(?:no )?(?:que )?(?:(?:eso|lo de antes|lo anterior|aquello) )?(?:era|te estaba|estaba|queria|quise|te he pedido|te pedi|te pedia)\b(.*)$/);
  if (!x || n.split(" ").length > 8) return null;
  return ACLARACIONES.find(([, re]) => re.test(x[1])) || null;
}

const ERES = /^(?:pero |que |y |pues |anda |oye )*(?:tu )?(?:eres|pareces|serás|seras) (?:muy |mas |tan |bastante |el mas |la mas )?(?:un |una )?(?:pedazo de |cacho de |puto |puta )?(.+)$/;

const sinPuntoDoble = (s) => s.replace(/(\p{Lu}\.)\.(?!\.)/gu, "$1"); // "30 a. C.."
const mayus = (s) => s.replace(/^([¡¿«"'(.\s]*)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
const tiene = (o, k) => Object.hasOwn(o, k);

/** "es un pintor", "fue la primera reina": lo que uno contesta cuando le preguntan quién o qué es. */
const define = (h) => h.k === "ser" && !h.no && /^(?:es|son|era|eran|fue|fueron) (?:un|una|unos|unas|el|la|los|las) /.test(h.t);

const TACOS = new Set(
  INSULTOS.map(normalizar).concat(
    "tonto tonta idiota imbecil gilipollas capullo capulla cabron cabrona estupido estupida payaso payasa bobo boba inutil burro burra cretino cretina lerdo lerda memo mamon pringado pringada mierda gilipuertas anormal animal bestia tarugo zopenco zoquete tontaco feo asqueroso cerdo guarro pesado pesada ignorante analfabeto paleto cateto cutre basura patan necio majadero lelo".split(" ")
  )
);

export function responder(cerebro, contexto, mensaje, azar = Math.random) {
  const ctx = contextoLimpio(contexto);
  const m = enClaro(String(mensaje ?? "").replace(/\s+/g, " ").trim());
  const n = normalizar(m);
  const antes = cerebro.cambios || 0;
  const mente = new Mente(cerebro, ctx, azar);
  mente.grita = !/\p{Ll}{2}/u.test(m);
  mente.crudo = String(mensaje ?? "");
  if (!cerebro.habla) mente.heredarHabla();
  const { dicho } = ctx;
  let r = mente.pensar(m, n);
  // Si ha hablado de otra cosa, un "no" posterior ya no va por lo que dijo antes.
  if (ctx.dicho === dicho) ctx.dicho = [];
  if (typeof r === "string") r = { texto: r };
  if (mente.charlando) {
    if (escuchar(cerebro, m, ctx.nombre)) mente.tocar();
    if (!ctx.pendiente && !ctx.inventada && mente.suerte(0.15)) r.texto += mente.coletilla();
  }
  ctx.ultimo = n.slice(0, MAX.mensaje);
  if (!mente.corrigiendo) ctx.previo = m.slice(0, MAX.mensaje);
  return {
    texto: sinPuntoDoble(r.texto), tipo: r.tipo || "texto", contexto: ctx,
    cambiado: (cerebro.cambios || 0) !== antes, nivel: nivel(cerebro), total: cerebro.total,
    red: mente.mirada && retrato(mente.mirada),
    ...(mente.busca && { buscar: mente.busca }),
    ...fuenteDe(cerebro, ctx),
  };
}

/** Lo que leyó en Wikipedia lleva siempre su enlace, también cuando lo recuerda otro día. */
function fuenteDe(cerebro, ctx) {
  for (const { c, t } of ctx.dicho) {
    const titulo = tiene(cerebro.conceptos, c) && cerebro.conceptos[c].h.find((h) => h.t === t)?.w;
    if (titulo) return { fuente: { titulo, url: `https://es.wikipedia.org/wiki/${encodeURIComponent(titulo.replace(/ /g, "_"))}` } };
  }
  return {};
}

/**
 * Segunda parte de una respuesta que pedía `buscar`: ya ha mirado en Wikipedia (js/enciclopedia.js) y ahora lo cuenta.
 * `hallazgo` es null si no ha encontrado nada; entonces se queda con lo que iba a decir, pero protestando.
 */
export function rematar(cerebro, respuesta, hallazgo, azar = Math.random) {
  const ctx = contextoLimpio(respuesta.contexto);
  const mente = new Mente(cerebro, ctx, azar);
  const { buscar, ...base } = respuesta;
  if (!hallazgo) return { ...base, texto: `${mente.decir("miraNada")} ${base.texto}`, contexto: ctx };
  const { texto, guardado } = mente.contarLoLeido(hallazgo, buscar);
  return {
    ...base, texto, contexto: ctx, cambiado: base.cambiado || guardado, nivel: nivel(cerebro), total: cerebro.total,
    fuente: { titulo: hallazgo.titulo, url: hallazgo.url },
  };
}

// Preguntas sobre él, sobre quien le habla o sobre el día de hoy: eso no viene en ninguna enciclopedia.
const COSA_NUESTRA = /\b(?:yo|tu|tus|te|ti|me|mi|mis|mio|mia|nos|nuestr[oa]s?|vosotros|soy|eres|estas|estoy|tienes|tengo|sabes|crees|piensas|opinas|quieres|puedes|haces|vas|vives|llamas|comes|gustas?|hoy|ayer|anoche|mañana|ahora|aqui|esto|eso)\b/;
const RODEO = /^(?:(?:oye|y|pero|a ver|pues|eh|bueno|dime|sabes|tú sabes|me dices|me puedes decir|puedes decirme|explícame|cuéntame|tío)[\s,]+)+/i;
const DEFINE = /^(?:(?:qu[eé]|qui[eé]n|qui[eé]nes)\s+(?:es|son|era|eran|fue|fueron|significa)|(?:qu[eé]\s+(?:sabes|me\s+cuentas)|h[aá]blame|cu[eé]ntame\s+(?:algo|cosas))\s+(?:de|sobre)|define|definici[oó]n\s+de|expl[ií]ca(?:me)?)\s+(?:(?:el|la|los|las|un|una|unos|unas)\s+)?(.+)$/i;

const INTERROGA = new Set("con que quien quienes cual cuales cuando cuanto cuantos cuanta cuantas donde como por para si".split(" "));
const PARECE_DEFINICION = /^(?:pues |bueno |a ver |mira |hombre )*(?:es|son|un|una|unos|unas|el|la|los|las|lo|algo|alguien|cuando|donde|como|quien|para|lo que)\b/;
const LE_HABLA_A_EL = /^(?:(?:pues|entonces|bueno|vale|venga|anda|oye|y|pero|jaja) )*(?:tu|te|eres|estas|vas|tienes|sabes|di|dime|dame|cuenta|cuentame|habla|hablame|sigue|repite|pon|ponme|canta|calla|callate|olvida|aprende|escucha|muy (?:bien|bueno)|bien dicho|que (?:bueno|gracioso|risa|listo|tonto|bien|mal))\b|\b(?:sigue asi|tu eres|te estas)\b/;

/** Le ha preguntado qué es algo y le han salido por otro lado: "di algo", "muy bueno", "tú eres una máquina". */
function noEsRespuesta(n, clase, seguridad) {
  // De "insultar" no se fía: "animales" le suena a insulto y es una respuesta normal.
  if (PARECE_DEFINICION.test(n)) return false;
  return LE_HABLA_A_EL.test(n) || (seguridad >= SEGURA && !/^(?:ensenar|charlar|preguntar|insultar)$/.test(clase));
}

/** Una pregunta de verdad sobre él, sin insulto dentro: "¿de qué barrio eres?" sí, "¿por qué eres tan tonto?" no. */
function preguntaSobreEl(m, n) {
  if (!/[¿?]/.test(m) || trocear(n).some((p) => TACOS.has(p))) return false;
  return /^(?:(?:oye|y|pero|a ver|entonces) )*(?:tu )?(?:(?:de|a|en|con|por|para) )?(?:que|quien|cual|cuales|cuantos|cuantas|cuanto|donde|como|cuando)\b/.test(n);
}

/** "Aprende esto: el queso es amarillo" → "el queso es amarillo"; "ahora dime cuánto es..." → "cuánto es...". */
function sinColetilla(m, esVerbo) {
  const lista = sinRodeos(m, esVerbo).replace(/^\s*(?:(?:aprende|apunta|memoriza|recuerda)(?:te)?\s*(?:bien|(?:bien )?esto)?\s*:|(?:aprende|apunta|recuerda) que(?=\s))\s*/i, "");
  return lista.replace(/^\s*(?:(?:ahora|venga|anda|pues),? )?(?:dime|di)[,:]? (?=(?:cu[aá]nt[oa]s?|qui[eé]n|d[oó]nde|cu[aá]ndo|qu[eé] (?:es|son|significa))\s)/i, "") || m;
}

class Mente {
  constructor(cerebro, ctx, azar) {
    this.c = cerebro;
    this.ctx = ctx;
    this.azar = azar;
  }

  // ---------- voz ----------

  suerte(p) {
    return this.azar() < p;
  }
  uno(lista) {
    return lista[Math.min(lista.length - 1, Math.floor(this.azar() * lista.length))];
  }
  insulto() {
    const propios = this.c.insultos;
    return propios.length && this.suerte(0.3) ? this.uno(propios) : this.uno(INSULTOS);
  }

  decir(cat, datos = {}) {
    const cunao = this.suerte(PARTE_CUNAO[nivel(this.c)]);
    const tono = cunao ? "cunao" : "bruto";
    const lista = FRASES[cat][tono];
    const libres = lista.map((_, i) => i).filter((i) => !this.ctx.recientes.includes(cat + tono + i));
    const i = this.uno(libres.length ? libres : lista.map((_, k) => k));
    this.ctx.recientes = [...this.ctx.recientes, cat + tono + i].slice(-RECIENTES);
    const usados = new Set();
    const insulto = () => {
      let x = this.insulto();
      for (let k = 0; k < 6 && usados.has(x); k++) x = this.insulto();
      usados.add(x);
      return x;
    };
    const v = { ...datos };
    if (v.f && !cunao) v.f = primitivo(v.f);
    let s = lista[i].replace(/\{(\w+)\}/g, (_, k) => (/^i\d?$/.test(k) ? insulto() : v[k] ?? ""));
    s = sinPuntoDoble(s);
    return s.replace(/(^|(?<!\.\.|(?:^|[\s.])\p{L})[.!?]\s+|\n)([¡¿«"]*)(\p{Ll})/gu, (_, a, b, c) => a + b + c.toUpperCase());
  }

  /** Una frase suya, sin plantilla. Cuanto más vocabulario tiene, más se suelta. */
  frasePropia(tema = this.ctx.tema) {
    const g = inventar(this.c, this.azar, tema);
    if (!g) return null;
    this.ctx.dicho = [];
    this.ctx.inventada = g;
    return this.decir("inventa", { g });
  }
  /** Lo que ha leído: primero el dato y detrás una ida de olla suya, que con desgracias se calla. */
  contarASuManera(leido, busca) {
    const { titulo, asunto = "", frase = "", predicado = "" } = leido;
    const dato = elDato(leido, busca);
    if (esSerio(busca.frase, titulo, frase, predicado, asunto.slice(0, 110))) return dato;
    const g = desvariar(this.c, this.azar, deQueVa(leido, busca), (f) => !esSerio(f));
    return g ? `${dato}. ${mayus(this.suerte(0.5) ? g : this.decir("ida", { g }))}` : dato;
  }
  coletilla() {
    const g = inventar(this.c, this.azar);
    return g ? ` ${mayus(g)}.` : "";
  }
  ganasDeInventar() {
    return Math.min(0.7, vocabulario(this.c) / 120);
  }
  /** Un cerebro de antes de saber inventar empieza por lo que ya le habían enseñado. */
  heredarHabla() {
    this.c.habla = {};
    for (const [k, c] of Object.entries(this.c.conceptos)) for (const h of c.h) escuchar(this.c, this.frase(k, h));
    this.tocar();
  }

  // ---------- memoria ----------

  tocar() {
    this.c.cambios = (this.c.cambios || 0) + 1;
  }
  concepto(clave) {
    return tiene(this.c.conceptos, clave) ? this.c.conceptos[clave] : null;
  }
  nombrar(clave, pl = false) {
    const c = this.concepto(clave);
    const p = this.ctx.pendiente;
    const n = c?.n || (p?.clave === clave ? p.nombre : clave);
    const d = c ? c.d : "";
    if (!d) return n;
    if (!pl) return `${d} ${n}`;
    const [cabeza, ...resto] = n.split(" ");
    return `${d === "la" ? "las" : "los"} ${[plural(cabeza), ...resto].join(" ")}`;
  }
  frase(clave, h) {
    const neg = h.no ? "no " : "";
    const quien = this.nombrar(clave, h.pl);
    // "A los perros les gustan los huesos"
    return `${/^les? /.test(h.t) ? `a ${quien}`.replace(/^a el /, "al ") : quien} ${neg}${h.t}`;
  }

  crear(suj, pl) {
    const clave = claveDe(suj.nucleo);
    if (!clave || clave.length > 60 || clave === "constructor" || clave === "__proto__") return null;
    let c = this.concepto(clave);
    const siglas = !this.grita && /^\p{Lu}{2,7}$/u.test(suj.nucleo);
    if (!c) {
      if (Object.keys(this.c.conceptos).length >= MAX.conceptos) this.olvidarElMasFlojo();
      const esPlural = pl && !/ y /.test(suj.nucleo) && /s$/.test(normalizar(suj.nucleo).split(" ")[0]);
      let nombre = suj.nucleo;
      if (esPlural) nombre = [claveConTildes(pares(nombre)[0].o), ...pares(nombre).slice(1).map((x) => x.o)].join(" ");
      // "El Danubio" es un nombre propio y "la ONU", unas siglas; "EL PERRO" es que grita.
      if (nombre.length > 1 && !siglas && nombre === nombre.toUpperCase()) nombre = nombre.toLowerCase();
      c = this.c.conceptos[clave] = { n: nombre, d: articulo(suj.det, clave), h: [] };
    } else {
      if (siglas) c.n = suj.nucleo;
      if (/^\p{Lu}\p{Ll}/u.test(suj.nucleo) && /^\p{Ll}/u.test(c.n) && suj.det && !pl) c.n = c.n.charAt(0).toUpperCase() + c.n.slice(1);
      if (!c.d && suj.det) c.d = articulo(suj.det, clave);
      // De "los volcanes" se quedó con "volcan"; si luego oye "un volcán", aprende la tilde.
      if (suj.nucleo.toLowerCase() !== c.n.toLowerCase() && normalizar(suj.nucleo) === normalizar(c.n) && /[áéíóú]/i.test(suj.nucleo) && !/[áéíóú]/i.test(c.n)) c.n = suj.nucleo;
    }
    return clave;
  }

  olvidarElMasFlojo() {
    let peor = null;
    let min = Infinity;
    for (const [k, c] of Object.entries(this.c.conceptos)) {
      const f = c.h.reduce((s, h) => s + h.f, 0);
      if (f < min) [peor, min] = [k, f];
    }
    if (peor) this.borrar(peor);
  }
  borrar(clave) {
    const c = this.concepto(clave);
    if (!c) return false;
    this.c.total = Math.max(0, this.c.total - c.h.length);
    delete this.c.conceptos[clave];
    this.tocar();
    return true;
  }

  /** Guarda un hecho. Devuelve { h, estado: "nuevo" | "repetido" | "corregido" }. */
  apuntar(clave, { t, k, no = false, pl = false }) {
    const c = this.concepto(clave);
    t = t.slice(0, MAX.hecho).replace(/\bmi\b/gi, "tu").replace(/\bmis\b/gi, "tus");
    const firma = raices(t).join(" ");
    const igual = c.h.find((h) => raices(h.t).join(" ") === firma) || c.h.find((h) => mismoHecho(h.t, t));
    this.tocar();
    if (igual) {
      if (Boolean(igual.no) === no) {
        igual.f = Math.min(9, igual.f + 1);
        delete igual.w; // Si se lo confirma una persona, ya es suyo.
        return { h: igual, estado: "repetido" };
      }
      if (no) igual.no = 1;
      else delete igual.no;
      igual.f = 2;
      return { h: igual, estado: "corregido" };
    }
    const h = { t, k, f: 1 };
    if (no) h.no = 1;
    if (pl) h.pl = 1;
    if (c.h.length >= MAX.hechos) {
      const flojo = c.h.reduce((a, b) => (b.f < a.f ? b : a));
      c.h.splice(c.h.indexOf(flojo), 1);
      this.c.total--;
    }
    c.h.push(h);
    this.c.total++;
    return { h, estado: "nuevo" };
  }

  /** El concepto conocido más largo que aparece dentro de un texto. */
  conceptoEn(texto, evitar = "") {
    const p = trocear(texto);
    for (let l = Math.min(5, p.length); l > 0; l--)
      for (let i = 0; i + l <= p.length; i++) {
        const k = claveDe(p.slice(i, i + l).join(" "));
        if (k !== evitar && this.concepto(k) && !(l === 1 && RELLENO.has(p[i]))) return k;
      }
    return null;
  }

  recordar(clave, hechos, max = 3, presentar = false) {
    const antes = (h) => (presentar && define(h) ? 1 : 0);
    const orden = [...hechos].sort((a, b) => antes(b) - antes(a) || b.f - a.f + (this.azar() - 0.5)).slice(0, max);
    this.ctx.tema = clave;
    this.ctx.dicho = orden.map((h) => ({ c: clave, t: h.t }));
    const bruto = nivel(this.c) === 0;
    let s = "";
    orden.forEach((h, i) => {
      const f = i && Boolean(h.pl) === Boolean(orden[i - 1].pl) ? `${h.no ? "no " : ""}${h.t}` : this.frase(clave, h);
      const junto = i && Boolean(h.pl) === Boolean(orden[i - 1].pl);
      s += i ? (junto ? (i === orden.length - 1 ? " y " : ", ") : ". ") + (junto ? f : mayus(f)) : mayus(f);
    });
    if (orden.length === 1 && orden[0].w) {
      const c = this.concepto(clave);
      s = mayus(this.contarASuManera({ titulo: orden[0].w, frase: s, predicado: orden[0].t }, { termino: c.n }));
    }
    if (bruto) s = mayus(primitivo(s));
    s += ".";
    // De vez en cuando se le cruzan los cables con otra cosa que sabe.
    if (this.suerte(0.12)) {
      const otra = this.otroConcepto(clave);
      if (otra) s += " " + this.decir("mezcla", { x: this.nombrar(otra) });
    }
    return s;
  }
  otroConcepto(clave) {
    const ks = Object.keys(this.c.conceptos).filter((k) => k !== clave && this.c.conceptos[k].h.length);
    return ks.length ? this.uno(ks) : null;
  }

  // ---------- pensar ----------

  pensar(m, n) {
    if (pideAyuda(m)) return AYUDA_SERIA;
    if (!m) return this.decir("noPillo");
    const frases = this.crudo.split(/(?<=[.;!?])\s+|\n+/).map((f) => f.trim()).filter(Boolean);
    if (m.length > MAX.mensaje || frases.length > 5) return this.parrafada(frases);
    let pendiente = this.ctx.pendiente;
    const inventada = this.ctx.inventada;
    this.ctx.pendiente = null;
    this.ctx.inventada = "";
    if (esOdio(m)) return this.decir("odio");
    if (motivoVeto(m) === "personal") return this.decir("personal");
    if (/^[^aeiou\d\s]{4,}$|^(.)\1{3,}$|^[asdfghjkl]{5,}$/.test(n) && !/^(?:j|h)/.test(n)) return this.decir("noPillo");
    if (!n) return /[¿?]/.test(m) ? this.decir("noPillo") : this.decir("risa");

    if (esTeclazo(n) && !/^(?:(?:j|h)[aeio]|xd)/.test(n)) return this.decir("noPillo");
    const esVerbo = (x) => VERBOS.has(x.n) || tiene(this.c.verbos, x.n) || esPasado(x.o);
    m = sinColetilla(m, esVerbo);
    if (!/[¿?]/.test(m)) m = ponerTildes(m, esVerbo);
    n = normalizar(m);
    this.mirada = mirar(this.c.red, m);
    const { clase, seguridad } = this.mirada;
    if (pendiente && pendiente.tipo !== "sino" && noEsRespuesta(n, clase, seguridad)) pendiente = null;

    if (this.ctx.enfado >= 4) {
      this.ctx.enfado -= 2;
      if (clase !== "disculparse" && !/perdon|disculp|siento/.test(n)) return this.decir("harto");
    }

    const aclara = this.ctx.previo && aclaracion(n);
    if (aclara) return this.recolocarNeuronas(aclara);

    // "Mozart compuso música" habla de música, no la pide.
    const cuentaAlgo = !/[¿?]/.test(m) && analizar(m, this.c.verbos)?.sujeto;
    const media = !cuentaAlgo && !(seguridad > 0.85 && !/^(?:musica|video)$/.test(clase)) && this.pedirMedia(n);
    if (media) return media;

    const orden = this.orden(m, n);
    if (orden) return orden;

    const aprendida = this.respuestaAprendida(n, 0.99);
    if (aprendida) return aprendida;

    const corregida = !/[¿?]/.test(m) && this.correccion(m, n);
    if (corregida) return corregida;
    // "También viven en el mar" sigue con lo que le estaban contando, aunque él haya preguntado otra cosa.
    const sigue = /^(?:y|tambien|ademas)\b/.test(n) && !/[¿?]/.test(m) && this.ctx.dicho[0];
    if (sigue && this.concepto(sigue.c)) {
      const a = analizar(m, this.c.verbos);
      const r = a && !a.sujeto && this.leccion(m, this.sujetoDe(sigue.c));
      if (r) return r;
    }

    if (inventada && this.opinanDe(inventada, n)) return this.decir(/^(?:no|mentira|mal|que va|falso)/.test(n) ? "malaFrase" : "buenaFrase");

    // "Dime un planeta rojo" le suena a que hable, pero hay algo concreto que contestar.
    // Y "capital de Francia" a secas, si es una ficha que tiene.
    if (!pendiente && n.includes(" ") && !/[!¡]/.test(m) && this.concepto(claveDe(n))?.h.length) return this.contar(claveDe(n), m);
    if (/^(?:define|definicion de) \S/.test(n) && !/[!¡]/.test(m)) return this.contar(n.replace(/^(?:define|definicion de) (?:(?:el|la|los|las|un|una) )?/, ""), m);
    if (/^(?:define|explica(?:me)?|definicion de) \S/.test(n) && this.concepto(claveDe(n.replace(/^(?:define|explica(?:me)?|definicion de) /, "")))) return this.contar(n.replace(/^(?:define|explica(?:me)?|definicion de) /, ""), m);
    if (/^(?:dime|di|nombra(?:me)?) (?:el|la|los|las|un|una|algun|alguna|que|quien|cual|cuando|donde|cuant[oa]s?) \S/.test(n)) {
      const p = entender(m, this.c.verbos);
      const r = p && p.quiere.length && buscarDato(this.c.conceptos, p);
      if (r) return this.recordar(r[0].k, [r[0].h]);
    }

    // "quien pinto el guernica", sin interrogaciones: si sabe la respuesta, es que era una pregunta.
    const duda = /[¿?]/.test(m) ? 0 : pareceInterrogacion(m);
    if (duda && !(pendiente && duda < 2 && PARECE_DEFINICION.test(n))) {
      const p = entender(m, this.c.verbos);
      if (p && p.tipo !== "sino" && p.quiere.length && (this.conceptoDe(p) || buscarDato(this.c.conceptos, p))) return this.buscar(m, m, n);
    }

    this.charlando = true;
    // "Los árboles tienen hojas" es una lección aunque a la red le suene a insulto, salvo que esté segurísima.
    const pareceLeccion = cuentaAlgo && clase !== "ensenar" && (seguridad < 0.9 || /^(?:musica|video)$/.test(clase) || (clase === "insultar" && !trocear(n).some((p) => TACOS.has(p) || /^(?:tu|te|eres)$/.test(p))));
    // Con "quién" o "qué" en medio no hay nada que aprender, solo algo que contestar.
    if (duda === 2 && /^(?:ensenar|preguntar)$/.test(clase)) return this.social(m, n, null) || this.pregunta(m, n, true);
    if (!pendiente && seguridad >= SEGURA && !pareceLeccion) {
      const r = this.segunLaRed(clase, m, n);
      if (r) return r;
    }
    const social = this.social(m, n, pendiente);
    if (social) return social;

    const pregunta = this.pregunta(m, n);
    if (pregunta) return pregunta;

    if (pendiente) {
      const r = this.contestaPendiente(pendiente, m, n);
      if (r) return r;
    }

    const leccion = this.leccion(m);
    if (leccion) return leccion;

    if (seguridad >= DUDOSA) {
      const r = this.segunLaRed(clase, m, n);
      if (r) return r;
    }
    return this.divagar(m, n);
  }

  /** Un texto largo: se lo lee frase a frase, aprende lo que pilla y se salta lo que no debe guardar. */
  parrafada(frases) {
    const antes = this.c.total;
    this.mirada = mirar(this.c.red, frases[0]);
    this.ctx.dicho = [];
    let ultima = null;
    for (const f of frases.slice(0, MAX.frases)) {
      if (/[¿?]/.test(f) || f.length > MAX.mensaje || motivoVeto(f)) continue;
      if (this.c.total - antes < MAX.lecciones) {
        this.leccion(f);
        if (this.ctx.dicho[0]) ultima = this.ctx.dicho[0];
      }
      if (escuchar(this.c, f, this.ctx.nombre)) this.tocar();
    }
    this.ctx.pendiente = null;
    this.ctx.inventada = "";
    const n = this.c.total - antes;
    const h = ultima && this.concepto(ultima.c)?.h.find((x) => x.t === ultima.t);
    if (n < 1 || !h) return this.decir("mucho");
    return this.decir("parrafada", { n: String(n), f: this.frase(ultima.c, h) });
  }

  /** Hace lo que toca con una intención. Devuelve null si no sabe por dónde cogerlo. */
  segunLaRed(clase, m, n) {
    // "¿Tú de qué equipo eres?" le suena a insulto por el "eres", pero está preguntando.
    if (clase === "insultar" && preguntaSobreEl(m, n)) clase = "preguntar";
    const suelto = { insultar: "insultado", saludar: "saludo", despedirse: "despedida", agradecer: "gracias", piropear: "cumplido", reir: "risa" };
    switch (clase) {
      case "ensenar":
        return this.leccion(m);
      case "preguntar":
        return this.social(m, n, null) || this.pregunta(m, n, true);
      case "musica":
      case "video":
        this.charlando = false;
        return { texto: this.decir(clase), tipo: clase };
      case "inventar":
        return this.frasePropia("") || this.decir("sinFrase");
      case "disculparse":
        this.ctx.enfado = 0;
        return this.decir("perdon");
      case "negar":
        // "No hables así" es una orden, no un desmentido: no hay que olvidar nada.
        if (/^(?:oye |pero |y )?no (?:me |te |lo )?(?:hables|grites|digas|seas|pongas|hagas|insultes|contestes|repitas|empieces)\b/.test(n)) return null;
        return niegaSinMas(n) ? this.desmentir(n) : null;
      case "asentir":
        return this.confirmar();
      case "insultar": {
        const x = n.match(ERES);
        return x ? this.meDicenQueSoy(x[1], m) : this.meInsultan();
      }
      case "saludar":
        if (/^(?:hola )?(?:que tal|como) (?:estas|andas|vas|te va|va)\b/.test(n)) return this.decir("comoEstas");
    }
    return suelto[clase] ? this.decir(suelto[clase]) : null;
  }

  /** Le han dicho qué quería decir el mensaje anterior: entrena la red y lo intenta otra vez. */
  recolocarNeuronas([clase, , nombre]) {
    const m = this.ctx.previo;
    const veto = motivoVeto(m);
    this.corrigiendo = true;
    if (pideAyuda(m)) return AYUDA_SERIA;
    if (veto) return this.decir(veto);
    const red = aprender(this.c.red, m, clase, this.azar);
    if (red) {
      this.c.red = red;
      this.tocar();
    }
    this.mirada = mirar(this.c.red, m);
    const antes = this.decir(red ? "redAprende" : "redTerca", { x: nombre });
    const r = this.segunLaRed(clase, m, normalizar(m));
    if (!r) return antes;
    return typeof r === "string" ? `${antes} ${r}` : { ...r, texto: `${antes} ${r.texto}` };
  }

  /** Quita un hecho, y el concepto si se queda vacío. */
  quitar(clave, h) {
    const c = this.concepto(clave);
    if (!c?.h.includes(h)) return false;
    c.h.splice(c.h.indexOf(h), 1);
    this.c.total--;
    if (!c.h.length) delete this.c.conceptos[clave];
    this.tocar();
    return true;
  }
  /** Lo que acaba de decir y sigue sabiendo. */
  recienDicho() {
    return this.ctx.dicho.flatMap((d) => {
      const h = this.concepto(d.c)?.h.find((y) => y.t === d.t);
      return h ? [{ ...d, h }] : [];
    });
  }
  sujetoDe(clave) {
    const c = this.concepto(clave);
    return { texto: c.n, nucleo: c.n, det: c.d };
  }

  desmentir(n = "") {
    const d = this.recienDicho();
    this.ctx.dicho = [];
    // "¿Marte es azul?" "Que no, es rojo." "No." Le está dando la razón.
    if (d.some((x) => x.s === "no") && /^(?:que )?no\b/.test(n)) return this.decir("confirmado");
    // Lo que soltó por no saber la respuesta no es lo que le discuten.
    if (!d.length || d.some((x) => x.s === "otra")) return this.decir("corregidoNada");
    if (d.length > 1) return this.decir("cualMentira", { f: this.frase(d[0].c, d[0].h) });
    d[0].h.f -= 2;
    this.tocar();
    if (d[0].h.f <= 0) this.quitar(d[0].c, d[0].h);
    return this.decir("corregido");
  }

  /** "No, es verde", "no es rojo, es verde", "mentira, en 1990": cambia lo que sabía por lo que le dicen. */
  correccion(m, n) {
    if (motivoVeto(m)) return null;
    const viejo = this.recienDicho().find((x) => x.s !== "otra") || null;
    const tema = this.recienDicho()[0]?.c;
    const resto = trasLaReplica(m);
    if (resto && niegaSinMas(normalizar(resto))) return this.desmentir();
    if (/^no (?:esta (?:nada )?mal|es para tanto|es nada)\b/.test(n)) return this.decir("confirmado");
    const texto = sinSino(resto || m);
    const trozos = partirClausulas(texto, this.c.verbos);
    const a = analizar(trozos[0], this.c.verbos);
    if (a && /^es que\b/.test(normalizar(a.predicado))) return null;

    if (a?.no) {
      const clave = a.sujeto ? this.resolver(a.sujeto.nucleo) : tema;
      const c = clave && this.concepto(clave);
      if (!c) return null;
      const falsos = c.h.filter((h) => !h.no && desmiente(a.predicado, h.t));
      const b = trozos[1] && analizar(trozos[1], this.c.verbos);
      if (b && !b.no && (falsos.length || texto !== m) && (!b.sujeto || this.resolver(b.sujeto.nucleo) === clave)) return this.cambiar(clave, falsos, b.predicado);
      if (!a.sujeto && viejo?.s === "no") return this.decir("confirmado");
      if (!a.sujeto && falsos.length) {
        for (const h of falsos) this.quitar(clave, h);
        this.ctx.dicho = [];
        return this.decir("corregido");
      }
      return null;
    }
    if (!resto) return this.datoSuelto(viejo, m, n);

    if (a?.sujeto) {
      const clave = claveDe(a.sujeto.nucleo);
      const c = this.concepto(clave);
      if (!c) return this.leccion(texto);
      const mal = c.h.filter((h) => choca(clave, h.t, a.predicado) || (viejo?.c === clave && h === viejo.h && h.k === "ser" && a.familia === "ser"));
      return mal.length ? this.cambiar(clave, mal, a.predicado) : this.leccion(texto);
    }
    if (!viejo) return tema && a ? this.leccion(texto, this.sujetoDe(tema)) : null;
    // "¿Quién pintó…?" "Velázquez." "No, Goya": lo que cambia es el quién.
    const quien = /^[¿\s]*qui[eé]n/i.test(this.ctx.pregunta) && resto.match(/^(?:(?:fue|es|era|lo hizo) )?(\p{Lu}\p{L}+(?: \p{Lu}\p{L}+){0,2})$/u);
    if (quien) {
      const { t } = viejo.h;
      this.quitar(viejo.c, viejo.h);
      return this.leccion(`${quien[1]} ${t}`);
    }
    const encajado = encajar(viejo.h.t, resto);
    if (encajado) return this.cambiar(viejo.c, [viejo.h], encajado);
    if (!a || a.verboNuevo) return null;
    const mal = this.concepto(viejo.c).h.filter((h) => choca(viejo.c, h.t, a.predicado) || (h === viejo.h && h.k === a.familia && (h.k === "ser" || canon(trocear(h.t)[0]) === canon(a.verbo))));
    return this.cambiar(viejo.c, mal, a.predicado);
  }

  /** "Fue en 1990", nada más contestar que en 1989. */
  datoSuelto(viejo, m, n) {
    if (!viejo || !/^(?:es|son|fue|fueron|era) (?:en )?\d+$/.test(n)) return null;
    const t = encajar(viejo.h.t, m.replace(/[.!]+$/, ""));
    return t && !mismoHecho(t, viejo.h.t) ? this.cambiar(viejo.c, [viejo.h], t) : null;
  }

  cambiar(clave, falsos, t) {
    const suj = this.sujetoDe(clave);
    const a = analizar(`${this.nombrar(clave)} ${t}`, this.c.verbos);
    const v = a?.verbo || trocear(t)[0];
    for (const h of falsos) this.quitar(clave, h);
    this.crear(suj, false);
    const { h } = this.apuntar(clave, { t, k: familiaDe(v), pl: a?.plural });
    this.ctx.tema = clave;
    this.ctx.dicho = [{ c: clave, t: h.t }];
    return this.decir(falsos.length ? "negado" : "aprendido", { f: this.frase(clave, h) });
  }

  olvidar(que) {
    if (que.todo) return this.decir("olvidaTodo");
    if (que.eso) {
      const d = this.recienDicho();
      if (!d.length) return this.decir("corregidoNada");
      const f = this.frase(d[0].c, d[0].h);
      for (const { c, h } of d) this.quitar(c, h);
      this.ctx.dicho = [];
      return this.decir("olvidaHecho", { f });
    }
    if (que.hecho || que.duda) {
      const p = que.duda && entender(que.duda, this.c.verbos);
      if (p && this.conceptoDe(p) && p.tipo === "persona") return this.olvidar({ nombre: this.conceptoDe(p) });
      const a = que.hecho && analizar(que.hecho, this.c.verbos);
      const clave = a?.sujeto && this.resolver(a.sujeto.nucleo);
      const r = p ? p.quiere?.length && buscarDato(this.c.conceptos, p) : (this.concepto(clave)?.h || []).filter((h) => Boolean(h.no) === a.no && desmiente(a.predicado, h.t)).map((h) => ({ k: clave, h }));
      if (!r?.length) return this.decir("olvidaNada");
      const f = this.frase(r[0].k, r[0].h);
      this.quitar(r[0].k, r[0].h);
      this.ctx.dicho = [];
      return this.decir("olvidaHecho", { f });
    }
    if (!que.nombre) return this.decir("corregidoNada");
    const i = this.c.respuestas.findIndex((r) => r.si === que.nombre);
    if (i >= 0) {
      this.c.respuestas.splice(i, 1);
      this.c.total--;
      this.tocar();
      return this.decir("olvidaX", { x: que.nombre });
    }
    let clave = claveDe(que.nombre);
    if (!this.concepto(clave)) {
      // "Armstrong" es Neil Armstrong, si no conoce a otro.
      const p = clave.split(" ");
      const gente = Object.keys(this.c.conceptos).filter((k) => !this.c.conceptos[k].d && /^\p{Lu}\S+ \p{Lu}\S+$/u.test(this.c.conceptos[k].n) && p.every((x) => k.split(" ").includes(x)));
      if (gente.length !== 1) return this.decir("olvidaNada");
      clave = gente[0];
    }
    const nombre = this.nombrar(clave);
    olvidarHabla(this.c, clave);
    this.borrar(clave);
    return this.decir("olvidaX", { x: nombre });
  }

  confirmar() {
    for (const { c, t, s } of this.ctx.dicho) {
      if (s === "otra") continue;
      const h = this.concepto(c)?.h.find((y) => y.t === t);
      if (h) {
        h.f = Math.min(9, h.f + 1);
        this.tocar();
      }
    }
    this.ctx.dicho = [];
    return this.decir("confirmado");
  }

  opinanDe(frase, n) {
    const bien = /^(?:si|muy bien|bien|jaj\w*|jej\w*|muy buena?|buenisima|bravo|que bueno|me gusta|exacto|genial|verdad|es verdad)$/.test(n);
    const mal = /^(?:no|mentira|mal|muy mal|eso no|que va|falso|eso es mentira|es mentira|no tiene sentido|eso no tiene sentido)$/.test(n);
    if (!bien && !mal) return false;
    valorar(this.c, frase, bien ? 1 : -1);
    this.tocar();
    return true;
  }

  pedirMedia(n) {
    const VERBO = "(?:pon(?:me|nos|er|ga|gas)?|busca(?:me|nos)?|pincha(?:me)?|reproduce(?:me)?|enseña(?:me)?|echa(?:me)?|quiero (?:ver|oir|escuchar)|toca(?:me)?|dame|saca(?:me)?|sueltame|otr[oa])";
    const RELL = "(?: (?!no\\b)\\S+){0,3}? ";
    if (/^(?:no|cuando|si te|qu[ei])\b/.test(n)) return null;
    if (new RegExp(`(?:^|\\b)${VERBO}${RELL}(?:videos?|videoclips?|youtube|peli(?:cula)?)\\b`).test(n) || /^(?:un )?video$|^otro video\b/.test(n))
      return { texto: this.decir("video"), tipo: "video" };
    if (new RegExp(`(?:^|\\b)${VERBO}${RELL}(?:musica|musiquilla|musiquita|cancion(?:es|cilla)?|temas?|temazos?|temita|tonadillas?|coplas?|pasodobles?|rolas?|bandcamp|disco)\\b`).test(n) || /^(?:musica|otra cancion)\b(?! es)/.test(n) && n.split(" ").length < 4)
      return { texto: this.decir("musica"), tipo: "musica" };
    return null;
  }

  orden(m, n) {
    let x = m.match(/^(?:oye,?\s*)?(?:cuando|si)\s+(?:yo\s+|alguien\s+)?(?:te\s+|me\s+)?(?:diga|digan|dicen|digo|dice|pregunte|pregunten|pregunto|preguntan|oigas)\s+["«“']?(.+?)["»”']?\s*,?\s+(?:tú\s+|tu\s+)?(?:di|dices|responde|respondes|contesta|contestas|dirás|respondeme)\s*:?\s+["«“']?(.+?)["»”'.]*$/i);
    if (x) {
      const [si, di] = [normalizar(x[1]), x[2].trim()];
      const veto = motivoVeto(si) || motivoVeto(di);
      if (veto) return this.decir(veto);
      if (!si || di.length > 200) return this.decir("mucho");
      const ya = this.c.respuestas.find((r) => r.si === si && normalizar(r.di) === normalizar(di));
      if (ya) ya.f++;
      else {
        this.c.respuestas.push({ si, di, f: 1 });
        this.c.total++;
        if (this.c.respuestas.length > MAX.respuestas) {
          this.c.respuestas.shift();
          this.c.total--;
        }
      }
      this.tocar();
      return this.decir("mandado", { x: x[1], f: di });
    }
    if (/^(?:no|nunca)(?: te)? (?:olvides|borres)\b/.test(n)) return this.decir("confirmado");
    const que = queOlvidar(m, n);
    if (que) return this.olvidar(que);
    if (/^(?:di(?:me)? algo|habla|hablame|cuentame algo|inventa(?:te)?(?: algo| una frase)?|di(?:me)? una frase|suelta una frase|filosofa)(?: tuya| tuyo| nuevo| mas)?$/.test(n) || /^otra(?: frase)?$/.test(n))
      return this.frasePropia("") || this.decir("sinFrase");
    if (/^(?:ayuda|ayudame|como funcionas?$|que puedo (?:hacer|decir)|que puedes hacer|como te enseño|como aprendes)\b/.test(n)) return this.decir("ayuda");
    if (/^(?:que|cuanto|cuantas cosas) (?:cosas )?(?:sabes|has aprendido|conoces)(?: hacer| ya)?$/.test(n)) {
      const k = this.otroConcepto("");
      if (!k) return this.decir("queSabesNada");
      return this.decir("queSabes", { n: String(this.c.total), f: this.frase(k, this.uno(this.concepto(k).h)) });
    }
    return null;
  }

  respuestaAprendida(n, minimo) {
    const a = new Set(raices(n));
    let mejor = null;
    let nota = 0;
    for (const r of this.c.respuestas) {
      let s = r.si === n ? 1 : 0;
      if (!s && a.size) {
        const b = new Set(raices(r.si));
        const comun = [...b].filter((x) => a.has(x)).length;
        s = b.size ? (0.98 * comun) / (a.size + b.size - comun) : 0;
      }
      if (s > nota || (s === nota && s && this.suerte(0.5))) [mejor, nota] = [r, s];
    }
    return mejor && nota >= minimo ? mayus(mejor.di) : null;
  }

  social(m, n, pendiente) {
    const corto = n.split(" ").length <= 6;
    let x;

    // Correcciones y aplausos
    if (!/[¿?]/.test(m) && (niegaSinMas(n) || n === "eso no")) {
      if (pendiente?.tipo === "sino") return this.contestaPendiente(pendiente, m, n);
      return this.desmentir(n);
    }
    if (/^(?:si|muy bien|bien|correcto|exacto|eso es|asi es|verdad|es verdad|cierto|perfecto|bravo|claro|efectivamente|vale|ok|asi me gusta|eso es (?:verdad|cierto|correcto)|(?:exacto|correcto|si|eso es) (?:muy bien|asi es|es verdad|correcto|exacto))$/.test(n)) {
      if (pendiente?.tipo === "sino") return this.contestaPendiente(pendiente, m, n);
      return this.confirmar();
    }

    if (/^(?:j[aeiouj]{2,}|(?:ja|je|ji|jo|ha|he)(?: ?(?:ja|je|ji|jo|ha|he))+|lol|xd+)\b/.test(n)) return this.decir("risa");
    if (/\b(?:perdon|perdona(?:me)?|lo siento|disculpa(?:me)?)\b/.test(n) && corto) {
      this.ctx.enfado = 0;
      return this.decir("perdon");
    }

    // Insultos que le caen
    x = n.match(ERES);
    if (x && !/[¿?]/.test(m) && !/^(?:quien|que)\b/.test(n)) return this.meDicenQueSoy(x[1], m);
    if (trocear(n).some((p) => TACOS.has(p) && !/^(?:animal|bestia|burro|burra|cerdo|feo)$/.test(p)) && corto && !analizar(m, this.c.verbos)?.sujeto && !/^(?:que|quien|como)\b/.test(n)) return this.meInsultan();
    if (/\b(?:que te (?:den|jodan|folle un pez)|vete a (?:la mierda|tomar por culo|freir esparragos|paseo)|callate|cierra (?:el pico|la boca)|a la mierda|hij[oa] de (?:puta|perra|la gran\w*|mala madre|tu madre))\b/.test(n)) return this.meInsultan();

    if (/^(?:hola|holi|buenas|buenos dias|buen dia|hey|ey|saludos|que tal|que pasa|que hay|aupa|hola que tal|hola buenas)\b/.test(n) && n.split(" ").length <= 4) return this.decir("saludo");
    if (/^(?:adios|chao|hasta (?:luego|mañana|pronto|la vista|otra)|me voy|nos vemos|agur|buenas noches)\b/.test(n) && corto) return this.decir("despedida");
    if (/^(?:muchas |mil )?gracias\b/.test(n)) return this.decir("gracias");
    if (/^(?:te quiero|me gustas|me caes bien)\b/.test(n)) return this.decir("cumplido");
    if (/^(?:no me gustas|me caes mal|te odio|das asco)\b/.test(n)) return this.meInsultan();

    // Quién es quién
    if (/^(?:y )?(?:tu )?(?:como te llamas|quien eres|que eres|cual es tu nombre)(?: tu)?$/.test(n)) return this.decir("quienSoy", { y: this.c.nombre });
    if (/^(?:como (?:estas|andas|vas|te va|te encuentras)|estas bien)\b/.test(n)) return this.decir("comoEstas");
    if (/^(?:que (?:haces|estas haciendo)|a que te dedicas)$/.test(n)) return this.decir("queHaces");
    if (/^(?:como me llamo|quien soy(?: yo)?|cual es mi nombre|sabes (?:como me llamo|mi nombre))$/.test(n))
      return this.ctx.nombre ? this.decir("nombreSabido", { x: this.ctx.nombre }) : this.decir("nombreNoSabido");
    x = m.match(/^(?:tú\s+|tu\s+|ahora\s+|a partir de ahora\s+)*(?:te llamas|te llamarás|te voy a llamar|tu nombre es)\s+(.{1,40}?)[.!]*$/i);
    if (x) {
      const veto = motivoVeto(x[1]);
      if (veto) return this.decir(veto);
      this.c.nombre = mayus(x[1]);
      this.tocar();
      return this.decir("rebautizado", { y: this.c.nombre });
    }
    x = m.match(/^(?:hola,?\s+)?(?:yo\s+)?(?:me llamo|mi nombre es)\s+([\p{L}' -]{1,30}?)[.!]*$/iu);
    if (x) {
      this.ctx.nombre = mayus(x[1].trim());
      return this.decir("tuNombre", { x: this.ctx.nombre });
    }

    if (/[¿?]/.test(m)) return null;
    x = m.match(/^(?:yo\s+)?soy\s+(.{1,60}?)[.!]*$/i);
    if (x) return this.decir("tuEres", { x: x[1] }) + this.preguntarPor(x[1], 0.6);
    x = m.match(/^(?:yo\s+)?(?:estoy|me siento|tengo)\s+(.{1,60}?)[.!]*$/i);
    if (x) return this.decir("animo", { x: x[1] });
    x = m.match(/^(?:a mí\s+|a mi\s+)?(?:no\s+)?(?:me gustan?|me encantan?|adoro|odio|prefiero|quiero)\s+(.{1,60}?)[.!]*$/i);
    if (x) return this.decir("gusto", { x: x[1] }) + this.preguntarPor(x[1], 0.7, true);
    return null;
  }

  meInsultan() {
    this.ctx.enfado += 1;
    return this.decir("insultado");
  }

  meDicenQueSoy(que, m) {
    if (/^(?:listo|lista|inteligente|guapo|guapa|genial|majo|maja|simpatico|simpatica|gracioso|divertido|bueno|buena|el mejor|la leche|un crack|crack)\b/.test(que)) return this.decir("cumplido");
    const veto = motivoVeto(m);
    if (veto) return this.decir(veto);
    const nuevo = que.split(" ").length <= 4 && !TACOS.has(que) && !this.c.insultos.some((i) => normalizar(i) === que);
    this.ctx.enfado += 1;
    if (!nuevo) return this.decir("insultado");
    const limpio = unir(pares(m).slice(-que.split(" ").length)).toLowerCase();
    this.c.insultos.push(limpio);
    if (this.c.insultos.length > MAX.insultos) this.c.insultos.shift();
    this.tocar();
    return this.decir("insultoNuevo", { x: limpio });
  }

  // ---------- mirarlo en la enciclopedia ----------

  /** No tiene ni idea: si es algo que puede venir en Wikipedia, deja dicho qué hay que mirar. */
  apuntarBusqueda(m) {
    const frase = m.replace(/[¿?¡!"«»]/g, " ").replace(/\s+/g, " ").trim().replace(/[.,;:]+$/, "").replace(RODEO, "").replace(/,?\s+(?:por favor|porfa|tío|tía|anda|venga)$/i, "");
    const n = normalizar(frase);
    const x = frase.match(DEFINE);
    const pregunta = x ? normalizar(x[1]) : n;
    if (frase.length > 120 || !pregunta || motivoVeto(m) || COSA_NUESTRA.test(pregunta)) return;
    if (this.ctx.nombre && trocear(this.ctx.nombre).some((p) => p.length > 2 && trocear(n).includes(p))) return;
    if (esTeclazo(pregunta) || trocear(n).some((p) => TACOS.has(p) && !/^(?:animal|bestia|burro|burra|cerdo)$/.test(p))) return;
    if (x && x[1].split(" ").length <= 6 && !/^(?:que|lo|de|si)\b/.test(pregunta)) {
      this.busca = { frase, termino: x[1].replace(/[^\p{L}\p{N} .'-]/gu, "").trim() };
      if (!this.busca.termino) this.busca = undefined;
      return;
    }
    // "¿Ornitorrinco?", a secas.
    if (/\?/.test(m) && n.split(" ").length <= 3 && !trocear(n).some((w) => INTERROGA.has(w) || VERBOS.has(w) || RELLENO.has(w))) {
      this.busca = { frase, termino: frase };
      return;
    }
    const p = entender(`¿${frase}?`, this.c.verbos);
    if (!p || !/^(?:persona|que|cual|numero|fecha|lugar|medida|color)$/.test(p.tipo) || p.haciendo) return;
    // La clase de cosa por la que preguntan también cuenta: "la CAPITAL de Mongolia".
    const quiere = [...new Set([...(p.clase ? [p.clase] : []), ...p.quiere])].filter((c) => c !== "tener");
    if (quiere.length && (quiere.length > 1 || !/^(?:persona|que|cual)$/.test(p.tipo) || /\p{Lu}/u.test(frase.slice(1)))) this.busca = { frase, tipo: p.tipo, quiere };
  }

  /** Cuenta lo que ha leído, siempre a regañadientes, y se lo queda "con alfileres": lo que le enseñe la gente manda más. */
  contarLoLeido({ titulo, frase, sujeto, predicado, plural: pl, guardar, suelta, ...resto }, busca) {
    this.ctx.pendiente = null;
    this.ctx.dicho = [];
    const suya = this.contarASuManera({ titulo, frase, sujeto, predicado, ...resto }, busca);
    // La marca dice dónde empieza lo suyo, por si pega un "Pues...".
    const baja = (p) => (DETERMINANTES.has(normalizar(p)) || normalizar(p) === "en" ? p.toLowerCase() : p);
    const di = () => this.decir("mira", { f: `\u0001${suya}` })
      .replace(/(^|[.?!…]\s+)\u0001(\p{L}\S*)/u, (_, a, b) => a + (this.suerte(0.4) ? `Pues ${baja(b)}` : mayus(b)))
      .replace(/\u0001(\S*)/u, (_, b) => baja(b));
    if (!sujeto) return { texto: di(), guardado: false };
    const clave = guardar && !suelta && predicado.length <= MAX.hecho && this.crear({ ...sujeto, texto: sujeto.nucleo }, false);
    if (!clave) return { texto: di(), guardado: false };
    const { h, estado } = this.apuntar(clave, { t: predicado, k: familiaDe(trocear(predicado)[0]), pl });
    if (estado === "nuevo") {
      h.f = 0.5;
      h.w = titulo;
    }
    this.ctx.tema = clave;
    this.ctx.dicho = [{ c: clave, t: h.t }];
    return { texto: di(), guardado: true };
  }

  // ---------- preguntas ----------

  pregunta(m, n, forzada = false) {
    const signo = /[¿?]/.test(m);
    const q = n.replace(/^(?:oye|y|pero|a ver|pues|eh|bueno|dime|sabes|tu sabes|me dices|explicame|cuentame)\s+/g, "");
    const empieza = /^(?:que|quien|quienes|como|donde|cuando|cuanto|cuantos|cuanta|cuantas|cual|cuales|por que|para que|de que|a que|en que|con que)\b/.test(q);
    let x = q.match(/^(?:que sabes (?:de|sobre)|hablame de|que me (?:cuentas|dices) de|cuentame (?:algo )?(?:de|sobre)|conoces (?:a )?) ?(.+)$/) || n.match(/^(?:hablame|cuentame (?:algo|cosas)) (?:de|sobre) (.+)$/);
    if (x) return this.contar(x[1], m);
    if (!signo && !empieza) {
      if (!forzada) return null;
    }

    if (/^que hora|^que dia es(?: hoy)?$|^a que dia/.test(q)) return this.decir("hora");
    const cuenta = q.match(/^(?:cuanto (?:es|son|da|hace)|que (?:es|da)|cuantos son)?\s*((?:\S+ ){0,3}\S*?(?:\d+[+*/-]\d+|\b(?:mas|menos|por|entre)\b)\S*(?: \S+)?)$/);
    if (cuenta) {
      const r = this.calcular(cuenta[1]);
      if (r) return r;
    }

    return this.buscar(this.conContexto(m), m, q);
  }

  /** "¿Y la de Italia?" solo se entiende recordando que antes le han preguntado por la capital de Francia. */
  conContexto(m) {
    const antes = this.ctx.pregunta;
    const x = m.match(/^[¿\s]*y\s+(.+?)[?\s]*$/i);
    if (!x || !antes) return m;
    const resto = trocear(x[1]);
    if (resto.length > 6 || resto.some((p) => INTERROGA.has(p) && p !== "de" && p !== "con" && p !== "para") || analizar(x[1], this.c.verbos)) return m;
    const nuevo = x[1].replace(/^(?:(?:el|la|los|las) )?(?:de|del|en) /i, "");
    const viejas = antes.replace(/[¿?]/g, "").split(" ");
    if (resto.some((p) => p.length > 3 && viejas.slice(0, -1).some((v) => normalizar(v) === p))) return `¿Cuál es ${x[1]}?`;
    return `¿${viejas.slice(0, -1).join(" ")} ${nuevo}?`;
  }

  /** Desmonta la pregunta y busca la respuesta en todo lo que sabe (js/preguntas.js). */
  buscar(frase, m, q) {
    // "¿Qué es un barco?": si tiene la ficha, no hay más que hablar.
    const ficha = normalizar(frase).match(/^(?:y )?(?:que|quien|quienes) (?:es|son|era|eran|fue|fueron) (.+)$/);
    if (ficha && !/^(?:el|la|los|las) (?:que|de)\b/.test(ficha[1]) && this.concepto(claveDe(ficha[1]))?.h.length) return this.contar(ficha[1], m);
    const p = entender(frase, this.c.verbos);
    if (!p) {
      this.apuntarBusqueda(frase);
      return this.noConozco(q, m) || this.decir("noPillo");
    }
    this.ctx.pregunta = frase.slice(0, 160);
    if (p.tipo === "sino") return this.siONo(p, m, q);

    if (p.tipo === "causa") {
      const k = this.conceptoEn(q);
      const h = k && this.concepto(k).h.find((y) => /\bporque\b/.test(normalizar(y.t)));
      if (h) return this.recordar(k, [h]);
    }
    const exacta = this.alPieDeLaLetra(frase);
    if (exacta) return this.recordar(exacta.k, exacta.hechos);
    const clave = this.conceptoDe(p);
    if (clave && !p.deQuien && !(p.tipo === "persona" && p.pideTener) && (/^(?:que|cual|como|persona|uso|causa)$/.test(p.tipo) || p.haciendo) && (!p.prep || p.tipo === "uso" || p.tipo === "causa")) {
      const hechos = loQueToca(p, this.concepto(clave));
      if (hechos?.length === this.concepto(clave).h.length && !p.haciendo) return this.contar(clave, m);
      if (hechos) return this.recordar(clave, hechos);
    }
    let r = null;
    if (this.ctx.tema && p.resto.every((x) => VERBOS.has(x.n) || RELLENO.has(x.n) || tiene(this.c.verbos, x.n) || esPasado(x.o))) {
      // "¿Y qué come?": sigue hablando de lo mismo.
      const tema = raicesDe(this.concepto(this.ctx.tema)?.n || "");
      if (tema.length) r = buscarDato(this.c.conceptos, { ...p, sujeto: false, quiere: [...new Set([...p.quiere, ...tema])] });
    }
    r ||= buscarDato(this.c.conceptos, p);
    // "¿Qué es el amor?" no se contesta con "Cupido lanza flechas de amor".
    const define = normalizar(frase).match(/^(?:que|quien) (?:es|son|era|eran|fue|fueron) (?:(?:el|la|los|las|un|una) )?(\S+)$/);
    if (r && define) {
      const { n } = this.concepto(r[0].k);
      const propio = /\s\p{Lu}\S+$/u.test(frase.replace(/[?!.\s]+$/, ""));
      if (propio ? !trocear(`${n} ${r[0].h.t}`).includes(define[1]) : !raicesDe(define[1]).every((x) => raicesDe(n).includes(x))) r = null;
    }
    if (r) return this.recordar(r[0].k, [r[0].h]);
    if (p.tipo === "causa") return this.decir("porque");
    this.apuntarBusqueda(frase);
    const k = clave || this.conceptoEn(q);
    return (k && this.sinDato(k)) || this.noConozco(q, m) || this.decir("noPillo");
  }

  /** Antes de buscar parecidos: ¿sabe justo eso, con esas palabras? "¿Qué come la gacela?" no es quién se come a la gacela. */
  alPieDeLaLetra(frase) {
    const n = normalizar(frase).replace(/[?!¿¡.]/g, "").trim();
    let x = n.match(/^como se (?:dice|llama) (?:la palabra )?(.+ en \S+)$/);
    if (x) {
      const k = [claveDe(x[1]), claveDe(`palabra ${x[1]}`)].find((y) => this.concepto(y)?.h.length);
      return k ? { k, hechos: this.concepto(k).h } : null;
    }
    // "¿Quién escribió La vida es sueño?"
    x = n.match(/^(?:quien|quienes|que \S+) ((?!es |son |fue |era )\S+ .+)$/);
    // Primero con su artículo: "La metamorfosis" es de Kafka y "Las metamorfosis", de Ovidio.
    const pelado = (t) => t.replace(/ (?:el|la|los|las) /, " ");
    for (const igual of x ? [(t) => t, pelado] : [])
      for (const k in this.c.conceptos) {
        const h = this.c.conceptos[k].h.find((y) => !y.no && igual(normalizar(y.t)) === igual(x[1]));
        if (h) return { k, hechos: [h] };
      }
    // "¿Cuándo es Navidad?", "¿De dónde es la paella?": se celebra tal día, es típica de tal sitio.
    x = n.match(/^(cuando|que dia|de donde) (?:es|son|era|eran|fue|fueron) (.+)$/);
    if (x && this.concepto(claveDe(x[2]))) {
      const pega = x[1] === "de donde" ? /^(?:es|son|fue|era) (?:tipic\S+ )?de \S|^(?:nacio|nacieron) en [^\d]|^viene de/ : /^se celebran? /;
      const hechos = this.concepto(claveDe(x[2])).h.filter((h) => !h.no && pega.test(normalizar(h.t)));
      if (hechos.length) return { k: claveDe(x[2]), hechos: hechos.slice(0, 1) };
    }
    x = n.match(/^(?:(?:a|de|en|con|por|para) )?(?:que|donde|cuando) (?:se )?(?!es\b|son\b|hacen?\b|era|fue)(\S+) (?:(?:el|la|los|las|un|una) )?(.+)$/);
    const k = x && claveDe(x[2]);
    if (!k || !this.concepto(k)) return null;
    const verbo = canon(x[1]);
    const hechos = this.concepto(k).h.filter((h) => !h.no && normalizar(h.t).replace(/^(?:se|le|les) /, "").split(" ").slice(0, 1).some((w) => canon(w) === verbo));
    return hechos.length ? { k, hechos } : null;
  }

  /** El concepto por el que preguntan, si la pregunta no nombra nada más. */
  conceptoDe(p) {
    if (p.entero && this.concepto(claveDe(p.entero))) return claveDe(p.entero);
    if (p.clase || !p.quiere.length) return null;
    const suyas = Object.keys(this.c.conceptos).map((k) => [k, raicesDeNombre(this.c.conceptos[k])]);
    const justa = suyas.find(([, r]) => r.length === p.quiere.length && r.every((x) => p.quiere.includes(x)));
    // Franco y Francia se parecen, pero no.
    const nombres = (p.resto || []).filter((x) => !VERBOS.has(x.n) && !RELLENO.has(x.n));
    const propio = nombres.length === 1 && /^\p{Lu}/u.test(nombres[0].o) && nombres[0].n;
    const esOtro = (k) => propio && /^\p{Lu}/u.test(this.c.conceptos[k].n) && !trocear(this.c.conceptos[k].n).includes(propio);
    if (justa) return esOtro(justa[0]) ? null : justa[0];
    // "Hitchcock" es Alfred Hitchcock, si no conoce a otro.
    const parecidas = suyas.filter(([k, r]) => p.quiere.every((x) => r.includes(x)) && !esOtro(k));
    return parecidas.length === 1 ? parecidas[0][0] : null;
  }

  resolver(texto) {
    const t = trocear(texto);
    if (t.length === 1 && /^(?:el|ella|eso|esto|ellos|ellas)$/.test(t[0]) && this.ctx.tema) return this.ctx.tema;
    const clave = claveDe(texto);
    if (this.concepto(clave)) return clave;
    // "Hitchcock" es Alfred Hitchcock, si no conoce a otro.
    const p = clave.split(" ");
    const largo = clave.length > 3 && Object.keys(this.c.conceptos).filter((k) => p.every((x) => k.split(" ").includes(x)));
    return (largo && largo.length === 1 && largo[0]) || this.conceptoEn(texto) || clave;
  }

  contar(texto, m) {
    const clave = this.resolver(texto);
    const c = this.concepto(clave);
    if (!c?.h.length) {
      this.apuntarBusqueda(m);
      return this.noConozco(texto, m);
    }
    // Lo que solo le han dicho una vez a veces se le va. Repetírselo lo fija.
    if (c.h.every((h) => h.f < 2) && this.suerte(0.06)) {
      this.ctx.tema = clave;
      this.ctx.pendiente = { tipo: "que", clave, nombre: c.n, det: c.d };
      return this.decir("olvidado", { x: this.nombrar(clave) });
    }
    if (this.suerte(0.1)) {
      const s = this.silogismo(clave);
      if (s) return s;
    }
    // Lo primero, qué es. Las batallitas, detrás.
    const tocayo = /\bqui[eé]n(?:es)?\b/i.test(m) && !c.h.some(define) && this.tocayo(clave);
    if (tocayo) return this.recordar(tocayo, this.concepto(tocayo).h, 3, true);
    return this.recordar(clave, c.h, 3, true);
  }

  /** "Miró" y "Joan Miró" son el mismo señor, si no conoce a otro Miró. */
  tocayo(clave) {
    const suyo = this.concepto(clave).n;
    if (!/^\p{Lu}/u.test(suyo)) return null;
    const otros = Object.keys(this.c.conceptos).filter((k) => {
      const { n, d, h } = this.c.conceptos[k];
      return k !== clave && !d && /^\p{Lu}/u.test(n) && n.endsWith(` ${suyo}`) && h.some(define);
    });
    return otros.length === 1 ? otros[0] : null;
  }

  silogismo(clave) {
    for (const h of this.concepto(clave).h) {
      if (h.k !== "ser" || h.no) continue;
      const f = raices(h.t).join(" ");
      for (const [k, c] of Object.entries(this.c.conceptos)) {
        const g = k !== clave && c.h.find((y) => !y.no && raices(y.t).join(" ") === f);
        if (g) return this.decir("silogismo", { f: `${this.frase(clave, h)} y ${this.frase(k, g)}`, x: this.nombrar(clave), y: this.nombrar(k) });
      }
    }
    return null;
  }

  sinDato(clave) {
    const h = this.concepto(clave).h;
    this.ctx.tema = clave;
    if (!h.length) return this.decir("noPillo");
    const uno = this.uno(h);
    this.ctx.dicho = [{ c: clave, t: uno.t, s: "otra" }];
    return this.decir("sinDato", { f: this.frase(clave, uno) });
  }

  /** Pregunta por la primera palabra que no conoce: así va aprendiendo el niño lobo. */
  noConozco(texto, original, cat = "sinSaber") {
    const x = this.desconocido(texto, original);
    if (!x) return null;
    this.ctx.pendiente = { tipo: "que", ...x };
    this.ctx.tema = x.clave;
    return this.decir(cat, { x: x.nombre });
  }

  desconocido(texto, original = texto) {
    const escrito = new Map(pares(original).map((p) => [p.n, p.o]));
    const t = trocear(texto);
    const con = (ps) => ps.map((p) => escrito.get(p) || p).join(" ");
    const cuerpo = t.filter((_, i) => i || !DETERMINANTES.has(t[0]));
    if (cuerpo.length && cuerpo.length <= 3 && !/^\d/.test(cuerpo[0]) && !cuerpo.some((p, i) => (RELLENO.has(p) && !(p === "ser" && cuerpo.length > 1) && !(i && /^(?:de|del|con|la|el)$/.test(p))) || VERBOS.has(p))) {
      const clave = claveDe(cuerpo.join(" "));
      if (!this.concepto(clave) && clave.length < 60 && !motivoVeto(cuerpo.join(" ")))
        return { clave, nombre: con(cuerpo), det: DETERMINANTES.has(t[0]) ? t[0] : "" };
    }
    const cand = t
      .map((p, i) => ({ p, i, det: i && DETERMINANTES.has(t[i - 1]) ? t[i - 1] : /^(?:al|del)$/.test(t[i - 1]) ? "el" : "" }))
      .filter(({ p }) => p.length > 2 && !/^\d+$/.test(p) && !RELLENO.has(p) && !VERBOS.has(p) && !INFINITIVOS.has(p) && !tiene(this.c.verbos, p) && !this.concepto(claveDe(p)) && !/(?:mente|ando|iendo|[aei]rlo|[aei]rla)$/.test(p) && !motivoVeto(p) && !TACOS.has(p))
      .sort((a, b) => Boolean(b.det) - Boolean(a.det) || a.i - b.i);
    if (!cand.length) return null;
    const { p, det } = cand[0];
    return { clave: claveDe(p), nombre: con([p]), det };
  }

  preguntarPor(texto, prob, fijarTema = false) {
    if (!this.suerte(prob)) {
      // No pregunta, pero se queda con el tema por si le siguen hablando de ello.
      const x = this.desconocido(texto);
      if (x && fijarTema) this.ctx.pendiente = { tipo: "tema", ...x };
      return "";
    }
    const s = this.noConozco(texto, texto, "curiosidad");
    return s ? " " + s : "";
  }

  siONo(p, m, n) {
    const r = comprobar(this.c.conceptos, p);
    if (r) {
      const ultima = r.frases.at(-1);
      this.ctx.dicho = r.frases.length === 1 ? [{ c: ultima.k, t: ultima.h.t, ...(!r.si && { s: "no" }) }] : [];
      return this.deducido(r.frases[0].k, { frases: r.frases.map(({ k, h }) => this.frase(k, h)), no: !r.si });
    }
    const clave = this.conceptoDe(p);
    if (clave) return this.recordar(clave, this.concepto(clave).h);
    const a = this.invertida(normalizar(p.ps.map((x) => x.o).join(" ")).replace(/^se /, "")) || analizar(p.ps.map((x) => x.o).join(" "), this.c.verbos);
    const suj = a?.sujeto && this.resolver(a.sujeto.nucleo);
    if (motivoVeto(m)) return this.decir(motivoVeto(m));
    if (!suj || !this.concepto(suj)) {
      const k = this.conceptoEn(n);
      return (a?.sujeto && this.noConozco(a.sujeto.nucleo, m)) || (k && this.sinDato(k)) || this.noConozco(n, m) || this.decir("noPillo");
    }
    this.ctx.tema = suj;
    this.ctx.pendiente = { tipo: "sino", clave: suj, nombre: this.concepto(suj).n, det: "", t: a.predicado };
    return this.decir("quizas", { f: `${this.nombrar(suj, a.plural)} ${a.predicado}` });
  }

  deducido(clave, { frases, no }) {
    this.ctx.tema = clave;
    const f = frases.length > 1 ? frases.slice(0, -1).join(", ") + " y " + frases.at(-1) : frases[0];
    return this.decir(no ? "no" : frases.length > 1 ? "deduce" : "si", { f });
  }

  /** "¿es el perro un animal?" → "el perro es un animal" */
  invertida(n) {
    const t = trocear(n);
    if (!VERBOS.has(t[0]) && !tiene(this.c.verbos, t[0])) return null;
    for (let l = Math.min(4, t.length - 1); l > 0; l--) {
      const k = claveDe(t.slice(1, 1 + l).join(" "));
      if (this.concepto(k)) return analizar(`${this.nombrar(k)} ${[t[0], ...t.slice(1 + l)].join(" ")}`, this.c.verbos);
    }
    return null;
  }

  calcular(expr) {
    const texto = expr.trim();
    const clave = claveDe(texto);
    if (this.concepto(clave)) return this.recordar(clave, this.concepto(clave).h);
    const NUM = { cero: 0, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
    const s = texto.replace(/\bmas\b/g, "+").replace(/\bmenos\b/g, "-").replace(/\bpor\b/g, "*").replace(/\bentre\b/g, "/")
      .replace(/\b[a-z]+\b/g, (w) => NUM[w] ?? w).replace(/\s+/g, "");
    const x = s.match(/^(\d{1,9})([+*/-])(\d{1,9})$/);
    if (!x) return null;
    const [a, b] = [Number(x[1]), Number(x[3])];
    const bien = Math.trunc({ "+": a + b, "-": a - b, "*": a * b, "/": b ? a / b : 7 }[x[2]]);
    const mal = bien + (1 + Math.floor(this.azar() * 4)) * (this.suerte(0.5) ? 1 : -1);
    this.ctx.dicho = [];
    return this.decir("cuentas", { x: texto, f: String(mal) });
  }

  // ---------- aprender ----------

  contestaPendiente(p, m, n) {
    if (p.tipo === "sino") {
      const si = /^(?:si|claro|verdad|es verdad|correcto|exacto|cierto|vale|ok|asi es|eso es)\b/.test(n);
      const no = /^(?:no|que va|mentira|falso)\b/.test(n);
      if ((!si && !no) || !this.concepto(p.clave)) return null;
      if (n.split(" ").length > 2 && analizar(m, this.c.verbos)) return null;
      const veto = motivoVeto(p.t);
      if (veto) return this.decir(veto);
      const v = trocear(p.t)[0];
      const pl = /n$/.test(v) && VERBOS.has(v);
      const { h, estado } = this.apuntar(p.clave, { t: p.t, k: familiaDe(v), no, pl });
      this.ctx.tema = p.clave;
      this.ctx.dicho = [{ c: p.clave, t: h.t }];
      return this.decir(no ? "negado" : estado === "repetido" ? "repetido" : "aprendido", { f: this.frase(p.clave, h) });
    }
    if (/^(?:no (?:lo )?se|ni idea|nada|paso|yo que se|da igual|olvidalo|y a ti que|que mas da|no te lo digo|adivina)\b/.test(n)) return this.decir("noPillo");
    const texto = m.replace(/^(?:pues|bueno|a ver|mira|hombre)[\s,]+/i, "").replace(/[.!]+$/, "");
    const a = analizar(partirClausulas(texto, this.c.verbos)[0], this.c.verbos);
    if (a?.sujeto) return null; // Ha cambiado de tema y ya es una lección completa.
    const suj = { texto: p.nombre, nucleo: p.nombre, det: p.det };
    if (a) return this.leccion(m, suj);
    if (p.tipo === "tema") return null;
    if (n.split(" ").length > 25) return this.decir("mucho");
    if (claveDe(texto) === p.clave) {
      this.ctx.pendiente = p;
      return this.decir("sinSaber", { x: p.nombre });
    }
    return this.leccion(`${p.det && /s$/.test(p.det) ? "son" : "es"} ${texto}`, suj);
  }

  aprenderVerbo(v) {
    const s = v.replace(/n$/, "");
    this.c.verbos[s] = 1;
    this.c.verbos[s + "n"] = 1;
  }

  /** Aprende todo lo que haya en el mensaje. `suj` es el sujeto si no se dice. */
  leccion(m, suj = null) {
    const frases = m.split(/[.;!\n]+(?:\s|$)/).map((s) => s.trim()).filter(Boolean).slice(0, 5);
    let ultima = null;
    const nuevos = [];
    let veto = null;
    for (const f of frases)
      for (const cl of partirClausulas(f, this.c.verbos)) {
        const a = analizar(cl, this.c.verbos);
        if (!a) continue;
        // "Se me olvidó", "me duele": habla de sí mismo, no de lo que estaban tratando.
        if (/^(?:es que|(?:se )?(?:me|te|nos))\b/.test(normalizar(a.predicado)) && (!a.sujeto || /^es que/.test(normalizar(a.predicado))) || (a.sujeto && /^(?:mio|mia|tuyo|tuya|suyo|suya|cosa|caso|otro|otra)s?$/.test(normalizar(a.sujeto.nucleo)))) continue;
        // "Oslo es la capital de Noruega" se guarda como "la capital de Noruega es Oslo".
        const capital = a.sujeto && !a.no && a.familia === "ser" && a.objeto.match(/^la (capital de .+)$/i);
        if (capital) Object.assign(a, { sujeto: { texto: a.objeto, nucleo: capital[1], det: "la" }, predicado: `es ${unir(pares(a.sujeto.texto))}`, objeto: a.sujeto.nucleo });
        // "Los leones y los tigres son felinos" son dos lecciones.
        const dos = a.sujeto?.texto.match(/^((?:el|la|los|las|un|una) .+?) y ((?:el|la|los|las|un|una) .+)$/i);
        const sujetos = dos ? dos.slice(1).map((x) => ({ texto: x, nucleo: x.replace(/^\S+ /, ""), det: normalizar(x).split(" ")[0] })) : [a.sujeto];
        for (const nuevo of sujetos) {
          let clave;
          if (nuevo) suj = nuevo;
          if (suj) {
            veto = motivoVeto(`${suj.texto} ${a.predicado}`) || motivoVeto(suj.nucleo);
            if (veto) break;
            clave = this.crear(suj, a.plural);
          } else {
            clave = this.ctx.tema;
            const c = this.concepto(clave);
            if (!c) continue;
            veto = motivoVeto(`${c.n} ${a.predicado}`);
            if (veto) break;
          }
          if (!clave) continue;
          if (a.verboNuevo && Object.keys(this.c.verbos).length < MAX.verbos) this.aprenderVerbo(a.verboNuevo);
          if (a.familia === "ser" && /^(?:un )?insulto$/.test(normalizar(a.objeto)) && !a.no) {
            const w = this.concepto(clave).n.toLowerCase();
            if (!this.c.insultos.includes(w) && this.c.insultos.length < MAX.insultos) this.c.insultos.push(w);
          }
          // No se queda con dos verdades que no pueden serlo a la vez: manda la última, salvo que la otra se la sepa muy bien.
          const falsos = this.concepto(clave).h.filter((h) => !h.no && (a.no ? desmiente(a.predicado, h.t) && !mismoHecho(a.predicado, h.t) : choca(clave, h.t, a.predicado) || (h.w && h.k === "ser" && a.familia === "ser" && !mismoHecho(h.t, a.predicado))));
          const firme = falsos.find((h) => h.f >= 3);
          if (firme) {
            firme.f--;
            this.tocar();
            this.ctx.tema = clave;
            this.ctx.dicho = [{ c: clave, t: firme.t }];
            return this.decir("terco", { f: this.frase(clave, firme) });
          }
          const { h, estado } = this.apuntar(clave, { t: a.predicado, k: a.familia, no: a.no, pl: a.plural });
          for (const f of falsos) this.quitar(clave, f);
          ultima = { clave, h, estado: falsos.length ? "corregido" : estado, objeto: a.objeto };
          this.ctx.tema = clave;
          nuevos.push({ c: clave, t: h.t });
          this.ctx.dicho = nuevos.slice(-5);
        }
        if (veto) break;
      }
    if (veto) return this.decir(veto);
    if (!ultima) return null;
    const { clave, h, estado, objeto } = ultima;
    const f = this.frase(clave, h);
    let r = this.decir(h.no || estado === "corregido" ? "negado" : estado === "repetido" ? "repetido" : "aprendido", { f });
    if (estado === "nuevo" && !h.no) {
      const sigue = this.preguntarPor(objeto, 0.6);
      if (sigue) return r + sigue;
      if (this.suerte(0.2) && !this.concepto(clave).h.some((y) => y.k === "hacer")) {
        this.ctx.pendiente = { tipo: "que", clave, nombre: this.concepto(clave).n, det: this.concepto(clave).d };
        r += " " + this.decir("curiosidadHace", { x: this.nombrar(clave) });
      }
    }
    return r;
  }

  // ---------- irse por los cerros de Úbeda ----------

  divagar(m, n) {
    const casi = this.respuestaAprendida(n, 0.5);
    if (casi) return casi;
    if (n.length > 3 && n === this.ctx.ultimo) return this.decir("repite");
    const k = this.conceptoEn(n);
    if (this.suerte(this.ganasDeInventar())) {
      const propia = this.frasePropia(k || this.ctx.tema);
      if (propia) return propia;
    }
    if (k && this.concepto(k).h.length && this.suerte(0.75)) {
      const h = this.uno(this.concepto(k).h);
      this.ctx.tema = k;
      this.ctx.dicho = [{ c: k, t: h.t }];
      return this.decir("recuerda", { x: this.nombrar(k), f: this.frase(k, h) });
    }
    if (this.suerte(0.75)) {
      const s = this.noConozco(n, m);
      if (s) return s;
    }
    const a = this.otroConcepto("");
    const b = a && this.otroConcepto(a);
    if (b && this.suerte(0.5)) {
      const h = this.uno(this.concepto(b).h);
      this.ctx.dicho = [];
      return this.decir("disparate", { f: `${this.nombrar(a, h.pl)} ${h.no ? "no " : ""}${h.t}` });
    }
    return this.decir("noPillo");
  }
}

function familiaDe(v) {
  if (/^(?:es|son|era|eran|fue|fueron)$/.test(v)) return "ser";
  if (/^(?:esta|estan|estaba|estaban)$/.test(v)) return "estar";
  if (/^(?:tiene|tienen|tenia|tenian)$/.test(v)) return "tener";
  return "hacer";
}

function articulo(det, clave) {
  if (!det) return "";
  if (/^(?:la|las|una|unas|esta|estas|esa|esas|nuestra|nuestras)$/.test(det)) return "la";
  if (/^(?:el|los|un|unos|este|estos|ese|esos|nuestro|nuestros)$/.test(det)) return "el";
  return /(?:a|cion|sion|dad)$/.test(clave.split(" ")[0]) && !/ma$/.test(clave) ? "la" : "el";
}

/** Singular conservando las tildes: "árboles" → "árbol", "leones" → "león". */
function claveConTildes(p) {
  if (/ones$/i.test(p)) return p.slice(0, -4) + "ón";
  if (/ines$/i.test(p) && p.length > 5) return p.slice(0, -4) + "ín";
  const s = claveDe(p);
  return s.endsWith("z") && /ces$/i.test(p) ? p.slice(0, -3) + "z" : p.slice(0, s.length);
}

/** "el perro es un animal" → "perro ser animal" */
export function primitivo(texto) {
  return texto
    .split(" ")
    .filter((p) => !/^(?:el|la|los|las|un|una|unos|unas)$/i.test(p))
    .map((p) => INFINITIVO_DE.get(p) || p)
    .join(" ") || texto;
}
