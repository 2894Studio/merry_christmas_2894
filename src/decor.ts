import { CONFIG, FONT_FAMILY, PAGE } from './config';
import { C } from './theme';
import { buildSprites, TONES } from './digits';

const { texW: TW } = PAGE;
/** Lienzo de la "doble página": las dos hojas abiertas, de lado a lado. */
export const DW = TW * 2, DH = 520;
const DIG = Array.from(CONFIG.digits);
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

interface Sprite { c: HTMLCanvasElement; w: number; h: number; cx: number; cy: number; ax: number; ay: number }

/** Bola navideña hecha de dígitos: esfera iluminada desde arriba-izquierda (tono = luz, tamaño = escorzo). */
function makeBall(R: number, pal: 0 | 1 | 2, band: boolean, dpr: number): Sprite {
  const padTop = R * 0.7, w = Math.ceil(2 * R + 6), h = Math.ceil(padTop + 2 * R + 6);
  const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.scale(dpr, dpr); g.textAlign = 'center'; g.textBaseline = 'middle';
  const cx = w / 2, cy = padTop + R + 3, step = Math.max(4.6, R * 0.16);
  const L = [-0.42, -0.5, 0.76];
  const pick = (lam: number, inBand: boolean): [string, number] => {
    if (pal === 0) {
      if (inBand) return lam > 0.2 ? [C.sky, 1] : [C.cobalt, 1];
      return lam > 0.62 ? [C.sky, 1] : lam > -0.05 ? [C.cobalt, 1] : [C.ink, 0.9];
    }
    if (pal === 1) {
      if (inBand) return lam > 0.2 ? [C.cobalt, 1] : [C.ink, 0.9];
      return lam > 0.5 ? [C.sky, 0.85] : lam > 0.0 ? [C.sky, 1] : lam > -0.5 ? [C.cobalt, 1] : [C.ink, 0.85];
    }
    if (inBand) return lam > 0.2 ? [C.sky, 1] : [C.cobalt, 1];
    return lam > 0.82 ? [C.sky, 1] : lam > 0.4 ? [C.cobalt, 1] : [C.ink, 0.92];
  };
  const rows = Math.ceil(R / (step * 0.866)) + 1;
  for (let j = -rows; j <= rows; j++) {
    const y = cy + j * step * 0.866;
    for (let i = -rows; i <= rows; i++) {
      const x = cx + i * step + (j & 1 ? step / 2 : 0);
      const dx = (x - cx) / R, dy = (y - cy) / R, r2 = dx * dx + dy * dy;
      if (r2 > 0.955) continue;
      const nz = Math.sqrt(1 - r2), lam = dx * L[0]! + dy * L[1]! + nz * L[2]!;
      const [col, al] = pick(lam, band && Math.abs(dy + 0.06) < 0.12);
      g.font = `700 ${(step * 1.5 * (0.6 + 0.4 * nz)).toFixed(1)}px ${FONT_FAMILY}`;
      g.fillStyle = col; g.globalAlpha = al;
      g.fillText(DIG[(((i * 7 + j * 3) % 4) + 4) % 4] ?? '2', x, y);
    }
  }
  // casquillo y argolla, también de dígitos
  g.fillStyle = C.ink; g.globalAlpha = 0.95;
  const cs = Math.max(4, R * 0.17), capY = cy - R * 0.98;
  for (let r = 0; r < 3; r++) for (let k = -(1 + (r === 2 ? 1 : 0)); k <= 1 + (r === 2 ? 1 : 0); k++) {
    g.font = `700 ${cs.toFixed(1)}px ${FONT_FAMILY}`; g.fillText(DIG[(k + r * 2 + 8) % 4] ?? '8', cx + k * cs * 0.62, capY - r * cs * 0.58);
  }
  const ringR = R * 0.17, ringY = capY - 3 * cs * 0.58 - ringR * 0.55;
  for (let a = 0; a < 9; a++) {
    const t = (a / 9) * Math.PI * 2; g.font = `700 ${(cs * 0.8).toFixed(1)}px ${FONT_FAMILY}`;
    g.fillText(DIG[a % 4] ?? '4', cx + Math.cos(t) * ringR, ringY + Math.sin(t) * ringR);
  }
  g.globalAlpha = 1;
  return { c, w, h, cx, cy, ax: cx, ay: Math.max(0, ringY - ringR - 1) };
}



