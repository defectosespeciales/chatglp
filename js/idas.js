// Lo que ChatGLP lee en Wikipedia lo cuenta en dos partes: primero el dato, que se respeta y se dice en cristiano,
// y detrás una ida de olla de las suyas. La ida de olla no está escrita: la inventa habla.js con las palabras que ha oído.
// Aquí se saca el dato y se eligen las palabras de las que tirar para que desvaríe más o menos sobre lo mismo.
import { normalizar, trocear, RELLENO, VERBOS } from "./lengua.js";
import { directa } from "./enciclopedia.js";

// ---------- temas ----------

/** "globo" vale también para "globos"; "electric*", para todo lo que empiece así; "agujero_negro" son dos palabras. */
const palabras = (t) => new RegExp(`\\b(?:${t.split(" ").map((x) => (x.endsWith("*") ? x.slice(0, -1) : `${x}(?:e?s)?\\b`).replace(/_/g, " ")).join("|")})`);

// `si` reconoce el tema y `suena` son las palabras de las que tirará al desvariar.
const TEMAS = {
  polvora: { si: palabras("polvora explosiv* dinamita petardo fuegos_artificiales cerilla fosforo mechero encendedor"), suena: "fuego humo volcán calor susto petardo cerilla bombero" },
  electricidad: { si: palabras("electric* electron bombilla pila bateria enchufe corriente voltaic* iman magnet* pararrayos alumbrado lampara"), suena: "luz rayo electricidad bombilla cable calambre sol metal" },
  vuelo: { si: palabras("avion aeroplano globo helicoptero paracaidas dirigible cohete planeador aviacion aeronave volar"), suena: "avión globo aire cielo pájaro nube viento ala" },
  vehiculo: { si: palabras("coche automovil bicicleta motocicleta moto tren locomotora ferrocarril barco submarino rueda tranvia camion vehiculo autobus patinete neumatico"), suena: "coche rueda tren barco bicicleta moto camino camión" },
  telefono: { si: palabras("telefon* telegraf* radio television televisor internet ordenador computador* informatic* web movil videojuego programa_informatico buscador software robot inteligencia_artificial google"), suena: "teléfono televisión radio ordenador internet voz carta periódico" },
  espacio: { si: palabras("planeta estrella galaxia cometa asteroide satelite luna sol astr* telescopio universo espacial agujero_de_gusano agujero_negro supernova constelacion meteorito"), suena: "planeta estrella luna sol cielo tierra marte noche" },
  comida: { si: palabras("comida alimento plato queso pan chocolate tortilla pizza salsa dulce caramelo postre fruta patata embutido jamon paella gazpacho helado bebida vino cerveza cafe licor refresco chupa_chups chupachups gastronom* culinari* receta hamburguesa mayonesa croqueta azucar"), suena: "pan queso aceite tortilla vino sal miel hambre cebolla jamón" },
  animal: { si: palabras("animal mamifero ave pajaro pez peces reptil anfibio insecto molusco crustaceo roedor felino canido marsupial primate dinosaurio arana aracnido antilope bovino rumiante cetaceo equido invertebrado gusano"), suena: "animal perro gato vaca pez pájaro mamífero león gallina hueso" },
  planta: { si: palabras("planta arbol flor arbusto hongo seta hierba vegetal hortaliza cactus alga semilla botanic*"), suena: "árbol flor hoja planta semilla fruta trigo tierra bosque" },
  musica: { si: palabras("musica musical musico instrumento_de_viento* instrumento_de_cuerda instrumento_de_percusion cancion cantante cantaor cantautor banda rock opera compositor* guitarra piano flauta violin tambor trompeta baile bailaor* disco album"), suena: "música guitarra canción ruido silencio cuerda baile voz" },
  arte: { si: palabras("pintor* pintad* pinto pintura cuadro escultor* escultura novela novelista escritor* escribio poeta poetisa poema libro obra_de_teatro dramaturg* pelicula cine actor actriz humorista director* dibujante comic museo fotograf* arquitect*"), suena: "libro cuadro pintor escritor novela palabra teatro cine color poeta" },
  deporte: { si: palabras("futbol futbolin futbolista deport* baloncesto tenis tenista ciclista ciclismo balon olimpic* mundial_de copa_del_mundo copa_mundial atleta golf boxe* juego_de_mesa"), suena: "pelota fútbol balón deporte rodilla equipo árbitro zapato" },
  lugar: { si: palabras("capital ciudad municipio pais region provincia comunidad_autonoma isla rio lago montana cordillera volcan desierto continente oceano mar monumento torre puente castillo palacio catedral playa estado_soberano localidad pueblo"), suena: "país ciudad montaña río mar isla capital desierto calle" },
  ciencia: { si: palabras("fisic* quimic* particula fermion* atom* molecul* celula celular* organulo elemento metal gas acido energia matematic* cientific* teorema biolog* genetic* proteina sustancia vacuna antibiotic* medicamento microscopio fenomeno termometro"), suena: "agua metal gas hielo número química célula energía calor" },
  oficio: { si: palabras("rey reina emperador* emperatriz politic* filosof* militar explorador navegante inventor faraon noble presidente abogad* empresari* ingenier* medico maestr* profesor*"), suena: "rey corona caballo castillo trabajo dinero corbata sabio" },
};
const SIN_TEMA = "cosa máquina martillo mesa puerta vecino suegra tornillo caja casa";

