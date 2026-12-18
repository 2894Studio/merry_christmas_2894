import type { PartSprite } from './digits';
import type { DigitTree } from './digitTree';
import { GIFT_HOOK } from './gifts';

interface Hang {
  az: number; y: number; design: number;
  /** 0 = recogido/oculto … 1 = colgando (se anima al aparecer y desaparecer). */
  k: number; target: number; delay: number;
  swing: number; swingV: number; phase: number;
}

const SIZE = 44;          // lado del regalo (unidades de textura del árbol)
const STRING = 16;        // largo del hilo
/** Cinco regalos: tres de cara al espectador (azimut 0 = justo delante) y dos a los lados, ya por detrás de la silueta, así que hay que girar el árbol para verlos y cogerlos. */
const SPOTS: ReadonlyArray<{ az: number; y: number }> = [
  { az: -0.62, y: 690 }, { az: 0.08, y: 840 }, { az: 0.66, y: 985 },     // delante
  { az: 1.82, y: 760 }, { az: -1.82, y: 920 }                           // laterales
];
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/**
 * Regalos que cuelgan del árbol por un hilo. Viven en el mismo espacio que los dígitos (altura, azimut y profundidad sobre el cono),
 * así que giran con el árbol, pasan por detrás y se balancean con el giro. Solo se pueden coger los que miran al espectador.
 */
export class TreeGifts {
  readonly items: Hang[] = [];
  private sprites: PartSprite[] = [];
  private t = 0;
  hover = -1;
  reduced = false;
  constructor(private readonly tree: DigitTree) {
    SPOTS.forEach((p, i) => this.items.push({ az: p.az, y: p.y, design: i % 3, k: 0, target: 1, delay: 0, swing: 0, swingV: 0, phase: Math.random() * 6.28 }));
  }
  setSprites(s: PartSprite[]): void { this.sprites = s; }
  get size(): number { return SIZE; }

  /** Todos los regalos vuelven a colgar (con una entrada escalonada). */
  reset(animated = true): void {
    this.items.forEach((h, i) => { h.target = 1; h.delay = animated && !this.reduced ? 0.15 + i * 0.07 : 0; if (!animated || this.reduced) h.k = 1; });
  }
  /** Ninguno cuelga (pestaña sin regalos en el árbol). */
  clear(): void { this.items.forEach((h) => { h.target = 0; h.k = 0; h.delay = 0; }); this.hover = -1; }
  /** Los que quedan se retiran (al formarse el mensaje). */
  hideAll(): void { this.items.forEach((h, i) => { h.target = 0; h.delay = i * 0.03; }); }
  get remaining(): number { return this.items.reduce((n, h) => n + (h.target > 0 ? 1 : 0), 0); }

  /** Posición del regalo `i` en espacio de textura del árbol y su profundidad (>0: de cara al espectador). */
  private place(h: Hang): { x: number; y: number; zr: number; nz: number } {
    const hw = this.tree.halfWidthAt(h.y) * 0.9, a = hw, b = hw * 0.8 + 14;
    const th = this.tree.theta, c = Math.cos(th), s = Math.sin(th), dx = a * Math.sin(h.az), z = b * Math.cos(h.az);
    const zr = z * c - dx * s;
    return { x: this.tree.axisX + dx * c + z * s, y: h.y, zr, nz: zr / b };
  }

  update(dt: number, spinV: number): void {
    dt = Math.min(dt, 0.05); this.t += dt;
    for (const h of this.items) {
      if (h.delay > 0) { h.delay -= dt; }
      else h.k += clamp(h.target - h.k, -dt * 4, dt * 2.6);
      // balanceo: el hilo se desvía al girar el árbol y oscila solo, suavemente
      const want = this.reduced ? 0 : clamp(-spinV * 0.07, -0.55, 0.55) + 0.05 * Math.sin(this.t * 1.5 + h.phase);
      h.swingV += ((want - h.swing) * 38 - h.swingV * 4.2) * dt; h.swing += h.swingV * dt;
    }
  }

  /** Dibuja los de detrás (`back`) o los de delante del árbol en un contexto con coordenadas de textura multiplicadas por `S`. */
  draw(ctx: CanvasRenderingContext2D, S: number, back: boolean, alphaMul: number): void {
    if (alphaMul < 0.02) return;
    const list = this.items.map((h, i) => ({ h, i, p: this.place(h) })).filter((q) => q.h.k > 0.01 && (back ? q.p.zr < 0 : q.p.zr >= 0)).sort((a, b) => a.p.zr - b.p.zr);
    for (const { h, i, p } of list) {
      const sp = this.sprites[h.design]; if (!sp) continue;
      const depth = 1 + p.zr * 0.00045, hov = i === this.hover && !back ? 1.12 : 1;
      const pop = h.k < 1 ? 0.55 + 0.45 * (1 - Math.pow(1 - h.k, 3)) : 1, sc = (SIZE / 40) * depth * hov * pop;
      ctx.save();
      ctx.globalAlpha = clamp(h.k * 1.4, 0, 1) * alphaMul * (back ? 0.4 : 1);
      ctx.setTransform(S, 0, 0, S, p.x * S, p.y * S); ctx.rotate(h.swing);
      // hilo (del ramo al lazo) y regalo colgado por el centro del lazo
      const len = STRING * depth;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
      if (hov > 1) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.28; ctx.beginPath(); ctx.arc(0, len + SIZE * 0.35, SIZE * 0.7, 0, Math.PI * 2); ctx.fillStyle = '#9CC3FF'; ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = clamp(h.k * 1.4, 0, 1) * alphaMul; }
      ctx.drawImage(sp.c, -GIFT_HOOK.x * sc, len - GIFT_HOOK.y * sc, 40 * sc, 40 * sc);
      ctx.restore();
    }
  }

  /** Centro del regalo `i` y su tamaño en pantalla, dadas la posición y la escala del árbol (null si no se ve de frente). */
  screen(i: number, lay: { tx: number; ty: number; k: number }): { x: number; y: number; px: number; front: boolean } | null {
    const h = this.items[i]; if (!h || h.k < 0.5 || h.target === 0) return null;
    const p = this.place(h), depth = 1 + p.zr * 0.00045, len = STRING * depth;
    return { x: lay.tx + (p.x - Math.sin(h.swing) * (len + SIZE * 0.35)) * lay.k, y: lay.ty + (p.y + Math.cos(h.swing) * (len + SIZE * 0.35)) * lay.k, px: SIZE * depth * lay.k, front: p.nz > 0.2 && this.tree.alphaMul > 0.45 };
  }
  /** El regalo de delante más cercano a (x, y) de pantalla (−1 si ninguno cae dentro del radio de pulsación). */
  pick(x: number, y: number, lay: { tx: number; ty: number; k: number }): number {
    let best = -1, bd = 1e9;
    for (let i = 0; i < this.items.length; i++) {
      const s = this.screen(i, lay); if (!s || !s.front) continue;
      const r = Math.max(24, s.px * 0.7), d = Math.hypot(x - s.x, y - s.y);
      if (d < r && d < bd) { bd = d; best = i; }
    }
    return best;
  }
  /** Coge el regalo `i`: devuelve su posición y tamaño en pantalla y lo deja sin colgar. */
  take(i: number, lay: { tx: number; ty: number; k: number }): { x: number; y: number; px: number; design: number } | null {
    const h = this.items[i], s = this.screen(i, lay); if (!h || !s) return null;
    h.target = 0; h.delay = 0; h.k = Math.min(h.k, 0.01); this.hover = -1;
    return { x: s.x, y: s.y, px: s.px, design: h.design };
  }
}
