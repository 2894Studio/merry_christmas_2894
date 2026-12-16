import headUrl from '../assets/head.webp';

/* Busto de 2894_ en trama de puntos blanca (mismo método que la web: más claro = punto más grande).
   Recorte a la silueta (fracciones de la imagen: izquierda, arriba, derecha, abajo). */
const BOX = [0.206, 0.108, 0.752, 0.882] as const;
export const BUST_ASPECT = ((BOX[2] - BOX[0]) * 2126) / ((BOX[3] - BOX[1]) * 3036);
const COLS = 96;

let img: Promise<HTMLImageElement> | null = null;
const load = (): Promise<HTMLImageElement> => (img ??= new Promise((ok, ko) => {
  const im = new Image(); im.onload = () => ok(im); im.onerror = ko; im.src = headUrl;
}));

/** Dibuja el busto centrado en (cx, cy) con el ancho dado. */
export async function paintBust(g: CanvasRenderingContext2D, cx: number, cy: number, width: number, alpha = 1): Promise<void> {
  const im = await load();
  const rows = Math.round(COLS / BUST_ASPECT);
  const c = document.createElement('canvas'); c.width = COLS; c.height = rows;
  const sg = c.getContext('2d', { willReadFrequently: true });
  if (!sg) return;
  const W = im.naturalWidth, H = im.naturalHeight;
  sg.drawImage(im, BOX[0] * W, BOX[1] * H, (BOX[2] - BOX[0]) * W, (BOX[3] - BOX[1]) * H, 0, 0, COLS, rows);
  const px = sg.getImageData(0, 0, COLS, rows).data;
  const cell = width / COLS, x0 = cx - width / 2, y0 = cy - (cell * rows) / 2;
  g.save(); g.globalAlpha = alpha; g.fillStyle = '#fff'; g.beginPath();
  for (let y = 0; y < rows; y++) for (let x = 0; x < COLS; x++) {
    const i = (y * COLS + x) * 4;
    const a = (px[i + 3] ?? 0) / 255;
    if (a < 0.4) continue;
    const lum = (0.2126 * (px[i] ?? 0) + 0.7152 * (px[i + 1] ?? 0) + 0.0722 * (px[i + 2] ?? 0)) / 255;
    const r = Math.min(1, 0.18 + lum * lum * 1.05) * a * cell * 0.5;
    const X = x0 + (x + 0.5) * cell, Y = y0 + (y + 0.5) * cell;
    g.moveTo(X + r, Y); g.arc(X, Y, r, 0, Math.PI * 2);
  }
  g.fill(); g.restore();
}
