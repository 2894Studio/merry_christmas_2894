# merry_christmas_2894

Carta de Navidad interactiva en 3D (three.js + TypeScript) de **2894_ Studio**.
Una tarjeta cobalto que se abre, con "Feliz Navidad" y el mensaje del equipo hechos con el estilo numérico de 2894_, adornos colgantes con físicas, un trineo con renos (clic para soltar regalos), nieve y zoom.

Versión publicada: https://claude.ai/artifact/Ew2Smw1UQkGVUGAKhtUaTQ

## Uso

```bash
npm install
npx tsc --noEmit     # comprobación de tipos
node build.mjs       # genera index.html (archivo único, ~0.7 MB)
```

Abre `index.html` en el navegador (ya incluido compilado).

## Estructura

- `src/` — código TypeScript (`main.ts` orquesta; `decor.ts` adornos, `scene.ts` trineo/suelo, `digitTree.ts` árbol, `wish.ts`/`note.ts` textos).
- `template.html` + `build.mjs` — plantilla y empaquetado (esbuild); inserta three.js y la fuente Parisienne (`hand.woff2`) en un solo HTML.
- `tests/` — scripts Playwright de comprobación. Ejecutar con `NODE_PATH=$(npm root -g) node tests/t2.cjs`. Nota: `v18f.cjs` conserva una parte de botón/popup obsoleta.

## Depuración

Añade `#debug` a la URL para exponer `window.__carta` (árbol, textos, decoración, escena, abrir/cerrar, zoom).

## Fuentes

Parisienne va incrustada; DM Sans se carga desde Google Fonts.


## Contraportada

Cobalt con el busto de puntos (clic: 2894.studio/busto), el correo de contacto (clicable).

## Versiones (rama `exploraciones`)

- `index.html` — tarjeta 3D (three.js). Fuente: `template.html` + `src/main.ts`.
- `experiencia.html` — experiencia a pantalla completa, sin scroll ni tarjeta: fondo cobalt, árbol de dígitos, nieve, guirnaldas en el borde superior y el trineo con los renos sobre la montaña de dígitos. Fuente: `template-experiencia.html` + `src/experiencia.ts`.
- `diorama-a.html` (Giro A) — diorama 3D a pantalla completa: toda la escena gira 360° arrastrando (ratón o dedo, con inercia; también ← →). El árbol es un volumen (cara delantera y trasera ordenadas por profundidad), el suelo es una isla redonda de dígitos, el trineo con los renos da vueltas alrededor del árbol (tira del convoy de `Scene` en modo órbita, `startOrbit`) y, por detrás, aparece el busto de 2894_ con el correo. Logo, pestañas, nieve y guirnaldas fijos.
- `diorama-b.html` (Giro B) — variación de A sin isla: el trineo y los renos recorren la montaña de dígitos como en la experiencia, el árbol se planta en su cresta y sigue girando 360° (con el busto y el correo por detrás). Mismo código que A (`template-diorama.html` + `src/diorama.ts`); `define: __FLAT__` en `build.mjs` elige el modo.
- Comparten los módulos (`digitTree`, `decor`, `scene`, `snow`, `clasp`, `digits`) y tienen pestañas para cambiar de versión. `src/theme.ts` da el tema de los dígitos del trineo, los renos, las guirnaldas y el suelo: claro en la tarjeta, oscuro (sobre cobalt) en la experiencia; se elige al empaquetar (`define: __DARK__` en `build.mjs`).
- `node build.mjs` genera las cuatro.
