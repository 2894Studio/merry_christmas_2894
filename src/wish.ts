import { CONFIG, COLORS, FONT_FAMILY, HAND_FONT, PAGE } from './config';

const { texW: TW, texH: TH } = PAGE;
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

const STEP_X = 7.8, STEP_Y = 6.9, GLYPH = 10; // malla escalonada y tamaño del dígito (px de textura)
const SP = 20;                                   // lado del sprite en pantalla
const REACH = 78;                                // radio de influencia del puntero
const MAXOFF = 11;                               // desplazamiento máximo (suave)

/**
 * Deseo en letra script construida con los dígitos del arbolito.
 * Cada dígito es una partícula con un muelle suave; el puntero los aparta y los
 * agranda levemente. Sólo se repinta la zona activa.
 */
export class WishField {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly bg: HTMLCanvasElement;
  private n = 0;
  private hx!: Float32Array; private hy!: Float32Array;
  private ox!: Float32Array; private oy!: Float32Array;
  private vx!: Float32Array; private vy!: Float32Array;
  private hot!: Float32Array;
  private kind!: Uint8Array; private ch!: Uint8Array;
  private rowStart: number[] = [];
  private readonly sprites: HTMLCanvasElement[] = [];
  private active = new Set<number>();
  private ptr: { x: number; y: number } | null = null;
  /** Parte baja del deseo y centro horizontal (para colocar el mensaje pequeño debajo). */
  textBottom = 0;
  textTop = 0;
  centerX = 0;
  /** Se pone a true cuando hay que subir la textura a la GPU. */
  dirty = true;

  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = TW; this.canvas.height = TH;
    this.g = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.bg = document.createElement('canvas'); this.bg.width = TW; this.bg.height = TH;
    this.buildSprites();
    this.buildGlyphs();
    this.paintBackground();
    this.paintRect(0, 0, TW, TH);
  }

  get count(): number { return this.n; }

  private buildSprites(): void {
    const digs = Array.from(CONFIG.digits);
    const tones: Array<[string, number]> = [[COLORS.cobalt, 1], [COLORS.sky, 1], [COLORS.ink, 0.82]];
    for (const d of digs) for (const [col, al] of tones) {
      const c = document.createElement('canvas'); c.width = c.height = SP * 2;
      const g = c.getContext('2d') as CanvasRenderingContext2D;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${GLYPH * 2}px ${FONT_FAMILY}`;
      g.fillStyle = col; g.globalAlpha = al; g.fillText(d, SP, SP + 0.5);
      this.sprites.push(c);
    }
  }

  private buildGlyphs(): void {
    const mc = document.createElement('canvas'); mc.width = TW; mc.height = TH;
    const mg = mc.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    mg.fillStyle = '#000'; mg.strokeStyle = '#000'; mg.lineJoin = 'round'; mg.lineCap = 'round'; mg.textBaseline = 'alphabetic';
    const lines = CONFIG.wish, AVAIL = TW - 70 - 120; // deja sitio al lomo
    const widthAt = (px: number): number => { mg.font = `400 ${px}px ${HAND_FONT}`; return Math.max(...lines.map((l) => mg.measureText(l.t).width * l.s)); };
    const wref = widthAt(300);
    const SZ = Math.min(300 * AVAIL * 0.98 / (wref + 30), 400);
    // líneas base: la última fija, las anteriores hacia arriba
    const base: number[] = new Array(lines.length).fill(0);
    base[lines.length - 1] = TH / 2 + 0.42 * SZ - 108;
    this.textBottom = (base[lines.length - 1] as number) + 0.14 * SZ;
    this.centerX = 70 + AVAIL / 2;
    for (let i = lines.length - 1; i > 0; i--) base[i - 1] = (base[i] as number) - (lines[i]?.g ?? 0) * SZ;
    this.textTop = (base[0] as number) - 0.72 * SZ * (lines[0]?.s ?? 1);
    lines.forEach((l, i) => {
      const sz = SZ * l.s;
      mg.font = `400 ${sz}px ${HAND_FONT}`; mg.lineWidth = sz * 0.04;
      const w = mg.measureText(l.t).width;
      const x = clamp(70 + AVAIL / 2 + l.c * AVAIL - w / 2, 70, TW - 120 - w);
      const y = base[i] as number;
      mg.strokeText(l.t, x, y); mg.fillText(l.t, x, y);
    });
    const mask = mg.getImageData(0, 0, TW, TH).data;
    const cov = (x: number, y: number): number => (x < 0 || y < 0 || x >= TW || y >= TH ? 0 : (mask[((y | 0) * TW + (x | 0)) * 4 + 3] ?? 0) / 255);
    const hx: number[] = [], hy: number[] = [], kind: number[] = [], ch: number[] = [];
    const nd = Array.from(CONFIG.digits).length;
    for (let row = 0, py = 24; py < TH - 16; row++, py += STEP_Y) {
      this.rowStart.push(hx.length);
      for (let px = 24 + (row & 1 ? STEP_X / 2 : 0); px < TW - 16; px += STEP_X) {
        if (cov(px, py) < 0.5) continue;
        const lit = cov(px - 3, py - 3) < 0.5 || cov(px - 1, py - 5) < 0.5;     // borde que mira a la luz
        const shade = cov(px + 3, py + 3) < 0.5 || cov(px + 1, py + 5) < 0.5;   // borde en sombra
        hx.push(px); hy.push(py);
        kind.push(lit ? 1 : shade ? 2 : 0);
        ch.push((row * 3 + Math.round(px / STEP_X) * 5) % nd);
      }
    }
    this.rowStart.push(hx.length);
    this.n = hx.length;
    this.hx = Float32Array.from(hx); this.hy = Float32Array.from(hy);
    this.kind = Uint8Array.from(kind); this.ch = Uint8Array.from(ch);
    this.ox = new Float32Array(this.n); this.oy = new Float32Array(this.n);
    this.vx = new Float32Array(this.n); this.vy = new Float32Array(this.n);
    this.hot = new Float32Array(this.n);
  }

  private paintBackground(): void {
    const g = this.bg.getContext('2d') as CanvasRenderingContext2D;
    g.fillStyle = COLORS.cloud; g.fillRect(0, 0, TW, TH);
    const sh = g.createLinearGradient(TW - 110, 0, TW, 0);
    sh.addColorStop(0, 'rgba(11,11,13,0)'); sh.addColorStop(1, 'rgba(11,11,13,.10)');
    g.fillStyle = sh; g.fillRect(TW - 110, 0, 110, TH);
  }

  /** Repinta un rectángulo: fondo + los dígitos cuyo origen cae dentro (recortado). */
  private paintRect(x0: number, y0: number, x1: number, y1: number): void {
    const g = this.g, m = 14;
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(TW, x1 + m); y1 = Math.min(TH, y1 + m);
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    g.drawImage(this.bg, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const r0 = Math.max(0, Math.floor((y0 - m - 24) / STEP_Y)), r1 = Math.min(this.rowStart.length - 2, Math.ceil((y1 + m - 24) / STEP_Y));
    for (let r = r0; r <= r1; r++) {
      for (let i = this.rowStart[r] ?? 0, e = this.rowStart[r + 1] ?? 0; i < e; i++) {
        const x = this.hx[i] as number + (this.ox[i] as number), y = this.hy[i] as number + (this.oy[i] as number);
        if (x < x0 - m || x > x1 + m || y < y0 - m || y > y1 + m) continue;
        const s = 1 + 0.5 * (this.hot[i] as number), d = SP * s;
        const spr = this.sprites[(this.ch[i] as number) * 3 + (this.kind[i] as number)];
        if (spr) g.drawImage(spr, x - d / 2, y - d / 2, d, d);
      }
    }
    g.restore();
    this.dirty = true;
  }

  /** Puntero en px de textura de esta página (null = fuera). */
  setPointer(x: number | null, y: number | null): void { this.ptr = x === null || y === null ? null : { x, y }; }

  update(dt: number): void {
    dt = Math.min(dt, 0.05);
    const p = this.ptr;
    if (p) this.engage(p.x, p.y);
    if (this.active.size === 0) return;
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    const K = 70, D = 7.5;
    for (const i of this.active) {
      const hx = this.hx[i] as number, hy = this.hy[i] as number;
      let ox = this.ox[i] as number, oy = this.oy[i] as number, vx = this.vx[i] as number, vy = this.vy[i] as number, hot = this.hot[i] as number;
      let fx = -K * ox - D * vx, fy = -K * oy - D * vy, tgt = 0;
      if (p) {
        const dx = hx + ox - p.x, dy = hy + oy - p.y, d = Math.hypot(dx, dy);
        if (d < REACH) {
          const u = 1 - d / REACH, f = u * u * 820 / Math.max(d, 6);
          fx += dx * f; fy += dy * f; tgt = u;
        }
      }
      vx += fx * dt; vy += fy * dt; ox += vx * dt; oy += vy * dt;
      const om = Math.hypot(ox, oy);
      if (om > MAXOFF) { ox *= MAXOFF / om; oy *= MAXOFF / om; }
      hot += (tgt - hot) * Math.min(1, dt * (tgt > hot ? 14 : 5));
      this.ox[i] = ox; this.oy[i] = oy; this.vx[i] = vx; this.vy[i] = vy; this.hot[i] = hot;
      if (hx - 16 < bx0) bx0 = hx - 16; if (hx + 16 > bx1) bx1 = hx + 16;
      if (hy - 16 < by0) by0 = hy - 16; if (hy + 16 > by1) by1 = hy + 16;
      if (!p && Math.abs(ox) + Math.abs(oy) + Math.abs(vx) * 0.05 + Math.abs(vy) * 0.05 < 0.03 && hot < 0.01) {
        this.ox[i] = this.oy[i] = this.vx[i] = this.vy[i] = this.hot[i] = 0; this.active.delete(i);
      }
    }
    this.paintRect(bx0, by0, bx1, by1);
  }

  /** Despierta los dígitos que caen dentro del radio del puntero. */
  private engage(px: number, py: number): void {
    const r0 = Math.max(0, Math.floor((py - REACH - MAXOFF - 24) / STEP_Y)), r1 = Math.min(this.rowStart.length - 2, Math.ceil((py + REACH + MAXOFF - 24) / STEP_Y));
    for (let r = r0; r <= r1; r++) {
      for (let i = this.rowStart[r] ?? 0, e = this.rowStart[r + 1] ?? 0; i < e; i++) {
        const dx = (this.hx[i] as number) - px;
        if (dx > REACH + MAXOFF || dx < -(REACH + MAXOFF)) continue;
        const dy = (this.hy[i] as number) - py;
        if (dx * dx + dy * dy < (REACH + MAXOFF) * (REACH + MAXOFF)) this.active.add(i);
      }
    }
  }

  /** Para pruebas: máximo desplazamiento actual. */
  maxOffset(): number { let m = 0; for (const i of this.active) m = Math.max(m, Math.hypot(this.ox[i] as number, this.oy[i] as number)); return m; }
}
