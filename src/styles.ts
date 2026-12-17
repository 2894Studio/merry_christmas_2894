import type { PartSprite } from './digits';

/** Estilos visuales del trineo y los renos (rama de exploración). `digitos` es el de la versión publicada. */
export type StyleId = 'digitos' | 'dibujo' | 'realista' | 'avatar' | 'modelo3d';
export const STYLES: Array<{ id: StyleId; label: string }> = [
  { id: 'digitos', label: 'Dígitos' }, { id: 'dibujo', label: 'Dibujo' }, { id: 'realista', label: 'Realista' }, { id: 'avatar', label: 'Avatar 3D' }, { id: 'modelo3d', label: 'Modelo 3D' }
];

/** Materiales: cada pieza del convoy se rasteriza según su material y el estilo activo. */
export type Tag =
  | 'deer' | 'deerFar' | 'antler' | 'sleigh' | 'sack' | 'white' | 'coat' | 'hat' | 'skin' | 'eye' | 'belt' | 'nose'
  | 'cream' | 'hoof' | 'rnose' | 'eyeW' | 'iris' | 'earIn' | 'gold' | 'cheek' | 'snose'
  | 'g0b' | 'g0l' | 'g0r' | 'g1b' | 'g1l' | 'g1r' | 'g2b' | 'g2l' | 'g2r';

type Tri = [string, string, string];                                // [base, sombra, luz]
/** `real`: realista · `toon`: dibujo · `av`: avatar 3D (por defecto igual que `real`) · `tex`: pelo/grano · `gloss`: brillo. */
interface Mat { real: Tri; toon: Tri; av: Tri; tex: number; gloss: number }
const M = (real: Tri, toon: Tri, tex = 0.3, gloss = 0.1, av: Tri = real): Mat => ({ real, toon, av, tex, gloss });

