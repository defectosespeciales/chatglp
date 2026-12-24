// Las "orejas" de ChatGLP: gramática mínima para trocear frases en español.
// Aquí no hay conocimiento del mundo, solo cómo reconocer sujeto, verbo y resto.

/** Minúsculas y sin tildes, pero respetando la ñ. */
export function normalizar(texto) {
  return String(texto)
    .toLowerCase()
    .replace(/ñ/g, "\u0001")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0001/g, "ñ")
    .replace(/\s*([+*/])\s*/g, "$1")
    .replace(/[^a-z0-9ñ+*/\-\s]/g, " ")
    .replace(/(^|\s)-+|-+(\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const trocear = (texto) => normalizar(texto).split(" ").filter(Boolean);

const conjunto = (texto) => new Set(texto.trim().split(/\s+/));

export const DETERMINANTES = conjunto(
  "el la los las un una unos unas mi mis tu tus su sus este esta estos estas ese esa esos esas nuestro nuestra nuestros nuestras"
);

// Palabras por las que no merece la pena preguntar "¿qué es eso?"
export const RELLENO = conjunto(`
  el la los las un una unos unas mi mis tu tus su sus este esta estos estas ese esa esos esas esto eso aquello
  nuestro nuestra nuestros nuestras yo tu el ella ellos ellas nosotros vosotros usted ustedes me te se nos os le les lo
  a ante bajo con contra de del al desde durante en entre hacia hasta para por segun sin sobre tras
  y e o u ni que pero aunque sino porque pues si no como cuando donde cual cuales quien quienes cuanto cuantos cuanta cuantas
  muy mas menos tan tanto mucho mucha muchos muchas poco poca pocos pocas todo toda todos todas algo alguien nada nadie
  algun alguno alguna algunos algunas ningun ninguno ninguna otro otra otros otras mismo misma cada
  ya aun todavia siempre nunca jamas ahora luego despues antes hoy ayer mañana aqui ahi alli alla cerca lejos tambien tampoco
  bien mal mejor peor asi solo solamente casi quizas quiza tal vez claro vale bueno venga vamos hala anda oye mira eh ah oh
  es son era eran fue fueron ser soy eres somos sois sido siendo esta estan estar estoy estas estamos estais estaba
  ha han he has hemos haber hay habia tengo tienes tiene tienen tenemos tener hago haces hace hacen hacer
  voy vas va van ir quiero quieres quiere quieren querer puedo puedes puede pueden poder debo debes debe deben
  digo dices dice dicen decir di dime se sabes sabe saben saber creo crees cree pienso piensas gusta gustan gustar
  muero vivo como tomo estoy quiero necesito trabajo
  cuentame explicame dime sepas sabias idea acuerdas suena digas demonios narices diablos trata
  cosa cosas vez veces favor gracias hola adios dia dias tarde tardes noche noches verdad mentira
  uno dos tres cuatro cinco seis siete ocho nueve diez cien mil primero segundo tercero
  gran grande grandes pequeño pequeña bonito bonita feo fea nuevo nueva viejo vieja
`);

export const INFINITIVOS = conjunto(`
  ladrar maullar cantar hablar gritar llorar bailar saltar caminar andar nadar pintar cortar cocinar trabajar estudiar
  ganar comprar pagar usar llevar llamar mirar escuchar tocar tomar cambiar ayudar enseñar explicar quemar brillar
  flotar limpiar lavar secar mojar matar picar molestar gustar odiar amar necesitar buscar encontrar dejar
  llegar pasar quedar entrar viajar girar rodar parar funcionar fabricar crear inventar guardar gastar costar pesar
  fumar roncar respirar sudar oler apestar cagar mear asustar cazar pescar regar sembrar plantar criar tirar empujar
  arreglar reparar conducir correr comer beber vivir morder barrer leer escribir romper vender aprender comprender
  meter coger responder abrir subir partir recibir existir sufrir cubrir lamer toser crecer nacer parecer conocer
  ofrecer producir traducir pertenecer aparecer desaparecer obedecer iluminar calentar enfriar alimentar
  durar lanzar marcar agujerear apagar clavar disparar esperar celebrar separar cruzar conquistar avisar proteger masticar atrapar cultivar defender trepar cuidar aplicar tardar perseguir medir remontar repartir preparar estudiar
  relinchar croar graznar cacarear barritar rebuznar zumbar silbar ulular arrullar piar berrear balar triturar desgarrar ablandar vibrar absorber evitar sujetar tapar
  desembocar vigilar reflejar girar atraer rodear liderar fundar estrenar lograr rematar afilar afeitar apretar trasladar transportar transmitir
`);
const IRREGULARES = `
  obtiene obtienen consiste consisten decia decian vivia vivian creia creian escribia escribian comia comian bebia bebian
  es son era eran fue fueron esta estan estaba estaban tiene tienen tenia tenian ha han hace hacen hacia hacian va van
  da dan ve ven vuela vuelan duerme duermen muere mueren muerde muerden quiere quieren puede pueden sabe saben dice dicen
  sirve sirven viene vienen sale salen pone ponen trae traen cae caen huele huelen juega juegan cuesta cuestan
  suena suenan sueña sueñan piensa piensan cuenta empieza empiezan cierra cierran calienta calientan pierde pierden
  entiende entienden mide miden pide piden sigue siguen rie rien oye oyen huye huyen destruye construye construyen
  contiene contienen mantiene significa significan vale valen crece crecen friega friegan rueda ruedan vuelve vuelven
  llueve nieva truena gusta gustan debe deben suele suelen riega riegan siembra encuentra encuentran nace viste
  vivia comia ladraba volaba muge mugen ruge rugen aulla aullan gruñe gruñen digiere digieren defiende defienden atraviesa atraviesan convierte convierten hierve hierven cuece cuecen frie frien cuelga cuelgan
  detiene detienen prefiere prefieren mueve mueven muestra muestran
`;
const NO_VERBOS = conjunto("nada para casa cocina toca sobre cuenta cura vela");

export const VERBOS = conjunto(IRREGULARES);
/** "ladran" → "ladrar". Para que hable como un Tarzán de barrio mientras es un salvaje. */
export const INFINITIVO_DE = new Map(
  `es son era eran fue fueron:ser está están esta estan estaba estaban:estar tiene tienen tenia tenian:tener hace hacen:hacer va van:ir
  da dan:dar vuela vuelan:volar duerme duermen:dormir muerde muerden:morder quiere quieren:querer puede pueden:poder sabe saben:saber
  dice dicen:decir sirve sirven:servir viene vienen:venir sale salen:salir pone ponen:poner huele huelen:oler juega juegan:jugar`
    .split(/(?<=:\S+)\s+/)
    .flatMap((g) => g.split(":")[0].trim().split(/\s+/).map((f) => [f, g.split(":")[1]]))
);
for (const inf of INFINITIVOS) {
  const raiz = inf.slice(0, -2);
  const [s, p] = inf.endsWith("ar") ? ["a", "an"] : ["e", "en"];
  if (!NO_VERBOS.has(raiz + s)) VERBOS.add(raiz + s);
  VERBOS.add(raiz + p);
  INFINITIVO_DE.set(raiz + s, inf).set(raiz + p, inf);
}

const PASADOS = conjunto("hizo hicieron dijo dijeron dio dieron tuvo tuvieron vino vinieron puso pusieron quiso quisieron pudo pudieron supo supieron hubo anduvo estuvo estuvieron detuvo mantuvo obtuvo trajo trajeron");
/** "pintó", "descubrieron", "hizo". Mira la palabra tal como se escribió: sin tilde, "invento" es otra cosa. */
export const esPasado = (palabra) => !/[áéíóú]\p{L}*aban?$/iu.test(palabra) && (/^\p{L}{2,}ó$/iu.test(palabra) || /^\p{L}{2,}(?:aron|[iyj]eron|aban?|[dpr]uso|pusieron|dujo)$/iu.test(palabra) || PASADOS.has(normalizar(palabra)));

/** Alguien ha aporreado el teclado: la mitad de las palabras no hay quien las pronuncie. */
export function esTeclazo(texto) {
  const p = trocear(texto).filter((w) => /[a-zñ]/.test(w));
  const malas = p.filter((w) => {
    const x = w.replace(/[bdnru]?s(?:t|c|p)[rl]/g, "a");
    return w.length > 3 && (/[^aeiouy\d]{5,}/.test(w) || /[^aeiouy\d]{4,}/.test(x) || /q(?!u)./.test(w) || /(.)\1{3,}/.test(w));
  });
  return malas.length > 0 && malas.length * 2 >= p.length;
}

const PLURAL_VERBOS = conjunto("son eran fueron estan tienen han hacen van");
export const verboPlural = (v) => PLURAL_VERBOS.has(v) || /[aeo]n$/.test(v);

const FAMILIAS = {
  ser: "es son era eran fue fueron",
  estar: "esta estan estaba estaban",
  tener: "tiene tienen tenia tenian",
};
const FAMILIA = new Map(
  Object.entries(FAMILIAS).flatMap(([k, v]) => v.split(" ").map((f) => [f, k]))
);

const INVARIABLES = conjunto(
  "lunes martes miercoles jueves viernes crisis virus paraguas cumpleaños gas mes dios tos autobus pais ingles frances interes gafas tijeras dos tres seis mas menos"
);

export function singular(p) {
  if (p.length < 4 || INVARIABLES.has(p) || !p.endsWith("s")) return p;
  if (p.endsWith("ces")) return p.slice(0, -3) + "z";
  if (p.endsWith("ides")) return p.slice(0, -1); // pirámides
  if (/[aeiou][lrndjy]es$/.test(p)) return p.slice(0, -2);
  if (/[aeiou]s$/.test(p)) return p.slice(0, -1);
  return p;
}

export function plural(p) {
  if (/s$/.test(p)) return p;
  if (/z$/.test(p)) return p.slice(0, -1) + "ces";
  if (/[aeiouáéó]$/.test(p)) return p + "s";
  if (/[áéíóú]n$/.test(p))
    return p.slice(0, -2) + { á: "a", é: "e", í: "i", ó: "o", ú: "u" }[p.at(-2)] + "nes";
  return p + "es";
}

const IRREGULAR_PASADO = new Map([["dio", "da"], ["dieron", "da"], ["dan", "da"], ["hizo", "hac"], ["hicieron", "hac"], ["dijo", "dic"], ["dijeron", "dic"], ["murio", "muer"], ["murieron", "muer"]]);
/** Raíz grosera de una palabra: "comen", "come" y "comer" acaban siendo lo mismo. */
export function raiz(p) {
  if (FAMILIA.has(p)) return FAMILIA.get(p);
  if (IRREGULAR_PASADO.has(p)) return IRREGULAR_PASADO.get(p);
  p = p.replace(/(?:gu|(qu)|)isim[oa]s?$/, (t, qu) => (t.startsWith("gu") ? "go" : qu ? "co" : "o"));
  if (p.length > 5) p = p.replace(/(?:aron|[iy]eron)$/, "o");
  if (p.length > 6) p = p.replace(/[iy]o$/, "o");
  let s = singular(p);
  if (p.length > 4 && /[ae]n$/.test(p)) s = p.slice(0, -1);
  return s.length > 3 ? s.replace(/(?:ar|er|ir|[aeo])$/, "") : s;
}

const VACIAS = conjunto("el la los las un una unos unas de del al a en y que lo muy se su sus mi tu");
export const raices = (texto) =>
  trocear(texto).filter((p) => !VACIAS.has(p)).map(raiz);

/** Clave única de un concepto: "Los perros", "un perro" y "mi perro" dan "perro". */
export function claveDe(texto) {
  const p = trocear(texto);
  while (p.length > 1 && DETERMINANTES.has(p[0])) p.shift();
  return p.map(singular).join(" ");
}

/** Trocea conservando cómo lo escribió el usuario junto a su versión normalizada. */
export function pares(texto) {
  return String(texto)
    .replace(/\s*([+*/])\s*/g, "$1")
    .split(/\s+/)
    .map((o) => ({ o: o.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""), n: normalizar(o), coma: /,$/.test(o) }))
    .filter((x) => x.n && !x.n.includes(" "));
}
export const unir = (ps) => ps.map((x) => x.o + (x.coma ? "," : "")).join(" ").replace(/,$/, "");

const SUJETOS_PROHIBIDOS = conjunto(
  "yo tu el ella ellos ellas nosotros vosotros usted que quien como cuando donde cual cuanto porque si no lo me te se nos os le les hay pero y o aunque a de en con para por"
);
const CONTINUA = conjunto("de del y con que en para por a al o sin");

/**
 * Saca de "los perros no comen lechuga" → sujeto, predicado y negación.
 * `conocidos` son verbos que ha aprendido por su cuenta. Devuelve null si no lo pilla.
 */
export function analizar(texto, conocidos = {}) {
  let ps = pares(texto);
  while (ps.length > 1 && /^(pues|y|oye|mira|bueno|vale|no|si|que|tambien|ademas|claro)$/.test(ps[0].n) && !(ps[0].n === "no" && esVerbo(ps[1])))
    ps.shift();
  ps = ps.filter((x) => x.n !== "tambien");
  if (!ps.length || ps.length > 30) return null;
  // "A los perros les gustan los huesos": hablan de los perros.
  if (/^al?$/.test(ps[0].n) && ps.slice(2, 5).some((x) => /^les?$/.test(x.n))) ps = ps[0].n === "al" ? [{ ...ps[0], o: "el", n: "el" }, ...ps.slice(1)] : ps.slice(1);
  const conDet = DETERMINANTES.has(ps[0].n) && ps.length > 1;

  function esVerbo({ o, n }) {
    return VERBOS.has(n) || Object.hasOwn(conocidos, n) || esPasado(o);
  }

  let i = -1;
  for (let j = 0; j < Math.min(ps.length, 8); j++) {
    const trasSe = j > 0 && ps[j - 1].n === "se" && /[ae]n?$/.test(ps[j].n); // "el agua se congela"
    if (!esVerbo(ps[j]) && !trasSe) continue;
    // Van Gogh no va a ninguna parte, y en "Miró pintó" el que pinta es Miró.
    if (j === 0 && ps[1] && /^\p{Lu}\p{Ll}/u.test(ps[0].o) && (/^\p{Lu}\p{Ll}/u.test(ps[1].o) || esPasado(ps[1].o) || VERBOS.has(ps[1].n) || (/^del?$/.test(ps[1].n) && /^\p{Lu}/u.test(ps[2]?.o || "")))) continue;
    if (j === 0 && conDet && ps[0].n === "esta" && !/á/i.test(ps[0].o)) continue; // "esta mesa..."
    if (j === 1 && conDet) continue; // "la cocina..." es nombre, no verbo
    if (j > 0 && /^(que|de|del|con|para|por)$/.test(ps[j - 1].n)) continue;
    // Joan Miró no miró, Harper Lee no lee, y Vincent van Gogh tampoco va a ninguna parte: el verbo viene luego.
    const quedaVerbo = (d) => ps.slice(d, 8).some((x) => esVerbo(x) && !/^\p{Lu}/u.test(x.o));
    if (j > 0 && /^\p{Lu}\p{Ll}/u.test(ps[j - 1].o) && (/^\p{Lu}\p{Ll}/u.test(ps[j].o) || (ps[j].n === "van" && /^\p{Lu}/u.test(ps[j + 1]?.o || ""))) && quedaVerbo(j + 1)) continue;
    // "Dormir a pierna suelta significa...": lo que se explica es la frase entera.
    if (j > 0 && /[aei]r(?:se)?$/.test(ps[0].n) && !/^\p{Lu}\p{Ll}/u.test(ps[1].o) && ps.slice(j + 1, 9).some((x) => x.n === "significa")) continue;
    i = j;
    break;
  }

  let verboNuevo = null;
  // "los volcanes escupen lava": "lava" también es de lavar, pero el verbo es el de en medio.
  if (i === 3 && i === ps.length - 1 && conDet && /s$/.test(ps[1].n) && /[ae]n$/.test(ps[2].n) && !RELLENO.has(ps[2].n)) {
    i = 2;
    verboNuevo = ps[2].n;
  }
  if (i < 0 && conDet && ps.length >= 3) {
    // "los gatos ronronean": no conoce el verbo, pero por la pinta lo adivina y lo aprende.
    const w = ps[2].n;
    const pl = /s$/.test(ps[1].n);
    const resto = ps[3]?.n;
    const parece = pl
      ? /[aeiou]?[bcdfghjklmnñpqrstvz]?[ae]n$/.test(w) && w.length > 3
      : /[ae]$/.test(w) && w.length > 3 && resto && !/^(de|del|y)$/.test(resto);
    if (parece && !CONTINUA.has(w) && !RELLENO.has(w)) {
      i = 2;
      verboNuevo = w;
    }
  }
  if (i < 0) return null;

  let ini = i;
  let no = false;
  while (ini > 0 && /^(se|le|les|me|te|nos|lo|la|los|las|no|nunca|siempre)$/.test(ps[ini - 1].n) && !(ini === 1 && DETERMINANTES.has(ps[0].n) && ps[0].n !== "no") && !/^del?$/.test(ps[ini - 2]?.n || "")) {
    if (/^(no|nunca)$/.test(ps[ini - 1].n)) no = true;
    ini--;
  }
  const suj = ps.slice(0, ini);
  const pred = ps.slice(ini).filter((x, k) => !(k < i - ini && /^(no|nunca)$/.test(x.n)));
  const verbo = ps[i].n;
  if (/^(es|son|esta|estan|era|eran|tiene|tienen|sirve|sirven)$/.test(verbo) && pred.length < 2) return null;

  let sujeto = null;
  if (suj.length) {
    if (suj.length > 8) return null;
    if (/^(eso|esto|aquello|ello)$/.test(suj[0].n) || (suj.length === 1 && /^(el|ella|ellos|ellas)$/.test(suj[0].n))) sujeto = null;
    else {
      if (SUJETOS_PROHIBIDOS.has(suj[0].n) && !(conDet && suj.length > 1)) return null;
      const nucleo = DETERMINANTES.has(suj[0].n) ? suj.slice(1) : suj;
      if (!nucleo.length || nucleo.some((x) => /^(que|quien|como|cuando|donde|yo|tu)$/.test(x.n))) return null;
      sujeto = { texto: unir(suj), nucleo: unir(nucleo), det: conDet ? suj[0].n : "" };
    }
  }
  return {
    sujeto,
    predicado: unir(pred),
    objeto: unir(ps.slice(i + 1)),
    verbo,
    familia: FAMILIA.get(verbo) || "hacer",
    no,
    plural: verboPlural(verbo),
    verboNuevo,
  };
}

/** "es un animal y tiene patas" → ["es un animal", "tiene patas"] */
export function partirClausulas(texto, conocidos = {}) {
  const trozos = String(texto).split(/(\s*(?:,\s*y|,|\s+y)\s+)/i);
  const salida = [trozos[0]];
  for (let j = 2; j < trozos.length; j += 2) {
    const parte = trozos[j];
    const ps = pares(parte);
    const k = ps[0]?.n === "no" || ps[0]?.n === "se" || ps[0]?.n === "tambien" ? 1 : 0;
    const propio = analizar(parte, conocidos);
    const empieza = ps[k] && (VERBOS.has(ps[k].n) || Object.hasOwn(conocidos, ps[k].n)) && !(ps[k].n === "esta" && !/á/i.test(ps[k].o));
    if (empieza || (propio?.sujeto && analizar(salida.at(-1), conocidos))) salida.push(parte);
    else salida[salida.length - 1] += trozos[j - 1] + parte;
  }
  return salida;
}
