// Cómo compara ChatGLP lo que le cuentan con lo que ya sabía: si es lo mismo dicho de otra manera,
// si lo desmiente, y qué le están pidiendo que corrija o que olvide.
import { normalizar, pares, trocear, INFINITIVOS } from "./lengua.js";
import { canon } from "./preguntas.js";

const CIFRA = { cero: "0", uno: "1", dos: "2", tres: "3", cuatro: "4", cinco: "5", seis: "6", siete: "7", ocho: "8", nueve: "9", diez: "10", once: "11", doce: "12", veinte: "20", cien: "100", mil: "1000" };
const NUMERO = /^(?:\d+|cero|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\w+|veint\w+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|\w+cient[oa]s|quinient[oa]s|mil)$/;
const COLOR = /^(?:roj[oa]s?|azul(?:es)?|verdes?|amarill[oa]s?|negr[oa]s?|blanc[oa]s?|gris(?:es)?|marron(?:es)?|naranjas?|morad[oa]s?|rosas?|violetas?|dorad[oa]s?|platead[oa]s?)$/;
const VACIAS = new Set("el la los las un una unos unas de del al a en y que lo muy se su sus mi tu con por ya ahora tambien realmente".split(" "));
const NIEGAN = /^(?:no|nunca|sin)$/;

/** Las palabras que cuentan de un predicado, reducidas: "está hecho con uvas" y "se hacen con uvas" dan lo mismo. */
function esencia(t) {
  const r = trocear(t).filter((p) => !VACIAS.has(p)).map((p) => CIFRA[p] || (NIEGAN.test(p) ? "no" : COLOR.test(p) ? p.replace(/(?:es|[oae]s?|s)$/, "") : canon(p)));
  return new Set(r.length > 1 && r[0] === "estar" && r[1] === "hac" ? r.slice(1) : r);
}
const contenido = (a, b) => [...a].every((x) => b.has(x));
const numeros = (t) => trocear(t).filter((p) => NUMERO.test(p)).map((p) => CIFRA[p] || p);
const colores = (t) => trocear(t).filter((p) => COLOR.test(p)).map((p) => p.replace(/(?:es|[oae]s?|s)$/, ""));

export function mismoHecho(a, b) {
  const [x, y] = [esencia(a), esencia(b)];
  return x.size === y.size && contenido(x, y);
}

/** ¿No pueden ser verdad las dos? Otro número para lo mismo, otro color, otra capital. */
export function choca(clave, a, b) {
  const [x, y] = [esencia(a), esencia(b)];
  const [na, nb] = [numeros(a), numeros(b)];
  const parecidas = (fuera) => {
    const [p, q] = [x, y].map((s) => new Set([...s].filter((w) => !fuera.includes(w))));
    return p.size > 0 && (contenido(p, q) || contenido(q, p));
  };
  if (na.length === 1 && nb.length === 1 && na[0] !== nb[0]) {
    const p = [...x].filter((w) => w !== na[0]);
    // "Tiene dos" a secas no dice de qué.
    if (!(p.length === 1 && /^(?:tener|ser|estar)$/.test(p[0])) && parecidas([...na, ...nb])) return true;
  }
  const [ca, cb] = [colores(a), colores(b)];
  if (ca.length === 1 && cb.length === 1 && ca[0] !== cb[0] && parecidas([...ca, ...cb])) return true;
  const nombre = /^(?:es|fue|era) (?!un |una |el |la |muy )\S+(?: \S+)?$/;
  return /^capital de/.test(clave) && nombre.test(normalizar(a)) && nombre.test(normalizar(b)) && !mismoHecho(a, b);
}

/** "No es una medicina" desmiente "es una medicina que mata bacterias". */
export function desmiente(negado, sabido) {
  const [x, y] = [esencia(negado), esencia(sabido)];
  return x.size > 0 && contenido(x, y) && y.has("no") === x.has("no");
}

// ---------- pasados sin tilde ----------

const CONJUGABLES = new Set([...INFINITIVOS, ..."mirar enamorar casar crear fundar gobernar componer nacer morir hundir descubrir explorar conquistar esperar salvar matar terminar acabar empezar comenzar derrotar atacar perder ganar demostrar formular patentar diseñar naufragar estrellar explotar provocar causar esculpir rodar dirigir interpretar protagonizar grabar publicar imaginar cruzar escalar coronar liberar robar firmar votar dibujar tallar levantar durar bautizar formar luchar batallar triunfar fracasar escapar viajar navegar llegar volar pisar".split(" ")]);
const CON_Y = { cayo: "cayó", construyo: "construyó", destruyo: "destruyó", huyo: "huyó", leyo: "leyó", creyo: "creyó", murio: "murió", durmio: "durmió", pidio: "pidió", siguio: "siguió", dirigio: "dirigió" };
const NO_ANTES = /^(?:el|la|los|las|un|una|unos|unas|mi|tu|su|este|ese|de|del|al|a|en|con|por|para|sin|como|que|yo|y|o|muy|mas|quien|cuando|donde|me|te)$/;