const MATS: Record<Tag, Mat> = {
  deer:    M(['#8F5E3C', '#3A2314', '#D8A877'], ['#F7EEDC', '#C9B08C', '#FFFFFF'], 0.55, 0.1, ['#C77B45', '#7A3A1E', '#F2A96B']),
  deerFar: M(['#6C4630', '#26150B', '#A57A56'], ['#D9C7A6', '#A38C66', '#F0E2C8'], 0.55, 0.1, ['#A8602F', '#5E2B15', '#D98B52']),
  antler:  M(['#D9C3A0', '#6F5A3C', '#FFF1D0'], ['#FFC94D', '#E08A1E', '#FFE9A3'], 0.3, 0.2, ['#7A432A', '#3F1F10', '#B87450']),
  sleigh:  M(['#B3261E', '#4F0C09', '#F0705B'], ['#EF4B36', '#B02A1E', '#FF8F6E'], 0.12, 0.6, ['#D9262C', '#7A0E18', '#FF6A5A']),
  sack:    M(['#A88A5B', '#4F3C1F', '#E4CB9C'], ['#C79A62', '#8F6A3A', '#E8C48B'], 0.6, 0.05, ['#C99C63', '#7A5428', '#EBC88F']),
  white:   M(['#F4F1EA', '#A9B3C8', '#FFFFFF'], ['#FFFFFF', '#B9C9F2', '#FFFFFF'], 0.7, 0.05, ['#FBF8F3', '#BFC8DE', '#FFFFFF']),
  coat:    M(['#C42A20', '#5E0F0B', '#F06B58'], ['#E8402E', '#A92116', '#FF7A60'], 0.5, 0.1, ['#D8242B', '#730C18', '#FF6B5C']),
  hat:     M(['#C42A20', '#5E0F0B', '#F06B58'], ['#E8402E', '#A92116', '#FF7A60'], 0.5, 0.1, ['#D8242B', '#730C18', '#FF6B5C']),
  skin:    M(['#E8B494', '#8E5B45', '#FFD9C0'], ['#FFD3B0', '#E19E7A', '#FFE8D4'], 0.2, 0.2, ['#F2B58F', '#C46F55', '#FFD9BC']),
  eye:     M(['#14100E', '#000000', '#3A3330'], ['#0B1B6B', '#050E3A', '#1B2F9E'], 0, 0.5, ['#2B140A', '#000000', '#5A3A2A']),
  belt:    M(['#1D1712', '#0B0805', '#4A3F34'], ['#2B2A55', '#15153A', '#4C4C99'], 0.3, 0.3, ['#1F6B3E', '#0D3A20', '#3FA066']),
  nose:    M(['#1A1210', '#000000', '#4A3C36'], ['#0B1B6B', '#050E3A', '#1B2F9E'], 0, 0.5),
  cream:   M(['#E8D2B4', '#9A7B5A', '#FFF3DF'], ['#FFF6E3', '#E2CBA6', '#FFFFFF'], 0.5, 0.05, ['#F6DDBF', '#C9976E', '#FFF2E0']),
  hoof:    M(['#2B2420', '#0B0807', '#5A4E46'], ['#2B2A55', '#15153A', '#4C4C99'], 0, 0.6, ['#34282A', '#120C0E', '#6A5A5E']),
  rnose:   M(['#C8281F', '#5E0F0B', '#F06B58'], ['#EF4B36', '#B02A1E', '#FF8F6E'], 0, 0.9, ['#E8352B', '#8C1218', '#FF7A62']),
  eyeW:    M(['#F4F1EA', '#A9B3C8', '#FFFFFF'], ['#FFFFFF', '#B9C9F2', '#FFFFFF'], 0, 0.9, ['#FFFFFF', '#C9D2E6', '#FFFFFF']),
  iris:    M(['#5A3A22', '#2A160A', '#9A6A3E'], ['#0B1B6B', '#050E3A', '#1B2F9E'], 0, 0.7, ['#7A4220', '#3B1C0A', '#B8793F']),
  earIn:   M(['#C98E78', '#7A4A3A', '#E8B8A2'], ['#F2B59A', '#D98C70', '#FFD0B8'], 0.2, 0.1, ['#E9A087', '#A85F4C', '#FFC9B0']),
  gold:    M(['#D9A93A', '#6E4F0E', '#FFE58A'], ['#FFD65C', '#E39A1B', '#FFF0A8'], 0, 0.9, ['#F2C13D', '#9A6B0B', '#FFF1A0']),
  cheek:   M(['#E8A08C', '#B06A58', '#FFC8B8'], ['#FFB3A0', '#E08A78', '#FFD0C4'], 0, 0.1, ['#F28C85', '#C8584F', '#FFB3A8']),
  snose:   M(['#E39080', '#A85A4C', '#FFB4A4'], ['#FF9A8A', '#E0705E', '#FFC0B2'], 0, 0.5, ['#EE7F73', '#B8483E', '#FFA79B']),
  g0b:     M(['#1F7A44', '#0D3B20', '#5CC285'], ['#2FB36A', '#1B7E48', '#7CE0A6'], 0.2, 0.2),
  g0l:     M(['#17603A', '#08301A', '#4AA873'], ['#1E9A58', '#14683A', '#6AD293'], 0.2, 0.2),
  g0r:     M(['#E7BE4A', '#8D6A12', '#FFF0A8'], ['#FFD65C', '#E39A1B', '#FFF0A8'], 0.1, 0.6),
  g1b:     M(['#C42A20', '#5E0F0B', '#F06B58'], ['#EF4B36', '#B02A1E', '#FF8F6E'], 0.2, 0.2),
  g1l:     M(['#9C1E17', '#4A0A07', '#D4503F'], ['#C93A28', '#8E1A10', '#F26B55'], 0.2, 0.2),
  g1r:     M(['#F4F1EA', '#A9B3C8', '#FFFFFF'], ['#FFFFFF', '#B9C9F2', '#FFFFFF'], 0.1, 0.1),
  g2b:     M(['#2F63E0', '#12307E', '#8FB0FF'], ['#4A86FF', '#2A55C9', '#9CC0FF'], 0.2, 0.2),
  g2l:     M(['#1E4BB8', '#0B2166', '#6F95F0'], ['#2D63E0', '#1B3FA3', '#7DA6FF'], 0.2, 0.2),
  g2r:     M(['#F4F1EA', '#A9B3C8', '#FFFFFF'], ['#FFD65C', '#E39A1B', '#FFF0A8'], 0.1, 0.5)
};

