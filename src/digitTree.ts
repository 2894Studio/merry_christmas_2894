/*
 * Árbol de Navidad hecho solo con los dígitos de CONFIG.digits.
 *  - Pretext (@chenglou/pretext) reparte los dígitos en filas de ancho variable (silueta de pino con
 *    faldas escalonadas) y mide cada glifo: no se toca el DOM ni se adivinan anchuras.
 *  - Guirnaldas luminosas, bolas de adorno y estrella se forman también con dígitos (sin otros símbolos).
 *  - Cada dígito es una partícula con físicas: muelle hacia su sitio, amortiguación, giro,
 *    colisión con el puntero (un disco sólido que se mueve) y entre dígitos.
 */
import { prepareWithSegments, layoutNextLine, clearCache, type LayoutCursor } from '@chenglou/pretext';
import { COLORS } from './config';

const PALETTE = [COLORS.sky, COLORS.white, COLORS.ink, COLORS.cloud] as const;
const COL_SKY = 0, COL_WHITE = 1, COL_INK = 2, COL_CLOUD = 3;

type Role = 'leaf' | 'spark' | 'orn' | 'garland' | 'trunk' | 'star' | 'ray';

interface Glyph {
  ch: string; role: Role; col: number; s: number; alpha: number;
  hx: number; hy: number; x: number; y: number; vx: number; vy: number;
  a: number; w: number; r: number; phase: number; speed: number;
  /** posición a lo largo de la guirnalda (0..1) para la luz que corre */
  u: number; garland: number;
  /** flexibilidad (0 rígido … 1 punta de rama) y brillo por contacto del cursor */
  flex: number; hot: number;
  /** profundidad (px) sobre el eje del árbol: permite girarlo en 3D */
  z: number;
  /** transformación en mensaje: destino de profundidad, escala y opacidad (se acercan suavemente), instante de salida y estado final */
  zT: number; sT: number; aT: number; at: number; to?: Look; orig?: Look;
}

/** Aspecto/posición de reposo de un dígito (el del árbol o el del mensaje). */
interface Look { hx: number; hy: number; z: number; col: number; alpha: number; s: number; role: Role; flex: number }

export interface DigitTreeOptions {
  digits: string; width: number; height: number; fontFamily: string; reduced: boolean;
  /** Árbol como volumen: giro completo (`spin`), cara trasera y orden por profundidad. */
  volume?: boolean;
}

const FS = 18;            // tamaño de letra (px de textura lógica)
const LS = 0.7;           // letterSpacing
const LH = 15.8;          // interlineado
const STEP = 1 / 120;     // paso fijo de la simulación
const K_SPRING = 90, K_ROT = 80, C_ROT = 6;
const REACH = 96;          // radio del soplo del cursor
const U = FS / 15;       // escala de las separaciones de los adornos
const ZM = 420, NB = 56;  // modo volumen: rango de profundidades y cubos del orden por profundidad

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

