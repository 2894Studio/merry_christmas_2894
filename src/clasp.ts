import * as THREE from 'three';

/* Texturas del sello de lacre, el brillo de la estrella y el lomo en relieve (todo dibujado en canvas, sin imágenes). */

/** Sello de lacre cobalto con "2894_" en relieve. */
export function sealCanvas(fontFamily: string): HTMLCanvasElement {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d') as CanvasRenderingContext2D, m = S / 2;
  const blob = (): void => {
    g.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2, r = 108 + 5 * Math.sin(a * 7 + 1) + 3 * Math.sin(a * 13 + 2) + 2 * Math.sin(a * 23 + 4);
      const x = m + Math.cos(a) * r, y = m + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
  };
  blob();
  const gr = g.createRadialGradient(m - 26, m - 34, 10, m, m, 132);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#dfe8ff'); gr.addColorStop(1, '#9db2f2');
  g.fillStyle = gr; g.fill();
  g.lineWidth = 4; g.strokeStyle = 'rgba(10,40,150,.4)'; g.stroke();
  g.save(); blob(); g.clip();
  const sp = g.createRadialGradient(m - 40, m - 48, 4, m - 40, m - 48, 78);
  sp.addColorStop(0, 'rgba(255,255,255,.9)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sp; g.fillRect(0, 0, S, S);
  g.restore();
  g.lineWidth = 6; g.strokeStyle = 'rgba(20,55,190,.35)'; g.beginPath(); g.arc(m + 1.5, m + 1.5, 82, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(m - 1, m - 1, 82, 0, Math.PI * 2); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 52px ${fontFamily}`;
  g.fillStyle = 'rgba(25,55,170,.55)'; g.fillText('2894_', m + 2.5, m + 4);
  g.fillStyle = 'rgba(255,255,255,.95)'; g.fillText('2894_', m - 1.5, m + 0.5);
  g.fillStyle = '#1a42ee'; g.fillText('2894_', m, m + 2);
  return c;
}

/** Resplandor radial blanco (estrella y sombras suaves). */
export function glowCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return c;
}

/** Anillo que se expande (pulso del sello). */
export function ringCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const gr = g.createRadialGradient(64, 64, 30, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.72, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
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
