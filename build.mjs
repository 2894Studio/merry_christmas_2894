import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.ts'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none', logLevel: 'warning', loader: { '.webp': 'dataurl', '.png': 'dataurl' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const caveat = readFileSync('hand.woff2').toString('base64');
let html = readFileSync('template.html', 'utf8');
html = html.replace('/*__CAVEAT__*/', () => `@font-face{font-family:"Parisienne";font-weight:400;font-style:normal;font-display:block;src:url(data:font/woff2;base64,${caveat}) format("woff2")}`).replace('/*__BUNDLE__*/', () => js);
writeFileSync('index.html', html);
console.log('index.html', (html.length / 1024 / 1024).toFixed(2), 'MB; bundle', (js.length / 1024).toFixed(0), 'KB');
