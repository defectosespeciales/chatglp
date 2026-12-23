// Frases que la red NO ve al entrenarse. Sirven para saber si entiende o solo memoriza.
export const EXAMEN = `
ensenar|una bicicleta es un cacharro con dos ruedas
ensenar|los murciélagos duermen boca abajo
ensenar|pues que sepas que el hielo es agua congelada
ensenar|el café me lo tomo solo y es una bebida amarga
ensenar|las abejas hacen miel
ensenar|un martillo vale para clavar clavos
ensenar|mira, un paraguas te tapa cuando llueve
ensenar|la paella lleva arroz
preguntar|oye, ¿un paraguas qué es?
preguntar|cuéntame lo que sepas del hielo
preguntar|¿las abejas pican?
preguntar|a ver, listillo, qué es una bicicleta
preguntar|tienes idea de lo que es un martillo
preguntar|y los murciélagos dónde viven
preguntar|¿te acuerdas de lo que era el café?
insultar|tienes el cerebro de un mosquito
insultar|eres más corto que las mangas de un chaleco
insultar|menuda birria de robot
insultar|pero qué zopenco
insultar|anda, vete por ahí, pelmazo
insultar|no vales ni para estar escondido
insultar|vaya ceporro estás tú hecho
saludar|qué pasa, chaval
saludar|buenas tardes, caballero
saludar|holi
saludar|ya estoy de vuelta
saludar|hola otra vez, ¿cómo andas?
despedirse|bueno, me marcho ya
despedirse|venga, hasta el lunes
despedirse|me voy a sobar
despedirse|te tengo que dejar
agradecer|gracias, hombre, muy majo
agradecer|te lo agradezco mucho
agradecer|muchísimas gracias
piropear|eres un fenómeno
piropear|cómo molas
piropear|qué listo te estás volviendo
piropear|me caes de maravilla
reir|jajajajajaja
reir|me parto la caja contigo
reir|juas juas
reir|qué risa me das
negar|no, hombre, no, eso no es así
negar|te lo acabas de inventar
negar|qué va, qué va
negar|estás muy equivocado
negar|menuda mentira
asentir|sí, sí, eso es
asentir|pues tienes razón
asentir|correcto, muy bien
asentir|claro, hombre
musica|me apetece bailar un rato
musica|anda, pon algo de flamenco
musica|que suene la música
musica|ponme una cancioncilla
musica|quiero oír un tema marchoso
video|ponme algo que se pueda ver
video|a ver, enséñame algún vídeo gracioso
video|quiero ver una película
video|busca algo en youtube
inventar|suelta alguna de tus burradas
inventar|venga, dime una frase
inventar|cuéntame alguna historia tuya
inventar|di una tontería de las tuyas
disculparse|perdona, me he pasado un poco
disculparse|no te lo tomes a mal, era broma
disculparse|lo siento, no volverá a pasar
charlar|estoy hasta arriba de trabajo
charlar|ayer cené pizza con mis primos
charlar|me gusta mucho el chocolate
charlar|tengo un sueño que me caigo
charlar|soy electricista
charlar|qué frío hace hoy
`.trim().split("\n").map((l) => l.split("|"));

// Segunda tanda, escrita después de fijar los ejemplos: es la nota que vale.
export const EXAMEN_FINAL = `
ensenar|el termómetro marca los grados que hace
ensenar|un pulpo tiene ocho brazos
ensenar|escucha, la sal viene del agua del mar
ensenar|las zapatillas son para los pies
ensenar|el hierro pesa un montón
ensenar|una farola alumbra la calle
preguntar|¿me explicas lo que es un pulpo?
preguntar|oye y la sal de dónde sale
preguntar|¿un termómetro para qué vale?
preguntar|dime todo lo que sepas sobre zapatillas
preguntar|¿pesa mucho el hierro?
preguntar|qué demonios es una farola
insultar|tienes menos cerebro que una piedra
insultar|qué bruto eres, madre mía
insultar|menudo pelele
insultar|a callar, soplagaitas
insultar|no tienes remedio, alelado
insultar|eres más feo que pegar a un padre
saludar|muy buenas tardes tenga usted
saludar|hombre, hola
saludar|qué pasa, colegui
saludar|buenas, aquí ando otra vez
despedirse|me tengo que marchar
despedirse|chao, pescao
despedirse|hala, hasta otro día
despedirse|me retiro a mis aposentos
agradecer|gracias, campeón
agradecer|te doy las gracias
agradecer|pues muy agradecido, oye
piropear|eres la caña
piropear|qué salao eres
piropear|te estoy cogiendo cariño
piropear|hablas fenomenal
reir|jajaja no puedo más
reir|me estoy partiendo
reir|qué gracioso, jaja
negar|eso no es cierto, hombre
negar|pero qué te has inventado
negar|que no, que estás confundido
negar|no das una, eso no era así
asentir|efectivamente, así es
asentir|sí, hombre, sí
asentir|exactamente eso
asentir|muy bien, lo has cogido
musica|me pones una cancioncita, anda
musica|quiero marcha
musica|ponme un poco de jazz
musica|venga, a cantar
video|quiero ver vídeos
video|ponme uno de youtube
video|enséñame una peli buena
video|saca algo para ver un rato
inventar|dime alguna chorrada
inventar|háblame, di lo que quieras
inventar|invéntate una historia
inventar|suéltame una frase de las buenas
disculparse|venga, perdona, no te mosquees
disculparse|siento lo de antes
disculparse|era una broma, hombre
charlar|hoy me han puesto una multa
charlar|mi hermano se ha comprado una moto
charlar|estoy muerto de sueño
charlar|me encantan los macarrones
charlar|soy panadera en un pueblo
charlar|menudo atasco esta mañana
`.trim().split("\n").map((l) => l.split("|"));