interface Coil { R: number; L: number; turns: number; strands: 1 | 2; spin: number; n: number; phase: number }
function drawCoil(g: CanvasRenderingContext2D, c: Coil, x: number, y: number, rot: number, t: number, depth: number): void {
  g.save(); g.translate(x, y); g.rotate(rot); g.textAlign = 'center'; g.textBaseline = 'middle';
  const sz = 9.4 * depth;
  for (let pass = 0; pass < 2; pass++) {            // primero la cara trasera, luego la delantera (profundidad)
    for (let s = 0; s < c.strands; s++) {
      for (let k = 0; k < c.n; k++) {
        const u = k / c.n, a = u * Math.PI * 2 * c.turns + c.phase + t * c.spin + s * Math.PI, z = Math.cos(a);
        if ((z >= 0 ? 1 : 0) !== pass) continue;
        const px = Math.sin(a) * c.R, py = u * c.L, size = sz * (0.62 + 0.42 * (z + 1) / 2 * 1.3);
        const front = z > 0.25, mid = z > -0.25;
        g.fillStyle = front ? (s === 0 ? C.cobalt : C.ink) : mid ? C.sky : C.sky;
        g.globalAlpha = (front ? 1 : mid ? 0.85 : 0.5) * 1;
        g.font = `700 ${size.toFixed(1)}px ${FONT_FAMILY}`;
        g.fillText(DIG[(k * 2 + s) % 4] ?? '2', px, py);
      }
    }
  }
  g.restore();
}


/* ───────────────────────── cuerdas verlet ───────────────────────── */
const N = 10;                // partículas por cuerda (0 = ancla en el borde, N-1 = argolla del adorno)
const G = 2600;              // gravedad (px/s²)
const H = 1 / 120;           // paso fijo
const ITER = 12;
const DAMP = 0.9935;
const PR = 12;               // radio del puntero (px de textura)

interface Spec { x: number; kind: 'ball' | 'coil'; Ls: number; R: number; pal: 0 | 1 | 2; band: boolean; L?: number }
const SPECS: Spec[] = [
  { x: 84, kind: 'ball', Ls: 90, R: 34, pal: 1, band: false },
  { x: 206, kind: 'coil', Ls: 80, R: 15, pal: 0, band: false, L: 170 },
  { x: 332, kind: 'ball', Ls: 150, R: 46, pal: 0, band: true },
  { x: 452, kind: 'coil', Ls: 50, R: 17, pal: 0, band: false, L: 210 },
  { x: 578, kind: 'ball', Ls: 60, R: 38, pal: 2, band: true },
  { x: 702, kind: 'coil', Ls: 150, R: 14, pal: 0, band: false, L: 150 },
  { x: 826, kind: 'ball', Ls: 100, R: 44, pal: 1, band: false },
  { x: 958, kind: 'coil', Ls: 70, R: 16, pal: 0, band: false, L: 200 },
  { x: 1092, kind: 'ball', Ls: 130, R: 40, pal: 0, band: false },
  { x: 1216, kind: 'coil', Ls: 60, R: 15, pal: 0, band: false, L: 180 },
  { x: 1342, kind: 'ball', Ls: 70, R: 48, pal: 2, band: true },
  { x: 1466, kind: 'coil', Ls: 130, R: 16, pal: 0, band: false, L: 160 },
  { x: 1590, kind: 'ball', Ls: 160, R: 36, pal: 1, band: false },
  { x: 1716, kind: 'coil', Ls: 55, R: 17, pal: 0, band: false, L: 210 },
  { x: 1846, kind: 'ball', Ls: 100, R: 44, pal: 0, band: true },
  { x: 1966, kind: 'coil', Ls: 120, R: 15, pal: 0, band: false, L: 170 }
];

