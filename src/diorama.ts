import { inject } from '@vercel/analytics';
import { CONFIG, FONT_FAMILY, PAGE } from './config';
import { Snow } from './snow';
import { DigitTree } from './digitTree';
import { HangingDecor, DW } from './decor';
import { Scene, SH, groundY } from './scene';
import { GiftFall, makeGiftSprites } from './gifts';
import { TreeGifts } from './treeGifts';
import { HandCursor } from './cursor';
import { glowCanvas } from './clasp';
import { BackBust } from './bust';

// Initialize Vercel Web Analytics
inject();

/* Giro: experiencia a pantalla completa en la que el árbol gira 360° al arrastrar (ratón o dedo, con inercia).
   El árbol es un volumen (cara delantera y trasera); por detrás aparece el busto de 2894_ con el correo. La montaña de dígitos y el trineo
   son los de la experiencia (no giran). Logo, pestañas, nieve y guirnaldas fijos.
   Giro C (`__HINTS__`): además enseña a conseguir regalos y, al llegar a 5, el árbol se transforma en el mensaje final («Gracias por jugar, durante todo el año. Nos vemos en 2027.»). Dos pestañas:
   · «Dígitos»: se pulsa el trineo para que suelte un regalo (el primero cae solo a los 7 s).
   · «Regalos en el árbol»: 5 regalos cuelgan del árbol (3 delante y 2 a los lados): hay que girarlo para encontrarlos todos.
   En ambas, el contador de regalos acompaña al puntero. */

declare const __HINTS__: boolean | undefined;
const HINTS = typeof __HINTS__ !== 'undefined' && __HINTS__;

