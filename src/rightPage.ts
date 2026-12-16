import { COLORS, PAGE } from './config';

const { texW: TW, texH: TH } = PAGE;

/** Página derecha en blanco (papel con la sombra suave del lomo); sobre ella van los adornos, el suelo y el trineo. */
export class RightPage {
  readonly canvas: HTMLCanvasElement;
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = TW; this.canvas.height = TH;
    const b = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    b.fillStyle = COLORS.cloud; b.fillRect(0, 0, TW, TH);
    const sh = b.createLinearGradient(0, 0, 110, 0); sh.addColorStop(0, 'rgba(11,11,13,.10)'); sh.addColorStop(1, 'rgba(11,11,13,0)');
    b.fillStyle = sh; b.fillRect(0, 0, 110, TH);
  }
}
