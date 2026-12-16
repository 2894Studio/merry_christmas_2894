import { CONFIG, COLORS, FONT_FAMILY, MSG_FONT, PAGE } from './config';
import { Snow } from './snow';
import { DigitTree } from './digitTree';
import { WishField } from './wish';
import { LeftNote } from './note';
import { HangingDecor, DH } from './decor';
import { Scene, SH } from './scene';
import { BackBust } from './bust';
import { glowCanvas, sealCanvas } from './clasp';
import { DecodeText } from './decodeText';
import ieUrl from '../assets/partners/ie.svg';
import uditUrl from '../assets/partners/udit.png';

/* Versión scroll de la carta: portada con el árbol, sobre que se abre al bajar, carta que sale y se despliega,
   y de pie de página el suelo con el trineo y la contraportada con el busto. Reutiliza los módulos de la tarjeta 3D. */

const { texW: TW, texH: TH } = PAGE;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends HTMLElement>(sel: string): T => { const el = document.querySelector<T>(sel); if (!el) throw new Error('Falta ' + sel); return el; };
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Tramo [a,b] de p normalizado a 0…1. */
const seg = (p: number, a: number, b: number): number => clamp((p - a) / (b - a), 0, 1);
const ctx2d = (c: HTMLCanvasElement): CanvasRenderingContext2D => c.getContext('2d') as CanvasRenderingContext2D;

