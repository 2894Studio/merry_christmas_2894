import { CONFIG, PAGE } from './config';
import { C } from './theme';
import { PAL, Palette, sampleMask } from './digits';
import { DW } from './decor';

const { texH: TH, texW: TW } = PAGE;
/** Franja inferior de la doble página donde vive el suelo. */
export const SH = 430;
const OY = TH - SH;                       // la franja cubre y ∈ [OY, TH] de la página
const DIG = Array.from(CONFIG.digits);

/** Suelo (y de página) en x de doble página. */
export const groundY = (x: number): number => 1272 + 17 * Math.sin(0.0046 * x + 0.8) + 8 * Math.sin(0.0125 * x + 2);
/* ───────────────────────── suelo ───────────────────────── */
function paintGround(): { front: HTMLCanvasElement } {
  const make = (): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = DW; c.height = SH; return [c, c.getContext('2d') as CanvasRenderingContext2D]; };
  const fillDigits = (g: CanvasRenderingContext2D, edge: (x: number) => number, pal: Palette, sx: number, sy: number, glyph: number, solid: string | null): void => {
    const cloud = sampleMask((m) => { m.beginPath(); m.moveTo(0, SH + 2); for (let x = 0; x <= DW; x += 8) m.lineTo(x, edge(x) - OY); m.lineTo(DW, SH + 2); m.closePath(); m.fill(); }, sx, sy, DIG.length, sx * 0.5, DW, SH);
    if (solid) { g.fillStyle = solid; g.beginPath(); g.moveTo(0, SH + 2); for (let x = 0; x <= DW; x += 8) g.lineTo(x, edge(x) - OY + 1.5); g.lineTo(DW, SH + 2); g.closePath(); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${glyph}px "DM Sans", system-ui, sans-serif`;
    for (let i = 0; i < cloud.x.length; i++) {
      const [col, al] = [pal.body, pal.lit, pal.shade][cloud.kind[i] as number] as [string, number];
      g.fillStyle = col; g.globalAlpha = al; g.fillText(DIG[cloud.ch[i] as number] ?? '2', cloud.x[i] as number, (cloud.y[i] as number) + 0.4);
    }
    g.globalAlpha = 1;
  };
  const [front, fg] = make();
  fillDigits(fg, groundY, PAL.sky, 6.4, 5.6, 9.2, C.hill);
  // lomo: la sombra suave del pliegue sigue cruzando el suelo
  fg.globalCompositeOperation = 'source-atop';
  for (const [x0, x1, a0, a1] of [[TW - 110, TW, 0, 0.1], [TW, TW + 110, 0.1, 0]] as const) {
    const gr = fg.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, `rgba(11,11,13,${a0})`); gr.addColorStop(1, `rgba(11,11,13,${a1})`);
    fg.fillStyle = gr; fg.fillRect(x0, 0, x1 - x0, SH);
  }
  fg.globalCompositeOperation = 'source-over';
  return { front };
}


/** La montaña de dígitos de abajo (estática): el árbol se planta en su cresta. */
export class Hill {
  readonly canvas = document.createElement('canvas');
  constructor() {
    this.canvas.width = DW; this.canvas.height = SH;
    (this.canvas.getContext('2d') as CanvasRenderingContext2D).drawImage(paintGround().front, 0, 0);
  }
}