interface Rope {
  ax: number; Ls: number; kind: 'ball' | 'coil'; spr?: Sprite; coil?: Coil; size: number; arm: number[]; bodyR: number;
  x: Float32Array; y: Float32Array; ox: Float32Array; oy: Float32Array;
  th: number; om: number;
  aY: number; aV: number; mode: 'wait' | 'fall' | 'hang' | 'reel' | 'gone'; delay: number; bounces: number; f: number; reelT: number;
  x0: number; x1: number;
  /** Excluida por el diseño (p. ej. cae sobre el logo): no cuelga. */
  skip?: boolean;
  /** Visibilidad (0..1) impuesta desde fuera (diorama: cuerdas que giran con la escena). */
  vis?: number;
}

/**
 * Adornos colgantes (bolas y espirales hechos de dígitos) que salen del borde superior de la tarjeta y
 * cruzan las dos páginas. Cada cuerda es una cadena verlet: cae al abrir y rebota al tensarse, el puntero la
 * empuja como un cuerpo móvil (un barrido rápido transmite más impulso) y al cerrar se recoge hacia el borde.
 */
export class HangingDecor {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly ropes: Rope[] = [];
  private readonly dig: HTMLCanvasElement[];
  private live = false;
  private t = 0;
  private acc = 0;
  private lastPaint = -1;
  private q: { x: number; y: number } | null = null;
  private qPrev: { x: number; y: number } | null = null;
  private calm = 0;
  private asleep = false;
  private maxExt = 330;
  reduced = false;
  /** Hay cambios en la mitad izquierda / derecha desde la última vez que se pusieron a false. */
  dirtyL = true; dirtyR = true;
  /** Energía del último paso (para pruebas). */
  energy = 0;

  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = DW; this.canvas.height = DH;
    this.g = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.dig = buildSprites(DIG);
    for (const s of SPECS) this.ropes.push(this.makeRope(s));
  }

  private makeRope(s: Spec): Rope {
    const r: Rope = {
      ax: s.x, Ls: s.Ls, kind: s.kind, size: 0, arm: [], bodyR: 0, th: 0, om: 0, aY: 0, aV: 0, mode: 'gone', delay: 0, bounces: 0, f: 1, reelT: 0, x0: 0, x1: 0,
      x: new Float32Array(N), y: new Float32Array(N), ox: new Float32Array(N), oy: new Float32Array(N)
    };
    if (s.kind === 'ball') {
      r.spr = makeBall(s.R, s.pal, s.band, 2); r.size = r.spr.h - r.spr.ay;
      r.bodyR = s.R * 0.96; r.arm = [r.spr.cy - r.spr.ay];
    } else {
      const L = s.L ?? 190;
      r.coil = { R: s.R, L, turns: rand(3.2, 4.2), strands: s.pal === 0 && s.x % 2 === 0 ? 2 : 1, spin: rand(1.5, 2.4) * (Math.random() < 0.5 ? -1 : 1), n: Math.round(L / 6.8), phase: rand(0, 6.28) };
      r.size = L; r.bodyR = s.R + 8; r.arm = [L * 0.2, L * 0.5, L * 0.8];
    }
    r.Ls = Math.min(r.Ls, Math.max(30, this.maxExt - r.size));
    return r;
  }

  /** Altura máxima (y) que pueden alcanzar los adornos; se reduce en la mitad izquierda para no pisar el deseo. */
  limit(maxExtLeft: number, maxExtRight: number): void {
    for (const r of this.ropes) {
      const spec = SPECS[this.ropes.indexOf(r)] as Spec;
      const cap = r.ax < TW ? maxExtLeft : maxExtRight;
      r.Ls = Math.max(24, Math.min(spec.Ls, cap - r.size));
    }
  }

  private segLen(r: Rope): number { return (r.Ls * r.f) / (N - 1); }

  private place(r: Rope): void {
    const seg = this.segLen(r);
    for (let i = 0; i < N; i++) { r.x[i] = r.ax; r.y[i] = r.aY + i * seg; r.ox[i] = r.x[i] as number; r.oy[i] = r.y[i] as number; }
    r.th = 0; r.om = 0;
  }

  /** Oculta todo al instante. */
  hide(): void {
    this.live = false; this.q = null; this.qPrev = null;
    for (const r of this.ropes) r.mode = 'gone';
    this.g.clearRect(0, 0, DW, DH); this.dirtyL = this.dirtyR = true;
  }

  /** Los adornos caen desde el borde superior (en cascada) y rebotan al tensarse la cuerda. */
  show(reduced: boolean): void {
    this.reduced = reduced; this.live = true; this.t = 0; this.acc = 0; this.asleep = false; this.calm = 0; this.lastPaint = -1;
    const order = this.ropes.map((_, i) => i).sort((a, b) => Math.abs((this.ropes[a] as Rope).ax - TW) - Math.abs((this.ropes[b] as Rope).ax - TW));
    this.ropes.forEach((r, i) => {
      r.f = 1; r.bounces = 0; r.reelT = 0;
      if (r.skip) { r.f = 0; r.mode = 'gone'; return; }
      if (reduced) { r.aY = 0; r.aV = 0; r.mode = 'hang'; this.place(r); return; }
      r.aY = -(r.Ls + r.size + 40); r.aV = 650; r.mode = 'wait';
      r.delay = 0.05 + (order.indexOf(i) % 8) * 0.07 + rand(0, 0.12) + Math.floor(order.indexOf(i) / 8) * 0.25;
      this.place(r);
      for (let k = 0; k < N; k++) r.oy[k] = (r.y[k] as number) - 650 * H;
    });
    this.dirtyL = this.dirtyR = true;
    if (reduced) this.paint();
  }

  /** Excluye las cuerdas cuyo ancla `ax` (px de textura) cumpla `pred`. Devuelve true si cambió el conjunto (hay que volver a `show`). */
  skipWhere(pred: (ax: number) => boolean): boolean {
    let changed = false;
    for (const r of this.ropes) { const s = pred(r.ax); if (s !== !!r.skip) { r.skip = s; changed = true; if (s) { r.mode = 'gone'; r.f = 0; } } }
    return changed;
  }

  get ropeCount(): number { return this.ropes.length; }

  /** Mueve el ancla de una cuerda (la cadena se balancea sola) y fija su visibilidad. Devuelve true si se movió. */
  setAnchor(i: number, ax: number, vis: number): void {
    const r = this.ropes[i]; if (!r) return;
    if (Math.abs(r.ax - ax) > 0.01) { r.ax = ax; this.wake(); }
    if (Math.abs((r.vis ?? 1) - vis) > 0.004) { r.vis = vis; this.wake(); }
  }

  /** Se recogen hacia el borde (el hilo se enrolla y el adorno sube). */
  retract(): void {
    if (!this.live) return;
    this.asleep = false; this.calm = 0;
    let i = 0;
    for (const r of this.ropes) {
      if (r.mode === 'gone') continue;
      r.mode = 'reel'; r.reelT = -((i % 6) * 0.04 + rand(0, 0.07)) / 0.72; i++;
    }
    if (this.reduced) for (const r of this.ropes) { r.f = 0; r.mode = 'gone'; }
  }

  /** ¿Siguen visibles (o recogiéndose)? */
  get busy(): boolean { return this.live && this.ropes.some((r) => r.mode !== 'gone'); }

  /** Una pulsación en la tarjeta los mece. */
  kick(): void {
    this.wake();
    for (const r of this.ropes) {
      if (r.mode !== 'hang') continue;
      const s = (Math.random() < 0.5 ? -1 : 1) * rand(35, 100);
      for (let i = 1; i < N; i++) r.ox[i] = (r.x[i] as number) - s * (i / (N - 1)) * H;
      r.om += (s / 330) * rand(0.4, 0.9);
    }
  }

  private wake(): void { this.asleep = false; this.calm = 0; }

  /** Puntero en coordenadas de doble página (null = fuera). */
  setPointer(x: number | null, y: number | null): void {
    if (x === null || y === null) { this.q = null; this.qPrev = null; return; }
    if (!this.q) { this.q = { x, y }; this.qPrev = { x, y }; return; }
    this.q = { x, y };
  }

  update(dt: number): void {
    if (!this.live) return;
    dt = Math.min(dt, 0.05); this.t += dt;
    if (this.asleep && !this.q && !this.ropes.some((r) => r.mode === 'wait' || r.mode === 'fall' || r.mode === 'reel')) return;
    this.acc += dt;
    const steps = Math.min(6, Math.floor(this.acc / H));
    this.acc -= steps * H; if (this.acc > H) this.acc = 0;
    const qa = this.qPrev, qb = this.q;
    if (this.q) this.asleep = false;
    let en = 0;
    for (let s = 0; s < steps; s++) {
      const u0 = s / steps, u1 = (s + 1) / steps;
      const a = qa && qb ? { x: qa.x + (qb.x - qa.x) * u0, y: qa.y + (qb.y - qa.y) * u0 } : null;
      const b = qa && qb ? { x: qa.x + (qb.x - qa.x) * u1, y: qa.y + (qb.y - qa.y) * u1 } : null;
      for (const r of this.ropes) en += this.step(r, a, b);
    }
    if (this.q) this.qPrev = { x: this.q.x, y: this.q.y };
    this.energy = en / Math.max(1, steps);
    // reposo: cuando casi no hay movimiento se congela (sin viento constante)
    const moving = this.ropes.some((r) => r.mode === 'wait' || r.mode === 'fall' || r.mode === 'reel');
    if (!moving && !this.q && this.energy < 1.0) { this.calm += dt; if (this.calm > 0.5) { this.freeze(); } } else this.calm = 0;
    if (this.lastPaint < 0 || this.t - this.lastPaint >= 1 / 30 || this.reduced) { this.lastPaint = this.t; this.paint(); }
  }

  private freeze(): void {
    this.asleep = true;
    for (const r of this.ropes) {
      if (r.mode !== 'hang') continue;
      for (let i = 0; i < N; i++) { r.ox[i] = r.x[i] as number; r.oy[i] = r.y[i] as number; }
      r.om = 0; r.th = this.target(r);
    }
    this.paint();
  }

  private target(r: Rope): number { return Math.atan2((r.x[N - 1] as number) - (r.x[N - 2] as number), (r.y[N - 1] as number) - (r.y[N - 2] as number)); }

  /** Un paso fijo de la cuerda; devuelve la energía cinética aproximada. */
  private step(r: Rope, qa: { x: number; y: number } | null, qb: { x: number; y: number } | null): number {
    if (r.mode === 'gone') return 0;
    if (r.mode === 'wait') { if (this.t >= r.delay) r.mode = 'fall'; else return 1; }
    const { x, y, ox, oy } = r;
    // ancla
    if (r.mode === 'fall') {
      r.aV += G * H; r.aY += r.aV * H;
      if (r.aY >= 0) {
        r.aY = 0;
        if (r.aV > 300 && r.bounces < 2) { r.aV *= -0.2; r.bounces++; r.om += rand(-0.5, 0.5); } else { r.aV = 0; r.mode = 'hang'; r.om += rand(-0.4, 0.4); }
      }
    } else if (r.mode === 'reel') {
      r.reelT += H / 0.72;
      if (r.reelT >= 1) { r.mode = 'gone'; r.f = 0; return 0; }
      const u = Math.max(0, r.reelT), e = u * u * (1.6 - 0.6 * u);
      r.f = 1 - e; r.aY = -e * (r.size + 24);
    }
    // integración
    let en = 0;
    for (let i = 1; i < N; i++) {
      const vx = ((x[i] as number) - (ox[i] as number)) * DAMP, vy = ((y[i] as number) - (oy[i] as number)) * DAMP;
      ox[i] = x[i] as number; oy[i] = y[i] as number;
      x[i] = (x[i] as number) + vx; y[i] = (y[i] as number) + vy + G * H * H;
      en += Math.abs(vx) + Math.abs(vy);
    }
    x[0] = r.ax; y[0] = r.aY; ox[0] = r.ax; oy[0] = r.aY;
    // puntero: cápsula entre su posición al inicio y al final del paso
    if (qa && qb && (r.mode === 'hang' || r.mode === 'fall')) this.collide(r, qa, qb);
    // restricciones de distancia (la cuerda no se estira, pero sí se afloja)
    const seg = this.segLen(r);
    for (let it = 0; it < ITER; it++) {
      for (let i = 0; i < N - 1; i++) {
        const dx = (x[i + 1] as number) - (x[i] as number), dy = (y[i + 1] as number) - (y[i] as number), d = Math.hypot(dx, dy) || 1e-6;
        if (d <= seg) continue;
        const wi = i === 0 ? 0 : 1, wj = i + 1 === N - 1 ? 0.42 : 1, ws = wi + wj, k = (d - seg) / d;
        x[i] = (x[i] as number) + dx * k * (wi / ws); y[i] = (y[i] as number) + dy * k * (wi / ws);
        x[i + 1] = (x[i + 1] as number) - dx * k * (wj / ws); y[i + 1] = (y[i + 1] as number) - dy * k * (wj / ws);
      }
      x[0] = r.ax; y[0] = r.aY;
    }
    // el adorno sigue la dirección del último tramo con un muelle angular
    const tgt = r.mode === 'fall' ? 0 : this.target(r), wrap = Math.atan2(Math.sin(tgt - r.th), Math.cos(tgt - r.th));
    r.om += (95 * wrap - 9 * r.om) * H; r.th += r.om * H; r.th -= Math.PI * 2 * Math.round(r.th / (Math.PI * 2));
    en += Math.abs(r.om) * 6;
    return en;
  }

  /** El puntero empuja cuerda y adorno; el desplazamiento se convierte (en parte) en velocidad → impulso. */
  private collide(r: Rope, a: { x: number; y: number }, b: { x: number; y: number }): void {
    const { x, y, ox, oy } = r;
    const near = (px: number, py: number, rad: number): { dx: number; dy: number; pen: number } | null => {
      const sx = b.x - a.x, sy = b.y - a.y, l2 = sx * sx + sy * sy;
      const u = l2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * sx + (py - a.y) * sy) / l2)) : 0;
      const cx = a.x + sx * u, cy = a.y + sy * u, dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy);
      if (d >= rad) return null;
      if (d < 1e-4) return { dx: -(sy || 1) / (Math.hypot(sx, sy) || 1), dy: sx / (Math.hypot(sx, sy) || 1), pen: rad };
      return { dx: dx / d, dy: dy / d, pen: rad - d };
    };
    for (let i = 2; i < N - 1; i++) {                       // el hilo
      const c = near(x[i] as number, y[i] as number, PR + 5);
      if (!c) continue;
      const m = Math.min(c.pen * 0.65, 8);
      x[i] = (x[i] as number) + c.dx * m; y[i] = (y[i] as number) + c.dy * m;
      ox[i] = (ox[i] as number) + c.dx * m * 0.88; oy[i] = (oy[i] as number) + c.dy * m * 0.88;
    }
    const last = N - 1, s = Math.sin(r.th), co = Math.cos(r.th);
    for (const o of r.arm) {                                // el cuerpo del adorno
      const cx = (x[last] as number) + s * o, cy = (y[last] as number) + co * o;
      const c = near(cx, cy, PR + r.bodyR);
      if (!c) continue;
      const m = Math.min(c.pen * 0.65, 8), dxm = c.dx * m, dym = c.dy * m;
      const n = dxm * co - dym * s;                           // componente perpendicular al eje (giro)
      const dth = 0.4 * (n / Math.max(o, 14));
      r.th += dth; r.om += (dth / H) * 0.05;
      x[last] = (x[last] as number) + dxm * 0.5; y[last] = (y[last] as number) + dym * 0.5;
      ox[last] = (ox[last] as number) + dxm * 0.44; oy[last] = (oy[last] as number) + dym * 0.44;
    }
    // los adornos vecinos no se atraviesan
    const i0 = this.ropes.indexOf(r);
    for (let j = i0 + 1; j < Math.min(this.ropes.length, i0 + 3); j++) this.repel(r, this.ropes[j] as Rope);
  }

  private repel(a: Rope, b: Rope): void {
    if (b.mode === 'gone') return;
    const l = N - 1;
    const ax = (a.x[l] as number) + Math.sin(a.th) * a.arm[Math.floor(a.arm.length / 2)]!, ay = (a.y[l] as number) + Math.cos(a.th) * a.arm[Math.floor(a.arm.length / 2)]!;
    const bx = (b.x[l] as number) + Math.sin(b.th) * b.arm[Math.floor(b.arm.length / 2)]!, by = (b.y[l] as number) + Math.cos(b.th) * b.arm[Math.floor(b.arm.length / 2)]!;
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, need = a.bodyR + b.bodyR + 4;
    if (d >= need) return;
    const push = (need - d) * 0.5 * (dx / d);
    a.x[l] = (a.x[l] as number) - push * 0.5; b.x[l] = (b.x[l] as number) + push * 0.5;
  }

  /** Posición del adorno i (para pruebas): [x, y] del centro del cuerpo. */
  probe(i: number): { x: number; y: number; th: number } {
    const r = this.ropes[i] as Rope, l = N - 1, o = r.arm[Math.floor(r.arm.length / 2)] as number;
    return { x: (r.x[l] as number) + Math.sin(r.th) * o, y: (r.y[l] as number) + Math.cos(r.th) * o, th: r.th };
  }
  get count(): number { return this.ropes.length; }
  /** Para pruebas: extensión vertical actual de la cuerda i (largo de la cuerda + cuerpo). */
  ext(i: number): { f: number; mode: string; top: number; bottom: number } {
    const r = this.ropes[i] as Rope;
    return { f: r.f, mode: r.mode, top: r.aY, bottom: (r.y[N - 1] as number) + r.size };
  }

  private paint(): void {
    const g = this.g;
    g.clearRect(0, 0, DW, DH);
    let dl = false, dr = false;
    for (const r of this.ropes) {
      if (r.mode === 'wait' || r.mode === 'gone') continue;
      const i0 = this.ropes.indexOf(r), va = r.vis ?? 1;
      if (va <= 0.01) continue;
      // hilo de dígitos a lo largo de la cadena
      let dist = 0, next = 0, k = 0, minX = 1e9, maxX = -1e9;
      for (let i = 0; i < N - 1; i++) {
        const x0 = r.x[i] as number, y0 = r.y[i] as number, x1 = r.x[i + 1] as number, y1 = r.y[i + 1] as number;
        const sl = Math.hypot(x1 - x0, y1 - y0);
        while (next <= dist + sl && sl > 0) {
          const u = (next - dist) / sl, px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u;
          next += 6.2; k++;
          if (py < -8) continue;
          const ink = k % 4 === 0;
          const spr = this.dig[(((k + i0) % 4) * TONES.length) + (ink ? 2 : 0)] as HTMLCanvasElement;
          g.globalAlpha = (ink ? 0.7 : 1) * va; g.drawImage(spr, px - 6.6, py - 6.6, 13.2, 13.2);
          if (px < minX) minX = px; if (px > maxX) maxX = px;
        }
        dist += sl;
      }
      g.globalAlpha = va;
      const bx = r.x[N - 1] as number, by = r.y[N - 1] as number;
      g.save(); g.translate(bx, by); g.rotate(-r.th);
      if (r.kind === 'ball' && r.spr) g.drawImage(r.spr.c, -r.spr.ax, -r.spr.ay, r.spr.w, r.spr.h);
      else if (r.coil) { const exc = Math.min(1.4, Math.abs(r.om) * 0.35); r.coil.phase += (0.004 + 0.02 * exc) * r.coil.spin; drawCoil(g, r.coil, 0, 0, 0, 0, 1); }
      g.restore();
      const rad = r.bodyR + 6, sx = Math.sin(r.th) * r.size * 0.5;
      minX = Math.min(minX, bx + sx - rad); maxX = Math.max(maxX, bx + sx + rad);
      if (minX < TW + 40) dl = true; if (maxX > TW - 40) dr = true;
    }
    g.globalAlpha = 1;
    this.dirtyL = this.dirtyL || dl; this.dirtyR = this.dirtyR || dr;
  }
}
