const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
  const mobile = process.argv[2]==='m';
  const p = await (await b.newContext(mobile?{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true}:{viewport:{width:1280,height:800},deviceScaleFactor:1.5})).newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); p.on('requestfailed',r=>errs.push('REQFAIL '+r.url().slice(0,60)));
  await p.goto('file://'+process.cwd()+'/index.html#debug'); await p.waitForTimeout(3000);
  const pre = mobile?'m_':'t_';
  console.log('buttons in DOM:', await p.evaluate(()=>document.querySelectorAll('button,a,.bar').length));
  console.log('handfont ok:', await p.evaluate(()=>document.fonts.check('400 40px Parisienne')));
  await p.screenshot({path:pre+'1_closed.png'});
  const st=()=>p.evaluate(()=>window.__carta.state());
  const [cx,cy]= mobile?[195,420]:[640,450];
  await p.mouse.click(cx,cy); await p.waitForTimeout(6500);
  console.log('after click card:', await st());
  await p.screenshot({path:pre+'2_open.png'});
  await p.mouse.click(mobile?195:200, mobile?400:300); await p.waitForTimeout(300);   // izquierda interior (en móvil, centro)
  console.log('click on page:', await st());
  await p.mouse.click(mobile?10:30, mobile?800:700); await p.waitForTimeout(3000);
  console.log('after click outside:', await st());
  await p.focus('#gl'); await p.keyboard.press('Enter'); await p.waitForTimeout(6000); console.log('Enter opens:', await st());
  await p.keyboard.press('Escape'); await p.waitForTimeout(3000); console.log('Escape closes:', await st());
  console.log(errs.join(' | ')||'no errors'); await b.close();
})();
