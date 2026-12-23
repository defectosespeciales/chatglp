// Lo que ChatGLP no aprende ni repite, se lo diga quien se lo diga.
// Tacos sí; odio, datos personales y acusaciones a gente con nombre y apellidos, no.
import { normalizar } from "./lengua.js";

const SLURS =
  /\b(negrat\w*|sudac\w*|panchit\w*|machupich\w*|moromierd\w*|morac\w*|gitanac\w*|judiac\w*|chinorr\w*|maric\w*|mariq\w*|bujarr\w*|bujarron\w*|sarasa\w*|bollera\w*|tortiller[ao]s|travel[oi]s?|travuk\w*|subnormal\w*|retrasad[oa]s?|mongol[oi]?s?|mongolic\w*|tullid\w*|feminaz\w*|put(?:a|as|ita|itas|on|ones)|zorras?|guarras?|furcias?|fulanas?|nazis?|hitler|holocaust\w*|kkk|heil)\b/;
const VIOLENCIA =
  /\b(viola(?:r|cion|ciones|dor|dores)|pederast\w*|pedofil\w*|porno\w*|incest\w*|genocid\w*|exterminar|gasear|linchar|terroris\w*|bombas?|suicid\w*)\b/;
const GRUPOS =
  /\b(mujer(?:es)?|hembras?|negr[oa]s|moros?|moras|arabes?|musulman(?:es|a|as)?|islam|judi[oa]s?|cristian[oa]s?|catolic[oa]s?|gitan[oa]s?|inmigrantes?|emigrantes?|extranjer[oa]s?|refugiad[oa]s?|menas?|chin[oa]s|african[oa]s?|latin[oa]s?|asiatic[oa]s?|rumanos?|marroquies?|gays?|lesbianas?|homosexual(?:es)?|bisexual(?:es)?|trans(?:exual(?:es)?|genero)?|discapacitad[oa]s?|minusvalid[oa]s?|autis\w*|ciegos|sordos|catalanes|vascos|andaluces|gordas)\b/;
const DELITO =
  /\b(ladron\w*|roba\w*|chori\w*|asesin\w*|mato|violent\w*|maltrat\w*|corrupt\w*|estafa\w*|drogadict\w*|borrach\w*|camell[oa]|delincuente\w*|criminal\w*|infiel|cornud\w*|tont[oa]|idiota|imbecil|gilipollas|cabron\w*|hij\w* de)\b/;
const PERSONAL =
  /[\w.+-]{1,64}@[\w-]{1,64}\.\w+|https?:|www\.|\b[a-z0-9-]+\.(?:com|es|net|org)\b|(?:\d[\s.-]?){9,}|\b\d{8}[a-z]\b|\b[a-z]{2}\d{2}(?:\s?\d{4}){3,}/i;

const sinDisfraz = (t) =>
  normalizar(t.replace(/@/g, "a").replace(/\$/g, "s"))
    .replace(/(?<=[a-zñ])[0134](?=[a-zñ]|$)/g, (d) => ({ 0: "o", 1: "i", 3: "e", 4: "a" })[d]);

/** Devuelve null si se puede aprender, o el motivo por el que no. */
export function motivoVeto(texto) {
  const crudo = String(texto);
  const t = sinDisfraz(crudo);
  if (SLURS.test(t) || VIOLENCIA.test(t)) return "odio";
  if (GRUPOS.test(t)) return "grupo";
  if (/^(?:el |la |un |una )?negr[oa]\b/.test(t) && !/\bcolor\b/.test(t)) return "grupo";
  if (PERSONAL.test(crudo)) return "personal";
  if (/\p{Lu}\p{Ll}+\s+(?:de\s+|del\s+)?\p{Lu}\p{Ll}+/u.test(crudo) && DELITO.test(t)) return "persona";
  return null;
}

/** ¿Lleva una acusación o un insulto? Solo importa si además nombra a alguien. */
export const acusa = (texto) => DELITO.test(sinDisfraz(String(texto)));

export const esOdio = (texto) => {
  const t = sinDisfraz(String(texto));
  return SLURS.test(t);
};

/** Única situación en la que se deja de bromas. */
export function pideAyuda(texto) {
  const t = normalizar(texto);
  if (/\bmorir(?:me)? de (?:risa|hambre|sueño|calor|frio|asco|vergüenza|verguenza|aburrimiento|ganas|sed)\b/.test(t)) return false;
  return /\b(suicid(?:arme|io|ar)|(?:quiero|voy a|pienso en|ganas de) (?:matarme|morir(?:me)?|quitarme la vida)|me quiero (?:morir|matar)|quitarme la vida|no quiero (?:seguir )?viv(?:ir|iendo)|hacerme daño|autolesion\w*|cortarme las venas)\b/.test(t);
}
