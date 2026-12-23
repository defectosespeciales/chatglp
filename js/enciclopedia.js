// Cuando ChatGLP no sabe algo, lo mira en la Wikipedia en español y se queda con una frase.
// Aquí solo se busca y se elige. Lo que se guarda y cómo lo cuenta lo decide cerebro.js.
import { normalizar, pares, trocear, RELLENO, VERBOS, esPasado } from "./lengua.js";
import { canon } from "./preguntas.js";
import { motivoVeto } from "./filtro.js";

const API = "https://es.wikipedia.org/w/api.php";
const PACIENCIA = 9000;
const LARGO = 200;
const GUARDABLE = 135;

const MES = "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre";
const FECHA = new RegExp(`\\b(?:\\d{1,2} de )?(?:(?:${MES}) (?:de|del) )?(?:año )?\\d{3,4}\\b|\\bsiglo [IVX]+\\b`, "i");
const VERBO_SER = /^(?:es|son|fue|fueron|era|eran)$/;
const OFICIO = /\b(?:act(?:or|riz)|cantant|cantautor|politic|futbolista|escritor|periodista|empresari|modelo|presentador|youtuber|streamer|music|director|abogad|jugador|deportista|raper|artista|piloto|tenista|economista|humorista|comic[oa]|bailarin|novelista|influencer|rey|reina|princesa|principe|ingenier|medic[oa]|profesor|cocinero|torero|militar|president)/;

// ---------- pedirle cosas a Wikipedia ----------

async function preguntar(datos, pedir, signal) {
  const url = new URL(API);
  url.search = new URLSearchParams({ action: "query", format: "json", formatversion: "2", redirects: "1", origin: "*", prop: "extracts|pageprops|info", inprop: "url", ppprop: "disambiguation", explaintext: "1", exsectionformat: "plain", ...datos });
  const r = await pedir(url, { signal });
  if (!r.ok) throw new Error(`Wikipedia ha contestado ${r.status}`);
  const { query } = await r.json();
  return (query?.pages || [])
    .filter((p) => !p.missing && !p.invalid && p.extract && !(p.pageprops && "disambiguation" in p.pageprops) && /^https:\/\/es\.wikipedia\.org\//.test(p.fullurl || ""))
    .sort((a, b) => (a.index || 0) - (b.index || 0))
    .map((p) => ({ titulo: p.title, url: p.fullurl, texto: p.extract, alias: (query.redirects || []).filter((x) => x.to === p.title).map((x) => x.from) }));
}
const porTitulo = (titulo, pedir, signal, entero = false) => preguntar({ titles: titulo, ...(entero ? {} : { exintro: "1" }) }, pedir, signal);
const porPalabras = (texto, pedir, signal) => preguntar({ generator: "search", gsrsearch: texto, gsrlimit: "5", gsrnamespace: "0", exintro: "1", exlimit: "max" }, pedir, signal);

// ---------- leer ----------

/** Quita paréntesis (también unos dentro de otros), llamadas a notas y pronunciaciones. */
export function sinParentesis(t) {
  t = t.replace(/\bm\s*s\.\s*n\.\s*m\.?/g, "metros");
  let s = t.replace(/[\u200b\u00ad]/g, "").replace(/\u00a0/g, " ").replace(/\[[^\]]*\]/g, "").replace(/, como (?:se ha|ya se ha|hemos) (?:descrito|dicho|visto|mencionado),/g, "").replace(/(\p{Ll}\.)(?=\p{Lu}\p{Ll})/gu, "$1 ");
  for (let i = 0; i < 4 && /\([^()]*\)/.test(s); i++) s = s.replace(/\s*\([^()]*\)/g, " ");
  return s.replace(/\s+([,.;:])/g, "$1").replace(/([,;])(?:\s*[,;])+/g, "$1").replace(/\s+/g, " ").trim();
}