function inPoly(px: number, py: number, pts: readonly [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!, [xj, yj] = pts[j]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export class DigitTree {
  readonly glyphs: Glyph[] = [];
  lightsOn = true;
  /** ¿Hay dígitos fuera de su sitio? (para decidir cuánto redibujar) */
  active = false;
  /** Región del árbol en coordenadas de textura (para detectar toques) */
  readonly bounds = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** filas medidas con Pretext, útiles para pruebas */
  rowsInfo: { text: string; width: number }[] = [];

  private readonly sprites = new Map<string, HTMLCanvasElement>();
  private glow: HTMLCanvasElement | null = null;
  private lightsLevel = 1;
  private acc = 0;
  private time = 0;
  /** giro del árbol sobre su eje vertical (rad), con muelle y amortiguación */
  yaw = 0; private yawV = 0;
  /** giro absoluto (rad) impuesto desde fuera (modo volumen): se suma al vaivén de `yaw` */
  spin = 0;
  /** multiplicador de opacidad de todo el árbol */
  alphaMul = 1;
  private cx = 0;
  private starY = 0;
  private readonly ptr = { x: 0, y: 0, vx: 0, vy: 0, on: false, seen: false, t: 0 };

  constructor(private readonly o: DigitTreeOptions) {}

  private hw: (y: number) => number = () => 0;
  /** Semianchura del follaje (px de textura) a la altura `y`, medida como la usan los dígitos para ponerse sobre la superficie. */
  halfWidthAt(y: number): number { return this.hw(y - 16); }
  /** Eje del árbol (x de textura) y giro actual (rad): permiten colgar cosas que giran con él. */
  get axisX(): number { return this.cx; }
  get theta(): number { return this.yaw + this.spin; }

  /* ---------- Maquetación con Pretext ---------- */
  build(): void {
    const { digits, width, fontFamily } = this.o;
    clearCache();
    this.glyphs.length = 0;
    this.rowsInfo = [];
    const rnd = mulberry32(2894);
    const font = `700 ${FS}px ${fontFamily}`;
    const cx = (this.cx = width / 2);

    // Anchura de cada dígito, medida por Pretext (incluye el letterSpacing).
    const adv = new Map<string, number>();
    for (const ch of new Set(Array.from(digits))) {
      const p = prepareWithSegments(ch, font, { letterSpacing: LS });
      adv.set(ch, p.widths[0] ?? FS * 0.6);
    }
    const prepared = prepareWithSegments(digits.repeat(3000), font, { letterSpacing: LS });

    /* silueta: cinco faldas escalonadas sobre una envolvente casi triangular */
    const top = 330, bottom = 1168, rows = Math.round((bottom - top) / LH);
    const tierStarts = [0, 0.1, 0.215, 0.34, 0.475, 0.62, 0.775];
    const envelope = (t: number): number => 50 + 690 * Math.pow(t, 0.9);
    const tierOf = (t: number): { k: number; u: number } => {
      let k = 0;
      for (let i = 0; i < tierStarts.length; i++) if (t >= tierStarts[i]!) k = i;
      const a = tierStarts[k]!, b = tierStarts[k + 1] ?? 1.0001;
      return { k, u: clamp((t - a) / (b - a), 0, 1) };
    };
    // Cada piso es una "falda" de ramas: arranca remetido bajo el piso de arriba y se abre
    // hacia fuera con la punta caída, como un abeto de verdad.
    const widthAt = (t: number): number => {
      const { k, u } = tierOf(t);
      const bEnd = tierStarts[k + 1] ?? 1;
      const tip = envelope(bEnd) * (1 + 0.07 * Math.sin(k * 2.3 + 0.6));
      const base = envelope(tierStarts[k]!) * 0.56;
      const lip = u > 0.84 ? 1 - Math.pow((u - 0.84) / 0.16, 2) * 0.16 : 1;
      return (base + (tip - base) * Math.pow(u, 0.95)) * lip;
    };
    const rowY = (i: number): number => top + i * LH;
    const hwAtY = (y: number): number => widthAt(clamp((y - top) / (bottom - top), 0, 1)) / 2;
    this.hw = hwAtY;

    /* zonas que el follaje deja libres: guirnaldas, bolas y estrella */
    const holes: { x: number; y: number; r: number }[] = [];
    const sy = (this.starY = 292);

    // Guirnaldas: líneas onduladas de dígitos que cruzan el árbol en diagonal.
    interface GPoint { x: number; y: number; u: number; g: number; ang: number }
    const garlands: GPoint[] = [];
    const starts = [0.2, 0.4, 0.6, 0.79];
    starts.forEach((t0, g) => {
      const y0 = top + t0 * (bottom - top), dy = 58 + g * 8, dir = g % 2 === 0 ? 1 : -1, ph = g * 1.3;
      let prev: { x: number; y: number } | null = null, acc = 0, total = 0;
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i <= 400; i++) {
        const u = i / 400;
        const y = y0 + dy * u + 15 * Math.sin(u * Math.PI * 3.2 + ph);
        const hw = hwAtY(y) * 0.94;
        const x = cx + dir * (2 * u - 1) * hw;
        pts.push({ x, y });
        if (prev) total += Math.hypot(x - prev.x, y - prev.y);
        prev = { x, y };
      }
      prev = null;
      let k = 0;
      pts.forEach((p, i) => {
        if (prev) acc += Math.hypot(p.x - prev.x, p.y - prev.y);
        if (!prev || acc >= 6.2 * U) {
          if (prev) acc = 0;
          garlands.push({ x: p.x, y: p.y, u: i / 400, g, ang: prev ? Math.atan2(p.y - prev.y, p.x - prev.x) : 0 });
          k++;
        }
        prev = p;
      });
      void total; void k;
    });

    // Bolas de adorno (discos de dígitos en retícula hexagonal).
    const orns = [
      { t: 0.3, f: -0.36, r: 30, col: COL_WHITE }, { t: 0.42, f: 0.3, r: 33, col: COL_INK },
      { t: 0.54, f: -0.1, r: 46, col: COL_WHITE }, { t: 0.65, f: -0.55, r: 34, col: COL_INK },
      { t: 0.7, f: 0.5, r: 40, col: COL_WHITE }, { t: 0.86, f: -0.2, r: 42, col: COL_INK },
      { t: 0.9, f: 0.55, r: 32, col: COL_WHITE }
    ].map((o) => {
      const y = top + o.t * (bottom - top);
      return { x: cx + o.f * hwAtY(y) * 1.4, y, r: o.r, col: o.col };
    });
    // Las luces y las bolas se apoyan SOBRE el follaje: huecos mínimos y sin cruzarse entre sí.
    const nearOrn = (x: number, y: number, pad: number): boolean => orns.some((o) => Math.hypot(x - o.x, y - o.y) < o.r + pad);
    for (let i = garlands.length - 1; i >= 0; i--) if (nearOrn(garlands[i]!.x, garlands[i]!.y, 7 * U)) garlands.splice(i, 1);
    for (const p of garlands) holes.push({ x: p.x, y: p.y, r: 4.2 * U });
    for (const o of orns) holes.push({ x: o.x, y: o.y, r: o.r * 0.82 });
    holes.push({ x: cx, y: sy + 4, r: 50 });

    // Rejilla para consultar rápido las zonas libres.
    const HC = 40, hgrid = new Map<number, number[]>();
    holes.forEach((h, i) => {
      for (let gx = Math.floor((h.x - h.r) / HC); gx <= Math.floor((h.x + h.r) / HC); gx++)
        for (let gy = Math.floor((h.y - h.r) / HC); gy <= Math.floor((h.y + h.r) / HC); gy++) {
          const k = gx * 4096 + gy; const a = hgrid.get(k); if (a) a.push(i); else hgrid.set(k, [i]);
        }
    });
    const blocked = (x: number, y: number): boolean => {
      const a = hgrid.get(Math.floor(x / HC) * 4096 + Math.floor(y / HC));
      if (!a) return false;
      for (const i of a) { const h = holes[i]!; if ((x - h.x) ** 2 + (y - h.y) ** 2 < h.r * h.r) return true; }
      return false;
    };

    /* Modelo de luz (nada aleatorio): una luz arriba a la izquierda sobre un cono. La cara
       izquierda recibe luz, la derecha queda en sombra; bajo la falda de cada piso hay sombra
       proyectada; y los tonos se escalonan en cuatro valores para leerse como volumen. */
    const lambert = (sx: number): number => {
      const sc = clamp(sx, -1, 1), nz = Math.sqrt(1 - sc * sc);
      return clamp((-0.495 * sc + 0.18 + 0.63 * nz + 0.25) / 1.05, 0, 1);
    };
    const smooth = (a: number, b: number, x: number): number => { const q = clamp((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
    const tone = (v: number): { col: number; alpha: number } => {
      if (v > 0.74) return { col: COL_CLOUD, alpha: 1 };
      if (v > 0.56) return { col: COL_CLOUD, alpha: 0.6 };
      if (v > 0.38) return { col: COL_SKY, alpha: 0.95 };
      if (v > 0.2) return { col: COL_SKY, alpha: 0.5 };
      return { col: COL_INK, alpha: 0.5 };
    };

    /* follaje: Pretext reparte el texto fila a fila con el ancho de la silueta */
    let cursor: LayoutCursor | undefined;
    for (let i = 0; i < rows; i++) {
      const y = rowY(i), t = i / (rows - 1);
      // borde orgánico: ondulación suave + dentado de ramitas
      const wob = 1 + 0.03 * Math.sin(i * 0.9 + 1.3) + 0.025 * Math.sin(i * 2.3) + 0.02 * (rnd() - 0.5);
      const rowW = widthAt(t) * wob;
      const line = layoutNextLine(prepared, rowW, cursor);
      if (!line) break;
      cursor = line.end;
      this.rowsInfo.push({ text: line.text, width: line.width });
      let x = cx - line.width / 2 + rowW * 0.5 * 0.09 * Math.sin(tierOf(t).k * 2.1 + 1);
      for (const ch of Array.from(line.text)) {
        const w = adv.get(ch) ?? FS * 0.6;
        const gx = x + w / 2; x += w;
        const hw0 = rowW / 2, e = clamp(Math.abs(gx - cx) / hw0, 0, 1);
        const { k: tk, u: tu } = tierOf(t);
        // las puntas de las ramas cuelgan y se aclaran en filamentos
        if (e > 0.86 && rnd() < (e - 0.86) * 1.5 * (0.4 + 0.6 * tu)) continue;
        const gy = y + 38 * Math.pow(e, 2.2) * (0.3 + 0.7 * tu);
        if (blocked(gx, gy)) continue;
        // luz de "modelado": más clara hacia el eje y el centro, más sombra en los bordes y abajo
        const hw = hw0;
        // ramas en abanico (franjas que salen del eje) + sombra bajo la falda del piso de arriba
        const fan = 0.5 + 0.5 * Math.sin(((gx - cx) / hw) * (5 + tk * 0.6) * Math.PI * 0.5 + tk * 1.9 + tu * 2.6);
        const sx = (gx - cx) / hw;
        const ao = 0.28 + 0.72 * smooth(0, 0.55, tu);              // sombra proyectada por el piso de arriba
        const rim = smooth(0.78, 1, tu) * (0.5 + 0.5 * (1 - sx)) * 0.16; // la punta de cada falda atrapa luz
        const v = clamp(lambert(sx) * 0.84 * ao * (0.9 + 0.1 * fan) + rim - t * 0.08, 0, 1);
        const tn = tone(v);
        this.glyphs.push(this.mk(ch, 'leaf', tn.col, 1, tn.alpha, gx, gy));
      }
    }

    /* terminaciones: ramas sueltas que salen de cada piso, se arquean, caen y acaban en punta
       (los dígitos se hacen más pequeños y tenues hacia la punta, como en la referencia) */
    {
      const seqB = Array.from(digits);
      let n = 0;
      for (let k = 0; k < tierStarts.length; k++) {
        const ya = top + tierStarts[k]! * (bottom - top);
        const yb = top + (tierStarts[k + 1] ?? 1) * (bottom - top);
        const hwTip = hwAtY(ya + 0.84 * (yb - ya));
        const nB = 6 + Math.round(k * 0.8);
        for (const side of [-1, 1]) {
          for (let j = 0; j < nB; j++) {
            const f = (j + 0.5) / nB;                       // 0 = rama corta/alta, 1 = rama larga/baja
            const jit = (rnd() - 0.5);
            const p0 = { x: cx + side * hwTip * (0.12 + 0.34 * f), y: ya + (yb - ya) * (0.12 + 0.62 * f) };
            const p2 = { x: cx + side * (hwTip * (0.62 + 0.42 * f) + 6 + jit * 10), y: yb + 6 + 26 * f + jit * 8 };
            const p1 = { x: p0.x + (p2.x - p0.x) * 0.62, y: p0.y + (p2.y - p0.y) * 0.04 - 4 };
            let prev = p0, acc = 0, len = 0;
            const pts: { x: number; y: number; ang: number }[] = [];
            for (let q = 0; q <= 60; q++) {
              const u = q / 60, iu = 1 - u;
              const x = iu * iu * p0.x + 2 * iu * u * p1.x + u * u * p2.x;
              const y = iu * iu * p0.y + 2 * iu * u * p1.y + u * u * p2.y;
              acc += Math.hypot(x - prev.x, y - prev.y); len += Math.hypot(x - prev.x, y - prev.y);
              if (q === 0 || acc >= 6.6 * U) { acc = 0; pts.push({ x, y, ang: Math.atan2(y - prev.y, x - prev.x) }); }
              prev = { x, y };
            }
            pts.forEach((pt, qi) => {
              const u = qi / Math.max(1, pts.length - 1);
              const taper = u > 0.55 ? 1 - (u - 0.55) / 0.45 * 0.5 : 1;
              if (blocked(pt.x, pt.y) || nearOrn(pt.x, pt.y, 5)) return;
              // rama: la cara superior recibe la luz de arriba-izquierda; la punta, más fina, queda más clara
              const sxb = (pt.x - cx) / (hwTip * 1.05);
              const lightB = clamp(lambert(sxb) * 0.84 * (0.68 + 0.3 * (1 - f)) + 0.16 * smooth(0.55, 1, u) + (side < 0 ? 0.06 : 0) - 0.05 * tierStarts[k]!, 0, 1);
              const tb = tone(lightB);
              const g = this.mk(seqB[(n++ * 3 + qi) % seqB.length] ?? '8', 'leaf', tb.col, taper, tb.alpha * (u > 0.7 ? 1 - (u - 0.7) * 1.3 : 1), pt.x, pt.y);
              g.a = pt.ang * 0.6;
              this.glyphs.push(g);
            });
            void len;
          }
        }
      }
    }

    /* guirnaldas */
    const seq = Array.from(digits);
    garlands.forEach((p, i) => {
      // dos hilos paralelos de dígitos, con una luz que recorre la guirnalda
      for (const off of [-2.2, 2.2]) {
        const nx = -Math.sin(p.ang) * off * U, ny = Math.cos(p.ang) * off * U;
        const g = this.mk(seq[(i + (off > 0 ? 2 : 0)) % seq.length] ?? '8', 'garland', COL_WHITE, 0.92, 1, p.x + nx, p.y + ny);
        g.u = p.u; g.garland = p.g;
        this.glyphs.push(g);
      }
    });

    /* bolas */
    for (const o of orns) {
      const sp = 8.6 * U, hl = { x: o.x - o.r * 0.36, y: o.y - o.r * 0.38 };
      for (let row = -Math.ceil(o.r / (sp * 0.87)); row <= Math.ceil(o.r / (sp * 0.87)); row++) {
        for (let col = -Math.ceil(o.r / sp); col <= Math.ceil(o.r / sp); col++) {
          const gx = o.x + col * sp + (row & 1 ? sp / 2 : 0), gy = o.y + row * sp * 0.87;
          const d = Math.hypot(gx - o.x, gy - o.y);
          if (d > o.r) continue;
          const l = clamp(1 - Math.hypot(gx - hl.x, gy - hl.y) / (o.r * 1.5), 0, 1);
          const ch = seq[(row * 7 + col * 3 + 64) % seq.length] ?? '8';
          if (o.col === COL_INK) {
            const hot = l > 0.78;
            this.glyphs.push(this.mk(ch, 'orn', hot ? COL_WHITE : COL_INK, 0.78, hot ? 0.9 : 0.5 + 0.5 * (1 - d / o.r) * 0.6 + 0.35, gx, gy));
          } else {
            this.glyphs.push(this.mk(ch, 'orn', l > 0.38 ? COL_WHITE : COL_CLOUD, 0.78, 0.55 + 0.45 * l, gx, gy));
          }
        }
      }
      // casquillo y gancho, también de dígitos
      for (let k = -1; k <= 1; k++) this.glyphs.push(this.mk(seq[(k + 5) % seq.length] ?? '8', 'orn', COL_CLOUD, 0.8, 0.95, o.x + k * 7 * U, o.y - o.r - 4));
      for (let k = 1; k <= 3; k++) this.glyphs.push(this.mk(seq[k % seq.length] ?? '8', 'orn', COL_CLOUD, 0.6, 0.6, o.x, o.y - o.r - 4 - k * 8 * U));
    }

    /* estrella: relleno hexagonal de dígitos + rayos */
    {
      const R = 52, r = 21, pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) { const rad = i % 2 ? r : R, a = -Math.PI / 2 + (i * Math.PI) / 5; pts.push([cx + Math.cos(a) * rad, sy + Math.sin(a) * rad]); }
      const sp = 7.4 * U;
      for (let row = -8; row <= 8; row++) for (let col = -8; col <= 8; col++) {
        const gx = cx + col * sp + (row & 1 ? sp / 2 : 0), gy = sy + row * sp * 0.87;
        if (!inPoly(gx, gy, pts)) continue;
        const d = Math.hypot(gx - cx, gy - sy);
        this.glyphs.push(this.mk(seq[(row * 5 + col * 11 + 64) % seq.length] ?? '8', 'star', d < 20 ? COL_WHITE : COL_CLOUD, 0.72, 1, gx, gy));
      }
      const rays = 16;
      for (let k = 0; k < rays; k++) {
        const a = -Math.PI / 2 + (k * 2 * Math.PI) / rays + 0.1;
        const len = (k % 2 ? 26 : 52) + rnd() * 16;
        for (let d = R + 10; d < R + 10 + len; d += 8.4 * U) {
          const g = this.mk(seq[(k + Math.round(d)) % seq.length] ?? '8', 'ray', COL_WHITE, 0.55, 0.85 * (1 - (d - R - 10) / len), cx + Math.cos(a) * d, sy + Math.sin(a) * d);
          g.a = a + Math.PI / 2;
          this.glyphs.push(g);
        }
      }
    }

    // Flexibilidad: el tronco apenas se mueve; las puntas de las ramas son lo más blando.
    for (const g of this.glyphs) {
      if (g.role === 'trunk') g.flex = 0.06;
      else if (g.role === 'star' || g.role === 'ray') g.flex = 0.28;
      else if (g.role === 'orn') g.flex = 0.45;
      else g.flex = clamp(0.3 + 0.85 * Math.pow(Math.abs(g.hx - cx) / (hwAtY(g.hy - 16) + 14), 1.25), 0.3, 1.1);
    }
    // Profundidad: el follaje es la cara delantera de un cono; guirnaldas y bolas quedan por delante.
    for (const g of this.glyphs) {
      if (g.role === 'trunk' || g.role === 'star' || g.role === 'ray') { g.z = 0; continue; }
      const hwr = hwAtY(g.hy - 16), dx = g.hx - cx;
      const surf = Math.sqrt(Math.max(0, hwr * hwr - dx * dx)) * 0.8;
      g.z = surf + (g.role === 'orn' ? 22 : g.role === 'garland' ? 10 : 0);
    }
    // El radio de colisión nunca supera ~46 % de la distancia al vecino más cercano en reposo:
    // así el árbol puede quedarse quieto (sin glifos empujándose entre sí) aunque esté muy denso.
    {
      const CELL = 14, grid = new Map<number, number[]>();
      this.glyphs.forEach((g, i) => {
        const k = Math.floor(g.hx / CELL) * 4096 + Math.floor(g.hy / CELL);
        const arr = grid.get(k); if (arr) arr.push(i); else grid.set(k, [i]);
      });
      this.glyphs.forEach((g, i) => {
        let nn = Infinity;
        const cx = Math.floor(g.hx / CELL), cy = Math.floor(g.hy / CELL);
        for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
          const arr = grid.get((cx + ox) * 4096 + (cy + oy)); if (!arr) continue;
          for (const j of arr) { if (j === i) continue; const o = this.glyphs[j]!; nn = Math.min(nn, Math.hypot(o.hx - g.hx, o.hy - g.hy)); }
        }
        if (nn < Infinity) g.r = Math.min(g.r, nn * 0.46);
      });
    }

    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const g of this.glyphs) { x0 = Math.min(x0, g.hx); y0 = Math.min(y0, g.hy); x1 = Math.max(x1, g.hx); y1 = Math.max(y1, g.hy); }
    Object.assign(this.bounds, { x0: x0 - 30, y0: y0 - 30, x1: x1 + 30, y1: y1 + 30 });
    // aspecto de origen de cada dígito (para poder volver del mensaje al árbol)
    for (const g of this.glyphs) { g.zT = g.z; g.sT = g.s; g.aT = g.alpha; g.at = Infinity; g.to = undefined; g.orig = { hx: g.hx, hy: g.hy, z: g.z, col: g.col, alpha: g.alpha, s: g.s, role: g.role, flex: g.flex }; }
    this.sprites.clear();
  }

  /* ---------- Transformación árbol ⇄ mensaje ---------- */
  /** true mientras los dígitos viajan hacia su nuevo sitio */
  get busy(): boolean { return this.morphing; }
  /** true si ahora mismo forman el mensaje (o van hacia él) */
  message = false;
  private morphing = false;
  private morphEnd = 0;

  /** Los dígitos del árbol se reordenan, sin cortes, para formar `lines` (en orden de arriba abajo, centradas en el árbol). */
  formMessage(lines: string[], cy = 700, maxW = 720, maxH?: number): void {
    const gs = this.glyphs, n = gs.length;
    const c = document.createElement('canvas'); c.width = this.o.width; c.height = this.o.height;
    const g = c.getContext('2d', { willReadFrequently: true }); if (!g) return;
    const fam = this.o.fontFamily;
    g.font = `700 100px ${fam}`;
    const wEm = Math.max(...lines.map((l) => g.measureText(l).width)) / 100;
    const GAP = 0.42;                                   // una línea vacía es una pausa de esta fracción de línea
    const em = lines.reduce((a, l) => a + (l ? 1 : GAP), 0);
    const F = Math.min(230, maxW / wEm, (maxH ?? 1e9) / (em * 0.98)), LHm = F * 0.98;
    let y = cy - (LHm * em) / 2;
    g.font = `700 ${F}px ${fam}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    for (const l of lines) {
      const h = l ? LHm : LHm * GAP;
      if (l) g.fillText(l, this.cx, y + h / 2);
      y += h;
    }
    const img = g.getImageData(0, 0, c.width, c.height).data;
    const W = c.width, H = c.height;
    const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && (img[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] as number) > 127;
    // solo el núcleo del trazo: un punto cuenta si un pequeño círculo a su alrededor cae dentro de la letra,
    // así los trazos quedan en una sola fila de dígitos y las aberturas (e, a, g, o) conservan aire
    const rho = F * 0.032;
    const core = (x: number, y: number): boolean => {
      if (!inside(x, y)) return false;
      for (let k = 0; k < 8; k++) { const a = k * 0.7854; if (!inside(x + Math.cos(a) * rho, y + Math.sin(a) * rho)) return false; }
      return true;
    };
    let st = 12, T: { x: number; y: number }[] = [];
    for (; st >= 3.4; st -= 0.2) {
      T = [];
      for (let y = st / 2; y < H; y += st) for (let x = st / 2; x < W; x += st) {
        if (core(x, y)) T.push({ x: x + (Math.random() - 0.5) * st * 0.12, y: y + (Math.random() - 0.5) * st * 0.12 });
      }
      if (T.length >= n * 0.92) break;
    }
    // si sobran puntos, se descartan al azar
    while (T.length > n) T.splice(Math.floor(Math.random() * T.length), 1);
    // emparejado por orden (arriba→abajo, izquierda→derecha) para que cada dígito recorra poco camino
    const band = 26;
    const keyG = (q: { hx: number; hy: number }): number => Math.floor(q.hy / band) * 4096 + q.hx;
    const keyT = (q: { x: number; y: number }): number => Math.floor(q.y / band) * 4096 + q.x;
    const order = gs.map((_, i) => i).sort((a, b) => keyG(gs[a] as Glyph) - keyG(gs[b] as Glyph));
    T.sort((a, b) => keyT(a) - keyT(b));
    const m = T.length, spare: number[] = [];
    const used = new Uint8Array(n);
    // los `m` dígitos elegidos a intervalos regulares del orden ocupan los puntos del texto; el resto se funde en ellos
    for (let k = 0; k < m; k++) {
      const gi = order[Math.min(n - 1, Math.floor(((k + 0.5) * n) / m))] as number;
      const t = T[k] as { x: number; y: number }, q = gs[gi] as Glyph;
      used[gi] = 1;
      this.setTarget(q, { hx: t.x, hy: t.y, z: 0, col: Math.random() < 0.15 ? COL_CLOUD : COL_WHITE, alpha: 1, s: clamp(st / 9, 0.4, 1.0) * (0.94 + Math.random() * 0.12), role: 'leaf', flex: 0.45 });
    }
    for (let i = 0; i < n; i++) if (!used[i]) spare.push(i);
    for (const i of spare) {
      const q = gs[i] as Glyph, t = T[Math.floor(Math.random() * m)] as { x: number; y: number };
      this.setTarget(q, { hx: t.x, hy: t.y, z: 0, col: COL_WHITE, alpha: 0, s: 0.5, role: 'leaf', flex: 0.6 });
    }
    this.message = true; this.lightsOn = false; this.beginMorph();
  }

  /** Vuelve del mensaje al árbol. */
  restoreTree(): void {
    for (const q of this.glyphs) if (q.orig) this.setTarget(q, q.orig);
    this.message = false; this.lightsOn = true; this.beginMorph();
  }

  private setTarget(q: Glyph, to: Look): void { q.to = to; q.at = Infinity; }

  /** Calcula la salida escalonada (de arriba abajo, con algo de azar) y arranca. */
  private beginMorph(): void {
    let end = 0;
    for (const q of this.glyphs) {
      if (!q.to) continue;
      const d = this.time + 0.9 * clamp((q.hy - 232) / 964, 0, 1) + Math.random() * 0.4;
      q.at = d; end = Math.max(end, d);
    }
    this.morphing = true; this.morphEnd = end + 1.8; this.active = true;
  }

  private stepMorph(g: Glyph, h: number): void {
    if (g.at <= this.time && g.to) {
      const to = g.to;
      g.hx = to.hx; g.hy = to.hy; g.zT = to.z; g.sT = to.s; g.aT = to.alpha; g.col = to.col; g.role = to.role; g.flex = to.flex;
      // un soplo al soltarse: los dígitos se elevan y giran un poco antes de asentarse
      const a = Math.random() * 6.283;
      g.vx += Math.cos(a) * 140; g.vy += Math.sin(a) * 140 - 90; g.w += (Math.random() - 0.5) * 6;
      g.at = Infinity; g.to = undefined;
    }
    const k = Math.min(1, h * 4.5);
    g.z += (g.zT - g.z) * k; g.s += (g.sT - g.s) * k; g.alpha += (g.aT - g.alpha) * k;
  }

  private mk(ch: string, role: Role, col: number, s: number, alpha: number, x: number, y: number): Glyph {
    return {
      ch, role, col, s, alpha, hx: x, hy: y, x, y, vx: 0, vy: 0, a: 0, w: 0,
      r: FS * 0.3 * s, phase: Math.random() * 6.283, speed: 1.4 + Math.random() * 2.2, u: 0, garland: 0, flex: 0.5, hot: 0, z: 0, zT: 0, sT: s, aT: alpha, at: Infinity
    };
  }

  /** Proyección de un dígito: x en pantalla y profundidad (>0 = hacia el espectador). `back`: copia de la cara trasera. */
  private proj(g: Glyph, c: number, s: number, back: boolean): { px: number; zr: number } {
    const dx = g.x - this.cx;
    if (this.o.volume && (g.role === 'star' || g.role === 'ray')) return { px: this.cx + dx, zr: ZM };   // la estrella mira siempre al espectador
    const z = back ? -g.z : g.z;
    return { px: this.cx + dx * c + z * s, zr: z * c - dx * s };
  }

  /* ---------- Entrada ---------- */
  contains(x: number, y: number): boolean {
    const b = this.bounds; return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  }

  /** Posición del puntero sobre la portada en px de textura (null = fuera). */
  setPointer(x: number | null, y: number | null, nowMs: number): void {
    const p = this.ptr;
    if (x === null || y === null) { p.on = false; p.seen = false; p.vx = p.vy = 0; return; }
    if (p.seen) {
      const dt = Math.max(0.004, (nowMs - p.t) / 1000);
      let vx = (x - p.x) / dt, vy = (y - p.y) / dt;
      const m = Math.hypot(vx, vy);
      if (m > 4500) { vx *= 4500 / m; vy *= 4500 / m; }
      p.vx += (vx - p.vx) * 0.55; p.vy += (vy - p.vy) * 0.55;
    }
    p.x = x; p.y = y; p.t = nowMs; p.on = true; p.seen = true;
  }

  /** Onda expansiva (clic o toque). */
  shockwave(x: number, y: number, strength = 460): void {
    const th = this.yaw + this.spin, cy = Math.cos(th), sy = Math.sin(th);
    if (!this.o.volume) this.yawV += clamp((x - this.cx) / 300, -1, 1) * -2.4 || 1.6; // pequeño giro al hacer clic
    const sgn = cy < 0 && this.o.volume ? -1 : 1;
    for (const g of this.glyphs) {
      const pj = this.visible(g, cy, sy);
      const dx = pj - x, dy = g.y - y, d = Math.hypot(dx, dy) || 1;
      const f = strength * Math.exp(-d / 260) * (0.2 + 0.8 * Math.min(g.flex, 1));
      g.vx += (dx / d) * f * sgn; g.vy += (dy / d) * f; g.hot = Math.max(g.hot, Math.exp(-d / 200));
      g.w += (Math.random() - 0.5) * 0.008 * f;
    }
    this.active = true;
  }

  /** x en pantalla de la copia visible del dígito (la más cercana al espectador). */
  private visible(g: Glyph, c: number, s: number): number {
    const f = this.proj(g, c, s, false);
    if (!this.o.volume || g.z <= 0.5) return f.px;
    const b = this.proj(g, c, s, true);
    return b.zr > f.zr ? b.px : f.px;
  }

  toggleLights(): boolean { this.lightsOn = !this.lightsOn; return this.lightsOn; }

  /* ---------- Físicas ---------- */
  update(dtSec: number, nowMs: number): void {
    // sin eventos de puntero, la velocidad medida se apaga (disco quieto)
    if (nowMs - this.ptr.t > 90) { this.ptr.vx *= 0.8; this.ptr.vy *= 0.8; }
    this.acc += Math.min(dtSec, 0.05);
    let n = 0;
    while (this.acc >= STEP && n < 4) { this.step(STEP); this.acc -= STEP; n++; }
    if (n === 4) this.acc = 0;
    this.lightsLevel += ((this.lightsOn ? 1 : 0.06) - this.lightsLevel) * Math.min(1, dtSec * 7);
  }

  private step(h: number): void {
    this.time += h;
    const p = this.ptr, gs = this.glyphs;
    const breathe = this.o.reduced ? 0 : 0.35;
    p.vx *= 0.985; p.vy *= 0.985;
    let moving = false;

    // giro: vaivén lento + inclinación hacia donde mira el cursor; un clic le da un empujón
    const idle = this.o.reduced ? 0 : 0.09 * Math.sin(this.time * 0.55);
    const follow = p.on ? clamp((p.x - this.cx) / 380, -1, 1) * 0.21 : 0;
    this.yawV += (16 * (idle + follow - this.yaw) - 5.6 * this.yawV) * h;
    this.yaw += this.yawV * h;
    const th = this.yaw + this.spin, cyaw = Math.cos(th), syaw = Math.sin(th);
    const sgn = cyaw < 0 && this.o.volume ? -1 : 1;
    const pvx = clamp(p.vx, -800, 800), pvy = clamp(p.vy, -800, 800);
    const morphing = this.morphing;
    if (morphing && this.time > this.morphEnd) this.morphing = false;
    for (const g of gs) {
      if (morphing) this.stepMorph(g, h);
      const hx = g.hx + (breathe ? Math.sin(this.time * 1.1 + g.phase) * breathe * (0.4 + g.flex) : 0);
      const hy = g.hy + (breathe ? Math.cos(this.time * 0.9 + g.phase) * breathe * (0.4 + g.flex) : 0);
      // rama blanda = muelle más suave y menos amortiguado (se balancea un par de veces)
      const ks = K_SPRING * (1.45 - 0.75 * Math.min(g.flex, 1)), cd = 8.2 - 3.6 * Math.min(g.flex, 1);
      let ax = ks * (hx - g.x) - cd * g.vx;
      let ay = ks * (hy - g.y) - cd * g.vy;
      // el dígito se inclina hacia donde lo desplazan (flexión de la rama)
      const lean = clamp((g.x - hx) * 0.016 + (g.y - hy) * 0.004, -0.5, 0.5);
      let aw = K_ROT * (lean - g.a) - C_ROT * g.w;

      if (p.on) {
        const dx = this.visible(g, cyaw, syaw) - p.x, dy = g.y - p.y, d2 = dx * dx + dy * dy;
        if (d2 < REACH * REACH) {
          const d = Math.sqrt(d2) || 0.0001, q = 1 - d / REACH, fs = q * q;
          const k = fs * (0.5 + 0.5 * Math.min(g.flex, 1));
          // separa suavemente el follaje y lo arrastra en la dirección del cursor (como acariciarlo)
          ax += sgn * ((dx / d) * 3200 * k + 12 * k * (pvx - sgn * g.vx));
          ay += (dy / d) * 3200 * k + 12 * k * (pvy - g.vy);
          g.hot = Math.max(g.hot, fs);
        }
      }
      g.hot *= 0.9885;

      g.vx += ax * h; g.vy += ay * h; g.w += aw * h;
      g.x += g.vx * h; g.y += g.vy * h; g.a += g.w * h;
      if (g.a > 0.9) { g.a = 0.9; g.w *= -0.3; } else if (g.a < -0.9) { g.a = -0.9; g.w *= -0.3; }
      if (!moving && (Math.abs(g.x - hx) > 0.6 || Math.abs(g.y - hy) > 0.6 || Math.abs(g.vx) + Math.abs(g.vy) > 6 || Math.abs(g.a) > 0.02 || g.hot > 0.02)) moving = true;
    }
    this.active = moving || Math.abs(this.yawV) > 0.002 || Math.abs(this.yaw) > 0.002 || !this.o.reduced;
  }


  /* ---------- Dibujo ---------- */
  private sprite(ch: string, col: number): HTMLCanvasElement {
    const key = ch + '|' + col;
    let c = this.sprites.get(key);
    if (c) return c;
    const sc = 3, size = Math.ceil(FS * 1.4 * sc);
    c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d');
    if (g) {
      g.font = `700 ${FS * sc}px ${this.o.fontFamily}`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = PALETTE[col] ?? COLORS.white;
      g.fillText(ch, size / 2, size / 2 + FS * sc * 0.04);
    }
    this.sprites.set(key, c);
    return c;
  }

  private glowSprite(): HTMLCanvasElement {
    if (this.glow) return this.glow;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
    return (this.glow = c);
  }

  /** Dibuja los dígitos (el fondo y los textos los pone quien llama). `S`: relación textura/coordenadas lógicas. */
  draw(ctx: CanvasRenderingContext2D, tSec: number, S = 1): void {
    const reduced = this.o.reduced;
    const lv = this.lightsLevel;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // halo de la estrella
    if (lv > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      const s = 230 * S * (reduced ? 1 : 0.95 + 0.05 * Math.sin(tSec * 2.2));
      ctx.globalAlpha = 0.4 * lv * this.alphaMul;
      ctx.drawImage(this.glowSprite(), this.cx * S - s / 2, this.starY * S - s / 2, s, s);
      ctx.globalCompositeOperation = 'source-over';
    }
    const half = (FS * 1.4 * 3) / 2;
    const base = S / 3; // el sprite se dibujó ×3
    const th = this.yaw + this.spin, cyw = Math.cos(th), syw = Math.sin(th), cxx = this.cx;
    let n = 0;
    if (this.o.volume) { this.drawVolume(ctx, tSec, S, lv, cyw, syw, half, base); return; }
    for (const g of this.glyphs) {
      let alpha = g.alpha, glowA = 0;
      if (g.role === 'garland') {
        const chase = reduced ? 0.75 : 0.5 + 0.5 * Math.sin(g.u * 26 - tSec * 3.2 + g.garland * 1.7);
        alpha = 0.3 + 0.7 * lv * (0.45 + 0.55 * chase);
        glowA = lv * chase * 0.5;
      } else if (g.role === 'spark') {
        const tw = reduced ? 0.8 : 0.5 + 0.5 * Math.sin(tSec * g.speed + g.phase);
        alpha = 0.25 + 0.75 * lv * tw;
        glowA = lv * tw * 0.45;
      } else if (g.role === 'star' || g.role === 'ray') {
        const tw = reduced ? 1 : 0.8 + 0.2 * Math.sin(tSec * g.speed + g.phase);
        alpha = g.alpha * (0.5 + 0.5 * lv) * tw;
      }
      if (g.hot > 0.03 && g.role !== 'garland') alpha += g.hot * 0.6;
      if (g.hot > 0.25) glowA = Math.max(glowA, (g.hot - 0.2) * 1.4);
      ctx.globalAlpha = clamp(alpha, 0, 1);
      const zr = g.z * cyw - (g.x - cxx) * syw, px = cxx + (g.x - cxx) * cyw + g.z * syw;
      const sc = g.s * base * (1 + 0.45 * g.hot) * (1 + zr * 0.00045), c = Math.cos(g.a) * sc, s = Math.sin(g.a) * sc;
      ctx.setTransform(c, s, -s, c, px * S, g.y * S);
      ctx.drawImage(this.sprite(g.ch, g.hot > 0.4 ? COL_WHITE : g.col), -half, -half);
      if (glowA > 0.04 && (++n & 1) === 0) {
        ctx.setTransform(1, 0, 0, 1, px * S, g.y * S);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = glowA * 0.6;
        const gs = (22 + 18 * g.hot) * S;
        ctx.drawImage(this.glowSprite(), -gs / 2, -gs / 2, gs, gs);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
  }

  /** Opacidad y brillo propios de cada dígito (guirnaldas que corren, destellos, estrella, contacto del cursor). */
  private glyphLook(g: Glyph, tSec: number, lv: number): { alpha: number; glow: number } {
    const reduced = this.o.reduced;
    let alpha = g.alpha, glowA = 0;
    if (g.role === 'garland') {
      const chase = reduced ? 0.75 : 0.5 + 0.5 * Math.sin(g.u * 26 - tSec * 3.2 + g.garland * 1.7);
      alpha = 0.3 + 0.7 * lv * (0.45 + 0.55 * chase); glowA = lv * chase * 0.5;
    } else if (g.role === 'spark') {
      const tw = reduced ? 0.8 : 0.5 + 0.5 * Math.sin(tSec * g.speed + g.phase);
      alpha = 0.25 + 0.75 * lv * tw; glowA = lv * tw * 0.45;
    } else if (g.role === 'star' || g.role === 'ray') {
      const tw = reduced ? 1 : 0.8 + 0.2 * Math.sin(tSec * g.speed + g.phase);
      alpha = g.alpha * (0.5 + 0.5 * lv) * tw;
    }
    if (g.hot > 0.03 && g.role !== 'garland') alpha += g.hot * 0.6;
    if (g.hot > 0.25) glowA = Math.max(glowA, (g.hot - 0.2) * 1.4);
    return { alpha, glow: glowA };
  }

  private order = new Int32Array(0);
  private okey = new Int16Array(0);
  private oz = new Float32Array(0);
  private opx = new Float32Array(0);

  /** Dibujo como volumen: cada dígito del follaje se pinta dos veces (cara delantera y trasera del cono), de atrás adelante. */
  private drawVolume(ctx: CanvasRenderingContext2D, tSec: number, S: number, lv: number, c: number, s: number, half: number, base: number): void {
    const gs = this.glyphs, n = gs.length, cap = n * 2;
    if (this.order.length < cap) { this.order = new Int32Array(cap); this.okey = new Int16Array(cap); this.oz = new Float32Array(cap); this.opx = new Float32Array(cap); }
    const counts = new Int32Array(NB + 1);
    let m = 0;
    for (let i = 0; i < n; i++) {
      const g = gs[i] as Glyph;
      for (let b = 0; b < 2; b++) {
        if (b === 1 && g.z <= 0.5) break;
        const pj = this.proj(g, c, s, b === 1);
        const k = clamp(Math.floor(((pj.zr + ZM) / (2 * ZM)) * NB), 0, NB - 1);
        this.order[m] = i * 2 + b; this.okey[m] = k; this.oz[m] = pj.zr; this.opx[m] = pj.px; counts[k + 1]!++;
        m++;
      }
    }
    for (let k = 0; k < NB; k++) counts[k + 1] = (counts[k + 1] as number) + (counts[k] as number);
    const sorted = new Int32Array(m);
    for (let j = 0; j < m; j++) { const k = this.okey[j] as number; sorted[counts[k] as number] = j; counts[k] = (counts[k] as number) + 1; }
    let cnt = 0;
    const am = this.alphaMul;
    for (let q = 0; q < m; q++) {
      const j = sorted[q] as number, code = this.order[j] as number, g = gs[code >> 1] as Glyph, back = (code & 1) === 1;
      const zr = this.oz[j] as number, px = this.opx[j] as number;
      const look = this.glyphLook(g, tSec, lv);
      const billboard = g.role === 'star' || g.role === 'ray';
      // el follaje lejano se oscurece un poco (la cara trasera aún más)
      const depth = billboard ? 1 : 0.58 + 0.42 * clamp((zr / 320 + 1) / 2, 0, 1);
      const alpha = look.alpha * depth * (back ? 0.78 : 1) * am;
      ctx.globalAlpha = clamp(alpha, 0, 1);
      const sc = g.s * base * (1 + 0.45 * g.hot) * (1 + (billboard ? 0 : zr) * 0.00045), cc = Math.cos(g.a) * sc, ss = Math.sin(g.a) * sc;
      ctx.setTransform(cc, ss, -ss, cc, px * S, g.y * S);
      ctx.drawImage(this.sprite(g.ch, g.hot > 0.4 ? COL_WHITE : g.col), -half, -half);
      if (look.glow > 0.04 && !back && (++cnt & 1) === 0) {
        ctx.setTransform(1, 0, 0, 1, px * S, g.y * S);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(look.glow * 0.6 * am * depth, 0, 1);
        const gz = (22 + 18 * g.hot) * S;
        ctx.drawImage(this.glowSprite(), -gz / 2, -gz / 2, gz, gz);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
  }
}
