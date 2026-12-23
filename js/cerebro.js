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
  normalizar, trocear, claveDe, raices, raiz, analizar, esPasado, esTeclazo, partirClausulas, pares, unir, plural,
  RELLENO, DETERMINANTES, VERBOS, INFINITIVOS, INFINITIVO_DE,
} from "./lengua.js";
import { INSULTOS, FRASES, AYUDA_SERIA } from "./frases.js";
import { escuchar, inventar, olvidarHabla, valorar, vocabulario } from "./habla.js";
import { aprender, mirar } from "./red.js";
import { motivoVeto, esOdio, pideAyuda } from "./filtro.js";

const MAX = { conceptos: 4000, hechos: 14, respuestas: 500, insultos: 200, verbos: 1000, mensaje: 400, hecho: 140, lecciones: 200, frases: 600 };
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
    nombre: txt(o.nombre, 30),
    ultimo: txt(o.ultimo, MAX.mensaje),
    dicho: Array.isArray(o.dicho) ? o.dicho.slice(0, 5).map((d) => ({ c: txt(d?.c), t: txt(d?.t, 160) })) : [],
    pendiente: p ? { tipo: txt(p.tipo, 10), clave: txt(p.clave), nombre: txt(p.nombre), det: txt(p.det, 12), t: txt(p.t, 160) } : null,
    recientes: Array.isArray(o.recientes) ? o.recientes.slice(-12).map((r) => txt(r, 40)) : [],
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