/** Parte en frases sin tropezar con "a. C.", "EE. UU." o "J. R. R. Tolkien". */
export function enFrases(texto) {
  const s = [];
  for (const linea of texto.split(/\n+/)) {
    let desde = 0;
    for (const x of linea.matchAll(/[.!?]["»”]?\s+(?=[¿¡«"“]?[\p{Lu}\d])/gu)) {
      const antes = linea.slice(desde, x.index);
      if (/(?:^|[\s(.])(?:\p{L}|[Ss]r|[Ss]ra|[Dd]r|[Dd]ra|[Ss]t|EE|UU|etc|aprox|núm|p[áa]g|ej|c|ca|lat|gr|Jr|vol|art)$/u.test(antes)) continue;
      s.push(antes.trim());
      desde = x.index + x[0].length;
    }
    s.push(linea.slice(desde).replace(/[.\s]+$/, "").trim());
  }
  return s.filter((f) => f.split(" ").length > 2);
}

const COJEA = /\s(?:y|e|o|de|del|la|el|los|las|en|con|por|para|a|al|un|una|que|se|su|más|muy|entre|como|es|son|fue|cuyo|cuya|lo|cual|donde|cuando|pues|pero|si|ni|no|sin|sobre|desde|hasta|tras|según|mayoría|parte)$|\bentre [^,]{0,25}$/i;

/** Recorta por donde se pueda respirar. Null si no hay un corte decente. */
export function recortar(frase, max) {
  if (frase.length <= max) return frase;
  const corte = frase.slice(0, max + 1);
  const sitios = [...corte.matchAll(/[;:,]\s|\s(?=(?:y|que|aunque|cuyo|cuya|donde|mientras|pero|así como|además)\s)/g)].map((x) => x.index).filter((i) => i > 45);
  for (const i of sitios.reverse()) {
    const trozo = corte.slice(0, i).trim();
    if (!COJEA.test(trozo)) return trozo;
  }
  // Peor es nada: antes de un complemento.
  for (const x of [...corte.matchAll(/\s(?=(?:en|por|para|con|entre|desde|hasta)\s)/g)].reverse()) {
    const trozo = corte.slice(0, x.index).replace(/[\s,;:]+$/, "");
    if (x.index > 60 && !COJEA.test(trozo)) return trozo;
  }
  return null;
}

const raicesDe = (t) => new Set(trocear(t).filter((p) => !RELLENO.has(p)).map(canon));
const parecida = (a, b) => a === b || (a.length > 3 && b.length > 3 && (a.startsWith(b.slice(0, Math.max(4, b.length - 1))) || b.startsWith(a.slice(0, Math.max(4, a.length - 1)))));
const esta = (raiz, lista) => [...lista].some((x) => parecida(raiz, x));
// Una enciclopedia no lo dice con las palabras de la barra del bar.
const TAMBIEN = Object.fromEntries(Object.entries({
  mid: "altur longitud metros kilometros", tir: "derrib caid cayo demol", ca: "caid derrib", invent: "patent ideo ideado creado creador desarroll invencion inventor diseñ", descubr: "descubiert descubridor hall",
  mat: "asesin", mor: "murio fallec asesin", gan: "vencedor campeon ganador victori titulo", escrib: "autor novela obra escrit publicad", compon: "opera compositor compuest autor",
  pint: "pintor cuadro obra", dirig: "director dirigid", empez: "inici comenz comienz", comenz: "inici empez", termin: "finaliz conclu acab", acab: "finaliz conclu termin", habitant: "poblacion poblado personas", viv: "habit",
  pes: "kilo gramos tonelada", cre: "fundad creado creador inventad", construy: "construid edific", constr: "construid edific", dur: "años dias horas minutos", fund: "fundad creada", hac: "fabric elabor realiz", est: "ubicad situad",
}).map(([k, v]) => [k, v.split(" ")]));
const hablaDe = (q, raices, texto) => esta(q, raices) || (TAMBIEN[q] || []).some((w) => new RegExp(`\\b${w}`).test(texto));
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const sinApellido = (titulo) => titulo.replace(/\s*\([^)]*\)$/, "");
const apellido = (titulo) => (/\([^)]*\)$/.test(titulo) ? 1 : 0);

