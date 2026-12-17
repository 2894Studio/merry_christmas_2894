import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
/** Una sola página: el diorama (index.html, tema oscuro sobre cobalt, con pistas del trineo, contador y mensaje final). DM Sans se carga desde Google Fonts. */
const r = await build({ entryPoints: ['src/diorama.ts'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none', logLevel: 'warning', loader: { '.webp': 'dataurl', '.png': 'dataurl', '.glb': 'binary' }, define: { __DARK__: 'true', __HINTS__: 'true' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('template.html', 'utf8').replace('/*__BUNDLE__*/', () => js);
writeFileSync('index.html', html);
console.log('index.html', (html.length / 1024 / 1024).toFixed(2), 'MB; bundle', (js.length / 1024).toFixed(0), 'KB');