// ---------- con esto no se juega ----------

const DESGRACIA = /\b(?:guerras?|batallas?|muert|muri|mata|mato|asesin|atentad|terremoto|tsunami|accidente|enfermed|cancer|tumor|virus|epidemi|pandemi|peste|sida|genocid|holocaust|exterminio|esclav|hambruna|suicid|viola|tortur|bombas?\b|armas? nuclear|central nuclear|nazi|fascis|dictad|terroris|matanza|masacre|victima|traged|hundi|naufrag|ejecu|guillotina|silla electrica|campos? de concentracion|crimen|criminal|droga|sindrome|trastorno|depresion|discapacid|funer|cementerio|religio|dios|profeta|ataud)/;

// ---------- sacar el dato ----------

const MES = "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre";
const CUANDO = new RegExp(
  `(?:(antes del?|despu[eé]s del?|desde|hacia|hasta|alrededor del?|en torno al?) )?(?:(a|desde|hacia) )?(?:(?:los |el )?(principios|comienzos|mediados|finales) (?:de |del ))?(?:en )?(?:el |la |los |del )?` +
  `(d[eé]cada de(?: los)? (?:años )?\\d{2,4}|siglo [IVXLC]+(?: a\\. ?C\\.| d\\. ?C\\.)?|\\d{1,2} de (?:${MES}) (?:de |del )(?:año )?\\d{3,4}|(?:${MES}) (?:de |del )\\d{3,4}|(?:años? )?\\d{3,4}(?: a\\. ?C\\.| d\\. ?C\\.)?)(?![\\d.,]*\\d)(?!\\s*(?:metros|km|kil|cm|mil|personas|habitantes|años|euros|toneladas|veces|grados|páginas|ejemplares|%|°))`, "giu");