/** "Dali pinto relojes" → "Dali pintó relojes". Solo si va detrás de alguien y nada más hace de verbo. */
export function ponerTildes(m, esVerbo) {
  const ps = pares(m);
  if (/^(?:yo|si|no|quien|que|como|cuando|donde)$/.test(ps[0]?.n)) return m;
  for (let i = 1; i < Math.min(ps.length - 1, 7); i++) {
    const { o, n } = ps[i];
    const conDet = i === 1 && NO_ANTES.test(ps[0].n);
    if (!conDet && !(ps[i + 1] && esVerbo(ps[i + 1])) && !NO_ANTES.test(ps[i - 1].n) && /o$/i.test(o)) {
      const pasado = CON_Y[n] || ((/[^i]o$/.test(n) && CONJUGABLES.has(n.slice(0, -1) + "ar")) || (/io$/.test(n) && (CONJUGABLES.has(n.slice(0, -2) + "er") || CONJUGABLES.has(n.slice(0, -2) + "ir"))) ? o.slice(0, -1) + (/O$/.test(o) ? "Ó" : "ó") : "");
      if (pasado) return m.replace(new RegExp(`(?<=\\s)${o}(?=[\\s,.;!]|$)`, "u"), pasado);
    }
    if (esVerbo(ps[i]) && !conDet) return m;
  }
  return m;
}

// ---------- quitar rodeos ----------

const ANUNCIO = /^\s*(?:(?:oye|mira|escucha|pues|a ver|bueno|venga)[,:]?\s+)*(?:(?:para )?que (?:lo )?sepas(?: que)?|te (?:digo|cuento|aviso|recuerdo|informo de)(?: una cosa)?(?: que)?|por cierto|te voy a (?:enseñar|contar|decir) (?:algo|una cosa)|una cosa|un dato|dato|(?:has de|tienes que|debes) saber que|(?:aprende|apunta|recuerda|memoriza|anota) que|(?:aprende|apunta|recuerda|memoriza|anota)(?:te)?(?: (?:bien|esto|bien esto))?\s*:)[,:]?\s+/i;
const COLA = /\s*,?\s*¿?\s*(?:sabes|vale|eh|entiendes|entendido|te enteras|lo pillas|ok|capisci)\s*\?+\s*$/i;

const LLAMADA = /^(?:(?:oye|escucha|mira|eh|a ver|tío|tio|chaval|chatglp|glp)\s*[,:]\s*)+/i;
const VOCATIVO = /\s*,\s*(?:t[ií]o|t[ií]a|chaval|colega|macho|hombre|mujer|majo|maja|listo|lista|anda|eh|vale|chatglp|glp)\s*[.!]*$/i;

/** Deja la frase en lo que importa y en su orden normal. */
export function sinRodeos(m, esVerbo) {
  const verbo = (w) => pares(w).some(esVerbo);
  let s = m.replace(COLA, "");
  if (!/[¿?]/.test(s)) {
    const pelada = s.replace(/^[¡\s]+|\s*!+\s*$/g, "").replace(LLAMADA, "").replace(VOCATIVO, "");
    if (pelada) s = pelada;
  }
  const sabias = s.match(/^[¿\s]*(?:oye,?\s+)?(?:t[uú]\s+)?(?:sab[ií]as|sabes) que\s+(.+?)\s*\?*$/i);
  if (sabias) s = sabias[1];
  if (/[¿?]/.test(s)) return m;
  const t = s.replace(ANUNCIO, "");
  if (t && t.split(" ").length > 2) s = t;
  // "El Guernica lo pintó Picasso" → "Picasso pintó el Guernica"
  let x = s.match(/^((?:el|la|los|las)\s+\S+(?:\s+\S+)?)\s+(lo|la|los|las)\s+(\S+)\s+((?:(?:el|la|los|las|un|una)\s+)?\p{L}+(?:\s+\p{Lu}\p{L}+)*)[.!]*$/iu);
  if (x && (verbo(x[3]) || (/[ae]n?$/i.test(x[3]) && /^(?:el|la|los|las|un|una)\s/i.test(x[4]))) && !/^(?:de|del|a|al|en|con|por|para|y|que)\s/i.test(x[4]) && !/^(?:que|de|del)$/i.test(x[3]) && !pares(x[1]).slice(1).some(esVerbo)) return `${x[4]} ${x[3]} ${x[1].replace(/^\S+/, (d) => d.toLowerCase())}`;
  // "En 1912 se hundió el Titanic" → "El Titanic se hundió en 1912"
  x = s.match(/^((?:en|a)\s+(?:\S+\s+){1,3}?)(se\s+)?(\p{L}+(?:ó|a|e|an|en|on))\s+((?:el|la|los|las)\s+\S+(?:\s+\S+)?)[.!]*$/iu);
  if (x && (x[2] || verbo(x[3])) && !/\b(?:ver|qui[eé]n|qu[eé])\b/i.test(x[1]) && !/^a\s+(?:los|las|el|la|un|una|mi|tu)\b/i.test(x[1])) return `${x[4].replace(/[.!]+$/, "")} ${x[2] || ""}${x[3]} ${x[1].trim().replace(/^\S/, (c) => c.toLowerCase())}`;
  return s;
}

