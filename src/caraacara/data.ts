import type { ImageCard, ImageCategory } from './types';

/*
 * Categorías de Cara a Cara.
 *
 * Cada carta es un emoji o una foto. Para añadir fotos:
 *   1. Guarda las imágenes en public/img/<id-de-la-categoría>/ (mejor en .webp, ~600 px, < 80 KB).
 *   2. Crea la categoría con photoCards(), por ejemplo:
 *        cards: photoCards('monumentos', [['alhambra.webp', 'La Alhambra'], ['sagrada-familia.webp', 'Sagrada Familia']]),
 * Las imágenes se descargan antes de cada partida y quedan guardadas para jugar sin conexión.
 * Usa solo imágenes propias o con licencia libre.
 */

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function emojiCards(catId: string, list: [emoji: string, answer: string][]): ImageCard[] {
  return list.map(([emoji, answer]) => ({ id: `${catId}/${slug(answer)}`, emoji, answer }));
}

export function photoCards(catId: string, list: [file: string, answer: string][]): ImageCard[] {
  return list.map(([file, answer]) => ({ id: `${catId}/${slug(answer)}`, src: `./img/${catId}/${file}`, answer }));
}

export const IMAGE_CATEGORIES: ImageCategory[] = [
  {
    id: 'animales',
    name: 'Animales',
    emoji: '🦒',
    color: '#ffb347',
    cards: emojiCards('animales', [
      ['🐶', 'Perro'], ['🐩', 'Caniche'], ['🦮', 'Perro guía'], ['🐺', 'Lobo'], ['🦊', 'Zorro'], ['🦝', 'Mapache'],
      ['🐱', 'Gato'], ['🐈‍⬛', 'Gato negro'], ['🦁', 'León'], ['🐯', 'Tigre'], ['🐆', 'Leopardo'], ['🐴', 'Caballo'],
      ['🫎', 'Alce'], ['🫏', 'Burro'], ['🦄', 'Unicornio'], ['🦓', 'Cebra'], ['🦌', 'Ciervo'], ['🦬', 'Bisonte'],
      ['🐮', 'Vaca'], ['🐂', 'Buey'], ['🐃', 'Búfalo de agua'], ['🐷', 'Cerdo'], ['🐗', 'Jabalí'], ['🐏', 'Carnero'],
      ['🐑', 'Oveja'], ['🐐', 'Cabra'], ['🐪', 'Dromedario'], ['🐫', 'Camello'], ['🦙', 'Llama'], ['🦒', 'Jirafa'],
      ['🐘', 'Elefante'], ['🦣', 'Mamut'], ['🦏', 'Rinoceronte'], ['🦛', 'Hipopótamo'], ['🐭', 'Ratón'], ['🐀', 'Rata'],
      ['🐹', 'Hámster'], ['🐰', 'Conejo'], ['🐿️', 'Ardilla'], ['🦫', 'Castor'], ['🦔', 'Erizo'], ['🦇', 'Murciélago'],
      ['🐻', 'Oso'], ['🐻‍❄️', 'Oso polar'], ['🐨', 'Koala'], ['🐼', 'Panda'], ['🦥', 'Perezoso'], ['🦦', 'Nutria'],
      ['🦨', 'Mofeta'], ['🦘', 'Canguro'], ['🦡', 'Tejón'], ['🦃', 'Pavo'], ['🐔', 'Gallina'], ['🐓', 'Gallo'],
      ['🐤', 'Pollito'], ['🐦', 'Pájaro'], ['🐦‍⬛', 'Cuervo'], ['🐧', 'Pingüino'], ['🕊️', 'Paloma'], ['🦅', 'Águila'],
      ['🦆', 'Pato'], ['🦢', 'Cisne'], ['🦉', 'Búho'], ['🦤', 'Dodo'], ['🦩', 'Flamenco'], ['🦚', 'Pavo real'],
      ['🦜', 'Loro'], ['🪿', 'Ganso'], ['🐦‍🔥', 'Fénix'], ['🐸', 'Rana'], ['🐊', 'Cocodrilo'], ['🐢', 'Tortuga'],
      ['🦎', 'Lagarto'], ['🐍', 'Serpiente'], ['🐉', 'Dragón'], ['🦕', 'Dinosaurio'], ['🦖', 'Tiranosaurio'], ['🐳', 'Ballena'],
      ['🐬', 'Delfín'], ['🦭', 'Foca'], ['🐟', 'Pez'], ['🐠', 'Pez tropical'], ['🐡', 'Pez globo'], ['🦈', 'Tiburón'],
      ['🐙', 'Pulpo'], ['🐚', 'Caracola'], ['🪸', 'Coral'], ['🪼', 'Medusa'], ['🐌', 'Caracol'], ['🦋', 'Mariposa'],
      ['🐛', 'Oruga'], ['🐜', 'Hormiga'], ['🐝', 'Abeja'], ['🪲', 'Escarabajo'], ['🐞', 'Mariquita'], ['🦗', 'Grillo'],
      ['🪳', 'Cucaracha'], ['🕷️', 'Araña'], ['🦂', 'Escorpión'], ['🦟', 'Mosquito'], ['🪰', 'Mosca'], ['🪱', 'Gusano'],
      ['🦀', 'Cangrejo'], ['🦞', 'Langosta'], ['🦐', 'Gamba'], ['🦑', 'Calamar'], ['🦪', 'Ostra'], ['🐵', 'Mono'],
      ['🦍', 'Gorila'], ['🦧', 'Orangután'],
    ]),
  },
  {
    id: 'comida',
    name: 'Comida',
    emoji: '🍕',
    color: '#ffd93d',
    cards: emojiCards('comida', [
      ['🍇', 'Uvas'], ['🍈', 'Melón'], ['🍉', 'Sandía'], ['🍊', 'Mandarina'], ['🍋', 'Limón'], ['🍋‍🟩', 'Lima'],
      ['🍌', 'Plátano'], ['🍍', 'Piña'], ['🥭', 'Mango'], ['🍎', 'Manzana'], ['🍏', 'Manzana verde'], ['🍐', 'Pera'],
      ['🍑', 'Melocotón'], ['🍒', 'Cerezas'], ['🍓', 'Fresa'], ['🫐', 'Arándanos'], ['🥝', 'Kiwi'], ['🍅', 'Tomate'],
      ['🫒', 'Aceituna'], ['🥥', 'Coco'], ['🥑', 'Aguacate'], ['🍆', 'Berenjena'], ['🥔', 'Patata'], ['🥕', 'Zanahoria'],
      ['🌽', 'Maíz'], ['🌶️', 'Guindilla'], ['🫑', 'Pimiento'], ['🥒', 'Pepino'], ['🥬', 'Lechuga'], ['🥦', 'Brócoli'],
      ['🧄', 'Ajo'], ['🧅', 'Cebolla'], ['🍄', 'Seta'], ['🍄‍🟫', 'Champiñón'], ['🥜', 'Cacahuetes'], ['🫘', 'Judías'],
      ['🌰', 'Castaña'], ['🫚', 'Jengibre'], ['🫛', 'Guisantes'], ['🍞', 'Pan'], ['🥐', 'Cruasán'], ['🥖', 'Baguete'],
      ['🫓', 'Pan de pita'], ['🥨', 'Pretzel'], ['🥯', 'Bagel'], ['🥞', 'Tortitas'], ['🧇', 'Gofre'], ['🧀', 'Queso'],
      ['🍖', 'Carne con hueso'], ['🍗', 'Muslo de pollo'], ['🥩', 'Filete'], ['🥓', 'Beicon'], ['🍔', 'Hamburguesa'], ['🍟', 'Patatas fritas'],
      ['🍕', 'Pizza'], ['🌭', 'Perrito caliente'], ['🥪', 'Sándwich'], ['🌮', 'Taco'], ['🌯', 'Burrito'], ['🫔', 'Tamal'],
      ['🥙', 'Kebab'], ['🧆', 'Falafel'], ['🥚', 'Huevo'], ['🍳', 'Huevo frito'], ['🥘', 'Paella'], ['🍲', 'Guiso'],
      ['🫕', 'Fondue'], ['🥣', 'Cereales'], ['🥗', 'Ensalada'], ['🍿', 'Palomitas'], ['🧈', 'Mantequilla'], ['🧂', 'Sal'],
      ['🥫', 'Lata de conserva'], ['🍱', 'Bento'], ['🍘', 'Galleta de arroz'], ['🍙', 'Onigiri'], ['🍚', 'Cuenco de arroz'], ['🍛', 'Curry'],
      ['🍜', 'Ramen'], ['🍝', 'Espaguetis'], ['🍠', 'Boniato'], ['🍣', 'Sushi'], ['🍤', 'Gamba frita'], ['🥟', 'Empanadilla'],
      ['🥠', 'Galleta de la fortuna'], ['🥡', 'Comida para llevar'], ['🍦', 'Cucurucho de helado'], ['🍧', 'Granizado'], ['🍨', 'Copa de helado'], ['🍩', 'Dónut'],
      ['🍪', 'Galleta'], ['🎂', 'Tarta de cumpleaños'], ['🍰', 'Trozo de tarta'], ['🧁', 'Magdalena'], ['🥧', 'Pastel'], ['🍫', 'Chocolate'],
      ['🍬', 'Caramelo'], ['🍭', 'Piruleta'], ['🍮', 'Flan'], ['🍯', 'Miel'], ['🍼', 'Biberón'], ['🥛', 'Leche'],
      ['☕', 'Café'], ['🫖', 'Tetera'], ['🍵', 'Té'], ['🍶', 'Sake'], ['🍾', 'Champán'], ['🍷', 'Vino'],
      ['🍸', 'Cóctel'], ['🍹', 'Cóctel tropical'], ['🍺', 'Cerveza'], ['🥂', 'Brindis'], ['🥃', 'Whisky'], ['🥤', 'Refresco'],
      ['🧋', 'Té de burbujas'], ['🧃', 'Zumo'], ['🧉', 'Mate'], ['🧊', 'Cubito de hielo'],
    ]),
  },
  {
    id: 'objetos',
    name: 'Objetos',
    emoji: '🔑',
    color: '#4ecdc4',
    cards: emojiCards('objetos', [
      ['👓', 'Gafas'], ['🕶️', 'Gafas de sol'], ['🥽', 'Gafas protectoras'], ['🥼', 'Bata de laboratorio'], ['🦺', 'Chaleco reflectante'], ['👔', 'Corbata'],
      ['👕', 'Camiseta'], ['👖', 'Vaqueros'], ['🧣', 'Bufanda'], ['🧤', 'Guantes'], ['🧥', 'Abrigo'], ['🧦', 'Calcetines'],
      ['👗', 'Vestido'], ['👘', 'Kimono'], ['🥻', 'Sari'], ['🩱', 'Bañador'], ['🩲', 'Calzoncillos'], ['🩳', 'Pantalón corto'],
      ['👙', 'Bikini'], ['👚', 'Blusa'], ['🪭', 'Abanico'], ['👛', 'Monedero'], ['👜', 'Bolso'], ['🛍️', 'Bolsas de la compra'],
      ['🎒', 'Mochila'], ['🩴', 'Chanclas'], ['👞', 'Zapato'], ['👟', 'Zapatilla'], ['🥾', 'Bota de montaña'], ['🥿', 'Bailarinas'],
      ['👠', 'Tacón'], ['👡', 'Sandalia'], ['🩰', 'Zapatillas de ballet'], ['👢', 'Bota'], ['👑', 'Corona'], ['👒', 'Pamela'],
      ['🎩', 'Sombrero de copa'], ['🎓', 'Birrete'], ['🧢', 'Gorra'], ['🪖', 'Casco militar'], ['💄', 'Pintalabios'], ['💍', 'Anillo'],
      ['💎', 'Diamante'], ['📣', 'Megáfono'], ['📯', 'Corneta'], ['🔔', 'Campana'], ['🎤', 'Micrófono'], ['🎧', 'Auriculares'],
      ['📻', 'Radio'], ['🎷', 'Saxofón'], ['🪗', 'Acordeón'], ['🎸', 'Guitarra'], ['🎹', 'Piano'], ['🎺', 'Trompeta'],
      ['🎻', 'Violín'], ['🪕', 'Banjo'], ['🥁', 'Tambor'], ['🪇', 'Maracas'], ['🪈', 'Flauta'], ['📱', 'Móvil'],
      ['☎️', 'Teléfono'], ['📟', 'Busca'], ['📠', 'Fax'], ['🔋', 'Pila'], ['🔌', 'Enchufe'], ['💻', 'Portátil'],
      ['🖥️', 'Ordenador'], ['🖨️', 'Impresora'], ['⌨️', 'Teclado'], ['🖱️', 'Ratón de ordenador'], ['💾', 'Disquete'], ['💿', 'CD'],
      ['🧮', 'Ábaco'], ['🎥', 'Cámara de cine'], ['📽️', 'Proyector'], ['🎬', 'Claqueta'], ['📺', 'Televisión'], ['📷', 'Cámara de fotos'],
      ['📹', 'Videocámara'], ['📼', 'Cinta de vídeo'], ['🔍', 'Lupa'], ['🕯️', 'Vela'], ['💡', 'Bombilla'], ['🔦', 'Linterna'],
      ['🏮', 'Farolillo'], ['🪔', 'Lámpara de aceite'], ['📖', 'Libro'], ['📚', 'Libros'], ['📓', 'Cuaderno'], ['📜', 'Pergamino'],
      ['📰', 'Periódico'], ['🔖', 'Marcapáginas'], ['🏷️', 'Etiqueta'], ['💰', 'Bolsa de dinero'], ['🪙', 'Moneda'], ['💵', 'Billete'],
      ['💳', 'Tarjeta de crédito'], ['🧾', 'Tique'], ['✉️', 'Carta'], ['📦', 'Paquete'], ['📫', 'Buzón'], ['🗳️', 'Urna'],
      ['✏️', 'Lápiz'], ['✒️', 'Pluma estilográfica'], ['🖊️', 'Bolígrafo'], ['🖌️', 'Pincel'], ['🖍️', 'Cera de colores'], ['💼', 'Maletín'],
      ['📁', 'Carpeta'], ['📅', 'Calendario'], ['📋', 'Portapapeles'], ['📌', 'Chincheta'], ['📎', 'Clip'], ['📏', 'Regla'],
      ['📐', 'Escuadra'], ['✂️', 'Tijeras'], ['🗑️', 'Papelera'], ['🔒', 'Candado'], ['🔑', 'Llave'], ['🗝️', 'Llave antigua'],
      ['🔨', 'Martillo'], ['🪓', 'Hacha'], ['⛏️', 'Pico'], ['🗡️', 'Daga'], ['⚔️', 'Espadas'], ['🛡️', 'Escudo'],
      ['🪚', 'Sierra'], ['🔧', 'Llave inglesa'], ['🪛', 'Destornillador'], ['🔩', 'Tornillo'], ['⚙️', 'Engranaje'], ['⚖️', 'Balanza'],
      ['⛓️', 'Cadenas'], ['🪝', 'Gancho'], ['🧰', 'Caja de herramientas'], ['🧲', 'Imán'], ['🪜', 'Escalera de mano'], ['🔫', 'Pistola de agua'],
      ['💣', 'Bomba'], ['🧪', 'Tubo de ensayo'], ['🧫', 'Placa de Petri'], ['🧬', 'ADN'], ['🔬', 'Microscopio'], ['🔭', 'Telescopio'],
      ['📡', 'Antena parabólica'], ['💉', 'Jeringuilla'], ['💊', 'Pastilla'], ['🩹', 'Tirita'], ['🩼', 'Muleta'], ['🩺', 'Estetoscopio'],
      ['🩻', 'Radiografía'], ['🚪', 'Puerta'], ['🛗', 'Ascensor'], ['🪞', 'Espejo'], ['🪟', 'Ventana'], ['🛏️', 'Cama'],
      ['🛋️', 'Sofá'], ['🪑', 'Silla'], ['🚽', 'Váter'], ['🪠', 'Desatascador'], ['🚿', 'Ducha'], ['🛁', 'Bañera'],
      ['🪤', 'Ratonera'], ['🪒', 'Cuchilla de afeitar'], ['🧷', 'Imperdible'], ['🧹', 'Escoba'], ['🧺', 'Cesta'], ['🧻', 'Papel higiénico'],
      ['🪣', 'Cubo'], ['🧼', 'Jabón'], ['🫧', 'Burbujas'], ['🪥', 'Cepillo de dientes'], ['🧽', 'Esponja'], ['🧯', 'Extintor'],
      ['🛒', 'Carrito de la compra'], ['🪦', 'Lápida'], ['⚰️', 'Ataúd'], ['🏺', 'Ánfora'], ['🔮', 'Bola de cristal'], ['🪄', 'Varita mágica'],
      ['🎈', 'Globo'], ['🎁', 'Regalo'], ['🎀', 'Lazo'], ['🪅', 'Piñata'], ['🪆', 'Muñeca rusa'], ['🧸', 'Osito de peluche'],
      ['🪀', 'Yoyó'], ['🪁', 'Cometa'], ['🎮', 'Mando de videoconsola'], ['🕹️', 'Joystick'], ['🎲', 'Dado'], ['🧩', 'Puzle'],
      ['🃏', 'Comodín'], ['🎨', 'Paleta de pintor'], ['🧵', 'Hilo'], ['🪡', 'Aguja de coser'], ['🧶', 'Ovillo de lana'], ['🪢', 'Nudo'],
      ['⌚', 'Reloj'], ['⏰', 'Despertador'], ['⏳', 'Reloj de arena'], ['⏱️', 'Cronómetro'], ['🌡️', 'Termómetro'], ['☂️', 'Paraguas'],
      ['🧳', 'Maleta'], ['🔪', 'Cuchillo'], ['🍴', 'Cubiertos'], ['🥄', 'Cuchara'], ['🥢', 'Palillos chinos'], ['🫙', 'Tarro'],
      ['🧭', 'Brújula'], ['🗺️', 'Mapa'], ['🛟', 'Flotador'], ['⚓', 'Ancla'], ['🪩', 'Bola de discoteca'], ['🧱', 'Ladrillos'],
      ['🎟️', 'Entrada'], ['🪧', 'Pancarta'], ['🛎️', 'Timbre de recepción'], ['🪃', 'Bumerán'],
    ]),
  },
  {
    id: 'transporte',
    name: 'Transporte',
    emoji: '🚀',
    color: '#6c9cff',
    cards: emojiCards('transporte', [
      ['🚂', 'Tren de vapor'], ['🚃', 'Vagón de tren'], ['🚄', 'Tren de alta velocidad'], ['🚆', 'Tren'], ['🚇', 'Metro'], ['🚊', 'Tranvía'],
      ['🚝', 'Monorraíl'], ['🚠', 'Teleférico'], ['🚌', 'Autobús'], ['🚎', 'Trolebús'], ['🚐', 'Furgoneta'], ['🚑', 'Ambulancia'],
      ['🚒', 'Camión de bomberos'], ['🚓', 'Coche de policía'], ['🚕', 'Taxi'], ['🚗', 'Coche'], ['🚙', 'Todoterreno'], ['🛻', 'Camioneta'],
      ['🚚', 'Camión de reparto'], ['🚛', 'Camión'], ['🚜', 'Tractor'], ['🏎️', 'Coche de carreras'], ['🏍️', 'Moto'], ['🛵', 'Vespa'],
      ['🦽', 'Silla de ruedas'], ['🛺', 'Mototaxi'], ['🚲', 'Bicicleta'], ['🛴', 'Patinete'], ['🛹', 'Monopatín'], ['🛼', 'Patines'],
      ['🚏', 'Parada de autobús'], ['🛣️', 'Autopista'], ['🛤️', 'Vías del tren'], ['⛽', 'Gasolinera'], ['🛞', 'Rueda'], ['🚨', 'Sirena'],
      ['🚦', 'Semáforo'], ['🛑', 'Señal de stop'], ['🚧', 'Obras'], ['⛵', 'Velero'], ['🛶', 'Canoa'], ['🚤', 'Lancha'],
      ['🛳️', 'Crucero'], ['⛴️', 'Ferri'], ['🛥️', 'Yate'], ['🚢', 'Barco'], ['✈️', 'Avión'], ['🛩️', 'Avioneta'],
      ['🪂', 'Paracaídas'], ['🚁', 'Helicóptero'], ['🛰️', 'Satélite'], ['🚀', 'Cohete'], ['🛸', 'Ovni'],
    ]),
  },
  {
    id: 'deportes',
    name: 'Deportes',
    emoji: '⚽',
    color: '#22c55e',
    cards: emojiCards('deportes', [
      ['⚽', 'Fútbol'], ['⚾', 'Béisbol'], ['🥎', 'Sóftbol'], ['🏀', 'Baloncesto'], ['🏐', 'Voleibol'], ['🏈', 'Fútbol americano'],
      ['🏉', 'Rugby'], ['🎾', 'Tenis'], ['🥏', 'Frisbi'], ['🎳', 'Bolos'], ['🏏', 'Críquet'], ['🏑', 'Hockey sobre hierba'],
      ['🏒', 'Hockey sobre hielo'], ['🥍', 'Lacrosse'], ['🏓', 'Ping-pong'], ['🏸', 'Bádminton'], ['🥊', 'Boxeo'], ['🥋', 'Kárate'],
      ['🥅', 'Portería'], ['⛳', 'Golf'], ['⛸️', 'Patinaje sobre hielo'], ['🎣', 'Pesca'], ['🤿', 'Buceo'], ['🎿', 'Esquí'],
      ['🛷', 'Trineo'], ['🥌', 'Curling'], ['🎯', 'Dardos'], ['🎱', 'Billar'], ['🏹', 'Tiro con arco'], ['🏂', 'Snowboard'],
      ['🏄', 'Surf'], ['🏊', 'Natación'], ['🚣', 'Remo'], ['🤽', 'Waterpolo'], ['🚴', 'Ciclismo'], ['🚵', 'Ciclismo de montaña'],
      ['🤸', 'Gimnasia'], ['🤼', 'Lucha libre'], ['🤾', 'Balonmano'], ['🤺', 'Esgrima'], ['🏇', 'Hípica'], ['🧗', 'Escalada'],
      ['🏋️', 'Halterofilia'], ['🤹', 'Malabares'], ['🧘', 'Yoga'], ['🏃', 'Carrera'], ['♟️', 'Ajedrez'], ['🏆', 'Trofeo'],
      ['🥇', 'Medalla de oro'], ['🥈', 'Medalla de plata'], ['🥉', 'Medalla de bronce'], ['🏟️', 'Estadio'],
    ]),
  },
  {
    id: 'naturaleza',
    name: 'Naturaleza',
    emoji: '🌈',
    color: '#a78bfa',
    cards: emojiCards('naturaleza', [
      ['☀️', 'Sol'], ['🌙', 'Luna'], ['🌕', 'Luna llena'], ['⭐', 'Estrella'], ['🌠', 'Estrella fugaz'], ['🌌', 'Vía Láctea'],
      ['☁️', 'Nube'], ['⛅', 'Sol entre nubes'], ['🌧️', 'Lluvia'], ['⛈️', 'Tormenta'], ['🌨️', 'Nevada'], ['❄️', 'Copo de nieve'],
      ['⛄', 'Muñeco de nieve'], ['🌬️', 'Viento'], ['🌪️', 'Tornado'], ['🌫️', 'Niebla'], ['🌀', 'Huracán'], ['🌈', 'Arcoíris'],
      ['⚡', 'Rayo'], ['🔥', 'Fuego'], ['💧', 'Gota de agua'], ['🌊', 'Ola'], ['🌋', 'Volcán'], ['🏔️', 'Montaña nevada'],
      ['⛰️', 'Montaña'], ['🏕️', 'Acampada'], ['🏖️', 'Playa'], ['🏜️', 'Desierto'], ['🏝️', 'Isla'], ['🌍', 'Planeta Tierra'],
      ['🪐', 'Saturno'], ['☄️', 'Cometa'], ['🌅', 'Amanecer'], ['🌵', 'Cactus'], ['🎄', 'Árbol de Navidad'], ['🌲', 'Pino'],
      ['🌳', 'Árbol'], ['🌴', 'Palmera'], ['🪵', 'Tronco'], ['🌱', 'Brote'], ['☘️', 'Trébol'], ['🍀', 'Trébol de cuatro hojas'],
      ['🪴', 'Planta en maceta'], ['🎋', 'Bambú'], ['🍂', 'Hojas secas'], ['🍁', 'Hoja de arce'], ['🪺', 'Nido'], ['🌾', 'Espiga de trigo'],
      ['💐', 'Ramo de flores'], ['🌷', 'Tulipán'], ['🌹', 'Rosa'], ['🥀', 'Rosa marchita'], ['🪻', 'Jacinto'], ['🪷', 'Flor de loto'],
      ['🌺', 'Hibisco'], ['🌸', 'Flor de cerezo'], ['🌼', 'Margarita'], ['🌻', 'Girasol'], ['🪨', 'Roca'],
    ]),
  },
  {
    id: 'personajes',
    name: 'Personajes y oficios',
    emoji: '🧙',
    color: '#ff6b6b',
    cards: emojiCards('personajes', [
      ['👮', 'Policía'], ['🕵️', 'Detective'], ['💂', 'Guardia real'], ['🥷', 'Ninja'], ['👷', 'Obrero'], ['🤴', 'Príncipe'],
      ['👸', 'Princesa'], ['🤵', 'Novio'], ['👰', 'Novia'], ['👼', 'Ángel'], ['🎅', 'Papá Noel'], ['🤶', 'Mamá Noel'],
      ['🦸', 'Superhéroe'], ['🦹', 'Supervillano'], ['🧙', 'Mago'], ['🧚', 'Hada'], ['🧛', 'Vampiro'], ['🧜‍♀️', 'Sirena'],
      ['🧝', 'Elfo'], ['🧞', 'Genio'], ['🧟', 'Zombi'], ['🧌', 'Trol'], ['👩‍⚕️', 'Médica'], ['🧑‍🎓', 'Estudiante'],
      ['👩‍🏫', 'Profesora'], ['🧑‍⚖️', 'Juez'], ['👨‍🌾', 'Agricultor'], ['👨‍🍳', 'Cocinero'], ['👩‍🔧', 'Mecánica'], ['🧑‍🏭', 'Operario de fábrica'],
      ['🧑‍💼', 'Oficinista'], ['👨‍🔬', 'Científico'], ['🧑‍💻', 'Programador'], ['👨‍🎤', 'Cantante'], ['👩‍🎨', 'Pintora'], ['👨‍✈️', 'Piloto'],
      ['👩‍🚀', 'Astronauta'], ['👨‍🚒', 'Bombero'], ['🤡', 'Payaso'], ['👻', 'Fantasma'], ['👽', 'Extraterrestre'], ['🤖', 'Robot'],
      ['💀', 'Calavera'], ['👹', 'Ogro'], ['😈', 'Diablo'], ['🤠', 'Vaquero'], ['👴', 'Abuelo'], ['👵', 'Abuela'],
      ['👶', 'Bebé'], ['🧒', 'Niño'], ['💃', 'Bailarina'], ['🕺', 'Bailarín'], ['👨‍👩‍👧', 'Familia'],
    ]),
  },
  {
    id: 'banderas',
    name: 'Banderas',
    emoji: '🏳️',
    color: '#f472b6',
    note: 'Las banderas se ven en móviles; algunos ordenadores con Windows no las muestran.',
    cards: emojiCards('banderas', [
      ['🇦🇫', 'Afganistán'], ['🇦🇱', 'Albania'], ['🇩🇪', 'Alemania'], ['🇦🇩', 'Andorra'], ['🇦🇴', 'Angola'], ['🇦🇮', 'Anguila'],
      ['🇦🇶', 'Antártida'], ['🇦🇬', 'Antigua y Barbuda'], ['🇸🇦', 'Arabia Saudí'], ['🇩🇿', 'Argelia'], ['🇦🇷', 'Argentina'], ['🇦🇲', 'Armenia'],
      ['🇦🇼', 'Aruba'], ['🇦🇺', 'Australia'], ['🇦🇹', 'Austria'], ['🇦🇿', 'Azerbaiyán'], ['🇧🇸', 'Bahamas'], ['🇧🇩', 'Bangladés'],
      ['🇧🇧', 'Barbados'], ['🇧🇭', 'Baréin'], ['🇧🇪', 'Bélgica'], ['🇧🇿', 'Belice'], ['🇧🇯', 'Benín'], ['🇧🇲', 'Bermudas'],
      ['🇧🇾', 'Bielorrusia'], ['🇧🇴', 'Bolivia'], ['🇧🇦', 'Bosnia y Herzegovina'], ['🇧🇼', 'Botsuana'], ['🇧🇷', 'Brasil'], ['🇧🇳', 'Brunéi'],
      ['🇧🇬', 'Bulgaria'], ['🇧🇫', 'Burkina Faso'], ['🇧🇮', 'Burundi'], ['🇧🇹', 'Bután'], ['🇨🇻', 'Cabo Verde'], ['🇰🇭', 'Camboya'],
      ['🇨🇲', 'Camerún'], ['🇨🇦', 'Canadá'], ['🇶🇦', 'Catar'], ['🇹🇩', 'Chad'], ['🇨🇿', 'Chequia'], ['🇨🇱', 'Chile'],
      ['🇨🇳', 'China'], ['🇨🇾', 'Chipre'], ['🇻🇦', 'Ciudad del Vaticano'], ['🇨🇴', 'Colombia'], ['🇰🇲', 'Comoras'], ['🇰🇵', 'Corea del Norte'],
      ['🇰🇷', 'Corea del Sur'], ['🇨🇮', 'Costa de Marfil'], ['🇨🇷', 'Costa Rica'], ['🇭🇷', 'Croacia'], ['🇨🇺', 'Cuba'], ['🇨🇼', 'Curazao'],
      ['🇩🇰', 'Dinamarca'], ['🇩🇲', 'Dominica'], ['🇪🇨', 'Ecuador'], ['🇪🇬', 'Egipto'], ['🇸🇻', 'El Salvador'], ['🇦🇪', 'Emiratos Árabes Unidos'],
      ['🇪🇷', 'Eritrea'], ['🇸🇰', 'Eslovaquia'], ['🇸🇮', 'Eslovenia'], ['🇪🇸', 'España'], ['🇺🇸', 'Estados Unidos'], ['🇪🇪', 'Estonia'],
      ['🇸🇿', 'Esuatini'], ['🇪🇹', 'Etiopía'], ['🇵🇭', 'Filipinas'], ['🇫🇮', 'Finlandia'], ['🇫🇯', 'Fiyi'], ['🇫🇷', 'Francia'],
      ['🇬🇦', 'Gabón'], ['🇬🇲', 'Gambia'], ['🇬🇪', 'Georgia'], ['🇬🇭', 'Ghana'], ['🇬🇮', 'Gibraltar'], ['🇬🇩', 'Granada'],
      ['🇬🇷', 'Grecia'], ['🇬🇱', 'Groenlandia'], ['🇬🇺', 'Guam'], ['🇬🇹', 'Guatemala'], ['🇬🇬', 'Guernsey'], ['🇬🇳', 'Guinea'],
      ['🇬🇼', 'Guinea-Bisáu'], ['🇬🇶', 'Guinea Ecuatorial'], ['🇬🇾', 'Guyana'], ['🇭🇹', 'Haití'], ['🇭🇳', 'Honduras'], ['🇭🇰', 'Hong Kong'],
      ['🇭🇺', 'Hungría'], ['🇮🇳', 'India'], ['🇮🇩', 'Indonesia'], ['🇮🇶', 'Irak'], ['🇮🇷', 'Irán'], ['🇮🇪', 'Irlanda'],
      ['🇮🇲', 'Isla de Man'], ['🇨🇽', 'Isla de Navidad'], ['🇳🇫', 'Isla Norfolk'], ['🇮🇸', 'Islandia'], ['🇦🇽', 'Islas Åland'], ['🇰🇾', 'Islas Caimán'],
      ['🇮🇨', 'Islas Canarias'], ['🇨🇨', 'Islas Cocos'], ['🇨🇰', 'Islas Cook'], ['🇫🇴', 'Islas Feroe'], ['🇬🇸', 'Islas Georgias del Sur'], ['🇫🇰', 'Islas Malvinas'],
      ['🇲🇵', 'Islas Marianas del Norte'], ['🇲🇭', 'Islas Marshall'], ['🇵🇳', 'Islas Pitcairn'], ['🇸🇧', 'Islas Salomón'], ['🇹🇨', 'Islas Turcas y Caicos'], ['🇻🇬', 'Islas Vírgenes Británicas'],
      ['🇻🇮', 'Islas Vírgenes de EE. UU.'], ['🇮🇱', 'Israel'], ['🇮🇹', 'Italia'], ['🇯🇲', 'Jamaica'], ['🇯🇵', 'Japón'], ['🇯🇪', 'Jersey'],
      ['🇯🇴', 'Jordania'], ['🇰🇿', 'Kazajistán'], ['🇰🇪', 'Kenia'], ['🇰🇬', 'Kirguistán'], ['🇰🇮', 'Kiribati'], ['🇽🇰', 'Kosovo'],
      ['🇰🇼', 'Kuwait'], ['🇱🇦', 'Laos'], ['🇱🇸', 'Lesoto'], ['🇱🇻', 'Letonia'], ['🇱🇧', 'Líbano'], ['🇱🇷', 'Liberia'],
      ['🇱🇾', 'Libia'], ['🇱🇮', 'Liechtenstein'], ['🇱🇹', 'Lituania'], ['🇱🇺', 'Luxemburgo'], ['🇲🇴', 'Macao'], ['🇲🇰', 'Macedonia del Norte'],
      ['🇲🇬', 'Madagascar'], ['🇲🇾', 'Malasia'], ['🇲🇼', 'Malaui'], ['🇲🇻', 'Maldivas'], ['🇲🇱', 'Malí'], ['🇲🇹', 'Malta'],
      ['🇲🇦', 'Marruecos'], ['🇲🇺', 'Mauricio'], ['🇲🇷', 'Mauritania'], ['🇲🇽', 'México'], ['🇫🇲', 'Micronesia'], ['🇲🇩', 'Moldavia'],
      ['🇲🇨', 'Mónaco'], ['🇲🇳', 'Mongolia'], ['🇲🇪', 'Montenegro'], ['🇲🇸', 'Montserrat'], ['🇲🇿', 'Mozambique'], ['🇲🇲', 'Myanmar'],
      ['🇳🇦', 'Namibia'], ['🇳🇷', 'Nauru'], ['🇳🇵', 'Nepal'], ['🇳🇮', 'Nicaragua'], ['🇳🇪', 'Níger'], ['🇳🇬', 'Nigeria'],
      ['🇳🇺', 'Niue'], ['🇳🇴', 'Noruega'], ['🇳🇿', 'Nueva Zelanda'], ['🇴🇲', 'Omán'], ['🇳🇱', 'Países Bajos'], ['🇵🇰', 'Pakistán'],
      ['🇵🇼', 'Palaos'], ['🇵🇸', 'Palestina'], ['🇵🇦', 'Panamá'], ['🇵🇬', 'Papúa Nueva Guinea'], ['🇵🇾', 'Paraguay'], ['🇵🇪', 'Perú'],
      ['🇵🇫', 'Polinesia Francesa'], ['🇵🇱', 'Polonia'], ['🇵🇹', 'Portugal'], ['🇵🇷', 'Puerto Rico'], ['🇬🇧', 'Reino Unido'], ['🇨🇫', 'República Centroafricana'],
      ['🇨🇬', 'República del Congo'], ['🇨🇩', 'República Democrática del Congo'], ['🇩🇴', 'República Dominicana'], ['🇷🇼', 'Ruanda'], ['🇷🇴', 'Rumanía'], ['🇷🇺', 'Rusia'],
      ['🇪🇭', 'Sáhara Occidental'], ['🇼🇸', 'Samoa'], ['🇦🇸', 'Samoa Americana'], ['🇰🇳', 'San Cristóbal y Nieves'], ['🇸🇲', 'San Marino'], ['🇻🇨', 'San Vicente y las Granadinas'],
      ['🇸🇭', 'Santa Elena'], ['🇱🇨', 'Santa Lucía'], ['🇸🇹', 'Santo Tomé y Príncipe'], ['🇸🇳', 'Senegal'], ['🇷🇸', 'Serbia'], ['🇸🇨', 'Seychelles'],
      ['🇸🇱', 'Sierra Leona'], ['🇸🇬', 'Singapur'], ['🇸🇽', 'Sint Maarten'], ['🇸🇾', 'Siria'], ['🇸🇴', 'Somalia'], ['🇱🇰', 'Sri Lanka'],
      ['🇿🇦', 'Sudáfrica'], ['🇸🇩', 'Sudán'], ['🇸🇸', 'Sudán del Sur'], ['🇸🇪', 'Suecia'], ['🇨🇭', 'Suiza'], ['🇸🇷', 'Surinam'],
      ['🇹🇭', 'Tailandia'], ['🇹🇼', 'Taiwán'], ['🇹🇿', 'Tanzania'], ['🇹🇯', 'Tayikistán'], ['🇮🇴', 'Territorio Británico del Océano Índico'], ['🇹🇱', 'Timor Oriental'],
      ['🇹🇬', 'Togo'], ['🇹🇰', 'Tokelau'], ['🇹🇴', 'Tonga'], ['🇹🇹', 'Trinidad y Tobago'], ['🇹🇳', 'Túnez'], ['🇹🇲', 'Turkmenistán'],
      ['🇹🇷', 'Turquía'], ['🇹🇻', 'Tuvalu'], ['🇺🇦', 'Ucrania'], ['🇺🇬', 'Uganda'], ['🇺🇾', 'Uruguay'], ['🇺🇿', 'Uzbekistán'],
      ['🇻🇺', 'Vanuatu'], ['🇻🇪', 'Venezuela'], ['🇻🇳', 'Vietnam'], ['🇾🇪', 'Yemen'], ['🇩🇯', 'Yibuti'], ['🇿🇲', 'Zambia'],
      ['🇿🇼', 'Zimbabue'], ['🇺🇳', 'Naciones Unidas'], ['🇪🇺', 'Unión Europea'], ['🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'Inglaterra'], ['🏴󠁧󠁢󠁳󠁣󠁴󠁿', 'Escocia'], ['🏴󠁧󠁢󠁷󠁬󠁳󠁿', 'Gales'],
      ['🏴‍☠️', 'Bandera pirata'], ['🏁', 'Bandera de cuadros'], ['🏳️‍🌈', 'Bandera arcoíris'], ['🏳️‍⚧️', 'Bandera trans'], ['🏳️', 'Bandera blanca'],
    ]),
  },
];

const CARD_INDEX = new Map<string, { card: ImageCard; category: ImageCategory }>();
for (const category of IMAGE_CATEGORIES) for (const card of category.cards) CARD_INDEX.set(card.id, { card, category });

export function findCard(id: string | null | undefined): ImageCard | undefined {
  return id ? CARD_INDEX.get(id)?.card : undefined;
}

export function categoryOfCard(id: string): ImageCategory | undefined {
  return CARD_INDEX.get(id)?.category;
}

export function findCategories(ids: string[]): ImageCategory[] {
  return ids.map((id) => IMAGE_CATEGORIES.find((c) => c.id === id)).filter((c): c is ImageCategory => Boolean(c));
}