/** "en el siglo XVIII", "el 4 de septiembre de 1998", "antes de 1800". Null si no hay fecha o hay varias y no se sabe cuál es. */
export function sacarFecha(frase) {
  // "Del 9 al 10 de noviembre de 1989": se queda en el mes, que es seguro.
  if (/\bnacid[oa]/.test(frase)) return null;
  frase = frase.replace(/\b\d{1,2} (?:al|y|o) (?:\p{Ll}+ )?\d{1,2} de (?=\p{Ll}+ (?:de|del) \d{4})/gu, "");
  const hay = [...frase.matchAll(CUANDO)].filter((m) => !/^\d+$/.test(m[4]) || (Number(m[4]) >= 100 && Number(m[4]) < 2100));
  const unicas = [...new Set(hay.map((m) => m[4].match(/\d{3,4}|[IVXLC]{1,6}\b/)?.[0]))];
  if (unicas.length !== 1 || /\bsiglos\b|\bentre\b/i.test(frase)) return null;
  const [todo, borde, , parte] = hay[0];
  const que = hay[0][4].replace(/(?:^|(?<=de(?:l)? ))año (?=\d)/i, "").replace(/\bdel (?=\d)/, "de ");
  const dia = /^\d{1,2} de/.test(que);
  const articulo = /^(?:siglo|año\b)/i.test(que) ? "el " : /^d[eé]cada/i.test(que) ? "la " : /^años/i.test(que) ? "los " : "";
  const nucleo = parte ? `${parte.toLowerCase()} de${articulo === "el " ? "l " : ` ${articulo}`}${que}` : `${dia ? "el " : articulo}${que}`;
  const b = borde?.toLowerCase().replace(/(?<=\b[da]e?)l$/, "");
  const año = Number(que.match(/\d{3,4}(?!.*\d)/)?.[0]) || 0;
  const lejos = !(año >= 1950) || /C\./.test(que);
  if (b === "hasta" || /^hasta\b/i.test(frase) || /\bno\b.*\bhasta\b/i.test(frase.slice(0, hay[0].index + todo.length))) return { hasta: nucleo, lejos };
  if (b === "desde") return null;
  if (b) return { texto: `${b} ${nucleo}`.replace(/\b(de|a) el\b/g, (_, p) => (p === "de" ? "del" : "al")), lejos };
  return { texto: parte ? `a ${nucleo}` : dia ? nucleo : `en ${nucleo}`, lejos };
}

const NOMBRE = "\\p{Lu}[\\p{L}'’-]+(?: (?:(?:de la|de los|del|de|von|van|da|di) )?\\p{Lu}(?:[\\p{L}'’-]+|\\.))*";
const HECHO = "(?:inventad|cread|descubiert|diseñad|escrit|pintad|compuest|dirigid|patentad|desarrollad|idead|fundad|fabricad|construid|realizad|avistad|observad)[oa]s?";
const HIZO = "(?:invent|cre|diseñ|pint|patent|desarroll|ide|fund|fabric)(?:ó|aron)|(?:descubri|escribi|dirigi|constru)(?:ó|eron)|compuso|construyó";

/** Quién lo hizo, si la frase lo dice sin rodeos. */
export function sacarQuien(frase, pregunta) {
  const formas = [`\\b${HECHO}(?:(?! por )[^.;]){0,70} por (?:el |la |los )?(?:\\p{Ll}[\\p{L}-]* ){0,5}(${NOMBRE}(?: y (?:el |la )?${NOMBRE})?)`, `^(?:El |La )?(?:\\p{Ll}[\\p{L}-]* ){0,4}(${NOMBRE}) (?:${HIZO})(?![\\p{L}])`, `\\b(?:novela|poema|cuadro|pintura|libro|canción|película|ópera|obra)(?: \\p{Ll}[\\p{L}-]*){0,4} (?:de|del \\p{Ll}+(?: \\p{Ll}+)?) (${NOMBRE})`, `\\bmúsica de (${NOMBRE})`];
  const suyas = ` ${normalizar(pregunta)} `;
  for (const forma of formas) {
    const quien = frase.match(new RegExp(forma, "u"))?.[1];
    if (quien && !/^(?:El|La|Los|Las|En|Su|Este|Esta|Según)\b/.test(quien) && !quien.split(" ").every((p) => suyas.includes(` ${normalizar(p)} `))) return quien;
  }
  return null;
}

// ---------- decirlo en cristiano ----------

