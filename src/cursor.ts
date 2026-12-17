import type { PartSprite } from './digits';
import { rasterPart } from './styles';
import { makeGiftSprites } from './gifts';

/**
 * Cursor propio con el estilo «dibujo» de los regalos: una mano (guante blanco con puño rojo, contorno azul marino y rayado en la sombra)
 * en tres poses —abierta, garra (sobre algo que se puede coger) y puño— y, cuando ya se han cogido todos los regalos, un regalo.
 * Es un lienzo que sigue al puntero (no el cursor del sistema), así se ve nítido en cualquier pantalla y no depende de los límites de tamaño de los cursores CSS.
 */
export type Pose = 'open' | 'claw' | 'fist' | 'gift';

type Draw = (g: CanvasRenderingContext2D) => void;
const blob = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot = 0): void => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
const bar = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number): void => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

function compose(layers: PartSprite[]): PartSprite {
  const f = layers[0] as PartSprite, c = document.createElement('canvas'); c.width = f.c.width; c.height = f.c.height;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  for (const l of layers) g.drawImage(l.c, 0, 0);
  return { c, w: f.w, h: f.h };
}

/** Tamaño en pantalla (px CSS) y punto activo (px CSS, medido desde la esquina del lienzo) de cada pose. */
const SIZE = 36;
const K = SIZE / 40;
const HOT: Record<Pose, [number, number]> = {
  open: [20 * K, 5 * K],      // punta del dedo corazón
  claw: [20 * K, 13 * K],     // centro de la garra
  fist: [20 * K, 20 * K],
  gift: [20 * K, 20 * K]
};

export class HandCursor {
  readonly el = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  private readonly sprites: Record<Exclude<Pose, 'gift'>, PartSprite>;
  private readonly gifts: PartSprite[];
  private pose: Pose = 'open';
  private design = 0;
  private x = -100; private y = -100;
  private shown = false;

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
    const claw = compose([        // dedos abiertos en abanico y curvados un poco hacia dentro: la mano «lista para atrapar»
      r((g) => {
        g.beginPath(); g.roundRect(11, 19.5, 18, 13, 6); g.fill();
        const fin = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number): void => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke(); };
        fin(13, 22, 7.5, 16, 7.4, 9.4, 4.5);             // meñique
        fin(17.8, 21, 14, 13, 15.6, 4.8, 4.7);           // anular
        fin(22.2, 21, 26, 13, 24.4, 4.8, 4.7);           // corazón
        fin(27, 22, 32.6, 16, 32.6, 9.4, 4.5);           // índice
        fin(12, 29, 4, 28, 3.4, 19.5, 5.4);              // pulgar
      }, 'hnd'),
      cuff(11, 18)
    ]);
    const fist = compose([
      r((g) => {
        g.beginPath(); g.roundRect(9, 19, 22, 13.5, 6); g.fill();
        blob(g, 12.8, 16.2, 3.5, 3.9); blob(g, 17.9, 14.6, 3.5, 4.1); blob(g, 23.1, 14.6, 3.5, 4.1); blob(g, 27.9, 16.4, 3.3, 3.8);               // nudillos
        blob(g, 15, 26.5, 6.8, 3.2, -0.18);                                                                                                     // pulgar cruzado
      }, 'hnd'),
      cuff(10, 20)
    ]);
    this.sprites = { open, claw, fist };
    this.gifts = makeGiftSprites();
    this.el.setAttribute('aria-hidden', 'true');
    Object.assign(this.el.style, { position: 'fixed', left: '0', top: '0', width: SIZE + 'px', height: SIZE + 'px', zIndex: '20', pointerEvents: 'none', opacity: '0', willChange: 'transform', transition: 'opacity .15s' });
    this.g = this.el.getContext('2d') as CanvasRenderingContext2D;
    this.resize(Math.min(2, devicePixelRatio || 1));
  }

  private resize(dpr: number): void {
    this.el.width = this.el.height = Math.round(SIZE * dpr); this.paint();
  }
  private paint(): void {
    const g = this.g; g.clearRect(0, 0, this.el.width, this.el.height); g.imageSmoothingQuality = 'high';
    const sp = this.pose === 'gift' ? (this.gifts[this.design % this.gifts.length] as PartSprite) : this.sprites[this.pose];
    g.drawImage(sp.c, 0, 0, this.el.width, this.el.height);
  }
  private place(): void {
    const [hx, hy] = HOT[this.pose];
    this.el.style.transform = `translate(${(this.x - hx).toFixed(1)}px, ${(this.y - hy).toFixed(1)}px)`;
  }
  /** Cambia de pose (y de diseño de regalo en la pose `gift`). */
  set(pose: Pose, design = this.design): void {
    if (pose === this.pose && design === this.design) return;
    this.pose = pose; this.design = design; this.paint(); this.place();
  }
  get current(): Pose { return this.pose; }
  move(x: number, y: number): void { this.x = x; this.y = y; this.place(); }
  show(on: boolean): void { if (on === this.shown) return; this.shown = on; this.el.style.opacity = on ? '1' : '0'; }
  attach(parent: HTMLElement): void { parent.appendChild(this.el); }
  /** Para pruebas: las cuatro imágenes del cursor. */
  debugImages(): Record<string, string> {
    const out: Record<string, string> = {}, keep = { pose: this.pose, design: this.design };
    for (const p of ['open', 'claw', 'fist', 'gift'] as Pose[]) { this.set(p, 0); out[p] = this.el.toDataURL('image/png'); }
    this.set(keep.pose, keep.design); return out;
  }
}
