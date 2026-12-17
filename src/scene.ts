import { CONFIG, PAGE } from './config';
import { C } from './theme';
import { buildSprites, digitPart, PAL, PartSprite, Palette, sampleMask, TONES } from './digits';
import { DW } from './decor';
import { StyleId, Tag, rasterPart, SILHOUETTE } from './styles';
import { Santa3D, S3 } from './santa3d';

const { texH: TH, texW: TW } = PAGE;
/** Franja inferior de la doble página donde vive el suelo. */
export const SH = 430;
const OY = TH - SH;                       // la franja cubre y ∈ [OY, TH] de la página
const DIG = Array.from(CONFIG.digits);
const S = 1.65;                           // escala del convoy
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/** Suelo (y de página) en x de doble página. */
export const groundY = (x: number): number => 1272 + 17 * Math.sin(0.0046 * x + 0.8) + 8 * Math.sin(0.0125 * x + 2);
const slopeAt = (x: number): number => Math.atan2(groundY(x + 14) - groundY(x - 14), 28);

const FAR: Palette = { body: [C.far, 1], lit: [C.far, 0.7], shade: [C.hillShade, 0.9] };

/* ───────────────────────── piezas dibujadas con dígitos ───────────────────────── */
type Draw = (g: CanvasRenderingContext2D) => void;
const blob = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot = 0): void => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
const bar = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number): void => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

/** Composición de varias piezas del mismo tamaño en un solo sprite. */
function compose(w: number, h: number, layers: PartSprite[]): PartSprite {
  const res = layers.length ? Math.round((layers[0] as PartSprite).c.width / (layers[0] as PartSprite).w) : 2;
  const c = document.createElement('canvas'); c.width = Math.ceil(w * res); c.height = Math.ceil(h * res);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  for (const l of layers) g.drawImage(l.c, 0, 0, c.width, c.height);
  return { c, w, h };
}

interface Parts {
  torso: PartSprite; tail: PartSprite; head: PartSprite; antlers: PartSprite;
  thigh: PartSprite; shin: PartSprite; thighFar: PartSprite; shinFar: PartSprite;
  sleigh: PartSprite; sack: PartSprite; gifts: PartSprite[]; santa: PartSprite; santaHead: PartSprite; pompom: PartSprite; eyesOpen: PartSprite; eyesShut: PartSprite; upper: PartSprite; fore: PartSprite; hand: PartSprite; halo: Record<'head' | 'upper' | 'fore' | 'hand', PartSprite>;
}

const T_LEN = 38, SH_LEN = 44;           // muslo y caña (px de sprite)
/* anclas dentro del sprite del torso */
const T_ROOT = { x: 82, y: 66 }, T_SHOULDER = { x: 116, y: 80 }, T_HIP = { x: 50, y: 80 }, T_NECK = { x: 142, y: 24 };
const T_TAIL = { x: 30, y: 57 };
const HEAD_PIV = { x: 14, y: 32 }, HEAD_PIV_AV = { x: 14, y: 38 }, ANT_PIV = { x: 20, y: 78 };
const HALO_R = 3.6;                       // grosor (px) del contorno oscuro del convoy
const SL_ROOT = { x: 96, y: 108 };
const SACK_PIV = { x: 50, y: 104 };

