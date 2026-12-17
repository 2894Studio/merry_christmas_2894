import type { PartSprite } from './digits';
import { Tag, rasterPart } from './styles';

type Draw = (g: CanvasRenderingContext2D) => void;
const blob = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot = 0): void => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
const bar = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number): void => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/** Composición de varias piezas del mismo tamaño en un solo sprite. */
function compose(w: number, h: number, layers: PartSprite[]): PartSprite {
  const res = layers.length ? Math.round((layers[0] as PartSprite).c.width / (layers[0] as PartSprite).w) : 2;
  const c = document.createElement('canvas'); c.width = Math.ceil(w * res); c.height = Math.ceil(h * res);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  for (const l of layers) g.drawImage(l.c, 0, 0, c.width, c.height);
  return { c, w, h };
}

/** Punto del sprite (40×40) del que cuelga el hilo (centro del lazo) y punto de apoyo al caer. */
export const GIFT_HOOK = { x: 20, y: 12 };
export const GIFT_PIVOT = { x: 20, y: 26 };

/**
 * Los tres regalos de «Dibujo» (caja, tapa más ancha, cinta y lazo en tonos distintos), de 40×40 unidades:
 * contorno azul marino, sombreado de tres tonos y rayado en la sombra.
 */
export function makeGiftSprites(): PartSprite[] {
  const gl = (draw: Draw, tag: Tag): PartSprite => rasterPart(40, 40, draw, tag, 3);
  const gBody: Draw = (g) => { g.beginPath(); g.roundRect(6, 22, 28, 16.5, 2); g.fill(); };
  const gLid: Draw = (g) => { g.beginPath(); g.roundRect(3, 16, 34, 7.5, 2); g.fill(); };
  const gBand: Draw = (g) => { g.fillRect(17, 16, 6, 22.5); };
  const gBow: Draw = (g) => {      // lazo con dos lazadas huecas y dos colas
    g.lineWidth = 3.4; g.beginPath(); g.ellipse(12.5, 9.5, 6.4, 4.6, -0.55, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(27.5, 9.5, 6.4, 4.6, 0.55, 0, Math.PI * 2); g.stroke();
    g.lineCap = 'round'; bar(g, 19, 13, 14, 19, 3); bar(g, 21, 13, 26, 19, 3); blob(g, 20, 12.5, 3.4, 3);
  };
  const gKnot: Draw = (g) => { blob(g, 20, 12.5, 2.6, 2.4); };
  const gStripes: Draw = (g) => { g.save(); g.beginPath(); g.roundRect(6, 22, 28, 16.5, 2); g.clip(); g.lineWidth = 4; for (let x = -6; x < 44; x += 11) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 20, 18); g.stroke(); } g.restore(); };
  const gPom: Draw = (g) => { blob(g, 20, 9.5, 6.4, 5.6); blob(g, 13, 13, 3.6, 2.6, -0.5); blob(g, 27, 13, 3.6, 2.6, 0.5); };
  return [
    compose(40, 40, [gl(gBody, 'g0b'), gl(gLid, 'g0l'), gl(gBand, 'g0r'), gl(gBow, 'g0r'), gl(gKnot, 'g0r')]),
    compose(40, 40, [gl(gBody, 'g1b'), gl(gLid, 'g1l'), gl(gBand, 'g1r'), gl(gBow, 'g1r'), gl(gKnot, 'g1r')]),
    compose(40, 40, [gl(gBody, 'g2b'), gl(gStripes, 'g2r'), gl(gLid, 'g2l'), gl(gPom, 'g2r')])
  ];
}

/* ───────────────────────── regalos que caen y se quedan en el suelo ───────────────────────── */
interface Fall { x: number; y: number; vx: number; vy: number; rot: number; vr: number; design: number; px: number; age: number; bounces: number; rest: boolean; ttl: number }
interface Puff { x: number; y: number; vx: number; vy: number; age: number; life: number }

/**
 * Capa a pantalla completa (por encima de la montaña) con los regalos que se sueltan del árbol: caen, rebotan en la cresta, se quedan un rato y se funden.
 * Todo en píxeles de pantalla; `u` es el factor de escala de la escena (px por unidad de la montaña) para que velocidades y gravedad se adapten al tamaño.
 */
export class GiftFall {
  private readonly g: CanvasRenderingContext2D;
  private sprites: PartSprite[] = [];
  private gifts: Fall[] = [];
  private puffs: Puff[] = [];
  private queue: Array<{ at: number; x: number; y: number; vx: number; vy: number; px: number }> = [];
  private t = 0; private u = 1; private vw = 1; private vh = 1; private dpr = 1;
  reduced = false;
  /** Regalos soltados desde que se abrió (para pruebas). */
  dropped = 0;
  constructor(readonly canvas: HTMLCanvasElement) { this.g = canvas.getContext('2d') as CanvasRenderingContext2D; }

  setSprites(s: PartSprite[]): void { this.sprites = s; }
  resize(vw: number, vh: number, dpr: number, u: number): void {
    this.vw = vw; this.vh = vh; this.dpr = dpr; this.u = u;
    this.canvas.width = Math.round(vw * dpr); this.canvas.height = Math.round(vh * dpr);
  }
  get count(): number { return this.gifts.length; }
  get busy(): boolean { return this.gifts.length > 0 || this.puffs.length > 0 || this.queue.length > 0; }
  clear(): void { this.gifts = []; this.puffs = []; this.queue = []; }

