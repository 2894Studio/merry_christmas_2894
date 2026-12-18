import type { PartSprite } from './digits';
import { rasterPart } from './styles';

/**
 * Cursor propio con el estilo «dibujo» de los regalos: una mano (guante blanco con puño rojo, contorno azul marino y rayado en la sombra)
 * en dos poses —abierta (reposo) y puño (al arrastrar)— y, cuando ya se han cogido todos los regalos, el logotipo «2894_» (hecho con la tipografía de la marca).
 * Es un lienzo que sigue al puntero (no el cursor del sistema), así se ve nítido en cualquier pantalla y no depende de los límites de tamaño de los cursores CSS.
 */
export type Pose = 'open' | 'fist' | 'logo';

type Draw = (g: CanvasRenderingContext2D) => void;
const blob = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot = 0): void => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
const bar = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number): void => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

function compose(layers: PartSprite[]): PartSprite {
  const f = layers[0] as PartSprite, c = document.createElement('canvas'); c.width = f.c.width; c.height = f.c.height;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  for (const l of layers) g.drawImage(l.c, 0, 0);
  return { c, w: f.w, h: f.h };
}

/** Tamaño en pantalla (px CSS) de la mano y punto activo (px CSS, medido desde la esquina del lienzo) de cada pose. */
const SIZE = 36;
const K = SIZE / 40;
const HAND_HOT: Record<'open' | 'fist', [number, number]> = {
  open: [20 * K, 5 * K],      // punta del dedo corazón
  fist: [20 * K, 20 * K]
};
const LOGO = '2894_', LOGO_PX = 20, LOGO_PAD = 7;

export class HandCursor {
  readonly el = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  private readonly sprites: Record<'open' | 'fist', PartSprite>;
  private pose: Pose = 'open';
  private x = -100; private y = -100;
  private shown = false;
  private dpr = Math.min(2, devicePixelRatio || 1);
  private w = SIZE; private h = SIZE;

  constructor() {
    const r = (draw: Draw, tag: 'hnd' | 'hcf'): PartSprite => rasterPart(40, 40, draw, tag, 3);
    const cuff = (x0: number, w: number): PartSprite => r((g) => { g.beginPath(); g.roundRect(x0, 31, w, 7.5, 2.5); g.fill(); }, 'hcf');
    const open = compose([
      r((g) => {
        g.beginPath(); g.roundRect(10, 17, 20, 15.5, 6); g.fill();
        bar(g, 12.4, 19, 12.4, 9, 4.4); bar(g, 17.6, 18, 17.6, 4.5, 4.6); bar(g, 22.6, 18, 22.6, 5.5, 4.6); bar(g, 27.4, 19, 27.4, 10, 4.2);   // meñique, anular, corazón, índice (de izquierda a derecha, vista de frente)
        bar(g, 11.5, 27, 5.5, 20.5, 5);                                                                                                         // pulgar
      }, 'hnd'),
      cuff(10, 20)
    ]);
    const fist = compose([
      r((g) => {
        g.beginPath(); g.roundRect(9, 19, 22, 13.5, 6); g.fill();
        blob(g, 12.8, 16.2, 3.5, 3.9); blob(g, 17.9, 14.6, 3.5, 4.1); blob(g, 23.1, 14.6, 3.5, 4.1); blob(g, 27.9, 16.4, 3.3, 3.8);               // nudillos
        blob(g, 15, 26.5, 6.8, 3.2, -0.18);                                                                                                     // pulgar cruzado
      }, 'hnd'),
      cuff(10, 20)
    ]);
    this.sprites = { open, fist };
    this.el.setAttribute('aria-hidden', 'true');
    Object.assign(this.el.style, { position: 'fixed', left: '0', top: '0', zIndex: '20', pointerEvents: 'none', opacity: '0', willChange: 'transform', transition: 'opacity .15s' });
    this.g = this.el.getContext('2d') as CanvasRenderingContext2D;
    this.paint();
  }

  private font(): string { return `700 ${LOGO_PX}px "DM Sans", system-ui, sans-serif`; }
  private paint(): void {
    const dpr = this.dpr;
    if (this.pose === 'logo') {
      const m = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D; m.font = this.font();
      this.w = Math.ceil(m.measureText(LOGO).width) + LOGO_PAD * 2; this.h = Math.ceil(LOGO_PX * 1.25) + LOGO_PAD;
    } else { this.w = this.h = SIZE; }
    this.el.width = Math.round(this.w * dpr); this.el.height = Math.round(this.h * dpr);
    this.el.style.width = this.w + 'px'; this.el.style.height = this.h + 'px';
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.el.width, this.el.height); g.imageSmoothingQuality = 'high';
    if (this.pose === 'logo') {
      // logotipo «2894_»: blanco con contorno azul marino para que se lea sobre el fondo azul y sobre los botones blancos
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.font = this.font(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = 4.2; g.strokeStyle = "#03156B"; g.strokeText(LOGO, this.w / 2, this.h / 2 + 1);
      g.fillStyle = '#FFFFFF'; g.fillText(LOGO, this.w / 2, this.h / 2 + 1);
    } else g.drawImage(this.sprites[this.pose].c, 0, 0, this.el.width, this.el.height);
  }
  private place(): void {
    const [hx, hy] = this.pose === 'logo' ? [this.w / 2, this.h / 2] : HAND_HOT[this.pose];
    this.el.style.transform = `translate(${(this.x - hx).toFixed(1)}px, ${(this.y - hy).toFixed(1)}px)`;
  }
  /** Cambia de pose. */
  set(pose: Pose): void {
    if (pose === this.pose) return;
    this.pose = pose; this.paint(); this.place();
  }
  get current(): Pose { return this.pose; }
  move(x: number, y: number): void { this.x = x; this.y = y; this.place(); }
  show(on: boolean): void { if (on === this.shown) return; this.shown = on; this.el.style.opacity = on ? '1' : '0'; }
  attach(parent: HTMLElement): void { parent.appendChild(this.el); }
  /** Para pruebas: las imágenes del cursor. */
  debugImages(): Record<string, string> {
    const out: Record<string, string> = {}, keep = this.pose;
    for (const p of ['open', 'fist', 'logo'] as Pose[]) { this.set(p); out[p] = this.el.toDataURL('image/png'); }
    this.set(keep); return out;
  }
}
