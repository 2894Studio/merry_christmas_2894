import { COLORS, FONT_FAMILY, PAGE } from './config';

const { texW: TW, texH: TH } = PAGE;

/** Tonos del estilo numérico: [color, opacidad]. Índice = "kind" (0 cuerpo · 1 luz · 2 sombra). */
export const TONES: Array<[string, number]> = [[COLORS.cobalt, 1], [COLORS.sky, 1], [COLORS.ink, 0.82]];
export const SP = 20;     // lado del sprite (px de textura) cuando escala = 1
export const GLYPH = 10;  // tamaño del dígito dentro del sprite

/** Un sprite por (dígito, tono), a doble resolución. Índice = dígito * tonos + tono. */
export function buildSprites(digits: string[]): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  for (const d of digits) for (const [col, al] of TONES) {
    const c = document.createElement('canvas'); c.width = c.height = SP * 2;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${GLYPH * 2}px ${FONT_FAMILY}`;
    g.fillStyle = col; g.globalAlpha = al; g.fillText(d, SP, SP + 0.5);
    out.push(c);
  }
  return out;
}

export interface Cloud { x: number[]; y: number[]; kind: number[]; ch: number[] }

/**
 * Convierte una forma (dibujada por `draw` en negro) en una nube de dígitos sobre malla escalonada,
 * con luz arriba-izquierda: borde iluminado = tono 1, borde en sombra = tono 2.
 */
export function sampleMask(draw: (g: CanvasRenderingContext2D) => void, stepX: number, stepY: number, nDigits: number, rim = 3, w: number = TW, h: number = TH): Cloud {
  const mc = document.createElement('canvas'); mc.width = w; mc.height = h;
  const mg = mc.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  mg.fillStyle = '#000'; mg.strokeStyle = '#000'; mg.lineJoin = 'round'; mg.lineCap = 'round'; mg.textBaseline = 'alphabetic';
  draw(mg);
  const mask = mg.getImageData(0, 0, w, h).data;
  const cov = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : (mask[((y | 0) * w + (x | 0)) * 4 + 3] ?? 0) / 255);
  const out: Cloud = { x: [], y: [], kind: [], ch: [] };
  const r2 = rim * 1.7;
  for (let row = 0, py = stepY / 2; py < h; row++, py += stepY) {
    for (let px = stepX / 2 + (row & 1 ? stepX / 2 : 0); px < w; px += stepX) {
      if (cov(px, py) < 0.5) continue;
      const lit = cov(px - rim, py - rim) < 0.5 || cov(px - 1, py - r2) < 0.5;
      const shade = cov(px + rim, py + rim) < 0.5 || cov(px + 1, py + r2) < 0.5;
      out.x.push(px); out.y.push(py); out.kind.push(lit ? 1 : shade ? 2 : 0);
      out.ch.push((row * 3 + Math.round(px / stepX) * 5) % nDigits);
    }
  }
  return out;
}

export interface Palette { body: [string, number]; lit: [string, number]; shade: [string, number] }
export const PAL = {
  cobalt: { body: [COLORS.cobalt, 1], lit: [COLORS.sky, 1], shade: [COLORS.ink, 0.85] } as Palette,
  ink: { body: [COLORS.ink, 0.92], lit: [COLORS.cobalt, 1], shade: [COLORS.ink, 1] } as Palette,
  sky: { body: [COLORS.sky, 1], lit: [COLORS.sky, 0.7], shade: [COLORS.cobalt, 1] } as Palette
};

export interface PartSprite { c: HTMLCanvasElement; w: number; h: number }

/**
 * Pieza dibujada con dígitos: `draw` pinta la forma (negro) en coordenadas 0..w × 0..h;
 * el resultado es un sprite de dígitos (a `res`× de resolución) con luz/sombra.
 */
export function digitPart(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, pal: Palette, step = 6.4, glyph = 8.6, digits = ['2', '8', '9', '4'], res = 2): PartSprite {
  const cloud = sampleMask(draw, step, step * 0.88, digits.length, step * 0.42, w, h);
  const c = document.createElement('canvas'); c.width = Math.ceil(w * res); c.height = Math.ceil(h * res);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.scale(res, res); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${glyph}px ${FONT_FAMILY}`;
  for (let i = 0; i < cloud.x.length; i++) {
    const [col, al] = [pal.body, pal.lit, pal.shade][cloud.kind[i] as number] as [string, number];
    g.fillStyle = col; g.globalAlpha = al;
    g.fillText(digits[cloud.ch[i] as number] ?? '2', cloud.x[i] as number, (cloud.y[i] as number) + 0.4);
  }
  return { c, w, h };
}
