// El servidor de ChatGLP: guarda un único cerebro en JSON para todo el mundo.
//
// Vive en un Durable Object, que atiende los mensajes de uno en uno. Así dos personas
// enseñándole cosas a la vez no se pisan, y lo aprendido se puede usar al instante.
import { DurableObject } from "cloudflare:workers";
import { cerebroVacio, rematar, responder } from "../js/cerebro.js";
import { consultar } from "../js/enciclopedia.js";
import { buscarCanciones, buscarVideos } from "./media.js";

const TROZO = 100_000;
const LARGO = 200_000; // Unas cien páginas. No es para quien escribe, es para que nadie tumbe el servidor.
const POR_MINUTO = 40;
const CONSULTAS_POR_MINUTO = 60; // Entre todo el mundo, para no abusar de Wikipedia.
const CADUCA = 24 * 60 * 60 * 1000;

/** Lo consultado se queda un día en la caché de Cloudflare. Si Wikipedia pide calma, se espera un poco y se prueba otra vez. */
async function pedirWikipedia(url, o) {
  const pedir = () => fetch(url, { ...o, headers: { "User-Agent": "ChatGLP/2.0", Accept: "application/json" }, cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 86400, "300-599": 0 } } });
  const r = await pedir();
  const espera = Number(r.headers.get("retry-after")) || 1;
  if (r.status !== 429 || espera > 3) return r;
  await new Promise((ok) => setTimeout(ok, espera * 1000));
  return pedir();
}

export class Cerebro extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.visitas = new Map();
    this.fallo = {}; // Último tropiezo de cada búsqueda, para saber qué pasa sin abrir los registros.
    this.reserva = { musica: { lista: [], hasta: 0 }, video: { lista: [], hasta: 0 } };
    ctx.blockConcurrencyWhile(() => this.cargar());
  }

  async cargar() {
    const n = (await this.ctx.storage.get("trozos")) || 0;
    const claves = Array.from({ length: n }, (_, i) => `t${i}`);
    const partes = n ? await this.ctx.storage.get(claves) : new Map();
    this.guardado = claves.map((k) => partes.get(k));
    this.cerebro = n ? JSON.parse(this.guardado.join("")) : cerebroVacio();
  }

  async guardar() {
    const json = JSON.stringify(this.cerebro);
    const trozos = [];
    for (let i = 0; i < json.length; i += TROZO) trozos.push(json.slice(i, i + TROZO));
    const cambios = { trozos: trozos.length };
    trozos.forEach((t, i) => t !== this.guardado[i] && (cambios[`t${i}`] = t));
    await this.ctx.storage.put(cambios);
    this.guardado = trozos;
  }

  demasiado(ip) {
    const minuto = Math.floor(Date.now() / 60000);
    if (this.minuto !== minuto) {
      this.minuto = minuto;
      this.visitas.clear();
    }
    const n = (this.visitas.get(ip) || 0) + 1;
    this.visitas.set(ip, n);
    return n > POR_MINUTO;
  }

  async hablar(mensaje, contexto, ip) {
    if (this.demasiado(ip)) return { error: "prisa" };
    let respuesta = responder(this.cerebro, contexto, mensaje);
    if (respuesta.buscar) respuesta = await this.mirar(respuesta);
    const { cambiado, ...r } = respuesta;
    if (cambiado) {
      try {
        await this.guardar();
      } catch (e) {
        await this.cargar(); // Que no presuma de saber algo que no ha podido guardar.
        throw e;
      }
    }
    if (r.tipo === "musica" || r.tipo === "video") r.media = await this.sacar(r.tipo);
    return r;
  }

  /** No lo sabía: lo mira en Wikipedia. Si no puede entrar, contesta lo que iba a contestar. */
  async mirar(respuesta) {
    const { buscar, ...sinMirar } = respuesta;
    const minuto = Math.floor(Date.now() / 60000);
    if (this.consultas?.minuto !== minuto) this.consultas = { minuto, n: 0 };
    if (++this.consultas.n > CONSULTAS_POR_MINUTO) return sinMirar;
    try {
      const hallazgo = await consultar(buscar, pedirWikipedia);
      delete this.fallo.wikipedia;
      return rematar(this.cerebro, respuesta, hallazgo);
    } catch (e) {
      console.error("wikipedia", e.message);
      this.fallo.wikipedia = e.message;
      return respuesta; // Va con `buscar` dentro: que lo intente el navegador de quien pregunta.
    }
  }

  /** Cada búsqueda llena una reserva, para no gastar una petición por canción. */
  async sacar(tipo) {
    const r = this.reserva[tipo];
    if (!r.lista.length || Date.now() > r.hasta) {
      try {
        r.lista = tipo === "video" ? await buscarVideos(this.env.YOUTUBE_KEY) : await buscarCanciones();
        r.hasta = Date.now() + CADUCA;
        delete this.fallo[tipo];
      } catch (e) {
        console.error(tipo, e.message);
        this.fallo[tipo] = e.message;
        return null;
      }
    }
    return r.lista.splice(Math.floor(Math.random() * r.lista.length), 1)[0] || null;
  }

  volcar() {
    return JSON.stringify(this.cerebro, null, 1);
  }
  resumen() {
    return { total: this.cerebro.total, claveYoutube: Boolean(this.env.YOUTUBE_KEY), fallos: this.fallo };
  }
}

export default {
  async fetch(peticion, env) {
    const url = new URL(peticion.url);
    const origen = peticion.headers.get("Origin");
    const permitido = env.ORIGENES.split(",").map((o) => o.trim()).includes(origen);
    const cabeceras = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", Vary: "Origin" };
    if (permitido) cabeceras["Access-Control-Allow-Origin"] = origen;
    const json = (dato, status = 200) => new Response(typeof dato === "string" ? dato : JSON.stringify(dato), { status, headers: cabeceras });

    if (peticion.method === "OPTIONS")
      return new Response(null, {
        status: 204,
        headers: { ...cabeceras, "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" },
      });

    const cerebro = env.CEREBRO.getByName("comun");
    try {
      if (peticion.method === "GET" && url.pathname === "/cerebro.json") return json(await cerebro.volcar());
      if (peticion.method === "GET" && url.pathname === "/") return json(await cerebro.resumen());
      if (peticion.method === "POST" && url.pathname === "/hablar") {
        if (!permitido) return json({ error: "origen" }, 403);
        const cuerpo = await peticion.text();
        if (cuerpo.length > LARGO) return json({ error: "largo" }, 413);
        let dato;
        try {
          dato = JSON.parse(cuerpo);
        } catch {
          return json({ error: "json" }, 400);
        }
        if (typeof dato?.mensaje !== "string") return json({ error: "mensaje" }, 400);
        const r = await cerebro.hablar(dato.mensaje, dato.contexto, peticion.headers.get("CF-Connecting-IP") || "?");
        return json(r, r.error ? 429 : 200);
      }
      return json({ error: "ruta" }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: "cerebro" }, 503);
    }
  },
};
