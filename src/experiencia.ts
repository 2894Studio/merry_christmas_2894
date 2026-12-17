import { CONFIG, FONT_FAMILY, PAGE } from './config';
import { Snow } from './snow';
import { DigitTree } from './digitTree';
import { HangingDecor, DW } from './decor';
import { Scene, SH, groundY } from './scene';
import { glowCanvas } from './clasp';

/* Experiencia a pantalla completa (sin scroll ni tarjeta): fondo cobalt, árbol de dígitos en el centro, nieve,
   guirnaldas colgando del borde superior y, abajo, el trineo con los renos sobre la montaña de dígitos. */

const { texW: TW, texH: TH } = PAGE;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends HTMLElement>(sel: string): T => { const el = document.querySelector<T>(sel); if (!el) throw new Error('Falta ' + sel); return el; };
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const OY = TH - SH;                              // la franja del suelo cubre y ∈ [OY, TH] de la página
const TREE_TOP = 232, TREE_BASE = 1196;          // extremos del árbol (estrella y tronco) en px de página
const MIN_W = 1100;                              // ancho mínimo (px CSS) al que se muestran los canvases de 2048

async function boot(): Promise<void> {
  try {
    await Promise.race([
      Promise.all(['400 40px "DM Sans"', '700 40px "DM Sans"'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500))
    ]);
  } catch { /* fuentes de reserva */ }

  /* ---------------- nieve (misma que la portada) ---------------- */
  const snowBack = new Snow($('#snowBack'), { count: 632, speedMin: 0.3, speedMax: 1.0, wind: -0.25, windVariation: 0, sizeMin: 1.9, sizeMax: 2.7, opacityMin: 28, opacityMax: 90, color: '#ffffff', swayScale: 0.5 });
  const snowFront = new Snow($('#snowFront'), { count: 34, speedMin: 0.45, speedMax: 1.2, wind: -0.3, windVariation: 0, sizeMin: 2.8, sizeMax: 4.6, opacityMin: 22, opacityMax: 58, color: '#ffffff', swayScale: 0.6 });

  /* ---------------- árbol ---------------- */
  const S = 1.5;
  const treeCv = $<HTMLCanvasElement>('#treeCv');
  treeCv.width = Math.round(TW * S); treeCv.height = Math.round(TH * S);
  const tg = treeCv.getContext('2d') as CanvasRenderingContext2D;
  const tree = new DigitTree({ digits: CONFIG.digits, width: TW, height: TH, fontFamily: FONT_FAMILY, reduced: RM });
  tree.build();
  const glow = glowCanvas();
  let lastTree = 0;
  const paintTree = (now: number, force = false): void => {
    if (!force && now - lastTree < (tree.active ? 0 : 33)) return;
    lastTree = now;
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalAlpha = 1; tg.globalCompositeOperation = 'source-over';
    tg.clearRect(0, 0, treeCv.width, treeCv.height);
    tree.draw(tg, now / 1000, S);
    const g = RM ? 0.6 : 0.62 + 0.14 * Math.sin(now / 520), sz = 290 * S;
    tg.globalCompositeOperation = 'lighter'; tg.globalAlpha = g;
    tg.drawImage(glow, 512 * S - sz / 2, 292 * S - sz / 2, sz, sz);
    tg.globalCompositeOperation = 'source-over'; tg.globalAlpha = 1;
  };
  paintTree(0, true);

  /* ---------------- guirnaldas (arriba) y trineo (abajo) ---------------- */
  const deco = new HangingDecor();
  const scn = new Scene();
  const decoBox = $('#decoBox'), sceneBox = $('#sceneBox');
  decoBox.appendChild(deco.canvas); sceneBox.appendChild(scn.canvas);
  const brand = $('#brand'), tabs = $('#tabs');

  const lay = { vw: 0, vh: 0, wd: 0, k: 1, tx: 0, ty: 0, ss: 1 };   // k: escala del árbol; ss: escala de los canvases de 2048
  let skipKey = '';
  const resize = (): void => {
    const vw = innerWidth, vh = innerHeight;
    lay.vw = vw; lay.vh = vh;
    const wd = Math.max(vw, MIN_W), ss = wd / DW;
    lay.wd = wd; lay.ss = ss;
    // montaña/trineo pegados abajo y guirnaldas pegadas arriba, centrados (en pantallas estrechas se recortan los lados)
    scn.canvas.style.width = wd + 'px'; scn.canvas.style.height = SH * ss + 'px';
    sceneBox.style.height = SH * ss + 'px';
    deco.canvas.style.width = wd + 'px'; deco.canvas.style.height = 520 * ss + 'px';
    decoBox.style.height = 520 * ss + 'px';
    document.documentElement.style.setProperty('--ss', ss + 'px');
    // árbol: entre una franja libre arriba (guirnaldas, logo) y la cresta de la montaña, con el tronco tapado por ella
    const ridge = vh - (SH - (groundY(TW) - OY)) * ss;
    const baseY = ridge + 10 * ss, topSafe = Math.max(vh * 0.2, 130 * Math.min(1, ss + 0.2));
    const k = Math.max(0.2, Math.min((baseY - topSafe) / (TREE_BASE - TREE_TOP), (vw * 0.96) / 780));
    lay.k = k; lay.tx = (vw - TW * k) / 2; lay.ty = baseY - TREE_BASE * k;
    treeCv.style.width = TW * k + 'px'; treeCv.style.height = TH * k + 'px';
    treeCv.style.left = lay.tx + 'px'; treeCv.style.top = lay.ty + 'px';
    // las guirnaldas no cuelgan sobre el logo ni las pestañas y no llegan a la estrella del árbol
    const starY = lay.ty + 250 * k;
    const cap = clamp((starY - 6) / ss, 70, 262);
    deco.limit(cap, cap);
    const off = (vw - wd) / 2, pad = 34;
    const zones = (vw >= 760 ? [brand, tabs] : [brand]).map((el) => el.getBoundingClientRect());   // en móvil las pestañas quedan por delante de las guirnaldas
    const hit = (ax: number): boolean => { const x = off + ax * ss; return zones.some((r) => x > r.left - pad && x < r.right + pad); };
    const key = zones.map((r) => `${Math.round(r.left)}-${Math.round(r.right)}`).join('|') + `@${Math.round(wd)}`;
    if (key !== skipKey) { skipKey = key; if (deco.skipWhere(hit) && live) deco.show(RM); }
    snowBack.resize(); snowFront.resize();
  };

  /* ---------------- punteros: un solo enrutado a pantalla completa ---------------- */
  const treePt = (e: PointerEvent): { x: number; y: number } => ({ x: (e.clientX - lay.tx) / lay.k, y: (e.clientY - lay.ty) / lay.k });
  const scnPt = (e: PointerEvent): { x: number; y: number } => ({ x: (e.clientX - (lay.vw - lay.wd) / 2) / lay.ss, y: (e.clientY - (lay.vh - SH * lay.ss)) / lay.ss + OY });
  const decoPt = (e: PointerEvent): { x: number; y: number } => ({ x: (e.clientX - (lay.vw - lay.wd) / 2) / lay.ss, y: e.clientY / lay.ss });
  addEventListener('pointermove', (e) => {
    const t = treePt(e), s = scnPt(e);
    const overTree = tree.contains(t.x, t.y), overSleigh = scn.over(s.x, s.y);
    tree.setPointer(t.x, t.y, e.timeStamp);
    const d = decoPt(e); deco.setPointer(d.x, d.y);
    document.body.classList.toggle('pointer', overTree || overSleigh);
  });
  document.documentElement.addEventListener('pointerleave', () => { tree.setPointer(null, null, 0); deco.setPointer(null, null); document.body.classList.remove('pointer'); });
  addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('a')) return;
    const s = scnPt(e); if (scn.tap(s.x, s.y)) return;                     // trineo: cae un regalo
    const t = treePt(e); if (tree.contains(t.x, t.y)) tree.shockwave(t.x, t.y, 520);
    if (!RM) deco.kick();                                                   // el resto: se mecen los adornos
    const d = decoPt(e); deco.setPointer(d.x, d.y);
  });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') { tree.setPointer(null, null, 0); deco.setPointer(null, null); } });

  /* ---------------- bucle ---------------- */
  let live = false, prev = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    snowBack.step(now, RM ? 0 : 1); snowFront.step(now, RM ? 0 : 1);
    if (!RM) tree.update(dt, now);
    paintTree(now);
    deco.update(dt);
    scn.update(dt);
    requestAnimationFrame(frame);
  };

  addEventListener('resize', resize);
  resize();
  deco.show(RM); scn.show(RM); live = true;
  requestAnimationFrame(frame);

  if (location.hash === '#debug') (window as unknown as Record<string, unknown>)['__exp'] = { tree, deco, scn, lay };
}

boot().catch((e) => { console.error(e); });