const mayus = (s) => s.replace(/^([¡¿«"'(.\s]*)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
const tiene = (o, k) => Object.hasOwn(o, k);

const TACOS = new Set(
  INSULTOS.map(normalizar).concat(
    "tonto tonta idiota imbecil gilipollas capullo capulla cabron cabrona estupido estupida payaso payasa bobo boba inutil burro burra cretino cretina lerdo lerda memo mamon pringado pringada mierda gilipuertas anormal animal bestia tarugo zopenco zoquete tontaco feo asqueroso cerdo guarro pesado pesada ignorante analfabeto paleto cateto cutre basura patan necio majadero lelo".split(" ")
  )
);

export function responder(cerebro, contexto, mensaje, azar = Math.random) {
  const ctx = contextoLimpio(contexto);
  const m = String(mensaje ?? "").replace(/\s+/g, " ").trim();
  const n = normalizar(m);
  const antes = cerebro.cambios || 0;
  const mente = new Mente(cerebro, ctx, azar);
  mente.crudo = String(mensaje ?? "");
  if (!cerebro.habla) mente.heredarHabla();
  let r = mente.pensar(m, n);
  if (typeof r === "string") r = { texto: r };
  if (mente.charlando) {
    if (escuchar(cerebro, m, ctx.nombre)) mente.tocar();
    if (!ctx.pendiente && !ctx.inventada && mente.suerte(0.15)) r.texto += mente.coletilla();
  }
  ctx.ultimo = n.slice(0, MAX.mensaje);
  if (!mente.corrigiendo) ctx.previo = m.slice(0, MAX.mensaje);
  return {
    texto: r.texto, tipo: r.tipo || "texto", contexto: ctx,
    cambiado: (cerebro.cambios || 0) !== antes, nivel: nivel(cerebro), total: cerebro.total,
    red: mente.mirada && retrato(mente.mirada),
  };
}

/** Si el hecho dice "aves que no vuelan" y preguntan si vuelan, la respuesta es que no. */
function desmiente(hecho, pregunta) {
  if (/^(?:no|nunca)\b/.test(normalizar(pregunta))) return false;
  const quiere = new Set(raices(pregunta));
  const t = trocear(hecho);
  return t.some((p, i) => /^(?:no|nunca|sin)$/.test(p) && [t[i + 1], t[i + 2]].some((x, j) => x && quiere.has(raiz(x)) && (!j || /^(?:se|le|les|lo|la|me)$/.test(t[i + 1]))));
}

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
function sinColetilla(m) {
  const lista = m.replace(/^\s*(?:(?:aprende|apunta|memoriza|recuerda)(?:te)?\s*(?:bien|(?:bien )?esto)?\s*:|(?:aprende|apunta|recuerda) que(?=\s))\s*/i, "");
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
    this.ctx.recientes = [...this.ctx.recientes, cat + tono + i].slice(-12);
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
    return s.replace(/(^|(?<!\.\.)[.!?]\s+|\n)([¡¿«"]*)(\p{Ll})/gu, (_, a, b, c) => a + b + c.toUpperCase());
  }

  /** Una frase suya, sin plantilla. Cuanto más vocabulario tiene, más se suelta. */
  frasePropia(tema = this.ctx.tema) {
    const g = inventar(this.c, this.azar, tema);
    if (!g) return null;
    this.ctx.dicho = [];
    this.ctx.inventada = g;
    return this.decir("inventa", { g });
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
    return `${this.nombrar(clave, h.pl)} ${neg}${h.t}`;
  }

  crear(suj, pl) {
    const clave = claveDe(suj.nucleo);
    if (!clave || clave.length > 60 || clave === "constructor" || clave === "__proto__") return null;
    let c = this.concepto(clave);
    if (!c) {
      if (Object.keys(this.c.conceptos).length >= MAX.conceptos) this.olvidarElMasFlojo();
      const esPlural = pl && !/ y /.test(suj.nucleo) && /s$/.test(normalizar(suj.nucleo).split(" ")[0]);
      let nombre = suj.nucleo;
      if (esPlural) nombre = [claveConTildes(pares(nombre)[0].o), ...pares(nombre).slice(1).map((x) => x.o)].join(" ");
      if (suj.det) nombre = nombre.charAt(0).toLowerCase() + nombre.slice(1);
      c = this.c.conceptos[clave] = { n: nombre, d: articulo(suj.det, clave), h: [] };
    } else {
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
    const igual = c.h.find((h) => raices(h.t).join(" ") === firma);
    this.tocar();
    if (igual) {
      if (Boolean(igual.no) === no) {
        igual.f = Math.min(9, igual.f + 1);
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

  buscarHecho(clave, texto) {
    const quiere = raices(texto);
    if (!quiere.length) return null;
    return this.concepto(clave)?.h.find((h) => {
      const hay = new Set(raices(h.t));
      if (hay.has("con")) hay.add("tener"); // "un animal con plumas" tiene plumas
      return quiere.every((r) => hay.has(r));
    }) || null;
  }

  /**
   * Repasa todo lo que sabe buscando la frase que contesta: "¿quién pintó Las Meninas?" no pregunta por lo que
   * son Las Meninas, sino por otra ficha que las menciona. `justo`: solo si aparecen todas las palabras.
   */
  buscarRespuesta(q, { justo = false, otro = false } = {}) {
    const quiere = [...new Set(raices(trocear(q).filter((p) => !INTERROGA.has(p)).join(" ")))].filter((r) => !/^(?:ser|estar|tener|hay|hac)$/.test(r));
    if (quiere.length < 2 && !(otro && quiere.length)) return null;
    const falla = justo || quiere.length < 4 ? 0 : 1;
    let mejor = null;
    for (const [k, c] of Object.entries(this.c.conceptos)) {
      const suyas = raices(c.n);
      const esOtro = !suyas.every((r) => quiere.includes(r));
      if (otro && !esOtro) continue;
      for (const h of c.h) {
        const hay = new Set([...suyas, ...raices(h.t)]);
        const faltan = quiere.filter((r) => !hay.has(r)).length;
        if (faltan > falla) continue;
        const nota = faltan * 100 + hay.size - h.f;
        if (!mejor || nota < mejor.nota) mejor = { k, h, nota };
      }
    }
    return mejor && this.recordar(mejor.k, [mejor.h]);
  }

  /** perro → animal → ser vivo. Devuelve la cadena de frases que lo demuestra. */
  deducir(clave, texto, vistos = new Set(), hondo = 0) {
    if (hondo > 4 || vistos.has(clave)) return null;
    vistos.add(clave);
    const c = this.concepto(clave);
    if (!c) return null;
    const directo = this.buscarHecho(clave, texto);
    if (directo) return { frases: [this.frase(clave, directo)], no: Boolean(directo.no) !== desmiente(directo.t, texto) };
    for (const h of c.h) {
      if (h.k !== "ser" || h.no) continue;
      // De "son mamíferos que viven en el mar" interesa "mamíferos", no "el mar".
      const cosa = h.t.replace(/^\S+\s+/, "");
      const padre = this.conceptoEn(cosa.split(/\s(?:que|con|de|del|donde|sin|sobre|para|en)\s/i)[0], clave) || this.conceptoEn(cosa, clave);
      const sigue = padre && this.deducir(padre, texto, vistos, hondo + 1);
      if (sigue) return { frases: [this.frase(clave, h), ...sigue.frases], no: sigue.no };
    }
    return null;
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

  recordar(clave, hechos, max = 3) {
    const orden = [...hechos].sort((a, b) => b.f - a.f + (this.azar() - 0.5)).slice(0, max);
    this.ctx.tema = clave;
    this.ctx.dicho = orden.map((h) => ({ c: clave, t: h.t }));
    const bruto = nivel(this.c) === 0;
    let s = "";
    orden.forEach((h, i) => {
      const f = i && Boolean(h.pl) === Boolean(orden[i - 1].pl) ? `${h.no ? "no " : ""}${h.t}` : this.frase(clave, h);
      const junto = i && Boolean(h.pl) === Boolean(orden[i - 1].pl);
      s += i ? (junto ? (i === orden.length - 1 ? " y " : ", ") : ". ") + (junto ? f : mayus(f)) : mayus(f);
    });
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
    m = sinColetilla(m);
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

    if (inventada && this.opinanDe(inventada, n)) return this.decir(/^(?:no|mentira|mal|que va|falso)/.test(n) ? "malaFrase" : "buenaFrase");

    this.charlando = true;
    // "Los árboles tienen hojas" es una lección aunque a la red le suene a insulto, salvo que esté segurísima.
    const pareceLeccion = cuentaAlgo && clase !== "ensenar" && (seguridad < 0.9 || /^(?:musica|video)$/.test(clase));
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
        return this.desmentir();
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

  desmentir() {
    const d = this.ctx.dicho;
    this.ctx.dicho = [];
    let algo = false;
    for (const { c, t } of d) {
      const con = this.concepto(c);
      const h = con?.h.find((y) => y.t === t);
      if (!h) continue;
      algo = true;
      this.tocar();
      h.f -= 2;
      if (h.f <= 0) {
        con.h.splice(con.h.indexOf(h), 1);
        this.c.total--;
        if (!con.h.length) delete this.c.conceptos[c];
      }
    }
    return this.decir(algo || d.length ? "corregido" : "corregidoNada");
  }

  confirmar() {
    for (const { c, t } of this.ctx.dicho) {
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
    x = n.match(/^(?:olvida(?:te)?|borra)(?: de)?(?: lo de)? (?:que )?(.+)$/);
    if (x) {
      const clave = claveDe(x[1]);
      const i = this.c.respuestas.findIndex((r) => r.si === x[1]);
      if (i >= 0) {
        this.c.respuestas.splice(i, 1);
        this.c.total--;
        this.tocar();
        return this.decir("olvidaX", { x: x[1] });
      }
      const nombre = this.nombrar(clave);
      if (this.concepto(clave)) olvidarHabla(this.c, clave);
      return this.borrar(clave) ? this.decir("olvidaX", { x: nombre }) : this.decir("corregidoNada");
    }
    if (/^(?:di(?:me)? algo|habla|hablame|cuentame algo|inventa(?:te)?(?: algo| una frase)?|di(?:me)? una frase|suelta una frase|filosofa)(?: tuya| tuyo| nuevo| mas)?$/.test(n) || /^otra(?: frase)?$/.test(n))
      return this.frasePropia("") || this.decir("sinFrase");
    if (/^(?:ayuda|ayudame|como funcionas?|que puedo (?:hacer|decir)|que puedes hacer|como te enseño|como aprendes)\b/.test(n)) return this.decir("ayuda");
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
    if (/^(?:no|mentira|falso|que va|eso no|incorrecto|mal|error|te equivocas|estas equivocado|eso (?:es mentira|es falso|no es (?:verdad|cierto|asi))|no es (?:verdad|cierto|asi)|es mentira)$/.test(n.replace(/^(?:que )?no (?=(?:es mentira|te equivocas|eso))/, ""))) {
      if (pendiente?.tipo === "sino") return this.contestaPendiente(pendiente, m, n);
      return this.desmentir();
    }
    if (/^(?:si|muy bien|bien|correcto|exacto|eso es|asi es|verdad|es verdad|cierto|perfecto|bravo|claro|efectivamente|vale|ok)$/.test(n)) {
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
    if (/\b(?:que te (?:den|jodan|folle un pez)|vete a (?:la mierda|tomar por culo|freir esparragos|paseo)|callate|cierra (?:el pico|la boca)|a la mierda|hij[oa] de)\b/.test(n)) return this.meInsultan();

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

  // ---------- preguntas ----------

  pregunta(m, n, forzada = false) {
    const signo = /[¿?]/.test(m);
    const q = n.replace(/^(?:oye|y|pero|a ver|pues|eh|bueno|dime|sabes|tu sabes|me dices|explicame|cuentame)\s+/g, "");
    const empieza = /^(?:que|quien|quienes|como|donde|cuando|cuanto|cuantos|cuanta|cuantas|cual|cuales|por que|para que|de que|a que|en que|con que)\b/.test(q);
    let x = q.match(/^(?:que sabes (?:de|sobre)|hablame de|que me (?:cuentas|dices) de|cuentame (?:algo )?(?:de|sobre)|conoces (?:a )?) ?(.+)$/) || n.match(/^(?:hablame|cuentame (?:algo|cosas)) (?:de|sobre) (.+)$/);
    if (x) return this.contar(x[1], m);
    if (!signo && !empieza) {
      if (!forzada) return null;
      const k = this.conceptoEn(q);
      return k ? this.contar(k, m) : this.noConozco(q, m);
    }

    if (/^que hora|^que dia es|^a que dia/.test(q)) return this.decir("hora");
    const cuenta = q.match(/^(?:cuanto (?:es|son|da|hace)|que (?:es|da)|cuantos son)?\s*((?:\S+ ){0,3}\S*?(?:\d+[+*/-]\d+|\b(?:mas|menos|por|entre)\b)\S*(?: \S+)?)$/);
    if (cuenta) {
      const r = this.calcular(cuenta[1]);
      if (r) return r;
    }

    if (/^(?:por que|porque)\b/.test(q)) {
      const k = this.conceptoEn(q);
      const h = k && this.concepto(k).h.find((y) => /\bporque\b/.test(normalizar(y.t)));
      return h ? this.recordar(k, [h]) : this.decir("porque");
    }

    x = q.match(/^(?:que|quien|quienes|como|cual|cuales) (?:es|son|era|eran|fue|significa|seria) (.+)$/);
    if (x && !/^(?:tu|mi) (?:nombre)$/.test(x[1])) return (!this.concepto(claveDe(x[1])) && this.buscarRespuesta(x[1])) || this.contar(x[1], m);

    // "¿quién pintó Las Meninas?": la respuesta está en la ficha de otro.
    if (/^quien(?:es)? /.test(q)) {
      const r = this.buscarRespuesta(q, { justo: true, otro: true });
      if (r) return r;
    }

    // "¿qué come el perro?", "¿dónde vive Juan?", "¿para qué sirve un botijo?"
    const t = trocear(q.replace(/^(?:para|de|a|en|con) /, "")).filter((p, i) => !(i && /^(?:se|le|les)$/.test(p)));
    const pasados = new Set(pares(m).filter((x) => esPasado(x.o)).map((x) => x.n));
    const esVerbo = (p) => VERBOS.has(p) || tiene(this.c.verbos, p) || pasados.has(p);
    // "¿qué animal tiene trompa?": el animal es justo lo que no sabe decir la pregunta.
    if (/^(?:que|cual) /.test(q) && t[2] && t[1] !== "se" && !esVerbo(t[1]) && esVerbo(t[2])) {
      const r = this.buscarRespuesta(t.slice(2).join(" "), { justo: true, otro: true });
      if (r) return r;
    }
    const iv = empieza && [1, 2].find((i) => t[i] && esVerbo(t[i]) && !(i === 1 && t[2] && esVerbo(t[2]) && !DETERMINANTES.has(t[2])));
    const cola = iv ? t.slice(iv + 1).join(" ") : "";
    const conocido = iv && (cola ? this.concepto(this.resolver(cola)) : this.ctx.tema && /^(?:donde|como|cuando|para|de|a|en|con)\b/.test(q));
    const v = iv && (conocido || /^(?:donde|como|cuando|cuant|para|de|a|en|con)/.test(q) || DETERMINANTES.has(t[iv + 1])) ? t[iv] : null;
    if (v) {
      if (cola && !this.concepto(claveDe(cola))) {
        const r = this.buscarRespuesta(q, { justo: true, otro: /^que /.test(q) }) || this.buscarRespuesta(q, { justo: true });
        if (r) return r;
      }
      const clave = cola ? this.resolver(cola) : this.ctx.tema;
      const c = this.concepto(clave);
      if (!cola && !c?.h.some((h) => raices(h.t).includes(raiz(v)))) {
        const r = this.buscarRespuesta(q, { justo: true, otro: true }); // "¿con qué se piensa?"
        if (r) return r;
      }
      if (!c) return this.noConozco(cola, m) || this.decir("noPillo");
      if (/^(?:hace|hacen|hizo|hicieron|paso)$/.test(v) && !c.h.some((h) => raiz(trocear(h.t)[0]) === raiz(v))) {
        const hace = c.h.filter((h) => h.k === "hacer");
        if (hace.length) return this.recordar(clave, hace);
      }
      const r = raiz(v);
      const hechos = c.h.filter((h) => trocear(h.t).slice(0, 2).some((p) => raiz(p) === r));
      if (hechos.length) return this.recordar(clave, hechos);
      return this.buscarRespuesta(q) || this.sinDato(clave);
    }

    // "¿quién ladra?", "¿qué animal tiene trompa?"
    x = q.match(/^(?:quien|quienes|que|cual|cuales)(?: (\S+))?? ((?:se )?\S+(?: .+)?)$/);
    if (x) {
      const p = trocear(x[2]).filter((y) => y !== "se");
      if (VERBOS.has(p[0]) || tiene(this.c.verbos, p[0])) {
        const halla = Object.keys(this.c.conceptos)
          .map((k) => [k, this.buscarHecho(k, x[2])])
          .filter(([, h]) => h && !h.no);
        if (halla.length) {
          const [k, h] = this.uno(halla);
          this.ctx.tema = k;
          this.ctx.dicho = [{ c: k, t: h.t }];
          return this.decir("quien", { f: this.frase(k, h) });
        }
      }
    }

    if (signo && !empieza) return this.siONo(m, n);
    const hallada = this.buscarRespuesta(q) || this.buscarRespuesta(q, { justo: true, otro: true });
    if (hallada) return hallada;
    const k = this.conceptoEn(q);
    if (k) return this.sinDato(k);
    return this.noConozco(q, m) || this.decir("noPillo");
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
    if (!c?.h.length) return this.noConozco(texto, m);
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
    return this.recordar(clave, c.h);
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
    this.ctx.dicho = [{ c: clave, t: uno.t }];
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

  siONo(m, n) {
    const a = this.invertida(n.replace(/^se /, "")) || analizar(m.replace(/[¿?]/g, " "), this.c.verbos);
    if (!a) {
      const k = this.conceptoEn(n);
      if (k) {
        // "¿el fútbol cansa?": aunque no conozca el verbo, puede llegar por deporte, que "cansa mucho".
        const suyas = new Set(raices(this.concepto(k).n));
        const resto = trocear(n).filter((p) => !suyas.has(raiz(p)) && !/^(?:y|o|pero|entonces|oye)$/.test(p)).join(" ");
        const d = raices(resto).length && this.deducir(k, resto);
        if (d) return this.deducido(k, d);
        return this.recordar(k, this.concepto(k).h);
      }
      return this.noConozco(n, m) || this.decir("noPillo");
    }
    const clave = a.sujeto ? this.resolver(a.sujeto.nucleo) : this.ctx.tema;
    if (!this.concepto(clave)) return a.sujeto ? this.noConozco(a.sujeto.nucleo, m) || this.decir("noPillo") : this.decir("noPillo");
    const d = this.deducir(clave, a.predicado);
    this.ctx.tema = clave;
    if (d) {
      const h = this.buscarHecho(clave, a.predicado);
      this.ctx.dicho = h ? [{ c: clave, t: h.t }] : [];
      return this.deducido(clave, d);
    }
    const suelta = this.buscarRespuesta(n, { justo: true });
    if (suelta) return suelta;
    if (motivoVeto(m)) return this.decir(motivoVeto(m));
    this.ctx.pendiente = { tipo: "sino", clave, nombre: this.concepto(clave).n, det: "", t: a.predicado };
    return this.decir("quizas", { f: `${this.nombrar(clave, a.plural)} ${a.predicado}` });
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
        let clave;
        if (a.sujeto) suj = a.sujeto;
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
        const { h, estado } = this.apuntar(clave, { t: a.predicado, k: a.familia, no: a.no, pl: a.plural });
        ultima = { clave, h, estado, objeto: a.objeto };
        this.ctx.tema = clave;
        nuevos.push({ c: clave, t: h.t });
        this.ctx.dicho = nuevos.slice(-5);
      }
    if (veto) return this.decir(veto);
    if (!ultima) return null;
    const { clave, h, estado, objeto } = ultima;
    const f = this.frase(clave, h);
    let r = this.decir(h.no ? "negado" : estado === "repetido" ? "repetido" : "aprendido", { f });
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
