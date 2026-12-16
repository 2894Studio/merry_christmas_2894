import { CONFIG, COLORS, MSG_FONT, PAGE } from './config';
import { DecodeText, DEC } from './decodeText';

const { texW: TW, texH: TH } = PAGE;

/**
 * Mensaje pequeño bajo "Feliz Navidad" (página izquierda): capa transparente con el texto centrado
 * que aparece "descifrándose" desde los dígitos 2·8·9·4, y la firma debajo.
 */
export class LeftNote {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly dt = new DecodeText();
  private t0 = 0;
  state: 'idle' | 'play' | 'done' = 'done';
  dirty = true;
  /** Parte baja del bloque (para pruebas de composición). */
  bottom = 0;

  constructor(cx: number, top: number) {
    this.canvas = document.createElement('canvas'); this.canvas.width = TW; this.canvas.height = TH;
    this.g = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.build(cx, top);
    this.paint(99);
  }

  private build(cx: number, top: number): void {
    const f = `700 36px ${MSG_FONT}`, LH = 58, maxW = 640, hand = { jit: 5, stroke: 1.8 };
    const lines = this.dt.wrap(this.g, CONFIG.message.toUpperCase(), f, '0', maxW);
    let y = top + 40, t = 0.25;
    for (const ln of lines) { t = this.dt.line(this.g, ln, cx, y, f, '0.01em', COLORS.ink, 0.95, t, 0.0065, true, hand); y += LH; }
    y += 26;
    this.dt.line(this.g, CONFIG.signature.toUpperCase(), cx, y, `700 32px ${MSG_FONT}`, '0.02em', COLORS.cobalt, 1, t + 0.1, 0.03, true, { jit: 4.5, stroke: 1.6 });
    this.bottom = y + 10;
  }

  arm(): void { this.state = 'idle'; this.paint(-1); }
  play(nowMs: number): void { this.state = 'play'; this.t0 = nowMs; this.paint(0); }
  finish(): void { this.state = 'done'; this.paint(99); }
  update(nowMs: number): void {
    if (this.state !== 'play') return;
    const t = (nowMs - this.t0) / 1000;
    if (t >= this.dt.total + DEC) this.finish(); else this.paint(t);
  }
  private paint(t: number): void {
    this.g.clearRect(0, 0, TW, TH);
    this.dt.paint(this.g, t);
    this.dirty = true;
  }
}
