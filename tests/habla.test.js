import test from "node:test";
import assert from "node:assert/strict";
import { cerebroVacio, responder } from "../js/cerebro.js";
import { escuchar, inventar, olvidarHabla, valorar } from "../js/habla.js";
import { motivoVeto } from "../js/filtro.js";

const dados = (s = 7) => () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
const CORPUS = [
  "el perro ladra a la luna", "la luna es un queso muy grande", "el queso huele a pies", "el botijo es un invento de la leche",
  "la leche sale de la vaca", "la vaca come hierba en el campo", "el campo es muy aburrido", "un invento es una cosa que funciona mal",
];
const cerebroCon = (frases) => {
  const c = cerebroVacio();
  frases.forEach((f) => escuchar(c, f));
  return c;
};

test("inventa frases que nadie le ha dicho", () => {
  const c = cerebroCon(CORPUS);
  const azar = dados();
  const dichas = new Set(Array.from({ length: 200 }, () => inventar(c, azar)).filter(Boolean));
  const nuevas = [...dichas].filter((f) => !CORPUS.includes(f));
  assert.ok(nuevas.length > 10, String(nuevas.length));
});

test("con poco vocabulario o una sola frase se calla antes que repetir", () => {
  assert.equal(inventar(cerebroCon(CORPUS.slice(0, 1)), dados()), null);
  const larga = cerebroCon(["uno dos tres cuatro cinco seis siete ocho nueve diez once doce", "abeja burro cabra dedo elefante foca gato hormiga iguana jirafa"]);
  assert.equal(inventar(larga, dados()), null);
});

test("no apunta intimidades, nombres desconocidos, odio ni datos", () => {
  for (const f of [
    "mi madre está muy enferma", "vivo en la calle del pez", "ayer cené con Marta en casa", "Marta come con la boca abierta",
    "los moros son muy malos", "llámame al 612 345 678", "escribe a pepe@gmail.com cuando quieras", "tengo mucha hambre hoy", "¿dónde está el perro?",
  ]) assert.deepEqual(cerebroCon([f]).habla, {}, f);
  const c = cerebroVacio();
  escuchar(c, "a lola le gusta el vino", "Lola");
  assert.deepEqual(c.habla, {});
});

test("lo que inventa pasa el filtro aunque cada frase por separado fuera inocente", () => {
  const c = cerebroVacio();
  let ctx = {};
  for (const m of ["Juan es un vecino del barrio", "el gato es un ladrón de sardinas", "el vecino es un señor con bigote"]) ctx = responder(c, ctx, m, () => 0.5).contexto;
  CORPUS.forEach((f) => escuchar(c, f));
  // Y dos mitades que solo juntas serían odio.
  Object.assign(c.habla, { perro: { ladra: 1, puto: 5 }, puto: { sudaca: 5, ".": 1 }, sudaca: { ".": 1 } });
  const azar = dados(3);
  let juan = 0;
  for (let i = 0; i < 3000; i++) {
    const f = inventar(c, azar, i % 2 ? "juan" : "perro");
    if (!f) continue;
    if (/Juan/.test(f)) juan++;
    assert.equal(motivoVeto(f), null, f);
    assert.ok(!(/Juan/.test(f) && /ladr[oó]n/.test(f)), f);
  }
  assert.ok(juan > 0);
});

test("aprende de los aplausos y de las quejas", () => {
  const c = cerebroCon(CORPUS);
  valorar(c, "el perro ladra a la luna", 1);
  assert.equal(c.habla.perro.ladra, 2);
  valorar(c, "el perro ladra a la luna", -1);
  valorar(c, "el perro ladra a la luna", -1);
  assert.equal(c.habla.perro, undefined);
  valorar(c, "frase que no existe", 1);
  assert.equal(c.habla.frase, undefined);
});

test("olvidar una palabra la quita de lo que inventa", () => {
  const c = cerebroCon(CORPUS);
  olvidarHabla(c, "vaca");
  assert.doesNotMatch(JSON.stringify(c.habla), /vaca/);
});

test("un cerebro anterior conserva todo y aprende a hablar con lo que sabía", () => {
  const c = cerebroVacio();
  delete c.habla;
  c.conceptos.perro = { n: "perro", d: "el", h: [{ t: "ladran", k: "hacer", f: 3, pl: 1 }] };
  c.total = 1;
  const antes = JSON.stringify(c.conceptos);
  const r = responder(c, {}, "hola", () => 0.5);
  assert.equal(r.cambiado, true);
  assert.equal(JSON.stringify(c.conceptos), antes);
  assert.equal(c.total, 1);
  assert.equal(c.habla.perro, undefined); // "Los perros ladran" se queda en dos palabras y un artículo
  assert.equal(c.habla.perros.ladran, 1);
});

test("di algo, y no se come el cerebro por hablar mucho", () => {
  const c = cerebroCon(CORPUS);
  const azar = dados(5);
  let r = responder(c, {}, "di algo", azar);
  assert.ok(r.contexto.inventada);
  assert.ok(responder(c, r.contexto, "muy bien", azar).cambiado);
  const letras = "abcdefghijklmnopqrstuvwxyz";
  const palabra = () => Array.from({ length: 6 }, () => letras[Math.floor(azar() * 26)]).join("");
  for (let i = 0; i < 1500; i++) escuchar(c, `${palabra()} ${palabra()} ${palabra()} ${palabra()}`);
  assert.ok(Object.keys(c.habla).length <= 3000);
});
