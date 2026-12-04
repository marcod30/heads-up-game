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
      ['🐶', 'Perro'], ['🐱', 'Gato'], ['🐭', 'Ratón'], ['🐰', 'Conejo'], ['🦊', 'Zorro'], ['🐻', 'Oso'],
      ['🐼', 'Panda'], ['🐨', 'Koala'], ['🐯', 'Tigre'], ['🦁', 'León'], ['🐮', 'Vaca'], ['🐷', 'Cerdo'],
      ['🐸', 'Rana'], ['🐵', 'Mono'], ['🐔', 'Gallina'], ['🐧', 'Pingüino'], ['🦉', 'Búho'], ['🦆', 'Pato'],
      ['🦅', 'Águila'], ['🐴', 'Caballo'], ['🦄', 'Unicornio'], ['🐝', 'Abeja'], ['🐌', 'Caracol'], ['🦋', 'Mariposa'],
      ['🐞', 'Mariquita'], ['🐢', 'Tortuga'], ['🐍', 'Serpiente'], ['🐙', 'Pulpo'], ['🦀', 'Cangrejo'], ['🐬', 'Delfín'],
      ['🐳', 'Ballena'], ['🦈', 'Tiburón'], ['🐘', 'Elefante'], ['🦒', 'Jirafa'], ['🦓', 'Cebra'], ['🦘', 'Canguro'],
      ['🦩', 'Flamenco'], ['🦔', 'Erizo'], ['🐿️', 'Ardilla'], ['🦇', 'Murciélago'], ['🐊', 'Cocodrilo'], ['🦜', 'Loro'],
    ]),
  },
  {
    id: 'comida',
    name: 'Comida',
    emoji: '🍕',
    color: '#ffd93d',
    cards: emojiCards('comida', [
      ['🍎', 'Manzana'], ['🍌', 'Plátano'], ['🍇', 'Uvas'], ['🍓', 'Fresa'], ['🍉', 'Sandía'], ['🍍', 'Piña'],
      ['🥝', 'Kiwi'], ['🍒', 'Cerezas'], ['🍋', 'Limón'], ['🍑', 'Melocotón'], ['🥥', 'Coco'], ['🥑', 'Aguacate'],
      ['🍆', 'Berenjena'], ['🥕', 'Zanahoria'], ['🌽', 'Maíz'], ['🥦', 'Brócoli'], ['🍄', 'Seta'], ['🧅', 'Cebolla'],
      ['🧄', 'Ajo'], ['🥔', 'Patata'], ['🍞', 'Pan'], ['🥐', 'Cruasán'], ['🧀', 'Queso'], ['🥚', 'Huevo'],
      ['🍔', 'Hamburguesa'], ['🍟', 'Patatas fritas'], ['🍕', 'Pizza'], ['🌭', 'Perrito caliente'], ['🌮', 'Taco'],
      ['🍣', 'Sushi'], ['🍝', 'Espaguetis'], ['🍦', 'Helado'], ['🍩', 'Dónut'], ['🍪', 'Galleta'], ['🎂', 'Tarta'],
      ['🍫', 'Chocolate'], ['🍿', 'Palomitas'], ['🥘', 'Paella'], ['🥞', 'Tortitas'], ['🍤', 'Gamba frita'],
    ]),
  },
  {
    id: 'objetos',
    name: 'Objetos',
    emoji: '🔑',
    color: '#4ecdc4',
    cards: emojiCards('objetos', [
      ['⌚', 'Reloj'], ['📱', 'Móvil'], ['💻', 'Portátil'], ['📷', 'Cámara de fotos'], ['📺', 'Televisión'],
      ['💡', 'Bombilla'], ['🔦', 'Linterna'], ['🕯️', 'Vela'], ['🔑', 'Llave'], ['🔨', 'Martillo'], ['✂️', 'Tijeras'],
      ['📎', 'Clip'], ['📌', 'Chincheta'], ['✏️', 'Lápiz'], ['📚', 'Libros'], ['✉️', 'Carta'], ['🎁', 'Regalo'],
      ['🎈', 'Globo'], ['🧸', 'Osito de peluche'], ['🪑', 'Silla'], ['🛏️', 'Cama'], ['🚪', 'Puerta'], ['🧲', 'Imán'],
      ['🔒', 'Candado'], ['☂️', 'Paraguas'], ['👓', 'Gafas'], ['🎒', 'Mochila'], ['👑', 'Corona'], ['💍', 'Anillo'],
      ['🧦', 'Calcetines'], ['👟', 'Zapatilla'], ['🎩', 'Sombrero de copa'], ['🧤', 'Guantes'], ['🧻', 'Papel higiénico'],
      ['🔔', 'Campana'], ['⚓', 'Ancla'], ['🎸', 'Guitarra'], ['🥁', 'Tambor'], ['🎺', 'Trompeta'], ['🎻', 'Violín'],
    ]),
  },
  {
    id: 'transporte',
    name: 'Transporte',
    emoji: '🚀',
    color: '#6c9cff',
    cards: emojiCards('transporte', [
      ['🚗', 'Coche'], ['🚕', 'Taxi'], ['🚌', 'Autobús'], ['🚑', 'Ambulancia'], ['🚒', 'Camión de bomberos'],
      ['🚓', 'Coche de policía'], ['🚜', 'Tractor'], ['🏍️', 'Moto'], ['🚲', 'Bicicleta'], ['🛴', 'Patinete'],
      ['🚂', 'Tren de vapor'], ['🚇', 'Metro'], ['🚁', 'Helicóptero'], ['✈️', 'Avión'], ['🚀', 'Cohete'], ['🛸', 'Ovni'],
      ['⛵', 'Velero'], ['🚤', 'Lancha'], ['🚢', 'Barco'], ['🛶', 'Canoa'], ['🚠', 'Teleférico'], ['🛹', 'Monopatín'],
      ['🚛', 'Camión'], ['🏎️', 'Coche de carreras'], ['🚐', 'Furgoneta'], ['🚦', 'Semáforo'], ['🪂', 'Paracaídas'],
      ['🚃', 'Tranvía'], ['🛳️', 'Crucero'], ['🛵', 'Vespa'],
    ]),
  },
  {
    id: 'deportes',
    name: 'Deportes',
    emoji: '⚽',
    color: '#22c55e',
    cards: emojiCards('deportes', [
      ['⚽', 'Fútbol'], ['🏀', 'Baloncesto'], ['🏈', 'Fútbol americano'], ['⚾', 'Béisbol'], ['🎾', 'Tenis'],
      ['🏐', 'Voleibol'], ['🏉', 'Rugby'], ['🎱', 'Billar'], ['🏓', 'Ping-pong'], ['🏸', 'Bádminton'], ['🏒', 'Hockey'],
      ['⛳', 'Golf'], ['🏹', 'Tiro con arco'], ['🎣', 'Pesca'], ['🥊', 'Boxeo'], ['🥋', 'Kárate'], ['⛸️', 'Patinaje'],
      ['🎿', 'Esquí'], ['🏂', 'Snowboard'], ['🏄', 'Surf'], ['🏊', 'Natación'], ['🚴', 'Ciclismo'], ['🏋️', 'Halterofilia'],
      ['🤺', 'Esgrima'], ['🏇', 'Hípica'], ['🧗', 'Escalada'], ['🤸', 'Gimnasia'], ['🎳', 'Bolos'], ['🎯', 'Dardos'],
      ['♟️', 'Ajedrez'], ['🤿', 'Buceo'],
    ]),
  },
  {
    id: 'naturaleza',
    name: 'Naturaleza',
    emoji: '🌈',
    color: '#a78bfa',
    cards: emojiCards('naturaleza', [
      ['☀️', 'Sol'], ['🌙', 'Luna'], ['⭐', 'Estrella'], ['☁️', 'Nube'], ['🌧️', 'Lluvia'], ['⛈️', 'Tormenta'],
      ['❄️', 'Copo de nieve'], ['⛄', 'Muñeco de nieve'], ['🌈', 'Arcoíris'], ['🌪️', 'Tornado'], ['🌊', 'Ola'],
      ['🔥', 'Fuego'], ['🌋', 'Volcán'], ['🏔️', 'Montaña'], ['🏝️', 'Isla'], ['🌵', 'Cactus'], ['🌴', 'Palmera'],
      ['🌲', 'Pino'], ['🍁', 'Hoja de arce'], ['🌻', 'Girasol'], ['🌹', 'Rosa'], ['🌷', 'Tulipán'], ['🍀', 'Trébol'],
      ['🌍', 'Planeta Tierra'], ['☄️', 'Cometa'], ['⚡', 'Rayo'], ['💧', 'Gota de agua'], ['🌰', 'Castaña'],
    ]),
  },
  {
    id: 'personajes',
    name: 'Personajes y oficios',
    emoji: '🧙',
    color: '#ff6b6b',
    cards: emojiCards('personajes', [
      ['👮', 'Policía'], ['👨‍🚒', 'Bombero'], ['👩‍⚕️', 'Médica'], ['👨‍🍳', 'Cocinero'], ['👩‍🏫', 'Profesora'],
      ['👨‍🌾', 'Agricultor'], ['👩‍🔧', 'Mecánica'], ['👨‍🔬', 'Científico'], ['👩‍🚀', 'Astronauta'], ['👨‍✈️', 'Piloto'],
      ['👩‍🎨', 'Pintora'], ['👨‍🎤', 'Cantante'], ['🕵️', 'Detective'], ['👷', 'Obrero'], ['🤴', 'Príncipe'],
      ['👸', 'Princesa'], ['🧙', 'Mago'], ['🧛', 'Vampiro'], ['🧜‍♀️', 'Sirena'], ['🦸', 'Superhéroe'],
      ['🧑‍⚖️', 'Juez'], ['🧑‍💻', 'Programador'], ['🥷', 'Ninja'], ['🤡', 'Payaso'], ['🎅', 'Papá Noel'],
      ['🧟', 'Zombi'], ['🧚', 'Hada'], ['👻', 'Fantasma'], ['👽', 'Extraterrestre'], ['🤖', 'Robot'],
    ]),
  },
  {
    id: 'banderas',
    name: 'Banderas',
    emoji: '🏳️',
    color: '#f472b6',
    note: 'Las banderas se ven en móviles; algunos ordenadores con Windows no las muestran.',
    cards: emojiCards('banderas', [
      ['🇪🇸', 'España'], ['🇫🇷', 'Francia'], ['🇮🇹', 'Italia'], ['🇩🇪', 'Alemania'], ['🇵🇹', 'Portugal'],
      ['🇬🇧', 'Reino Unido'], ['🇮🇪', 'Irlanda'], ['🇺🇸', 'Estados Unidos'], ['🇨🇦', 'Canadá'], ['🇲🇽', 'México'],
      ['🇦🇷', 'Argentina'], ['🇧🇷', 'Brasil'], ['🇨🇴', 'Colombia'], ['🇨🇱', 'Chile'], ['🇵🇪', 'Perú'], ['🇺🇾', 'Uruguay'],
      ['🇯🇵', 'Japón'], ['🇨🇳', 'China'], ['🇰🇷', 'Corea del Sur'], ['🇮🇳', 'India'], ['🇦🇺', 'Australia'],
      ['🇸🇪', 'Suecia'], ['🇳🇴', 'Noruega'], ['🇫🇮', 'Finlandia'], ['🇩🇰', 'Dinamarca'], ['🇳🇱', 'Países Bajos'],
      ['🇧🇪', 'Bélgica'], ['🇨🇭', 'Suiza'], ['🇦🇹', 'Austria'], ['🇬🇷', 'Grecia'], ['🇹🇷', 'Turquía'], ['🇲🇦', 'Marruecos'],
      ['🇪🇬', 'Egipto'], ['🇿🇦', 'Sudáfrica'], ['🇯🇲', 'Jamaica'], ['🇨🇺', 'Cuba'], ['🇵🇱', 'Polonia'], ['🇺🇦', 'Ucrania'],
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