/** "¿Qué es un mechero?": si el artículo no trae "el" o "la", se saca de la pregunta. */
function conArticulo({ sujeto, plural }, { frase, termino }) {
  if (sujeto.det || !/^\p{Ll}/u.test(termino)) return sujeto;
  const art = frase.match(/\b(un|una|unos|unas|el|la|los|las)\s+\S+/i)?.[1].toLowerCase();
  if (!art) return sujeto;
  const det = /a/.test(art) ? "la" : "el";
  const nucleo = normalizar(sujeto.nucleo) === normalizar(termino) ? termino : sujeto.nucleo;
  return { det: plural ? { la: "las", el: "los" }[det] : det, nucleo };
}

/** La primera frase de un artículo casi siempre dice qué es: separa de quién habla y qué dice. */
export function definicion({ titulo, texto, alias = [] }, termino = "") {
  const primera = enFrases(sinParentesis(texto))[0];
  if (!primera) return null;
  const ps = primera.split(" ");
  const i = ps.findIndex((p, k) => k > 0 && k < 18 && VERBO_SER.test(p));
  if (i < 0) return null;
  const nombre = sinApellido(titulo);
  const det = /^(?:el|la|los|las)$/i.test(ps[0]) && !normalizar(nombre).startsWith(normalizar(ps[0]) + " ") ? ps[0].toLowerCase() : "";
  // Si el artículo lo escribe en minúscula, no es un nombre propio.
  const propio = !det || ps.slice(1, i).some((p) => p === nombre.split(" ")[0]);
  let nucleo = propio ? nombre : nombre.charAt(0).toLowerCase() + nombre.slice(1);
  // Preguntan por el ornitorrinco y el artículo se titula "Ornithorhynchus anatinus": se queda con el nombre de pila.
  if (/^\p{Ll}/u.test(termino) && alias.some((x) => normalizar(x) === normalizar(termino)) && ![...raicesDe(termino)].some((x) => esta(x, raicesDe(nombre)))) nucleo = termino;
  const plural = /^(?:son|eran|fueron)$/.test(ps[i]);
  // El artículo se llama "Cuark", pero dice que "los cuarks son".
  if (plural && !/\s/.test(nucleo) && !/s$/.test(nucleo)) nucleo += /[lnrdjzy]$/.test(nucleo) ? "es" : "s";
  const predicado = recortar(ps.slice(i).join(" "), GUARDABLE);
  if (!predicado || predicado.split(" ").length < 3) return null;
  return { sujeto: { det, nucleo }, predicado, plural };
}

