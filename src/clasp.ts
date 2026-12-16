import * as THREE from 'three';

/* Texturas del sello de lacre, el brillo de la estrella y el lomo en relieve (todo dibujado en canvas, sin imágenes). */

/** Resplandor radial blanco (estrella y sombras suaves). */
export function glowCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return c;
}

/** Sombreado alrededor del lomo redondeado: luz desde delante-izquierda. */
export function spineTexture(): THREE.CanvasTexture {
  const N = 256, c = document.createElement('canvas'); c.width = N; c.height = 4;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const img = g.createImageData(N, 4), thL = -Math.PI / 4;
  const dark = [6, 30, 190], light = [105, 140, 255];
  for (let x = 0; x < N; x++) {
    const b = Math.max(0, 0.5 + 0.5 * Math.cos((x / N) * Math.PI * 2 - thL)), k = b * b;
    for (let y = 0; y < 4; y++) {
      const i = (y * N + x) * 4;
      img.data[i] = dark[0]! + (light[0]! - dark[0]!) * k; img.data[i + 1] = dark[1]! + (light[1]! - dark[1]!) * k; img.data[i + 2] = dark[2]! + (light[2]! - dark[2]!) * k; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

/* ---------- broche en el canto derecho, sin logo: abraza la portada y la contraportada ---------- */
export interface Clasp { group: THREE.Group; hit: THREE.Mesh; halo: THREE.Mesh; mats: THREE.MeshBasicMaterial[]; }
interface ClaspOpts { zFront: number; zBack: number; curl: number; W: number; glow: THREE.Texture; aniso: number }

const cv2 = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d') as CanvasRenderingContext2D]; };
const tx = (c: HTMLCanvasElement, aniso: number, flip = false): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (flip) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
  return t;
};
/* ---------- lacre: mapa de alturas + iluminación por píxel (reborde grueso y facetado, centro hundido, barniz brillante) ---------- */
let sealImg: HTMLCanvasElement | null = null;
function renderSeal(): HTMLCanvasElement {
  if (sealImg) return sealImg;
  const S = 2, N = 256 * S, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d') as CanvasRenderingContext2D, img = g.createImageData(N, N), d = img.data;
  let seed = 1894; const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // contorno poligonal irregular (como el modelo de referencia: bajo número de caras, algo deformado)
  const V = 17, vx: number[] = [], vy: number[] = [];
  for (let i = 0; i < V; i++) { const a = (i / V) * Math.PI * 2 + 0.35, r = 114 + (rnd() - 0.5) * 5 + 4 * Math.sin(a * 2 + 1); vx.push(Math.cos(a) * r); vy.push(Math.sin(a) * r); }
  // ruido de valor suave para irregularidades del fondo
  const G = 24, grid = Array.from({ length: (G + 1) * (G + 1) }, () => rnd());
  const noise = (x: number, y: number): number => { const u = (x / 256 + 0.5) * G, v = (y / 256 + 0.5) * G, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv);
    const w = (n: number): number => ((n % G) + G) % G, q = (a: number, b: number): number => grid[w(b) * (G + 1) + w(a)] as number;
    return (q(i, j) * (1 - su) + q(i + 1, j) * su) * (1 - sv) + (q(i, j + 1) * (1 - su) + q(i + 1, j + 1) * su) * sv; };
  const sm = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // distancia con signo al polígono (positiva dentro)
  const sdist = (x: number, y: number): number => {
    let best = 1e9, inside = false;
    for (let i = 0, j = V - 1; i < V; j = i++) {
      const xi = vx[i] as number, yi = vy[i] as number, xj = vx[j] as number, yj = vy[j] as number;
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      const ex = xj - xi, ey = yj - yi, t = Math.min(1, Math.max(0, ((x - xi) * ex + (y - yi) * ey) / (ex * ex + ey * ey))), dx = x - (xi + ex * t), dy = y - (yi + ey * t);
      best = Math.min(best, dx * dx + dy * dy);
    }
    return inside ? Math.sqrt(best) : -Math.sqrt(best);
  };
  const PIT = 79, H = 16;
  const height = (x: number, y: number): { h: number; dist: number } => {
    const dist = sdist(x, y);
    if (dist <= 0) return { h: 0, dist };
    const r = Math.hypot(x, y), edge = Math.sqrt(1 - Math.pow(1 - Math.min(1, dist / 15), 2));   // borde exterior redondeado
    let h = H * edge * (1 + 0.1 * Math.sin(Math.PI * Math.min(1, Math.max(0, (r - PIT) / 38))));  // cresta algo abombada
    const pr = PIT + (noise(x * 0.8, y * 0.8) - 0.5) * 3.5;                                         // borde del hueco, algo irregular
    h -= H * 0.62 * (1 - sm(pr - 9, pr + 6, r)) * edge;                                            // centro hundido con pared inclinada
    if (r < pr) h += (noise(x * 1.1 + 40, y * 1.1) - 0.5) * 0.5 + (noise(x * 7, y * 7) - 0.5) * 0.06; // fondo casi liso con ondulaciones y motas
    return { h, dist };
  };
  const hm = new Float32Array(N * N), dm = new Float32Array(N * N);
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) { const r = height((px + 0.5) / S - 128, (py + 0.5) / S - 128); hm[py * N + px] = r.h; dm[py * N + px] = r.dist; }
  const L = (() => { const x = -0.55, y = -0.62, z = 0.56, n = Math.hypot(x, y, z); return [x / n, y / n, z / n]; })() as [number, number, number];
  const Hh: [number, number, number] = (() => { const x = L[0], y = L[1], z = L[2] + 1, n = Math.hypot(x, y, z); return [x / n, y / n, z / n]; })();
  const K = 1.7 / S;   // escala de altura → pendiente (más alto = más relieve)
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const i = py * N + px, o = i * 4, dist = dm[i] as number;
    if (dist < -1) { d[o + 3] = 0; continue; }
    const hl = hm[py * N + Math.max(0, px - 1)] as number, hr = hm[py * N + Math.min(N - 1, px + 1)] as number, hu = hm[Math.max(0, py - 1) * N + px] as number, hd = hm[Math.min(N - 1, py + 1) * N + px] as number;
    let nx = -(hr - hl) * K, ny = -(hd - hu) * K, nz = 1; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const x = (px + 0.5) / S - 128, y = (py + 0.5) / S - 128, r = Math.hypot(x, y), h = hm[i] as number;
    const diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    const sp = Math.max(0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2]);
    const spec = Math.pow(sp, 90) * 1.0 + Math.pow(sp, 12) * 0.3;
    const fres = Math.pow(1 - nz, 2.2) * 0.35;
    // oclusión: las paredes del hueco y la base del reborde quedan más oscuras; el borde exterior también
    const ao = (1 - 0.38 * (1 - sm(PIT - 18, PIT + 2, r)) * sm(PIT - 40, PIT - 8, r) * 0.0) * (0.78 + 0.22 * sm(0, 16, dist)) * (1 - 0.25 * sm(PIT - 3, PIT - 14, r) * (h > 4 ? 0 : 1));
    const lit = 0.26 + 0.86 * diff;
    // rojo de lacre: más saturado en sombra, más anaranjado donde la luz atraviesa el borde fino
    const k = lit * ao, tone = 0.5 + 0.5 * Math.min(1, diff * 1.2);
    let rC = (150 + 95 * tone) * k + 255 * (spec + fres * 0.35), gC = (6 + 22 * tone * tone) * k + 255 * (spec * 0.95 + fres * 0.2), bC = (14 + 20 * tone) * k + 255 * (spec * 0.95 + fres * 0.28);
    rC = Math.min(255, rC); gC = Math.min(255, gC); bC = Math.min(255, bC);
    d[o] = rC; d[o + 1] = gC; d[o + 2] = bC; d[o + 3] = 255 * sm(-1, 0.6, dist);
  }
  g.putImageData(img, 0, 0);
  return (sealImg = c);
}
/** Lacre completo centrado en (m, cy); el lienzo es 256×256 de «unidades» (el canvas puede escalarse). */
function drawSeal(g: CanvasRenderingContext2D, m: number, cy: number): void {
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(renderSeal(), m - 128, cy - 128, 256, 256);
}
function face(): { c: HTMLCanvasElement; pw: number; ph: number } {
  const [c, g] = cv2(256, 512); g.scale(2, 2); drawSeal(g, 128, 128);
  return { c, pw: 0.23, ph: 0.46 };
}
/** Lacre completo (disco) para usarlo fuera del 3D. */
export function sealCanvas(px = 256): HTMLCanvasElement {
  const [c, g] = cv2(px, px), k = px / 256;
  g.scale(k, k); drawSeal(g, 128, 128);
  return c;
}

