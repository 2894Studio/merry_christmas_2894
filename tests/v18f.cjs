const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
  const ctx = await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:2});
  const p = await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+process.cwd()+'/index.html#debug'); await p.waitForTimeout(2500);
  await p.mouse.click(640,450); await p.waitForTimeout(6500);
  // --- trineo: pulsarlo suelta un regalo
  await p.evaluate(()=>{ window.__carta.scn.debugPlace(1000,1,20); }); await p.waitForTimeout(300);
  const box = await p.evaluate(()=>window.__carta.scn.info().box);
  const cx=(box.x0+box.x1)/2, cy=(box.y0+box.y1)/2;
  const pt = await p.evaluate(([x,y])=>window.__carta.find(x,y),[cx,cy]);
  console.log('box',JSON.stringify(box),'screen',JSON.stringify(pt));
  await p.mouse.move(pt.x,pt.y); await p.waitForTimeout(150);
  console.log('cursor pointer:', await p.evaluate(()=>document.getElementById('gl').classList.contains('pointer')));
  const g0 = await p.evaluate(()=>window.__carta.scn.dropped);
  await p.evaluate(()=>window.__carta.scn.debugRelease()); await p.mouse.click(pt.x,pt.y); await p.waitForTimeout(350);
  await p.screenshot({path:'f_gift_air.png', clip:{x:380,y:430,width:330,height:230}});
  console.log('dropped', g0,'->', await p.evaluate(()=>window.__carta.scn.dropped), 'state', await p.evaluate(()=>window.__carta.state()));
  await p.waitForTimeout(2500);
  console.log(JSON.stringify(await p.evaluate(()=>window.__carta.scn.info().giftPos)));
  await p.screenshot({path:'f_gift_rest.png', clip:{x:380,y:430,width:330,height:230}});
  await p.waitForTimeout(6500);
  console.log('gifts after fade', await p.evaluate(()=>window.__carta.scn.info().gifts));
  // --- el botón: hover + popup
  const bp = await p.evaluate(()=>window.__carta.find(1536, 960));
  await p.mouse.move(bp.x,bp.y); await p.waitForTimeout(400);
  console.log('btn cursor pointer:', await p.evaluate(()=>document.getElementById('gl').classList.contains('pointer')));
  await p.screenshot({path:'f_btn_hover.png', clip:{x:660,y:420,width:420,height:140}});
  const [pop] = await Promise.all([ctx.waitForEvent('page',{timeout:4000}).catch(()=>null), p.mouse.click(bp.x,bp.y)]);
  console.log('popup', pop ? pop.url() : 'none', 'state', await p.evaluate(()=>window.__carta.state()));
  if (pop) await pop.close().catch(()=>{});
  // --- clic en la carta (sin trineo/botón): mece; clic fuera: cierra
  const mid = await p.evaluate(()=>window.__carta.find(300,500));
  await p.mouse.click(mid.x,mid.y); await p.waitForTimeout(200);
  console.log('after kick state', await p.evaluate(()=>window.__carta.state()));
  await p.mouse.click(60,700); await p.waitForTimeout(400);
  console.log('after outside click', await p.evaluate(()=>window.__carta.state()));
  await p.screenshot({path:'f_retract.png'});
  await p.waitForTimeout(2600);
  console.log('closed', await p.evaluate(()=>window.__carta.state()));
  console.log('errors', errs);
  await b.close();
})();
