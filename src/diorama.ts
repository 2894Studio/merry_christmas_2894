import { CONFIG, FONT_FAMILY, PAGE } from './config';
import { Snow } from './snow';
import { DigitTree } from './digitTree';
import { HangingDecor, DW } from './decor';
import { Scene, SH, ORBIT, setFlatGround, groundY } from './scene';
import { glowCanvas } from './clasp';
import { BackBust } from './bust';
import { buildSprites } from './digits';

/* Diorama 3D a pantalla completa: toda la escena gira 360° al arrastrar (ratón o dedo, con inercia).
   El árbol es un volumen (cara delantera y trasera), el suelo es una isla redonda de dígitos, el trineo con los renos
   da vueltas alrededor del árbol y, por detrás, aparece el busto de 2894_ con el correo.
   Versión A: isla redonda con el convoy en órbita. Versión B (modo plano, `__FLAT__`): sin isla; el árbol gira sobre la montaña de
   dígitos y el trineo recorre la montaña como en la experiencia. En las dos, logo, pestañas, nieve y guirnaldas fijos. */

declare const __FLAT__: boolean | undefined;
const FLAT = typeof __FLAT__ !== 'undefined' && __FLAT__;

const { texW: TW, texH: TH } = PAGE;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends HTMLElement>(sel: string): T => { const el = document.querySelector<T>(sel); if (!el) throw new Error('Falta ' + sel); return el; };
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number): number => { const q = clamp((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
const TREE_TOP = 232, TREE_BASE = 1196;     // extremos del árbol (estrella y base) en px de página
const MIN_W = 1100;                         // ancho mínimo al que se muestran las guirnaldas (canvas de 2048)
const TILT = 0.2;                           // inclinación de la isla vista desde arriba (alto/ancho de la elipse)
const TAU = Math.PI * 2;
const OY = TH - SH;                         // modo plano: la franja de la montaña cubre y ∈ [OY, TH] de la página
const DIG = Array.from(CONFIG.digits);
const SW = 10;                              // ancho de las rebanadas con que se curva la tira del convoy
const MAIL = 'hey@2894studio.com';

interface Gift { phi: number; R: number; h: number; vh: number; rot: number; vr: number; design: number; age: number; bounces: number; rest: boolean }

async function boot(): Promise<void> {
  try {
    await Promise.race([
      Promise.all(['400 40px "DM Sans"', '700 40px "DM Sans"'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500))
    ]);
  } catch { /* fuentes de reserva */ }

  const snowBack = new Snow($('#snowBack'), { count: 632, speedMin: 0.3, speedMax: 1.0, wind: -0.25, windVariation: 0, sizeMin: 1.9, sizeMax: 2.7, opacityMin: 28, opacityMax: 90, color: '#ffffff', swayScale: 0.5 });
  const snowFront = new Snow($('#snowFront'), { count: 34, speedMin: 0.45, speedMax: 1.2, wind: -0.3, windVariation: 0, sizeMin: 2.8, sizeMax: 4.6, opacityMin: 22, opacityMax: 58, color: '#ffffff', swayScale: 0.6 });

  /* ---------------- árbol (volumen) ---------------- */
  const treeCv = $<HTMLCanvasElement>('#treeCv');
  const tg = treeCv.getContext('2d') as CanvasRenderingContext2D;
  const tree = new DigitTree({ digits: CONFIG.digits, width: TW, height: TH, fontFamily: FONT_FAMILY, reduced: RM, volume: true });
  tree.build();
  const glow = glowCanvas();
  let TS = 1;                                  // resolución del canvas del árbol respecto a la textura lógica
  let lastTree = -1, lastSpin = NaN;
  const paintTree = (now: number, force = false): void => {
    if (!force && !tree.active && tree.spin === lastSpin && now - lastTree < 33) return;
    lastTree = now; lastSpin = tree.spin;
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalAlpha = 1; tg.globalCompositeOperation = 'source-over';
    tg.clearRect(0, 0, treeCv.width, treeCv.height);
    tree.draw(tg, now / 1000, TS);
    const g = (RM ? 0.6 : 0.62 + 0.14 * Math.sin(now / 520)) * tree.alphaMul, sz = 290 * TS;
    tg.globalCompositeOperation = 'lighter'; tg.globalAlpha = g;
    tg.drawImage(glow, 512 * TS - sz / 2, 292 * TS - sz / 2, sz, sz);
    tg.globalCompositeOperation = 'source-over'; tg.globalAlpha = 1;
  };

  /* ---------------- escena: convoy en órbita, guirnaldas, busto ---------------- */
  if (!FLAT) setFlatGround(true);
  const scn = new Scene(!FLAT);
  const deco = new HangingDecor();
  const decoBox = $('#decoBox'), sceneBox = $('#sceneBox');
  decoBox.appendChild(deco.canvas);
  if (FLAT) { sceneBox.appendChild(scn.canvas); document.body.classList.add('flat'); }
  const bust = new BackBust(0, 0, 1000, 0.85);
  bust.init().catch(() => { /* sin busto */ });
  const dig = buildSprites(DIG);                // sprites de dígitos para la isla
  const brand = $('#brand'), tabs = $('#tabs'), thanks = $('#thanks'), mail = $<HTMLAnchorElement>('#mail'), hint = $('#hint'), bustLink = $<HTMLAnchorElement>('#bustLink');
  const worldCv = $<HTMLCanvasElement>('#worldCv'), frontCv = $<HTMLCanvasElement>('#frontCv');
  const wg = worldCv.getContext('2d') as CanvasRenderingContext2D, fg = frontCv.getContext('2d') as CanvasRenderingContext2D;

  /* isla: puntos en espiral áurea (reparto uniforme), cada uno con un dígito y un tono fijos */
  const PTS: { r: number; th: number; d: number; tone: number; sz: number }[] = [];
  {
    const N = 3200;
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, h = Math.sin(i * 12.9898) * 43758.5453, hh = h - Math.floor(h);
      const j1 = Math.sin(i * 78.233) * 12345.6789, j2 = Math.sin(i * 39.346) * 9876.5432;
      const ja = j1 - Math.floor(j1) - 0.5, jb = j2 - Math.floor(j2) - 0.5;
      PTS.push({ r: Math.min(1, Math.sqrt(u) + jb * 0.03), th: i * 2.399963 + ja * 0.9 / Math.max(3, Math.sqrt(i)) * 3, d: Math.floor(hh * 10) % DIG.length, tone: hh < 0.62 ? 2 : hh < 0.9 ? 0 : 1, sz: 0.85 + ((hh * 7) % 1) * 0.35 });
    }
  }

  const lay = { vw: 0, vh: 0, dpr: 1, k: 1, tx: 0, ty: 0, cx: 0, cy: 0, rx: 0, ry: 0, rim: 10, Ro: 0, kc: 0.3, ss: 1, wd: 0, th: 64, bustH: 0, bustCy: 0 };
  let zones: DOMRect[] = [];
  let skipKey = '';
  const resize = (): void => {
    const vw = innerWidth, vh = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    Object.assign(lay, { vw, vh, dpr });
    const wd = Math.max(vw, MIN_W), ss = wd / DW;
    lay.wd = ss * DW; lay.ss = ss;
    const th = clamp(vh * 0.085, 48, 74); lay.th = th;
    document.documentElement.style.setProperty('--th', th + 'px');
    document.documentElement.style.setProperty('--ss', ss + 'px');
    const topSafe = Math.max(vh * 0.2, 130 * Math.min(1, ss + 0.2));
    let k = 0.3, baseY = 0, bustBottom = 0;
    if (FLAT) {
      // montaña pegada abajo; el árbol se planta en su cresta (el tronco queda tapado por ella)
      scn.canvas.style.width = lay.wd + 'px'; scn.canvas.style.height = SH * ss + 'px'; sceneBox.style.height = SH * ss + 'px';
      const ridge = vh - (SH - (groundY(TW) - OY)) * ss;
      baseY = ridge + 10 * ss;
      k = Math.max(0.2, Math.min((baseY - topSafe) / (TREE_BASE - TREE_TOP), (vw * 0.96) / 780));
      lay.cy = baseY; lay.rx = lay.ry = 0; lay.Ro = 0;
      bustBottom = ridge + 6 * ss;
    } else {
      // isla y árbol: el árbol manda en el tamaño, la isla se ajusta a él
      let rx = vw * 0.36;
      for (let it = 0; it < 3; it++) {
        const ry = rx * TILT, rim = clamp(rx * 0.035, 7, 20);
        lay.cy = vh - th - ry - rim - 6;
        baseY = lay.cy + 3;
        k = Math.max(0.2, Math.min((baseY - topSafe) / (TREE_BASE - TREE_TOP), (vw * 0.8) / 780));
        rx = clamp(380 * k * 2.3, 120, vw * 0.47);
      }
      lay.rx = rx; lay.ry = rx * TILT; lay.rim = clamp(rx * 0.035, 7, 20);
      lay.Ro = rx * 0.76; lay.kc = clamp(Ro1(lay.Ro), 0.1, 0.6);
      bustBottom = lay.cy - lay.ry * 0.55;
    }
    lay.cx = vw / 2; lay.k = k;
    lay.tx = (vw - TW * k) / 2; lay.ty = baseY - TREE_BASE * k;
    TS = clamp(k * dpr * 1.1, 0.55, 1.5);
    treeCv.width = Math.round(TW * TS); treeCv.height = Math.round(TH * TS);
    treeCv.style.width = TW * k + 'px'; treeCv.style.height = TH * k + 'px';
    treeCv.style.left = lay.tx + 'px'; treeCv.style.top = lay.ty + 'px';
    for (const c of [worldCv, frontCv]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); }
    // busto: de pie sobre el horizonte, detrás del árbol
    const bottom = bustBottom;
    lay.bustH = Math.min(bottom - Math.max(vh * 0.2, 120), vw * 0.9);
    lay.bustCy = bottom - lay.bustH / 2;
    // guirnaldas
    decoBox.style.height = 520 * ss + 'px';
    deco.canvas.style.width = lay.wd + 'px'; deco.canvas.style.height = 520 * ss + 'px';
    const starY = lay.ty + 250 * k;
    const cap = clamp((starY - 6) / ss, 70, 262);
    deco.limit(cap, cap);
    const off = (vw - lay.wd) / 2, pad = 34;
    zones = (vw >= 760 ? [brand, tabs] : [brand]).map((el) => el.getBoundingClientRect());
    const hit = (ax: number): boolean => { const x = off + ax * ss; return zones.some((r) => x > r.left - pad && x < r.right + pad); };
    const key = zones.map((r) => `${Math.round(r.left)}-${Math.round(r.right)}`).join('|') + `@${Math.round(lay.wd)}`;
    if (key !== skipKey) { skipKey = key; if (deco.skipWhere(hit) && live) deco.show(RM); }
    snowBack.resize(); snowFront.resize();
    paintTree(performance.now(), true);
  };
  // escala del convoy: unos 0,18 de la circunferencia de la órbita
  const Ro1 = (Ro: number): number => 0.0015 * Ro;

  /* ---------------- geometría del anillo ---------------- */
  /** Punto del anillo de radio R al ángulo a (a=0: hacia el espectador). c>0: lado cercano. */
  const ring = (a: number, R: number): { x: number; y: number; c: number; sc: number } => {
    const c = Math.cos(a);
    return { x: lay.cx + R * Math.sin(a), y: lay.cy + R * TILT * c, c, sc: 1 + 0.2 * c };
  };

  /* ---------------- estado ---------------- */
  let rot = 0, rotV = 0, psi = RM ? 0.7 : 0;     // giro de la escena (rad), su velocidad y el ángulo de órbita del convoy
  let gifts: Gift[] = [], dropped = 0;
  let drag: { id: number; x0: number; y0: number; lx: number; lt: number; moved: boolean; hitSleigh: boolean } | null = null;
  let touched = false;
  const ptr = { x: 0, y: 0, on: false };
  const XC = ORBIT.lead - 385;                    // centro de la tira del convoy
  const stripAngle = (x: number): number => psi + ((x - XC) * lay.kc) / lay.Ro + rot;

  /** Posición en pantalla de un punto de la tira del convoy. El convoy se comporta como un recortable: sigue la órbita por su centro,
   *  se acorta al ir de lado y "da la vuelta" (se gira como una carta) al cruzar los extremos de la elipse. */
  const convoyPt = (xs: number): { x: number; y: number; sc: number; c: number; m: number; fx: number } => {
    const pc = ring(stripAngle(XC), lay.Ro), pi = ring(stripAngle(xs), lay.Ro);
    const m = clamp(pc.c / 0.3, -1, 1), fx = 0.55 + 0.45 * Math.abs(pc.c);
    return { x: pc.x + (xs - XC) * lay.kc * pc.sc * fx * m, y: pi.y, sc: lay.kc * pi.sc, c: pc.c, m, fx };
  };

  /** Modo plano: punto de pantalla → coordenadas de doble página de la montaña. */
  const scnPt = (x: number, y: number): { x: number; y: number } => ({ x: (x - (lay.vw - lay.wd) / 2) / lay.ss, y: (y - (lay.vh - SH * lay.ss)) / lay.ss + OY });
  /** ¿Cae el punto sobre el trineo? */
  const sleighAt = (x: number, y: number): boolean => {
    if (FLAT) { const s = scnPt(x, y); return scn.over(s.x, s.y); }
    const q = convoyPt(ORBIT.lead + ORBIT.sleigh);
    const w = 206 * q.sc * q.fx * Math.max(0.45, Math.abs(q.m)) * 1.1, h = 257 * q.sc * 1.1;
    return x >= q.x - w && x <= q.x + w && y >= q.y - h && y <= q.y + 14 * lay.kc;
  };
  const dropGift = (): void => {
    const q = convoyPt(ORBIT.lead + ORBIT.sleigh);
    const R = Math.hypot(q.x - lay.cx, (q.y - lay.cy) / TILT), a = Math.atan2(q.x - lay.cx, (q.y - lay.cy) / TILT);
    const g: Gift = { phi: a - rot, R, h: 110 * q.sc, vh: RM ? 0 : 430 * lay.kc, rot: (Math.random() - 0.5) * 0.8, vr: (Math.random() - 0.5) * 8, design: Math.floor(Math.random() * 3), age: 0, bounces: 0, rest: false };
    if (RM) { g.h = 0; g.rest = true; g.vr = 0; }
    gifts.push(g); if (gifts.length > 6) gifts.shift();
    dropped++;
  };

  /* ---------------- punteros ---------------- */
  const rpp = (): number => 7.4 / Math.max(innerWidth, 700);          // radianes por píxel arrastrado
  const treePt = (x: number, y: number): { x: number; y: number } => ({ x: (x - lay.tx) / lay.k, y: (y - lay.ty) / lay.k });
  const decoPt = (x: number, y: number): { x: number; y: number } => ({ x: (x - (lay.vw - lay.wd) / 2) / lay.ss, y: y / lay.ss });
  const bustV = (): number => smooth(0.12, 0.8, -Math.cos(rot));
  const overBust = (x: number, y: number): boolean => {
    const v = bustV(); if (v < 0.5) return false;
    const bx = lay.cx + lay.vw * 0.34 * Math.sin(rot), w = lay.bustH * 0.494 * Math.max(0.2, -Math.cos(rot)) * 0.5;
    return Math.abs(x - bx) < w && Math.abs(y - lay.bustCy) < lay.bustH * 0.5;
  };
  const setCursor = (x: number, y: number): void => {
    document.body.classList.toggle('pointer', sleighAt(x, y) || overBust(x, y));
  };
  addEventListener('pointermove', (e) => {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true;
    if (drag && e.pointerId === drag.id) {
      const dxs = e.clientX - drag.lx, now = e.timeStamp;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 7) { drag.moved = true; document.body.classList.add('grabbing'); tree.setPointer(null, null, 0); deco.setPointer(null, null); }
      if (drag.moved) {
        const dt = Math.max(0.004, (now - drag.lt) / 1000), d = dxs * rpp();
        rot += d; rotV += (clamp(d / dt, -7, 7) - rotV) * 0.45;
        touched = true; hint.classList.add('off');
      }
      drag.lx = e.clientX; drag.lt = now;
      return;
    }
    const t = treePt(e.clientX, e.clientY);
    tree.setPointer(t.x, t.y, e.timeStamp);
    const d = decoPt(e.clientX, e.clientY); deco.setPointer(d.x, d.y);
    setCursor(e.clientX, e.clientY);
  });
  document.documentElement.addEventListener('pointerleave', () => { ptr.on = false; tree.setPointer(null, null, 0); deco.setPointer(null, null); document.body.classList.remove('pointer'); });
  addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('a')) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, lt: e.timeStamp, moved: false, hitSleigh: sleighAt(e.clientX, e.clientY) };
    rotV = 0;
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true;
  });
  const end = (e: PointerEvent): void => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; document.body.classList.remove('grabbing');
    if (d.moved) { if (e.timeStamp - d.lt > 160) rotV = 0; return; }
    // pulsación (sin arrastre)
    if (d.hitSleigh) { if (FLAT) { const s = scnPt(d.x0, d.y0); scn.tap(s.x, s.y); dropped = scn.dropped; } else dropGift(); return; }
    if (overBust(e.clientX, e.clientY)) { bustLink.click(); return; }
    const t = treePt(e.clientX, e.clientY);
    if (tree.contains(t.x, t.y)) tree.shockwave(t.x, t.y, 520);
    if (!RM) deco.kick();
    if (e.pointerType === 'touch') { tree.setPointer(null, null, 0); deco.setPointer(null, null); }
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) { drag = null; document.body.classList.remove('grabbing'); } });
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { rotV -= 1.6; touched = true; hint.classList.add('off'); }
    else if (e.key === 'ArrowRight') { rotV += 1.6; touched = true; hint.classList.add('off'); }
  });

  /* ---------------- dibujo ---------------- */
  const drawPlate = (g: CanvasRenderingContext2D): void => {
    const { cx, cy, rx, ry, rim } = lay;
    // canto de la isla
    g.fillStyle = '#05268F'; g.beginPath(); g.ellipse(cx, cy + rim, rx, ry, 0, 0, TAU); g.fill();
    g.fillRect(cx - rx, cy, rx * 2, rim);
    const cg = g.createLinearGradient(0, cy, 0, cy + rim + ry); cg.addColorStop(0, 'rgba(255,255,255,0.0)'); cg.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = cg; g.beginPath(); g.ellipse(cx, cy + rim, rx, ry, 0, 0, Math.PI); g.lineTo(cx - rx, cy); g.fill();
    // cara superior
    const tg2 = g.createRadialGradient(cx - rx * 0.2, cy - ry * 0.3, 0, cx, cy, rx);
    tg2.addColorStop(0, '#1243E8'); tg2.addColorStop(0.65, '#0732C8'); tg2.addColorStop(1, '#0629A8');
    g.fillStyle = tg2; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(190,215,255,0.55)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(cx, cy, rx - 0.7, ry - 0.7, 0, 0, TAU); g.stroke();
    // dígitos sobre la nieve (giran con la escena)
    const sp = Math.max(9.5, rx / 36), base = sp * 0.95;
    for (const p of PTS) {
      const a = p.th + rot, r = p.r * rx * 0.97, c = Math.cos(a);
      const x = cx + r * Math.sin(a), y = cy + r * TILT * c;
      const s = base * p.sz * (1 + 0.13 * c * p.r);
      g.globalAlpha = 0.9;
      g.drawImage(dig[p.d * 3 + p.tone] as HTMLCanvasElement, x - s / 2, y - s * 0.3, s, s * 0.6);
    }
    g.globalAlpha = 1;
  };

  /** Convoy sobre la órbita: la tira se corta en rebanadas. near=true: lado cercano (delante del árbol). */
  const drawConvoy = (g: CanvasRenderingContext2D, near: boolean): void => {
    const dpr = lay.dpr, src = scn.canvas;
    const pc = ring(stripAngle(XC), lay.Ro);
    if ((pc.c > 0) !== near) return;
    for (let sx = ORBIT.x0; sx < ORBIT.x1; sx += SW) {
      const q = convoyPt(sx + SW / 2);
      const sw = SW * q.sc * q.fx * Math.abs(q.m), w = sw * 1.08 + 0.9, h = SH * q.sc;
      g.setTransform(q.m < 0 ? -dpr : dpr, 0, 0, dpr, q.x * dpr, 0);
      g.drawImage(src, sx, 0, SW, SH, -w / 2, q.y - ORBIT.floor * q.sc, w, h);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const drawGifts = (g: CanvasRenderingContext2D, near: boolean): void => {
    for (const k of gifts) {
      const p = ring(k.phi + rot, k.R);
      if ((p.c > 0) !== near) continue;
      const a = k.age > 6.8 ? clamp(1 - (k.age - 6.8) / 1.5, 0, 1) : 1;
      g.save(); g.globalAlpha = a; g.translate(p.x, p.y - k.h - 8 * lay.kc * p.sc); g.rotate(k.rot);
      scn.drawGift(g, k.design, lay.kc * p.sc * 1.6);
      g.restore();
    }
  };

  const drawBust = (g: CanvasRenderingContext2D, now: number): void => {
    const v = bustV();
    bust.alphaMul = v;
    if (v < 0.01 || !bust.ready) return;
    bust.setTilt(ptr.on ? clamp((ptr.x - lay.cx) / (lay.vw / 2), -1, 1) : 0, ptr.on ? clamp((ptr.y - lay.vh / 2) / (lay.vh / 2), -1, 1) : 0);
    bust.update(now);
    const sxb = Math.max(0.2, -Math.cos(rot)), f = lay.bustH / (1000 / 0.494);
    const bx = lay.cx + lay.vw * 0.34 * Math.sin(rot);
    g.setTransform(lay.dpr * f * sxb, 0, 0, lay.dpr * f, bx * lay.dpr, lay.bustCy * lay.dpr);
    bust.draw(g);
    g.setTransform(lay.dpr, 0, 0, lay.dpr, 0, 0);
  };

  /* ---------------- bucle ---------------- */
  let live = false, prev = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    snowBack.step(now, RM ? 0 : 1); snowFront.step(now, RM ? 0 : 1);
    // giro: inercia tras soltar
    if (!drag || !drag.moved) {
      rot += rotV * dt; rotV *= Math.exp(-2.4 * dt);
      if (Math.abs(rotV) < 0.004) rotV = 0;
    }
    if (rot > 50 || rot < -50) rot -= Math.round(rot / TAU) * TAU;
    tree.spin = rot;
    const v = bustV();
    tree.alphaMul = 1 - 0.68 * v * (1 - smooth(0.3, 0.75, Math.abs(Math.sin(rot))));
    if (!RM) tree.update(dt, now);
    paintTree(now, rotV !== 0 || (drag?.moved ?? false));
    scn.update(dt);
    if (!RM && !FLAT) psi += (scn.speed * lay.kc) / lay.Ro * dt;
    // regalos
    for (const k of gifts) {
      k.age += dt;
      if (k.rest) continue;
      k.vh -= 1800 * lay.kc * dt; k.h += k.vh * dt; k.rot += k.vr * dt;
      if (k.h <= 0) {
        k.h = 0;
        if (k.vh < -160 * lay.kc && k.bounces < 3) { k.vh *= -0.38; k.vr *= 0.5; k.bounces++; }
        else { k.vh = 0; k.vr = 0; k.rest = true; k.rot = Math.round(k.rot / (Math.PI / 2)) * 0.12; }
      }
    }
    gifts = gifts.filter((k) => k.age < 8.4);
    deco.update(dt);
    // textos: el correo sustituye al agradecimiento cuando el busto está al frente
    thanks.style.opacity = String(1 - v);
    mail.style.opacity = String(v);
    mail.style.pointerEvents = v > 0.6 ? 'auto' : 'none';
    mail.tabIndex = v > 0.6 ? 0 : -1;
    // mundo (detrás del árbol) y primer plano (delante)
    wg.setTransform(lay.dpr, 0, 0, lay.dpr, 0, 0); wg.clearRect(0, 0, lay.vw, lay.vh);
    drawBust(wg, now);
    if (!FLAT) {
      drawPlate(wg);
      drawConvoy(wg, false); drawGifts(wg, false);
      fg.setTransform(lay.dpr, 0, 0, lay.dpr, 0, 0); fg.clearRect(0, 0, lay.vw, lay.vh);
      drawConvoy(fg, true); drawGifts(fg, true);
    }
    requestAnimationFrame(frame);
  };

  addEventListener('resize', resize);
  resize();
  deco.show(RM); if (FLAT) scn.show(RM); else scn.startOrbit(RM); live = true;
  requestAnimationFrame(frame);
  setTimeout(() => { if (!touched) hint.classList.add('off'); }, 14000);

  if (location.hash === '#debug') {
    (window as unknown as Record<string, unknown>)['__dio'] = {
      tree, deco, scn, lay, bust,
      setRot: (v: number) => { rot = v; rotV = 0; },
      getRot: () => rot, getV: () => rotV, dropped: () => dropped, gifts: () => gifts.length,
      sleigh: () => {
        if (FLAT) { const b = scn.info().box; return { x: (b.x0 + b.x1) / 2 * lay.ss + (lay.vw - lay.wd) / 2, y: (b.y0 + (b.y1 - b.y0) * 0.5 - OY) * lay.ss + lay.vh - SH * lay.ss, c: 1 }; }
        const q = convoyPt(ORBIT.lead + ORBIT.sleigh); return { x: q.x, y: q.y - 120 * q.sc, c: q.c };
      },
      mail: MAIL
    };
  }
}

boot().catch((e) => { console.error(e); });
