// Lo que hace ChatGLP cuando nadie le hace caso.
const ABURRIMIENTO = [
  { id: "burp", espera: 120_000, texto: "Burp... Con ese comen tres niños pobres." },
  { id: "yawn", espera: 300_000, texto: "(´O`) ... tío, me aburres." },
];

export function activarSonidos(contesta) {
  const audios = new Map();
  let relojes = [];

  function sonar({ id, texto }) {
    if (!audios.has(id)) audios.set(id, new Audio(`sfx/${id}.mp3`));
    audios.get(id).play().catch(() => {}); // Sin un clic previo, el navegador no deja sonar nada.
    setTimeout(() => contesta(texto), 3000);
  }
  function reiniciar() {
    relojes.forEach(clearTimeout);
    relojes = ABURRIMIENTO.map((s) => setTimeout(sonar, s.espera, s));
  }
  for (const e of ["mousemove", "keydown", "touchstart"]) document.addEventListener(e, reiniciar, { passive: true });
  reiniciar();
}
