# merry_christmas_2894

Carta de Navidad interactiva de **2894_ Studio**: una sola página a pantalla completa (sin scroll), fondo cobalt.

- Un árbol de Navidad hecho con los números 2894 que gira 360° al arrastrar (ratón o dedo, con inercia; también ← →). Por detrás aparece el busto de 2894_ con el correo de contacto.
- Nieve, guirnaldas colgantes con físicas y, sobre la montaña de dígitos, el trineo con los renos: al pulsarlo suelta regalos.
- Pistas: a los ~7 s, si nadie ha pulsado el trineo, suelta un primer regalo y aparece «Ahora hazlo tú»; el contador «Regalos 0/5» flota sobre el trineo (encima de la etiqueta) y cuenta solo los toques reales.
- Al llegar a **5 regalos** el árbol se deshace de arriba abajo y los mismos dígitos se recolocan formando «Feliz Navidad 2026». Aparecen dos botones: **«Descubre nuestra nueva web»** (https://www.2894.studio, pestaña nueva) y **«Volver al árbol»** (restaura el árbol y reinicia el contador).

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

Dos pestañas (selector arriba a la derecha; `?estilo=regalos` abre la segunda):

- **Dígitos** (por defecto): la versión de `main` — Papá Noel, trineo y renos de dígitos recorren la montaña; se pulsa el trineo para que suelte un regalo (el primero cae solo a los 7 s). Al llegar a 5, el árbol se transforma en «Feliz Navidad 2026» y estalla una lluvia de regalos desde el trineo.
- **Regalos en el árbol**: sin trineo; **5 regalos pequeños cuelgan del árbol** (3 de cara y 2 a los lados, ya por detrás de la silueta), así que hay que **girar el árbol** para encontrarlos todos. Giran con él, pasan por detrás (más tenues) y se balancean al girar; solo se coge el que mira al espectador. Al soltarse, el regalo cae a la cresta de la montaña. Cuando ya no quedan de frente, la etiqueta dice «Faltan N regalos · gira el árbol». Al coger 5: mensaje + lluvia de regalos; «Volver al árbol» los vuelve a colgar.
- En ambas, el **contador de regalos acompaña al puntero** (con ratón lo sigue siempre; en táctil aparece junto al último toque unos segundos).
- Código: `src/scene.ts` (montaña + convoy de dígitos con `setConvoy(false)` para la segunda pestaña), `src/treeGifts.ts` (regalos colgantes: `SPOTS`, posición 3D, pulsación), `src/gifts.ts` (sprites «Dibujo» y regalos que caen/estallan), `src/styles.ts` (rasterizado «dibujo» de los regalos), `src/diorama.ts` (pestañas, punteros, pistas). Las exploraciones de estilos del trineo (realista, avatar 3D y modelo 3D) siguen en la rama `exploracion-trineo`.
