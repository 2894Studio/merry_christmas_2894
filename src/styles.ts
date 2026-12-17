import type { PartSprite } from './digits';

/** Estilos visuales del trineo y los renos (rama de exploración). `digitos` es el de la versión publicada. */
export type StyleId = 'digitos' | 'dibujo' | 'realista' | 'foto' | 'cristal';
export const STYLES: Array<{ id: StyleId; label: string }> = [
  { id: 'digitos', label: 'Dígitos' }, { id: 'dibujo', label: 'Dibujo' }, { id: 'realista', label: 'Realista' }, { id: 'foto', label: 'Foto' }, { id: 'cristal', label: 'Cristal' }
];

/** Materiales: cada pieza del convoy se rasteriza según su material y el estilo activo. */
export type Tag =
  | 'deer' | 'deerFar' | 'antler' | 'sleigh' | 'sack' | 'white' | 'coat' | 'hat' | 'skin' | 'eye' | 'belt' | 'nose'
  | 'g0b' | 'g0l' | 'g0r' | 'g1b' | 'g1l' | 'g1r' | 'g2b' | 'g2l' | 'g2r';

type Tri = [string, string, string];                                // [base, sombra, luz]
interface Mat { real: Tri; toon: Tri; tone: number; tex: number; glass: string; ga: number; blur: number }
const M = (real: Tri, toon: Tri, tone: number, tex: number, glass: string, ga: number, blur = 0): Mat => ({ real, toon, tone, tex, glass, ga, blur });

const MATS: Record<Tag, Mat> = {
  deer:    M(['#8F5E3C', '#3A2314', '#D8A877'], ['#F7EEDC', '#C9B08C', '#FFFFFF'], 0.52, 0.55, '#CFF1FF', 0.38),
  deerFar: M(['#6C4630', '#26150B', '#A57A56'], ['#D9C7A6', '#A38C66', '#F0E2C8'], 0.28, 0.55, '#9FD3FF', 0.32, 1.2),
  antler:  M(['#D9C3A0', '#6F5A3C', '#FFF1D0'], ['#FFC94D', '#E08A1E', '#FFE9A3'], 0.74, 0.3, '#FFFFFF', 0.38),
  sleigh:  M(['#B3261E', '#4F0C09', '#F0705B'], ['#EF4B36', '#B02A1E', '#FF8F6E'], 0.42, 0.12, '#FFFFFF', 0.42),
  sack:    M(['#A88A5B', '#4F3C1F', '#E4CB9C'], ['#C79A62', '#8F6A3A', '#E8C48B'], 0.32, 0.9, '#9DBEFF', 0.3),
  white:   M(['#F4F1EA', '#A9B3C8', '#FFFFFF'], ['#FFFFFF', '#B9C9F2', '#FFFFFF'], 0.96, 0.6, '#FFFFFF', 0.6),
  coat:    M(['#C42A20', '#5E0F0B', '#F06B58'], ['#E8402E', '#A92116', '#FF7A60'], 0.5, 0.5, '#BFD6FF', 0.32),
  hat:     M(['#C42A20', '#5E0F0B', '#F06B58'], ['#E8402E', '#A92116', '#FF7A60'], 0.5, 0.5, '#BFD6FF', 0.32),
  skin:    M(['#E8B494', '#8E5B45', '#FFD9C0'], ['#FFD3B0', '#E19E7A', '#FFE8D4'], 0.82, 0.2, '#FFFFFF', 0.3),
  eye:     M(['#14100E', '#000000', '#3A3330'], ['#0B1B6B', '#050E3A', '#1B2F9E'], 0.02, 0, '#03156B', 0.9),
  belt:    M(['#1D1712', '#0B0805', '#4A3F34'], ['#2B2A55', '#15153A', '#4C4C99'], 0.1, 0.3, '#03156B', 0.8),
  nose:    M(['#1A1210', '#000000', '#4A3C36'], ['#0B1B6B', '#050E3A', '#1B2F9E'], 0.04, 0, '#03156B', 0.9),
  g0b:     M(['#1F7A44', '#0D3B20', '#5CC285'], ['#2FB36A', '#1B7E48', '#7CE0A6'], 0.5, 0.2, '#B9E3FF', 0.34),
  g0l:     M(['#17603A', '#08301A', '#4AA873'], ['#1E9A58', '#14683A', '#6AD293'], 0.36, 0.2, '#9FD0FF', 0.4),
  g0r:     M(['#E7BE4A', '#8D6A12', '#FFF0A8'], ['#FFD65C', '#E39A1B', '#FFF0A8'], 0.86, 0.1, '#FFFFFF', 0.55),
  g1b:     M(['#C42A20', '#5E0F0B', '#F06B58'], ['#EF4B36', '#B02A1E', '#FF8F6E'], 0.46, 0.2, '#FFFFFF', 0.34),
  g1l:     M(['#9C1E17', '#4A0A07', '#D4503F'], ['#C93A28', '#8E1A10', '#F26B55'], 0.32, 0.2, '#D6E6FF', 0.4),
  g1r:     M(['#F4F1EA', '#A9B3C8', '#FFFFFF'], ['#FFFFFF', '#B9C9F2', '#FFFFFF'], 0.94, 0.1, '#FFFFFF', 0.6),
  g2b:     M(['#2F63E0', '#12307E', '#8FB0FF'], ['#4A86FF', '#2A55C9', '#9CC0FF'], 0.6, 0.2, '#CFE3FF', 0.34),
  g2l:     M(['#1E4BB8', '#0B2166', '#6F95F0'], ['#2D63E0', '#1B3FA3', '#7DA6FF'], 0.4, 0.2, '#A9C8FF', 0.4),
  g2r:     M(['#F4F1EA', '#A9B3C8', '#FFFFFF'], ['#FFD65C', '#E39A1B', '#FFF0A8'], 0.86, 0.1, '#FFFFFF', 0.55)
};