/** Resplandor oscuro tras el convoy para despegarlo del árbol: [opacidad, color]. */
export const SILHOUETTE: Record<StyleId, [number, string]> = {
  digitos: [0.88, '#03156B'], dibujo: [0, '#03156B'], realista: [0.34, '#03156B'], avatar: [0.3, '#03156B'], modelo3d: [0.3, '#03156B']
};

/* ───────────────────────── utilidades de píxel ───────────────────────── */
const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number): number => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
/** Ruido de valor suave (interpolado), para pelo y tela. */
const vnoise = (x: number, y: number): number => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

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
 * Rasteriza una forma (la misma que usa el estilo de dígitos) con el estilo elegido.
 * Se obtiene un mapa de alturas desenfocando la máscara; de sus normales sale la luz (arriba-izquierda).
 */
export function rasterPart(style: Exclude<StyleId, 'digitos'>, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, tag: Tag, soft = false, res = 2): PartSprite {
  const W = Math.ceil(w * res), H = Math.ceil(h * res), N = W * H, mat = MATS[tag];
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H;
  const mg = mc.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  mg.scale(res, res); mg.fillStyle = '#000'; mg.strokeStyle = '#000'; mg.lineJoin = 'round'; mg.lineCap = 'round'; draw(mg);
  const px = mg.getImageData(0, 0, W, H).data, A = new Float32Array(N);
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let i = 0; i < N; i++) { const v = (px[i * 4 + 3] as number) / 255; A[i] = v; if (v > 0.3) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  const th = Math.max(4, Math.min(x1 - x0, y1 - y0)), av = style === 'avatar';
  // avatar: formas más "infladas" (desenfoques más anchos) y normales más marcadas
  const thL = th / res;
  const r1 = Math.max(1, Math.round(av ? res * (clamp01(thL / 26) * 2.2 + 0.9) : clamp01(th / 60) * 3 + 1)), r2 = Math.max(2, Math.round(th * (av ? 0.4 : 0.3)));
  const Gs = blurField(A, W, H, r1, av ? 3 : 2), Gb = blurField(A, W, H, r2, av ? 4 : 3), Hs = Gs.v, Hb = Gb.v;
  const out = mc.getContext('2d') as CanvasRenderingContext2D;
  const img = out.createImageData(W, H), d = img.data;
  const base = rgb(mat.real[0]), dark = rgb(mat.real[1]), lit = rgb(mat.real[2]);
  const tBase = rgb(mat.toon[0]), tDark = rgb(mat.toon[1]), tLit = rgb(mat.toon[2]);
  const aBase = rgb(mat.av[0]), aDark = rgb(mat.av[1]), aLit = rgb(mat.av[2]);
  const navy = rgb('#03156B');
  const LX = -0.55, LY = -0.65, LZ = 0.55, LN = Math.hypot(LX, LY, LZ);
  const BX = 0.6, BY = 0.5, BZ = 0.3, BN = Math.hypot(BX, BY, BZ);        // luz de rebote (abajo a la derecha)
  const k1 = 2.2 * r1 * (soft ? 0.3 : av ? 0.7 : 0.55), k2 = 2.2 * r2 * (soft ? 0.45 : av ? 2.0 : 1.0);
  const ro = 5, lx0 = 1 / res;                                                      // grosor del contorno del dibujo (px a doble resolución)
  const dil = style === 'dibujo' ? dilate(A, W, H, ro) : null;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x, a = A[i] as number;
      if (a < 0.01 && !(dil && (dil[i] as number) > 0.01)) continue;
      const gx = (Gs.gx[i] as number) * k1 + (Gb.gx[i] as number) * k2, gy = (Gs.gy[i] as number) * k1 + (Gb.gy[i] as number) * k2;
      const nl = Math.hypot(gx, gy, 1);
      const diff = Math.max(0, (-gx * LX - gy * LY + LZ) / (nl * LN));
      const t = clamp01((diff - 0.12) / 0.88);
      const ao = soft ? 0.92 + 0.08 * smooth(0, 0.5, Hb[i] as number) : 0.62 + 0.38 * smooth(0, 0.65, Hb[i] as number);       // bordes y huecos, más oscuros
      const n1 = hash(x, y), n2 = hash(x >> 1, (y >> 1) + 7777), n = (n1 * 0.55 + n2 * 0.45) - 0.5;
      let R = 0, G = 0, B = 0, al = a;
      if (style === 'realista') {
        const c = t < 0.55 ? mix(dark, base, t / 0.55) : mix(base, lit, (t - 0.55) / 0.45);
        const spec = Math.pow(diff, 16) * (0.1 + mat.gloss * 0.7) * (mat.tex < 0.3 ? 1.6 : 0.5) * 255;
        const f = n * mat.tex * 64;
        R = c[0] * ao + f + spec; G = c[1] * ao + f + spec; B = c[2] * ao + f + spec;
      } else if (style === 'dibujo') {
        const hatch = t < 0.34 && ((x + y) % 11) < 2 && mat.tex > 0.05;
        let c = t < 0.34 ? tDark : t > 0.82 ? tLit : tBase;
        if (hatch) c = mix(c, tDark, 0.55);
        const e = dil ? (dil[i] as number) : 0;
        c = mix(navy, c, smooth(0.35, 0.9, a));
        R = c[0]; G = c[1]; B = c[2]; al = Math.max(a, e > 0.5 ? 1 : 0);
        if (a < 0.35 && e > 0.5) al = 1;
      } else {                                                         // avatar 3D: luz envolvente, dispersión cálida, rebote y brillo suave
        const wv = clamp01((diff - 0.16) * 1.4);
        let c = wv < 0.5 ? mix(aDark, aBase, wv / 0.5) : mix(aBase, aLit, (wv - 0.5) / 0.5);
        const sss = Math.exp(-Math.pow((wv - 0.36) / 0.16, 2)) * 0.28;          // el terminador se calienta (piel/tela con luz que la atraviesa)
        c = mix(c, [Math.min(255, c[0] * 1.15 + 34), c[1] * 0.9, c[2] * 0.8], sss);
        const nB = Math.max(0, (-gx * BX - gy * BY + BZ) / (nl * BN));
        c = mix(c, aLit, Math.pow(nB, 3) * 0.2 * (1 - wv));                       // rebote suave en el lado de sombra
        const aoA = 0.8 + 0.2 * smooth(0, 0.5, Hb[i] as number);
        const spec = Math.pow(diff, mat.gloss > 0.5 ? 22 : 9) * mat.gloss * (mat.gloss > 0.5 ? 0.7 : 0.25) * 255;
        const lx = x * lx0, ly = y * lx0;
        let f = 0;
        if (mat.tex > 0) {                                                      // pelo: ruido suave + vetas finas
          const fb = vnoise(lx * 1.1, ly * 1.1) * 0.55 + vnoise(lx * 3.2, ly * 3.2) * 0.3 + vnoise(lx * 0.22 + ly * 0.1, ly * 1.7) * 0.4;
          f = (fb - 0.62) * mat.tex * 26;
        }
        const nz = 1 / nl, fres = Math.pow(1 - nz, 2.6) * clamp01(diff * 1.2 + 0.15);   // reflejo del cielo cobalt en los bordes iluminados
        R = c[0] * aoA + f + spec + fres * 34 * 0.55; G = c[1] * aoA + f + spec + fres * 60 * 0.55; B = c[2] * aoA + f + spec + fres * 110 * 0.55;
        if (mat.tex > 0.4) al = a * (1 - 0.7 * (1 - smooth(0.06, 0.45, Hs[i] as number)) * vnoise(lx * 4.5, ly * 4.5) * mat.tex);   // bordes de pelo
      }
      const o = i * 4;
      d[o] = R < 0 ? 0 : R > 255 ? 255 : R; d[o + 1] = G < 0 ? 0 : G > 255 ? 255 : G; d[o + 2] = B < 0 ? 0 : B > 255 ? 255 : B; d[o + 3] = clamp01(al) * 255;
    }
  }
  out.clearRect(0, 0, W, H); out.putImageData(img, 0, 0);
  return { c: mc, w, h };
}
