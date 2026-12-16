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
export type ClaspVariant = 'A' | 'B' | 'C';
export interface Clasp { group: THREE.Group; hit: THREE.Mesh; halo: THREE.Mesh; mats: THREE.MeshBasicMaterial[]; }
interface ClaspOpts { zFront: number; zBack: number; curl: number; W: number; glow: THREE.Texture; aniso: number }

const cv2 = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d') as CanvasRenderingContext2D]; };
const tx = (c: HTMLCanvasElement, aniso: number, flip = false): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (flip) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
  return t;
};
const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rl: number, rrad: number): void => {
  g.beginPath(); g.moveTo(x + rl, y); g.lineTo(x + w - rrad, y); g.quadraticCurveTo(x + w, y, x + w, y + rrad); g.lineTo(x + w, y + h - rrad); g.quadraticCurveTo(x + w, y + h, x + w - rrad, y + h);
  g.lineTo(x + rl, y + h); g.quadraticCurveTo(x, y + h, x, y + h - rl); g.lineTo(x, y + rl); g.quadraticCurveTo(x, y, x + rl, y); g.closePath();
};

/** Dibuja una cara del broche con el canto en el borde derecho del canvas. */
function face(v: ClaspVariant, back: boolean): { c: HTMLCanvasElement; pw: number; ph: number } {
  if (v === 'A') {                                                    // lacre liso: medio disco a cada lado
    const [c, g] = cv2(128, 256), m = 128;
    g.beginPath();
    for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, r = 116 + 4 * Math.sin(a * 7 + 1) + 3 * Math.sin(a * 13 + 2) + 2 * Math.sin(a * 23 + 4); const x = m + Math.cos(a) * r, y = 128 + Math.sin(a) * r; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.closePath();
    const gr = g.createRadialGradient(m - 30, 100, 8, m, 128, 128); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.6, '#e2eaff'); gr.addColorStop(1, '#a9bcf4');
    g.fillStyle = gr; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(10,40,150,.35)'; g.stroke();
    g.lineWidth = 4; g.strokeStyle = 'rgba(20,55,190,.22)'; g.beginPath(); g.arc(m + 1, 129, 78, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(m - 1, 127, 78, 0, Math.PI * 2); g.stroke();
    return { c, pw: 0.23, ph: 0.46 };
  }
  if (v === 'B') {                                                    // banda de papel
    const [c, g] = cv2(256, 220);
    rr(g, 2, 2, 252, 216, 34, 4);
    const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#f7f9ff'); gr.addColorStop(0.82, '#eef2ff'); gr.addColorStop(1, '#bccaf5');
    g.fillStyle = gr; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(10,40,150,.3)'; g.stroke();
    g.setLineDash([9, 7]); g.lineWidth = 2.5; g.strokeStyle = 'rgba(20,55,200,.5)'; rr(g, 16, 16, 214, 188, 22, 2); g.stroke();
    return { c, pw: 0.36, ph: 0.31 };
  }
  const [c, g] = cv2(256, 96);                                        // correa con botón
  rr(g, 2, 2, 252, 92, 46, 3);
  const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.85, '#eef2ff'); gr.addColorStop(1, '#b5c5f4');
  g.fillStyle = gr; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(10,40,150,.3)'; g.stroke();
  g.setLineDash([8, 6]); g.lineWidth = 2; g.strokeStyle = 'rgba(20,55,200,.45)'; rr(g, 8, 8, 240, 80, 40, 2); g.stroke(); g.setLineDash([]);
  const bx = 56, by = 48;
  if (!back) {
    const bg = g.createRadialGradient(bx - 9, by - 11, 3, bx, by, 34); bg.addColorStop(0, '#5b6aa8'); bg.addColorStop(0.35, '#16204f'); bg.addColorStop(1, '#050816');
    g.fillStyle = bg; g.beginPath(); g.arc(bx, by, 32, 0, Math.PI * 2); g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(bx, by, 24, 0.2, 2.2); g.stroke();
  } else {
    const bg = g.createRadialGradient(bx - 8, by - 9, 3, bx, by, 26); bg.addColorStop(0, '#f4f6ff'); bg.addColorStop(1, '#9aa7d6');
    g.fillStyle = bg; g.beginPath(); g.arc(bx, by, 24, 0, Math.PI * 2); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(10,40,150,.4)'; g.stroke();
  }
  return { c, pw: 0.36, ph: 0.115 };
}

export function buildClasp(v: ClaspVariant, o: ClaspOpts): Clasp {
  const group = new THREE.Group(), mats: THREE.MeshBasicMaterial[] = [];
  const mk = (map: THREE.Texture | null, color = 0xffffff): THREE.MeshBasicMaterial => { const m = new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false }); mats.push(m); return m; };
  const fr = face(v, false), bk = face(v, true), pw = fr.pw, ph = fr.ph, SEG = 10;
  /** Plano que sigue la curva de la hoja junto al canto (z = curl·(u²−1), con u = 1 en el canto). */
  const strip = (mirror: boolean): THREE.PlaneGeometry => {
    const g = new THREE.PlaneGeometry(pw, ph, SEG, 1), pos = g.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { const x = mirror ? -pw / 2 - pos.getX(i) : pos.getX(i) - pw / 2, uu = (o.W + x) / o.W; pos.setZ(i, o.curl * (uu * uu - 1) * (mirror ? -1 : 1)); }
    return g;
  };
  const front = new THREE.Mesh(strip(false), mk(tx(fr.c, o.aniso))); front.position.set(-pw / 2, 0, o.zFront + 0.003); group.add(front);
  const back = new THREE.Mesh(strip(true), mk(tx(bk.c, o.aniso, true))); back.rotation.y = Math.PI; back.position.set(-pw / 2, 0, o.zBack - 0.003); group.add(back);
  const [ec, eg] = cv2(4, 64), eh = eg.createLinearGradient(0, 0, 0, 64);
  const edgeCol = v === 'A' ? ['#cbd8fb', '#ffffff', '#b6c7f5'] : ['#c4d0f6', '#f4f7ff', '#aabaee']; edgeCol.forEach((cc, i) => eh.addColorStop(i / 2, cc)); eg.fillStyle = eh; eg.fillRect(0, 0, 4, 64);
  const eThick = o.zFront - o.zBack + 0.012;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.008, ph * (v === 'A' ? 0.9 : 1), eThick), mk(tx(ec, o.aniso)));
  edge.position.set(0.001, 0, (o.zFront + o.zBack) / 2); group.add(edge);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: o.glow, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.set(-0.12, 0, o.zFront + 0.006); group.add(halo);
  return { group, hit: front, halo, mats };
}
