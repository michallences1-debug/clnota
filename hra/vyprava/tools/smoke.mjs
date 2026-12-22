// Check the browser runtime. All WebGL work in QA uses software rendering.
import {chromium} from 'playwright-core';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const executablePath=[process.env.BROWSER_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge','/usr/bin/chromium','/usr/bin/google-chrome',
 'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p));
if(!executablePath)throw Error('Nastav BROWSER_PATH na umiestnenie Chromu alebo Edge.');
mkdirSync('test-results',{recursive:true});
const browser=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
const page=await browser.newPage({viewport:{width:1360,height:800}});
page.setDefaultTimeout(86000);
await page.addInitScript(()=>localStorage.setItem('clnota.local.v1',JSON.stringify({prefs:{quality:'low',muted:true}})));
const errors=[];
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,200))});
page.on('console',m=>{if(m.type()==='error'){
 const e=m.text().slice(0,340);errors.push(e);console.error(e);
}});
try{
 const url=process.argv[2]||pathToFileURL(resolve('dist/Clnota.html')).href;
 const response=await page.goto(url,{timeout:85000,waitUntil:'domcontentloaded'});
 assert.equal(response?.status(),200);
 const version=await page.evaluate(()=>document.documentElement.dataset.version);
 if(process.env.CLNOTA_VERIFY==='1')assert.equal(version,JSON.parse(readFileSync('dist/version.json')).version);
 const snap=name=>page.screenshot({path:'test-results/'+name+'.jpg',quality:94,timeout:25000});
 await page.waitForSelector('#speed',{state:'visible',timeout:85000});
 const text=async s=>page.locator(s).innerText();
 console.log('Člnota',version,await text('#area'),await text('#free'),await text('#draft'));
 await page.waitForSelector('#startup',{state:'detached'});await snap('game');
 await page.keyboard.press('3');await page.keyboard.down('w');await page.keyboard.down('Equal');
 await page.waitForFunction(()=>document.querySelector('#release')?.hidden,{timeout:30000});
 await page.waitForTimeout(1200);await page.keyboard.up('w');await page.keyboard.up('Equal');
 console.log('Motor',await text('#speed'),await text('#sailing'));
 assert.match(await text('#sailing'),/Plyn/);
 await page.keyboard.press('c');await page.waitForTimeout(300);
 await snap('board');
 await page.keyboard.press('t'); await page.waitForSelector('input[type=number][data-option="people"]');
 const before=await text('#weight');
 const occupants=page.locator('input[type=number][data-option="people"]');
 await occupants.fill('3');await occupants.press('Tab');
 assert.notEqual(await text('#weight'),before);
 await snap('settings');
 await page.keyboard.press('Escape');
 if(await page.locator('[data-option="people"]').count())await page.locator('[data-act=close]').first().click();
 await page.keyboard.press('m');await page.waitForTimeout(200);await snap('map');
 await page.keyboard.press('Escape');await page.keyboard.press('p');
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);await snap('phone');
 assert.deepEqual(errors,[]);
 console.log('OK');
}finally{await browser.close()}
