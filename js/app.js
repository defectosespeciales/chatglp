import { SERVIDOR } from "./config.js";
import { cerebroVacio, rematar, responder } from "./cerebro.js";
import { consultar } from "./enciclopedia.js";
import { FALLOS } from "./frases.js";
import { montarNeuronas } from "./neuronas.js";
import { activarSonidos } from "./sonidos.js";

const $ = (id) => document.getElementById(id);
const chat = $("chat");
const caja = $("message");
const servidor = (new URLSearchParams(location.search).get("local") !== null && location.hostname === "localhost" ? "http://localhost:8787" : SERVIDOR).replace(/\/$/, "");
const cerebroDePrueba = servidor ? null : cerebroVacio();
let contexto = {};
let turno = Promise.resolve();

function bajar() {
  window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
}

/** El texto siempre entra como texto: nada de lo que se escriba puede colar HTML. */
export function globo(clase, texto) {
  const div = document.createElement("div");
  div.className = clase;
  const p = document.createElement("p");
  p.textContent = texto;
  div.append(p);
  chat.append(div);
  bajar();
  return div;
}
const contesta = (texto) => globo("bot-message", texto);

function marco(src, clase, titulo) {
  const f = document.createElement("iframe");
  f.src = src;
  f.className = clase;
  f.title = titulo;
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.allowFullscreen = true;
  return f;
}

function enlace(p, url, texto) {
  if (!/^https:\/\//.test(url)) return;
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  a.textContent = texto;
  p.append(a);
}

function reproducir(p, tipo, media) {
  if (tipo === "video") {
    if (!media || !/^[\w-]{11}$/.test(media.id)) return (p.textContent = FALLOS.video);
    p.append(marco(`https://www.youtube-nocookie.com/embed/${media.id}`, "video", "Vídeo de YouTube"));
  }
  if (tipo === "musica") {
    if (!media || !/^\d+$/.test(media.id) || !/^(album|track)$/.test(media.clase)) return (p.textContent = FALLOS.musica);
    p.append(marco(`https://bandcamp.com/EmbeddedPlayer/${media.clase}=${media.id}/size=large/bgcol=f7f7f7/linkcol=333333/tracklist=false/artwork=small/transparent=true/`, "musica", "Canción de Bandcamp"));
    enlace(p, media.url, [media.titulo, media.artista].filter(Boolean).join(" · ") || "Ver en Bandcamp");
  }
}

function contar(total) {
  $("sesera").textContent = total === 1 ? "Sabe 1 cosa" : `Sabe ${total} cosas`;
}

async function pensar(mensaje) {
  if (cerebroDePrueba) {
    const r = responder(cerebroDePrueba, contexto, mensaje);
    return mirar(cerebroDePrueba, r);
  }
  const r = await fetch(`${servidor}/hablar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mensaje, contexto }),
    signal: AbortSignal.timeout(20000),
  });
  if (r.status === 429) return { texto: FALLOS.prisa, tipo: "texto", contexto };
  if (r.status === 413) return { texto: FALLOS.largo, tipo: "texto", contexto };
  if (!r.ok) throw new Error(r.status);
  const dicho = await r.json();
  return mirar({ ...cerebroVacio(), total: dicho.total }, dicho);
}

/** Si el servidor no ha podido entrar en Wikipedia, se intenta desde aquí. */
function mirar(cerebro, r) {
  if (!r.buscar) return r;
  const total = r.total;
  return consultar(r.buscar).then((h) => ({ ...rematar(cerebro, r, h), ...(cerebroDePrueba ? {} : { total }) }), () => r);
}

function enviar(mensaje) {
  if (!mensaje) return;
  globo("message-sender", mensaje);
  turno = turno.then(async () => {
    const div = contesta("…");
    const p = div.firstChild;
    p.classList.add("pensando");
    neuronas.cavilar(mensaje);
    try {
      // Aunque conteste al instante, que se le vea el esfuerzo.
      const [r] = await Promise.all([pensar(mensaje), new Promise((ya) => setTimeout(ya, 700))]);
      neuronas.mostrar(r.red);
      contexto = r.contexto;
      p.textContent = r.texto;
      if (r.tipo !== "texto") reproducir(p, r.tipo, r.media);
      if (/^https:\/\/es\.wikipedia\.org\//.test(r.fuente?.url)) {
        p.append(document.createElement("br"));
        enlace(p, r.fuente.url, `La parte seria, en Wikipedia: ${r.fuente.titulo}`);
      }
      if (Number.isInteger(r.total)) contar(r.total);
    } catch {
      neuronas.mostrar(null);
      p.textContent = FALLOS.cerebro;
    }
    p.classList.remove("pensando");
    bajar();
    caja.focus();
  });
}

/** El recuadro crece con lo que se escribe. */
function crecer() {
  caja.style.height = "auto";
  caja.style.height = `${caja.scrollHeight}px`;
}
caja.addEventListener("input", crecer);
caja.addEventListener("keydown", (e) => {
  // Intro envía; Mayúsculas+Intro salta de línea.
  if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
  e.preventDefault();
  $("entrada").requestSubmit();
});

$("entrada").addEventListener("submit", (e) => {
  e.preventDefault();
  enviar(caja.value.trim());
  caja.value = "";
  crecer();
});

const neuronas = montarNeuronas(enviar);
activarSonidos(contesta);

if (cerebroDePrueba) contar(0);
else {
  $("sesera").href = `${servidor}/cerebro.json`;
  fetch(servidor + "/").then((r) => r.json()).then((r) => contar(r.total)).catch(() => {});
}
caja.focus();