// ---------- decir que no ----------

/** Un "no" a lo que acaba de decir, sin explicar más. "No está mal" o "no me digas" no lo son. */
export function niegaSinMas(n) {
  if (/^(?:que )?no+(?: (?:no|hombre|mujer|tio|tia|claro|señor|que va|joder|leches))*$/.test(n)) return true;
  if (n.split(" ").length > 9 || /\bno (?:esta (?:nada )?mal|miento|es mentira|te equivocas)\b/.test(n)) return false;
  return /^(?:que va|ni de coña|para nada|en absoluto|incorrecto|error|falso|mal|muy mal|fatal|mentira|mentiroso|mentirosa|trola|bola)(?: (?:hombre|tio|tia|cochina))?$/.test(n)
    || /\b(?:eso|esto|lo que (?:dices|has dicho)) (?:es|son|esta|no es|no son)(?: \S+)? ?(?:mentiras?|falso|trola|bola|mal|verdad|cierto|asi|correcto|incorrecto|error|equivocado)\b/.test(n) && !/\beso es (?:verdad|cierto|asi|correcto)\b/.test(n)
    || /^(?:pues |pero )?(?:no es (?:verdad|cierto|asi|correcto)|es (?:mentira|falso|una trola|incorrecto)|esta mal|te (?:lo )?(?:equivocas|has equivocado|has inventado|estas inventando)|(?:lo )?(?:has dicho|dices) mal|estas equivocado|vaya (?:mentira|trola))$/.test(n);
}

const REPLICA = /^\s*(?:(?:que\s+)?no+\s*[,.:]\s*(?:que\s+no\s*[,.:]\s*)?|que\s+no\s*,?\s+que\s+|(?:eso\s+)?(?:es\s+)?(?:mentira|falso|mal|incorrecto|error)\s*[,.:]\s*|(?:eso\s+)?(?:est[aá]\s+mal|no\s+es\s+(?:verdad|cierto|as[ií]))\s*[,.:]\s*|(?:te\s+equivocas|est[aá]s\s+equivocad[oa]|te\s+has\s+equivocado|me\s+he\s+equivocado|me\s+equivoqu[eé]|perd[oó]n(?:a)?|corrijo|rectifico|digo|quiero\s+decir)\s*[,.:]\s*|(?:quer[ií]a|quise)\s+decir\s*(?:que\s+)?[,:]?\s*|en\s+realidad\s*,?\s*)/i;

/** "No, es verde" → "es verde". Null si el mensaje no empieza corrigiendo. */
export function trasLaReplica(m) {
  const x = m.match(REPLICA);
  if (!x || x[0].length >= m.length) return null;
  return m.slice(x[0].length).replace(/^(?:hombre|tío|tía)\s*,\s*/i, "").replace(/^que\s+(?=(?:el|la|los|las|es|son|no|tiene)\s)/i, "").replace(/[.!]+$/, "").trim() || null;
}

/** "no es rojo sino verde" → "no es rojo, es verde" */
export function sinSino(m) {
  return m.replace(/\bya no\b/gi, "no").replace(/,\s*ahora\s+/gi, ", ")
    .replace(/\bno\s+((?:se\s+)?\S+)\s+(.+?),?\s+sino\s+(que\s+)?(.+)$/i, (_, v, a, que, b) => (que ? `no ${v} ${a}, ${b}` : `no ${v} ${a}, ${v} ${b}`));
}