/** Resplandor oscuro tras el convoy para despegarlo del árbol: [opacidad, color]. */
export const SILHOUETTE: Record<StyleId, [number, string]> = {
  digitos: [0.88, '#03156B'], dibujo: [0, '#03156B'], realista: [0.34, '#03156B'], foto: [0.5, '#02104F'], cristal: [0.16, '#03156B']
};

/* ───────────────────────── utilidades de píxel ───────────────────────── */
const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number): number => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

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
/** Dilatación (máximo en ventana cuadrada, dos pasadas separables). */
function dilate(a: Float32Array, W: number, H: number, r: number): Float32Array {
  const tmp = new Float32Array(a.length), out = new Float32Array(a.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < W) { const v = a[y * W + xx] as number; if (v > m) m = v; } } tmp[y * W + x] = m; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < H) { const v = tmp[yy * W + x] as number; if (v > m) m = v; } } out[y * W + x] = m; }
  return out;
}

const FOTO_RAMP: Array<[number, [number, number, number]]> = [[0, rgb('#020B3F')], [0.34, rgb('#0A2FC8')], [0.62, rgb('#6F9BFF')], [0.86, rgb('#DCE8FF')], [1, rgb('#FFFFFF')]];
const ramp = (l: number): [number, number, number] => {
  l = clamp01(l);
  for (let i = 1; i < FOTO_RAMP.length; i++) { const [p1, c1] = FOTO_RAMP[i] as [number, [number, number, number]], [p0, c0] = FOTO_RAMP[i - 1] as [number, [number, number, number]]; if (l <= p1) return mix(c0, c1, (l - p0) / (p1 - p0)); }
  return FOTO_RAMP[FOTO_RAMP.length - 1]![1];
};

/**
 * Rasteriza una forma (la misma que usa el estilo de dígitos) con el estilo elegido.
 * Se obtiene un mapa de alturas desenfocando la máscara; de sus normales sale la luz (arriba-izquierda).
 */
