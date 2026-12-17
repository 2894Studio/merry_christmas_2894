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

## Rama `exploracion-trineo`

Exploración de estilos visuales para el trineo y los renos (el árbol, el suelo y el juego no cambian). Selector arriba a la derecha (bajo el logo en móvil) o `?estilo=`:

| `?estilo=` | Idea |
|---|---|
| `digitos` (por defecto) | El estilo actual de la web: todo hecho con 2894. |
| `dibujo` | Ilustración plana con contorno marino, sombras en tres tonos y trama. |
| `realista` | Volumen con luz y textura (pelo, tela de saco, laca del trineo) y colores naturales. |
| `avatar` | Estilo «avatar 3D» tipo película de animación: formas redondas y mullidas, ojos grandes, nariz roja, pelo y ribete esponjosos, luz envolvente con dispersión cálida, reflejo del cielo cobalt y sombras de contacto. Renderizado a 4× por pieza y lienzo a 2×. |
| `modelo3d` | Renos y trineo **de dígitos** (como la versión publicada) con el **Papá Noel 3D** de un modelo GLB de Meshy (`assets/santa.glb`, optimizado con `tools/optimize-glb.mjs` desde el original `assets/Meshy_AI_…_animate.glb`): three.js lo renderiza fuera de pantalla con luz cálida/contraluz azul y la animación «Big_Wave_Hello», y se pinta en el lienzo del trineo (conserva contorno, toque y regalos; el borde inferior se disuelve en los dígitos). Si no hay WebGL se queda el Papá Noel de dígitos. |

`src/styles.ts` rasteriza las formas con cada estilo (mapa de alturas → normales → luz) y define los materiales; `makeParts(style)` en `src/scene.ts` genera las piezas (con formas propias en `avatar`) la primera vez que se elige un estilo. Al llegar a 5 regalos, estalla una lluvia de regalos desde el trineo.
