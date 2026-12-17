import type { PartSprite } from './digits';

/** Materiales de las piezas del regalo (caja, tapa y cinta de cada uno de los tres diseños) y de la mano del cursor (guante y puño). */
export type Tag = 'g0b' | 'g0l' | 'g0r' | 'g1b' | 'g1l' | 'g1r' | 'g2b' | 'g2l' | 'g2r' | 'hnd' | 'hcf';
type Tri = [string, string, string];                                // [base, sombra, luz]
interface Mat { toon: Tri; tex: number }

const MATS: Record<Tag, Mat> = {
  g0b: { toon: ['#2FB36A', '#1B7E48', '#7CE0A6'] as Tri, tex: 0.2 },
  g0l: { toon: ['#1E9A58', '#14683A', '#6AD293'] as Tri, tex: 0.2 },
  g0r: { toon: ['#FFD65C', '#E39A1B', '#FFF0A8'] as Tri, tex: 0.1 },
  g1b: { toon: ['#EF4B36', '#B02A1E', '#FF8F6E'] as Tri, tex: 0.2 },
  g1l: { toon: ['#C93A28', '#8E1A10', '#F26B55'] as Tri, tex: 0.2 },
  g1r: { toon: ['#FFFFFF', '#B9C9F2', '#FFFFFF'] as Tri, tex: 0.1 },
  g2b: { toon: ['#4A86FF', '#2A55C9', '#9CC0FF'] as Tri, tex: 0.2 },
  g2l: { toon: ['#2D63E0', '#1B3FA3', '#7DA6FF'] as Tri, tex: 0.2 },
  g2r: { toon: ['#FFD65C', '#E39A1B', '#FFF0A8'] as Tri, tex: 0.1 },
  hnd: { toon: ['#FFFFFF', '#B9C9F2', '#FFFFFF'] as Tri, tex: 0.1 },
  hcf: { toon: ['#EF4B36', '#B02A1E', '#FF8F6E'] as Tri, tex: 0.2 }
};

/* ───────────────────────── utilidades de píxel ───────────────────────── */
const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Desenfoque de caja (separable, borde = 0), `passes` pasadas ≈ gaussiana. */
function blurBox(a: Float32Array, W: number, H: number, r: number, passes = 2): Float32Array {
  let src = a;
  const pre = new Float64Array(Math.max(W, H) + 1);
  for (let p = 0; p < passes; p++) {
    const tmp = new Float32Array(a.length), out = new Float32Array(a.length);
    for (let y = 0; y < H; y++) {
      const o = y * W; pre[0] = 0; for (let x = 0; x < W; x++) pre[x + 1] = (pre[x] as number) + (src[o + x] as number);
      for (let x = 0; x < W; x++) tmp[o + x] = ((pre[Math.min(x + r, W - 1) + 1] as number) - (pre[Math.max(x - r, 0)] as number)) / (2 * r + 1);
    }
    for (let x = 0; x < W; x++) {
      pre[0] = 0; for (let y = 0; y < H; y++) pre[y + 1] = (pre[y] as number) + (tmp[y * W + x] as number);
      for (let y = 0; y < H; y++) out[y * W + x] = ((pre[Math.min(y + r, H - 1) + 1] as number) - (pre[Math.max(y - r, 0)] as number)) / (2 * r + 1);
    }
    src = out;
  }
  return src;
}
/** Campo desenfocado y su gradiente por píxel. */
interface Field { v: Float32Array; gx: Float32Array; gy: Float32Array }
/**
 * Desenfoque suave sin artefactos de borde: se promedia a menor resolución con un margen de ceros (para que la mancha pueda "salirse"
 * de la imagen sin truncarse), se calcula el gradiente a esa resolución y todo se amplía con interpolación bilineal (gradiente continuo, sin mosaico).
 */
