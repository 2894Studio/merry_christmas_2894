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
/** Medio disco de lacre rojo brillante: borde grueso, centro hundido y contorno irregular (el canto queda en el borde derecho del canvas). */
function drawSeal(g: CanvasRenderingContext2D, m: number, cy: number): void {
  const poly = (r0: number, wob: number): void => {
    const N = 15; g.beginPath();
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2 + 0.2, r = r0 + wob * Math.sin(a * 3 + 1) + wob * 0.6 * Math.sin(a * 5 + 2); const x = m + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.closePath();
  };
  // cuerpo: rojo profundo con volumen de arriba-izquierda a abajo-derecha
  poly(118, 4);
  let gr = g.createRadialGradient(m - 40, cy - 46, 6, m, cy, 126); gr.addColorStop(0, '#f0485a'); gr.addColorStop(0.45, '#d4152c'); gr.addColorStop(1, '#6d0614');
  g.fillStyle = gr; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(60,0,8,.55)'; g.stroke();
  // reborde: línea de luz exterior y sombra bajo el borde
  g.save(); poly(118, 4); g.clip();
  g.lineWidth = 7; g.strokeStyle = 'rgba(255,150,160,.55)'; g.beginPath(); g.arc(m, cy, 108, Math.PI * 0.95, Math.PI * 1.62); g.stroke();
  g.lineWidth = 6; g.strokeStyle = 'rgba(70,0,10,.5)'; g.beginPath(); g.arc(m, cy, 100, Math.PI * 0.1, Math.PI * 0.75); g.stroke();
  g.restore();
  // centro hundido: pared interior (luz en el lado opuesto) y fondo liso
  g.beginPath(); g.arc(m, cy, 80, 0, Math.PI * 2);
  gr = g.createLinearGradient(m - 60, cy - 70, m + 60, cy + 70); gr.addColorStop(0, '#7e0818'); gr.addColorStop(0.5, '#b50f25'); gr.addColorStop(1, '#e23a4c');
  g.fillStyle = gr; g.fill();
  g.lineWidth = 5; g.strokeStyle = 'rgba(255,170,178,.6)'; g.beginPath(); g.arc(m, cy, 79, Math.PI * 0.05, Math.PI * 0.62); g.stroke();
  g.lineWidth = 5; g.strokeStyle = 'rgba(60,0,10,.6)'; g.beginPath(); g.arc(m, cy, 79, Math.PI * 1.05, Math.PI * 1.62); g.stroke();
  g.beginPath(); g.arc(m, cy, 66, 0, Math.PI * 2); gr = g.createRadialGradient(m - 20, cy - 24, 4, m, cy, 70); gr.addColorStop(0, '#e03246'); gr.addColorStop(1, '#b50f25'); g.fillStyle = gr; g.fill();
  // brillos especulares y pequeños arañazos
  g.fillStyle = 'rgba(255,255,255,.42)'; g.beginPath(); g.ellipse(m - 44, cy - 52, 16, 5, -0.7, 0, Math.PI * 2); g.fill();
  g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,255,255,.35)';
  for (let i = 0; i < 7; i++) { const x = m - 52 + i * 5, y = cy - 28 + (i % 3) * 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9, y - 4); g.stroke(); }
}
function face(): { c: HTMLCanvasElement; pw: number; ph: number } {
  const [c, g] = cv2(128, 256); drawSeal(g, 128, 128);
  return { c, pw: 0.23, ph: 0.46 };
}
/** Lacre completo (disco) para usarlo fuera del 3D, p. ej. en el sobre de la versión scroll. */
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
