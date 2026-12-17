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
- Comparten los módulos (`digitTree`, `decor`, `scene`, `snow`, `clasp`, `digits`) y tienen pestañas para cambiar de versión. `src/theme.ts` da el tema de los dígitos del trineo, los renos, las guirnaldas y el suelo: claro en la tarjeta, oscuro (sobre cobalt) en la experiencia; se elige al empaquetar (`define: __DARK__` en `build.mjs`).
- `node build.mjs` genera las dos.