export function rasterPart(style: Exclude<StyleId, 'digitos'>, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, tag: Tag, soft = false): PartSprite {
  const res = 2, W = Math.ceil(w * res), H = Math.ceil(h * res), N = W * H, mat = MATS[tag];
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H;
  const mg = mc.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  mg.scale(res, res); mg.fillStyle = '#000'; mg.strokeStyle = '#000'; mg.lineJoin = 'round'; mg.lineCap = 'round'; draw(mg);
  const px = mg.getImageData(0, 0, W, H).data, A = new Float32Array(N);
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let i = 0; i < N; i++) { const v = (px[i * 4 + 3] as number) / 255; A[i] = v; if (v > 0.3) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  const th = Math.max(4, Math.min(x1 - x0, y1 - y0));
  const r1 = Math.max(1, Math.round(clamp01(th / 60) * 3 + 1)), r2 = Math.max(2, Math.round(th * 0.3));
  const Hs = blurBox(A, W, H, r1), Hb = blurBox(A, W, H, r2);
  const out = mc.getContext('2d') as CanvasRenderingContext2D;
  const img = out.createImageData(W, H), d = img.data;
  const base = rgb(mat.real[0]), dark = rgb(mat.real[1]), lit = rgb(mat.real[2]);
  const tBase = rgb(mat.toon[0]), tDark = rgb(mat.toon[1]), tLit = rgb(mat.toon[2]);
  const glass = rgb(mat.glass), navy = rgb('#03156B');
  const LX = -0.55, LY = -0.65, LZ = 0.55, LN = Math.hypot(LX, LY, LZ);
  const k1 = 2.2 * r1 * (soft ? 0.3 : 0.55), k2 = 2.2 * r2 * (soft ? 0.45 : 1.0);
  const ro = 5;                                                      // grosor del contorno del dibujo (px a doble resolución)
  const dil = style === 'dibujo' ? dilate(A, W, H, ro) : null;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x, a = A[i] as number;
      if (a < 0.01 && !(dil && (dil[i] as number) > 0.01)) continue;
      const xm = Math.max(0, x - 1), xp = Math.min(W - 1, x + 1), ym = Math.max(0, y - 1), yp = Math.min(H - 1, y + 1);
      const gx = ((Hs[y * W + xp] as number) - (Hs[y * W + xm] as number)) * 0.5 * k1 + ((Hb[y * W + xp] as number) - (Hb[y * W + xm] as number)) * 0.5 * k2;
      const gy = ((Hs[yp * W + x] as number) - (Hs[ym * W + x] as number)) * 0.5 * k1 + ((Hb[yp * W + x] as number) - (Hb[ym * W + x] as number)) * 0.5 * k2;
      const nl = Math.hypot(gx, gy, 1), nz = 1 / nl;
      const diff = Math.max(0, (-gx * LX - gy * LY + LZ) / (nl * LN));
      const t = clamp01((diff - 0.12) / 0.88);
      const ao = soft ? 0.92 + 0.08 * smooth(0, 0.5, Hb[i] as number) : 0.62 + 0.38 * smooth(0, 0.65, Hb[i] as number);       // bordes y huecos, más oscuros
      const n1 = hash(x, y), n2 = hash(x >> 1, (y >> 1) + 7777), n = (n1 * 0.55 + n2 * 0.45) - 0.5;
      let R = 0, G = 0, B = 0, al = a;
      if (style === 'realista') {
        const c = t < 0.55 ? mix(dark, base, t / 0.55) : mix(base, lit, (t - 0.55) / 0.45);
        const spec = Math.pow(diff, 16) * (0.1 + mat.tone * 0.5) * (mat.tex < 0.3 ? 1.6 : 0.5) * 255;
        const f = n * mat.tex * 64;
        R = c[0] * ao + f + spec; G = c[1] * ao + f + spec; B = c[2] * ao + f + spec;
      } else if (style === 'foto') {
        const rim = Math.pow(1 - nz, 2.4) * clamp01(diff * 1.4 + 0.1);
        const l = mat.tone * 0.46 + t * 0.5 * (0.5 + mat.tone * 0.6) + (ao - 0.8) * 0.5 + rim * 0.45 + n * (0.08 + mat.tex * 0.1);
        const c = ramp(l); R = c[0]; G = c[1]; B = c[2];
      } else if (style === 'dibujo') {
        const inside = a;
        const hatch = t < 0.34 && ((x + y) % 11) < 2 && mat.tex > 0.05;
        let c = t < 0.34 ? tDark : t > 0.82 ? tLit : tBase;
        if (hatch) c = mix(c, tDark, 0.55);
        const e = dil ? (dil[i] as number) : 0;
        c = mix(navy, c, smooth(0.35, 0.9, inside));
        R = c[0]; G = c[1]; B = c[2]; al = Math.max(a, e > 0.5 ? 1 : 0);
        if (a < 0.35 && e > 0.5) al = 1;
      } else {                                                         // cristal
        const edge = 1 - smooth(0.05, 0.62, Hs[i] as number);
        const band = 0.5 + 0.5 * Math.sin((x * 0.5 + y * 0.9) * 0.11 + (Hb[i] as number) * 8);
        const spec = Math.pow(diff, 9);
        let c = mix(mix(glass, rgb('#8AB0FF'), clamp01(0.55 - t) * 0.8), rgb('#FFFFFF'), clamp01(edge * 0.9 + spec * 0.9 + band * 0.2));
        const tint = mat.tone < 0.1 ? 1 : 0;
        if (tint) c = mix(navy, rgb('#6C8BFF'), spec);
        R = c[0]; G = c[1]; B = c[2];
        al = a * clamp01(mat.ga + edge * 0.7 + spec * 0.45 + band * 0.07 + n * 0.05);
        if (tint) al = a;
      }
      const o = i * 4;
      d[o] = R < 0 ? 0 : R > 255 ? 255 : R; d[o + 1] = G < 0 ? 0 : G > 255 ? 255 : G; d[o + 2] = B < 0 ? 0 : B > 255 ? 255 : B; d[o + 3] = clamp01(al) * 255;
    }
  }
  // desenfoque de profundidad de campo para piezas lejanas (foto)
  if (style === 'foto' && mat.blur > 0) softenRGBA(d, W, H, Math.round(mat.blur * res));
  out.clearRect(0, 0, W, H); out.putImageData(img, 0, 0);
  return { c: mc, w, h };
}

