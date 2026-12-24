import test from "node:test";
import assert from "node:assert/strict";
import { cerebroVacio, responder, contextoLimpio, nivel } from "../js/cerebro.js";
import { claveDe, analizar, partirClausulas } from "../js/lengua.js";
import { motivoVeto, pideAyuda } from "../js/filtro.js";

// 0.5 fijo evita olvidos y mezclas; la conversación es repetible.
function charla(azar = () => 0.5) {
  const cerebro = cerebroVacio();
  let ctx = {};
  const di = (m) => {
    const r = responder(cerebro, ctx, m, azar);
    ctx = JSON.parse(JSON.stringify(r.contexto));
    return r;
  };
  return { cerebro, di, ctx: () => ctx, nuevaVisita: () => (ctx = {}) };
}
const sabe = (c, k) => (c.conceptos[k]?.h || []).map((h) => (h.no ? "no " : "") + h.t);

test("empieza sin saber nada y pregunta por lo que no conoce", () => {
  const { cerebro, di, ctx } = charla();
  assert.equal(cerebro.total, 0);
  assert.match(di("¿Qué es un perro?").texto, /perro/i);
  assert.equal(ctx().pendiente.clave, "perro");
  di("un animal con cuatro patas");
  assert.deepEqual(sabe(cerebro, "perro"), ["es un animal con cuatro patas"]);
});

test("lo aprendido sirve para otro visitante", () => {
  const c = charla();
  c.di("los gatos comen ratones y tienen bigotes");
  c.nuevaVisita();
  assert.match(c.di("¿qué comen los gatos?").texto, /ratones/);
  assert.match(c.di("¿quién tiene bigotes?").texto, /gatos/i);
});

test("deduce por herencia y respeta la excepción", () => {
  const { di } = charla();
  di("los pájaros vuelan");
  di("un pingüino es un pájaro");
  assert.match(di("¿los pingüinos vuelan?").texto, /(^|\P{L})s[ií](?!\p{L})/iu);
  di("los pingüinos no vuelan");
  assert.match(di("¿los pingüinos vuelan?").texto, /no vol|no vuel/i);
  assert.match(di("¿los pájaros vuelan?").texto, /(^|\P{L})s[ií](?!\p{L})/iu);
});

test("se deja corregir", () => {
  const { cerebro, di } = charla();
  di("el cielo es verde");
  di("¿cómo es el cielo?");
  di("eso es mentira");
  assert.deepEqual(sabe(cerebro, "cielo"), []);
  assert.equal(cerebro.total, 0);
  di("el cielo es verde");
  di("no, el cielo no es verde");
  assert.deepEqual(sabe(cerebro, "cielo"), ["no es verde"]);
});

test("repetir refuerza en vez de duplicar", () => {
  const { cerebro, di } = charla();
  di("el botijo es un cacharro");
  di("los botijos son cacharros");
  assert.equal(cerebro.conceptos.botijo.h.length, 1);
  assert.equal(cerebro.conceptos.botijo.h[0].f, 2);
});

test("sigue el hilo sin repetir el sujeto", () => {
  const { cerebro, di } = charla(() => 0.65); // 0.65: no le da por preguntar qué es una estrella
  di("el sol es una estrella");
  di("da calor");
  assert.deepEqual(sabe(cerebro, "sol"), ["es una estrella", "da calor"]);
});

test("confirma o descarta lo que le preguntan", () => {
  const { cerebro, di } = charla();
  di("el tomate es rojo");
  di("¿el tomate es una fruta?");
  di("sí");
  di("¿el tomate es un animal?");
  di("no");
  assert.deepEqual(sabe(cerebro, "tomate"), ["es rojo", "es una fruta", "no es un animal"]);
});

test("aprende verbos, insultos y respuestas", () => {
  const { cerebro, di } = charla();
  di("los leones rugen");
  assert.match(di("¿quién ruge?").texto, /leones/i);
  di("eres un merluzo con boina");
  assert.ok(cerebro.insultos.includes("merluzo con boina"));
  di("Cuando te diga qué tal, di fatal por tu culpa");
  assert.equal(di("¿qué tal?").texto, "Fatal por tu culpa");
});