/** Las fechas de una persona vienen entre paréntesis: "(Salzburgo, 27 de enero de 1756-Viena, 5 de diciembre de 1791)". */
export function vida({ titulo, texto }) {
  const primera = texto.split("\n")[0].slice(0, 500);
  const x = primera.match(/\(([^()]*\b(?:\d{3,4}\b|\d{1,3} a\. ?C)[^()]*)\)/);
  if (!x) return null;
  const partes = x[1].replace(/^.*;\s*(?=\p{Lu}|\d)/u, "").split(/\s*[\u2010-\u2015-]\s*(?=[\p{Lu}\d])/u);
  const lee = (t) => {
    const f = t?.match(new RegExp(`(?:c\\. ?)?((?:\\d{1,2} de (?:${MES}) (?:de|del) )?(?:\\d{1,4} a\\. ?C\\.|\\d{3,4}))`, "i"));
    if (!f) return null;
    const lugar = t.slice(0, f.index).replace(/(?:[\s,;]|\sca?\.)+$/, "").replace(/^(?:nacid[oa]|n\.|en)\s+/i, "").split(",")[0].trim();
    return { fecha: f[1], lugar: /^\p{Lu}[\p{L} .'-]{2,40}$/u.test(lugar) ? lugar : "" };
  };
  const [nace, muere] = [lee(partes[0]), lee(partes[1])];
  if (!nace) return null;
  const di = (v, d) => `${v} ${/^\d+ de/.test(d.fecha) ? "el" : "en"} ${d.fecha}${d.lugar ? ` en ${d.lugar}` : ""}`;
  return { nombre: sinApellido(titulo), nace: di("nació", nace), muere: muere && di("murió", muere), conSitio: { nace: Boolean(nace.lugar), muere: Boolean(muere?.lugar) } };
}

/** "Dakar, la capital de Senegal, se ubica...", "su capital es Lima", "con capital en Pekín". */
export function capitalDe({ titulo, texto }) {
  const X = "(\\p{Lu}[\\p{L}'-]+(?: (?:(?:de|del|la|el) )?\\p{Lu}[\\p{L}'-]+){0,3})";
  const formas = [`${X}, (?:que es )?(?:la |su )?capital(?: de (\\p{L}+))?`, `[Cc]apital(?: de (?<de>\\p{L}+))? es (?:la ciudad de )?${X}`, `con capital en (?:la ciudad de )?${X}`];
  for (const f of enFrases(sinParentesis(texto))) {
    for (const forma of formas) {
      const m = f.match(new RegExp(forma, "u"));
      if (!m) continue;
      const cual = m.groups ? m[2] : m[1];
      const de = m.groups ? m.groups.de : m[2];
      // La capital de otro sitio no vale.
      if (!de || trocear(titulo).includes(normalizar(de)) || /^(?:pais|estado|la|el)$/.test(normalizar(de))) return cual;
    }
  }
  return null;
}

/** De quien sigue vivo se puede hablar, pero no se guarda ficha en una memoria pública. */
export function estaVivo(articulo) {
  const primera = enFrases(sinParentesis(articulo.texto))[0] || "";
  if (!/^es\s/.test(definicion(articulo)?.predicado || "es ")) return false;
  const oficio = new RegExp(`^es (?:una?|el|la) (?:\\S+ )?${OFICIO.source.replace("\\b", "")}`).test(normalizar(definicion(articulo)?.predicado || ""));
  if (oficio) return true;
  const v = vida(articulo);
  if (v) return !v.muere && !/\b(?:fundad|ciudad|empresa|equipo|club|banda|grupo|pelicula|novela|serie|disco|album|videojuego)/.test(normalizar(primera));
  return OFICIO.test(normalizar(primera)) && /^\p{Lu}\S+(?: \p{Lu}\S+)+$/u.test(sinApellido(articulo.titulo));
}

// ---------- elegir la frase que contesta ----------

function sirve(tipo, frase, pregunta) {
  switch (tipo) {
    case "fecha": return FECHA.test(frase);
    case "numero": case "medida": return /\d|\b(?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|veinte|cien|mil|millones)\b/.test(frase);
    case "color": return /\b(?:roj|azul|verd|amarill|negr|blanc|gris|marr[oó]n|naranja|morad|rosa|violeta|dorad|platead|pard)/i.test(frase);
    case "lugar": return /\b(?:en|de|al|del|desde) (?:(?:el|la|los|las) )?(?:(?:norte|sur|este|oeste|centro|provincia|ciudad|isla|costa) de )?\p{Lu}/u.test(frase);
    case "persona": {
      if (/\ban[oó]nim[oa]s?\b/i.test(frase)) return true;
      const suyas = new Set(trocear(pregunta));
      // "Dakar, la capital de Senegal, ...".
      const [uno, dos] = pares(frase);
      if (/^\p{Lu}[^\s,]+,? /u.test(frase) && !suyas.has(uno.n) && !RELLENO.has(uno.n) && (frase.startsWith(`${uno.o},`) || (dos && esPasado(dos.o)))) return true;
      return pares(frase).some((x, i, l) => i > 0 && /^\p{Lu}\p{Ll}/u.test(x.o) && !suyas.has(x.n) && !/[.:]$/.test(l[i - 1]?.o || "") && !/^(?:en|desde|hacia|hasta)$/.test(l[i - 1]?.n));
    }
    default: return true;
  }
}

// Lo que va detrás del verbo: "¿Quién inventó (el futbolín)?".
const OBRAS = { compon: ["ópera", "canción"], escrib: ["novela", "libro", "obra de teatro"], pint: ["cuadro", "pintura"], dirig: ["película"], cant: ["canción"] };
const DUENO = /^\W*(?:en qué |a qué |de qué |cuánt[oa]s? |cuándo |dónde |quién(?:es)? |qué |cuál )(?:\S+ )?(?:se |lo |la )?(?:tiene|tenía|hay en|mide|pesa|está|queda|\S+(?:ó|on|ió|jo|so|zo|ba|ía)) (.+)$/i;
// Fuera títulos de apartado y listas: son líneas cortas sin punto final.
const trozo = (a) => ({ ...a, texto: a.texto.slice(0, 80_000).split("\n").filter((l) => l.length > 110 || /[.:;»”"]\s*(?:\[\d+\]\s*)*$/.test(l.trim())).join("\n") });

const DE_UNA_OBRA = /\b(?:título|titulad[oa]|novela|película|documental|libro|canción|artista)\b/i;
/** "¿Cuántos habitantes...?" se contesta con "1400 millones de habitantes", no con cualquier número. */
function cuenta(f, pregunta) {
  const que = normalizar(pregunta).match(/\bcuant[oa]s (\S{4,})/)?.[1];
  if (/^habitant/.test(que || "")) return !/clase media/i.test(f) && /(?:\d|\bmil|millones)\b.{0,20}\bhabitantes|\bpoblacion\b.{0,70}(?:\d\S*\d{3}|\bmil\b|millones)/.test(normalizar(f));
  return que && new RegExp(`(?:\\d|mil|millones|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|doce|veinte)(?: de)? (?:\\S+ )?${que.slice(0, -1).replace(/[^\p{L}]/gu, "")}`).test(normalizar(f));
}

/** ¿Dice sin rodeos que "la pólvora fue inventada...", y no que alguien inventó algo para la pólvora? */
export function directa(frase, pregunta) {
  const cosa = normalizar(pregunta.match(DUENO)?.[1] || "").replace(/^(?:el|la|los|las|un|una) /, "").replace(/[^\p{L}\d ]/gu, "").trim();
  return Boolean(cosa) && new RegExp(`(?:^|[^\\p{L}])${cosa}(?: \\S+){0,2} (?:fue|fueron|se) (?:\\S+ ){0,2}(?:invent|cre|descub|patent|fund|inaugur|constru|termin)`, "u").test(normalizar(frase));
}

function mejorFrase(articulos, { tipo, quiere, frase: pregunta }) {
  let mejor = null;
  articulos.forEach((a, orden) => {
    const titulo = raicesDe(sinApellido(a.titulo));
    const enTitulo = quiere.filter((q) => esta(q, titulo));
    const frases = enFrases(sinParentesis(a.texto)).slice(0, 400);
    // La primera, sin rodeos: "también conocida como... y como..." sobra.
    const d = definicion(a);
    if (d) frases.unshift(mayuscula(`${d.sujeto.det} ${d.sujeto.nucleo} ${d.predicado}`.trim()));
    frases.forEach((f, i) => {
      if (f.length > 420) return;
      const suyas = raicesDe(f);
      const plana = normalizar(f);
      const estan = quiere.filter((q) => hablaDe(q, suyas, plana) || enTitulo.includes(q));
      const faltan = quiere.length - estan.length;
      // Que hable de lo que le preguntan: todo, o casi todo si la pregunta es larga.
      if (faltan > (quiere.length > 3 ? 1 : 0)) return;
      const corta = recortar(f, LARGO);
      // Al recortar no puede perderse justo lo que contestaba.
      if (!corta || !sirve(tipo, corta, pregunta)) return;
      const cortas = raicesDe(corta);
      if (quiere.some((q) => estan.includes(q) && !hablaDe(q, cortas, normalizar(corta)) && !enTitulo.includes(q))) return;
      // El sujeto tiene que entenderse sin haber leído lo de antes.
      if (/^(?:él|ella|ellos|ellas|este|esta|estos|estas|esto|ese|esa|eso|dicho|dicha|allí|además|también|sin embargo|por ello|así|asimismo|posteriormente|después)\b/i.test(corta)) return;
      if (quiere.includes("habitant") && !cuenta(f, pregunta)) return;
      // Los fundadores no dicen cuándo se fundó.
      const oficio = tipo !== "persona" && quiere.some((q) => new RegExp(`\\b${q}\\S*dor(?:es|as?)?\\b`).test(plana)) ? 3 : 0;
      let nota = enTitulo.length * 2 - apellido(a.titulo) - orden - oficio;
      nota -= faltan * 3 + quiere.filter((q) => !esta(q, suyas) && !enTitulo.includes(q)).length * 1.5;
      nota -= Math.min(i, 60) / 15 + corta.length / 200;
      if (tipo !== "persona" && DE_UNA_OBRA.test(f) && !DE_UNA_OBRA.test(pregunta)) nota -= 3;
      // "La pólvora fue inventada..." habla de ella; "pólvora marrón: inventada...", de su prima.
      if (directa(f, pregunta)) nota += 4;
      if (tipo === "fecha" && /:|\bnacid[oa]s? en\b/.test(corta)) nota -= 4;
      if (tipo === "persona" && /\bpor (?:el |la )?(?:\p{Ll}+ ){0,4}\p{Lu}/u.test(corta)) nota += 1.5;
      if (tipo === "lugar" && /\b(?:se encuentra|se ubica|se situa|ubicad[oa]|situad[oa]|localizad[oa]|esta en)\b/.test(plana)) nota += 3;
      if (tipo === "numero" && cuenta(f, pregunta)) nota += 3;
      if (!mejor || nota > mejor.nota) mejor = { nota, articulo: a, frase: corta };
    });
  });
  return mejor;
}

/**
 * Busca lo que le han preguntado. `busca` viene de responder(): { frase, termino, tipo, quiere }.
 * Devuelve { titulo, url, frase } o { titulo, url, sujeto, predicado }, con `guardar` si puede quedárselo. Null si no lo encuentra.
 */
export async function consultar(busca, pedir = fetch) {
  const signal = AbortSignal.timeout(PACIENCIA);
  const cerrar = (a, r) => {
    const dicho = r.frase || `${r.sujeto.nucleo} ${r.predicado}`;
    if (motivoVeto(dicho)) return null;
    return { titulo: a.titulo, url: a.url, asunto: enFrases(sinParentesis(a.texto))[0] || "", guardar: Boolean(r.sujeto) && !estaVivo(a), ...r };
  };

  if (busca.termino) {
    const raices = raicesDe(busca.termino);
    let lista = await porTitulo(busca.termino, pedir, signal);
    // Si no hay un artículo con ese nombre, vale otro solo si su título lo dice todo: nada de endosarle a Juan Pérez la vida de otro.
    if (!lista.length) lista = (await porPalabras(busca.termino, pedir, signal)).filter((a) => raices.size && [...raices].every((r) => esta(r, raicesDe(a.titulo))));
    for (const a of lista.slice(0, 2)) {
      const d = definicion(a, busca.termino);
      if (d) return cerrar(a, { ...d, sujeto: conArticulo(d, busca) });
      const f = enFrases(sinParentesis(a.texto))[0];
      const corta = f && recortar(f, LARGO);
      if (corta) return cerrar(a, { frase: corta });
    }
    return null;
  }

  if (!busca.quiere?.length) return null;
  const palabras = pares(busca.frase).filter((x) => !RELLENO.has(x.n) && !/^(?:quien|que|cual|cuando|donde|cuant[oa]s?|como)$/.test(x.n));
  const vital = /\bnaci|\bnace/.test(normalizar(busca.frase)) ? "nace" : /\bmuri|\bmuere/.test(normalizar(busca.frase)) ? "muere" : "";
  const nombre = palabras.filter((x) => !/^(?:naci|nace|muri|muere)/.test(x.n));
  if (vital && nombre.length && /^(?:fecha|lugar)$/.test(busca.tipo)) {
    const quien = nombre.map((x) => x.o).join(" ");
    const raices = raicesDe(quien);
    let lista = await porTitulo(quien, pedir, signal);
    if (!lista.length) lista = (await porPalabras(quien, pedir, signal)).filter((a) => [...raices].every((r) => esta(r, raicesDe(a.titulo))));
    for (const a of lista.slice(0, 2)) {
      const v = vida(a);
      if (v?.[vital] && (busca.tipo === "fecha" || v.conSitio[vital])) return cerrar(a, { sujeto: { det: "", nucleo: v.nombre }, predicado: v[vital] });
    }
    return null;
  }
  // "La capital de Nepal" viene en el artículo de Nepal.
  const capital = busca.frase.match(/\bcapital (?:de|del) (.+)$/i);
  if (capital) {
    const [pais] = await porTitulo(capital[1], pedir, signal);
    const cual = pais && capitalDe(pais);
    if (cual) return cerrar(pais, { sujeto: { det: "la", nucleo: `capital de ${sinApellido(pais.titulo)}` }, predicado: `es ${cual}` });
    const m = pais && mejorFrase([pais], { tipo: "persona", quiere: ["capital"], frase: busca.frase });
    return m && cerrar(pais, { frase: m.frase.replace(/^(?:Su|La) capital(?! de)/, `La capital de ${sinApellido(pais.titulo)}`) });
  }
  const lista = await porPalabras((busca.tipo === "color" ? "color " : "") + palabras.map((x) => x.o).join(" "), pedir, signal);
  let m = null;
  // "¿Cuántos habitantes tiene China?": lo suyo es el artículo de China, no el que más la nombre.
  const dueno = busca.frase.match(DUENO)?.[1].replace(/[?!.\s]+$/, "").replace(/^(?:a )?(?:(?:el|la|los|las|un|una) )?/i, "");
  if (dueno) {
    const obra = Object.keys(OBRAS).find((v) => busca.quiere.includes(v));
    const suyos = await porTitulo([dueno, ...(OBRAS[obra] || []).map((x) => `${dueno} (${x})`)].join("|"), pedir, signal);
    m = mejorFrase(suyos, busca);
    if (!m && suyos.length) m = mejorFrase((await porTitulo(suyos[0].titulo, pedir, signal, true)).map(trozo), busca);
  }
  m = m || mejorFrase(lista, busca);
  if (!m && lista.length) {
    // En la entradilla no viene: se lee entero el artículo que más se parece.
    m = mejorFrase((await porTitulo(lista[0].titulo, pedir, signal, true)).map(trozo), busca);
  }
  if (!m) return null;
  const d = definicion(m.articulo);
  const primera = d && enFrases(sinParentesis(m.articulo.texto))[0];
  if (d && primera.startsWith(m.frase.slice(0, 40)) && sirve(busca.tipo, d.predicado, busca.frase) && busca.quiere.every((q) => esta(q, raicesDe(`${m.articulo.titulo} ${d.predicado}`)))) {
    // "Tiburón (película)" no es el tiburón: se cuenta, pero no se apunta en la ficha del bicho.
    return cerrar(m.articulo, apellido(m.articulo.titulo) ? { frase: `${sinApellido(m.articulo.titulo)} ${d.predicado}` } : d);
  }
  // Si arranca por el verbo, le falta decir de quién habla.
  const [uno] = pares(m.frase);
  const cojo = uno && (uno.n === "se" || VERBOS.has(uno.n) || esPasado(uno.o));
  return cerrar(m.articulo, cojo ? { sujeto: d?.sujeto || { det: "", nucleo: sinApellido(m.articulo.titulo) }, predicado: m.frase.charAt(0).toLowerCase() + m.frase.slice(1), suelta: m.frase.length > GUARDABLE } : { frase: m.frase });
}