const { texW: TW, texH: TH } = PAGE;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends HTMLElement>(sel: string): T => { const el = document.querySelector<T>(sel); if (!el) throw new Error('Falta ' + sel); return el; };
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number): number => { const q = clamp((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
const TREE_TOP = 232, TREE_BASE = 1196;     // extremos del árbol (estrella y base) en px de página
const MESSAGE = ['Gracias', 'por jugar,', 'durante', 'todo el año.', '', 'Nos vemos', 'en 2027.'];   // mensaje final: líneas cortas (letra grande = legible en puntos); línea vacía = pausa entre las dos frases
const MIN_W = 1100;                         // ancho mínimo al que se muestran las guirnaldas (canvas de 2048)
const TAU = Math.PI * 2;
const OY = TH - SH;                         // modo plano: la franja de la montaña cubre y ∈ [OY, TH] de la página
const GOAL = 5;                             // giro C: regalos que hacen falta para que el árbol se transforme en el mensaje
const AUTO_GIFT_MS = 7000;                  // pestaña Dígitos: espera antes de soltar el primer regalo solo
type Mode = 'digitos' | 'regalos';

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
  const treeGifts = new TreeGifts(tree); treeGifts.reduced = RM;
  const glow = glowCanvas();
  let glowK = 1;                               // brillo de la estrella (se apaga al formar el mensaje)
  let TS = 1;                                  // resolución del canvas del árbol respecto a la textura lógica
  let lastTree = -1, lastSpin = NaN;
  const paintTree = (now: number, force = false): void => {
    if (!force && !tree.active && tree.spin === lastSpin && now - lastTree < 33) return;
    lastTree = now; lastSpin = tree.spin;
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalAlpha = 1; tg.globalCompositeOperation = 'source-over';
    tg.clearRect(0, 0, treeCv.width, treeCv.height);
    treeGifts.draw(tg, TS, true, tree.alphaMul);
    tree.draw(tg, now / 1000, TS);
    treeGifts.draw(tg, TS, false, tree.alphaMul);
    const g = (RM ? 0.6 : 0.62 + 0.14 * Math.sin(now / 520)) * tree.alphaMul * glowK, sz = 290 * TS;
    tg.globalCompositeOperation = 'lighter'; tg.globalAlpha = g;
    tg.drawImage(glow, 512 * TS - sz / 2, 292 * TS - sz / 2, sz, sz);
    tg.globalCompositeOperation = 'source-over'; tg.globalAlpha = 1;
  };

  /* ---------------- montaña (abajo), guirnaldas (arriba), busto (detrás del árbol) y regalos que caen ---------------- */
  const scn = new Scene();
  const deco = new HangingDecor();
  const decoBox = $('#decoBox'), sceneBox = $('#sceneBox');
  decoBox.appendChild(deco.canvas); sceneBox.appendChild(scn.canvas);
  const fall = new GiftFall($<HTMLCanvasElement>('#giftCv')); fall.reduced = RM;
  if (HINTS) document.body.classList.add('hints');
  const bust = new BackBust(0, 0, 1000, 0.85);
  bust.init().catch(() => { /* sin busto */ });
  { const sp = makeGiftSprites(); treeGifts.setSprites(sp); fall.setSprites(sp); }
  const brand = $('#brand'), bustLink = $<HTMLAnchorElement>('#bustLink'), bustTip = $('#bustTip');
  const tipHead = $('#giftTip b'), tipTxt = $('#giftTip span'), tip = $('#giftTip'), countEl = $('#giftCount'), rotHint = $('#rotHint'), countN = $('#giftN'), again = $<HTMLButtonElement>('#again'), endBox = $('#end');
  const worldCv = $<HTMLCanvasElement>('#worldCv');
  const wg = worldCv.getContext('2d') as CanvasRenderingContext2D;

  const lay = { vw: 0, vh: 0, dpr: 1, k: 1, tx: 0, ty: 0, cx: 0, ss: 1, wd: 0, bustH: 0, bustCy: 0 };
  let zones: DOMRect[] = [];
  let skipKey = '';
  const resize = (): void => {
    const vw = innerWidth, vh = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    Object.assign(lay, { vw, vh, dpr });
    const wd = Math.max(vw, MIN_W), ss = wd / DW;
    lay.wd = ss * DW; lay.ss = ss;
    document.documentElement.style.setProperty('--ss', ss + 'px');
    // montaña pegada abajo; el árbol se planta en su cresta (el tronco queda tapado por ella)
    scn.canvas.style.width = lay.wd + 'px'; scn.canvas.style.height = SH * ss + 'px'; sceneBox.style.height = SH * ss + 'px';
    fall.resize(vw, vh, dpr, ss);
    const ridge = vh - (SH - (groundY(TW) - OY)) * ss;
    const baseY = ridge + 10 * ss, topSafe = Math.max(vh * 0.2, 130 * Math.min(1, ss + 0.2));
    const k = Math.max(0.2, Math.min((baseY - topSafe) / (TREE_BASE - TREE_TOP), (vw * 0.96) / 780));
    lay.cx = vw / 2; lay.k = k;
    lay.tx = (vw - TW * k) / 2; lay.ty = baseY - TREE_BASE * k;
    TS = clamp(k * dpr * 1.1, 0.55, 1.5);
    treeCv.width = Math.round(TW * TS); treeCv.height = Math.round(TH * TS);
    treeCv.style.width = TW * k + 'px'; treeCv.style.height = TH * k + 'px';
    treeCv.style.left = lay.tx + 'px'; treeCv.style.top = lay.ty + 'px';
    worldCv.width = Math.round(vw * dpr); worldCv.height = Math.round(vh * dpr);
    // busto: de pie sobre la cresta, detrás del árbol
    const bottom = ridge + 6 * ss;
    lay.bustH = Math.min(bottom - Math.max(vh * 0.2, 120), vw * 0.9);
    lay.bustCy = bottom - lay.bustH / 2;
    // guirnaldas: no cuelgan sobre el logo y no llegan a la estrella
    decoBox.style.height = 520 * ss + 'px';
    deco.canvas.style.width = lay.wd + 'px'; deco.canvas.style.height = 520 * ss + 'px';
    const starY = lay.ty + 250 * k;
    const cap = clamp((starY - 6) / ss, 70, 262);
    deco.limit(cap, cap);
    const off = (vw - lay.wd) / 2, pad = 34;
    zones = [brand].map((el) => el.getBoundingClientRect());
    const hit = (ax: number): boolean => { const x = off + ax * ss; return zones.some((r) => x > r.left - pad && x < r.right + pad); };
    const key = zones.map((r) => `${Math.round(r.left)}-${Math.round(r.right)}`).join('|') + `@${Math.round(lay.wd)}`;
    if (key !== skipKey) { skipKey = key; if (deco.skipWhere(hit) && live) deco.show(RM); }
    snowBack.resize(); snowFront.resize();
    paintTree(performance.now(), true);
  };

  /* ---------------- estado ---------------- */
  let rot = 0, rotV = 0;                          // giro del árbol (rad) y su velocidad
  let drag: { id: number; x0: number; y0: number; lx: number; lt: number; moved: boolean; gift: number; sleigh: boolean } | null = null;
  const ptr = { x: 0, y: 0, on: false, mouse: false, tx: 0, ty: 0 };   // tx, ty: último punto tocado/movido (no se borra al levantar el dedo)
  const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;   // como en la web: el brillo y la etiqueta del busto solo con ratón
  let hoverK = 0, tipX = 0, tipY = 0;
  /* cursor propio (solo con ratón en «Regalos en el árbol»): mano (puño al arrastrar) → logo «2894_» cuando ya se cogieron todos */
  const hand = new HandCursor(); hand.attach(document.body);
  const handOn = (): boolean => mode === 'regalos' && FINE;
  const updateHand = (): void => {
    if (!handOn()) return;
    if (message) hand.set('logo');
    else if (document.body.classList.contains('grabbing') || (drag && drag.gift < 0)) hand.set('fist');
    else hand.set('open');
  };
  /* pistas (giro C) */
  let mode: Mode = new URLSearchParams(location.search).get('estilo') === 'digitos' ? 'digitos' : 'regalos';   // la versión de dígitos (trineo) queda oculta: solo con ?estilo=digitos
  let userGifts = 0, tipSince = 0, autoDone = false, lastGift = { x: 0, y: 0, px: 0 }, touchUntil = 0, t0 = performance.now();
  let message = false, rotTarget = 0, againAt = 0;
  const startMessage = (): void => {
    if (message) return;
    message = true; rotV = 0; rotTarget = Math.round(rot / TAU) * TAU;
    tree.formMessage(MESSAGE, 600, 625, 940);
    tip.classList.remove('on');
    againAt = performance.now() + 4200;
    updateHand();
    if (mode === 'regalos') {
      // los regalos que quedan se retiran del árbol y estalla una lluvia de regalos desde donde se cogió el último (o desde el centro del árbol)
      treeGifts.hideAll();
      const from = lastGift.px > 0 && lastGift.y > 0 ? lastGift : { x: lay.cx, y: lay.ty + 760 * lay.k, px: treeGifts.size * lay.k };
      fall.burst(from.x, from.y, from.px, 16);
    } else {
      // estalla una lluvia de regalos desde el trineo (o, si no se ve, desde el suelo, al centro)
      const bx = scn.info().box;
      if (bx.on) scn.burst((bx.x0 + bx.x1) / 2, bx.y0 + 40, 16); else { const c = scnPt(lay.vw / 2, lay.vh * 0.9); scn.burst(c.x, c.y - 50, 16); }
    }
  };
  const stopMessage = (): void => {
    message = false; againAt = 0; endBox.classList.remove('on');
    tree.restoreTree();
    userGifts = 0; countN.textContent = '0'; lastGift.px = 0; tipSince = performance.now(); updateHand();
    if (mode === 'regalos') treeGifts.reset(true); else { autoDone = true; scn.clearGifts(); }
    fall.clear();
  };
  again.addEventListener('click', stopMessage);

  /* ---------------- versión: «Regalos en el árbol» (por defecto) o «Dígitos» (trineo, oculta) ---------------- */
  const setMode = (m: Mode, first = false): void => {
    if (m === mode && !first) return;
    if (message) { message = false; againAt = 0; endBox.classList.remove('on'); tree.restoreTree(); }
    mode = m; userGifts = 0; countN.textContent = '0'; lastGift.px = 0; touchUntil = 0; treeGifts.hover = -1;
    tip.classList.remove('on'); fall.clear(); scn.clearGifts();
    t0 = performance.now(); autoDone = false; tipSince = 0;
    if (mode === 'regalos') { scn.setConvoy(false); tipSince = performance.now(); treeGifts.reset(!first); tipHead.textContent = 'Ahora hazlo tú'; tipTxt.textContent = 'pulsa un regalo del árbol'; }
    else { scn.setConvoy(true); treeGifts.clear(); tipHead.textContent = 'Ahora hazlo tú'; tipTxt.textContent = 'pulsa el trineo'; }
    document.body.classList.remove('pointer');
    document.body.classList.toggle('cur', mode === 'regalos' && FINE); hand.show(false); hand.set('open');
  };
  const bump = (): void => { countEl.classList.remove('bump'); void countEl.offsetWidth; countEl.classList.add('bump'); };

  /* ---------------- punteros ---------------- */
  const rpp = (): number => 7.4 / Math.max(innerWidth, 700);          // radianes por píxel arrastrado
  const treePt = (x: number, y: number): { x: number; y: number } => ({ x: (x - lay.tx) / lay.k, y: (y - lay.ty) / lay.k });
  const decoPt = (x: number, y: number): { x: number; y: number } => ({ x: (x - (lay.vw - lay.wd) / 2) / lay.ss, y: y / lay.ss });
  /** Cresta de la montaña en pantalla (y) bajo la x de pantalla dada: donde se posan los regalos. */
  const crestY = (x: number): number => (groundY((x - (lay.vw - lay.wd) / 2) / lay.ss) - OY) * lay.ss + (lay.vh - SH * lay.ss);
  const groundAt = (x: number, px: number): number => crestY(x) - px * 0.34;
  /** Punto de pantalla → coordenadas de doble página de la montaña. */
  const scnPt = (x: number, y: number): { x: number; y: number } => ({ x: (x - (lay.vw - lay.wd) / 2) / lay.ss, y: (y - (lay.vh - SH * lay.ss)) / lay.ss + OY });
  /** Centro del trineo en pantalla (null si no está a la vista). */
  const sleighScreen = (): { x: number; y: number; top: number } | null => {
    const b = scn.info().box; if (!b.on) return null;
    const x = ((b.x0 + b.x1) / 2) * lay.ss + (lay.vw - lay.wd) / 2, top = (b.y0 - OY) * lay.ss + lay.vh - SH * lay.ss;
    if (x < 30 || x > lay.vw - 30) return null;
    return { x, y: top + ((b.y1 - b.y0) / 2) * lay.ss, top };
  };
  const sleighAt = (x: number, y: number): boolean => { const s = scnPt(x, y); return scn.over(s.x, s.y); };
  /** Coge el regalo `i` del árbol: cae al suelo y suma uno al contador. */
  const collect = (i: number): void => {
    const g = treeGifts.take(i, lay); if (!g) return;
    lastGift = g;
    fall.drop(g.x, g.y, g.design, g.px, groundAt);
    tipSince = -1; tip.classList.remove('on');
    if (!HINTS) return;
    userGifts++; countN.textContent = String(userGifts); bump();
    // con el dedo, el contador (y el aviso «faltan N») se queda más rato si ya no queda ningún regalo de frente
    const frontLeft = treeGifts.items.some((_, k) => !!treeGifts.screen(k, lay)?.front);
    touchUntil = performance.now() + (frontLeft ? 2600 : 7000);
    if (userGifts >= GOAL) startMessage();
  };
  const bustV = (): number => smooth(0.12, 0.8, -Math.cos(rot));
  const overBust = (x: number, y: number): boolean => {
    const v = bustV(); if (v < 0.5) return false;
    const bx = lay.cx + lay.vw * 0.34 * Math.sin(rot), w = lay.bustH * 0.494 * Math.max(0.2, -Math.cos(rot)) * 0.5;
    return Math.abs(x - bx) < w && Math.abs(y - lay.bustCy) < lay.bustH * 0.5;
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && handOn()) { hand.move(e.clientX, e.clientY); hand.show(true); }
    ptr.x = ptr.tx = e.clientX; ptr.y = ptr.ty = e.clientY; ptr.on = true; ptr.mouse = e.pointerType === 'mouse';
    if (drag && e.pointerId === drag.id) {
      const dxs = e.clientX - drag.lx, now = e.timeStamp;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 7) { drag.moved = true; document.body.classList.add('grabbing'); tree.setPointer(null, null, 0); deco.setPointer(null, null); }
      if (drag.moved) {
        const dt = Math.max(0.004, (now - drag.lt) / 1000), d = dxs * rpp();
        if (!message) { rot += d; rotV += (clamp(d / dt, -7, 7) - rotV) * 0.45; }
      }
      drag.lx = e.clientX; drag.lt = now;
      return;
    }
    const t = treePt(e.clientX, e.clientY);
    tree.setPointer(t.x, t.y, e.timeStamp);
    const d = decoPt(e.clientX, e.clientY); deco.setPointer(d.x, d.y);
    const hg = message || mode !== 'regalos' ? -1 : treeGifts.pick(e.clientX, e.clientY, lay); treeGifts.hover = hg;
    document.body.classList.toggle('pointer', hg >= 0 || (mode === 'digitos' && sleighAt(e.clientX, e.clientY)) || overBust(e.clientX, e.clientY));
  });
  document.documentElement.addEventListener('pointerleave', () => { ptr.on = false; hand.show(false); tree.setPointer(null, null, 0); deco.setPointer(null, null); document.body.classList.remove('pointer'); });
  addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('a,button')) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, lt: e.timeStamp, moved: false, gift: message || mode !== 'regalos' ? -1 : treeGifts.pick(e.clientX, e.clientY, lay), sleigh: mode === 'digitos' && !message && sleighAt(e.clientX, e.clientY) };
    rotV = 0;
    if (e.pointerType === 'mouse' && handOn()) { hand.move(e.clientX, e.clientY); hand.show(true); }
    ptr.x = ptr.tx = e.clientX; ptr.y = ptr.ty = e.clientY; ptr.on = true; ptr.mouse = e.pointerType === 'mouse'; touchUntil = performance.now() + 2600;
  });
  const end = (e: PointerEvent): void => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; document.body.classList.remove('grabbing');
    if (d.moved) { if (e.timeStamp - d.lt > 160) rotV = 0; return; }
    // pulsación (sin arrastre)
    if (d.gift >= 0) { collect(d.gift); return; }
    if (d.sleigh) {
      const s = scnPt(d.x0, d.y0);
      if (scn.tap(s.x, s.y) && HINTS) {
        userGifts++; countN.textContent = String(userGifts); bump(); tipSince = -1; autoDone = true; tip.classList.remove('on'); touchUntil = performance.now() + 2600;
        if (userGifts >= GOAL) startMessage();
      }
      return;
    }
    if (overBust(e.clientX, e.clientY)) { bustLink.click(); return; }
    const t = treePt(e.clientX, e.clientY);
    if (tree.contains(t.x, t.y)) tree.shockwave(t.x, t.y, 520);
    if (!RM) deco.kick();
    if (e.pointerType === 'touch') { tree.setPointer(null, null, 0); deco.setPointer(null, null); }
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) { drag = null; document.body.classList.remove('grabbing'); } });
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { rotV -= 1.6; }
    else if (e.key === 'ArrowRight') { rotV += 1.6; }
  });

  /* ---------------- busto ---------------- */
  let bustHover = false;                          // el cursor está sobre el busto (su etiqueta ocupa el sitio del contador)
  const drawBust = (g: CanvasRenderingContext2D, now: number): void => {
    const v = bustV();
    // como en la web: el busto está sutil y al pasar el ratón se enciende; la etiqueta sigue al cursor
    const hv = FINE && ptr.mouse && ptr.on && !(drag && drag.moved) && overBust(ptr.x, ptr.y);
    bustHover = hv;
    hoverK += ((hv ? 1 : 0) - hoverK) * 0.12;
    bust.alphaMul = v * (FINE ? 0.6 + 0.4 * hoverK : 1);
    bustTip.style.opacity = String(hv ? 1 : 0);
    if (hv) {
      const w = bustTip.offsetWidth, x = ptr.x + 18 + w > lay.vw - 8 ? ptr.x - 18 - w : ptr.x + 18;
      if (bustTip.dataset['on'] !== '1') { tipX = x; tipY = ptr.y + 18; bustTip.dataset['on'] = '1'; }
      tipX += (x - tipX) * 0.2; tipY += (ptr.y + 18 - tipY) * 0.2;
      bustTip.style.transform = `translate(${tipX}px,${tipY}px)`;
    } else bustTip.dataset['on'] = '0';
    if (v < 0.01 || !bust.ready) return;
    bust.setTilt(ptr.on ? clamp((ptr.x - lay.cx) / (lay.vw / 2), -1, 1) : 0, ptr.on ? clamp((ptr.y - lay.vh / 2) / (lay.vh / 2), -1, 1) : 0);
    const sxb = Math.max(0.2, -Math.cos(rot)), f = lay.bustH / (1000 / 0.494);
    const bx = lay.cx + lay.vw * 0.34 * Math.sin(rot);
    // como en la web: al pasar el ratón por encima, los puntos se apartan del cursor y un muelle los devuelve (puntero en coordenadas locales del busto)
    if (hv && v >= 0.5) bust.setPointer((ptr.x - bx) / (f * sxb), (ptr.y - lay.bustCy) / f); else bust.setPointer(null, null);
    bust.update(now);
    g.setTransform(lay.dpr * f * sxb, 0, 0, lay.dpr * f, bx * lay.dpr, lay.bustCy * lay.dpr);
    bust.draw(g);
    g.setTransform(lay.dpr, 0, 0, lay.dpr, 0, 0);
  };

  /* ---------------- pistas (giro C): etiqueta sobre el trineo o un regalo y contador junto al puntero ---------------- */
  let cx = 0, cy = 0, countOn = false, arrowGift = -1;
  const hints = (now: number): void => {
    if (!HINTS) return;
    let show = false, tipOnCounter = false;
    // contador de regalos junto al puntero: con ratón lo sigue siempre; con el dedo aparece junto al último toque unos segundos
    const vis = !message && !bustHover && (ptr.mouse ? ptr.on : now < touchUntil);
    if (mode === 'digitos') {
      // primer regalo solo, si nadie ha pulsado el trineo
      if (!autoDone && userGifts === 0 && !message && now - t0 > AUTO_GIFT_MS) {
        const b = scn.info().box, s = sleighScreen();
        if (b.on && s) { scn.tap((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2); autoDone = true; tipSince = now; }
      }
      // etiqueta que sigue al trineo hasta el primer toque real (o unos 20 s)
      const s = sleighScreen();
      show = !message && autoDone && userGifts === 0 && tipSince > 0 && now - tipSince < 20000 && !!s;
      if (s) tip.style.transform = `translate(${s.x.toFixed(1)}px, ${(s.top - 6).toFixed(1)}px) translate(-50%, -100%)`;
    } else {
      // etiqueta sobre el regalo de delante más centrado; cuando ya no queda ninguno de frente, invita a girar el árbol
      let best = -1, bd = 1e9, bs: { x: number; y: number; px: number } | null = null;
      for (let i = 0; i < treeGifts.items.length; i++) {
        const sc = treeGifts.screen(i, lay); if (!sc || !sc.front) continue;
        const d = Math.abs(sc.x - lay.cx) + Math.abs(sc.y - lay.vh * 0.42) * 0.5; if (d < bd) { bd = d; best = i; bs = sc; }
      }
      const left = treeGifts.remaining;
      if (best >= 0 && bs) {
        show = !message && userGifts === 0 && now - tipSince > 1800 && now - tipSince < 21800;
        if (tipHead.textContent !== 'Ahora hazlo tú') { tipHead.textContent = 'Ahora hazlo tú'; tipTxt.textContent = 'pulsa un regalo del árbol'; }
        tip.style.transform = `translate(${bs.x.toFixed(1)}px, ${(bs.y - bs.px * 0.55 - 8).toFixed(1)}px) translate(-50%, -100%)`;
      } else if (left > 0 && userGifts > 0 && !message) {
        show = vis; tipOnCounter = true; const t = left === 1 ? 'Falta 1 regalo' : `Faltan ${left} regalos`;
        if (tipHead.textContent !== t) { tipHead.textContent = t; tipTxt.textContent = 'gira el árbol para encontrar'+(left === 1 ? 'lo' : 'los'); }
      }
    }
    // flechas con microanimación junto al borde del árbol, a la altura del regalo pendiente más cercano, hacia donde hay que girar
    let arrow = 0;
    if (mode === 'regalos' && !message && userGifts > 0 && treeGifts.remaining > 0) {
      let anyFront = false, bd = 1e9, bi = -1, bdl = 0, pd = 1e9, pdl = 0;
      for (let i = 0; i < treeGifts.items.length; i++) {
        const h = treeGifts.items[i] as { az: number; y: number; k: number; target: number }, sc = treeGifts.screen(i, lay);
        if (!sc || h.target <= 0) continue;
        if (sc.front) { anyFront = true; break; }
        let dl = (-h.az - tree.theta) % TAU; if (dl > Math.PI) dl -= TAU; else if (dl < -Math.PI) dl += TAU;
        if (Math.abs(dl) < bd) { bd = Math.abs(dl); bi = i; bdl = dl; }
        if (i === arrowGift) { pd = Math.abs(dl); pdl = dl; }
      }
      // histéresis: se mantiene el regalo elegido salvo que otro quede claramente más cerca (evita que la flecha salte al girar)
      if (!anyFront && bi >= 0 && arrowGift >= 0 && arrowGift !== bi && pd < bd + 0.6) { bi = arrowGift; bdl = pdl; }
      if (!anyFront && bi >= 0) {
        arrowGift = bi;
        const h = treeGifts.items[bi] as { y: number }, sc = treeGifts.screen(bi, lay);
        if (sc) {
          // la flecha va en el lado donde se ve el regalo y apunta hacia donde hay que arrastrar (siempre hacia el árbol)
          arrow = bdl < 0 ? -1 : 1;
          const hw = tree.halfWidthAt(h.y) * lay.k, ax = clamp(lay.cx - arrow * (hw + 62), 40, lay.vw - 40);
          rotHint.style.transform = `translate(${(ax - 20).toFixed(1)}px, ${(sc.y - 15).toFixed(1)}px)`;
        }
      } else arrowGift = -1;
    } else arrowGift = -1;
    rotHint.classList.toggle('on', arrow !== 0);
    if (arrow) { rotHint.classList.toggle('l', arrow < 0); }
    tip.classList.toggle('on', show);
    countEl.classList.toggle('on', vis);
    if (vis || countOn) {
      const w = countEl.offsetWidth, h = countEl.offsetHeight, px = ptr.mouse ? ptr.x : ptr.tx, py = ptr.mouse ? ptr.y : ptr.ty;
      const ox = handOn() ? 30 : 22, oy = handOn() ? 30 : 26;
      const tx = ptr.mouse ? (px + ox + w > lay.vw - 8 ? px - ox - w : px + ox) : clamp(px - w / 2, 8, lay.vw - w - 8);
      const ty = ptr.mouse ? (py + oy + h > lay.vh - 8 ? py - oy - h : py + oy) : Math.max(8, py - 70 - h / 2);
      if (!countOn) { cx = tx; cy = ty; }
      cx += (tx - cx) * 0.3; cy += (ty - cy) * 0.3;
      countEl.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
    }
    // «Faltan N regalos · gira el árbol»: justo encima del contador, que es donde mira el usuario
    if (tipOnCounter && (vis || countOn)) {
      // con ratón, la etiqueta se alinea con el borde del contador que queda lejos de la mano (para no taparla) y la flecha apunta al contador
      const w = countEl.offsetWidth, tw = tip.offsetWidth, mid = cx + w / 2;
      let left = ptr.mouse ? (cx > ptr.x ? cx : cx + w - tw) : mid - tw / 2;
      left = clamp(left, 8, Math.max(8, lay.vw - tw - 8));
      tip.style.setProperty('--ax', clamp(mid - left, 18, Math.max(18, tw - 18)).toFixed(1) + 'px');
      tip.style.transform = `translate(${left.toFixed(1)}px, ${(cy - 12).toFixed(1)}px) translate(0, -100%)`;
    } else if (tip.style.getPropertyValue('--ax')) tip.style.removeProperty('--ax');
    countOn = vis;
  };

  /* ---------------- bucle ---------------- */
  let live = false, prev = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    snowBack.step(now, RM ? 0 : 1); snowFront.step(now, RM ? 0 : 1);
    // giro: inercia tras soltar
    if (message) { rot += (rotTarget - rot) * Math.min(1, dt * 5); rotV = 0; }
    else if (!drag || !drag.moved) {
      rot += rotV * dt; rotV *= Math.exp(-2.4 * dt);
      if (Math.abs(rotV) < 0.004) rotV = 0;
    }
    if (rot > 50 || rot < -50) rot -= Math.round(rot / TAU) * TAU;
    tree.spin = rot;
    tree.alphaMul = 1 - smooth(0, 0.5, -Math.cos(rot));   // el árbol se desvanece del todo antes de la vista trasera: solo queda el busto
    if (!RM || tree.busy) tree.update(dt, now);
    glowK += ((message ? 0 : 1) - glowK) * Math.min(1, dt * 2.5);
    if (message && againAt && now > againAt) { endBox.classList.add('on'); againAt = 0; }
    paintTree(now, rotV !== 0 || (drag?.moved ?? false) || tree.busy || glowK > 0.01 !== message);
    treeGifts.update(dt, rotV);
    fall.update(dt, groundAt); fall.draw();
    scn.update(dt);
    deco.update(dt);
    hints(now); updateHand();
    wg.setTransform(lay.dpr, 0, 0, lay.dpr, 0, 0); wg.clearRect(0, 0, lay.vw, lay.vh);
    drawBust(wg, now);
    requestAnimationFrame(frame);
  };

  addEventListener('resize', resize);
  resize();
  deco.show(RM); scn.show(RM); setMode(mode, true); live = true;
  requestAnimationFrame(frame);

  if (location.hash === '#debug') {
    (window as unknown as Record<string, unknown>)['__dio'] = {
      tree, deco, fall, treeGifts, lay, bust, scn, hand, sleigh: () => sleighScreen(), setMode, mode: () => mode,
      setRot: (v: number) => { rot = v; rotV = 0; },
      getRot: () => rot, getV: () => rotV, dropped: () => fall.dropped + scn.dropped, userGifts: () => userGifts,
      finish: () => { userGifts = GOAL; startMessage(); }, setGifts: (n: number) => { userGifts = n; }, message: () => message,
      collect, pick: (x: number, y: number) => treeGifts.pick(x, y, lay), gift: (i: number) => treeGifts.screen(i, lay),
    };
  }
}

boot().catch((e) => { console.error(e); });