async function boot(): Promise<void> {
  try {
    await Promise.race([
      Promise.all(['400 40px "DM Sans"', '700 40px "DM Sans"', '300 40px "DM Sans"', '400 40px "Parisienne"', '700 40px "Fuzzy Bubbles"'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500))
    ]);
  } catch { /* fuentes de reserva */ }

  const snowBack = new Snow($('#snowBack'), { count: 420, speedMin: 0.3, speedMax: 1.0, wind: -0.25, windVariation: 0, sizeMin: 1.9, sizeMax: 2.7, opacityMin: 28, opacityMax: 90, color: '#ffffff', swayScale: 0.5 });
  const snowFront = new Snow($('#snowFront'), { count: 28, speedMin: 0.45, speedMax: 1.2, wind: -0.3, windVariation: 0, sizeMin: 2.8, sizeMax: 4.6, opacityMin: 22, opacityMax: 58, color: '#ffffff', swayScale: 0.6 });

  /* ---------------- portada: árbol de dígitos sobre cobalt ---------------- */
  const COVER_S = 1.25;
  const treeCv = $<HTMLCanvasElement>('#treeCv');
  treeCv.width = Math.round(TW * COVER_S); treeCv.height = Math.round(TH * COVER_S);
  const tg = ctx2d(treeCv);
  const tree = new DigitTree({ digits: CONFIG.digits, width: TW, height: TH, fontFamily: FONT_FAMILY, reduced: RM });
  tree.build();
  const glow = glowCanvas();
  let lastTree = 0;
  const paintTree = (now: number, force = false): void => {
    if (!force && now - lastTree < (tree.active ? 0 : 33)) return;
    lastTree = now;
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalAlpha = 1; tg.globalCompositeOperation = 'source-over';
    tg.clearRect(0, 0, treeCv.width, treeCv.height);
    tree.draw(tg, now / 1000, COVER_S);
    const g = RM ? 0.6 : 0.62 + 0.14 * Math.sin(now / 520), sz = 290 * COVER_S;
    tg.globalCompositeOperation = 'lighter'; tg.globalAlpha = g;
    tg.drawImage(glow, 512 * COVER_S - sz / 2, 292 * COVER_S - sz / 2, sz, sz);
    tg.globalCompositeOperation = 'source-over'; tg.globalAlpha = 1;
  };
  const treePt = (e: PointerEvent): { x: number; y: number } => { const r = treeCv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * TW, y: ((e.clientY - r.top) / r.height) * TH }; };
  treeCv.addEventListener('pointermove', (e) => { const p = treePt(e); tree.setPointer(p.x, p.y, e.timeStamp); treeCv.classList.toggle('hot', tree.contains(p.x, p.y)); });
  treeCv.addEventListener('pointerleave', () => { tree.setPointer(null, null, 0); treeCv.classList.remove('hot'); });
  treeCv.addEventListener('pointerdown', (e) => { const p = treePt(e); if (tree.contains(p.x, p.y)) tree.shockwave(p.x, p.y, 520); });
  paintTree(0, true);

  /* ---------------- sobre: lacre, rótulo a mano ---------------- */
  const seal = $<HTMLCanvasElement>('#seal'); ctx2d(seal).drawImage(sealCanvas(256), 0, 0);
  const cap = $<HTMLCanvasElement>('#cap');
  { const g = ctx2d(cap), dt = new DecodeText(); g.textBaseline = 'alphabetic';
    dt.line(g, 'UNA CARTA PARA TI', cap.width / 2, 58, `700 38px ${MSG_FONT}`, '0.02em', '#FFFFFF', 0.96, 0, 0.01, true, { jit: 4, stroke: 1.6 });
    dt.paint(g, 99); }

  /* ---------------- carta: deseo, adornos y mensaje ---------------- */
  const wish = new WishField();
  const note = new LeftNote(TW / 2, wish.textBottom + 40);
  const deco = new HangingDecor();
  deco.limit(Math.max(190, Math.min(262, wish.textTop - 60)), 262);
  const letterCv = $<HTMLCanvasElement>('#letterCv');
  const lg = ctx2d(letterCv);
  const WISH_DX = TW / 2 - wish.centerX;
  const composeLetter = (): void => {
    lg.fillStyle = COLORS.cloud; lg.fillRect(0, 0, TW, TH);
    lg.drawImage(wish.canvas, WISH_DX, 0);
    lg.fillStyle = COLORS.cloud; lg.fillRect(TW - 110 + WISH_DX + 4, 0, 110, TH); // quita el sombreado del lomo de la página original
    lg.drawImage(note.canvas, 0, 0);
    lg.drawImage(deco.canvas, 0, 0, TW, DH, 0, 0, TW, DH);
  };
  composeLetter();

  const env = $('#env'), fw = $('#fw'), letter = $('#letter'), hit = $('#letterHit');
  const geo = { vw: 0, vh: 0, ew: 0, eh: 0, lw: 0, lh: 0, s0: 1 };
  let lastP = -1;
  const resize = (): void => {
    geo.vw = innerWidth; geo.vh = innerHeight;
    geo.ew = Math.min(0.82 * geo.vw, 540, geo.vh * 0.5 * 1.56); geo.eh = geo.ew * 0.64;
    geo.lw = Math.min(0.92 * geo.vw, 0.86 * geo.vh * (TW / TH), 700); geo.lh = (geo.lw * TH) / TW;
    geo.s0 = Math.min(1, (0.84 * geo.ew) / geo.lw);
    const st = env.style;
    st.setProperty('--ew', geo.ew + 'px'); st.setProperty('--eh', geo.eh + 'px');
    st.setProperty('--lw', geo.lw + 'px'); st.setProperty('--lh', geo.lh + 'px');
    st.setProperty('--sw', Math.round(geo.ew * 0.17) + 'px');
    hit.style.setProperty('--lw', geo.lw + 'px'); hit.style.setProperty('--lh', geo.lh + 'px');
    snowBack.resize(); snowFront.resize();
    lastP = -1;
  };

  const stage = $('#stage');
  let progress = 0, arrived = false;
  const applyP = (p: number): void => {
    const { eh, lh, s0, vh } = geo;
    const st = env.style, set = (k: string, v: string): void => st.setProperty(k, v);
    // tramos solapados: no hay pasos sueltos, cada movimiento arranca mientras acaba el anterior
    const a = smooth(seg(p, 0, 0.12));                                   // el sobre entra
    const gx = smooth(seg(p, 0.46, 0.82));                                // el sobre baja entero hasta salir de pantalla (sin transparencias)
    const enter = lerp(vh * 0.85, 0, a), exit = lerp(0, vh * 1.2, gx);
    set('--ey', enter + exit + 'px'); set('--es', String(lerp(0.9, 1, a))); set('--eo', String(a));
    // el lacre tiembla y se rompe
    const sk = seg(p, 0.1, 0.14), b = smooth(seg(p, 0.13, 0.22));
    set('--sx', Math.sin(p * 900) * 3 * sk * (1 - b) + 'px'); set('--sy', b * geo.ew * 0.16 + 'px'); set('--sr', b * 38 + 'deg'); set('--ss', String(1 + b * 0.18)); set('--so', String(1 - b));
    // la solapa se abre hacia arriba
    const fa = 180 * smooth(seg(p, 0.17, 0.36));
    set('--fa', fa + 'deg'); fw.style.zIndex = fa > 90 ? '2' : '5';
    // la hoja sube del sobre y crece hasta su tamaño final, en un solo movimiento
    const t = smooth(seg(p, 0.26, 0.86));
    const ly = lerp(0.3 * eh, eh / 2 - lh / 2, t), sc = lerp(s0, 1, t);
    letter.style.transform = `translateY(${ly + enter}px) scale(${sc})`;
    letter.style.opacity = a > 0.995 ? '1' : '0';
    // por debajo del borde superior del sobre la hoja solo se ve dentro de su silueta (nunca sobresale por los lados ni por abajo);
    // por encima del borde está libre. Coordenadas locales de la hoja, antes de escalar.
    const yT = (exit - ly) / sc, yB = yT + eh / sc, half = geo.ew / 2 / sc, xL = geo.lw / 2 - half, xR = geo.lw / 2 + half, pad = 90;
    if (yT >= lh) letter.style.clipPath = 'none';
    else {
      const y0 = Math.max(-pad, yT), f = (n: number): string => n.toFixed(1) + 'px';
      letter.style.clipPath = `polygon(${f(-pad)} ${f(-pad)},${f(geo.lw + pad)} ${f(-pad)},${f(geo.lw + pad)} ${f(y0)},${f(xR)} ${f(y0)},${f(xR)} ${f(yB)},${f(xL)} ${f(yB)},${f(xL)} ${f(y0)},${f(-pad)} ${f(y0)})`;
    }
    hit.classList.toggle('on', p >= 0.92);
    // al llegar a su sitio los adornos se mecen un poco
    if (!arrived && p > 0.9) { arrived = true; if (!RM) deco.kick(); } else if (arrived && p < 0.8) arrived = false;
  };

  /* ---------------- interacción sobre la carta ---------------- */
  const letterPt = (e: PointerEvent): { x: number; y: number } => { const r = hit.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * TW, y: ((e.clientY - r.top) / r.height) * TH }; };
  hit.addEventListener('pointermove', (e) => { const p = letterPt(e); deco.setPointer(p.x, p.y); wish.setPointer(p.x - WISH_DX, p.y); });
  hit.addEventListener('pointerleave', () => { deco.setPointer(null, null); wish.setPointer(null, null); });
  hit.addEventListener('pointerdown', () => { if (!RM) deco.kick(); });

  /* ---------------- pie: suelo con trineo y busto ---------------- */
  const scn = new Scene();
  const ground = $('#ground'); ground.appendChild(scn.canvas); scn.canvas.setAttribute('aria-label', 'Papá Noel con su trineo y los renos cruzan el suelo de nieve. Pulsa el trineo para que suelte un regalo.'); scn.canvas.setAttribute('role', 'img');
  const OY = TH - SH;
  const scnPt = (e: PointerEvent): { x: number; y: number } => { const r = scn.canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * scn.canvas.width, y: ((e.clientY - r.top) / r.height) * SH + OY }; };
  scn.canvas.addEventListener('pointermove', (e) => { const p = scnPt(e); scn.canvas.classList.toggle('pointer', scn.over(p.x, p.y)); });
  scn.canvas.addEventListener('pointerdown', (e) => { const p = scnPt(e); scn.tap(p.x, p.y); });
  let scnOn = false;

  const bustCv = $<HTMLCanvasElement>('#bustCv'), bustA = $('#bustA'), bg = ctx2d(bustCv);
  const bust = new BackBust(bustCv.width / 2, bustCv.height / 2, 500, 0.8);
  const paintBust = (): void => { bg.clearRect(0, 0, bustCv.width, bustCv.height); bust.draw(bg); };
  void bust.init().then(paintBust).catch(() => {});
  const bustPt = (e: PointerEvent): { x: number; y: number } => { const r = bustCv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * bustCv.width, y: ((e.clientY - r.top) / r.height) * bustCv.height }; };
  const tip = $('#tip');
  const placeTip = (e: PointerEvent): void => { const w = tip.offsetWidth, x = e.clientX + 16 + w > innerWidth - 8 ? e.clientX - 16 - w : e.clientX + 16; tip.style.transform = `translate(${x}px,${e.clientY + 18}px)`; };
  bustA.addEventListener('pointerenter', (e) => { placeTip(e); tip.classList.add('on'); });
  bustA.addEventListener('pointermove', (e) => { const p = bustPt(e); bust.setPointer(p.x, p.y); bust.setTilt((p.x / bustCv.width - 0.5) * 2, (p.y / bustCv.height - 0.5) * 1.2); placeTip(e); });
  bustA.addEventListener('pointerleave', () => { bust.setPointer(null, null); bust.setTilt(0, 0); tip.classList.remove('on'); });
  bustA.addEventListener('click', () => bust.burst(performance.now()));

  /* ---------------- cierre de la web: Contacto, logos y fondo que pasa de claro a cobalt con el scroll ---------------- */
  ($<HTMLImageElement>('#logoIe')).src = ieUrl; ($<HTMLImageElement>('#logoUdit')).src = uditUrl;
  const splits = [...document.querySelectorAll<HTMLElement>('[data-split]')];
  const chars: { h: HTMLElement[]; start: number; step: number; dur: number; pow: number }[] = [];
  for (const el of splits) {
    const txt = el.dataset['split'] ?? '', hs: HTMLElement[] = [];
    for (const c of txt) {
      const w = document.createElement('span'); w.className = 'ch' + (c === '_' ? ' blink' : '');
      const i = document.createElement('span'); i.textContent = c; w.appendChild(i); el.appendChild(w); hs.push(i);
    }
    chars.push(el.id === 'fmark' ? { h: hs, start: 1.35, step: 0.05, dur: 0.6, pow: 3 } : { h: hs, start: 1.0, step: 0.03, dur: 0.5, pow: 2 });
  }
  const reveals = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
  const fwrap = $('#fwrap'), fstage = $('#fstage');
  const STOPS = ['#C4DAFF', '#9ec5ff', '#5b8fff', '#0a46ff'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const INK = [11, 11, 13], CLOUD = [247, 248, 250];
  const mix = (a: number[], b: number[], t: number): string => `rgb(${[0, 1, 2].map((i) => Math.round(lerp(a[i] ?? 0, b[i] ?? 0, t))).join(',')})`;
  const sine = (t: number): number => -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;
  const out = (t: number, p: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), p + 1);
  const snowEls = [$('#snowBack'), $('#snowFront')];
  let lastQ = -1;
  const scrub = (): void => {
    if (RM) return;
    const r = fwrap.getBoundingClientRect(), vh = innerHeight, top = r.top + scrollY;
    const from = top - 0.6 * vh, to = top + r.height - vh;
    const q = clamp((scrollY - from) / Math.max(1, to - from), 0, 1);
    if (q === lastQ) return; lastQ = q;
    const t = q * 2.2, u = sine(t / 1.2) * (STOPS.length - 1), k = Math.min(STOPS.length - 2, Math.floor(u));
    snowEls.forEach((el) => { el.style.opacity = String(1 - 0.75 * sine(q * 1.5)); });
    fstage.style.background = mix(STOPS[k] ?? [0, 0, 0], STOPS[k + 1] ?? [0, 0, 0], u - k);
    fstage.style.color = mix(INK, CLOUD, sine((t - 0.7) / 0.5));
    for (const c of chars) c.h.forEach((el, i) => { el.style.transform = `translateY(${(1 - out((t - c.start - i * c.step) / c.dur, c.pow)) * 110}%)`; });
    reveals.forEach((el, i) => { const v = out((t - 1.25 - i * 0.1) / 0.4, 2); el.style.opacity = String(v); el.style.transform = `translateY(${(1 - v) * 24}px)`; });
  };

  /* ---------------- bucle ---------------- */
  const vis = (el: Element, pad = 0): boolean => { const r = el.getBoundingClientRect(); return r.bottom > -pad && r.top < innerHeight + pad; };
  let prev = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    snowBack.step(now, RM ? 0 : 1); snowFront.step(now, RM ? 0 : 1);

    if (vis($('#hero'))) { if (!RM) tree.update(dt, now); paintTree(now); }

    if (vis(stage)) {
      const r = stage.getBoundingClientRect(), range = Math.max(1, r.height - innerHeight);
      progress = RM ? 1 : clamp((-r.top / range) / 0.9, 0, 1);
      if (progress !== lastP) { applyP(progress); lastP = progress; }
    }
    // la hoja sale ya escrita: los adornos cuelgan y se asientan desde el principio
    if (vis(stage, innerHeight * 3)) {
      deco.update(dt); wish.update(dt); note.update(now);
      if (wish.dirty || note.dirty || deco.dirtyL) { wish.dirty = note.dirty = deco.dirtyL = false; deco.dirtyR = false; composeLetter(); }
    }

    if (vis(ground, 120)) {
      if (!scnOn) { scnOn = true; scn.show(RM); }
      scn.update(dt);
    } else if (scnOn && !vis(ground, 600)) { scnOn = false; scn.hide(); }

    if (vis(fwrap, innerHeight)) scrub();
    if (vis(bustCv) && bust.update(now)) paintBust();

    requestAnimationFrame(frame);
  };

  addEventListener('resize', resize);
  resize();
  applyP(RM ? 1 : 0); lastP = RM ? 1 : 0;
  deco.show(RM); note.finish(); composeLetter();
  requestAnimationFrame(frame);

  if (location.hash === '#debug') (window as unknown as Record<string, unknown>)['__scroll'] = { tree, wish, note, deco, scn, bust, progress: () => progress, geo };
}

boot().catch((e) => { console.error(e); });
