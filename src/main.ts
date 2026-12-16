import * as THREE from 'three';
import { CONFIG, COLORS, FONT_FAMILY, PAGE } from './config';
import { BackBust } from './bust';
import { glowCanvas, spineTexture, buildClasp, type Clasp, type ClaspVariant } from './clasp';
import { Snow } from './snow';
import { DigitTree } from './digitTree';
import { WishField } from './wish';
import { RightPage } from './rightPage';
import { LeftNote } from './note';
import { HangingDecor, DH } from './decor';
import { Scene, SH } from './scene';

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error('Falta ' + sel);
  return el;
};
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeIO = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const K = RM ? 0.2 : 1;
const { w: W, h: H, texW: TW, texH: TH } = PAGE;
const TB = 0.013, TC = 0.009;
const ANG_OPEN = (150 * Math.PI) / 180;   // reposo semiabierta: pliegue en V suave
const EDGE = new THREE.Color(0xdfe7f8);
const REST_Y = 0.0, REST_X = -0.09;      // pose de reposo de la tarjeta cerrada (3/4)
const GAP = 0.2;
const STAR_PX = { x: 512, y: 292 };   // posición (px de portada) de la estrella                          // el árbol flota a esta distancia por delante de la portada
const WS = 24;                            // segmentos en ancho para curvar las páginas

type State = 'closed' | 'opening' | 'open' | 'folding' | 'closing';

function setLS(g: CanvasRenderingContext2D, v: string): void { if ('letterSpacing' in g) (g as unknown as { letterSpacing: string }).letterSpacing = v; }
function pageCanvas(scale = 1): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = Math.round(TW * scale); c.height = Math.round(TH * scale);
  const g = c.getContext('2d');
  if (!g) throw new Error('2D');
  return [c, g];
}