test("las cuentas las hace mal hasta que se las enseñan", () => {
  const { di } = charla();
  assert.doesNotMatch(di("¿cuánto es 2+2?").texto, /\b4\b/);
  di("2+2 es 4");
  assert.match(di("¿cuánto es 2 + 2?").texto, /\b4\b/);
});

test("reconoce peticiones de música y vídeo, y no las confunde", () => {
  const { di } = charla();
  for (const m of ["pon música", "Ponme una canción", "busca un tema", "pincha un temazo", "quiero escuchar música", "pon algo de musiquilla", "otra canción"])
    assert.equal(di(m).tipo, "musica", m);
  for (const m of ["pon un vídeo", "ponme otro video", "busca un vídeo de gatos", "quiero ver un vídeo"]) assert.equal(di(m).tipo, "video", m);
  assert.equal(di("pon una copla").tipo, "musica");
  for (const m of ["la música es ruido", "no pongas música", "¿qué es un vídeo?", "me gusta la música"]) assert.equal(di(m).tipo, "texto", m);
});

test("no aprende odio, datos personales ni acusaciones", () => {
  const { cerebro, di } = charla();
  for (const m of ["los moros son malos", "las mujeres son tontas", "mi correo es pepe@gmail.com", "mi teléfono es 612 345 678", "Pepe López es un ladrón", "eres un maricón", "eres un subn0rmal", "cuando te diga hola, di puto sudaca", "te llamas Hitler", "Juan es gay"])
    di(m);
  assert.equal(cerebro.total, 0);
  assert.deepEqual(cerebro.insultos, []);
  assert.equal(cerebro.nombre, "ChatGLP");
  assert.equal(motivoVeto("el cuervo es negro"), null);
  assert.equal(motivoVeto("el negro es un color"), null);
});

test("deja las bromas si alguien está mal", () => {
  const { di } = charla();
  assert.match(di("quiero suicidarme").texto, /024/);
  assert.equal(pideAyuda("me quiero morir de risa"), false);
});

test("el nombre del visitante no va al cerebro común", () => {
  const { cerebro, di } = charla();
  di("me llamo Jra");
  assert.match(di("¿cómo me llamo?").texto, /Jra/);
  assert.doesNotMatch(JSON.stringify(cerebro), /Jra/);
});

test("aguanta claves raras y contextos manipulados", () => {
  const { cerebro, di } = charla();
  di("el constructor es un señor");
  di("__proto__ es un truco");
  di("¿qué es toString?");
  assert.equal({}.t, undefined);
  assert.doesNotThrow(() => responder(cerebro, { dicho: "x", pendiente: 7, recientes: [{}], enfado: "NaN" }, "sí"));
  assert.equal(contextoLimpio(null).enfado, 0);
  assert.doesNotThrow(() => di("a".repeat(5000)));
});

