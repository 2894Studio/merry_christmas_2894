import { CONFIG, COLORS } from './config';

const DIG = Array.from(CONFIG.digits);
export const DEC = 0.55; // duración del "descifrado" de cada letra (s)

export function setLS(g: CanvasRenderingContext2D, v: string): void { if ('letterSpacing' in g) (g as unknown as { letterSpacing: string }).letterSpacing = v; }

interface Chr { c: string; x: number; w: number; y: number; t0: number; k: number }
interface Grp { font: string; ls: string; color: string; alpha: number; chars: Chr[] }
interface Rule { x: number; y: number; w: number; h: number; color: string; t0: number }

/** Texto que aparece letra a letra "descifrándose" desde dígitos (2 8 9 4) hasta la letra final. */
export class DecodeText {
  groups: Grp[] = [];
  rules: Rule[] = [];
  total = 0;

  clear(): void { this.groups = []; this.rules = []; this.total = 0; }

  wrap(g: CanvasRenderingContext2D, text: string, font: string, ls: string, maxW: number): string[] {
    g.font = font; setLS(g, ls);
    const out: string[] = []; let cur = '';
    for (const w of text.split(' ')) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
    if (cur) out.push(cur);
    return out;
  }

  /** Línea alineada a la izquierda (x) o centrada (center=true, x = centro). Devuelve el siguiente instante libre. */
  line(g: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, ls: string, color: string, alpha: number, t0: number, per: number, center = false): number {
    g.font = font; setLS(g, ls);
    if (center) x -= g.measureText(text).width / 2;
    let grp = this.groups.find((q) => q.font === font && q.color === color && q.alpha === alpha);
    if (!grp) { grp = { font, ls, color, alpha, chars: [] }; this.groups.push(grp); }
    let t = t0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i] as string;
      if (ch !== ' ') grp.chars.push({ c: ch, x: x + g.measureText(text.slice(0, i)).width, w: g.measureText(ch).width, y, t0: t, k: i });
      t += per;
    }
    this.total = Math.max(this.total, t + DEC);
    return t;
  }

  rule(x: number, y: number, w: number, h: number, color: string, t0: number): void { this.rules.push({ x, y, w, h, color, t0 }); this.total = Math.max(this.total, t0 + 0.8); }

  /** Dibuja el estado en el instante t (t<0: nada · t>=total: final). No borra el lienzo. */
  paint(g: CanvasRenderingContext2D, t: number): void {
    if (t < 0) return;
    const e = (u: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
    for (const r of this.rules) { g.globalAlpha = Math.min(1, Math.max(0, (t - r.t0) / 0.5)); g.fillStyle = r.color; g.fillRect(r.x, r.y, r.w * e((t - r.t0) / 0.7), r.h); }
    g.textBaseline = 'alphabetic';
    for (const grp of this.groups) {
      g.font = grp.font; setLS(g, grp.ls);
      for (const c of grp.chars) {
        const s = t - c.t0;
        if (s < 0) continue;
        if (s < DEC) {
          g.textAlign = 'center'; g.fillStyle = COLORS.cobalt; g.globalAlpha = (0.3 + 0.7 * (s / DEC)) * grp.alpha;
          g.fillText(DIG[(Math.floor(t * 15) + c.k * 7) % DIG.length] ?? '2', c.x + c.w / 2, c.y);
        } else { g.textAlign = 'left'; g.fillStyle = grp.color; g.globalAlpha = grp.alpha; g.fillText(c.c, c.x, c.y); }
      }
    }
    g.globalAlpha = 1; g.textAlign = 'left';
  }
}
