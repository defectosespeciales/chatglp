// Canciones de Bandcamp y vídeos de YouTube al azar.

const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];

const PALABRAS =
  "botijo tractor verbena paella gallina feria carnaval cabra bocadillo pueblo camping karaoke bricolaje ovni mago pesca petanca acordeon castañuelas tortilla furgoneta fontanero jubilados playa boda gato loro patinete croquetas excavadora zarzuela gazpacho burro teleclub futbolin churros romeria ventrilocuo peluqueria ascensor submarino chirigota sardinas siesta mudanza orquesta trompeta dinosaurio barbacoa".split(" ");

const GENEROS =
  "rock electronic pop folk punk metal jazz experimental ambient funk soul reggae latin world blues country acoustic alternative".split(" ");

/** Devuelve hasta 50 vídeos que se pueden incrustar. Gasta una de las 100 búsquedas diarias. */
export async function buscarVideos(clave, pedir = fetch) {
  if (!clave) throw new Error("Falta el secreto YOUTUBE_KEY");
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.search = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    safeSearch: "moderate",
    relevanceLanguage: "es",
    regionCode: "ES",
    maxResults: "50",
    q: azar(PALABRAS),
  });
  const r = await pedir(url, { headers: { "X-Goog-Api-Key": clave }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`YouTube ha contestado ${r.status}`);
  const { items = [] } = await r.json();
  return items
    .filter((v) => /^[\w-]{11}$/.test(v.id?.videoId || "") && v.snippet?.liveBroadcastContent !== "upcoming")
    .map((v) => ({ id: v.id.videoId }));
}

/** Bandcamp no tiene una vía oficial para esto: se usa la misma consulta que hace su página "Discover". */
export async function buscarCanciones(pedir = fetch) {
  const r = await pedir("https://bandcamp.com/api/discover/1/discover_web", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "ChatGLP/2.0" },
    body: JSON.stringify({
      category_id: 0,
      tag_norm_names: [azar(GENEROS)],
      geoname_id: 0,
      time_facet_id: null,
      slice: "rand",
      cursor: "*",
      size: 40,
      include_result_types: ["a", "s"],
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`Bandcamp ha contestado ${r.status}`);
  const { results = [] } = await r.json();
  return results.map(cancion).filter(Boolean);
}

export function cancion(x) {
  let url;
  try {
    url = new URL(x.item_url ?? x.itemUrl);
  } catch {
    return null;
  }
  const clase = url.pathname.match(/^\/(album|track)\//)?.[1];
  const id = String(x.id ?? x.item_id ?? x.itemId ?? "");
  if (!clase || !/^\d+$/.test(id) || url.protocol !== "https:") return null;
  return {
    id,
    clase,
    url: url.origin + url.pathname,
    titulo: String(x.title ?? "").slice(0, 120),
    artista: String(x.album_artist ?? x.albumArtist ?? x.band_name ?? x.bandName ?? "").slice(0, 120),
  };
}