const CRISTIANO = [
  [/\bsemiacuático\b/g, "medio de agua, medio de tierra,"],
  [/\bendémic[oa] (?=del?\b)/g, "que no sale "],
  [/\bcaracterizad[oa]s? por\b/g, "que se nota por"], [/\b(?:utilizad|usad|emplead)[oa]s? para\b/g, "que vale para"],
  [/\bque se utilizan? para\b/g, "que vale para"], [/\bencargad[oa]s? de\b/g, "que se ocupan de"],
  [/\bsuministrar\b/g, "dar"], [/\bmediante\b/g, "con"], [/\bdebido a\b/g, "por culpa de"], [/\bdenominad[oa]\b/g, "que llaman"],
  [/\bfenómeno físico\b/g, "asunto de la física"], [/\brelacionado con\b/g, "que tiene que ver con"], [/\brelativo a\b/g, "que va de"],
  [/\bperteneciente a\b/g, "que es de"], [/\bconstituid[oa] por\b/g, "que está hecho de"], [/\bampliamente\b/g, "muy"], [/\baproximadamente\b/g, "más o menos"],
  [/\bprincipalmente\b/g, "sobre todo"], [/\bposteriormente\b/g, "luego"], [/\bel cual\b/g, "que"], [/\bpredominantemente\b/g, "casi todo"],
  [/\bubicad[oa] en\b/g, "que está en"], [/\bsituad[oa] en\b/g, "que está en"], [/\bhomónim[oa]\b/g, "que se llama igual"], [/\bse originó en\b/g, "salió de"],
  [/\boriginari[oa] de\b/g, "que viene de"], [/\bportátil\b/g, "de bolsillo"], [/\bla mayoría de\b/g, "casi todos"], [/\bposee\b/g, "tiene"], [/\bconocid[oa] como\b/g, "que llaman"],
];
export function enCristiano(t) {
  let s = t;
  for (const [de, a] of CRISTIANO) s = s.replace(de, a);
  return s.replace(/,\s*,/g, ",").replace(/,\s*(?=[.;]|$)/g, "").replace(/\s+/g, " ").trim();
}

// ---------- contarlo ----------

const DE_INVENTO = /\b(?:invent|descubr|descubier|cre[oa]|patent|disen|fabric|hizo|hicier|construy)/;
// Sin nombres propios, que Lola Flores no es una planta.
const comun = (t) => (t || "").replace(/(?<=\S\s+)\p{Lu}\S*/gu, " ").replace(/^\p{Lu}\S*/u, (x) => x.toLowerCase());

/** El dato pelado, sin copiar la frase si se puede. Si no está claro, la frase tal cual. */
export function elDato({ frase, sujeto, predicado }, busca) {
  const entera = frase || `${sujeto.det ? `${sujeto.det} ` : ""}${sujeto.nucleo} ${predicado}`;
  const pregunta = busca.frase || "";
  if (busca.termino || /^(?:naci|muri)/.test(predicado || "")) return enCristiano(entera);
  if (busca.tipo === "fecha") {
    const f = sacarFecha(entera);
    // Si pregunta por un invento y la frase habla de otra cosa, mejor entera que con el dato torcido.
    if (!f || (/\b(?:invent|descubr)/.test(normalizar(pregunta)) && !f.hasta && !directa(entera, pregunta))) return entera;
    if (f.hasta) return DE_INVENTO.test(normalizar(pregunta)) ? `hasta ${f.hasta}, nada de nada` : entera;
    return `eso fue ${f.texto}`;
  }
  if (busca.tipo === "persona") {
    const quien = sacarQuien(entera, pregunta);
    if (!quien) return entera;
    const cuando = sacarFecha(entera)?.texto;
    return `eso es cosa de ${quien}${cuando ? `, ${cuando}` : ""}`;
  }
  return enCristiano(entera);
}

/** ¿Se puede desvariar con esto, o mejor callarse? */
export const esSerio = (...textos) => textos.some((t) => DESGRACIA.test(normalizar(t || "")));

/** De qué palabras tirar para que la ida de olla vaya de lo mismo. */
export function deQueVa({ frase, sujeto, predicado, asunto = "" }, busca) {
  const alguien = Boolean(busca.termino) && /^\p{Lu}/u.test(busca.termino);
  const textos = (alguien ? [predicado, asunto] : busca.termino ? [asunto, frase || predicado, busca.termino] : [busca.frase, asunto, frase || predicado]).map(comun);
  let suena = alguien ? TEMAS.oficio.suena : SIN_TEMA;
  for (const t of textos) {
    const tema = Object.values(TEMAS).find((x) => x.si.test(normalizar(t)));
    if (tema) {
      suena = tema.suena;
      break;
    }
  }
  const suyas = trocear(comun(busca.termino && !alguien ? busca.termino : alguien ? "" : busca.frase))
    .filter((p) => p.length > 2 && !RELLENO.has(p) && !VERBOS.has(p) && !/^(?:quien|que|cual|cuando|donde|cuant[oa]s?|como)$/.test(p) && !DE_INVENTO.test(p));
  return [...suyas, ...suena.split(" ")];
}
