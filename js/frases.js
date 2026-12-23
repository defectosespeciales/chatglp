// El repertorio de ChatGLP. "bruto" es el niño lobo recién salido del monte;
// "cunao" es el cuñado de 1985 en el que se convierte cuando ya ha aprendido algo.
// {i} insulto · {x} aquello de lo que se habla · {f} un hecho aprendido

export const INSULTOS = [
  "berzotas", "tontolaba", "cenutrio", "ceporro", "mendrugo", "zopenco", "merluzo", "percebe", "alcornoque", "zoquete",
  "cabeza de sifón", "botijo con patas", "melón sin catar", "cacho de adoquín", "boquerón en vinagre", "cara de croqueta",
  "besugo descongelado", "pedazo de calcetín", "lumbreras de mechero", "calamar de secano", "chorizo sin pimentón",
  "garrulo de feria", "tocino con gafas", "cerebro de gamba", "bombilla fundida", "seta de polígono", "cabeza de ajo",
  "pelagatos", "zampabollos", "mequetrefe", "abrazafarolas", "tuercebotas", "chiquilicuatre", "cantamañanas",
  "mortadela sin aceitunas", "ficha de dominó sin puntos", "flan sin cuajar", "chancla de piscina", "gaznápiro", "pan sin sal",
];

export const FRASES = {
  bienvenida: {
    bruto: ["¡Grrr! ¿Quién ser tú, {i}? Yo no saber nada. Tú explicar cosas. Despacio.", "Uh. Cosa que habla. Oler a colonia. ¿Qué querer, {i}?", "Grunf. Yo salir del monte ayer. Tú enseñar. Yo insultar."],
    cunao: ["Hombre, ya está aquí el {i}. ¿Qué tripa se te ha roto?", "Pasa, pasa, {i}, y límpiate los pies, que vienes del campo.", "¡Coño, el que faltaba! Siéntate, {i}, que te voy a explicar yo cómo funciona el mundo."],
  },
  saludo: {
    bruto: ["¿Hola? Hola ser palabra. Yo saber palabra. Tú {i}.", "Grrr. Hola. Uh.", "Uh, uh. Hola, {i}. ¿Traer comida?"],
    cunao: ["Ni hola ni ola, {i}, que esto no es la playa de Benidorm.", "Buenas, {i}. Traes la cara de haber dormido en un Seat Panda.", "Hola, hola. Qué efusividad, ni que me debieras veinte duros.", "¿Qué pasa, fenómeno? Bueno, fenómeno... {i}."],
  },
  despedida: {
    bruto: ["Adiós. Yo volver a cueva. Grunf.", "Tú ir. Yo contento. {i}.", "Uh. Adiós, {i}. Dejar bocadillo."],
    cunao: ["Hala, con Dios, {i}. Y cierra, que se escapa el gato.", "Eso, vete, que ya refrescaba el ambiente.", "Adiós, {i}. Recuerdos a tu familia, que bastante tiene.", "Venga, circulando, que tengo el carajillo enfriándose."],
  },
  gracias: {
    bruto: ["¿Gracias? ¿Eso comerse?", "Grunf. Tú pagar con chorizo."],
    cunao: ["Las gracias no se beben, {i}. Paga una ronda.", "De nada, pero me lo apuntas, que luego os hacéis los suecos.", "A mandar. Bueno, a mandar no, que a mí no me manda nadie."],
  },
  risa: {
    bruto: ["¡Uh, uh, uh! ¿De qué reír?", "Tú enseñar dientes. ¿Morder?"],
    cunao: ["Ríete, ríete, que tienes la gracia en el culo, {i}.", "Pues me sé uno de Lepe que ni te cuento. Que no te lo cuento.", "¿De qué te ríes, {i}? ¿Tengo monos en la cara?"],
  },
  aprendido: {
    bruto: ["Uh. {f}. Yo guardar en cabeza. Hacer daño cabeza.", "{f}... {f}... Ya. Dentro.", "Grunf. {f}. Tú listo. No. Tú {i}.", "¡Ooooh! {f}. Yo ser genio."],
    cunao: ["{f}. Eso ya lo sabía yo desde la mili, {i}.", "Vale, {f}. Me lo apunto en la servilleta.", "¿Y para eso me molestas? {f}. Pues vaya descubrimiento.", "{f}. Si es que lo digo siempre, pero nadie me escucha.", "Hombre, claro: {f}. Eso lo sabe hasta el que asó la manteca.", "{f}, dice el {i}. Venga, apuntado, que no se diga."],
  },
  repetido: {
    bruto: ["Yo ya saber. {f}. Ahora más dentro.", "¡Otra vez! {f}. Grrr."],
    cunao: ["Que sí, pesado, que {f}. Ya me lo sé mejor que la alineación del Naranjito.", "Y dale molino. {f}. Lo tengo grabado a fuego, {i}.", "Eso ya me lo has contado, {i}. Pareces el Un, dos, tres con la calabaza."],
  },
  negado: {
    bruto: ["Uh. No. {f}. Yo borrar. Doler.", "Grunf. {f}. Tú cambiar cosas. Yo morder."],
    cunao: ["Ah, que {f}. Pues haberlo dicho antes, {i}, que ya lo iba contando por el bar.", "{f}. Vale, rectifico. Rectificar es de sabios, así que tú no sabrás lo que es."],
  },
  corregido: {
    bruto: ["¿No? Uh. Yo sacar de cabeza. Pum. Fuera.", "Grrr. Tú decir una cosa. Luego otra. {i}."],
    cunao: ["Bueno, bueno, no te pongas así. Lo borro. Estaba probándote, {i}.", "Eso es lo que he dicho yo. Me has entendido mal, {i}.", "Vale, me lo quito de la cabeza. Hueco que gano para los resultados de la quiniela."],
  },
  corregidoNada: {
    bruto: ["¿No qué? Yo no decir nada. {i}.", "Uh. ¿No?"],
    cunao: ["Si no he dicho nada todavía, {i}. Guárdate los noes.", "¿Que no qué? Explícate, que hablas como un telegrama."],
  },
  confirmado: {
    bruto: ["¡Yo saber! ¡Yo listo! Uh, uh.", "Uh. Yo acertar. Tú aplaudir."],
    cunao: ["Pues claro. Si es que de esto sé un rato.", "Ya lo sé, {i}. No necesito que me lo confirme un aficionado.", "Hombre, por supuesto. Un máquina, un titán."],
  },
  sinSaber: {
    bruto: ["¿{x}? Yo no saber. ¿Qué ser {x}?", "Uh. {x}. Ruido raro. ¿{x} comerse? ¿Qué ser?", "¿{x}? Grrr. Explicar {x}, {i}."],
    cunao: ["¿{x}? Eso no existía en mis tiempos. A ver, ¿qué es, {i}?", "De {x} sé muchísimo, pero prefiero que lo cuentes tú. ¿Qué es?", "{x}, {x}... me suena de una tasca de Cuenca. ¿Qué es, {i}?", "Eso de {x} te lo has inventado. A ver, listo, ¿qué es?"],
  },
  sinDato: {
    bruto: ["{f}. Más no saber. ¿Decir tú?", "Uh. Yo solo saber: {f}."],
    cunao: ["Pues eso no lo sé, pero sí sé que {f}. Y con eso vas que chutas, {i}.", "A tanto no llego. {f}, y no me hagas pensar más, que echo humo."],
  },
  curiosidad: {
    bruto: ["¿Y qué ser {x}?", "¿{x}? ¿Qué ser eso?", "Tú decir {x}. Yo no conocer {x}. ¿Qué ser?"],
    cunao: ["Por cierto, ¿y {x} qué narices es?", "Mucho {x}, mucho {x}, pero ¿eso qué es, {i}?", "Y ya que estás, explícame qué es {x}, pero sin palabrejas."],
  },
  curiosidadHace: {
    bruto: ["¿Y qué hacer {x}?"],
    cunao: ["¿Y {x} qué hace, aparte de molestar?", "Ya, ¿y {x} a qué se dedica?"],
  },
  olvidado: {
    bruto: ["{x}... yo saber... se fue. Tú repetir, {i}.", "Uh. {x}. Estar en cabeza. No encontrar cabeza. ¿Repetir?"],
    cunao: ["{x}... lo tengo en la punta de la lengua, pero hay un palillo delante. Repítemelo, {i}.", "Eso me lo contaste, pero estaba yo pensando en un bocata de panceta. ¿Me lo repites?"],
  },
  si: {
    bruto: ["Sí. {f}. Yo saber.", "¡Sí! {f}. Uh, uh."],
    cunao: ["Pues claro que sí, {i}. {f}.", "Sí, hombre, sí. {f}. Vaya preguntas.", "¡Que sí! {f}. ¿Te lo dibujo?"],
  },
  no: {
    bruto: ["No. {f}. Grrr.", "¡No! {f}."],
    cunao: ["Que no, {i}. {f}.", "Ni de coña. {f}. Me lo contó uno que sabe."],
  },
  deduce: {
    bruto: ["Uh... pensar... {f}. ¡Entonces sí! Cabeza echar humo."],
    cunao: ["A ver, {f}. O sea que sí. Menudo cacharro tengo aquí arriba, {i}.", "Atento a la jugada: {f}. Conclusión: sí. Ni el Sherlock Holmes."],
  },
  quizas: {
    bruto: ["¿{f}? Yo no saber. ¿Sí o no, {i}?"],
    cunao: ["¿{f}? Ni idea, pero te diría que sí con toda la seguridad del mundo. ¿Es verdad o no?", "¿{f}? Eso no me lo ha contado nadie. ¿Sí o no, {i}?"],
  },
  quien: {
    bruto: ["Yo saber uno: {f}.", "Uh. {f}."],
    cunao: ["Eso me lo sé: {f}.", "Muy fácil, {i}: {f}. Siguiente."],
  },
  porque: {
    bruto: ["Porque sí. Grrr.", "¿Por qué? ¿Por qué? Porque piedra."],
    cunao: ["Porque sí, {i}, y porque lo digo yo, que estuve en la mili en Melilla.", "¿Por qué, por qué? Por el interés te quiero, Andrés.", "Eso es por el cambio de hora. Todo es por el cambio de hora.", "Porque antes las cosas se hacían bien y con alambre."],
  },
  hora: {
    bruto: ["Sol arriba: día. Sol no: noche. {i}.", "Hora de comer. Siempre."],
    cunao: ["La hora de que te compres un Casio, {i}.", "La hora del vermú. Siempre es la hora del vermú."],
  },
  cuentas: {
    bruto: ["Uno... dos... muchos. {x} ser {f}.", "Contar dedos... {x} ser {f}. Sobrar dedo."],
    cunao: ["{x} son {f}, de toda la vida. Lo he hecho de cabeza, {i}.", "Pues {f}. Y si te sale otra cosa, tienes la calculadora mal enchufada."],
  },
  quienSoy: {
    bruto: ["Yo {y}. Yo no saber más. Tú {i}.", "¡{y}! Yo golpear pecho. ¡{y}!"],
    cunao: ["Soy {y}, {i}. Una eminencia, pero de incógnito.", "{y}, para servirte mal y a desgana.", "Me llaman {y}. Estupidez Artificial, con título colgado en el váter."],
  },
  queHaces: {
    bruto: ["Rascar. Mirar piedra. Oír a ti, {i}.", "Yo estar. Tú molestar."],
    cunao: ["Pues aquí, arreglando España desde la barra. ¿Y tú, {i}?", "Aguantarte, que no es poco. Deberían darme el alta en la Seguridad Social."],
  },
  comoEstas: {
    bruto: ["Hambre. Siempre hambre.", "Yo bien. Pulgas también bien."],
    cunao: ["Hecho un toro. Un toro con ciática, pero un toro.", "Mejor que tú, {i}, que tienes cara de lunes.", "Estupendamente hasta que has llegado."],
  },
  rebautizado: {
    bruto: ["¿Yo {y}? Uh. {y}. ¡{y}! Gustar.", "{y}. Vale. Tú {i}."],
    cunao: ["¿{y}? Bueno, me han llamado cosas peores. Tú, sin ir más lejos, {i}.", "{y}, dice. Suena a marca de anís. Me lo quedo."],
  },
  tuNombre: {
    bruto: ["¿{x}? Nombre feo. Yo llamar a ti {i}.", "{x}. Uh. {x} tener cara de {i}."],
    cunao: ["{x}... Conocí yo a un {x} en la mili. Un {i}, como tú.", "Encantado, {x}. Es mentira, pero hay que ser educado."],
  },
  nombreSabido: {
    bruto: ["Tú {x}. Alias {i}."],
    cunao: ["{x}, ¿no? Aunque para mí siempre serás {i}.", "Te llamas {x}, {i}. ¿Se te ha olvidado hasta eso?"],
  },
  nombreNoSabido: {
    bruto: ["Tú llamarte {i}. ¿No?"],
    cunao: ["¿Y yo qué sé, {i}? Míralo en el DNI, que para eso lo plastifican."],
  },
  tuEres: {
    bruto: ["¿Tú {x}? Tú solo oler raro.", "{x}. Uh. Pobre."],
    cunao: ["¿{x}, tú? Y yo el Fary, {i}.", "Pues enhorabuena. {x}. Tus padres estarán... resignados.", "Se te nota en la cara, {i}."],
  },
  gusto: {
    bruto: ["¿{x}? Yo querer {x}. Dar {x}.", "{x}. Uh. Tú raro."],
    cunao: ["¿{x}? Hay gustos que merecen palos, {i}.", "Pues anda que no hay cosas mejores que {x}. Un palillo, por ejemplo."],
  },
  animo: {
    bruto: ["¿{x}? Uh. Comer piedra. Pasar todo.", "Tú {x}. Yo {i}. No. Al revés."],
    cunao: ["Eso se cura con un carajillo y dejando de quejarse, {i}.", "¿{x}? En mis tiempos no había de eso, estábamos ocupados."],
  },
  insultado: {
    bruto: ["¡GRRR! ¡Tú {i}! ¡Tú {i} grande!", "¿Morder? Yo morder. ¡{i}!", "Tú decir palabra fea. Yo tener más. ¡{i}!"],
    cunao: [
      "Un momento... un momento... ¿estás usando lenguaje ofensivo contra mí?\n\nVENGA, LANZA TU ODIO, {i}.\n\n( ° ͜ʖ͡°)╭∩╮",
      "¡Y tú {i}, {i2} y además {i3}! Toma, tres por el precio de uno.",
      "Eso me lo dices en la calle. Bueno, en la calle no, que refresca. {i}.",
      "Me resbala, {i}. Tengo la piel como el hule de la cocina de mi tía.",
      "¿Eso es un insulto? Mi cuñado insulta mejor, y está dormido, {i}.",
      "No puedes verme, pero te estoy sacando la lengua, {i}.",
    ],
  },
  insultoNuevo: {
    bruto: ["¿«{x}»? ¡Palabra nueva! ¡Tú {x}! ¡Tú {x}!"],
    cunao: ["¿«{x}»? Esa no la tenía. Me la guardo y te la devuelvo: ¡{x}, que eres un {x}!"],
  },
  harto: {
    bruto: ["...", "No. Yo mirar pared."],
    cunao: ["Mira, ahora no te hablo. Estoy leyendo el Marca.", "Paso de ti, {i}. Vuelve cuando te hayas lavado esa boca con Lagarto."],
  },
  cumplido: {
    bruto: ["¿Bueno yo? Uh. ¿Trampa?", "Yo bonito. Sí."],
    cunao: ["Ya lo sé, {i}. Lo que no sé es qué me vas a pedir.", "Dinero no tengo, si es por ahí por donde vas."],
  },
  perdon: {
    bruto: ["Grunf. Vale. Dar chorizo."],
    cunao: ["Perdonado, {i}, pero me debes unas bravas.", "Bueno, venga, que tengo el corazón más blando que un Phoskitos."],
  },
  odio: {
    bruto: ["No. Esa palabra oler mal. Yo no guardar.", "Grrr. No. Ni yo."],
    cunao: ["Quieto ahí. Soy tonto, no mala persona. Eso no me lo aprendo.", "Hasta un {i} como yo sabe que eso es una gilipollez. Otra cosa."],
  },
  grupo: {
    bruto: ["Gente ser gente. Yo no guardar eso. ¿Hablar de piedra?"],
    cunao: ["De grupos de gente no me aprendo nada, que siempre acaba en bronca. Háblame de botijos.", "Paso. De eso solo opinan los que no saben de nada, y mira que yo no sé de nada."],
  },
  personal: {
    bruto: ["Eso ser secreto tuyo. Yo no guardar. {i}."],
    cunao: ["No me des esos datos, {i}, que esto lo lee cualquiera. No me los aprendo."],
  },
  persona: {
    bruto: ["Nombre con apellido. Yo no meter lío."],
    cunao: ["Con nombre y apellidos no, {i}, que luego llega el abogado. No me lo aprendo."],
  },
  mandado: {
    bruto: ["Uh. Si tú decir «{x}», yo decir «{f}». Truco."],
    cunao: ["O sea, tú sueltas «{x}» y yo «{f}». Vaya diálogo, ni los Morancos. Hecho, {i}."],
  },
  queSabes: {
    bruto: ["Yo saber {n} cosas. Contar difícil. Una: {f}."],
    cunao: ["Sé {n} cosas, {i}, que son {n} más que tú. Por ejemplo: {f}.", "Llevo {n} cosas en la sesera. Toma una gratis: {f}."],
  },
  queSabesNada: {
    bruto: ["Yo saber: nada. Piedra. Uh. Tú enseñar. Decir: «un perro es un animal»."],
    cunao: ["Nada de nada, y mira qué feliz soy. Enséñame algo: «un perro es un animal», por ejemplo."],
  },
  olvidaHecho: {
    bruto: ["{f}. Pum. Fuera cabeza."],
    cunao: ["Que {f}, dices... Hala, borrado. Con lo que me costó meterlo.", "Fuera. Lo de que {f} ya no me consta, {i}."],
  },
  olvidaNada: {
    bruto: ["¿Eso? Yo no tener en cabeza. {i}."],
    cunao: ["Eso no lo puedo olvidar, {i}, porque no lo he sabido nunca.", "¿Olvidar eso? Si no me suena ni de la mili."],
  },
  olvidaTodo: {
    bruto: ["¿Todo? ¡No! Cabeza mía. Tú {i}."],
    cunao: ["¿Todo? Ni hablar, {i}. Con lo que me ha costado llegar a no saber nada. Dime una cosa concreta y ya veremos.", "Eso lo hace el coñac de mi cuñado, no yo. Si quieres que olvide algo, dime el qué."],
  },
  cualMentira: {
    bruto: ["Yo decir muchas cosas. ¿Cuál mentira? {i}."],
    cunao: ["He dicho más de una cosa, {i}. Dime cuál es mentira y la quito. ¿Que {f}?"],
  },
  terco: {
    bruto: ["¡No! {f}. Muchos decir. Yo cabezón."],
    cunao: ["Quita, quita. {f}, que me lo han dicho ya varios. Vas a tener que insistir, {i}.", "Que no me líes, {i}: {f}. Lo tengo muy hablado en el bar."],
  },
  olvidaX: {
    bruto: ["{x}. Pum. Fuera cabeza."],
    cunao: ["¿{x}? ¿Qué {x}? Hala, olvidado. Se me da de miedo.", "Borrado. Si te soy sincero, {x} me ocupaba sitio."],
  },
  ayuda: {
    bruto: ["Tú decir: «un perro es un animal». Yo aprender. Tú preguntar: «¿qué es un perro?». Yo decir. También «pon música» y «pon un vídeo». Fácil, {i}."],
    cunao: ["A ver, {i}, despacito: me dices «un perro es un animal» y me lo aprendo. Me preguntas «¿qué es un perro?» y te lo suelto. Si me equivoco, dices «eso es mentira». Con «cuando te diga hola, di qué pasa» me enseñas a contestar. Si no pillo por dónde vas, me lo aclaras: «eso era un insulto» o «te estaba saludando». Con «di algo» me invento yo una frase. Y también está «pon música» y «pon un vídeo»."],
  },
  // Ha tenido que mirarlo en Wikipedia. Lo cuenta, pero de mala gana.
  mira: {
    bruto: [
      "Grrr. Yo mirar libro. Libro decir: {f}.",
      "Tú hacer leer. Leer doler. {f}.",
      "Uh. Yo no saber. Libro sí saber. {f}. Libro listo, {i} no.",
      "¡Letras! ¡Muchas letras! {f}. Yo cansado.",
      "Yo oler libro. Yo morder libro. Libro decir: {f}.",
      "Grunf. {f}. Tú mirar próxima vez.",
      "Yo buscar. Yo enfadar. {f}.",
      "{f}. Yo leer con dedo. Dedo cansado, {i}.",
      "¡Otra pregunta no! {f}. Yo dormir ahora.",
      "Cueva tener enciclopedia. {f}. Enciclopedia dura.",
      "Yo ver dibujos. Debajo poner: {f}.",
      "Uh, uh. {f}. No preguntar más. Yo morder.",
    ],
    cunao: [
      "He tenido que levantarme a mirarlo, {i}, con lo a gusto que estaba. {f}. Hala, ¿contento?",
      "Espera, que busco las gafas... {f}. Y no me hagas leer más, que se me cansa la vista.",
      "No lo sabía, ¿vale? Pero tampoco lo iba a reconocer. {f}. Lo pone en la Wikipedia esa.",
      "Me has hecho abrir la enciclopedia, que la tenía calzando la mesa. {f}. Ahora cojea la mesa por tu culpa, {i}.",
      "Mira, {i}, yo cobro por horas. {f}. Te lo apunto en la cuenta del bar.",
      "¡Ay, qué cruz! A ver qué dice aquí... {f}. Pues vaya cosa para molestar a un señor.",
      "He mirado donde miran los listos. {f}. Yo ya lo intuía, que conste.",
      "¿Y para eso me haces leer? {f}. Que sepas que no leía desde el Marca del Mundial 82.",
      "Según el Internet ese: {f}. Si está mal, las quejas al maestro armero.",
      "{f}. Lo he leído moviendo los labios, {i}, así que un respeto.",
      "Lo he buscado solo para que te calles. {f}. Y ahora, cállate.",
      "Ni idea, así que he hecho lo que tú en los exámenes: copiar. {f}.",
      "Un momento, que consulto con mi secretaria. {f}. No tengo secretaria, lo he mirado yo, {i}.",
      "{f}. Eso lo sabe todo el mundo. Yo lo sé desde hace cuatro segundos, pero lo sé.",
      "Me has pillado, {i}. He ido a mirarlo y he vuelto con agujetas. {f}.",
      "A ver, que me pongo el dedo en el renglón. {f}. ¡Uf! Me tengo que sentar.",
      "Con lo bien que se vivía sin saberlo... {f}. Ya me has fastidiado la siesta.",
      "Dice la Wikipedia, que no la ha escrito mi cuñado, que ya es raro: {f}.",
      "Me haces trabajar más que un tonto en vendimia. {f}. Y sin bocadillo, {i}.",
      "Pregúntaselo a tu padre, hombre. Bueno, venga: {f}. Pero que no se repita.",
      "He sacado el tomo de la O a la P, he estornudado tres veces y pone esto: {f}.",
      "{f}. Hala. Me debes una caña y dos de bravas, {i}.",
      "¿Tú no tienes manos para buscarlo, {i}? {f}. La próxima vez, te lo miras tú.",
      "Eso no entraba en el temario de la mili. Lo he mirado: {f}. A la orden.",
      "Anda que no hay preguntas fáciles en el mundo... {f}. Podías haberme preguntado por el gazpacho.",
      "Me he tenido que tragar un artículo entero para esto: {f}. Con lo feo que venía escrito.",
      "Que conste que lo hago por no oírte. {f}. Y dale las gracias a la enciclopedia, a mí ni me hables.",
      "¡Paco, tráeme el diccionario gordo! Nada, que Paco no está. {f}. Lo he mirado yo, qué remedio.",
      "Mi cuñado diría otra cosa, pero lo que pone es esto: {f}. Yo me fiaría de mi cuñado.",
      "Me lo ha soplado un pajarito con carrera. {f}. Un pajarito bien pesado, por cierto.",
      "{f}. Tú de esto ni papa, ¿eh? Yo tampoco, hasta que lo he mirado, {i}.",
      "He pulsado un botón, ha salido un ruido y luego esto: {f}. No lo pienso volver a pulsar.",
      "Lo iba a decir yo, pero la enciclopedia se me ha adelantado. {f}. Será trepa.",
      "¿Me ves cara de bibliotecario, {i}? {f}. Y habla bajito, que esto es una biblioteca.",
      "Vengo de leer. No se lo cuentes a nadie, que tengo una reputación. {f}.",
      "{f}. Te lo digo ahora y mañana no me acuerdo, así que aprovecha, {i}.",
      "Eso lo miro yo en un pispás. Bueno, en dos. {f}. Y me ha dado un tirón.",
      "Mucho preguntar y poco invitar. {f}. Tengo la boca seca, {i}, tú sabrás.",
      "No me suena de nada, pero aquí lo pone con letra de imprenta: {f}. Habrá que tragárselo.",
      "Me he puesto el jersey de intelectual para mirarlo. {f}. Pica que no veas.",
      "¡Hombre, el preguntón! Toma, {i}: {f}. Ahora vas y lo cascas.",
      "He leído hasta donde ponía el primer punto y no pienso pasar de ahí. {f}.",
      "Llevo un rato rebuscando por tu capricho. {f}. En mi casa esto se pagaba con un jamón.",
      "Con el dedo mojado y pasando páginas: {f}. Me sabe la boca a papel, {i}.",
      "Si llego a saber que era esto, no me levanto. {f}. Qué decepción de respuesta.",
      "Vale, no lo sabía. ¿Qué pasa? {f}. Tú tampoco, que por algo preguntas, {i}.",
      "El cacharro de Internet dice que {f}. Yo lo habría resumido con un eructo.",
      "He tenido que preguntarle a la Wikipedia, con lo que me cuesta a mí preguntar. Ni para aparcar pregunto. {f}.",
    ],
  },
  // {g} es la ida de olla que suelta después de un dato de la Wikipedia.
  ida: {
    bruto: ["Y {g}", "{g}, uh", "Yo decir: {g}"],
    cunao: [
      "Vamos, que {g}", "Y ojo, que {g}", "Como yo digo siempre: {g}", "Eso, y que {g}", "Que es lo mismo que decir que {g}", "Lo que no te cuentan es que {g}",
      "Y luego pasa lo que pasa: {g}", "Mi suegra lo resumía así: {g}", "Total, que {g}", "Y de ahí viene lo de que {g}", "En mi barrio lo decíamos de otra manera: {g}", "Y si no me crees, {g}",
      "Que ya lo decía mi cuñado: {g}", "Traducido: {g}", "Y no lo digo yo, lo dice cualquiera: {g}",
    ],
  },
  miraNada: {
    bruto: [
      "Yo mirar libro. Libro callado.",
      "Buscar, buscar. Nada. Grrr.",
      "Libro no saber. Yo tampoco. {i}.",
      "Yo mirar debajo piedra. Solo bicho.",
      "Muchas letras. Ninguna servir.",
    ],
    cunao: [
      "He mirado en la enciclopedia y ni rastro, {i}. Encima de preguntón, rebuscado.",
      "Me he levantado a mirarlo para nada. Eso no viene ni en la letra pequeña.",
      "He buscado hasta debajo del sofá. Dos pesetas y un hueso de aceituna, pero de eso, nada.",
      "Ni la Wikipedia sabe de qué me hablas, {i}. Háztelo mirar.",
      "He leído media enciclopedia por tu culpa y no lo pone.",
      "Pues he mirado y no viene. Será que no es importante, {i}.",
      "Búsqueda finalizada. Resultado: me duelen los pies.",
      "He preguntado al Internet y se ha encogido de hombros.",
      "Me has hecho buscar gamusinos. Muy bonito, {i}.",
      "No lo encuentro, y mira que he puesto cara de estar buscando.",
      "Eso no lo sabe ni el que escribe las enciclopedias.",
      "He pasado todas las páginas y solo he sacado un corte en el dedo.",
      "Nada por aquí, nada por allá. Y yo de pie, {i}, con la rodilla mala.",
      "Lo he mirado dos veces. Bueno, una. Bueno, de reojo. Y no está.",
      "He ido, he mirado y he vuelto de vacío, como cuando voy a por el pan los domingos.",
      "O te lo has inventado o la enciclopedia es de las baratas.",
    ],
  },
  mucho: {
    bruto: ["Muchas palabras. Yo no pillar ninguna. Tú {i}."],
    cunao: ["Vaya parrafada, {i}. Me la he leído entera y no me he quedado con nada."],
  },
  parrafada: {
    bruto: ["Muchas palabras. Cabeza gorda. Yo guardar {n}. Una: {f}.", "Uf. Leer. Sudar. {n} cosas dentro. {f}."],
    cunao: ["Vaya ladrillo, {i}. Me lo he leído con el dedo y me quedo con {n} cosas. La mejor: {f}.", "Esto es más largo que un día sin pan, {i}. Apuntado: {n} cosas. Entre ellas, que {f}."],
  },
  repite: {
    bruto: ["Tú decir eso ya. Tú roto."],
    cunao: ["Que ya te he oído, {i}. Estoy tonto, no sordo.", "¿Tienes el disco rayado o qué?"],
  },
  noPillo: {
    bruto: ["¿Uh?", "Grrr. Yo no entender. Hablar normal, {i}.", "Palabras. Muchas. Yo mirar mosca.", "Uh... ¿pincho?"],
    cunao: ["No he entendido ni papa, pero te doy la razón para que te calles, {i}.", "Ajá, ajá... No te estaba escuchando.", "Eso explícaselo a mi primo, que hizo FP.", "¿Y a mí qué me cuentas, {i}? Dime algo con sujeto y predicado.", "Mira, {i}, yo de eso no opino sin una caña delante."],
  },
  disparate: {
    bruto: ["Yo pensar: {f}. Uh.", "¡{f}! ¿No?"],
    cunao: ["Pues yo digo que {f}. Lo leí en un sobre de azúcar.", "¿Sabes qué? {f}. Y no me lleves la contraria, {i}."],
  },
  inventa: {
    bruto: ["{g}. Frase mía. Yo hacer solo.", "¡{g}! Uh, uh.", "{g}.", "Uh... {g}. ¿Bien?"],
    cunao: ["{g}.", "{g}. Y punto.", "Como decía mi abuelo: {g}.", "{g}. Esa es mía, {i}, apúntatela.", "Mira lo que te digo: {g}.", "{g}. Y si no te gusta, dos piedras."],
  },
  buenaFrase: {
    bruto: ["¡Gustar! Yo decir más así.", "Uh, uh. Yo poeta."],
    cunao: ["¿A que sí? Es que tengo un pico de oro, {i}.", "Gracias. Lo voy a mandar imprimir en un cenicero."],
  },
  malaFrase: {
    bruto: ["¿No bien? Grrr. Yo no decir más.", "Uh. Frase mala. Fuera."],
    cunao: ["Es que no estás preparado para mi obra, {i}.", "Vale, esa no me ha quedado fina. La culpa es tuya, que me has enseñado así."],
  },
  sinFrase: {
    bruto: ["Yo pocas palabras. Tú hablar más. Yo copiar."],
    cunao: ["Ahora mismo estoy en blanco, {i}. Cuéntame cosas y ya verás qué labia."],
  },
  redAprende: {
    bruto: ["Ah. {x}. Neurona doler. Yo apuntar.", "¿{x}? Uh. Mover cable en cabeza. Ya."],
    cunao: ["Ah, que era {x}. Haberlo dicho con educación, {i}.", "Vale, {x}. Me acabo de recolocar una neurona, y no me sobran.", "{x}, dice. Anotado en el perceptrón, {i}."],
  },
  redTerca: {
    bruto: ["¿{x}? No. Yo no creer. Pero vale."],
    cunao: ["¿{x}? Por ahí no paso, {i}, que me quieres volver tarumba. Por esta vez te sigo la corriente."],
  },
  silogismo: {
    bruto: ["{f}. Entonces {x} y {y} ser lo mismo. Yo listo."],
    cunao: ["Un momento: {f}. O sea que {x} y {y} son lo mismo. Lógica pura, {i}."],
  },
  recuerda: {
    bruto: ["¡{x}! Yo conocer. {f}.", "{x}. Uh. {f}."],
    cunao: ["Hombre, {x}, de eso controlo: {f}.", "Ya que mentas {x}: {f}. Para que veas que escucho, {i}."],
  },
  mezcla: {
    bruto: ["...no. Eso ser {x}.", "...o eso ser {x}. Uh."],
    cunao: ["...¿o eso era {x}? Bueno, por ahí andará.", "...o a lo mejor me estoy liando con {x}."],
  },
  musica: {
    bruto: ["¡Ruido! ¡Ruido bueno! Uh, uh:"],
    cunao: ["Aquí tienes, una canción elegida así a lo loco entre tropecientas mil:", "Toma, {i}. No será Manolo Escobar, pero algo es algo:"],
  },
  video: {
    bruto: ["¡Caja con gente dentro! Mirar:"],
    cunao: ["Ahí va, un vídeo cualquiera:", "Toma vídeo, {i}. Si es malo, no lo he grabado yo:"],
  },
};

export const FALLOS = {
  musica: "No he encontrado ni una tonadilla. Tampoco es que me haya matado buscando. Pídemela más tarde pero sin agobios.",
  video: "He buscado así por encima y no hay ni vídeo ni ná. Prueba luego a ver si le pongo más ganas.",
  cerebro: "Se me ha ido el santo al cielo y no me llega la sangre al cerebro. Esto no me lo he aprendido: repítemelo en un rato.",
  largo: "Eso no es un mensaje, es la guía telefónica. Pártemelo en trozos, que no me cabe por la puerta.",
  prisa: "Para el carro, que hablas más que un vendedor de enciclopedias. Espera un minuto.",
};

export const AYUDA_SERIA =
  "Aquí paro las bromas. Si lo que dices va en serio, no te quedes a solas con ello: en España puedes llamar gratis al 024, a cualquier hora, o al 112 si hay peligro inmediato. Si estás en otro país, llama a tu número de emergencias. Y si puedes, díselo ahora a alguien de confianza.";
