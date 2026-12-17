import headUrl from '../assets/head.webp';
import depthUrl from '../assets/head-depth.png';

/* Busto de 2894_ en trama de puntos blanca, como el de la web (más claro = punto más grande).
   Los puntos se apartan del puntero y se desplazan según el mapa de profundidad: el busto "gira" levemente. */
const BOX = [0.206, 0.108, 0.752, 0.882] as const;               // recorte a la silueta (fracciones de la imagen)
export const BUST_ASPECT = ((BOX[2] - BOX[0]) * 2126) / ((BOX[3] - BOX[1]) * 3036);
const COLS = 96, SHIFT = 0.05, SPRING = 0.08, REPEL_R = 0.16, REPEL_F = 0.9, BACK = 0.06, DAMP = 0.82;

type Dot = { x: number; y: number; r: number; d: number };
const load = (src: string): Promise<HTMLImageElement> => new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ko; im.src = src; });

export class BackBust {
  private dots: Dot[] = [];
  private ox = new Float32Array(0); private oy = new Float32Array(0); private vx = new Float32Array(0); private vy = new Float32Array(0);
  private rows = Math.round(COLS / BUST_ASPECT);
  private ptr: { x: number; y: number } | null = null;
  private tx = 0; private ty = 0; private cx = 0; private cy = 0;
  ready = false;
  /** opacidad extra (0..1) impuesta desde fuera */
  alphaMul = 1;
  private mode: 'idle' | 'burst' | 'reform' = 'idle'; private t0 = 0; private fade = 1;

  constructor(private mx: number, private my: number, private width: number, private alpha = 0.8) {}