export function buildClasp(o: ClaspOpts): Clasp {
  const group = new THREE.Group(), mats: THREE.MeshBasicMaterial[] = [];
  const mk = (map: THREE.Texture | null, color = 0xffffff): THREE.MeshBasicMaterial => { const m = new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false }); mats.push(m); return m; };
  const fr = face(), pw = fr.pw, ph = fr.ph, SEG = 10;
  /** Plano que sigue la curva de la hoja junto al canto (z = curl·(u²−1), con u = 1 en el canto). */
  const strip = (mirror: boolean): THREE.PlaneGeometry => {
    const g = new THREE.PlaneGeometry(pw, ph, SEG, 1), pos = g.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { const x = mirror ? -pw / 2 - pos.getX(i) : pos.getX(i) - pw / 2, uu = (o.W + x) / o.W; pos.setZ(i, o.curl * (uu * uu - 1) * (mirror ? -1 : 1)); }
    return g;
  };
  const front = new THREE.Mesh(strip(false), mk(tx(fr.c, o.aniso))); front.position.set(-pw / 2, 0, o.zFront + 0.003); group.add(front);
  const back = new THREE.Mesh(strip(true), mk(tx(fr.c, o.aniso, true))); back.rotation.y = Math.PI; back.position.set(-pw / 2, 0, o.zBack - 0.003); group.add(back);
  const [ec, eg] = cv2(4, 64), eh = eg.createLinearGradient(0, 0, 0, 64);
  const edgeCol = ['#8e0a1c', '#e0384a', '#6d0614']; edgeCol.forEach((cc, i) => eh.addColorStop(i / 2, cc)); eg.fillStyle = eh; eg.fillRect(0, 0, 4, 64);
  const eThick = o.zFront - o.zBack + 0.012;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.008, ph * 0.9, eThick), mk(tx(ec, o.aniso)));
  edge.position.set(0.001, 0, (o.zFront + o.zBack) / 2); group.add(edge);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: o.glow, color: 0xff3b52, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.set(-0.12, 0, o.zFront + 0.006); group.add(halo);
  return { group, hit: front, halo, mats };
}