/** Le han dado solo el dato bueno ("cuatro", "en 1990", "con manzanas"): lo pone en su sitio dentro de lo que dijo mal. */
export function encajar(viejo, trozo) {
  const n = normalizar(trozo).replace(/^(?:es|son|fue|fueron|era|tiene|tienen) (?=(?:en )?\S+$)/, "");
  const palabras = n.split(" ");
  const limpio = trozo.trim().split(/\s+/).slice(-palabras.length).join(" ");
  const partes = viejo.split(" ");
  const numero = palabras.filter((p) => NUMERO.test(p));
  if (numero.length === 1 && palabras.length <= 3) {
    const i = partes.findIndex((p) => NUMERO.test(normalizar(p)));
    if (i >= 0) {
      partes[i] = limpio.split(" ")[palabras.indexOf(numero[0])];
      return partes.join(" ");
    }
  }
  if (palabras.length === 1 && COLOR.test(n)) {
    const i = partes.findIndex((p) => COLOR.test(normalizar(p)));
    return i >= 0 ? partes.map((p, k) => (k === i ? limpio.toLowerCase() : p)).join(" ") : null;
  }
  const prep = palabras.length > 1 && palabras.length <= 6 && /^(?:con|de|en|por|para)$/.test(palabras[0]) && palabras[0];
  if (prep) {
    const i = partes.lastIndexOf(prep);
    return i > 0 ? [...partes.slice(0, i), limpio.replace(/^\S+/, prep)].join(" ") : null;
  }
  if (!/^(?:es|son|fue|era|fueron) /.test(viejo) || palabras.length > 8) return null;
  if (/^(?:una?|unos|unas|el|la|los|las) \S/.test(n)) return `${partes[0]} ${trozo}`;
  // "Es Lisboa": un nombre se cambia por otro nombre.
  return partes.length === 2 && palabras.length <= 2 && /^\p{Lu}/u.test(partes[1]) && /^\p{Lu}/u.test(trozo) ? `${partes[0]} ${trozo}` : null;
}

// ---------- olvidar ----------

const PIDE = /^(?:(?:oye|venga|anda|pues|vale|era broma|es broma|por favor|porfa|ahora|mira|glp|chatglp) )*(?:(?:quiero|necesito|prefiero|me gustaria) que )?(?:(?:puedes|tienes que|debes|deberias) )?(?:te )?(olvida(?:te|lo|la|los|las|r|rte|rlo)?|olvides|borra(?:lo|la|los|las|r|rlo)?|borres|elimina(?:lo|r)?|elimines)\b ?(.*)$/;
const CORTESIA = /(?:^|\s)(?:por favor|porfa|anda|venga|tio|tia|ya|de una vez|para siempre)(?=\s|$)/g;

/**
 * Qué le piden que olvide: { todo } · { eso } (lo que se acaba de decir) · { hecho: "la luna es de piedra" } ·
 * { duda: "quién pintó…" } · { nombre: "jirafas" } · {} si no dicen qué. Null si no va de olvidar.
 */
export function queOlvidar(m, n) {
  if (/[¿?]/.test(m)) return null;
  const x = n.match(PIDE);
  if (!x) return null;
  const r = x[2].replace(CORTESIA, " ").replace(/\s+/g, " ").trim();
  if (/^(?:absolutamente )?todo$|^todo lo que (?:sabes|has aprendido|te han \w+)$|^todas (?:las|tus) cosas$|^(?:toda )?(?:tu|la) (?:memoria|cabeza)$/.test(r)) return { todo: true };
  if (!r) return /l[oa]s?$/.test(x[1]) ? { eso: true } : {};
  const sobre = r.match(/^(?:todo )?(?:lo|eso) que .*?\b(?:de|del|sobre) (?!decir|contar|enseñar|aprender|explicar)(.+)$/);
  if (sobre) return { nombre: sobre[1] };
  if (/^(?:eso|esto|lo|aquello|(?:eso|lo) (?:ultimo|de antes|anterior)(?: que .+)?|la ultima|(?:eso|lo) que .*(?:decir|contar|enseñar|dicho|dije|contado|enseñado|aprender|aprendido))$/.test(r)) return { eso: true };
  const crudo = m.replace(/^.*?(?:olvid|borr|elimin)\S*\s*/i, "").replace(/^(?:por favor|porfa),?\s*/i, "").replace(/[.!]+$/, "");
  if (/^(?:(?:lo|eso) )?(?:de )?que \S/.test(r)) {
    const frase = crudo.replace(/^.*?\bqu[eé]\s+/i, "");
    return /^(?:es|son|fue|significa) (?:el|la|los|las|un|una)? ?\S+$/.test(normalizar(frase)) ? { nombre: normalizar(frase).split(" ").slice(1).join(" ") } : { hecho: frase };
  }
  if (/^(?:quien|quienes|como|cuando|donde|cual|cuant[oa]s?) /.test(r)) return { duda: crudo };
  return { nombre: r.replace(/^(?:todo )?(?:lo )?(?:(?:de|del|sobre|a|al) )?(?:(?:el concepto|la palabra|la idea|el tema)(?: de)? )?/, "").trim() || r };
}