  /** Suelta un regalo desde (x, y) de pantalla, con un tamaño de `px` píxeles. */
  drop(x: number, y: number, design: number, px: number, ground: (x: number, px: number) => number): void {
    const u = this.u, g: Fall = { x, y, vx: rand(-60, 60) * u, vy: this.reduced ? 0 : -rand(120, 220) * u, rot: rand(-0.3, 0.3), vr: rand(-4, 4), design, px, age: 0, bounces: 0, rest: false, ttl: 8.4 };
    if (this.reduced) { g.y = ground(g.x, px); g.rest = true; g.vx = 0; g.vr = 0; }
    this.gifts.push(g); if (this.gifts.length > 30) this.gifts.shift();
    this.dropped++;
  }

  /** Explosión de regalos: `n` regalos salen disparados en abanico desde (x, y), en tandas rápidas, rebotan y se quedan en el suelo un buen rato. */
  burst(x: number, y: number, px: number, n = 16): void {
    const u = this.u;
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? i / (n - 1) : 0.5, ang = -Math.PI / 2 + (k - 0.5) * 2.3 + rand(-0.12, 0.12), v = rand(560, 980) * u;
      this.queue.push({ at: this.t + i * 0.035 + rand(0, 0.03), x: x + rand(-16, 16) * u, y: y + rand(-6, 6) * u, vx: Math.cos(ang) * v * 0.85, vy: Math.sin(ang) * v * 0.82, px });
    }
    this.puff(x, y, 10, 140 * u);
  }
  private puff(x: number, y: number, n: number, spread: number): void {
    for (let i = 0; i < n && this.puffs.length < 40; i++) this.puffs.push({ x: x + rand(-4, 4), y, vx: rand(-spread, spread) * 0.5, vy: -rand(15, 45) * this.u, age: 0, life: rand(0.5, 0.9) });
  }

  update(dt: number, ground: (x: number, px: number) => number): void {
    dt = Math.min(dt, 0.05); this.t += dt;
    const u = this.u;
    if (this.queue.length) {
      const rest: typeof this.queue = [];
      for (const q of this.queue) {
        if (q.at > this.t) { rest.push(q); continue; }
        const g: Fall = { x: q.x, y: q.y, vx: q.vx, vy: q.vy, rot: rand(-0.6, 0.6), vr: rand(-9, 9), design: Math.floor(Math.random() * 3), px: q.px, age: 0, bounces: 0, rest: false, ttl: 14 };
        if (this.reduced) { g.x = q.x + q.vx * 0.25; g.y = ground(g.x, q.px); g.rest = true; g.vx = g.vr = g.vy = 0; }
        this.gifts.push(g); if (this.gifts.length > 30) this.gifts.shift();
        this.puff(q.x, q.y, 1, 60 * u);
      }
      this.queue = rest;
    }
    for (const g of this.gifts) {
      g.age += dt;
      if (g.rest) continue;
      g.vy += 1800 * u * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.rot += g.vr * dt;
      if (g.ttl > 10 && g.y < g.px && g.vy < 0) { g.y = g.px; g.vy *= -0.25; }     // techo: los regalos del estallido no salen de la pantalla
      const gy = ground(g.x, g.px);
      if (g.y >= gy) {
        g.y = gy;
        if (g.vy > 160 * u && g.bounces < 3) { g.vy *= g.ttl > 10 ? -0.5 : -0.38; g.vx *= 0.55; g.vr *= 0.5; g.bounces++; this.puff(g.x, gy + 8 * u, 3, 40 * u); }
        else { g.vy = 0; g.vx = 0; g.vr = 0; g.rest = true; g.rot = Math.round(g.rot / (Math.PI / 2)) * 0.12; }
      }
    }
    this.gifts = this.gifts.filter((g) => g.age < g.ttl);
    for (const p of this.puffs) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 30 * u * dt; p.vx *= 0.97; }
    this.puffs = this.puffs.filter((p) => p.age < p.life);
  }

  draw(): void {
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.vw, this.vh);
    for (const k of this.gifts) {
      const sp = this.sprites[k.design]; if (!sp) continue;
      const a = k.age > k.ttl - 1.6 ? clamp(1 - (k.age - (k.ttl - 1.6)) / 1.5, 0, 1) : 1, s = k.px / 40;
      g.save(); g.globalAlpha = a; g.translate(k.x, k.y); g.rotate(k.rot);
      g.drawImage(sp.c, -GIFT_PIVOT.x * s, -GIFT_PIVOT.y * s, 40 * s, 40 * s); g.restore();
    }
    for (const p of this.puffs) {
      const q = p.age / p.life, sz = 11 * this.u * (1 - q * 0.5) * 0.75;
      g.globalAlpha = (1 - q) * 0.9;
      const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, sz); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, sz, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  /** Para pruebas. */
  info(): Array<{ x: number; y: number; rest: boolean }> { return this.gifts.map((k) => ({ x: k.x, y: k.y, rest: k.rest })); }
}
