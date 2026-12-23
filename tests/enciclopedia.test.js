import test from "node:test";
import assert from "node:assert/strict";
import { cerebroVacio, responder, rematar } from "../js/cerebro.js";
import { capitalDe, consultar, definicion, estaVivo, recortar, sinParentesis, vida } from "../js/enciclopedia.js";

/** Una Wikipedia de mentira: contesta por título, sigue redirecciones y busca por palabras. */
function wikipedia(articulos, desvios = {}) {
  const pedido = [];
  const pedir = async (u) => {
    const p = new URL(u).searchParams;
    pedido.push(p.get("titles") || p.get("gsrsearch"));
    const redirects = [];
    const titulos = p.get("titles")
      ? p.get("titles").split("|").map((t) => {
          const x = Object.keys(desvios).find((d) => d.toLowerCase() === t.toLowerCase());
          if (x) redirects.push({ from: t, to: desvios[x] });
          return x ? desvios[x] : t;
        })
      : Object.keys(articulos).filter((t) => p.get("gsrsearch").toLowerCase().split(" ").some((w) => w.length > 3 && t.toLowerCase().includes(w)));
    const pages = titulos.map((t, i) => {
      const title = Object.keys(articulos).find((x) => x.toLowerCase() === t.toLowerCase());
      return title ? { title, index: i, extract: articulos[title], fullurl: `https://es.wikipedia.org/wiki/${encodeURIComponent(title)}` } : { title: t, missing: true };
    });
    return new Response(JSON.stringify({ query: { pages, redirects } }));
  };
  return { pedir, pedido };
}
const ORNI = "El ornitorrinco (Ornithorhynchus anatinus) es una especie de mamífero semiacuático endémico del este de Australia. Pone huevos.";
const MOZART = "Wolfgang Amadeus Mozart (Salzburgo, 27 de enero de 1756-Viena, 5 de diciembre de 1791), fue un compositor y pianista austriaco.";

const medio = () => 0.5; // Sin despistes.

/** Pregunta y, si hace falta, mira. */
async function preguntar(c, frase, pedir) {
  const r = responder(c, {}, frase, medio);
  return r.buscar ? rematar(c, r, await consultar(r.buscar, pedir)) : r;
}

test("lo que no sabe lo mira, lo cuenta refunfuñando, dice de dónde lo saca y se lo queda", async () => {
  const c = cerebroVacio();
  const w = wikipedia({ "Ornithorhynchus anatinus": ORNI }, { ornitorrinco: "Ornithorhynchus anatinus" });
  const r = await preguntar(c, "¿Qué es un ornitorrinco?", w.pedir);
  assert.match(r.texto, /mamífero semiacuático/);
  assert.match(r.texto, /ornitorrinco/i);
  assert.equal(r.fuente.url, "https://es.wikipedia.org/wiki/Ornithorhynchus%20anatinus");
  // La segunda vez ya lo sabe y sigue citando la fuente.
  const otra = responder(c, {}, "¿Qué es un ornitorrinco?", medio);
  assert.equal(otra.buscar, undefined);
  assert.match(otra.texto, /mamífero semiacuático/);
  assert.ok(otra.fuente);
});

test("lo que ya le han enseñado no lo mira", () => {
  const c = cerebroVacio();
  responder(c, {}, "un ornitorrinco es un pato con pelo");
  assert.equal(responder(c, {}, "¿Qué es un ornitorrinco?", medio).buscar, undefined);
});

test("lo que le enseña la gente manda sobre la Wikipedia", async () => {
  const c = cerebroVacio();
  const w = wikipedia({ Ornitorrinco: ORNI });
  await preguntar(c, "¿Qué es un ornitorrinco?", w.pedir);
  responder(c, {}, "un ornitorrinco es un pato con pelo");
  const r = responder(c, {}, "¿Qué es un ornitorrinco?", medio);
  assert.match(r.texto, /pato con pelo/);
  assert.equal(r.fuente, undefined);
});

