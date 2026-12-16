const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
  const p = await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
  await p.goto('file://'+process.cwd()+'/index.html#debug'); await p.waitForTimeout(2500);
  await p.mouse.click(640,450); await p.waitForTimeout(9000);
  // barrido lento vs rápido sobre los adornos (coordenadas de doble página)
  const sweep = async (steps) => p.evaluate(async (steps)=>{
    const d=window.__carta.deco; let mx=0; const y=170; const i=2; const p0=d.probe(i);
    for(let s=0;s<=steps;s++){ const x=150+ (s/steps)*600; d.setPointer(x,y); await new Promise(r=>requestAnimationFrame(r)); const q=d.probe(i); mx=Math.max(mx,Math.abs(q.x-p0.x)); }
    d.setPointer(null,null); return mx.toFixed(1);
  }, steps);
  console.log('slow sweep max disp', await sweep(120));
  await p.waitForTimeout(6000);
  console.log('fast sweep max disp', await sweep(12));
  await p.waitForTimeout(500);
  await p.screenshot({path:'g_after_fast.png'});
  await p.waitForTimeout(12000);
  console.log('rest energy', await p.evaluate(()=>window.__carta.deco.energy));
  const log = await p.evaluate(async()=>{ const c=window.__carta, d=c.deco; const out=[]; const t0=performance.now(); c.closeCard(); while(performance.now()-t0<1500){ await new Promise(r=>requestAnimationFrame(r)); const e=d.ext(2); out.push(Math.round(performance.now()-t0)+':'+e.mode[0]+e.f.toFixed(2)+'/'+e.bottom.toFixed(0)); } return out.filter((_,i)=>i%6==0).join(' '); });
  console.log(log);
  await b.close();
})();
