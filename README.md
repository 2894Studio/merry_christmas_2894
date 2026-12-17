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

Exploración sin trineo, renos ni Papá Noel: **los regalos cuelgan del árbol** y el usuario los coge de ahí.

- 16 regalos (los tres diseños del estilo «Dibujo»: contorno azul marino, sombreado de tres tonos y rayado) cuelgan de un hilo, dos por altura y en lados opuestos. Viven en el espacio del árbol: **giran con él**, pasan por detrás (más tenues) y se balancean al girar. Solo se pueden coger los de delante.
- Al pulsar uno, el hilo se suelta, el regalo cae, rebota en la cresta de la montaña y se queda un rato. Al coger 5, el árbol se transforma en «Feliz Navidad 2026» y estalla una lluvia de regalos; «Volver al árbol» los vuelve a colgar.
- **Contador junto al puntero**: con ratón lo sigue; en táctil aparece junto al último toque unos segundos. Una etiqueta señala un regalo hasta el primero que se coge.
- Código: `src/treeGifts.ts` (regalos colgantes, posición 3D, pulsación), `src/gifts.ts` (sprites «Dibujo» y regalos que caen/estallan), `src/styles.ts` (rasterizado «dibujo», solo los materiales de los regalos), `src/scene.ts` (solo la montaña). Las exploraciones de estilos (realista, avatar 3D y modelo 3D) siguen en la rama `exploracion-trineo`.