/** Desenfoque de caja sobre RGBA con alfa premultiplicado. */
function softenRGBA(d: Uint8ClampedArray, W: number, H: number, r: number): void {
  if (r < 1) return;
  const N = W * H, ch = [new Float32Array(N), new Float32Array(N), new Float32Array(N), new Float32Array(N)] as const;
  for (let i = 0; i < N; i++) { const a = (d[i * 4 + 3] as number) / 255; ch[0][i] = (d[i * 4] as number) * a; ch[1][i] = (d[i * 4 + 1] as number) * a; ch[2][i] = (d[i * 4 + 2] as number) * a; ch[3][i] = a; }
  const b = ch.map((c) => blurBox(c, W, H, r, 2));
  for (let i = 0; i < N; i++) { const a = b[3]![i] as number; d[i * 4 + 3] = a * 255; if (a > 0.001) { d[i * 4] = (b[0]![i] as number) / a; d[i * 4 + 1] = (b[1]![i] as number) / a; d[i * 4 + 2] = (b[2]![i] as number) / a; } }
}

/** Mosaico de grano de película (se pinta con desplazamiento aleatorio en cada fotograma). */
export function grainTile(size = 192): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d') as CanvasRenderingContext2D, im = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) { const v = 128 + (hash(i % size, (i / size) | 0) - 0.5) * 120; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