async function boot(): Promise<void> {
  /* ---------- recursos ---------- */
  const snowBack = new Snow($('#snowBack'), { count: 632, speedMin: 0.3, speedMax: 1.0, wind: -0.25, windVariation: 0, sizeMin: 1.9, sizeMax: 2.7, opacityMin: 28, opacityMax: 90, color: '#ffffff', swayScale: 0.5 });
  const snowFront = new Snow($('#snowFront'), { count: 34, speedMin: 0.45, speedMax: 1.2, wind: -0.3, windVariation: 0, sizeMin: 2.8, sizeMax: 4.6, opacityMin: 22, opacityMax: 58, color: '#ffffff', swayScale: 0.6 });

  try {
    await Promise.race([
      Promise.all(['400 40px "DM Sans"', '700 40px "DM Sans"', '400 40px "Parisienne"', '300 40px "DM Sans"'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500))
    ]);
  } catch { /* se usa la fuente de reserva */ }

  /* ---------- three ---------- */
  const cv = $<HTMLCanvasElement>('#gl');
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); }
  catch { $('#fallback').style.display = 'flex'; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (c: HTMLCanvasElement): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = maxAniso;
    return t;
  };

  /* --- portada: fondo cobalt + árbol de dígitos --- */
  const COVER_S = 1.25; // la portada tiene más resolución: los dígitos son pequeños
  const [coverBg, bgG] = pageCanvas(COVER_S);
  const drawCoverBg = (): void => {
    bgG.setTransform(COVER_S, 0, 0, COVER_S, 0, 0);
    bgG.fillStyle = COLORS.cobalt; bgG.fillRect(0, 0, TW, TH);
    bgG.fillStyle = '#fff'; bgG.textBaseline = 'alphabetic'; bgG.textAlign = 'left';
    bgG.font = `700 76px ${FONT_FAMILY}`; setLS(bgG, '-0.02em'); bgG.fillText('2894_', 84, 148);
    bgG.font = `400 34px ${FONT_FAMILY}`; setLS(bgG, '0'); bgG.globalAlpha = 0.88; bgG.fillText(CONFIG.coverKicker, 86, 206); bgG.globalAlpha = 1;
    bgG.font = `700 36px ${FONT_FAMILY}`; bgG.textAlign = 'center'; bgG.fillText(CONFIG.tagline, TW / 2, TH - 96); bgG.textAlign = 'left';
  };
  drawCoverBg();
  const tree = new DigitTree({ digits: CONFIG.digits, width: TW, height: TH, fontFamily: FONT_FAMILY, reduced: RM });
  tree.build();
  const coverTex = tex(coverBg);                                   // portada: fondo y textos (estático)
  const [treeCanvas, tg] = pageCanvas(COVER_S);                    // capa del árbol: transparente, flota sobre la portada
  const treeTex = tex(treeCanvas);
  const SHW = 160, SHH = 213;                                      // sombra del árbol: versión reducida (el escalado la desenfoca)
  const shCanvas = document.createElement('canvas'); shCanvas.width = SHW; shCanvas.height = SHH;
  const shg = shCanvas.getContext('2d');
  const shTex = tex(shCanvas);
  let lastCoverDraw = 0;
  const paintCover = (nowMs: number, force = false): void => {
    const gap = tree.active ? 0 : 33;
    if (!force && nowMs - lastCoverDraw < gap) return;
    lastCoverDraw = nowMs;
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalAlpha = 1; tg.globalCompositeOperation = 'source-over';
    tg.clearRect(0, 0, treeCanvas.width, treeCanvas.height);
    tree.draw(tg, nowMs / 1000, COVER_S);
    treeTex.needsUpdate = true;
    if (shg) { shg.clearRect(0, 0, SHW, SHH); shg.drawImage(treeCanvas, 0, 0, SHW, SHH); shTex.needsUpdate = true; }
  };
  paintCover(0, true);

  /* --- interior: página izquierda (deseo + mensaje), página derecha (mensaje enmarcado) y, sobre ambas, adornos, suelo y trineo --- */
  const wish = new WishField();
  const note = new LeftNote(wish.centerX, wish.textBottom + 40);
  const rightPage = new RightPage();
  const deco = new HangingDecor();
  deco.limit(Math.max(190, wish.textTop - 14), 312);
  const scn = new Scene();
  const [leftComp, lg] = pageCanvas();
  const [rightComp, rg] = pageCanvas();
  const composeLeft = (): void => {
    lg.drawImage(wish.canvas, 0, 0); lg.drawImage(note.canvas, 0, 0);
    lg.drawImage(scn.canvas, 0, 0, TW, SH, 0, TH - SH, TW, SH);
    lg.drawImage(deco.canvas, 0, 0, TW, DH, 0, 0, TW, DH);
  };
  const composeRight = (): void => {
    rg.drawImage(rightPage.canvas, 0, 0);
    rg.drawImage(scn.canvas, TW, 0, TW, SH, 0, TH - SH, TW, SH);
    rg.drawImage(deco.canvas, TW, 0, TW, DH, 0, 0, TW, DH);
  };
  composeLeft(); composeRight();
  const wishTex = tex(leftComp);
  const rightTex = tex(rightComp);

  /* --- contraportada: cobalt como la portada, busto de puntos (interactivo) y logotipo --- */
  const [backBase, bbg] = pageCanvas();
  const [backCanvas, bkg] = pageCanvas();
  const backTex = tex(backCanvas);
  bbg.fillStyle = COLORS.cobalt; bbg.fillRect(0, 0, TW, TH);
  bbg.fillStyle = '#fff'; bbg.textAlign = 'center'; bbg.textBaseline = 'middle';
  bbg.font = `700 72px ${FONT_FAMILY}`; setLS(bbg, '-0.02em'); bbg.fillText('2894_', TW / 2, TH - 150);
  const bust = new BackBust(TW / 2, TH / 2 - 90, TW * 0.5, 0.8);
  const paintBack = (): void => { bkg.drawImage(backBase, 0, 0); bust.draw(bkg); backTex.needsUpdate = true; };
  paintBack();
  void bust.init().then(paintBack).catch(() => {});

  /* --- acabado: textura de papel en todas las caras + brillo satinado mate en portada y contraportada --- */
  const paperTex = (() => {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const img = g.createImageData(N, N), mid = new Float32Array(32 * 32).map(() => Math.random());
    const sm = (u: number): number => u * u * (3 - 2 * u);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * 32, fy = (y / N) * 32, x0 = Math.floor(fx) % 32, y0 = Math.floor(fy) % 32, x1 = (x0 + 1) % 32, y1 = (y0 + 1) % 32, tx = sm(fx - Math.floor(fx)), ty = sm(fy - Math.floor(fy));
      const m = (mid[y0 * 32 + x0]! * (1 - tx) + mid[y0 * 32 + x1]! * tx) * (1 - ty) + (mid[y1 * 32 + x0]! * (1 - tx) + mid[y1 * 32 + x1]! * tx) * ty;
      const v = 128 + (Math.random() - 0.5) * 34 + (m - 0.5) * 30, i = (y * N + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.lineCap = 'round';
    for (let k = 0; k < 170; k++) {                                   // fibras cortas
      const x = Math.random() * N, y = Math.random() * N, a = Math.random() * Math.PI, l = 5 + Math.random() * 14, light = Math.random() < 0.5;
      g.strokeStyle = light ? 'rgba(255,255,255,.22)' : 'rgba(40,40,40,.16)'; g.lineWidth = 0.5 + Math.random() * 0.7;
      for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = maxAniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    return t;
  })();
  /** sheen: 0 = sin brillo · ±1 = satinado (el signo ajusta el sentido al verla desde delante / desde atrás). */
  const sheenU = { front: new THREE.Vector2(0.3, 0.72), back: new THREE.Vector2(0.3, 0.72) };
  const gut = { value: 0 };                                       // 0 cerrada · 1 abierta: intensidad del valle del lomo
  const finish = (map: THREE.Texture, sheen: 0 | 1 | -1, spineU = -1, pageLight = 0, crease = false): THREE.MeshBasicMaterial => {
    const mat = new THREE.MeshBasicMaterial({ map });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms['paperTex'] = { value: paperTex };
      sh.uniforms['sheenPos'] = { value: sheen === -1 ? sheenU.back : sheenU.front };
      sh.uniforms['sheenAmt'] = { value: sheen === 0 ? 0 : 0.072 };
      sh.uniforms['spineU'] = { value: spineU }; sh.uniforms['pageLight'] = { value: pageLight }; sh.uniforms['gutAmt'] = gut; sh.uniforms['uCrease'] = { value: crease ? 1 : 0 };
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', 'uniform sampler2D paperTex; uniform vec2 sheenPos; uniform float sheenAmt; uniform float spineU; uniform float pageLight; uniform float gutAmt; uniform float uCrease;\nvoid main() {')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float pp = texture2D(paperTex, vMapUv * vec2(4.0, 5.333)).r;
          float pf = texture2D(paperTex, vMapUv * vec2(1.7, 2.27) + 0.37).r;
          diffuseColor.rgb *= 1.0 + (pp - 0.5) * 0.24 + (pf - 0.5) * 0.07;
          diffuseColor.rgb += (pp - 0.5) * 0.03;
          vec2 sp = vMapUv - sheenPos; sp.x *= 0.85;
          float rad = exp(-dot(sp, sp) / 0.10);
          float bnd = exp(-pow(((vMapUv.x - sheenPos.x) * 0.8 + (vMapUv.y - sheenPos.y) * 0.6) / 0.26, 2.0));
          float shn = (0.62 * rad + 0.38 * bnd) * (0.55 + 0.9 * pp);
          diffuseColor.rgb += sheenAmt * shn;
          if (uCrease > 0.5) {
            float cr = exp(-pow((vMapUv.x - 0.036) / 0.0055, 2.0));
            float hl = exp(-pow((vMapUv.x - 0.046) / 0.007, 2.0));
            diffuseColor.rgb *= 1.0 - 0.22 * cr + 0.07 * hl + 0.10 * (0.5 - vMapUv.x * 0.6 - (1.0 - vMapUv.y) * 0.4);
          }
          if (spineU >= 0.0) {
            float dg = abs(vMapUv.x - spineU);
            float valley = exp(-pow(dg / 0.20, 1.6));
            diffuseColor.rgb *= 1.0 - gutAmt * (0.27 * valley + 0.06 * (1.0 - dg)) + gutAmt * pageLight;
          }`);
    };
    return mat;
  };

  /* --- tarjeta --- */
  const rig = new THREE.Group(); scene.add(rig);
  const cardG = new THREE.Group(); rig.add(cardG);
  const sideMat = new THREE.MeshBasicMaterial({ color: COLORS.cobalt });
  const baseGeo = new THREE.BoxGeometry(W, H, TB, WS, 1, 1), coverGeo = new THREE.BoxGeometry(W, H, TC, WS, 1, 1);
  const baseO = Float32Array.from(baseGeo.attributes['position']!.array as ArrayLike<number>), coverO = Float32Array.from(coverGeo.attributes['position']!.array as ArrayLike<number>);
  /** Curva leve: los bordes exteriores de cada página se levantan hacia quien mira (sign: +1 base · −1 portada). */
  const bend = (geo: THREE.BoxGeometry, orig: Float32Array, sign: number, k: number): void => {
    const pos = geo.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { const u = ((orig[i * 3] ?? 0) + W / 2) / W; pos.setZ(i, (orig[i * 3 + 2] ?? 0) + sign * k * u * u); }
    pos.needsUpdate = true; geo.computeBoundingSphere();
  };
  const base = new THREE.Mesh(baseGeo, [sideMat, sideMat, sideMat, sideMat, finish(rightTex, 0, 0, 0.03), finish(backTex, -1)]);
  base.position.set(W / 2, 0, 0); cardG.add(base);
  const coverOuter = finish(coverTex, 1, -1, 0, true);
  const coverInner = finish(wishTex, 0, 1, -0.045);
  const coverSide = new THREE.MeshBasicMaterial({ color: COLORS.cobalt });
  const cover = new THREE.Mesh(coverGeo, [coverSide, coverSide, coverSide, coverSide, coverOuter, coverInner]);
  cover.position.x = W / 2;
  const pivot = new THREE.Group(); pivot.position.set(0, 0, TB / 2 + TC / 2 + 0.004); pivot.add(cover); cardG.add(pivot);
  /* capa del árbol flotando sobre la portada, con su sombra sobre el papel */
  const treePlane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: treeTex, transparent: true, depthWrite: false }));
  treePlane.position.set(0, 0, TC / 2 + GAP); cover.add(treePlane);
  const treeShadow = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: shTex, color: 0x03104a, transparent: true, opacity: 0.42, depthWrite: false }));
  treeShadow.position.set(0.1, -0.15, TC / 2 + 0.012); cover.add(treeShadow);
  const lx = (px: number): number => (px / TW - 0.5) * W, ly = (py: number): number => (0.5 - py / TH) * H;
  const cvTex = (c: HTMLCanvasElement): THREE.CanvasTexture => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
  /* estrella que late: resplandor sobre la estrella del árbol */
  const glowT = cvTex(glowCanvas());
  const starGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }));
  starGlow.position.set(lx(STAR_PX.x), ly(STAR_PX.y), TC / 2 + GAP + 0.01); cover.add(starGlow);
  /* broche sin logo en el canto derecho, a media altura: abraza portada y contraportada (3 versiones de prueba) */
  const ZF = TB / 2 + TC + 0.004, ZB = -TB / 2, CURL0 = 0.05;
  let clasp: Clasp | null = null, hitPad: THREE.Mesh | null = null, claspV: ClaspVariant = 'A';
  /* lomo redondeado en el borde izquierdo: relieve de libro con la tarjeta cerrada */
  const spineMat = new THREE.MeshBasicMaterial({ map: spineTexture() }), spineCap = new THREE.MeshBasicMaterial({ color: 0x1236d8 });
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, H, 32, 1, false), [spineMat, spineCap, spineCap]);
  spine.position.set(0.02, 0, 0.004); spine.scale.set(0.034, 1, 0.032); cardG.add(spine);
  let sealState: 'idle' | 'breaking' | 'gone' = 'idle', sealT0 = 0, sealOpened = false, shakeT = -1e9, hoverClasp = false, sealScale = 1;
  const mountClasp = (v: ClaspVariant): void => {
    if (clasp) { cardG.remove(clasp.group); clasp.mats.forEach((m) => m.dispose()); }
    claspV = v; clasp = buildClasp(v, { zFront: ZF, zBack: ZB, curl: CURL0, W, glow: glowT, aniso: maxAniso });
    hitPad = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), new THREE.MeshBasicMaterial({ visible: false }));
    hitPad.position.set(-0.2, 0, ZF + 0.012); clasp.group.add(hitPad);
    clasp.group.position.set(W, 0, CURL0); cardG.add(clasp.group);
    sealState = 'idle'; sealScale = 1; sealOpened = false;
  };
  const floatLayers = (v: boolean): void => {
    treePlane.visible = v; treeShadow.visible = v;
    if (clasp) clasp.group.visible = v && sealState !== 'gone'; starGlow.visible = v && sealState !== 'gone';
  };
  mountClasp('A');
  /* selector de prueba (solo en esta exploración): comparar las tres versiones del broche */
  const picker = document.createElement('div');
  picker.setAttribute('style', 'position:fixed;left:16px;bottom:16px;z-index:6;display:flex;gap:6px;align-items:center;font:500 13px "DM Sans",system-ui,sans-serif;color:#0a1a5c;background:rgba(255,255,255,.88);padding:6px 8px;border-radius:12px;box-shadow:0 2px 10px rgba(20,50,160,.15)');
  picker.innerHTML = '<span style="padding:0 4px">Broche de prueba</span>';
  const pickBtns = (['A', 'B', 'C'] as const).map((v) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = v === 'A' ? 'A · Lacre' : v === 'B' ? 'B · Banda' : 'C · Correa';
    b.setAttribute('style', 'border:0;border-radius:8px;padding:6px 10px;font:inherit;cursor:pointer;background:#e7edff;color:#0a1a5c');
    b.addEventListener('click', (e) => { e.stopPropagation(); if (state === 'closed') { mountClasp(v); paintPick(); } });
    picker.appendChild(b); return [v, b] as const;
  });
  const paintPick = (): void => pickBtns.forEach(([v, b]) => { b.style.background = v === claspV ? '#1a42ee' : '#e7edff'; b.style.color = v === claspV ? '#fff' : '#0a1a5c'; });
  paintPick(); document.body.appendChild(picker);

  /* halo suave tras la tarjeta */
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    if (g) { const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, 'rgba(10,70,255,.20)'); gr.addColorStop(0.55, 'rgba(10,70,255,.07)'); gr.addColorStop(1, 'rgba(10,70,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.position.z = -0.09; rig.add(shadow);
  /* sombra proyectada de la tarjeta (suave, azul oscuro): da peso y separa la tarjeta del fondo */
  const dropTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    if (g) { g.shadowColor = 'rgba(6,24,110,.62)'; g.shadowBlur = 34; g.shadowOffsetX = 300; g.fillStyle = '#000'; g.fillRect(-300 + 40, 48, 176, 160); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const drop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dropTex, transparent: true, depthWrite: false, opacity: 0 }));
  drop.position.z = -0.07; rig.add(drop);

  /* ---------- estado ---------- */
  let state: State = 'closed';
  let openT = 0;
  let tween: { from: number; to: number; t0: number; dur: number } | null = null;
  let foldUntil = 0;
  let popOn = false, decoOn = false, noteOn = false;
  const live = $('#live'), hint = $('#hint');
  let hintGone = false;
  const hideHint = (): void => { if (!hintGone) { hintGone = true; hint.classList.add('off'); } };
  setTimeout(hideHint, 14000);

  const startTween = (to: number, dur: number, st: State): void => { tween = { from: openT, to, t0: performance.now(), dur: dur * K }; state = st; };
  const openCard = (): void => { if (state !== 'closed') return; hideHint(); yawT = 0; tree.setPointer(null, null, 0); if (RM) note.finish(); else note.arm(); noteOn = false; deco.hide(); scn.hide(); startTween(1, 1600, 'opening'); };
  const closeCard = (): void => {
    if (state !== 'open' && state !== 'opening') return;
    popOn = false; wish.setPointer(null, null); deco.setPointer(null, null); cv.classList.remove('pointer');
    deco.retract(); scn.leave();
    state = 'folding'; foldUntil = performance.now() + 1000 * K;
  };
  cv.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (state === 'closed') { if (sealState === 'idle') breakSeal(); else openCard(); } else closeCard(); }
    else if (e.key === 'Escape') closeCard();
  });

  /* ---------- zoom (rueda, pellizco, teclas, botones) y desplazamiento ---------- */
  const ZMIN = 0.6, ZMAX = 2;
  let zoomT = 1, zoomS = 1, panTX = 0, panTY = 0, panX = 0, panY = 0;
  const zIn = $<HTMLButtonElement>('#zoomIn'), zOut = $<HTMLButtonElement>('#zoomOut'), zReset = $<HTMLButtonElement>('#zoomReset');
  const setZoom = (z: number): void => {
    zoomT = clamp(z, ZMIN, ZMAX);
    zReset.textContent = Math.round(zoomT * 100) + '%';
    zIn.disabled = zoomT >= ZMAX - 0.001; zOut.disabled = zoomT <= ZMIN + 0.001;
    if (zoomT <= 1.05) { panTX = 0; panTY = 0; }
  };
  zIn.addEventListener('click', () => setZoom(zoomT * 1.25));
  zOut.addEventListener('click', () => setZoom(zoomT / 1.25));
  zReset.addEventListener('click', () => setZoom(1));
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') setZoom(zoomT * 1.25); else if (e.key === '-' || e.key === '_') setZoom(zoomT / 1.25); else if (e.key === '0') setZoom(1);
  });
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    setZoom(zoomT * Math.exp(-dy * (e.ctrlKey ? 0.0100 : 0.0015)));
  }, { passive: false });
  const touches = new Map<number, { x: number; y: number }>();
  let pinch0 = 0, pinchZ = 1;
  const pinchDist = (): number => { const [a, b] = [...touches.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };

  /* ---------- puntero ---------- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let yaw = 0, yawT = 0, lastDrag = -1e9, holdBack = 0, px = 0;
  let down: { x: number; y: number; moved: number } | null = null;
  let hoverTree = false;
  const setPtr = (e: PointerEvent): void => {
    const r = cv.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    px = ptr.x;
  };
  /** Punto de la portada bajo el puntero, en px de textura (o null). */
  const coverPoint = (): { x: number; y: number } | null => {
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects([treePlane, cover], false)[0];
    if (!hit || !hit.uv) return null;
    if (hit.object === cover && hit.face?.materialIndex !== 4) return null;
    return { x: hit.uv.x * TW, y: (1 - hit.uv.y) * TH };
  };
  /** ¿El puntero está sobre el sello o sobre la estrella (el broche de la primera apertura)? */
  const overClasp = (): boolean => {
    if (sealState !== 'idle') return false;
    ray.setFromCamera(ptr, camera);
    if (hitPad && ray.intersectObject(hitPad, false).length) return true;
    const p = coverPoint();
    return !!p && Math.hypot(p.x - STAR_PX.x, p.y - STAR_PX.y) < 75;
  };
  const breakSeal = (): void => {
    if (sealState !== 'idle' || state !== 'closed') return;
    hideHint(); tree.shockwave(STAR_PX.x, STAR_PX.y, 700);            // el árbol se "enciende"
    if (RM) { sealState = 'gone'; floatLayers(true); openCard(); return; }
    sealState = 'breaking'; sealT0 = performance.now(); sealOpened = false;
  };
  /** Clic en la tarjeta fuera del broche: el sello se sacude para señalar dónde pulsar. */
  const nudge = (): void => { shakeT = performance.now(); };
  /** Punto de la contraportada bajo el puntero, en px de textura (o null). */
  const backPoint = (): { x: number; y: number } | null => {
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObject(base, false)[0];
    if (!hit || !hit.uv || hit.face?.materialIndex !== 5) return null;
    return { x: hit.uv.x * TW, y: (1 - hit.uv.y) * TH };
  };
  /** Punto de la página abierta bajo el puntero: lado, coordenadas de página (px de textura) y de doble página. */
  const pagePoint = (): { side: 'L' | 'R'; px: number; py: number; x: number; y: number } | null => {
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects([cover, base], false)[0];
    if (!hit || !hit.uv) return null;
    const m = hit.face?.materialIndex;
    const px = hit.uv.x * TW, py = (1 - hit.uv.y) * TH;
    if (hit.object === cover && m === 5) return { side: 'L', px, py, x: px, y: py };
    if (hit.object === base && m === 4) return { side: 'R', px, py, x: TW + px, y: py };
    return null;
  };
  const coverInteractive = (): boolean => state === 'closed' || (state === 'opening' && openT < 0.12);

  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture(e.pointerId); setPtr(e);
    if (e.pointerType === 'touch') { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { pinch0 = pinchDist(); pinchZ = zoomT; down = null; return; } }
    down = { x: e.clientX, y: e.clientY, moved: 0 };
    cv.classList.add('grabbing');
  });
  cv.addEventListener('pointermove', (e) => {
    setPtr(e);
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) { if (pinch0 > 0) setZoom(pinchZ * (pinchDist() / pinch0)); return; }
    }
    if (coverInteractive() && Math.abs(yaw) > 1.5) { const b = backPoint(); bust.setPointer(b ? b.x : null, b ? b.y : null); if (b) holdBack = performance.now() + 2500; }
    else bust.setPointer(null, null);
    if (coverInteractive()) {
      const p = coverPoint();
      if (p) { tree.setPointer(p.x, p.y, e.timeStamp); hoverTree = tree.contains(p.x, p.y); } else { tree.setPointer(null, null, e.timeStamp); hoverTree = false; }
      hoverClasp = overClasp();
    }
    if (state === 'open' || (state === 'opening' && openT > 0.9)) {
      const p = pagePoint();
      if (p) {
        deco.setPointer(p.x, p.y);
        if (p.side === 'L') wish.setPointer(p.px, p.py); else wish.setPointer(null, null);
        if (!down) cv.classList.toggle('pointer', scn.over(p.x, p.y));
      } else { wish.setPointer(null, null); deco.setPointer(null, null); if (!down) cv.classList.remove('pointer'); }
    }
    if (down) {
      const dx = e.clientX - down.x; down.moved += Math.abs(dx) + Math.abs(e.clientY - down.y); down.x = e.clientX; down.y = e.clientY;
      if (down.moved > 6) {
        hideHint();
        if (state === 'open' && zoomT > 1.08) { const wpp = (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / innerHeight; panTX -= dx * wpp; panTY += (e.movementY || 0) * wpp; const lim = (zoomT - 1) * W * 0.9; panTX = clamp(panTX, -lim, lim); panTY = clamp(panTY, -(zoomT - 1) * H * 0.55, (zoomT - 1) * H * 0.55); }
        if (coverInteractive()) { const lim = state === 'closed' ? Math.PI : 0.75; yawT = clamp(yawT + dx * 0.0065, -lim, lim); lastDrag = performance.now(); }
      }
    } else if (coverInteractive()) {
      cv.classList.toggle('pointer', sealState === 'idle' ? hoverClasp : (hoverTree || coverPoint() !== null));
    }
  });
  cv.addEventListener('pointerup', (e) => {
    touches.delete(e.pointerId); if (touches.size < 2) pinch0 = 0;
    cv.classList.remove('grabbing'); setPtr(e);
    const was = down; down = null;
    if (!was || was.moved > 6) return;
    if (state === 'open') {
      ray.setFromCamera(ptr, camera);
      if (ray.intersectObjects([base, cover], false).length === 0) { closeCard(); return; } // clic fuera de la tarjeta
      const p = pagePoint();
      if (p && scn.tap(p.x, p.y)) return;                                                    // trineo: cae un regalo
      if (!RM) deco.kick();                                                                  // el resto: se mecen los adornos
    } else if (coverInteractive()) {
      if (Math.abs(yaw) > 1.5) return;
      const p = coverPoint();
      if (sealState === 'idle') {                                                            // primera apertura: hay que romper el sello
        if (overClasp()) breakSeal(); else if (p) { if (tree.contains(p.x, p.y)) tree.shockwave(p.x, p.y); nudge(); }
        return;
      }
      if (p) { if (tree.contains(p.x, p.y)) tree.shockwave(p.x, p.y); openCard(); }
    }
  });
  cv.addEventListener('pointerleave', () => { hoverClasp = false; bust.setPointer(null, null); wish.setPointer(null, null); deco.setPointer(null, null); tree.setPointer(null, null, 0); hoverTree = false; });
  cv.addEventListener('pointercancel', (e) => { touches.delete(e.pointerId); down = null; cv.classList.remove('grabbing'); });

  /* ---------- ajuste de pantalla ---------- */
  const fit = (w: number, h: number, aspect: number): number => {
    const tn = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return Math.max((h * 1.18) / (2 * tn), (w * 1.16) / (2 * tn * aspect));
  };
  const resize = (): void => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    snowBack.resize(); snowFront.resize();
  };
  addEventListener('resize', resize); resize();

  /* ---------- bucle ---------- */
  let last = performance.now(), lastCurl = 0;
  const frame = (now: number): void => {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = dt * 60;
    snowBack.step(now, RM ? 0 : k); snowFront.step(now, RM ? 0 : k);

    if (tween) {
      const u = clamp((now - tween.t0) / tween.dur, 0, 1);
      openT = lerp(tween.from, tween.to, easeIO(u));
      if (state === 'opening' && openT > 0.86 && !popOn) {
        popOn = true;
        live.textContent = `${CONFIG.wishText}. ${CONFIG.message} ${CONFIG.signature}`;
        hint.textContent = innerHeight > innerWidth * 1.1 ? 'Gira el móvil para ver la tarjeta más grande · toca fuera para cerrarla' : 'Toca el trineo para soltar un regalo · toca fuera para cerrar la tarjeta';
        hint.classList.remove('off'); setTimeout(() => hint.classList.add('off'), 6000);
      }
      if (u >= 1) {
        openT = tween.to; tween = null;
        if (state === 'opening') state = 'open';
        else if (state === 'closing') state = 'closed';
      }
    }
    if (state === 'folding' && ((now >= foldUntil && !deco.busy) || now >= foldUntil + 1500)) { deco.hide(); scn.hide(); composeLeft(); composeRight(); wishTex.needsUpdate = true; rightTex.needsUpdate = true; startTween(0, 1300, 'closing'); }

    /* portada */
    const ang = openT * ANG_OPEN;
    pivot.rotation.y = -ang;
    pivot.position.z = lerp(TB / 2 + TC / 2 + 0.004, TB / 2 - 0.002, smooth(openT));
    coverOuter.color.setScalar(0.82 + 0.18 * Math.max(0, Math.cos(ang)));
    coverInner.color.setScalar(0.82 + 0.18 * Math.max(0, -Math.cos(ang)));
    const s = smooth(openT);
    gut.value = s;
    sideMat.color.set(COLORS.cobalt).lerp(EDGE, smooth(Math.min(1, openT * 1.6))); coverSide.color.copy(sideMat.color);   // al abrir, el canto se ve como papel
    const curl = 0.05 * (1 - s) + 0.11 * s;                         // cerrada: las dos hojas se curvan juntas hacia quien mira
    if (Math.abs(curl - lastCurl) > 0.0008) { lastCurl = curl; bend(baseGeo, baseO, 1, curl); bend(coverGeo, coverO, 1, 0.05 * (1 - s) - 0.11 * s); }
    floatLayers(openT < 0.55);

    /* interior: mensajes (descifrado numérico), adornos que caen, suelo y trineo */
    if (openT > 0.5 && !noteOn && state !== 'folding' && state !== 'closing') { noteOn = true; if (!RM) note.play(now); }
    if (openT <= 0.5) noteOn = false;
    if (openT > 0.5 && state !== 'folding' && state !== 'closing' && !decoOn) { decoOn = true; deco.show(RM); scn.show(RM); }
    if (openT <= 0.5 && decoOn) decoOn = false;
    if (openT > 0.5) {
      deco.update(dt); scn.update(dt); wish.update(dt); note.update(now);
      if (wish.dirty || note.dirty || deco.dirtyL || scn.dirtyL) { wish.dirty = note.dirty = deco.dirtyL = scn.dirtyL = false; composeLeft(); wishTex.needsUpdate = true; }
      if (deco.dirtyR || scn.dirtyR) { deco.dirtyR = scn.dirtyR = false; composeRight(); rightTex.needsUpdate = true; }
    }

    /* sello y estrella: llamada a la acción de la primera apertura */
    if (sealState !== 'gone' && openT < 0.55) {
      const tt = now / 1000;
      if (sealState === 'idle' && clasp) {
        const pulse = RM ? 0 : Math.sin(tt * 3.2), hv = hoverClasp ? 1 : 0, since = now - shakeT;
        sealScale += (1 + 0.025 * pulse + 0.07 * hv - sealScale) * Math.min(1, dt * 12);
        clasp.group.scale.setScalar(sealScale); clasp.group.position.set(W, since < 700 ? Math.sin(since / 45) * 0.035 * (1 - since / 700) : 0, CURL0 * (1 - s));
        (clasp.halo.material as THREE.MeshBasicMaterial).opacity = 0.1 + (RM ? 0.08 : 0.2 * (0.5 + 0.5 * Math.sin(tt * 3.2))) + 0.22 * hv;
        (starGlow.material as THREE.MeshBasicMaterial).opacity = 0.22 + (RM ? 0 : 0.3 * (0.5 + 0.5 * Math.sin(tt * 3.2))) + 0.25 * hv;
      } else if (clasp) {
        const u = clamp((now - sealT0) / 700, 0, 1);
        if (!sealOpened && now - sealT0 > 380) { sealOpened = true; openCard(); }
        clasp.group.position.set(W + 0.25 * u, -0.9 * u * u + 0.08 * u, CURL0 * (1 - s)); clasp.group.rotation.z = -0.8 * u;
        clasp.mats.forEach((m) => { m.opacity = 1 - u; });
        (clasp.halo.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - u);
        (starGlow.material as THREE.MeshBasicMaterial).opacity = Math.min(1, 0.6 + 1.2 * u) * (1 - u * u);
        if (u >= 1) { sealState = 'gone'; floatLayers(openT < 0.55); }
      }
    }

    /* lomo redondeado: se funde al abrir */
    spine.visible = s < 0.97; spine.scale.set(0.034 * (1 - s), 1, 0.032 * (1 - s));

    /* árbol de dígitos */
    if (openT < 0.5) { tree.update(dt, now); paintCover(now); }

    /* giro y parallax: de frente al abrir */
    if (now > holdBack && now - lastDrag > 2200) yawT *= Math.pow(0.965, k);
    if (Math.abs(yawT) < 0.002) yawT = 0;
    yaw += (yawT - yaw) * Math.min(1, dt * 9);
    const idle = RM ? 0 : Math.sin(now / 2400);
    rig.rotation.y = yaw + REST_Y * (1 - s) + px * (0.16 - 0.04 * (1 - s)) + idle * (0.12 * (1 - s) + 0.014 * s);
    if (Math.abs(yaw) > 1.2 && state === 'closed') { bust.setTilt(ptr.x, -ptr.y * 0.6); if (bust.update()) paintBack(); }
    const ry = Math.sin(rig.rotation.y);                          // el brillo satinado se desliza al girar la tarjeta
    sheenU.front.set(0.3 + ry * 0.75 - px * 0.05, 0.72 - rig.rotation.x * 0.5);
    sheenU.back.set(0.3 - ry * 0.75 + px * 0.05, 0.72);
    rig.rotation.x = REST_X * (1 - s) - ptr.y * 0.07 + (RM ? 0 : Math.cos(now / 3100) * 0.015 * (1 - s));
    cardG.rotation.y = -((Math.PI - ANG_OPEN) / 2) * s;           // la V queda simétrica: el lomo es el vértice
    cardG.position.x = lerp(-W / 2, 0, s);
    cardG.position.y = lerp(0, 0.16, s);
    shadow.scale.set(lerp(W * 1.55, W * 2.7, s), lerp(H * 1.2, H * 1.3, s), 1);
    shadow.position.y = lerp(-0.08, 0.0, s);
    drop.material.opacity = Math.max(s, 0.85 * (1 - s)); drop.scale.set(lerp(W * 1.46, W * 2.81, s), H * 1.6, 1); drop.position.set(lerp(0.1, 0.12, s) - ry * 0.06 * (1 - s), -0.2 - ry * 0.05 * s, -0.07);

    /* cámara siempre de frente */
    const aspect = camera.aspect;
    zoomS += (zoomT - zoomS) * Math.min(1, dt * 9); panX += (panTX - panX) * Math.min(1, dt * 9); panY += (panTY - panY) * Math.min(1, dt * 9);
    if (state !== 'open' && zoomT <= 1.05) { panX *= 0.9; panY *= 0.9; }
    const dist = lerp(fit(W * 1.05, H * 1.14, aspect), fit(W * 2.1, H * 1.26, aspect), s) / zoomS;
    const pitch = 0.2 * s;                                          // vista elevada en 3/4 cuando está abierta
    camera.position.set(panX, lerp(0.1, 0, s) + panY + dist * Math.sin(pitch), dist * Math.cos(pitch));
    camera.lookAt(panX, lerp(0, -0.04, s) + panY, 0);

    renderer.render(scene, camera);
  };
  requestAnimationFrame(frame);

  if (location.hash === '#debug') (window as unknown as Record<string, unknown>)['__carta'] = { tree, wish, note, deco, scn, state: () => state, openCard, closeCard, zoom: () => zoomT, find: (dx: number, dy: number) => { let best: { x: number; y: number; d: number } | null = null; for (let sy = 0; sy < innerHeight; sy += 3) for (let sx = 0; sx < innerWidth; sx += 3) { ptr.set((sx / innerWidth) * 2 - 1, -(sy / innerHeight) * 2 + 1); const q = pagePoint(); if (!q) continue; const d = Math.hypot(q.x - dx, q.y - dy); if (!best || d < best.d) best = { x: sx, y: sy, d }; } return best; } };
}

boot().catch((err) => { console.error(err); const f = document.getElementById('fallback'); if (f) f.style.display = 'flex'; });
