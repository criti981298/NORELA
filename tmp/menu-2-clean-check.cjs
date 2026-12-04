const {chromium}=require('C:/Users/criti/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Users/criti/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'});
 const page=await browser.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const width of [390,1440]){
 await page.setViewportSize({width,height:900});
 await page.goto(pathToFileURL(path.resolve('pages/menu-2.html')).href);
 console.log(await page.evaluate(()=>({width:innerWidth,removedControls:document.querySelectorAll('.m2-hero-links,.m2-category-bar,.m2-motion').length,menu2Links:document.querySelectorAll('#site-menu a[href="menu-2.html"]').length,products:document.querySelectorAll('.m2-product').length,animation:getComputedStyle(document.querySelector('.m2-drift')).animationPlayState,overflow:document.documentElement.scrollWidth>innerWidth})));
 } console.log({errors}); await browser.close();
})();
