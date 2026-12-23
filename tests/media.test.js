import test from "node:test";
import assert from "node:assert/strict";
import { buscarCanciones, buscarVideos, cancion } from "../worker/media.js";

const responde = (dato, status = 200) => async () => new Response(JSON.stringify(dato), { status });

test("los vídeos salen con la clave en cabecera, nunca en la dirección", async () => {
  let pedido;
  const v = await buscarVideos("SECRETA", async (url, o) => {
    pedido = { url: String(url), o };
    return new Response(JSON.stringify({ items: [{ id: { videoId: "dQw4w9WgXcQ" }, snippet: {} }, { id: {} }] }));
  });
  assert.deepEqual(v, [{ id: "dQw4w9WgXcQ" }]);
  assert.doesNotMatch(pedido.url, /SECRETA/);
  await assert.rejects(buscarVideos(""), /YOUTUBE_KEY/);
  await assert.rejects(buscarVideos("x", responde({}, 403)), /403/);
});

test("las canciones se quedan solo con enlaces reproducibles", async () => {
  const bueno = { id: 123, title: "Uno", band_name: "Los Dos", item_url: "https://losdos.bandcamp.com/album/uno?from=x" };
  const lista = await buscarCanciones(responde({ results: [bueno, { id: 4, item_url: "https://x.bandcamp.com/merch/a" }, { id: "a", item_url: "https://x.bandcamp.com/track/a" }, {}] }));
  assert.deepEqual(lista, [{ id: "123", clase: "album", url: "https://losdos.bandcamp.com/album/uno", titulo: "Uno", artista: "Los Dos" }]);
  assert.equal(cancion({ id: 1, item_url: "javascript:alert(1)" }), null);
});