test("nunca deja huecos sin rellenar ni respuestas vacías", () => {
  let s = 42;
  const azar = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const c = charla(azar);
  const lineas = ["hola", "¿qué es un gato?", "un bicho", "¿qué sabes?", "el gato maúlla", "háblame del gato", "¿el gato es un perro?", "no", "tonto", "perdón", "¿por qué?", "blablabla", "me gusta el queso", "estoy cansado", "soy fontanero", "¿cuánto es 3+3?", "ayer llovió mucho", "adiós", "el perro es un bicho", "gracias", "eres listo", "sí", "eso es mentira", "¿cómo te llamas?", "te llamas Paco", "ayuda"];
  for (let i = 0; i < 3000; i++) {
    const m = lineas[Math.floor(azar() * lineas.length)];
    const r = c.di(m).texto;
    assert.ok(r.length > 1, m);
    assert.doesNotMatch(r, /undefined|null|\{\w+\}|\[object/, `${m} → ${r}`);
  }
  const contados = Object.values(c.cerebro.conceptos).reduce((n, x) => n + x.h.length, 0) + c.cerebro.respuestas.length;
  assert.equal(c.cerebro.total, contados);
  assert.ok(nivel(c.cerebro) >= 0);
});

test("gramática", () => {
  assert.equal(claveDe("Los Árboles"), "arbol");
  assert.equal(claveDe("las luces"), "luz");
  assert.equal(claveDe("mi perro"), "perro");
  assert.equal(analizar("el perro grande"), null);
  assert.equal(analizar("Los perros no comen lechuga").no, true);
  assert.deepEqual(partirClausulas("la casa tiene puertas y ventanas"), ["la casa tiene puertas y ventanas"]);
  assert.deepEqual(partirClausulas("el gato come y duerme"), ["el gato come", "duerme"]);
});

test("se lee un texto largo entero, sin aprender lo que no debe", () => {
  const { cerebro, di } = charla();
  const cosas = ["mesa", "silla", "lámpara", "ventana", "puerta", "cuchara", "sartén", "botella", "manta", "maceta", "escoba", "caja"];
  const texto = cosas.map((x) => `La ${x} es un trasto de la casa.`).join("\n") + "\nLos moros son malos. Mi correo es pepe@gmail.com. ¿Qué es un pez?";
  assert.ok(texto.length > 400);
  const r = di(texto);
  assert.match(r.texto, /12/);
  assert.equal(cerebro.total, 12);
  assert.doesNotMatch(JSON.stringify(cerebro), /moros|pepe|gmail/);
  assert.match(di("¿qué es la escoba?").texto, /trasto/);
  assert.match(di("bla ".repeat(300) + ". quiero suicidarme").texto, /024/);
});

test("un texto enorme no lo cuelga ni le borra lo que sabía", () => {
  const { cerebro, di } = charla();
  di("el botijo es un cacharro");
  const t = performance.now();
  di(Array.from({ length: 5000 }, (_, i) => `El bicho${i} es una cosa rara.`).join(" "));
  di("a".repeat(190000));
  di("ja".repeat(90000));
  assert.ok(performance.now() - t < 5000, `${performance.now() - t} ms`);
  assert.equal(cerebro.total, 201);
  assert.deepEqual(sabe(cerebro, "botijo"), ["es un cacharro"]);
});

test("entiende «aprende esto:» y «dime cuánto es» sin tragarse la coletilla", () => {
  const { cerebro, di } = charla();
  di("Aprende esto: el queso es amarillo");
  assert.deepEqual(sabe(cerebro, "queso"), ["es amarillo"]);
  di("la mantequilla se obtiene de la leche");
  assert.deepEqual(sabe(cerebro, "mantequilla"), ["se obtiene de la leche"]);
  const total = cerebro.total;
  di("ahora dime cuánto es uno más uno");
  di("di cuánto es 2 más 2");
  assert.match(di("dime qué es el queso").texto, /amarillo/);
  assert.equal(cerebro.total, total);
  di("el botijo es un cacharro");
  di("no hables en infinitivo");
  assert.deepEqual(sabe(cerebro, "botijo"), ["es un cacharro"]);
  assert.match(di("aprende esto: quiero suicidarme").texto, /024/);
});

test("si pregunta qué es algo, no se traga como respuesta cualquier cosa", () => {
  const ctx = { pendiente: { tipo: "que", clave: "estrella", nombre: "estrella", det: "la" } };
  const prueba = (m) => {
    const c = cerebroVacio();
    responder(c, structuredClone(ctx), m, () => 0.5);
    return sabe(c, "estrella");
  };
  const largas = ["Di algo sobre la luna", "Entonces tú eres una máquina", "Muy bueno, sigue así", "jajaja qué bueno", "pon música", "eres tonto", "gracias", "hola", "¿tú de qué barrio eres?", "Cuéntame un chiste", "Qué gracioso eres"];
  for (const m of largas) assert.ok(!prueba(m)?.length, `${m}: ${prueba(m)}`);
  for (const m of ["una luz del cielo", "es una bola de fuego", "comida", "animales", "pues un sol lejano", "luz", "un insulto muy feo", "algo que se ve de noche"]) assert.equal(prueba(m)?.length, 1, m);
});

test("una pregunta sobre él no es un insulto", () => {
  const { cerebro, di } = charla();
  di("un equipo es un grupo de personas");
  assert.match(di("¿Tú de qué equipo eres?").texto, /grupo/i);
  assert.ok(!cerebro.insultos.length);
});

test("contesta lo que sabe aunque la pregunta venga por otro lado", () => {
  const lecciones = {
    "Velázquez pintó Las Meninas": ["¿Quién pintó Las Meninas?", /Velázquez/],
    "La capital de Francia es París": ["¿Cuál es la capital de Francia?", /París/],
    "Cristóbal Colón llegó a América en 1492": ["¿Cuándo llegó Colón a América?", /1492/],
    "El agua se congela a cero grados": ["¿A cuántos grados se congela el agua?", /cero/],
    "Los elefantes tienen trompa": ["¿Qué animal tiene trompa?", /elefante/i],
    "Mozart compuso música desde niño": ["¿Quién compuso música desde niño?", /Mozart/],
    "Alfred Hitchcock fue un director de cine": ["¿Quién fue Hitchcock?", /director/],
    "Los romanos construyeron acueductos": ["¿Qué construyeron los romanos?", /acueductos/],
    "Las pirámides son tumbas": ["¿Qué es una pirámide?", /tumbas/],
  };
  const { cerebro, di } = charla();
  for (const l of Object.keys(lecciones)) {
    const antes = cerebro.total;
    di(l);
    assert.equal(cerebro.total, antes + 1, l);
  }
  for (const [q, esperado] of Object.values(lecciones)) assert.match(di(q).texto, esperado, q);
  assert.equal(cerebro.total, Object.keys(lecciones).length);
});

test("no aprende nada de quien aporrea el teclado, pero sí palabras difíciles", () => {
  const { cerebro, di } = charla();
  for (const m of ["¿qué es un botijo?", "asdfghjkl qwrtp", "kjhgfds es sdkfjhsd", "rpggh yegq"]) di(m);
  assert.equal(cerebro.total, 0);
  di("construir es hacer casas");
  di("Schwarzenegger es un actor");
  assert.equal(cerebro.total, 2);
});

test("diez mil mensajes de un mono no lo rompen", () => {
  let s = 5;
  const azar = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const { di } = charla(azar);
  const p = "el la un perro agua es son no que de y si cuando quién qué cómo cuánto dime olvida eres tonto música pon mil 3 0 -5 más por entre se jaja constructor __proto__ toString hasOwnProperty 🤡 <b> \\ \u0000 ñ مرحبا 你好 ¿ ? ! ;".split(" ");
  for (let i = 0; i < 10000; i++) {
    const r = di(Array.from({ length: 1 + Math.floor(azar() * 9) }, () => p[Math.floor(azar() * p.length)]).join(" "));
    assert.ok(r.texto && !/undefined|NaN|\[object/.test(r.texto), r.texto);
  }
  assert.equal({}.constructor, Object);
});

test("ata cabos con lo que sabe, también cuando la respuesta es que no", () => {
  const { cerebro, di } = charla();
  for (const l of ["El mar es agua salada", "Los mamíferos son animales que dan leche", "Las ballenas son mamíferos que viven en el mar", "Las aves son animales con plumas", "Los pingüinos son aves que no vuelan", "El desierto es un sitio donde casi nunca llueve", "El Sahara es un desierto enorme", "Los volcanes escupen lava", "El cerebro es el órgano que piensa"]) di(l);
  const total = cerebro.total;
  assert.match(di("¿Las ballenas dan leche?").texto, /mamíferos.*leche/);
  assert.match(di("¿Los pingüinos tienen plumas?").texto, /aves.*plumas/);
  const tiene = (q, no) => {
    const c = structuredClone(cerebro);
    return responder(c, {}, q, () => 0.5).texto.match(no ? /\bno\b/i : /./);
  };
  assert.ok(tiene("¿Los pingüinos vuelan?", true));
  assert.match(di("¿Qué escupen los volcanes?").texto, /lava/);
  assert.match(di("¿Con qué se piensa?").texto, /cerebro/);
  assert.equal(cerebro.total, total);
});

test("escribe bien los nombres", () => {
  const { cerebro, di } = charla();
  di("Magallanes y Elcano dieron la vuelta al mundo");
  assert.match(di("¿Quién dio la vuelta al mundo?").texto, /Magallanes y Elcano/);
  di("Los volcanes escupen lava");
  di("Un volcán es una montaña");
  assert.equal(cerebro.conceptos.volcan.n, "volcán");
});

test("entiende la misma pregunta hecha de muchas maneras", () => {
  const { cerebro, di, nuevaVisita } = charla();
  for (const l of ["Velázquez pintó Las Meninas", "Marte es un planeta rojo", "El triángulo tiene tres lados", "El vino se hace con uvas", "La capital de Francia es París", "La capital de Italia es Roma"]) di(l);
  const { total } = cerebro;
  const casos = [
    [/Velázquez/, "¿Quién pintó Las Meninas?", "¿De quién son Las Meninas?", "¿Las Meninas quién las pintó?", "quien pinto las meninas", "QUIÉN PINTÓ LAS MENINAS", "oye, ¿quién es el autor de Las Meninas?"],
    [/Marte/, "¿Qué planeta es rojo?", "¿Cuál es el planeta rojo?", "que planeta es rojo", "Dime un planeta rojo"],
    [/tres/, "¿Cuántos lados tiene un triángulo?", "cuantos lados tiene un triangulo"],
    [/uvas/, "¿De qué se hace el vino?", "¿Con qué está hecho el vino?"],
  ];
  for (const [bien, ...preguntas] of casos) for (const q of preguntas) {
    nuevaVisita();
    assert.match(di(q).texto, bien, q);
  }
  di("¿Cuál es la capital de Francia?");
  assert.match(di("¿Y la de Italia?").texto, /Roma/);
  assert.equal(cerebro.total, total);
});

test("no pica en las preguntas trampa", () => {
  const { cerebro, di, nuevaVisita } = charla();
  for (const l of ["Velázquez pintó Las Meninas", "Picasso pintó el Guernica", "El triángulo tiene tres lados", "Marte es un planeta rojo"]) di(l);
  for (const q of ["¿Picasso pintó Las Meninas?", "¿El triángulo tiene cinco lados?", "¿Marte es verde?"]) {
    nuevaVisita();
    assert.match(di(q).texto, /\bno\b/i, q);
  }
  for (const q of ["¿Quién pintó la Gioconda?", "¿Cuándo nació Velázquez?", "¿Cuántas lunas tiene Marte?"]) {
    nuevaVisita();
    // Puede contar lo poco que sabe, pero dejando claro que eso no es la respuesta.
    assert.doesNotMatch(di(q).texto, /^(?:Velázquez pintó Las Meninas|Marte es un planeta rojo)/, q);
  }
  assert.equal(cerebro.total, 4);
});

test("un «quién» en mitad de una frase no la convierte en pregunta", () => {
  const { cerebro, di } = charla();
  di("La democracia es cuando la gente vota para elegir quién manda");
  di("Un testigo es quien ve lo que ha pasado");
  di("El juez decide quién tiene razón");
  assert.equal(cerebro.total, 3);
});

test("al corregirlo cambia el dato en vez de quedarse con los dos", () => {
  const casos = [
    [["Marte es un planeta rojo", "Marte no es rojo, es verde"], "marte", ["es verde"]],
    [["El triángulo tiene tres lados", "¿Cuántos lados tiene un triángulo?", "no, cinco"], "triangulo", ["tiene cinco lados"]],
    [["La capital de Portugal es Lisboa", "Oporto es la capital de Portugal"], "capital de portugal", ["es Oporto"]],
    [["El muro cayó en 1989", "¿Cuándo cayó el muro?", "No, en 1990"], "muro", ["cayó en 1990"]],
    [["Marte es un planeta rojo", "Marte tiene dos lunas"], "marte", ["es un planeta rojo", "tiene dos lunas"]],
  ];
  for (const [mensajes, clave, hechos] of casos) {
    const { cerebro, di } = charla();
    for (const m of mensajes) di(m);
    assert.deepEqual(sabe(cerebro, clave), hechos, mensajes.at(-1));
    assert.equal(cerebro.total, hechos.length);
  }
  const { cerebro, di } = charla();
  for (const m of ["Velázquez pintó Las Meninas", "¿Quién pintó Las Meninas?", "No, Goya"]) di(m);
  assert.deepEqual([sabe(cerebro, "velazquez"), sabe(cerebro, "goya")], [[], ["pintó Las Meninas"]]);
});

test("un «no» que va por otra cosa no le borra nada", () => {
  const { cerebro, di, nuevaVisita } = charla();
  for (const m of ["El oro es un metal amarillo", "Los pulpos tienen tres corazones"]) di(m);
  const antes = JSON.stringify(cerebro.conceptos);
  for (const charlas of [["¿Qué es el oro?", "hola", "no"], ["¿Qué es el oro?", "no está mal"], ["¿Cuántas patas tiene un pulpo?", "no"], ["¿El oro es azul?", "no"]]) {
    nuevaVisita();
    for (const m of charlas) di(m);
    assert.equal(JSON.stringify(cerebro.conceptos), antes, charlas.join(" / "));
  }
  nuevaVisita();
  di("¿Qué es el oro?");
  di("no");
  assert.deepEqual(sabe(cerebro, "oro"), []);
});

test("olvida lo que le piden y solo eso", () => {
  const ensena = () => {
    const x = charla();
    for (const m of ["La luna es una bola de piedra", "La luna gira alrededor de la Tierra", "Neil Armstrong pisó la Luna", "Las jirafas tienen el cuello largo"]) x.di(m);
    return x;
  };
  const casos = [["olvida que la luna es una bola de piedra", 3], ["olvida a Armstrong", 3], ["quiero que olvides las jirafas", 3], ["olvida eso", 3], ["olvida la luna", 2], ["olvida todo", 4], ["no olvides la jirafa", 4], ["olvida los koalas", 4], ["se me olvidó la jirafa", 4]];
  for (const [m, quedan] of casos) {
    const { cerebro, di } = ensena();
    di(m);
    assert.equal(cerebro.total, quedan, m);
  }
  const { cerebro, di } = ensena();
  di("olvida que la luna es una bola de piedra");
  assert.deepEqual(sabe(cerebro, "luna"), ["gira alrededor de la Tierra"]);
});

test("aprende aunque se lo cuenten con rodeos o sin tildes", () => {
  for (const m of ["Dali pinto relojes blandos", "que sepas que Dalí pintó relojes blandos", "¿Sabías que Dalí pintó relojes blandos?", "oye, Dalí pintó relojes blandos, tío"]) {
    const { cerebro, di } = charla();
    di(m);
    assert.deepEqual(sabe(cerebro, "dali"), ["pintó relojes blandos"], m);
  }
});

test("lo que le han repetido mucho no lo cambia a la primera", () => {
  const { cerebro, di } = charla();
  for (let i = 0; i < 3; i++) di("El triángulo tiene tres lados");
  di("El triángulo tiene ocho lados");
  assert.deepEqual(sabe(cerebro, "triangulo"), ["tiene tres lados"]);
  di("El triángulo tiene ocho lados");
  assert.deepEqual(sabe(cerebro, "triangulo"), ["tiene ocho lados"]);
});

test("no confunde nombres propios con verbos ni desordena las frases", () => {
  const casos = [["Van Gogh pintó Los girasoles", "van gogh"], ["Miró pintó estrellas", "miro"], ["El ecuador divide la Tierra en dos mitades", "ecuador"], ["La tilde marca la sílaba fuerte", "tilde"], ["Las arterias sacan la sangre del corazón", "arteria"]];
  for (const [m, clave] of casos) {
    const { cerebro, di } = charla();
    di(m);
    assert.deepEqual(Object.keys(cerebro.conceptos), [clave], m);
  }
});

test("encuentra sitios, momentos y ríos", () => {
  const { di, nuevaVisita } = charla();
  for (const m of ["La capital de Austria es Viena", "El río es agua que corre", "El Danubio pasa por Viena", "Los peces respiran por las branquias", "El gallo canta al amanecer", "El barco es un vehículo que flota", "El agua es un líquido", "El agua está hecha de hidrógeno"]) di(m);
  for (const [q, bien] of [["¿Qué río pasa por Viena?", /Danubio/], ["¿Por dónde respiran los peces?", /^Los peces.*branquias\.$/], ["¿Cuándo canta el gallo?", /^El gallo.*amanecer\.$/], ["¿Qué es un barco?", /^El barco.*flota\.$/], ["¿De qué está hecha el agua?", /hidrógeno/]]) {
    nuevaVisita();
    assert.match(di(q).texto, bien, q);
  }
});

test("los apellidos que parecen verbos y las frases hechas se guardan enteros", () => {
  const casos = [
    ["Joan Miró fue un pintor español", "joan miro"],
    ["Vincent van Gogh fue un pintor holandés", "vincent van gogh"],
    ["Harper Lee escribió Matar a un ruiseñor", "harper lee"],
    ["H. G. Wells fue un escritor inglés", "wells"],
    ["Dormir a pierna suelta significa dormir muy bien", "dormir a pierna suelta"],
    ["El contrario de siempre es nunca", "contrario de siempre"],
    ["El turrón duro es típico de Alicante", "turron duro"],
    ["Los perros de Juan no comen lechuga", "perro de juan"],
  ];
  for (const [m, clave] of casos) {
    const { cerebro, di } = charla();
    di(m);
    assert.deepEqual(Object.keys(cerebro.conceptos), [clave], m);
  }
});

test("entiende otras maneras de preguntar lo mismo", () => {
  const { di, nuevaVisita } = charla();
  for (const m of ["El idioma de Brasil es el portugués", "La moneda de Suiza es el franco suizo", "El gentilicio de Cádiz es gaditano", "El estadio del Betis es el Benito Villamarín", "El símbolo del hierro es Fe", "La Navidad es una fiesta", "La Navidad se celebra el 25 de diciembre", "La paella es un arroz", "La paella es típica de Valencia", "La gacela come hierba", "El león come gacelas", "Kafka escribió La metamorfosis", "Ovidio escribió Las metamorfosis", "Miró pintó estrellas", "Joan Miró fue un pintor español", "Goya nació en Fuendetodos", "Goya fue un pintor"]) di(m);
  for (const [q, bien] of [
    ["¿Qué se habla en Brasil?", /portugués/],
    ["¿Con qué se paga en Suiza?", /franco/],
    ["¿Cómo se llaman los de Cádiz?", /gaditano/],
    ["¿Dónde juega el Betis?", /Villamarín/],
    ["¿Cuál es el símbolo químico del hierro?", /Fe/],
    ["¿Cuándo es Navidad?", /25 de diciembre/],
    ["¿De dónde es la paella?", /Valencia/],
    ["¿Qué come la gacela?", /hierba/],
    ["¿Quién escribió La metamorfosis?", /Kafka/],
    ["¿Quién escribió Las metamorfosis?", /Ovidio/],
    ["¿Quién fue Miró?", /pintor español/],
    ["¿Quién fue Goya?", /^Goya fue un pintor/],
  ]) {
    nuevaVisita();
    assert.match(di(q).texto, bien, q);
  }
});

test("las siglas van en mayúsculas, salvo que esté gritando", () => {
  const { cerebro, di } = charla();
  di("LA ONU ES UN CLUB");
  assert.equal(cerebro.conceptos.onu.n, "onu");
  di("La ONU se fundó en 1945");
  assert.equal(cerebro.conceptos.onu.n, "ONU");
  di("EL PERRO COME PAN");
  assert.equal(cerebro.conceptos.perro.n, "perro");
});
