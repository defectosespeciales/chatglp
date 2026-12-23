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

// Tercera tanda, para comparar tamaños de red con frases que ningún entrenamiento ha visto.
export const EXAMEN_TAMANOS = `
ensenar|un submarino navega por debajo del agua
ensenar|envidia es cuando quieres lo que tienen los demás
ensenar|el alcalde manda en el pueblo
ensenar|siete menos dos son cinco
ensenar|los volcanes echan fuego y piedras
ensenar|memoriza esto, París es la capital de Francia
ensenar|una brújula señala siempre el norte
ensenar|el pan se hace con harina y agua
ensenar|las tortugas llevan su casa a cuestas
ensenar|que lo sepas, el cristal se rompe con facilidad
preguntar|oye, ¿y un submarino qué hace?
preguntar|qué entiendes tú por envidia
preguntar|nueve por nueve cuánto da
preguntar|¿quién manda en el pueblo?
preguntar|me gustaría saber qué es un volcán
preguntar|¿las tortugas son rápidas?
preguntar|a ver si te sabes la capital de Francia
preguntar|y tú cuántos años dices que tienes
preguntar|¿con qué se hace el pan?
preguntar|repíteme lo que era una brújula
insultar|qué cortito eres, hijo mío
insultar|tienes la gracia en el trasero
insultar|eres un trozo de chatarra
insultar|vaya lumbrera estás hecho
insultar|no hay por dónde cogerte, mostrenco
insultar|menudo tarado me ha tocado
insultar|piérdete, gusano
insultar|tu inteligencia cabe en un dedal
insultar|eres más pesado que una vaca en brazos
insultar|das asco, payasete
saludar|buenas, máquina
saludar|hola, cariño, ya he llegado
saludar|eo, ¿estás despierto?
saludar|qué tal te trata la vida
saludar|buenos días por la mañana
saludar|hey, cuánto tiempo sin verte
saludar|muy buenas, vecino
saludar|qué pasa, tronco
saludar|aquí estamos de nuevo
saludar|hola, ¿qué te cuentas?
despedirse|bueno, me piro, vampiro
despedirse|hasta la próxima
despedirse|ya es tarde, me voy a acostar
despedirse|nos vemos el domingo
despedirse|te abandono, que me esperan
despedirse|adiós, muñeco
despedirse|venga, a otra cosa, hasta luego
despedirse|me voy pitando
despedirse|mañana seguimos con esto
despedirse|buenas noches y hasta mañana
agradecer|gracias, figura
agradecer|no sabes cuánto te lo agradezco
agradecer|gracias por ponerme esa canción
agradecer|jo, muchas gracias
agradecer|mil gracias, de verdad
agradecer|pues se agradece el detalle
agradecer|gracias, me has ayudado un montón
agradecer|te quedo muy agradecido
agradecer|qué amable por tu parte, gracias
agradecer|gracias, salado
piropear|eres un cielo
piropear|qué ingenioso eres
piropear|me tienes loco, bombón
piropear|eres lo mejor que hay en internet
piropear|cada vez hablas mejor
piropear|vaya cabeza más bien amueblada tienes
piropear|qué arte, hijo mío
piropear|eres muy buen conversador
piropear|contigo da gusto
piropear|te mereces un premio
reir|jajajaja madre mía
reir|jejejeje
reir|qué risa me ha dado
reir|me troncho contigo
reir|ay, que me meo
reir|jajaja, calla, calla
reir|me has sacado una carcajada
reir|jijijiji qué malo
reir|estoy muerto de la risa
reir|xddddd
negar|eso no es así ni de lejos
negar|no, hombre, no son diez
negar|te has colado
negar|qué va, si es al revés
negar|ni caso, eso es un bulo
negar|no aciertas ni una, está mal
negar|yo no te he contado eso
negar|incorrecto, prueba otra vez
negar|no cuela
negar|estás confundiendo las cosas
asentir|sí, por supuesto
asentir|eso está muy bien dicho
asentir|toda la razón del mundo
asentir|vale, perfecto
asentir|clarísimo
asentir|justo, lo has pillado a la primera
asentir|sí, así se dice
asentir|bien visto
asentir|en efecto
asentir|correctísimo
musica|échate un cante
musica|quiero oír algo de blues
musica|venga, ponme una rumbita
musica|ponme la canción que quieras
musica|necesito un poco de ritmo
musica|música para mis oídos, por favor
musica|pincha algo bueno, dj
musica|búscame un tema para bailar
musica|¿y si ponemos música?
musica|otra cancioncilla, anda
video|ponme algún vídeo chulo
video|a ver un vídeo
video|quiero ver algo en la pantalla
video|busca en youtube cualquier cosa
video|enséñame otro vídeo de esos
video|ponme un corto
video|¿hay algún vídeo por ahí?
video|ponme un vídeo, el que sea
video|me gustaría ver un documental
video|más vídeos
inventar|venga, ilústrame con una frase
inventar|di algo, que me aburro
inventar|cuéntame una batallita
inventar|suelta la primera burrada que se te ocurra
inventar|hazme un poema
inventar|dame palique
inventar|dime algo profundo
inventar|inventa un refrán
inventar|vamos, habla, que te escucho
inventar|cuéntame un cuento corto
disculparse|perdona si te he molestado
disculparse|lo siento, se me ha ido la mano
disculparse|no te cabrees, que era coña
disculparse|te pido disculpas
disculparse|perdona, chico, no iba por ti
disculparse|siento haber sido tan bruto
disculparse|vamos a llevarnos bien, perdóname
disculparse|ha sido culpa mía
disculparse|disculpa las molestias
disculparse|retiro el insulto
charlar|he pinchado una rueda viniendo
charlar|menudo aguacero está cayendo
charlar|mis hijos están de exámenes
charlar|trabajo en una gasolinera
charlar|pues no sé qué decirte
charlar|qué pereza da el lunes
charlar|se me ha quemado el arroz
charlar|a mí es que me encantan los perros
charlar|esta noche ceno con mi hermano
charlar|bueno, tú sabrás
`.trim().split("\n").map((l) => l.split("|"));
