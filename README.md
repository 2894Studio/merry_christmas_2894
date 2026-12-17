# merry_christmas_2894

Carta de Navidad interactiva de **2894_ Studio**: una sola página a pantalla completa (sin scroll), fondo cobalt.

- Un árbol de Navidad hecho con los números 2894 que gira 360° al arrastrar (ratón o dedo, con inercia; también ← →). Por detrás aparece el busto de 2894_ (enlaza a la web; ya no muestra el correo).
- Nieve, guirnaldas colgantes con físicas y, sobre la montaña de dígitos, el trineo con los renos: al pulsarlo suelta regalos.
- Pistas: a los ~7 s, si nadie ha pulsado el trineo, suelta un primer regalo y aparece «Ahora hazlo tú»; el contador «Regalos 0/5» flota sobre el trineo (encima de la etiqueta) y cuenta solo los toques reales.
- Al llegar a **5 regalos** el árbol se deshace de arriba abajo y los mismos dígitos se recolocan formando el mensaje final («Los de verdad llegan hasta el final. Gracias por jugar, durante todo el año. Nos vemos en 2027»). Aparecen dos botones: **«Mira nuestros proyectos»** (https://www.2894.studio, pestaña nueva) y **«Volver a jugar»** (restaura el árbol y reinicia el contador).

## Uso

```bash
npm install
npx tsc --noEmit     # comprobación de tipos
node build.mjs       # genera index.html (archivo único, ~0.4 MB)
```

Abre `index.html` en el navegador (ya incluido compilado).

## Estructura

- `src/diorama.ts` orquesta la página; `digitTree.ts` (árbol volumétrico y transformación en mensaje), `scene.ts` (trineo, renos, montaña), `decor.ts` (guirnaldas), `snow.ts`, `bust.ts`, `digits.ts`, `theme.ts`, `config.ts`.
- `template.html` + `build.mjs` — plantilla y empaquetado (esbuild) en un solo HTML. `assets/` contiene la cabeza del busto (`head.webp`, `head-depth.png`).
- Depuración: añade `#debug` a la URL para exponer `window.__dio`.
- Fuente: DM Sans se carga desde Google Fonts.

## Ramas

- `main`: solo esta versión (Giro C con botones web + volver).
- `giro-c-web`: la misma versión, con la pestaña de la tarjeta 3D (sin recortar).
- `exploraciones`: archivo completo de las exploraciones (tarjeta 3D, Experiencia, Giro B, Giro C).

## Rama `exploracion-regalos-arbol`

Versión elegida: **«Regalos en el árbol»** (sin pestañas).

- **5 regalos pequeños cuelgan del árbol**: 3 de cara y 2 a los lados, ya por detrás de la silueta, así que hay que **girar el árbol** para encontrarlos todos. Giran con él, pasan por detrás (más tenues) y se balancean al girar; solo se coge el que mira al espectador. Al soltarse, el regalo cae a la cresta de la montaña. Cuando ya no quedan de frente, una etiqueta «Faltan N regalos · gira el árbol» aparece encima del contador. Al coger 5: el mensaje final + lluvia de regalos; «Volver a jugar» los vuelve a colgar. Los botones finales («Mira nuestros proyectos» y «Volver a jugar») son píldoras blancas con texto azul e icono, como los del pie de la web.
- **Cursor propio** (solo con ratón; `src/cursor.ts`): una **mano en el estilo «dibujo» de los regalos** (guante blanco, puño rojo, contorno azul marino) que se queda **abierta** en reposo y se **cierra en puño** al arrastrar el árbol. Cuando se han cogido todos, el cursor pasa a ser **un regalo** (el del último que cogiste); «Volver a jugar» lo devuelve a la mano. Es un lienzo que sigue al puntero (no el cursor del sistema); en táctil no hay cursor.
- El **contador de regalos acompaña al puntero** (con ratón lo sigue; en táctil aparece junto al último toque unos segundos).
- **Versión de dígitos (oculta)**: el trineo con Papá Noel y los renos de dígitos sigue en el código (`src/scene.ts`, modo `digitos` de `src/diorama.ts`) y se abre con `?estilo=digitos` (se pulsa el trineo para soltar regalos, el primero cae solo a los 7 s). No hay ningún enlace a ella en la interfaz.
- Código: `src/treeGifts.ts` (regalos colgantes: `SPOTS`, posición 3D, pulsación), `src/gifts.ts` (sprites y regalos que caen/estallan), `src/cursor.ts` (mano y regalo del cursor), `src/styles.ts` (rasterizado «dibujo»), `src/scene.ts` (montaña + convoy de dígitos con `setConvoy`), `src/diorama.ts` (punteros, pistas, mensaje). Las exploraciones de estilos del trineo (realista, avatar 3D y modelo 3D) siguen en la rama `exploracion-trineo`.
