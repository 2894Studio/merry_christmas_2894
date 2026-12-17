// Reduce el GLB de Meshy: texturas a 1024 px (JPEG), solo la animación «Big_Wave_Hello», sin datos sobrantes.
// Uso: node tools/optimize-glb.mjs assets/<original>.glb assets/santa.glb [clip]
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup } from '@gltf-transform/functions';
import sharp from 'sharp';
const [src, dst, keep = 'Big_Wave_Hello'] = process.argv.slice(2);
const io = new NodeIO();
const doc = await io.read(src);
const root = doc.getRoot();
for (const a of root.listAnimations()) if (a.getName() !== keep) a.dispose();
for (const tex of root.listTextures()) {
  const name = tex.getName() || tex.getURI();
  const img = Buffer.from(tex.getImage());
  const isNormal = /normal/i.test(name);
  const out = await sharp(img).resize(1024, 1024, { fit: 'inside' }).jpeg({ quality: isNormal ? 86 : 84, mozjpeg: true }).toBuffer();
  tex.setImage(new Uint8Array(out)).setMimeType('image/jpeg');
  console.log(name, img.length, '→', out.length);
}
await doc.transform(prune(), dedup());
await io.write(dst, doc);
