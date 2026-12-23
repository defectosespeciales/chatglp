import test from "node:test";
import assert from "node:assert/strict";
import { cerebroVacio, responder } from "../js/cerebro.js";
import { aprender, mirar, CLASES, OCULTAS, pesosVacios, corregirPesos, propagar, rasgos } from "../js/red.js";
import { INTOCABLES } from "../js/red-repaso.js";
import { EXAMEN_FINAL } from "../red/examen.js";

const dados = (s = 7) => () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;

test("la retropropagación aprende de cero", () => {
  const w = pesosVacios();
  const azar = dados();
  for (const p of ["W", "V"]) for (let i = 0; i < w[p].length; i++) w[p][i] = azar() - 0.5;
  const pares = [["uno rojo", 0], ["dos verde", 1], ["tres azul", 2]].map(([t, k]) => [rasgos(t), k]);
  for (let v = 0; v < 200; v++) for (const [x, k] of pares) corregirPesos(w, x, k, 0.3);
  for (const [x, k] of pares) assert.ok(propagar(w, x).o[k] > 0.8);
});

test("acierta la mayoría de frases que nunca ha visto", () => {
  const bien = EXAMEN_FINAL.filter(([c, t]) => mirar(null, t).clase === c).length;
  assert.ok(bien / EXAMEN_FINAL.length >= 0.75, `${bien}/${EXAMEN_FINAL.length}`);
});

test("una corrección se le queda, y no olvida lo demás", () => {
  const frase = "me das más dolor de cabeza que un trombón";
  const red = aprender(null, frase, "insultar", dados());
  assert.ok(red);
  assert.equal(mirar(red, frase).clase, "insultar");
  assert.equal(mirar(JSON.parse(JSON.stringify(red)), frase).clase, "insultar");
  for (const [c, t] of INTOCABLES) assert.equal(mirar(red, t).clase, c, t);
});

test("no se puede estropear a base de correcciones falsas", () => {
  const azar = dados(99);
  let red = null;
  let rechazos = 0;
  const frases = ["hola", "pon música", "¿qué es un perro?", "un perro es un animal", "eres tonto", "gracias", "adiós", "la luna es redonda", "jajaja", "vaya tela"];
  for (let i = 0; i < 200; i++) {
    const nueva = aprender(red, frases[i % frases.length], CLASES[Math.floor(azar() * CLASES.length)], azar);
    if (nueva) red = nueva;
    else rechazos++;
  }
  assert.ok(rechazos > 50);
  for (const [c, t] of INTOCABLES) assert.equal(mirar(red, t).clase, c, t);
  const bien = EXAMEN_FINAL.filter(([c, t]) => mirar(red, t).clase === c).length;
  assert.ok(bien / EXAMEN_FINAL.length >= 0.6, `${bien}/${EXAMEN_FINAL.length}`);
  assert.ok(JSON.stringify(red).length < 200_000);
});

test("se le corrige hablando y rehace la respuesta", () => {
  const azar = dados(11);
  const c = cerebroVacio();
  let ctx = {};
  const di = (m) => {
    const r = responder(c, ctx, m, azar);
    ctx = JSON.parse(JSON.stringify(r.contexto));
    return r;
  };
  di("menudo pelele");
  const r = di("eso era un insulto");
  assert.equal(r.red.clase, "insultar");
  assert.equal(c.red.n, 1);
  assert.ok(ctx.recientes.some((x) => x.startsWith("insultado")));
  assert.equal(di("menudo pelele").red.clase, "insultar");
  di("quiero marcha");
  assert.equal(di("te he pedido música").tipo, "musica");
  assert.equal(r.red.ocultas.length, OCULTAS);
  assert.equal(r.red.salidas.length, CLASES.length);
});

test("los filtros van por delante de la red", () => {
  const c = cerebroVacio();
  assert.equal(responder(c, {}, "quiero suicidarme").red, undefined);
  for (const previo of ["eres un maricón", "los moros son malos"]) {
    responder(c, { previo }, "te estaba enseñando");
    assert.equal(c.red, undefined);
  }
  assert.equal(c.total, 0);
  assert.match(responder(c, { previo: "quiero morirme" }, "era un saludo").texto, /024/);
});

test("un cerebro de antes de tener neuronas, o de otra fábrica, funciona igual", () => {
  const c = cerebroVacio();
  c.red = { base: 1, n: 5, W: { 3: "999" }, V: "9", bh: "", bo: "" };
  assert.equal(responder(c, {}, "hola").red.clase, "saludar");
});