test("si no encuentra nada, o a quien no conoce nadie, no se inventa ni guarda nada", async () => {
  const c = cerebroVacio();
  const w = wikipedia({ "Juan Pérez": "Juan Pérez (1900-1950) fue un pintor español." });
  const r = await preguntar(c, "¿Quién es Juan Pérez García?", w.pedir);
  assert.doesNotMatch(r.texto, /pintor/);
  assert.equal(r.fuente, undefined);
  assert.ok(!Object.values(c.conceptos).some((x) => x.h?.some((h) => h.w)));
});

test("de la gente viva habla, pero no guarda su ficha", async () => {
  const c = cerebroVacio();
  const vive = "Fulano Zutánez (Cuenca, 3 de mayo de 1970) es un actor español.";
  const r = await preguntar(c, "¿Quién es Fulano Zutánez?", wikipedia({ "Fulano Zutánez": vive }).pedir);
  assert.match(r.texto, /actor español/);
  assert.doesNotMatch(JSON.stringify(c.conceptos), /actor español/);
  assert.equal(estaVivo({ titulo: "Rosalía (cantante)", texto: "Rosalía Vila (1992) es una cantante española." }), true);
  assert.equal(estaVivo({ titulo: "Mozart", texto: MOZART }), false);
});

test("lo que trae la Wikipedia pasa por los mismos filtros", async () => {
  const w = wikipedia({ Cosa: "La cosa es un arma con la que los negros son inferiores a los demás." });
  assert.equal(await consultar({ frase: "Qué es la cosa", termino: "cosa" }, w.pedir), null);
});

test("sobre sí mismo, el que pregunta o el día de hoy no mira", () => {
  for (const q of ["¿Dónde vives?", "¿Quién es mi madre?", "¿Quién ganó ayer?", "¿Cómo te llamas?"]) assert.equal(responder(cerebroVacio(), {}, q).buscar, undefined, q);
});

test("saca nacimientos y muertes del paréntesis", async () => {
  assert.equal(vida({ titulo: "Mozart", texto: MOZART }).nace, "nació el 27 de enero de 1756 en Salzburgo");
  assert.equal(vida({ titulo: "Cleopatra", texto: "Cleopatra (69 a. C.-Alejandría, 30 a. C.) fue una reina." }).muere, "murió en 30 a. C. en Alejandría");
});

test("elige la frase que contesta en el artículo de lo preguntado", async () => {
  const w = wikipedia({
    Paracaídas: "Un paracaídas es un artefacto para frenar caídas. El primer paracaídas fue inventado en 1783 por Louis-Sébastien Lenormand.",
    "Franz Reichelt": "Franz Reichelt fue un sastre. Diseñó un paracaídas.",
  });
  const h = await consultar({ frase: "Quién inventó el paracaídas", tipo: "persona", quiere: ["invent", "paracaid"] }, w.pedir);
  assert.match(h.frase, /Lenormand/);
});

test("encuentra la capital de un sitio, y no la de otro", () => {
  assert.equal(capitalDe({ titulo: "Senegal", texto: "Dakar, la capital de Senegal, se ubica en el oeste." }), "Dakar");
  assert.equal(capitalDe({ titulo: "Mongolia", texto: "Es un país. La capital de Mongolia es Ulán Bator, donde vive medio país." }), "Ulán Bator");
  assert.equal(capitalDe({ titulo: "China", texto: "China es un país de Asia con capital en Pekín." }), "Pekín");
  assert.equal(capitalDe({ titulo: "Nepal", texto: "Pokhara, capital de Gandaki, es bonita. Fin de la historia." }), null);
});

test("recorta sin dejar la frase coja", () => {
  assert.equal(sinParentesis("El botijo (del latín (tardío) butticula) es un cacharro."), "El botijo es un cacharro.");
  assert.doesNotMatch(recortar("Fue un faraón del Antiguo Egipto, último monarca de su familia, que gobernó durante muchísimos años entre 1333 y 1323 y luego se murió", 110), /entre 1333$/);
  assert.equal(definicion({ titulo: "Cuark", texto: "Los cuarks son los fermiones elementales que forman la materia." }).sujeto.nucleo, "cuarks");
});

test("si la Wikipedia falla, avisa a quien la llama", async () => {
  await assert.rejects(consultar({ frase: "Qué es un ñu", termino: "ñu" }, async () => new Response("", { status: 429 })));
});
