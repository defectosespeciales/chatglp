import test from "node:test";
import assert from "node:assert/strict";
import { cerebroVacio, responder, rematar } from "../js/cerebro.js";
import { deQueVa, elDato, enCristiano, esSerio, sacarFecha, sacarQuien } from "../js/idas.js";
import { desvariar } from "../js/habla.js";

const LECCIONES = ["la bombilla da luz por la noche", "el sol da calor a la gente", "la luz es una cosa muy rápida", "el cable es de metal", "el metal es un material duro", "la noche es para dormir la siesta", "el calor es bueno para los huesos", "la gente es muy rara", "el gato duerme por la noche", "la siesta es una cosa muy seria"];
function enseñado() {
  const c = cerebroVacio();
  for (const l of LECCIONES) responder(c, {}, l);
  return c;
}

test("saca la fecha sin torcerla", () => {
  assert.equal(sacarFecha("La pólvora fue inventada en China, aproximadamente en el siglo IX de nuestra era").texto, "en el siglo IX");
  assert.equal(sacarFecha("Ambos fundaron el 4 de septiembre de 1998 la compañía").texto, "el 4 de septiembre de 1998");
  assert.equal(sacarFecha("Cayó en la noche del jueves 9 al viernes 10 de noviembre de 1989, 28 años después").texto, "en noviembre de 1989");
  assert.equal(sacarFecha("Desarrollada alrededor del año 1885").texto, "alrededor de 1885");
  assert.equal(sacarFecha("Hasta la invención de la pila en el siglo XVIII no se tenía una fuente viable").hasta, "el siglo XVIII");
  for (const f of ["Fue una guerra librada entre los años 1618 y 1648", "El inventor alemán nacido en 1785", "Mide 1500 metros", "Se conoce desde 1200"]) assert.equal(sacarFecha(f), null, f);
});

test("saca quién lo hizo, y si no está claro se calla", () => {
  assert.equal(sacarQuien("El primer paracaídas práctico fue inventado en 1783 por Louis-Sébastien Lenormand", "Quién inventó el paracaídas"), "Louis-Sébastien Lenormand");
  assert.equal(sacarQuien("La Regenta es la primera novela de Leopoldo Alas, Clarín, publicada en 1884", "Quién escribió La Regenta"), "Leopoldo Alas");
  assert.equal(sacarQuien("El invento llegó tarde a España", "Quién inventó la fregona"), null);
});

test("el dato va pelado, o la frase entera si no contesta justo a eso", () => {
  const busca = { frase: "Cuándo se inventó la bicicleta", tipo: "fecha", quiere: ["invent", "biciclet"] };
  assert.equal(elDato({ frase: "La bicicleta se inventó en 1817" }, busca), "eso fue en 1817");
  const otra = "La bicicleta ha cambiado poco desde la cadena, desarrollada en 1885";
  assert.equal(elDato({ frase: otra }, busca), otra);
  assert.match(enCristiano("El mechero es un reactor químico portátil usado para generar una llama"), /de bolsillo que vale para/);
});

test("reconoce el tema sin liarse con los apellidos", () => {
  assert.ok(deQueVa({ frase: "x", asunto: "La electricidad es un fenómeno." }, { frase: "Cuándo se inventó la electricidad", tipo: "fecha" }).includes("bombilla"));
  const lola = deQueVa({ sujeto: {}, predicado: "fue una bailaora y cantante española" }, { frase: "Quién fue Lola Flores", termino: "Lola Flores" });
  assert.ok(lola.includes("canción") && !lola.includes("árbol") && !lola.includes("lola"));
});

test("desvaría sobre lo que le han preguntado, con palabras que ha oído", () => {
  const c = enseñado();
  const salen = new Set();
  for (let i = 0; i < 60; i++) salen.add(desvariar(c, Math.random, ["luz", "bombilla", "sol"]));
  const suyas = [...salen].filter(Boolean);
  assert.ok(suyas.length > 5);
  assert.ok(suyas.filter((f) => /luz|bombilla|sol/.test(f)).length > suyas.length / 2);
});

test("con muertes y desgracias da el dato y se calla", () => {
  assert.ok(esSerio("la bomba atómica") && esSerio("un terremoto") && !esSerio("el mechero"));
  const c = enseñado();
  const buscar = { frase: "Cuándo fue el terremoto de Lisboa", tipo: "fecha", quiere: ["terremot", "lisbo"] };
  const h = { titulo: "Terremoto de Lisboa", url: "https://es.wikipedia.org/wiki/x", frase: "El terremoto de Lisboa tuvo lugar el 1 de noviembre de 1755", asunto: "", guardar: false };
  for (let i = 0; i < 30; i++) {
    const r = rematar(c, { contexto: {}, texto: "", buscar }, h);
    for (const w of ["bombilla", "siesta,", "gato", "cable"]) assert.ok(!r.texto.includes(w), r.texto);
  }
});
