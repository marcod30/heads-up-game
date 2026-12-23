import type { ImageCard, ImageCategory, Level } from './types';

/*
 * Categorías de Cara a Cara.
 *
 * Cada carta es un emoji o una foto, y va en uno de los tres niveles de dificultad de su categoría
 * (facil, media, dificil). En cada duelo salen primero las fáciles, luego las medias y al final las difíciles,
 * barajadas dentro de cada nivel. La dificultad es lo que cuesta reconocer la imagen y decir la respuesta exacta.
 *
 * Para añadir fotos:
 *   1. Guarda las imágenes en public/img/<id-de-la-categoría>/ (mejor en .webp, ~600 px, < 80 KB).
 *   2. Crea la categoría con photoCards(), por ejemplo:
 *        cards: photoCards('monumentos', {
 *          facil: [['sagrada-familia.webp', 'Sagrada Familia']],
 *          media: [['alhambra.webp', 'La Alhambra']],
 *          dificil: [['san-juan-de-gaztelugatxe.webp', 'San Juan de Gaztelugatxe']],
 *        }),
 * Las imágenes se descargan antes de cada partida y quedan guardadas para jugar sin conexión.
 * Usa solo imágenes propias o con licencia libre.
 */

/** Cartas de una categoría agrupadas por dificultad. */
export interface Tiers<T> {
  facil: T[];
  media: T[];
  dificil: T[];
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function withLevels<T>(tiers: Tiers<T>): [Level, T][] {
  return [
    ...tiers.facil.map((x): [Level, T] => [1, x]),
    ...tiers.media.map((x): [Level, T] => [2, x]),
    ...tiers.dificil.map((x): [Level, T] => [3, x]),
  ];
}

function emojiCards(catId: string, tiers: Tiers<[emoji: string, answer: string]>): ImageCard[] {
  return withLevels(tiers).map(([level, [emoji, answer]]) => ({ id: `${catId}/${slug(answer)}`, emoji, answer, level }));
}

export function photoCards(catId: string, tiers: Tiers<[file: string, answer: string]>): ImageCard[] {
  return withLevels(tiers).map(([level, [file, answer]]) => ({
    id: `${catId}/${slug(answer)}`,
    src: `./img/${catId}/${file}`,
    answer,
    level,
  }));
}

export const IMAGE_CATEGORIES: ImageCategory[] = [
  {
    id: 'animales',
    name: 'Animales',
    emoji: '🦒',
    color: '#ffb347',
    cards: emojiCards('animales', {
      facil: [
        ['🐶', 'Perro'], ['🐱', 'Gato'], ['🦁', 'León'], ['🐯', 'Tigre'], ['🐴', 'Caballo'], ['🦄', 'Unicornio'],
        ['🦓', 'Cebra'], ['🐮', 'Vaca'], ['🐷', 'Cerdo'], ['🐑', 'Oveja'], ['🦒', 'Jirafa'], ['🐘', 'Elefante'],
        ['🐭', 'Ratón'], ['🐰', 'Conejo'], ['🐻', 'Oso'], ['🐻‍❄️', 'Oso polar'], ['🐨', 'Koala'], ['🐼', 'Panda'],
        ['🐔', 'Gallina'], ['🐓', 'Gallo'], ['🐤', 'Pollito'], ['🐧', 'Pingüino'], ['🦆', 'Pato'], ['🦉', 'Búho'],
        ['🦜', 'Loro'], ['🐸', 'Rana'], ['🐊', 'Cocodrilo'], ['🐢', 'Tortuga'], ['🐍', 'Serpiente'], ['🐉', 'Dragón'],
        ['🦕', 'Dinosaurio'], ['🐳', 'Ballena'], ['🐬', 'Delfín'], ['🐟', 'Pez'], ['🦈', 'Tiburón'], ['🐙', 'Pulpo'],
        ['🐌', 'Caracol'], ['🦋', 'Mariposa'], ['🐜', 'Hormiga'], ['🐝', 'Abeja'], ['🐞', 'Mariquita'], ['🕷️', 'Araña'],
        ['🦀', 'Cangrejo'], ['🐵', 'Mono'],
      ],
      media: [
        ['🐺', 'Lobo'], ['🦊', 'Zorro'], ['🦝', 'Mapache'], ['🐈‍⬛', 'Gato negro'], ['🐆', 'Leopardo'], ['🫏', 'Burro'],
        ['🦌', 'Ciervo'], ['🐗', 'Jabalí'], ['🐐', 'Cabra'], ['🐫', 'Camello'], ['🦙', 'Llama'], ['🦣', 'Mamut'],
        ['🦏', 'Rinoceronte'], ['🦛', 'Hipopótamo'], ['🐀', 'Rata'], ['🐹', 'Hámster'], ['🐿️', 'Ardilla'], ['🦔', 'Erizo'],
        ['🦇', 'Murciélago'], ['🦥', 'Perezoso'], ['🦦', 'Nutria'], ['🦘', 'Canguro'], ['🦃', 'Pavo'], ['🐦', 'Pájaro'],
        ['🕊️', 'Paloma'], ['🦅', 'Águila'], ['🦢', 'Cisne'], ['🦩', 'Flamenco'], ['🦚', 'Pavo real'], ['🦎', 'Lagarto'],
        ['🦖', 'Tiranosaurio'], ['🦭', 'Foca'], ['🐠', 'Pez tropical'], ['🐡', 'Pez globo'], ['🐚', 'Caracola'], ['🪼', 'Medusa'],
        ['🐛', 'Oruga'], ['🪲', 'Escarabajo'], ['🪳', 'Cucaracha'], ['🦂', 'Escorpión'], ['🦟', 'Mosquito'], ['🪰', 'Mosca'],
        ['🪱', 'Gusano'], ['🦞', 'Langosta'], ['🦐', 'Gamba'], ['🦑', 'Calamar'], ['🦍', 'Gorila'],
      ],
      dificil: [
        ['🐩', 'Caniche'], ['🦮', 'Perro guía'], ['🫎', 'Alce'], ['🦬', 'Bisonte'], ['🐂', 'Buey'], ['🐃', 'Búfalo de agua'],
        ['🐏', 'Carnero'], ['🐪', 'Dromedario'], ['🦫', 'Castor'], ['🦨', 'Mofeta'], ['🦡', 'Tejón'], ['🐦‍⬛', 'Cuervo'],
        ['🦤', 'Dodo'], ['🪿', 'Ganso'], ['🐦‍🔥', 'Fénix'], ['🪸', 'Coral'], ['🦗', 'Grillo'], ['🦪', 'Ostra'],
        ['🦧', 'Orangután'],
      ],
    }),
  },
  {
    id: 'comida',
    name: 'Comida',
    emoji: '🍕',
    color: '#ffd93d',
    cards: emojiCards('comida', {
      facil: [
        ['🍇', 'Uvas'], ['🍉', 'Sandía'], ['🍋', 'Limón'], ['🍌', 'Plátano'], ['🍍', 'Piña'], ['🍎', 'Manzana'],
        ['🍐', 'Pera'], ['🍒', 'Cerezas'], ['🍓', 'Fresa'], ['🥝', 'Kiwi'], ['🍅', 'Tomate'], ['🥥', 'Coco'],
        ['🥑', 'Aguacate'], ['🍆', 'Berenjena'], ['🥔', 'Patata'], ['🥕', 'Zanahoria'], ['🌽', 'Maíz'], ['🥦', 'Brócoli'],
        ['🍄', 'Seta'], ['🍞', 'Pan'], ['🥐', 'Cruasán'], ['🧀', 'Queso'], ['🍗', 'Muslo de pollo'], ['🍔', 'Hamburguesa'],
        ['🍟', 'Patatas fritas'], ['🍕', 'Pizza'], ['🌭', 'Perrito caliente'], ['🥪', 'Sándwich'], ['🥚', 'Huevo'], ['🍳', 'Huevo frito'],
        ['🥗', 'Ensalada'], ['🍿', 'Palomitas'], ['🍝', 'Espaguetis'], ['🍣', 'Sushi'], ['🍦', 'Cucurucho de helado'], ['🍩', 'Dónut'],
        ['🍪', 'Galleta'], ['🎂', 'Tarta de cumpleaños'], ['🍫', 'Chocolate'], ['🍬', 'Caramelo'], ['🍭', 'Piruleta'], ['🍼', 'Biberón'],
        ['🥛', 'Leche'], ['☕', 'Café'], ['🍷', 'Vino'], ['🍺', 'Cerveza'],
      ],
      media: [
        ['🍈', 'Melón'], ['🥭', 'Mango'], ['🍏', 'Manzana verde'], ['🍑', 'Melocotón'], ['🫐', 'Arándanos'], ['🫒', 'Aceituna'],
        ['🌶️', 'Guindilla'], ['🫑', 'Pimiento'], ['🥒', 'Pepino'], ['🥬', 'Lechuga'], ['🧄', 'Ajo'], ['🧅', 'Cebolla'],
        ['🥜', 'Cacahuetes'], ['🌰', 'Castaña'], ['🫛', 'Guisantes'], ['🥖', 'Baguete'], ['🥨', 'Pretzel'], ['🥞', 'Tortitas'],
        ['🧇', 'Gofre'], ['🍖', 'Carne con hueso'], ['🥩', 'Filete'], ['🥓', 'Beicon'], ['🌮', 'Taco'], ['🌯', 'Burrito'],
        ['🥙', 'Kebab'], ['🥘', 'Paella'], ['🥣', 'Cereales'], ['🧂', 'Sal'], ['🥫', 'Lata de conserva'], ['🍚', 'Cuenco de arroz'],
        ['🍜', 'Ramen'], ['🍤', 'Gamba frita'], ['🍨', 'Copa de helado'], ['🍰', 'Trozo de tarta'], ['🧁', 'Magdalena'], ['🍮', 'Flan'],
        ['🍯', 'Miel'], ['🫖', 'Tetera'], ['🍵', 'Té'], ['🍾', 'Champán'], ['🍸', 'Cóctel'], ['🍹', 'Cóctel tropical'],
        ['🥂', 'Brindis'], ['🥃', 'Whisky'], ['🥤', 'Refresco'], ['🧃', 'Zumo'], ['🧊', 'Cubito de hielo'],
      ],
      dificil: [
        ['🍊', 'Mandarina'], ['🍋‍🟩', 'Lima'], ['🍄‍🟫', 'Champiñón'], ['🫘', 'Judías'], ['🫚', 'Jengibre'], ['🫓', 'Pan de pita'],
        ['🥯', 'Bagel'], ['🫔', 'Tamal'], ['🧆', 'Falafel'], ['🍲', 'Guiso'], ['🫕', 'Fondue'], ['🧈', 'Mantequilla'],
        ['🍱', 'Bento'], ['🍘', 'Galleta de arroz'], ['🍙', 'Onigiri'], ['🍛', 'Curry'], ['🍠', 'Boniato'], ['🥟', 'Empanadilla'],
        ['🥠', 'Galleta de la fortuna'], ['🥡', 'Comida para llevar'], ['🍧', 'Granizado'], ['🥧', 'Pastel'], ['🍶', 'Sake'], ['🧋', 'Té de burbujas'],
        ['🧉', 'Mate'],
      ],
    }),
  },
  {
    id: 'objetos',
    name: 'Objetos',
    emoji: '🔑',
    color: '#4ecdc4',
    cards: emojiCards('objetos', {
      facil: [
        ['👓', 'Gafas'], ['🕶️', 'Gafas de sol'], ['👔', 'Corbata'], ['👕', 'Camiseta'], ['🧤', 'Guantes'], ['🧦', 'Calcetines'],
        ['👗', 'Vestido'], ['👙', 'Bikini'], ['🎒', 'Mochila'], ['👞', 'Zapato'], ['👢', 'Bota'], ['👑', 'Corona'],
        ['🧢', 'Gorra'], ['💍', 'Anillo'], ['💎', 'Diamante'], ['🔔', 'Campana'], ['🎤', 'Micrófono'], ['🎧', 'Auriculares'],
        ['🎸', 'Guitarra'], ['🎹', 'Piano'], ['🎺', 'Trompeta'], ['🎻', 'Violín'], ['🥁', 'Tambor'], ['📱', 'Móvil'],
        ['☎️', 'Teléfono'], ['💻', 'Portátil'], ['🖥️', 'Ordenador'], ['⌨️', 'Teclado'], ['📺', 'Televisión'], ['📷', 'Cámara de fotos'],
        ['🔍', 'Lupa'], ['🕯️', 'Vela'], ['💡', 'Bombilla'], ['📖', 'Libro'], ['🪙', 'Moneda'], ['💵', 'Billete'],
        ['💳', 'Tarjeta de crédito'], ['✉️', 'Carta'], ['✏️', 'Lápiz'], ['📅', 'Calendario'], ['📏', 'Regla'], ['✂️', 'Tijeras'],
        ['🔑', 'Llave'], ['🔨', 'Martillo'], ['🧲', 'Imán'], ['💣', 'Bomba'], ['💊', 'Pastilla'], ['🩹', 'Tirita'],
        ['🚪', 'Puerta'], ['🛏️', 'Cama'], ['🛋️', 'Sofá'], ['🪑', 'Silla'], ['🚽', 'Váter'], ['🚿', 'Ducha'],
        ['🧹', 'Escoba'], ['🧻', 'Papel higiénico'], ['🪥', 'Cepillo de dientes'], ['🛒', 'Carrito de la compra'], ['🪄', 'Varita mágica'], ['🎈', 'Globo'],
        ['🎁', 'Regalo'], ['🧸', 'Osito de peluche'], ['🎲', 'Dado'], ['🧩', 'Puzle'], ['⌚', 'Reloj'], ['⏰', 'Despertador'],
        ['⏳', 'Reloj de arena'], ['☂️', 'Paraguas'], ['🧳', 'Maleta'], ['🔪', 'Cuchillo'], ['🥄', 'Cuchara'], ['🗺️', 'Mapa'],
        ['🛟', 'Flotador'], ['⚓', 'Ancla'],
      ],
      media: [
        ['👖', 'Vaqueros'], ['🧣', 'Bufanda'], ['🧥', 'Abrigo'], ['👘', 'Kimono'], ['🩱', 'Bañador'], ['🩲', 'Calzoncillos'],
        ['🩳', 'Pantalón corto'], ['🪭', 'Abanico'], ['👜', 'Bolso'], ['🛍️', 'Bolsas de la compra'], ['🩴', 'Chanclas'], ['👟', 'Zapatilla'],
        ['👠', 'Tacón'], ['👡', 'Sandalia'], ['🎩', 'Sombrero de copa'], ['💄', 'Pintalabios'], ['📣', 'Megáfono'], ['📻', 'Radio'],
        ['🎷', 'Saxofón'], ['🪗', 'Acordeón'], ['🪇', 'Maracas'], ['🪈', 'Flauta'], ['🔋', 'Pila'], ['🔌', 'Enchufe'],
        ['🖨️', 'Impresora'], ['🖱️', 'Ratón de ordenador'], ['💿', 'CD'], ['📹', 'Videocámara'], ['🔦', 'Linterna'], ['📚', 'Libros'],
        ['📓', 'Cuaderno'], ['📜', 'Pergamino'], ['📰', 'Periódico'], ['💰', 'Bolsa de dinero'], ['📦', 'Paquete'], ['📫', 'Buzón'],
        ['🖊️', 'Bolígrafo'], ['🖌️', 'Pincel'], ['💼', 'Maletín'], ['📁', 'Carpeta'], ['📌', 'Chincheta'], ['📎', 'Clip'],
        ['📐', 'Escuadra'], ['🗑️', 'Papelera'], ['🔒', 'Candado'], ['🪓', 'Hacha'], ['⛏️', 'Pico'], ['⚔️', 'Espadas'],
        ['🛡️', 'Escudo'], ['🪚', 'Sierra'], ['🔧', 'Llave inglesa'], ['🪛', 'Destornillador'], ['🔩', 'Tornillo'], ['⚙️', 'Engranaje'],
        ['⚖️', 'Balanza'], ['⛓️', 'Cadenas'], ['🧰', 'Caja de herramientas'], ['🪜', 'Escalera de mano'], ['🔫', 'Pistola de agua'], ['🧪', 'Tubo de ensayo'],
        ['🧬', 'ADN'], ['🔬', 'Microscopio'], ['🔭', 'Telescopio'], ['📡', 'Antena parabólica'], ['💉', 'Jeringuilla'], ['🪞', 'Espejo'],
        ['🪟', 'Ventana'], ['🛁', 'Bañera'], ['🧺', 'Cesta'], ['🪣', 'Cubo'], ['🧼', 'Jabón'], ['🫧', 'Burbujas'],
        ['🧽', 'Esponja'], ['🧯', 'Extintor'], ['⚰️', 'Ataúd'], ['🔮', 'Bola de cristal'], ['🎀', 'Lazo'], ['🪆', 'Muñeca rusa'],
        ['🪀', 'Yoyó'], ['🪁', 'Cometa'], ['🎮', 'Mando de videoconsola'], ['🎨', 'Paleta de pintor'], ['🧶', 'Ovillo de lana'], ['⏱️', 'Cronómetro'],
        ['🌡️', 'Termómetro'], ['🍴', 'Cubiertos'], ['🥢', 'Palillos chinos'], ['🧭', 'Brújula'], ['🪩', 'Bola de discoteca'], ['🧱', 'Ladrillos'],
        ['🪃', 'Bumerán'],
      ],
      dificil: [
        ['🥽', 'Gafas protectoras'], ['🥼', 'Bata de laboratorio'], ['🦺', 'Chaleco reflectante'], ['🥻', 'Sari'], ['👚', 'Blusa'], ['👛', 'Monedero'],
        ['🥾', 'Bota de montaña'], ['🥿', 'Bailarinas'], ['🩰', 'Zapatillas de ballet'], ['👒', 'Pamela'], ['🎓', 'Birrete'], ['🪖', 'Casco militar'],
        ['📯', 'Corneta'], ['🪕', 'Banjo'], ['📟', 'Busca'], ['📠', 'Fax'], ['💾', 'Disquete'], ['🧮', 'Ábaco'],
        ['🎥', 'Cámara de cine'], ['📽️', 'Proyector'], ['🎬', 'Claqueta'], ['📼', 'Cinta de vídeo'], ['🏮', 'Farolillo'], ['🪔', 'Lámpara de aceite'],
        ['🔖', 'Marcapáginas'], ['🏷️', 'Etiqueta'], ['🧾', 'Tique'], ['🗳️', 'Urna'], ['✒️', 'Pluma estilográfica'], ['🖍️', 'Cera de colores'],
        ['📋', 'Portapapeles'], ['🗝️', 'Llave antigua'], ['🗡️', 'Daga'], ['🪝', 'Gancho'], ['🧫', 'Placa de Petri'], ['🩼', 'Muleta'],
        ['🩺', 'Estetoscopio'], ['🩻', 'Radiografía'], ['🛗', 'Ascensor'], ['🪠', 'Desatascador'], ['🪤', 'Ratonera'], ['🪒', 'Cuchilla de afeitar'],
        ['🧷', 'Imperdible'], ['🪦', 'Lápida'], ['🏺', 'Ánfora'], ['🪅', 'Piñata'], ['🕹️', 'Joystick'], ['🃏', 'Comodín'],
        ['🧵', 'Hilo'], ['🪡', 'Aguja de coser'], ['🪢', 'Nudo'], ['🫙', 'Tarro'], ['🎟️', 'Entrada'], ['🪧', 'Pancarta'],
        ['🛎️', 'Timbre de recepción'],
      ],
    }),
  },
  {
    id: 'transporte',
    name: 'Transporte',
    emoji: '🚀',
    color: '#6c9cff',
    cards: emojiCards('transporte', {
      facil: [
        ['🚆', 'Tren'], ['🚌', 'Autobús'], ['🚑', 'Ambulancia'], ['🚒', 'Camión de bomberos'], ['🚓', 'Coche de policía'], ['🚕', 'Taxi'],
        ['🚗', 'Coche'], ['🚛', 'Camión'], ['🚜', 'Tractor'], ['🏎️', 'Coche de carreras'], ['🏍️', 'Moto'], ['🦽', 'Silla de ruedas'],
        ['🚲', 'Bicicleta'], ['🛴', 'Patinete'], ['🛼', 'Patines'], ['🛞', 'Rueda'], ['🚦', 'Semáforo'], ['🛑', 'Señal de stop'],
        ['🚢', 'Barco'], ['✈️', 'Avión'], ['🚁', 'Helicóptero'], ['🚀', 'Cohete'], ['🛸', 'Ovni'],
      ],
      media: [
        ['🚂', 'Tren de vapor'], ['🚄', 'Tren de alta velocidad'], ['🚇', 'Metro'], ['🚊', 'Tranvía'], ['🚠', 'Teleférico'], ['🚐', 'Furgoneta'],
        ['🚙', 'Todoterreno'], ['🚚', 'Camión de reparto'], ['🛵', 'Vespa'], ['🛹', 'Monopatín'], ['🛤️', 'Vías del tren'], ['⛽', 'Gasolinera'],
        ['🚨', 'Sirena'], ['🚧', 'Obras'], ['⛵', 'Velero'], ['🛶', 'Canoa'], ['🚤', 'Lancha'], ['🛩️', 'Avioneta'],
        ['🪂', 'Paracaídas'], ['🛰️', 'Satélite'],
      ],
      dificil: [
        ['🚃', 'Vagón de tren'], ['🚝', 'Monorraíl'], ['🚎', 'Trolebús'], ['🛻', 'Camioneta'], ['🛺', 'Mototaxi'], ['🚏', 'Parada de autobús'],
        ['🛣️', 'Autopista'], ['🛳️', 'Crucero'], ['⛴️', 'Ferri'], ['🛥️', 'Yate'],
      ],
    }),
  },
  {
    id: 'deportes',
    name: 'Deportes',
    emoji: '⚽',
    color: '#22c55e',
    cards: emojiCards('deportes', {
      facil: [
        ['⚽', 'Fútbol'], ['⚾', 'Béisbol'], ['🏀', 'Baloncesto'], ['🏈', 'Fútbol americano'], ['🎾', 'Tenis'], ['🎳', 'Bolos'],
        ['🏓', 'Ping-pong'], ['🥊', 'Boxeo'], ['⛳', 'Golf'], ['🎣', 'Pesca'], ['🎯', 'Dardos'], ['🏄', 'Surf'],
        ['🏊', 'Natación'], ['🚴', 'Ciclismo'], ['🏃', 'Carrera'], ['♟️', 'Ajedrez'], ['🏆', 'Trofeo'], ['🥇', 'Medalla de oro'],
      ],
      media: [
        ['🏐', 'Voleibol'], ['🏉', 'Rugby'], ['🥏', 'Frisbi'], ['🏒', 'Hockey sobre hielo'], ['🏸', 'Bádminton'], ['🥋', 'Kárate'],
        ['🥅', 'Portería'], ['⛸️', 'Patinaje sobre hielo'], ['🤿', 'Buceo'], ['🎿', 'Esquí'], ['🛷', 'Trineo'], ['🎱', 'Billar'],
        ['🏹', 'Tiro con arco'], ['🏂', 'Snowboard'], ['🚣', 'Remo'], ['🤸', 'Gimnasia'], ['🏇', 'Hípica'], ['🧗', 'Escalada'],
        ['🤹', 'Malabares'], ['🧘', 'Yoga'], ['🥈', 'Medalla de plata'], ['🥉', 'Medalla de bronce'], ['🏟️', 'Estadio'],
      ],
      dificil: [
        ['🥎', 'Sóftbol'], ['🏏', 'Críquet'], ['🏑', 'Hockey sobre hierba'], ['🥍', 'Lacrosse'], ['🥌', 'Curling'], ['🤽', 'Waterpolo'],
        ['🚵', 'Ciclismo de montaña'], ['🤼', 'Lucha libre'], ['🤾', 'Balonmano'], ['🤺', 'Esgrima'], ['🏋️', 'Halterofilia'],
      ],
    }),
  },
  {
    id: 'naturaleza',
    name: 'Naturaleza',
    emoji: '🌈',
    color: '#a78bfa',
    cards: emojiCards('naturaleza', {
      facil: [
        ['☀️', 'Sol'], ['🌙', 'Luna'], ['⭐', 'Estrella'], ['☁️', 'Nube'], ['🌧️', 'Lluvia'], ['❄️', 'Copo de nieve'],
        ['⛄', 'Muñeco de nieve'], ['🌈', 'Arcoíris'], ['⚡', 'Rayo'], ['🔥', 'Fuego'], ['💧', 'Gota de agua'], ['🌊', 'Ola'],
        ['🌋', 'Volcán'], ['⛰️', 'Montaña'], ['🏖️', 'Playa'], ['🏝️', 'Isla'], ['🌍', 'Planeta Tierra'], ['🌵', 'Cactus'],
        ['🎄', 'Árbol de Navidad'], ['🌳', 'Árbol'], ['🌴', 'Palmera'], ['💐', 'Ramo de flores'], ['🌹', 'Rosa'], ['🌻', 'Girasol'],
      ],
      media: [
        ['🌕', 'Luna llena'], ['🌠', 'Estrella fugaz'], ['⛅', 'Sol entre nubes'], ['⛈️', 'Tormenta'], ['🌪️', 'Tornado'], ['🌀', 'Huracán'],
        ['🏔️', 'Montaña nevada'], ['🏕️', 'Acampada'], ['🏜️', 'Desierto'], ['🪐', 'Saturno'], ['☄️', 'Cometa'], ['🌅', 'Amanecer'],
        ['🌲', 'Pino'], ['🪵', 'Tronco'], ['☘️', 'Trébol'], ['🍀', 'Trébol de cuatro hojas'], ['🪴', 'Planta en maceta'], ['🍂', 'Hojas secas'],
        ['🪺', 'Nido'], ['🌷', 'Tulipán'], ['🥀', 'Rosa marchita'], ['🌼', 'Margarita'], ['🪨', 'Roca'],
      ],
      dificil: [
        ['🌌', 'Vía Láctea'], ['🌨️', 'Nevada'], ['🌬️', 'Viento'], ['🌫️', 'Niebla'], ['🌱', 'Brote'], ['🎋', 'Bambú'],
        ['🍁', 'Hoja de arce'], ['🌾', 'Espiga de trigo'], ['🪻', 'Jacinto'], ['🪷', 'Flor de loto'], ['🌺', 'Hibisco'], ['🌸', 'Flor de cerezo'],
      ],
    }),
  },
  {
    id: 'personajes',
    name: 'Personajes y oficios',
    emoji: '🧙',
    color: '#ff6b6b',
    cards: emojiCards('personajes', {
      facil: [
        ['👮', 'Policía'], ['🥷', 'Ninja'], ['👸', 'Princesa'], ['👰', 'Novia'], ['👼', 'Ángel'], ['🎅', 'Papá Noel'],
        ['🦸', 'Superhéroe'], ['🧙', 'Mago'], ['🧚', 'Hada'], ['🧛', 'Vampiro'], ['🧜‍♀️', 'Sirena'], ['👨‍🍳', 'Cocinero'],
        ['👩‍🚀', 'Astronauta'], ['👨‍🚒', 'Bombero'], ['🤡', 'Payaso'], ['👻', 'Fantasma'], ['👽', 'Extraterrestre'], ['🤖', 'Robot'],
        ['💀', 'Calavera'], ['🤠', 'Vaquero'], ['👴', 'Abuelo'], ['👵', 'Abuela'], ['👶', 'Bebé'],
      ],
      media: [
        ['🕵️', 'Detective'], ['👷', 'Obrero'], ['🤴', 'Príncipe'], ['🤵', 'Novio'], ['🤶', 'Mamá Noel'], ['🦹', 'Supervillano'],
        ['🧝', 'Elfo'], ['🧟', 'Zombi'], ['👩‍⚕️', 'Médica'], ['👨‍🌾', 'Agricultor'], ['👨‍🔬', 'Científico'], ['🧑‍💻', 'Programador'],
        ['👨‍🎤', 'Cantante'], ['👩‍🎨', 'Pintora'], ['👨‍✈️', 'Piloto'], ['😈', 'Diablo'], ['🧒', 'Niño'], ['💃', 'Bailarina'],
        ['🕺', 'Bailarín'], ['👨‍👩‍👧', 'Familia'],
      ],
      dificil: [
        ['💂', 'Guardia real'], ['🧞', 'Genio'], ['🧌', 'Trol'], ['🧑‍🎓', 'Estudiante'], ['👩‍🏫', 'Profesora'], ['🧑‍⚖️', 'Juez'],
        ['👩‍🔧', 'Mecánica'], ['🧑‍🏭', 'Operario de fábrica'], ['🧑‍💼', 'Oficinista'], ['👹', 'Ogro'],
      ],
    }),
  },
  {
    id: 'banderas',
    name: 'Banderas',
    emoji: '🏳️',
    color: '#f472b6',
    note: 'Las banderas se ven en móviles; algunos ordenadores con Windows no las muestran.',
    cards: emojiCards('banderas', {
      facil: [
        ['🇩🇪', 'Alemania'], ['🇦🇷', 'Argentina'], ['🇦🇺', 'Australia'], ['🇧🇪', 'Bélgica'], ['🇧🇷', 'Brasil'], ['🇨🇦', 'Canadá'],
        ['🇨🇳', 'China'], ['🇰🇷', 'Corea del Sur'], ['🇪🇸', 'España'], ['🇺🇸', 'Estados Unidos'], ['🇫🇷', 'Francia'], ['🇬🇷', 'Grecia'],
        ['🇮🇳', 'India'], ['🇮🇪', 'Irlanda'], ['🇮🇱', 'Israel'], ['🇮🇹', 'Italia'], ['🇯🇵', 'Japón'], ['🇲🇦', 'Marruecos'],
        ['🇲🇽', 'México'], ['🇳🇱', 'Países Bajos'], ['🇵🇱', 'Polonia'], ['🇵🇹', 'Portugal'], ['🇬🇧', 'Reino Unido'], ['🇷🇺', 'Rusia'],
        ['🇸🇪', 'Suecia'], ['🇨🇭', 'Suiza'], ['🇹🇷', 'Turquía'], ['🇺🇦', 'Ucrania'], ['🇪🇺', 'Unión Europea'], ['🏴‍☠️', 'Bandera pirata'],
        ['🏁', 'Bandera de cuadros'], ['🏳️‍🌈', 'Bandera arcoíris'], ['🏳️', 'Bandera blanca'],
      ],
      media: [
        ['🇦🇱', 'Albania'], ['🇦🇩', 'Andorra'], ['🇸🇦', 'Arabia Saudí'], ['🇩🇿', 'Argelia'], ['🇦🇹', 'Austria'], ['🇧🇬', 'Bulgaria'],
        ['🇨🇿', 'Chequia'], ['🇨🇱', 'Chile'], ['🇨🇾', 'Chipre'], ['🇻🇦', 'Ciudad del Vaticano'], ['🇨🇴', 'Colombia'], ['🇰🇵', 'Corea del Norte'],
        ['🇨🇷', 'Costa Rica'], ['🇭🇷', 'Croacia'], ['🇨🇺', 'Cuba'], ['🇩🇰', 'Dinamarca'], ['🇪🇬', 'Egipto'], ['🇦🇪', 'Emiratos Árabes Unidos'],
        ['🇵🇭', 'Filipinas'], ['🇫🇮', 'Finlandia'], ['🇬🇮', 'Gibraltar'], ['🇭🇺', 'Hungría'], ['🇮🇩', 'Indonesia'], ['🇮🇷', 'Irán'],
        ['🇮🇸', 'Islandia'], ['🇮🇨', 'Islas Canarias'], ['🇯🇲', 'Jamaica'], ['🇰🇪', 'Kenia'], ['🇱🇧', 'Líbano'], ['🇱🇺', 'Luxemburgo'],
        ['🇲🇹', 'Malta'], ['🇲🇨', 'Mónaco'], ['🇳🇵', 'Nepal'], ['🇳🇬', 'Nigeria'], ['🇳🇴', 'Noruega'], ['🇳🇿', 'Nueva Zelanda'],
        ['🇵🇰', 'Pakistán'], ['🇵🇦', 'Panamá'], ['🇵🇪', 'Perú'], ['🇵🇷', 'Puerto Rico'], ['🇩🇴', 'República Dominicana'], ['🇷🇴', 'Rumanía'],
        ['🇷🇸', 'Serbia'], ['🇸🇬', 'Singapur'], ['🇿🇦', 'Sudáfrica'], ['🇹🇭', 'Tailandia'], ['🇹🇳', 'Túnez'], ['🇺🇾', 'Uruguay'],
        ['🇻🇪', 'Venezuela'], ['🇻🇳', 'Vietnam'], ['🇺🇳', 'Naciones Unidas'], ['🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'Inglaterra'], ['🏴󠁧󠁢󠁳󠁣󠁴󠁿', 'Escocia'], ['🏴󠁧󠁢󠁷󠁬󠁳󠁿', 'Gales'],
        ['🏳️‍⚧️', 'Bandera trans'],
      ],
      dificil: [
        ['🇦🇫', 'Afganistán'], ['🇦🇴', 'Angola'], ['🇦🇮', 'Anguila'], ['🇦🇶', 'Antártida'], ['🇦🇬', 'Antigua y Barbuda'], ['🇦🇲', 'Armenia'],
        ['🇦🇼', 'Aruba'], ['🇦🇿', 'Azerbaiyán'], ['🇧🇸', 'Bahamas'], ['🇧🇩', 'Bangladés'], ['🇧🇧', 'Barbados'], ['🇧🇭', 'Baréin'],
        ['🇧🇿', 'Belice'], ['🇧🇯', 'Benín'], ['🇧🇲', 'Bermudas'], ['🇧🇾', 'Bielorrusia'], ['🇧🇴', 'Bolivia'], ['🇧🇦', 'Bosnia y Herzegovina'],
        ['🇧🇼', 'Botsuana'], ['🇧🇳', 'Brunéi'], ['🇧🇫', 'Burkina Faso'], ['🇧🇮', 'Burundi'], ['🇧🇹', 'Bután'], ['🇨🇻', 'Cabo Verde'],
        ['🇰🇭', 'Camboya'], ['🇨🇲', 'Camerún'], ['🇶🇦', 'Catar'], ['🇹🇩', 'Chad'], ['🇰🇲', 'Comoras'], ['🇨🇮', 'Costa de Marfil'],
        ['🇨🇼', 'Curazao'], ['🇩🇲', 'Dominica'], ['🇪🇨', 'Ecuador'], ['🇸🇻', 'El Salvador'], ['🇪🇷', 'Eritrea'], ['🇸🇰', 'Eslovaquia'],
        ['🇸🇮', 'Eslovenia'], ['🇪🇪', 'Estonia'], ['🇸🇿', 'Esuatini'], ['🇪🇹', 'Etiopía'], ['🇫🇯', 'Fiyi'], ['🇬🇦', 'Gabón'],
        ['🇬🇲', 'Gambia'], ['🇬🇪', 'Georgia'], ['🇬🇭', 'Ghana'], ['🇬🇩', 'Granada'], ['🇬🇱', 'Groenlandia'], ['🇬🇺', 'Guam'],
        ['🇬🇹', 'Guatemala'], ['🇬🇬', 'Guernsey'], ['🇬🇳', 'Guinea'], ['🇬🇼', 'Guinea-Bisáu'], ['🇬🇶', 'Guinea Ecuatorial'], ['🇬🇾', 'Guyana'],
        ['🇭🇹', 'Haití'], ['🇭🇳', 'Honduras'], ['🇭🇰', 'Hong Kong'], ['🇮🇶', 'Irak'], ['🇮🇲', 'Isla de Man'], ['🇨🇽', 'Isla de Navidad'],
        ['🇳🇫', 'Isla Norfolk'], ['🇦🇽', 'Islas Åland'], ['🇰🇾', 'Islas Caimán'], ['🇨🇨', 'Islas Cocos'], ['🇨🇰', 'Islas Cook'], ['🇫🇴', 'Islas Feroe'],
        ['🇬🇸', 'Islas Georgias del Sur'], ['🇫🇰', 'Islas Malvinas'], ['🇲🇵', 'Islas Marianas del Norte'], ['🇲🇭', 'Islas Marshall'], ['🇵🇳', 'Islas Pitcairn'], ['🇸🇧', 'Islas Salomón'],
        ['🇹🇨', 'Islas Turcas y Caicos'], ['🇻🇬', 'Islas Vírgenes Británicas'], ['🇻🇮', 'Islas Vírgenes de EE. UU.'], ['🇯🇪', 'Jersey'], ['🇯🇴', 'Jordania'], ['🇰🇿', 'Kazajistán'],
        ['🇰🇬', 'Kirguistán'], ['🇰🇮', 'Kiribati'], ['🇽🇰', 'Kosovo'], ['🇰🇼', 'Kuwait'], ['🇱🇦', 'Laos'], ['🇱🇸', 'Lesoto'],
        ['🇱🇻', 'Letonia'], ['🇱🇷', 'Liberia'], ['🇱🇾', 'Libia'], ['🇱🇮', 'Liechtenstein'], ['🇱🇹', 'Lituania'], ['🇲🇴', 'Macao'],
        ['🇲🇰', 'Macedonia del Norte'], ['🇲🇬', 'Madagascar'], ['🇲🇾', 'Malasia'], ['🇲🇼', 'Malaui'], ['🇲🇻', 'Maldivas'], ['🇲🇱', 'Malí'],
        ['🇲🇺', 'Mauricio'], ['🇲🇷', 'Mauritania'], ['🇫🇲', 'Micronesia'], ['🇲🇩', 'Moldavia'], ['🇲🇳', 'Mongolia'], ['🇲🇪', 'Montenegro'],
        ['🇲🇸', 'Montserrat'], ['🇲🇿', 'Mozambique'], ['🇲🇲', 'Myanmar'], ['🇳🇦', 'Namibia'], ['🇳🇷', 'Nauru'], ['🇳🇮', 'Nicaragua'],
        ['🇳🇪', 'Níger'], ['🇳🇺', 'Niue'], ['🇴🇲', 'Omán'], ['🇵🇼', 'Palaos'], ['🇵🇸', 'Palestina'], ['🇵🇬', 'Papúa Nueva Guinea'],
        ['🇵🇾', 'Paraguay'], ['🇵🇫', 'Polinesia Francesa'], ['🇨🇫', 'República Centroafricana'], ['🇨🇬', 'República del Congo'], ['🇨🇩', 'República Democrática del Congo'], ['🇷🇼', 'Ruanda'],
        ['🇪🇭', 'Sáhara Occidental'], ['🇼🇸', 'Samoa'], ['🇦🇸', 'Samoa Americana'], ['🇰🇳', 'San Cristóbal y Nieves'], ['🇸🇲', 'San Marino'], ['🇻🇨', 'San Vicente y las Granadinas'],
        ['🇸🇭', 'Santa Elena'], ['🇱🇨', 'Santa Lucía'], ['🇸🇹', 'Santo Tomé y Príncipe'], ['🇸🇳', 'Senegal'], ['🇸🇨', 'Seychelles'], ['🇸🇱', 'Sierra Leona'],
        ['🇸🇽', 'Sint Maarten'], ['🇸🇾', 'Siria'], ['🇸🇴', 'Somalia'], ['🇱🇰', 'Sri Lanka'], ['🇸🇩', 'Sudán'], ['🇸🇸', 'Sudán del Sur'],
        ['🇸🇷', 'Surinam'], ['🇹🇼', 'Taiwán'], ['🇹🇿', 'Tanzania'], ['🇹🇯', 'Tayikistán'], ['🇮🇴', 'Territorio Británico del Océano Índico'], ['🇹🇱', 'Timor Oriental'],
        ['🇹🇬', 'Togo'], ['🇹🇰', 'Tokelau'], ['🇹🇴', 'Tonga'], ['🇹🇹', 'Trinidad y Tobago'], ['🇹🇲', 'Turkmenistán'], ['🇹🇻', 'Tuvalu'],
        ['🇺🇬', 'Uganda'], ['🇺🇿', 'Uzbekistán'], ['🇻🇺', 'Vanuatu'], ['🇾🇪', 'Yemen'], ['🇩🇯', 'Yibuti'], ['🇿🇲', 'Zambia'],
        ['🇿🇼', 'Zimbabue'],
      ],
    }),
  },
];

// ---------- Categorías en juego: las de serie y las creadas por los usuarios ----------

let ownCategories: ImageCategory[] = [];
/** Dentro de la sala de otro, sus categorías sustituyen a las propias. */
let roomCategories: ImageCategory[] | null = null;
let categories = IMAGE_CATEGORIES;
let cardIndex = new Map<string, { card: ImageCard; category: ImageCategory }>();
let photoIds = new Set<string>();
const listeners = new Set<() => void>();

function rebuild() {
  categories = [...(roomCategories ?? ownCategories), ...IMAGE_CATEGORIES];
  cardIndex = new Map(categories.flatMap((category) => category.cards.map((card) => [card.id, { card, category }])));
  photoIds = new Set(categories.flatMap((c) => c.cards.map(photoIdOf)).filter((id) => id !== undefined));
  listeners.forEach((fn) => fn());
}

export function subscribeCategories(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Todas las que se pueden elegir (primero las creadas por el usuario). La misma lista mientras no cambien. */
export const allCategories = () => categories;

export function setOwnCategories(list: ImageCategory[]) {
  ownCategories = list;
  rebuild();
}

/** Categorías recibidas del host; null al salir de su sala. */
export function setRoomCategories(list: ImageCategory[] | null) {
  roomCategories = list;
  rebuild();
}

/** ¿Está este móvil en la sala de otro? */
export const inOthersRoom = () => roomCategories !== null;

export function addRoomCategories(list: ImageCategory[]) {
  if (!roomCategories) return; // ya ha salido de la sala
  const others = roomCategories.filter((c) => !list.some((x) => x.id === c.id));
  setRoomCategories([...others, ...list]);
}

export function findCard(id: string | null | undefined): ImageCard | undefined {
  return id ? cardIndex.get(id)?.card : undefined;
}

export function categoryOfCard(id: string): ImageCategory | undefined {
  return cardIndex.get(id)?.category;
}

export function findCategories(ids: string[]): ImageCategory[] {
  return ids.map((id) => categories.find((c) => c.id === id)).filter((c): c is ImageCategory => Boolean(c));
}

/** Identificador de la foto de una carta: su hash o su ruta. Undefined si la carta es un emoji. */
export function photoIdOf(card: ImageCard): string | undefined {
  return card.photo ?? card.src;
}

/** Fotos de una categoría (vacío si es de emojis). */
export function photoIdsOf(categoryId: string): string[] {
  const ids = findCategories([categoryId]).flatMap((c) => c.cards.map(photoIdOf));
  return [...new Set(ids)].filter((id) => id !== undefined);
}

/** ¿Es la foto de alguna carta del juego? (Lo único que se acepta enviar o recibir entre móviles.) */
export function isKnownPhoto(id: string): boolean {
  return photoIds.has(id);
}

rebuild();