  /** Carga las imágenes y construye los puntos. */
  async init(): Promise<void> {
    const [im, dm] = await Promise.all([load(headUrl), load(depthUrl)]);
    const sample = (s: HTMLImageElement): Uint8ClampedArray => {
      const c = document.createElement('canvas'); c.width = COLS; c.height = this.rows;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) return new Uint8ClampedArray(COLS * this.rows * 4);
      const W = s.naturalWidth, H = s.naturalHeight;
      g.drawImage(s, BOX[0] * W, BOX[1] * H, (BOX[2] - BOX[0]) * W, (BOX[3] - BOX[1]) * H, 0, 0, COLS, this.rows);
      return g.getImageData(0, 0, COLS, this.rows).data;
    };
    const px = sample(im), dp = sample(dm);
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < COLS; x++) {
      const i = (y * COLS + x) * 4, a = (px[i + 3] ?? 0) / 255;
      if (a < 0.4) continue;
      const lum = (0.2126 * (px[i] ?? 0) + 0.7152 * (px[i + 1] ?? 0) + 0.0722 * (px[i + 2] ?? 0)) / 255;
      this.dots.push({ x, y, r: Math.min(1, 0.18 + lum * lum * 1.05) * a, d: (dp[i] ?? 0) / 255 - 0.5 });
    }
    const n = this.dots.length;
    this.ox = new Float32Array(n); this.oy = new Float32Array(n); this.vx = new Float32Array(n); this.vy = new Float32Array(n);
    this.ready = true;
  }

  /** Puntero en px de textura de la contraportada (o null). */
  setPointer(x: number | null, y: number | null): void { this.ptr = x === null || y === null ? null : { x, y }; }
  /** Dirección del giro (-1…1) según la posición del puntero respecto al centro de la pantalla. */
  setTilt(x: number, y: number): void { this.tx = x; this.ty = y; }

  /** ¿Está el punto (px de textura) sobre el busto? (elipse que envuelve la silueta) */
  contains(x: number, y: number): boolean {
    const h = (this.width / COLS) * this.rows, a = (x - this.mx) / (this.width * 0.5), b = (y - this.my) / (h * 0.5);
    return a * a + b * b <= 1;
  }

  /** Los puntos salen despedidos desde el centro y se desvanecen; después el busto se recompone. */
  burst(now: number): void {
    if (!this.ready || this.mode !== 'idle') return;
    this.mode = 'burst'; this.t0 = now;
    const cell = this.width / COLS, x0 = this.mx - this.width / 2, y0 = this.my - (cell * this.rows) / 2;
    for (let k = 0; k < this.dots.length; k++) {
      const p = this.dots[k]; if (!p) continue;
      const dx = x0 + (p.x + 0.5) * cell - this.mx, dy = y0 + (p.y + 0.5) * cell - this.my, d = Math.hypot(dx, dy) || 1, v = (0.012 + Math.random() * 0.02) * this.width;
      this.vx[k] = (dx / d) * v; this.vy[k] = (dy / d) * v;
    }
  }

  /** Avanza la física; devuelve true mientras algo se mueve (hay que repintar). */
  update(now = performance.now()): boolean {
    if (!this.ready) return false;
    if (this.mode === 'burst') {
      const u = Math.min(1, (now - this.t0) / 900);
      for (let k = 0; k < this.dots.length; k++) { this.vx[k] = (this.vx[k] ?? 0) * 0.97; this.vy[k] = (this.vy[k] ?? 0) * 0.97; this.ox[k] = (this.ox[k] ?? 0) + (this.vx[k] ?? 0); this.oy[k] = (this.oy[k] ?? 0) + (this.vy[k] ?? 0); }
      this.fade = 1 - u;
      if (u >= 1) { this.ox.fill(0); this.oy.fill(0); this.vx.fill(0); this.vy.fill(0); this.mode = 'reform'; this.t0 = now + 300; this.fade = 0; }
      return true;
    }
    if (this.mode === 'reform') {
      const u = Math.max(0, Math.min(1, (now - this.t0) / 700)); this.fade = u;
      if (u >= 1) this.mode = 'idle';
      return true;
    }
    this.cx += (this.tx - this.cx) * SPRING; this.cy += (this.ty - this.cy) * SPRING;
    const cell = this.width / COLS, x0 = this.mx - this.width / 2, y0 = this.my - (cell * this.rows) / 2;
    const R = REPEL_R * this.width, R2 = R * R;
    let moving = Math.abs(this.tx - this.cx) + Math.abs(this.ty - this.cy) > 0.001 ? 1 : 0;
    let e = 0;
    for (let k = 0; k < this.dots.length; k++) {
      const p = this.dots[k]; if (!p) continue;
      if (this.ptr) {
        const dx = x0 + (p.x + 0.5) * cell + (this.ox[k] ?? 0) - this.ptr.x, dy = y0 + (p.y + 0.5) * cell + (this.oy[k] ?? 0) - this.ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 0.01) { const d = Math.sqrt(d2), f = (1 - d / R) * REPEL_F * cell; this.vx[k] = (this.vx[k] ?? 0) + (dx / d) * f; this.vy[k] = (this.vy[k] ?? 0) + (dy / d) * f; }
      }
      this.vx[k] = ((this.vx[k] ?? 0) - (this.ox[k] ?? 0) * BACK) * DAMP; this.vy[k] = ((this.vy[k] ?? 0) - (this.oy[k] ?? 0) * BACK) * DAMP;
      this.ox[k] = (this.ox[k] ?? 0) + (this.vx[k] ?? 0); this.oy[k] = (this.oy[k] ?? 0) + (this.vy[k] ?? 0);
      e += Math.abs(this.vx[k] ?? 0) + Math.abs(this.vy[k] ?? 0) + Math.abs(this.ox[k] ?? 0) * 0.05;
    }
    return moving > 0 || e / Math.max(1, this.dots.length) > 0.01 || this.ptr !== null;
  }

  draw(g: CanvasRenderingContext2D): void {
    if (!this.ready) return;
    const cell = this.width / COLS, x0 = this.mx - this.width / 2, y0 = this.my - (cell * this.rows) / 2;
    const sx = this.cx * SHIFT * this.width, sy = this.cy * SHIFT * this.width * 0.6;
    g.save(); g.globalAlpha = this.alpha * this.fade * this.alphaMul; g.fillStyle = '#fff'; g.beginPath();
    for (let k = 0; k < this.dots.length; k++) {
      const p = this.dots[k]; if (!p) continue;
      const x = x0 + (p.x + 0.5) * cell + sx * p.d + (this.ox[k] ?? 0), y = y0 + (p.y + 0.5) * cell + sy * p.d + (this.oy[k] ?? 0), r = p.r * cell * 0.5;
      g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2);
    }
    g.fill(); g.restore();
  }
}
