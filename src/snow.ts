/* Nieve en canvas 2D: copos casi cuadrados (esquinas suaves), de tamaño, velocidad y brillo irregulares,
   con ráfagas de viento y parpadeo; nada cae a un ritmo constante. */
export interface SnowOptions {
  count: number; speedMin: number; speedMax: number; wind: number; windVariation: number;
  sizeMin: number; sizeMax: number; opacityMin: number; opacityMax: number; color: string; swayScale: number;
}
interface Flake {
  x: number; y: number; r: number; vy: number; vx: number; phase: number; sway: number; alpha: number;
  rot: number; vrot: number; spd: number; spdF: number; twF: number; twP: number; round: number;
}

export class Snow {
  private readonly g: CanvasRenderingContext2D;
  private flakes: Flake[] = [];
  private W = 1; private H = 1;
  private readonly dpr = Math.min(window.devicePixelRatio || 1, 2);
  private gust = 0;
  private t = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly o: SnowOptions) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.g = ctx;
    this.resize();
  }

  private make(spawnTop: boolean): Flake {
    const o = this.o, rand = (a: number, b: number): number => a + Math.random() * (b - a);
    const sLo = Math.min(o.speedMin, o.speedMax), sHi = Math.max(o.speedMin, o.speedMax);
    const rLo = Math.min(o.sizeMin, o.sizeMax) * 0.55, rHi = Math.max(o.sizeMin, o.sizeMax) * 1.55;
    const oLo = Math.min(o.opacityMin, o.opacityMax) / 100, oHi = Math.max(o.opacityMin, o.opacityMax) / 100;
    const r = rLo + (rHi - rLo) * Math.pow(Math.random(), 1.9);   // muchos pequeños, pocos grandes
    const big = (r - rLo) / (rHi - rLo);                          // los grandes caen algo más rápido (cercanos)
    return {
      x: Math.random() * this.W, y: spawnTop ? -r - Math.random() * 60 : Math.random() * this.H, r,
      vy: rand(sLo, sHi) * (0.55 + 0.9 * big) * rand(0.8, 1.2), vx: rand(-1, 1), phase: rand(0, 6.28), sway: rand(0.15, 1.1) * o.swayScale,
      alpha: rand(oLo, oHi), rot: rand(0, 1.57), vrot: rand(-0.9, 0.9) * (r > 2.6 ? 1 : 0), spd: rand(0, 6.28), spdF: rand(0.0003, 0.0011),
      twF: rand(0.0007, 0.0035), twP: rand(0, 6.28), round: rand(0.12, 0.4)
    };
  }

  resize(): void {
    const o = this.o;
    this.W = Math.max(1, innerWidth); this.H = Math.max(1, innerHeight);
    this.canvas.width = Math.floor(this.W * this.dpr); this.canvas.height = Math.floor(this.H * this.dpr);
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const area = Math.min(1, Math.max(0.35, (this.W * this.H) / (1440 * 900)));
    const n = Math.max(0, Math.round(o.count * area));
    this.flakes = Array.from({ length: n }, () => this.make(false));
    this.draw();
  }

  private draw(): void {
    const g = this.g, t = this.t;
    g.clearRect(0, 0, this.W, this.H);
    g.fillStyle = this.o.color;
    const rr = (g as CanvasRenderingContext2D & { roundRect?: (x: number, y: number, w: number, h: number, r: number) => void }).roundRect;
    for (const f of this.flakes) {
      g.globalAlpha = f.alpha * (0.55 + 0.45 * Math.sin(t * f.twF + f.twP));
      const s = f.r * 2;
      if (f.vrot !== 0) {                                  // los grandes giran lentamente
        g.save(); g.translate(f.x, f.y); g.rotate(f.rot);
        g.beginPath(); if (rr) rr.call(g, -f.r, -f.r, s, s, s * f.round); else g.rect(-f.r, -f.r, s, s); g.fill(); g.restore();
      } else if (f.r > 1.6 && rr) { g.beginPath(); rr.call(g, f.x - f.r, f.y - f.r, s, s, s * f.round); g.fill(); }
      else g.fillRect(f.x - f.r, f.y - f.r, s, s);
    }
    g.globalAlpha = 1;
  }

  step(t: number, k: number): void {
    const o = this.o;
    this.t = t;
    // ráfagas lentas e irregulares (suma de dos ondas)
    this.gust = Math.sin(t * 0.00031) * 0.55 + Math.sin(t * 0.00083 + 1.3) * 0.4 + Math.sin(t * 0.0019 + 0.4) * 0.15;
    for (const f of this.flakes) {
      const vy = f.vy * (1 + 0.35 * Math.sin(t * f.spdF + f.spd));
      f.y += vy * k;
      f.x += (o.wind + this.gust * (0.4 + f.r * 0.12) + f.vx * o.windVariation + Math.sin(t * 0.0012 + f.phase) * f.sway) * k;
      f.rot += f.vrot * 0.016 * k;
      if (f.y - f.r > this.H) { const n = this.make(true); Object.assign(f, n); }
      if (f.x < -f.r - 4) f.x = this.W + f.r; else if (f.x > this.W + f.r + 4) f.x = -f.r;
    }
    this.draw();
  }
}