function blurField(a: Float32Array, W: number, H: number, r: number, passes: number): Field {
  const d = Math.max(1, Math.floor(r / 6)), rs = Math.max(1, Math.round(r / d)), m = rs * passes + 2;
  const w = Math.ceil(W / d), h = Math.ceil(H / d), PW = w + 2 * m, PH = h + 2 * m;
  const small = new Float32Array(PW * PH);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0, n = 0;
    for (let dy = 0; dy < d; dy++) { const yy = y * d + dy; if (yy >= H) break; for (let dx = 0; dx < d; dx++) { const xx = x * d + dx; if (xx >= W) break; sum += a[yy * W + xx] as number; n++; } }
    small[(y + m) * PW + x + m] = n ? sum / n : 0;
  }
  const b = blurBox(small, PW, PH, rs, passes), gxL = new Float32Array(PW * PH), gyL = new Float32Array(PW * PH);
  for (let y = 1; y < PH - 1; y++) for (let x = 1; x < PW - 1; x++) { const k = y * PW + x; gxL[k] = ((b[k + 1] as number) - (b[k - 1] as number)) / (2 * d); gyL[k] = ((b[k + PW] as number) - (b[k - PW] as number)) / (2 * d); }
  const v = new Float32Array(W * H), gx = new Float32Array(W * H), gy = new Float32Array(W * H);
  const cx = (x: number): number => Math.min(w - 1 + m, Math.max(-m, x)) + m, cy = (y: number): number => Math.min(h - 1 + m, Math.max(-m, y)) + m;
  const lerp = (src: Float32Array, i0: number, i1: number, j0: number, j1: number, fx: number, fy: number): number =>
    ((src[j0 * PW + i0] as number) * (1 - fx) + (src[j0 * PW + i1] as number) * fx) * (1 - fy) + ((src[j1 * PW + i0] as number) * (1 - fx) + (src[j1 * PW + i1] as number) * fx) * fy;
  for (let y = 0; y < H; y++) {
    const vv = (y + 0.5) / d - 0.5, iy = Math.floor(vv), fy = vv - iy, j0 = cy(iy), j1 = cy(iy + 1);
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / d - 0.5, ix = Math.floor(u), fx = u - ix, i0 = cx(ix), i1 = cx(ix + 1), o = y * W + x;
      v[o] = lerp(b, i0, i1, j0, j1, fx, fy); gx[o] = lerp(gxL, i0, i1, j0, j1, fx, fy); gy[o] = lerp(gyL, i0, i1, j0, j1, fx, fy);
    }
  }
  return { v, gx, gy };
}
/** Dilatación (máximo en ventana cuadrada, dos pasadas separables). */
function dilate(a: Float32Array, W: number, H: number, r: number): Float32Array {
  const tmp = new Float32Array(a.length), out = new Float32Array(a.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < W) { const v = a[y * W + xx] as number; if (v > m) m = v; } } tmp[y * W + x] = m; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < H) { const v = tmp[yy * W + x] as number; if (v > m) m = v; } } out[y * W + x] = m; }
  return out;
}

/**
 * Rasteriza una forma (la misma que usa el estilo de dígitos) con el estilo «dibujo»: mapa de alturas (máscara desenfocada) → normales →
 * luz arriba a la izquierda, tres tonos, rayado en la sombra y contorno azul marino. `res`: resolución del sprite respecto a su tamaño lógico.
 */
export function rasterPart(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, tag: Tag, res = 3): PartSprite {
  const W = Math.ceil(w * res), H = Math.ceil(h * res), N = W * H, mat = MATS[tag];
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H;
  const mg = mc.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  mg.scale(res, res); mg.fillStyle = '#000'; mg.strokeStyle = '#000'; mg.lineJoin = 'round'; mg.lineCap = 'round'; draw(mg);
  const px = mg.getImageData(0, 0, W, H).data, A = new Float32Array(N);
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let i = 0; i < N; i++) { const v = (px[i * 4 + 3] as number) / 255; A[i] = v; if (v > 0.3) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  const th = Math.max(4, Math.min(x1 - x0, y1 - y0)), k = res / 2;
  const r1 = Math.max(1, Math.round((clamp01(th / (30 * res)) * 3 + 1) * k)), r2 = Math.max(2, Math.round(th * 0.3));
  const Gs = blurField(A, W, H, r1, 2), Gb = blurField(A, W, H, r2, 3);
  const out = mc.getContext('2d') as CanvasRenderingContext2D;
  const img = out.createImageData(W, H), d = img.data;
  const tBase = rgb(mat.toon[0]), tDark = rgb(mat.toon[1]), tLit = rgb(mat.toon[2]), navy = rgb('#03156B');
  const LX = -0.55, LY = -0.65, LZ = 0.55, LN = Math.hypot(LX, LY, LZ);
  const k1 = 2.2 * r1 * 0.55, k2 = 2.2 * r2;
  const ro = Math.round(2.5 * res), per = Math.round(5.5 * res), thick = Math.max(1, Math.round(res));   // contorno y rayado, a escala de `res`
  const dil = dilate(A, W, H, ro);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x, a = A[i] as number, e = dil[i] as number;
      if (a < 0.01 && e < 0.01) continue;
      const gx = (Gs.gx[i] as number) * k1 + (Gb.gx[i] as number) * k2, gy = (Gs.gy[i] as number) * k1 + (Gb.gy[i] as number) * k2;
      const nl = Math.hypot(gx, gy, 1);
      const t = clamp01((Math.max(0, (-gx * LX - gy * LY + LZ) / (nl * LN)) - 0.12) / 0.88);
      let c = t < 0.34 ? tDark : t > 0.82 ? tLit : tBase;
      if (t < 0.34 && ((x + y) % per) < thick && mat.tex > 0.05) c = mix(c, tDark, 0.55);
      c = mix(navy, c, smooth(0.35, 0.9, a));
      const o = i * 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = e > 0.5 && a < 1 ? 255 : clamp01(a) * 255;
    }
  }
  out.clearRect(0, 0, W, H); out.putImageData(img, 0, 0);
  return { c: mc, w, h };
}