function makeParts(style: StyleId): Parts {
  const digit = style === 'digitos', av = style === 'avatar';
  /** Rasteriza una forma con el estilo activo: dígitos (paleta) o material (resto de estilos). */
  const rp = (w: number, h: number, draw: Draw, pal: Palette, step: number, glyph: number, tag: Tag, soft = false): PartSprite => digit ? digitPart(w, h, draw, pal, step, glyph, DIG) : rasterPart(style as Exclude<StyleId, 'digitos'>, w, h, draw, tag, soft, av ? 4 : 2);
  const part = (w: number, h: number, draw: Draw, pal: Palette, tag: Tag, step = 6.2, glyph = 8.6, soft = false): PartSprite => rp(w, h, draw, pal, step, glyph, tag, soft);
  const torsoBase = part(180, 130, digit ? (g) => {
    blob(g, 82, 66, 54, 25); blob(g, 112, 68, 26, 27); blob(g, 50, 64, 26, 25);
    g.lineCap = 'round'; bar(g, 118, 58, 142, 26, 24);
  } : av ? (g) => {                                                  // avatar: barril redondo y mullido, cuello grueso
    g.beginPath(); g.moveTo(26, 68); g.bezierCurveTo(16, 40, 46, 26, 84, 28); g.bezierCurveTo(108, 29, 122, 32, 130, 26); g.bezierCurveTo(138, 18, 142, 12, 150, 10);
    g.lineTo(166, 26); g.bezierCurveTo(166, 42, 162, 52, 160, 62); g.bezierCurveTo(166, 88, 148, 110, 116, 110); g.bezierCurveTo(96, 112, 78, 108, 62, 108); g.bezierCurveTo(34, 108, 24, 94, 26, 68); g.closePath(); g.fill();
  } : (g) => {                                                       // cuerpo con cuello, pecho y grupa más naturales
    g.beginPath(); g.moveTo(26, 62); g.bezierCurveTo(32, 44, 60, 40, 84, 42); g.bezierCurveTo(100, 43, 112, 46, 121, 38); g.bezierCurveTo(129, 30, 134, 20, 143, 12);
    g.lineTo(159, 22); g.bezierCurveTo(154, 36, 150, 48, 147, 62); g.bezierCurveTo(148, 76, 138, 94, 114, 95); g.bezierCurveTo(96, 93, 80, 88, 66, 91);
    g.bezierCurveTo(48, 93, 30, 86, 26, 72); g.closePath(); g.fill();
  }, PAL.cobalt, 'deer');
  const belly = av ? part(180, 130, (g) => { g.beginPath(); g.moveTo(160, 54); g.bezierCurveTo(166, 88, 148, 110, 116, 110); g.bezierCurveTo(96, 112, 78, 108, 66, 106); g.bezierCurveTo(80, 88, 110, 84, 132, 72); g.bezierCurveTo(146, 64, 152, 58, 160, 54); g.closePath(); g.fill(); }, PAL.cobalt, 'cream') : null;
  const torsoFull = belly ? compose(180, 130, [torsoBase, belly]) : torsoBase;
  // rabo: pequeño penacho que sale hacia atrás y arriba (pivote en la grupa, abajo a la derecha del sprite) con la punta clara
  const tailD: Draw = (g) => { g.beginPath(); g.moveTo(46, 50); g.bezierCurveTo(32, 54, 16, 44, 9, 22); g.bezierCurveTo(20, 28, 32, 32, 50, 36); g.closePath(); g.fill(); blob(g, 13, 18, 9, 13, 0.55); };
  const tailTip: Draw = (g) => { blob(g, 11, 15, 7.2, 10.5, 0.55); };
  const tail = compose(60, 60, [rp(60, 60, tailD, PAL.cobalt, 4.4, 6.2, 'deer'), rp(60, 60, tailTip, { body: [C.sky, 1], lit: [C.sky, 1], shade: [C.sky, 0.8] }, 3.6, 5.2, av ? 'cream' : 'white')]);
  const headD: Draw = (g) => { blob(g, 32, 30, 19, 14, 0.3); blob(g, 56, 40, 17, 10, 0.28); blob(g, 22, 12, 5.5, 12, -0.5); };
  const head = digit ? part(84, 66, headD, PAL.cobalt, 'deer')
    : av ? ((): PartSprite => {                                      // avatar: cabeza grande, hocico crema, nariz roja, ojos enormes y orejas
      const hp = (draw: Draw, tag: Tag): PartSprite => rp(96, 78, (g) => { g.save(); g.translate(0, 6); draw(g); g.restore(); }, PAL.cobalt, 6, 8, tag);
      return compose(96, 78, [
        hp((g) => { blob(g, 52, 12, 8, 13, 0.55); }, 'deerFar'),
        hp((g) => { blob(g, 34, 32, 25, 22, 0.1); blob(g, 20, 14, 9.5, 14.5, -0.55); }, 'deer'),
        hp((g) => { blob(g, 62, 46, 22, 15, 0.22); }, 'cream'),
        hp((g) => { blob(g, 20, 15, 5, 9.5, -0.55); }, 'earIn'),
        hp((g) => { blob(g, 79, 43, 10.5, 9.2, 0.2); }, 'rnose'),
        hp((g) => { blob(g, 46, 28, 8.6, 9.8, 0.1); }, 'eyeW'),
        hp((g) => { blob(g, 48.6, 29.6, 4.8, 5.2); }, 'iris'),
        hp((g) => { blob(g, 49, 30, 2.6, 2.9); }, 'eye'),
        hp((g) => { blob(g, 50.4, 27.6, 1.5, 1.5); }, 'eyeW'),
        hp((g) => { g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.arc(46, 29, 9.6, Math.PI * 1.12, Math.PI * 1.92); g.stroke(); }, 'eye'),                         // párpado superior
        hp((g) => { g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(63, 55); g.quadraticCurveTo(71, 61, 81, 54); g.stroke(); }, 'eye'),            // sonrisa
        hp((g) => { blob(g, 74, 50, 3.4, 4.2, 0.2); }, 'cheek')
      ]);
    })()
    : compose(84, 66, [rp(84, 66, headD, PAL.cobalt, 6, 8, 'deer'), rp(84, 66, (g) => { blob(g, 38, 27, 2.6, 2.6); }, PAL.ink, 6, 8, 'eye'), rp(84, 66, (g) => { blob(g, 70, 44, 3.6, 2.8, 0.28); }, PAL.ink, 6, 8, 'nose')]);
  const aw = digit ? 1 : av ? 1.85 : 0.72;
  const ant = (g: CanvasRenderingContext2D, ox: number, oy: number): void => {
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 6.5 * aw; g.beginPath();
    g.moveTo(ANT_PIV.x + ox, ANT_PIV.y + oy); g.bezierCurveTo(8 + ox, 56 + oy, 6 + ox, 34 + oy, 26 + ox, 8 + oy); g.stroke();
    for (const [x0, y0, x1, y1] of [[13, 58, -2, 48], [14, 42, 34, 34], [20, 22, 38, 14], [24, 14, 14, 0]] as const) bar(g, x0 + ox, y0 + oy, x1 + ox, y1 + oy, 5.5 * aw);
  };
  const antlers = part(84, 100, (g) => { ant(g, 10, av ? 10 : 4); }, PAL.cobalt, 'antler', 5.6, 7.8);
  const thighPath = (g: CanvasRenderingContext2D): void => {
    g.beginPath();
    if (digit) { g.moveTo(3, 3); g.quadraticCurveTo(15, -4, 27, 3); g.lineTo(23, 26); g.quadraticCurveTo(21, 36, 19, 40); g.lineTo(10, 40); g.quadraticCurveTo(7, 30, 4, 18); }
    else if (av) { g.moveTo(3, 4); g.quadraticCurveTo(15, -5, 27, 4); g.lineTo(23, 26); g.quadraticCurveTo(22, 36, 21, 43); g.quadraticCurveTo(15, 52, 9, 43); g.quadraticCurveTo(8, 34, 5, 20); }
    else { g.moveTo(6, 4); g.quadraticCurveTo(15, -3, 24, 4); g.lineTo(20, 26); g.quadraticCurveTo(19, 36, 19, 43); g.quadraticCurveTo(15, 51, 11, 43); g.quadraticCurveTo(11, 36, 8, 22); }
    g.closePath(); g.fill();
  };
  const shinPath = (g: CanvasRenderingContext2D): void => {
    g.beginPath();
    if (digit) { g.moveTo(3, 0); g.lineTo(15, 0); g.lineTo(14, 34); g.lineTo(17, 44); g.quadraticCurveTo(9, 52, 0, 44); g.lineTo(4, 34); }
    else if (av) { g.moveTo(2.5, 8); g.quadraticCurveTo(2.5, -1, 10, -1); g.quadraticCurveTo(17.5, -1, 17.5, 8); g.lineTo(14.5, 32); g.lineTo(18.5, 41); g.quadraticCurveTo(10, 51, 1.5, 41); g.lineTo(5.5, 32); }
    else { g.moveTo(5, 7); g.quadraticCurveTo(5, 0, 10, 0); g.quadraticCurveTo(15, 0, 15, 7); g.lineTo(12.5, 34); g.lineTo(15.5, 43); g.quadraticCurveTo(10, 51, 4, 43); g.lineTo(7.5, 34); }
    g.closePath(); g.fill();
  };
  const hoofOnly: Draw = (g) => { g.save(); g.beginPath(); g.rect(0, 40, 20, 14); g.clip(); shinPath(g); g.restore(); };
  const leg2 = (draw: Draw, w: number, h: number, tag: Tag, hoof: boolean): PartSprite => {
    const body = part(w, h, draw, tag === 'deerFar' ? FAR : PAL.cobalt, tag, 6.2, 8.6, true);
    return hoof ? compose(w, h, [body, part(w, h, hoofOnly, PAL.ink, 'hoof', 6.2, 8.6, true)]) : body;
  };
  const thigh = part(30, 52, thighPath, PAL.cobalt, 'deer', 6.2, 8.6, true), shin = leg2(shinPath, 20, 54, 'deer', av);
  const thighFar = part(30, 52, thighPath, FAR, 'deerFar', 6.2, 8.6, true), shinFar = leg2(shinPath, 20, 54, 'deerFar', av);

  const sleighRun: Draw = (g) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.lineWidth = 7; g.beginPath(); g.moveTo(10, 112); g.lineTo(144, 112); g.bezierCurveTo(168, 112, 182, 98, 178, 78); g.bezierCurveTo(176, 66, 164, 66, 164, 74); g.stroke();
    bar(g, 42, 112, 42, 86, 6); bar(g, 116, 112, 116, 86, 6);
    g.lineWidth = 7; g.beginPath(); g.arc(18, 34, 9, 0, Math.PI * 2); g.stroke();
  };
  const sleighBody: Draw = (g) => { g.beginPath(); g.moveTo(16, 38); g.quadraticCurveTo(14, 78, 44, 88); g.lineTo(128, 88); g.quadraticCurveTo(152, 84, 166, 58); g.quadraticCurveTo(170, 44, 160, 30); g.quadraticCurveTo(142, 52, 118, 48); g.quadraticCurveTo(62, 40, 16, 38); g.closePath(); g.fill(); };
  const sleigh = av ? compose(196, 126, [part(196, 126, sleighRun, PAL.cobalt, 'gold', 5.8, 8), part(196, 126, sleighBody, PAL.cobalt, 'sleigh', 5.8, 8)])
    : part(196, 126, (g) => { sleighRun(g); sleighBody(g); }, PAL.cobalt, 'sleigh', 5.8, 8);
  const sack = part(100, 112, (g) => {
    g.beginPath(); g.moveTo(14, 106); g.quadraticCurveTo(0, 74, 22, 56); g.quadraticCurveTo(26, 40, 40, 38); g.lineTo(62, 38); g.quadraticCurveTo(76, 40, 80, 56); g.quadraticCurveTo(100, 74, 86, 106); g.closePath(); g.fill();
    blob(g, 51, 38, 15, 8);
  }, FAR, 'sack', 5.6, 8);

  /* regalos (40×40): cuerpo, tapa más ancha, cinta y lazo en tonos distintos; tres diseños */
  const flat = (c: string, a = 1): Palette => ({ body: [c, a], lit: [c, a], shade: [c, a] });
  const gBody = (g: CanvasRenderingContext2D): void => { g.beginPath(); g.roundRect(6, 22, 28, 16.5, 2); g.fill(); };
  const gLid = (g: CanvasRenderingContext2D): void => { g.beginPath(); g.roundRect(3, 16, 34, 7.5, 2); g.fill(); };
  const gBand = (g: CanvasRenderingContext2D): void => { g.fillRect(17, 16, 6, 22.5); };
  const gBow = (g: CanvasRenderingContext2D): void => {      // lazo con dos lazadas huecas y dos colas
    g.lineWidth = 3.4; g.beginPath(); g.ellipse(12.5, 9.5, 6.4, 4.6, -0.55, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(27.5, 9.5, 6.4, 4.6, 0.55, 0, Math.PI * 2); g.stroke();
    g.lineCap = 'round'; bar(g, 19, 13, 14, 19, 3); bar(g, 21, 13, 26, 19, 3); blob(g, 20, 12.5, 3.4, 3);
  };
  const gKnot = (g: CanvasRenderingContext2D): void => { blob(g, 20, 12.5, 2.6, 2.4); };
  const gStripes = (g: CanvasRenderingContext2D): void => { g.save(); g.beginPath(); g.roundRect(6, 22, 28, 16.5, 2); g.clip(); g.lineWidth = 4; for (let x = -6; x < 44; x += 11) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 20, 18); g.stroke(); } g.restore(); };
  const gPom = (g: CanvasRenderingContext2D): void => { blob(g, 20, 9.5, 6.4, 5.6); blob(g, 13, 13, 3.6, 2.6, -0.5); blob(g, 27, 13, 3.6, 2.6, 0.5); };
  const GST = { step: 3.3, glyph: 4.3 };
  const gl = (draw: Draw, pal: Palette, tag: Tag): PartSprite => rp(40, 40, draw, pal, GST.step, GST.glyph, tag);
  const MID: Palette = { body: [C.ink, 1], lit: [C.far, 1], shade: [C.hillShade, 1] };
  const gifts = [
    compose(40, 40, [gl(gBody, MID, 'g0b'), gl(gLid, PAL.cobalt, 'g0l'), gl(gBand, flat(C.sky), 'g0r'), gl(gBow, flat(C.sky), 'g0r'), gl(gKnot, flat(C.far), 'g0r')]),
    compose(40, 40, [gl(gBody, { body: [C.sky, 1], lit: [C.sky, 1], shade: [C.far, 1] }, 'g1b'), gl(gLid, MID, 'g1l'), gl(gBand, flat(C.hillShade), 'g1r'), gl(gBow, flat(C.far), 'g1r'), gl(gKnot, flat(C.sky), 'g1r')]),
    compose(40, 40, [gl(gBody, { body: [C.far, 1], lit: [C.far, 1], shade: [C.hillShade, 1] }, 'g2b'), gl(gStripes, flat(C.sky), 'g2r'), gl(gLid, MID, 'g2l'), gl(gPom, flat(C.sky), 'g2r')])
  ];
  /* Papá Noel (90×130), por piezas para poder animarlo: cuerpo, cabeza (gorro, barba, cara), pompón, ojos y brazo de dos tramos con mano.
     Cada pieza que se mueve lleva un halo oscuro de dígitos para despegarla del saco y del respaldo. */
  const SW = 90, SHT = 130;
  const coat = (g: CanvasRenderingContext2D): void => { g.beginPath(); if (av) { g.moveTo(14, 130); g.quadraticCurveTo(8, 84, 26, 72); g.lineTo(64, 72); g.quadraticCurveTo(82, 84, 76, 130); } else { g.moveTo(22, 130); g.quadraticCurveTo(20, 80, 32, 72); g.lineTo(58, 72); g.quadraticCurveTo(70, 80, 68, 130); } g.closePath(); g.fill(); };
  const hat = (g: CanvasRenderingContext2D): void => { g.beginPath(); g.moveTo(av ? 24 : 27, av ? 42 : 40); g.lineTo(av ? 66 : 63, av ? 42 : 40); g.quadraticCurveTo(60, 16, 48, 4); g.quadraticCurveTo(68, 0, 80, 26); g.quadraticCurveTo(62, 14, 52, 20); g.closePath(); g.fill(); };
  const trim = (g: CanvasRenderingContext2D): void => {
    if (av) {                                                                       // avatar: ribete mullido, barba enorme, bigote rizado y cejas
      g.beginPath(); g.roundRect(17, 31, 56, 15, 7.5); g.fill();
      g.beginPath(); g.moveTo(21, 58); g.quadraticCurveTo(10, 106, 45, 106); g.quadraticCurveTo(80, 106, 69, 58); g.quadraticCurveTo(45, 78, 21, 58); g.fill();
      blob(g, 34, 62, 12, 6, 0.4); blob(g, 56, 62, 12, 6, -0.4); blob(g, 37, 47.4, 6.8, 2.9, -0.3); blob(g, 53, 47.4, 6.8, 2.9, 0.3);
      return;
    }
    g.beginPath(); g.roundRect(22, 36, 46, 12, 6); g.fill();                       // ribete del gorro
    g.beginPath(); g.moveTo(25, 58); g.quadraticCurveTo(17, 98, 45, 98); g.quadraticCurveTo(73, 98, 65, 58); g.quadraticCurveTo(45, 76, 25, 58); g.fill(); // barba
    blob(g, 36, 61, 10, 5.5, 0.35); blob(g, 54, 61, 10, 5.5, -0.35);               // bigote
  };
  const pomp = (g: CanvasRenderingContext2D): void => { if (av) blob(g, 82, 26, 11.5, 11.5); else blob(g, 81, 27, 9.5, 9.5); };
  const face = (g: CanvasRenderingContext2D): void => { if (av) blob(g, 45, 54, 18, 15); else blob(g, 45, 53, 16, 14); };
  const eyes = (g: CanvasRenderingContext2D): void => { blob(g, 39, 51, 2.8, 2.8); blob(g, 51, 51, 2.8, 2.8); };
  const lids = (g: CanvasRenderingContext2D): void => { if (av) { g.fillRect(34, 53, 9, 1.8); g.fillRect(48, 53, 9, 1.8); } else { g.fillRect(36, 50.4, 6.5, 1.6); g.fillRect(48, 50.4, 6.5, 1.6); } };
  const belt = (g: CanvasRenderingContext2D): void => { if (av) g.fillRect(14, 112, 62, 11); else { g.fillRect(22, 114, 46, 9); g.fillRect(40, 112, 12, 13); } };
  const WHITE: Palette = { body: [C.sky, 1], lit: [C.sky, 1], shade: [C.sky, 0.8] };        // barba, ribete, pompón, puño y manopla: lo más claro
  const FACE: Palette = { body: [C.sky, 0.3], lit: [C.sky, 0.42], shade: [C.sky, 0.2] };    // cara: velada, para que la barba y los ojos se lean
  const COAT: Palette = { body: [C.ink, 1], lit: [C.far, 1], shade: [C.hillShade, 1] };       // abrigo y mangas: tono medio, para que barba y puños destaquen
  const EYE: Palette = { body: [C.hill, 1], lit: [C.hill, 1], shade: [C.hill, 1] };
  const HALO: Palette = { body: [C.hill, 0.95], lit: [C.hill, 0.95], shade: [C.hill, 0.95] };
  /** Forma dilatada unos px: sirve de halo oscuro alrededor de una pieza. */
  const grow = (draw: Draw, r: number): Draw => (g): void => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); draw(g); g.restore(); } };
  const haloOf = (w: number, h: number, draw: Draw, r = 2.6): PartSprite => digit ? digitPart(w, h, grow(draw, r), HALO, 3.4, 4.6, DIG) : compose(w, h, []);
  const santa = compose(SW, SHT, av ? [
    rp(SW, SHT, coat, COAT, 4.4, 6.2, 'coat'), rp(SW, SHT, (g) => { g.beginPath(); g.roundRect(39, 72, 12, 58, 4); g.fill(); }, WHITE, 3.6, 5.2, 'white'),
    rp(SW, SHT, belt, EYE, 4.2, 6, 'belt'), rp(SW, SHT, (g) => { g.beginPath(); g.roundRect(37, 109, 16, 17, 3.5); g.fill(); }, WHITE, 3, 4.6, 'gold'),
    rp(SW, SHT, (g) => { g.beginPath(); g.roundRect(41.5, 113.5, 7, 8, 1.5); g.fill(); }, EYE, 2.6, 4, 'belt')
  ] : [rp(SW, SHT, coat, COAT, 4.4, 6.2, 'coat'), rp(SW, SHT, belt, EYE, 4.2, 6, 'belt')]);
  const headAll = (g: CanvasRenderingContext2D): void => { hat(g); trim(g); face(g); };
  const eraseFrom = (spr: PartSprite, ...draws: Draw[]): void => { const g = spr.c.getContext('2d') as CanvasRenderingContext2D; g.save(); g.scale(spr.c.width / spr.w, spr.c.height / spr.h); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const d of draws) d(g); g.restore(); };
  const headLayers = rp(SW, SHT, hat, PAL.cobalt, 3.8, 5.4, 'hat');
  const santaHead = compose(SW, SHT, [headLayers]);
  eraseFrom(santaHead, trim, face);                        // lo pálido borra lo de debajo y se dibuja con su tono
  { const g = santaHead.c.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(rp(SW, SHT, face, FACE, 3.4, 5, 'skin').c, 0, 0, santaHead.c.width, santaHead.c.height);
    if (av) g.drawImage(rp(SW, SHT, (k) => { blob(k, 31.5, 59.5, 6.6, 4.8); blob(k, 58.5, 59.5, 6.6, 4.8); }, WHITE, 3, 4.6, 'cheek').c, 0, 0, santaHead.c.width, santaHead.c.height);
    g.drawImage(rp(SW, SHT, trim, WHITE, 3.6, 5.2, 'white').c, 0, 0, santaHead.c.width, santaHead.c.height);
    if (av) g.drawImage(rp(SW, SHT, (k) => { blob(k, 45, 58.5, 6.6, 5.8); }, WHITE, 3, 4.6, 'snose').c, 0, 0, santaHead.c.width, santaHead.c.height); }
  const pompom = compose(SW, SHT, [rp(SW, SHT, pomp, WHITE, 3.4, 5, 'white')]);
  const eyesOpen = compose(SW, SHT, av ? [
    rp(SW, SHT, (g) => { blob(g, 38.5, 53, 4.8, 5.4); blob(g, 51.5, 53, 4.8, 5.4); }, WHITE, 2.4, 3.8, 'eyeW'),
    rp(SW, SHT, (g) => { blob(g, 39.2, 53.8, 3, 3.3); blob(g, 52.2, 53.8, 3, 3.3); }, WHITE, 2.4, 3.8, 'iris'),
    rp(SW, SHT, (g) => { blob(g, 39.4, 54, 1.6, 1.8); blob(g, 52.4, 54, 1.6, 1.8); }, WHITE, 2.4, 3.8, 'eye'),
    rp(SW, SHT, (g) => { blob(g, 40.6, 52, 0.95, 0.95); blob(g, 53.6, 52, 0.95, 0.95); }, WHITE, 2.4, 3.8, 'eyeW')
  ] : [rp(SW, SHT, eyes, EYE, 2.4, 3.8, 'eye')]);
  const eyesShut = compose(SW, SHT, [rp(SW, SHT, lids, EYE, 2.2, 3.4, 'eye')]);
  // brazo: manga con puño blanco, antebrazo y mano (manopla con pulgar); cada tramo con su pivote en (6,9)
  const upperD: Draw = (g) => { g.lineCap = 'round'; bar(g, 6, 9, 25, 9, av ? 12 : 10); };
  const foreD: Draw = (g) => { g.lineCap = 'round'; bar(g, 6, 9, 22, 9, av ? 10.5 : 8.6); };
  const cuffD: Draw = (g) => { g.beginPath(); if (av) g.roundRect(17.5, 1.5, 8.5, 15, 4.2); else g.roundRect(19, 3, 6, 12, 3); g.fill(); };
  const handD: Draw = (g) => { if (av) { blob(g, 11, 10, 7.4, 7.6); blob(g, 8, 3.2, 3.2, 4.8, -0.4); } else { blob(g, 11, 10, 6.4, 6.6); blob(g, 8.5, 3.6, 2.8, 4.4, -0.4); } };
  const upper = compose(32, 18, [rp(32, 18, upperD, COAT, 3.8, 5.4, 'coat')]);
  const fore = compose(32, 18, [rp(32, 18, foreD, COAT, 3.8, 5.4, 'coat'), rp(32, 18, cuffD, WHITE, 3.2, 4.8, 'white')]);
  const hand = compose(22, 20, [rp(22, 20, handD, WHITE, 3.0, 5, 'white')]);
  const halo = { head: haloOf(SW, SHT, headAll, 2.4), upper: haloOf(32, 18, upperD, 2.4), fore: haloOf(32, 18, (g) => { foreD(g); cuffD(g); }, 2.4), hand: haloOf(22, 20, handD, 2.2) };
  return { torso: torsoFull, tail, head, antlers, thigh, shin, thighFar, shinFar, sleigh, sack, gifts, santa, santaHead, pompom, eyesOpen, eyesShut, upper, fore, hand, halo };
}

