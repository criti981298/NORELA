const {chromium}=require('C:/Users/criti/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const path=require('node:path');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:"C:/Users/criti/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe"});
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const url='file:///'+path.resolve('pages/menu-2.html').replaceAll('\\','/');
 for(const width of [1440,768,390,320]){
  await page.setViewportSize({width,height:900});
  await page.goto(url);
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(250);
  console.log(JSON.stringify(await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,heroBg:getComputedStyle(document.querySelector('.m2-hero')).backgroundColor,heroHeight:document.querySelector('.m2-hero').clientHeight,products:document.querySelectorAll('.m2-product').length,navLinks:document.querySelectorAll('#site-menu a').length,photoEdge:[...document.querySelectorAll('.m2-photo')].slice(0,2).map(x=>({left:Math.round(x.getBoundingClientRect().left),right:Math.round(x.getBoundingClientRect().right)}))}))));
  if(width===1440 || width===390){
   await page.screenshot({path:`tmp/menu-2-${width}-hero.png`});
   await page.locator('#entradas').scrollIntoViewIfNeeded();
   await page.waitForTimeout(300);
   await page.screenshot({path:`tmp/menu-2-${width}-products.png`});
  }
 }
 await page.setViewportSize({width:390,height:844});
 await page.goto(url);
 await page.locator('.menu-toggle').click();
 console.log('mobile nav', await page.locator('#site-menu').isVisible());
 await page.keyboard.press('Escape');
 console.log('mobile nav closes', !(await page.locator('#site-menu').isVisible()));
 await page.locator('#m2-category').selectOption('cafe');
 await page.waitForTimeout(1200);
 console.log('category',await page.evaluate(()=>({hash:location.hash,top:Math.round(document.getElementById('cafe').getBoundingClientRect().top)})));
 const motion=await page.locator('.m2-drift').first().evaluate(el=>getComputedStyle(el).transform);
 await page.waitForTimeout(500);
 const motionAfter=await page.locator('.m2-drift').first().evaluate(el=>getComputedStyle(el).transform);
 console.log('automatic motion',motion!==motionAfter);
 await page.locator('.m2-motion').click();
 console.log('paused',await page.locator('.m2-drift').first().evaluate(el=>getComputedStyle(el).animationPlayState));
 await page.emulateMedia({reducedMotion:'reduce'});
 console.log('reduced motion',await page.locator('.m2-drift').first().evaluate(el=>getComputedStyle(el).animationName));
 console.log('errors',errors);
 await page.evaluate(async()=>{const imgs=[...document.images]; imgs.forEach(x=>x.loading='eager'); await Promise.all(imgs.map(x=>x.decode().catch(()=>{})))});
 console.log('broken images',await page.evaluate(()=>[...document.images].filter(x=>!x.naturalWidth).map(x=>x.src)));
 await browser.close();
})();

