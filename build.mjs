import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const caveat = readFileSync('hand.woff2').toString('base64');
const msgFont = readFileSync('message.woff2').toString('base64');
const fonts = `@font-face{font-family:"Parisienne";font-weight:400;font-style:normal;font-display:block;src:url(data:font/woff2;base64,${caveat}) format("woff2")}@font-face{font-family:"Fuzzy Bubbles";font-weight:700;font-style:normal;font-display:block;src:url(data:font/woff2;base64,${msgFont}) format("woff2")}`;
/** Versiones: la tarjeta 3D (index.html, tema claro) y la experiencia a pantalla completa (experiencia.html, tema oscuro sobre cobalt). */
const PAGES = [
  ['src/main.ts', 'template.html', 'index.html', false, false],
  ['src/experiencia.ts', 'template-experiencia.html', 'experiencia.html', true, false],
  ['src/diorama.ts', 'template-diorama.html', 'diorama-a.html', true, false],   // giro A: isla redonda y convoy en órbita
  ['src/diorama.ts', 'template-diorama.html', 'diorama-b.html', true, true]     // giro B: sin isla, trineo sobre la montaña como en la experiencia
];
for (const [entry, template, out, dark, flat] of PAGES) {
  const r = await build({ entryPoints: [entry], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none', logLevel: 'warning', loader: { '.webp': 'dataurl', '.png': 'dataurl' }, define: { __DARK__: String(dark), __FLAT__: String(flat) } });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  let html = readFileSync(template, 'utf8').replace('/*__CAVEAT__*/', () => fonts).replace('/*__BUNDLE__*/', () => js);
  if (template === 'template-diorama.html') html = html.replace('{{label}}', flat ? 'B' : 'A').replace(`href="${out}"`, `href="${out}" aria-current="page"`);
  writeFileSync(out, html);
  console.log(out, (html.length / 1024 / 1024).toFixed(2), 'MB; bundle', (js.length / 1024).toFixed(0), 'KB');
}
