# ¿Uno más?

Juegos web para jugar en grupo con el móvil. Incluye dos: **¡Adivina!** y **Cara a Cara**.

Es una PWA hecha con React, Vite y TypeScript, sin backend: se juega desde el navegador, se puede instalar en el móvil y funciona sin conexión.

## ¡Adivina!

Es el juego con el que se abre la app, al estilo *Heads Up!*: quien adivina se pone el móvil en la frente, el resto le describe la palabra y, al girar el móvil, se marca acierto o se pasa a la siguiente.

## Cara a Cara

Segundo juego de la app, accesible desde el menú (☰) de arriba a la derecha. Son duelos de imágenes contrarreloj: cada jugador tiene su propio reloj (30–90 s), que solo corre en su turno. Al acertar, el reloj se para y le toca al rival; pasar o fallar bloquea al jugador 3 s mientras su reloj sigue corriendo. Pierde quien se queda sin tiempo.

Dentro de cada duelo la dificultad va subiendo: cada carta está clasificada como fácil, media o difícil, y salen primero las fáciles, luego las medias y al final las difíciles (barajadas dentro de cada nivel).

- **En este móvil** (funciona sin internet): dos jugadores frente a frente con la pantalla partida, un duelo en la categoría elegida. Se responde en voz alta y se toca «¡Acierto!».
- **En red** (sala con código o QR): el host elige categorías, tiempo y modo, y los duelos se sortean. Se juega una categoría por duelo, en orden aleatorio, y se repiten si hay más duelos que categorías; con «🎲 Cualquiera», cada duelo se juega en una categoría al azar entre todas.
  - *En voz alta*: se responde hablando y el resto de jugadores vota si la respuesta era buena o mala; el recuento se ve al final. Tras un acierto hay una pausa de 2 s (se ve la respuesta) antes de que corra el reloj del rival.
    - *Con juez* (activado por defecto, se cambia en la sala): el juez ve la imagen, la respuesta y los botones de acierto y pasar; los demás jugadores solo ven la imagen y los relojes. Con dos jugadores arbitra el rival de quien tiene el turno, así que el papel cambia con cada acierto (al pasar, no). Con tres o más, el host elige un juez fijo (puede ser él mismo), que arbitra todos los duelos y no juega, o deja que el papel rote entre quienes no juegan cada duelo. Si el juez se desconecta, arbitra otro mientras tanto; si solo quedan los dos del duelo, se arbitran el uno al otro, y si uno de ellos se desconecta, el otro marca sus aciertos.
  - *4 opciones*: el jugador toca la respuesta correcta.
  - Formato: *eliminatoria* o *rey de la pista*. En los dos, a quien pierde un duelo se le avisa en sus pantallas de que está eliminado.

El modo en red usa WebRTC con [PeerJS](https://peerjs.com/): el servidor público de PeerJS solo sirve para que los móviles se encuentren; después los datos van directos entre ellos. Hace falta que estén en la misma Wi-Fi (o conectados al punto de acceso de un móvil que comparta datos). El móvil del host guarda la partida: si se cierra, la sala termina.

La música de los duelos es una pieza propia para cuerdas y tambores, sintetizada con Web Audio (no hay archivos de audio). Va a más con el duelo: tranquila, tensa cuando alguien ha gastado un tercio de su reloj, muy tensa cuando a alguien le queda un tercio, y un clímax en los últimos 5 segundos que acaba en un golpe de tambor.

### Orden de las categorías

En los dos juegos se elige con un desplegable, que recuerda la última opción de cada uno: alfabético (A-Z o Z-A), por defecto primero, propias primero o por número de palabras o respuestas. Los empates van siempre de la A a la Z.

### Copias de seguridad

En los Ajustes de cada juego se puede guardar un `.zip` con sus categorías propias y restaurarlo en ese móvil o en otro. Contiene `categorias.json` y, en Cara a Cara, las fotos en `fotos/`. Al restaurar se añaden las que falten; si una ya existe y es distinta, se pregunta antes de sustituirla. No se borra ninguna otra. El borrador a medias no se incluye.

### Compartir categorías

En «Crear», «Compartir» deja marcar una o varias categorías propias y abre el menú de compartir del móvil (si el navegador no lo permite, descarga el archivo). Quien lo recibe lo guarda y lo abre con «Importar»; si ya tiene la categoría y es distinta, se pregunta antes de sustituirla. «Importar» acepta también las copias `.zip`.

- **¡Adivina!**: un `.csv` con las columnas Categoría, Emoji, Color, Palabra e Id, una fila por palabra. Se puede editar en Excel; solo son obligatorias Categoría y Palabra.
- **Cara a Cara**: un `.txt` con los datos y las fotos en base64. No es un `.zip` porque Chrome no deja compartirlos.

### Categorías propias

En la pestaña «Crear» cada usuario puede hacer sus categorías con fotos: nombre, emoji, color (o uno al azar, que se decide al guardar) y varias fotos de la galería de golpe. Después se repasan una a una: se escribe la respuesta (30 caracteres como máximo) y, al tocar la dificultad, se pasa a la siguiente. Las dos cosas son obligatorias y hacen falta al menos 4 imágenes; el máximo son 300 por categoría (las que ya tuvieran más las conservan, pero no se les pueden añadir).

Se guardan solo en ese móvil (IndexedDB), con las fotos reducidas a 600 px, igual que el borrador de la que esté a medias. En red, el host envía a los demás los datos de sus categorías y las fotos; al salir de la sala, cada invitado se queda con las que se hayan jugado y no tuviera, y el resto se borra de su móvil. Si desactiva «Conservar las que juegues» (en Ajustes), se borran todas.

### Añadir categorías de serie con fotos

Las categorías están en `src/caraacara/data.ts`. Las de serie usan emojis; para usar fotos, guárdalas en `public/img/<categoría>/` (mejor `.webp`, unos 600 px y menos de 80 KB) y crea la categoría con `photoCards()`, repartiendo las cartas en los niveles `facil`, `media` y `dificil`. Se descargan antes de cada partida y quedan guardadas para jugar sin conexión. En red, las que un móvil no consiga descargar se las envía el host directamente, mientras se juega si hace falta. Con «Sincronizar antes de cada duelo» (en Ajustes; desactivado por defecto), las salas que crea ese móvil esperan a que todos tengan las imágenes del duelo antes de empezarlo y muestran el progreso. Usa solo imágenes propias o con licencia libre.

## Desarrollo

```bash
npm install
npm run dev
```

Se publica automáticamente en GitHub Pages con cada cambio en `main`.

### Versiones

La versión es la fecha y hora (UTC) de la compilación: se ve al final de los Ajustes y se publica en `version.json`. La app mira si hay una más nueva al abrirse, al volver a ella y al cambiar de juego. En la portada, si no hay nada a medias, se recarga sola; en el resto de pantallas avisa con un botón, salvo en mitad de una partida.

En red, el host ve quién tiene una versión antigua. Si un cambio en los mensajes impide jugar entre versiones distintas, hay que subir `PROTOCOL` en `src/caraacara/net/protocol.ts`: al unirse, saldrá quién tiene que actualizar.
