import { digitPart, type Palette } from './digits';

/** Iconos con el mismo estilo numérico del árbol: la silueta se rasteriza como dígitos 2·8·9·4 con luz arriba-izquierda y sombra abajo-derecha. */
const S = 34;   // lado del icono (px CSS)

const arrow = (g: CanvasRenderingContext2D): void => {   // flecha ↗ (abrir la web)
  g.scale(S / 30, S / 30);
  g.lineWidth = 3.6; g.beginPath(); g.moveTo(6.5, 23.5); g.lineTo(22, 8); g.stroke();
  g.beginPath(); g.moveTo(10.5, 6.8); g.lineTo(23.2, 6.8); g.lineTo(23.2, 19.5); g.closePath(); g.fill(); g.stroke();
};
const tree = (g: CanvasRenderingContext2D): void => {    // abeto de tres pisos (volver al árbol)
  g.scale(S / 30, S / 30);
  g.beginPath(); g.moveTo(15, 3); g.lineTo(22, 12); g.lineTo(8, 12); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(15, 8.5); g.lineTo(24, 19); g.lineTo(6, 19); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(15, 14); g.lineTo(26, 25); g.lineTo(4, 25); g.closePath(); g.fill();
  g.fillRect(13, 24, 4, 4);
};

/** Paleta sobre botón claro (cobalto) y sobre botón translúcido (blanco). */
const ON_LIGHT: Palette = { body: ['#0A3CFF', 1], lit: ['#5C8BFF', 1], shade: ['#021A86', 1] };
const ON_GLASS: Palette = { body: ['#FFFFFF', 1], lit: ['#FFFFFF', 1], shade: ['#9CC3FF', 1] };

export type IconName = 'web' | 'tree';
export function digitIcon(name: IconName, onLight: boolean): HTMLCanvasElement {
  const p = digitPart(S, S, name === 'web' ? arrow : tree, onLight ? ON_LIGHT : ON_GLASS, 2.7, 3.7, undefined, Math.max(2, Math.ceil(devicePixelRatio || 1) + 1));
  p.c.setAttribute('aria-hidden', 'true'); p.c.className = 'ico';
  return p.c;
}