/* ───────────────────────── suelo ───────────────────────── */
function paintGround(): { front: HTMLCanvasElement } {
  const make = (): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = DW; c.height = SH; return [c, c.getContext('2d') as CanvasRenderingContext2D]; };
  const fillDigits = (g: CanvasRenderingContext2D, edge: (x: number) => number, pal: Palette, sx: number, sy: number, glyph: number, solid: string | null): void => {
    const cloud = sampleMask((m) => { m.beginPath(); m.moveTo(0, SH + 2); for (let x = 0; x <= DW; x += 8) m.lineTo(x, edge(x) - OY); m.lineTo(DW, SH + 2); m.closePath(); m.fill(); }, sx, sy, DIG.length, sx * 0.5, DW, SH);
    if (solid) { g.fillStyle = solid; g.beginPath(); g.moveTo(0, SH + 2); for (let x = 0; x <= DW; x += 8) g.lineTo(x, edge(x) - OY + 1.5); g.lineTo(DW, SH + 2); g.closePath(); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${glyph}px "DM Sans", system-ui, sans-serif`;
    for (let i = 0; i < cloud.x.length; i++) {
      const [col, al] = [pal.body, pal.lit, pal.shade][cloud.kind[i] as number] as [string, number];
      g.fillStyle = col; g.globalAlpha = al; g.fillText(DIG[cloud.ch[i] as number] ?? '2', cloud.x[i] as number, (cloud.y[i] as number) + 0.4);
    }
    g.globalAlpha = 1;
  };
  const [front, fg] = make();
  fillDigits(fg, groundY, PAL.sky, 6.4, 5.6, 9.2, C.hill);
  // lomo: la sombra suave del pliegue sigue cruzando el suelo
  fg.globalCompositeOperation = 'source-atop';
  for (const [x0, x1, a0, a1] of [[TW - 110, TW, 0, 0.1], [TW, TW + 110, 0.1, 0]] as const) {
    const gr = fg.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, `rgba(11,11,13,${a0})`); gr.addColorStop(1, `rgba(11,11,13,${a1})`);
    fg.fillStyle = gr; fg.fillRect(x0, 0, x1 - x0, SH);
  }
  fg.globalCompositeOperation = 'source-over';
  return { front };
}

/* ───────────────────────── actores ───────────────────────── */
interface Puff { x: number; y: number; vx: number; vy: number; age: number; life: number; ch: number }
interface Gift { x: number; y: number; vx: number; vy: number; rot: number; vr: number; design: number; age: number; bounces: number; rest: boolean; ttl: number }
interface Leg { off: number; front: boolean; far: boolean }
const LEGS: Leg[] = [
  { off: 0.1, front: true, far: true }, { off: 0.6, front: false, far: true },
  { off: 0, front: true, far: false }, { off: 0.5, front: false, far: false }
];
const STRIDE = 338;                // px recorridos por ciclo de zancada
const A_HIP = 0.46, K_FLEX = 1.0;

/**
 * Suelo de colinas de dígitos y trineo con dos renos que cruzan la carta de lado a lado.
 * El galope depende de la distancia recorrida (los cascos no patinan). Si se pulsa el trineo, cae un regalo del saco.
 */
export class Scene {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private P: Parts;
  private style: StyleId = 'digitos';
  /** Estilo de las piezas 2D: `modelo3d` reutiliza las de `digitos` (renos y trineo) y solo cambia a Papá Noel. */
  private base: StyleId = 'digitos';
  private santa3d?: Santa3D;
  private cache = new Map<StyleId, Parts>();
  private readonly ground: { front: HTMLCanvasElement };
  private readonly dig: HTMLCanvasElement[];
  private live = false;
  private reduced = false;
  private t = 0;
  private fade = 0;
  private mode: 'wait' | 'run' | 'pause' = 'wait';
  private wait = 0;
  private dir = 1;
  private lead = 0;
  private dist = 0;
  private puffs: Puff[] = [];
  gifts: Gift[] = [];
  private hop = 0; private squash = 0;
  private lastPaint = -1;
  private contact = [false, false, false, false, false, false, false, false];
  private box = { x0: 0, y0: 0, x1: 0, y1: 0, on: false };
  private minX = 0; private maxX = 0;
  private pMinX = 0; private pMaxX = 0;
  /** Cambios pendientes de subir en cada mitad. */
  dirtyL = true; dirtyR = true;
  /** Regalos soltados desde que se abrió (para pruebas). */
  dropped = 0;

  /** Capas auxiliares: el convoy se pinta aparte y se le añade un contorno oscuro (silueta desplazada) para que destaque sobre el árbol claro. */
  private layer = document.createElement('canvas'); private sil = document.createElement('canvas');
  /** Factor de resolución de los lienzos (2 en los estilos nuevos: más nitidez en pantallas retina). */
  private sc = 1;
  private shadows: Array<{ x: number; rx: number }> = [];
  private setScale(k: number): void {
    this.sc = k; for (const cv of [this.layer, this.sil, this.canvas]) { cv.width = Math.round(DW * k); cv.height = Math.round(SH * k); }
  }
  constructor() {
    this.canvas = document.createElement('canvas'); this.setScale(1);
    this.g = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.P = makeParts('digitos'); this.cache.set('digitos', this.P);
    this.ground = paintGround();
    this.dig = buildSprites(DIG);
  }

  /** Cambia el estilo visual del convoy (las piezas se generan la primera vez y se guardan). */
  setStyle(s: StyleId): void {
    if (s === this.style) return;
    this.style = s; this.base = s === 'modelo3d' ? 'digitos' : s;
    let p = this.cache.get(this.base); if (!p) { p = makeParts(this.base); this.cache.set(this.base, p); }
    if (s === 'modelo3d' && !this.santa3d) {
      const s3 = this.santa3d = new Santa3D();
      s3.load().then(() => { this.lastPaint = -1; this.markAll(); if (this.live) this.paint(); }).catch(() => { this.santa3d = undefined; });   // si no hay WebGL se queda el Papá Noel 2D
    }
    this.P = p; this.setScale(this.base === 'digitos' ? 1 : 2); this.lastPaint = -1; this.markAll(); this.paint();
  }
  getStyle(): StyleId { return this.style; }

  /** Se retira con un fundido (al cerrar la tarjeta). */
  leave(): void { this.leaving = true; }
  private leaving = false;

  hide(): void { this.live = false; this.leaving = false; this.g.clearRect(0, 0, DW, SH); this.markAll(); this.gifts = []; this.puffs = []; this.queue = []; this.box.on = false; }

  show(reduced: boolean): void {
    this.reduced = reduced; this.live = true; this.leaving = false; this.t = 0; this.fade = reduced ? 1 : 0; this.mode = 'wait'; this.wait = reduced ? 0 : 1.7;
    this.dir = 1; this.lead = -60; this.dist = 0; this.gifts = []; this.puffs = []; this.queue = []; this.dropped = 0; this.lastPaint = -1;
    if (reduced) { this.mode = 'pause'; this.lead = DW * 0.62; this.dir = 1; this.dist = 0; }
    this.markAll(); this.paint();
  }

  private markAll(): void { this.dirtyL = this.dirtyR = true; }

  /** ¿Hay trineo bajo el punto (doble página)? */
  over(x: number, y: number): boolean { const b = this.box; return this.live && b.on && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1; }

  /** Pulsación: si cae sobre el trineo suelta un regalo y devuelve true. */
  tap(x: number, y: number): boolean {
    if (!this.over(x, y)) return false;
    const sp = this.mode === 'run' ? 350 * this.dir : 0;
    const gx = this.box.x0 + (this.box.x1 - this.box.x0) * (this.dir > 0 ? 0.36 : 0.64), gy = this.box.y0 + 30;
    const g: Gift = { x: gx, y: gy, vx: sp * 0.85 + rand(-45, 45), vy: this.reduced ? 0 : -430, rot: rand(-0.4, 0.4), vr: rand(-4, 4), design: Math.floor(Math.random() * 3), age: 0, bounces: 0, rest: false, ttl: 8.4 };
    if (this.reduced) { g.y = groundY(g.x) - 16; g.rest = true; g.vx = 0; g.vr = 0; }
    this.gifts.push(g); if (this.gifts.length > 30) this.gifts.shift();
    this.squash = 1; this.hop = 1; this.dropped++;
    this.lastPaint = -1;
    return true;
  }

  private queue: Array<{ at: number; x: number; y: number; vx: number; vy: number }> = [];
  /**
   * Explosión de regalos: `n` regalos salen disparados en abanico desde (x, y) (coordenadas de doble página), en tandas rápidas,
   * rebotan y se quedan en el suelo un buen rato. El trineo da un brinco y suelta nieve.
   */
  burst(x: number, y: number, n = 16): void {
    if (!this.live) return;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5, ang = -Math.PI / 2 + (u - 0.5) * 2.3 + rand(-0.12, 0.12), v = rand(560, 980);
      this.queue.push({ at: this.t + i * 0.035 + rand(0, 0.03), x: x + rand(-16, 16), y: y + rand(-6, 6), vx: Math.cos(ang) * v * 0.85, vy: Math.sin(ang) * v * 0.82 });
    }
    this.hop = 1; this.squash = 1; this.spawnPuffs(x, y + 20, 10, 140); this.lastPaint = -1;
  }
  private flushQueue(): void {
    if (!this.queue.length) return;
    const rest: typeof this.queue = [];
    for (const q of this.queue) {
      if (q.at > this.t) { rest.push(q); continue; }
      const g: Gift = { x: q.x, y: q.y, vx: q.vx, vy: q.vy, rot: rand(-0.6, 0.6), vr: rand(-9, 9), design: Math.floor(Math.random() * 3), age: 0, bounces: 0, rest: false, ttl: 14 };
      if (this.reduced) { g.x = q.x + q.vx * 0.25; g.y = groundY(g.x) - 16; g.rest = true; g.vx = 0; g.vr = 0; g.vy = 0; }
      this.gifts.push(g); if (this.gifts.length > 30) this.gifts.shift();
      this.spawnPuffs(q.x, q.y, 1, 60);
    }
    this.queue = rest;
  }

  update(dt: number): void {
    if (!this.live || this.frozen) return;
    dt = Math.min(dt, 0.05); this.t += dt;
    if (this.leaving) { this.fade -= dt / 0.55; if (this.fade <= 0) { this.hide(); return; } }
    else if (this.fade < 1) this.fade = Math.min(1, this.fade + dt / 0.9);
    this.hop = Math.max(0, this.hop - dt * 3.2); this.squash = Math.max(0, this.squash - dt * 2.6);
    // carrera
    if (!this.reduced) {
      if (this.mode === 'wait') { this.wait -= dt; if (this.wait <= 0) { this.mode = 'run'; this.dir = 1; this.lead = -60; } }
      else if (this.mode === 'run') {
        const e = Math.min(1, this.runT() / 1.4), v = 350 * (0.35 + 0.65 * (e * e * (3 - 2 * e)));
        this.lead += this.dir * v * dt; this.dist += v * dt; this.mt += dt;
        if ((this.dir > 0 && this.lead > DW + 1000) || (this.dir < 0 && this.lead < -1000)) { this.mode = 'pause'; this.wait = 1.3; }
      } else {
        this.wait -= dt;
        if (this.wait <= 0) { this.dir = -this.dir; this.lead = this.dir > 0 ? -60 : DW + 60; this.mode = 'run'; this.mt = 0; }
      }
    }
    this.flushQueue();
    // regalos
    for (const g of this.gifts) {
      g.age += dt;
      if (g.rest) continue;
      g.vy += 1800 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.rot += g.vr * dt;
      if (g.ttl > 10 && g.y < OY + 24 && g.vy < 0) { g.y = OY + 24; g.vy *= -0.25; }     // techo de la franja: los regalos del estallido no se cortan
      const gy = groundY(g.x) - 14;
      if (g.y >= gy) {
        g.y = gy;
        if (g.vy > 160 && g.bounces < 3) { g.vy *= g.ttl > 10 ? -0.5 : -0.38; g.vx *= 0.55; g.vr *= 0.5; g.bounces++; this.spawnPuffs(g.x, gy + 12, 3, 40); }
        else { g.vy = 0; g.vx = 0; g.vr = 0; g.rest = true; g.rot = Math.round(g.rot / (Math.PI / 2)) * 0.12; }
      }
    }
    this.gifts = this.gifts.filter((g) => g.age < g.ttl);
    // polvo de nieve
    for (const p of this.puffs) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 30 * dt; p.vx *= 0.97; }
    this.puffs = this.puffs.filter((p) => p.age < p.life);
    const moving = this.mode === 'run' || this.queue.length > 0 || this.gifts.length > 0 || this.puffs.length > 0 || this.fade < 1 || this.hop > 0 || this.squash > 0;
    if (!moving && this.lastPaint >= 0) return;
    if (this.lastPaint < 0 || this.base !== 'digitos' || this.t - this.lastPaint >= 1 / 30) { this.lastPaint = this.t; this.paint(); }
  }

  private mt = 0;
  private frozen = false;
  private runT(): number { return this.mt; }

  private spawnPuffs(x: number, y: number, n: number, spread: number): void {
    for (let i = 0; i < n && this.puffs.length < 40; i++) this.puffs.push({ x: x + rand(-4, 4), y, vx: rand(-spread, spread) * 0.5 - this.dir * 20, vy: rand(-45, -15), age: 0, life: rand(0.5, 0.9), ch: Math.floor(Math.random() * 4) });
  }

  /* ───── dibujo ───── */
  private img(g: CanvasRenderingContext2D, p: PartSprite, px: number, py: number): void { g.drawImage(p.c, -px, -py, p.w, p.h); }

  /** Papá Noel (origen en los pies): cuerpo, cabeza con cabeceo y pompón con retardo, parpadeo y brazo de dos tramos que saluda. */
  private santaFigure(g: CanvasRenderingContext2D, bounce: number): void {
    const P = this.P, t = this.reduced ? 0 : this.t, AX = 45, AY = 128;
    const wave = (o = 0): number => Math.sin(t * 7 - o);
    this.img(g, P.santa, AX, AY);
    // cabeza: cabeceo leve alrededor del cuello + pompón péndulo
    const nod = this.reduced ? 0 : Math.sin(t * 3.1) * 0.022 + bounce * 0.012;
    g.save(); g.translate(45 - AX, 72 - AY); g.rotate(nod); g.translate(-(45 - AX), -(72 - AY));
    this.img(g, P.halo.head, AX, AY); this.img(g, P.santaHead, AX, AY);
    g.save(); g.translate(78 - AX, 25 - AY); g.rotate(this.reduced ? 0 : Math.sin(t * 3.1 - 1.1) * 0.2 + Math.sin(t * 7.3) * 0.05); g.translate(-(78 - AX), -(25 - AY)); this.img(g, P.pompom, AX, AY); g.restore();
    const blink = !this.reduced && (t % 3.6) > 3.48;      // cierra los ojos ~120 ms cada 3,6 s
    this.img(g, blink ? P.eyesShut : P.eyesOpen, AX, AY);
    g.restore();
    // brazo: hombro → codo → muñeca, cada tramo con su desfase para un saludo suelto
    g.save(); g.translate(72 - AX, 70 - AY); g.rotate(-0.32 + 0.12 * wave());
    this.img(g, P.halo.upper, 6, 9); this.img(g, P.upper, 6, 9);
    g.translate(19, 0); g.rotate(-0.85 + 0.5 * wave(0.7));
    this.img(g, P.halo.fore, 6, 9); this.img(g, P.fore, 6, 9);
    g.translate(16, 0); g.rotate(0.28 * wave(1.5));
    this.img(g, P.halo.hand, 4, 10); this.img(g, P.hand, 4, 10);
    g.restore();
  }

  /** Papá Noel del modelo 3D (origen en la línea del cinturón; cuerpo cortado ahí: el resto queda dentro del trineo). */
  private santa3dFigure(g: CanvasRenderingContext2D): void {
    const s3 = this.santa3d as Santa3D, K = S3.k;
    s3.render(this.reduced ? S3.still : this.t);
    // el borde inferior (corte del cuerpo) se disuelve para fundirse con el trineo
    if (!this.fadeCv) { this.fadeCv = document.createElement('canvas'); this.fadeCv.width = s3.w; this.fadeCv.height = s3.h; }
    const f = this.fadeCv, fg = f.getContext('2d') as CanvasRenderingContext2D;
    fg.globalCompositeOperation = 'source-over'; fg.clearRect(0, 0, f.width, f.height); fg.drawImage(s3.canvas, 0, 0);
    const H = f.height, cutPx = (S3.y1 - S3.cut) * S3.ppu, fh = 0.16 * S3.ppu;
    const gr = fg.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop((cutPx - fh) / H, 'rgba(0,0,0,1)'); gr.addColorStop(cutPx / H, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    fg.globalCompositeOperation = 'destination-in'; fg.fillStyle = gr; fg.fillRect(0, 0, f.width, H);
    g.drawImage(f, S3.x0 * K + S3.ox, -(S3.y1 - S3.cut) * K + S3.oy, (S3.x1 - S3.x0) * K, (S3.y1 - S3.y0) * K);
  }
  private fadeCv?: HTMLCanvasElement;

  private paint(): void {
    const g = this.g;
    const sc = this.sc;
    g.setTransform(sc, 0, 0, sc, 0, 0); g.clearRect(0, 0, DW, SH);
    g.globalAlpha = this.fade; const rise = (1 - this.fade) * 40;
    this.minX = 1e9; this.maxX = -1e9; this.shadows = [];
    const lg = this.layer.getContext('2d') as CanvasRenderingContext2D;
    lg.setTransform(sc, 0, 0, sc, 0, 0); lg.clearRect(0, 0, DW, SH);
    lg.save(); lg.translate(0, -OY + rise);
    if (this.mode === 'run' || this.reduced) this.drawConvoy(lg);
    this.drawGifts(lg);
    lg.restore();
    if (this.minX < this.maxX) {   // solo la franja ocupada por el convoy y los regalos
      const bx = Math.max(0, Math.floor(this.minX - 14)), bw = Math.min(DW, Math.ceil(this.maxX + 14)) - bx;
      if (bw > 0) {
        const sg = this.sil.getContext('2d') as CanvasRenderingContext2D;
        sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'source-over'; sg.clearRect(bx * sc, 0, bw * sc, SH * sc);
        sg.drawImage(this.layer, bx * sc, 0, bw * sc, SH * sc, bx * sc, 0, bw * sc, SH * sc); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = SILHOUETTE[this.base][1]; sg.fillRect(bx * sc, 0, bw * sc, SH * sc);
        const prevA = g.globalAlpha; g.globalAlpha = prevA * SILHOUETTE[this.base][0];
        if (SILHOUETTE[this.base][0] > 0) for (const [r, n] of (this.base === 'digitos' ? [[HALO_R, 12], [HALO_R * 0.55, 8], [HALO_R * 1.5, 16]] : [[HALO_R, 10]]) as ReadonlyArray<readonly [number, number]>) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r; g.drawImage(this.sil, bx * sc, 0, bw * sc, SH * sc, bx + Math.cos(a) * r, Math.sin(a) * r, bw, SH); }
        if (SILHOUETTE[this.base][0] > 0) g.drawImage(this.sil, bx * sc, 0, bw * sc, SH * sc, bx, 0, bw, SH);
        g.globalAlpha = prevA;
      }
    }
    if (this.base !== 'digitos') this.drawShadows(g, rise);
    g.drawImage(this.layer, 0, 0, DW, SH);
    g.drawImage(this.ground.front, 0, rise);
    g.save(); g.translate(0, -OY + rise); this.drawPuffs(g); g.restore();
    g.globalAlpha = 1;
    const x0 = Math.min(this.minX, this.pMinX), x1 = Math.max(this.maxX, this.pMaxX);
    if (this.fade < 1) { this.dirtyL = this.dirtyR = true; } else if (x1 >= x0) { if (x0 < TW) this.dirtyL = true; if (x1 > TW) this.dirtyR = true; }
    this.pMinX = this.minX; this.pMaxX = this.maxX;
  }

  /** Sombras suaves de contacto bajo los renos y el trineo (estilos con volumen). */
  private drawShadows(g: CanvasRenderingContext2D, rise: number): void {
    for (const s of this.shadows) {
      const y = groundY(s.x) - OY + rise + 2;
      g.save(); g.translate(s.x, y); g.scale(1, 0.14);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, s.rx); gr.addColorStop(0, 'rgba(3,21,107,0.5)'); gr.addColorStop(1, 'rgba(3,21,107,0)');
      g.globalAlpha *= 1; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, s.rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  private note(x0: number, x1: number): void { if (x0 < this.minX) this.minX = x0; if (x1 > this.maxX) this.maxX = x1; }

  private drawConvoy(g: CanvasRenderingContext2D): void {
    const d = this.dir;
    const phi = (this.dist / STRIDE) * Math.PI * 2;
    const offs = [0, -310, -750];
    const nat = this.base !== 'digitos', run = this.mode === 'run' && !this.reduced;
    const xs = offs.map((o, i) => this.lead + d * o + (nat && run ? d * 2.6 * Math.sin(2 * (phi + (i === 1 ? 0.27 * Math.PI * 2 : 0)) + 0.5) : 0));   // la manada avanza a tirones suaves, como en un galope real
    if (this.reduced) { this.box.on = false; }
    // arneses (bajo los renos)
    const gy = (x: number): number => groundY(x);
    this.shadows.push({ x: xs[0] as number, rx: 125 }, { x: xs[1] as number, rx: 125 }, { x: xs[2] as number, rx: 175 });
    this.reindeer(g, xs[0] as number, phi, 0);
    this.reindeer(g, xs[1] as number, phi, 0.27);
    // trineo
    const sx = xs[2] as number, sp = slopeAt(sx);
    const bounce = (run ? Math.sin(phi * 2 + 0.6) * (nat ? 2.4 : 1.2) + (nat ? Math.sin(phi * 4 + 1.1) * 0.7 : 0) : 0) - (this.hop > 0 ? Math.sin((1 - this.hop) * Math.PI) * 11 : 0);
    const sy = gy(sx) - 4 * S + bounce;
    const SS = S * 1.25;
    g.save(); g.translate(sx, sy); g.rotate(sp + (nat && run ? 0.026 * Math.sin(phi * 2 + 1.9) + 0.012 * Math.sin(phi + 0.3) : 0)); g.scale(d * SS, SS);
    this.img(g, this.P.sleigh, SL_ROOT.x, SL_ROOT.y);
    // saco con tres regalos asomando
    const sq = 1 - 0.2 * Math.sin(Math.min(1, this.squash) * Math.PI) * (this.squash > 0 ? 1 : 0) + (nat && run ? 0.03 * Math.sin(phi * 2 + 2.4) : 0);
    g.save(); g.translate(-30, -26); g.scale((1 + (1 - sq) * 0.7) * 0.86, sq * 0.86);
    for (const [gi, gx, gyy, rot, sc] of [[0, 30, 36, -0.25, 1], [1, 68, 34, 0.3, 0.95], [2, 49, 14, 0.05, 0.9]] as const) {
      g.save(); g.translate(gx - SACK_PIV.x, gyy - SACK_PIV.y); g.rotate(rot); g.scale(sc * 1.12, sc * 1.12); this.img(g, this.P.gifts[gi] as PartSprite, 20, 30); g.restore();
    }
    this.img(g, this.P.sack, SACK_PIV.x, SACK_PIV.y);
    g.restore();
    // Papá Noel sentado delante del saco, saludando
    g.save(); g.translate(40, -14); g.scale(1.12, 1.12); if (nat && run) g.rotate(0.035 * Math.sin(phi * 2 + 0.2) - 0.02); if (this.style === 'modelo3d' && this.santa3d?.ready) this.santa3dFigure(g); else this.santaFigure(g, bounce);
    g.restore();
    g.restore();
    // cajón de pulsación (doble página)
    const hw = 100 * SS;
    this.box = { x0: sx - hw, x1: sx + hw, y0: sy - 125 * SS, y1: sy + 10, on: true };
    this.note(sx - 260, sx + 260);
    // hilos del arnés
    const h1 = { x: (xs[0] as number) - d * 54 * S, y: gy(xs[0] as number) - 78 * S };
    const h2a = { x: (xs[1] as number) + d * 46 * S, y: gy(xs[1] as number) - 80 * S };
    const h2b = { x: (xs[1] as number) - d * 54 * S, y: gy(xs[1] as number) - 80 * S };
    const sl = { x: sx + d * 84 * SS, y: sy - 40 * SS };
    const sg = nat && run ? 12 + 5 * Math.sin(phi * 2 + 1.2) : 12;
    this.line(g, h2a, h1, sg); this.line(g, sl, h2b, sg);
  }

  private line(g: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, sag = 12): void {
    if (this.base !== 'digitos') {
      const cfg: Record<string, [string, number]> = { dibujo: ['#03156B', 2.2], realista: ['#2A1A10', 1.6], avatar: ['#3A2218', 1.8] };
      const [col, lw] = cfg[this.base] as [string, number];
      g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + sag, b.x, b.y); g.stroke(); g.restore();
      return;
    }
    const len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.round(len / 6));
    for (let i = 1; i < n; i++) {
      const u = i / n, sag = Math.sin(u * Math.PI) * 5;
      const spr = this.dig[(i % 4) * TONES.length + (i % 3 === 0 ? 2 : 0)] as HTMLCanvasElement;
      g.drawImage(spr, a.x + (b.x - a.x) * u - 4, a.y + (b.y - a.y) * u + sag - 4, 8, 8);
    }
  }

  /** Un reno completo con la fase de galope (ciclos = phi/2π + desfase). */
  private reindeer(g: CanvasRenderingContext2D, x: number, phi: number, off: number): void {
    const d = this.dir, P = this.P, pr = phi + off * Math.PI * 2;
    const nat = this.base !== 'digitos' && !this.reduced;
    const pitch = slopeAt(x) + (nat ? 0.05 * Math.sin(2 * pr + 0.8) + 0.012 * Math.sin(4 * pr + 0.3) : 0.035 * Math.sin(2 * pr + 0.8));
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    // pose de las patas
    const legs = LEGS.map((L) => {
      const u = pr + L.off * Math.PI * 2, hip = A_HIP * Math.sin(u) * (L.front ? 1 : 0.85), flex = K_FLEX * Math.max(0, Math.cos(u)) * (L.front ? 1 : 0.8) + 0.12;
      const a2 = hip - flex, ax = L.front ? T_SHOULDER.x : T_HIP.x, ay = 80;
      const fx = ax + T_LEN * Math.sin(hip) + SH_LEN * Math.sin(a2), fy = ay + T_LEN * Math.cos(hip) + SH_LEN * Math.cos(a2);
      return { L, hip, flex, ax, ay, fx, fy, u };
    });
    // el cuerpo se coloca para que el casco más bajo toque el suelo
    let ry = 1e9;
    for (const l of legs) {
      const lx = (l.fx - T_ROOT.x) * S * d, ly = (l.fy - T_ROOT.y) * S;
      const wx = x + lx * cp - ly * sp, wyOff = lx * sp + ly * cp;
      ry = Math.min(ry, groundY(wx) + 5 - wyOff);
    }
    // polvo cuando un casco toca el suelo
    legs.forEach((l, i) => {
      const down = Math.cos(l.u) < -0.2 && Math.cos(l.u) > -0.9; // apoyado
      const idx = i + (off > 0 ? 4 : 0);
      if (down && !this.contact[idx]) { this.contact[idx] = true; if (Math.random() < 0.45) { const lx = (l.fx - T_ROOT.x) * S * d; this.spawnPuffs(x + lx, groundY(x + lx) - 3, 2, 50); } }
      else if (!down) this.contact[idx] = false;
    });
    ry -= nat ? 3 * (0.5 + 0.5 * Math.sin(2 * pr - 0.9)) : 0;      // fase de vuelo del galope: el cuerpo sube un poco con las patas recogidas
    g.save(); g.translate(x, ry); g.rotate(pitch); g.scale(d * S, S);
    const leg = (l: typeof legs[number]): void => {
      const th = l.L.far ? P.thighFar : P.thigh, sh = l.L.far ? P.shinFar : P.shin;
      g.save(); g.translate(l.ax - T_ROOT.x, l.ay - T_ROOT.y + (l.L.far ? -2 : 0)); g.rotate(-l.hip);
      this.img(g, th, 15, 6);
      g.translate(0, T_LEN); g.rotate(l.flex); this.img(g, sh, 10, 4);
      g.restore();
    };
    for (const l of legs) if (l.L.far) leg(l);
    // rabo: sale de la grupa y se menea con el galope (más vivo cuanto más rápido)
    g.save(); g.translate(T_TAIL.x - T_ROOT.x, T_TAIL.y - T_ROOT.y); g.rotate(this.reduced ? 0 : 0.05 + 0.32 * Math.sin(2 * pr + 1.6) + 0.1 * Math.sin(5 * pr)); this.img(g, P.tail, 46, 50); g.restore();
    g.save(); g.translate(-T_ROOT.x, -T_ROOT.y); g.drawImage(P.torso.c, 0, 0, P.torso.w, P.torso.h); g.restore();
    // cabeza y astas con desfase respecto al trote
    const nod = -0.1 + (nat ? 0.1 * Math.sin(2 * pr + 0.6) + 0.025 * Math.sin(4 * pr + 1.4) : 0.07 * Math.sin(2 * pr + 0.6));
    g.save(); g.translate(T_NECK.x - T_ROOT.x, T_NECK.y - T_ROOT.y); g.rotate(nod);
    g.save(); g.translate(0, 0); g.rotate(-0.03 * Math.sin(2 * pr + 2));
    this.img(g, P.antlers, ANT_PIV.x + 6, ANT_PIV.y - 6); g.restore();
    if (nat) g.rotate(-0.05 * Math.sin(2 * pr + 1.5));            // la cabeza llega con un pequeño retardo sobre el cuello
    { const hp = this.base === 'avatar' ? HEAD_PIV_AV : HEAD_PIV; this.img(g, P.head, hp.x, hp.y); } g.restore();
    for (const l of legs) if (!l.L.far) leg(l);
    g.restore();
    this.note(x - 240, x + 240);
  }

  private drawGifts(g: CanvasRenderingContext2D): void {
    for (const k of this.gifts) {
      const a = k.age > k.ttl - 1.6 ? clamp(1 - (k.age - (k.ttl - 1.6)) / 1.5, 0, 1) : 1;
      g.save(); g.globalAlpha *= a; g.translate(k.x, k.y); g.rotate(k.rot); g.scale(1.18, 1.18);
      this.img(g, this.P.gifts[k.design] as PartSprite, 20, 26); g.restore();
      this.note(k.x - 50, k.x + 50);
    }
  }

  private drawPuffs(g: CanvasRenderingContext2D): void {
    for (const p of this.puffs) {
      const u = p.age / p.life, sz = 11 * (1 - u * 0.5);
      g.globalAlpha = this.fade * (1 - u) * 0.9;
      if (this.base !== 'digitos') {
        const rr = sz * 0.75, gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr); gr.addColorStop(0, this.base === 'dibujo' ? '#fff' : 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, rr, 0, Math.PI * 2); g.fill(); this.note(p.x - 8, p.x + 8); continue;
      }
      g.drawImage(this.dig[p.ch * TONES.length + 1] as HTMLCanvasElement, p.x - sz / 2, p.y - sz / 2, sz, sz);
      this.note(p.x - 8, p.x + 8);
    }
    g.globalAlpha = 1;
  }

  /** Para pruebas. */
  info(): { mode: string; lead: number; dir: number; gifts: number; box: { x0: number; y0: number; x1: number; y1: number; on: boolean }; giftPos: Array<{ x: number; y: number; rest: boolean }> } {
    return { mode: this.mode, lead: this.lead, dir: this.dir, gifts: this.gifts.length, box: this.box, giftPos: this.gifts.map((k) => ({ x: k.x, y: k.y, rest: k.rest })) };
  }
  /** Para pruebas: deja el convoy en una posición concreta. */
  debugPlace(lead: number, dir: number, phiDist = 0): void { this.frozen = true; this.fade = 1; this.mode = 'run'; this.lead = lead; this.dir = dir; this.dist = phiDist; this.mt = 5; this.wait = 99; this.lastPaint = -1; this.paintNow(); }
  paintNow(): void { this.paint(); }
  debugSanta(): string { const c = document.createElement('canvas'); c.width = 520; c.height = 520; const g = c.getContext('2d') as CanvasRenderingContext2D; g.fillStyle = '#0A3CFF'; g.fillRect(0, 0, 520, 520); g.save(); g.translate(220, 470); g.scale(3.6, 3.6); this.santaFigure(g, 0); g.restore(); return c.toDataURL('image/png'); }
  debugGifts(): string { const c = document.createElement('canvas'); c.width = 3 * 200; c.height = 200; const g = c.getContext('2d') as CanvasRenderingContext2D; g.fillStyle = '#0A3CFF'; g.fillRect(0, 0, c.width, c.height); for (let i = 0; i < 3; i++) { g.save(); g.translate(30 + i * 200, 20); g.scale(4, 4); g.drawImage((this.P.gifts[i] as PartSprite).c, 0, 0, 40, 40); g.restore(); } return c.toDataURL('image/png'); }
  debugRelease(): void { this.frozen = false; }
}
