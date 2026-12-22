// QA only. Test a real pointer hold, the crew link and a personal graphic setting.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {existsSync,mkdirSync} from 'node:fs';
const executablePath=[process.env.BROWSER_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 '/usr/bin/chromium','/usr/bin/google-chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));
mkdirSync('test-results',{recursive:true});
const b=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
const errors=[];let last,peak=0;
try{
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(75000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,200))});
 p.on('console',m=>{if(m.type()==='error'){const e=m.text().slice(0,230);errors.push(e);console.error(e)}});
 p.on('websocket',ws=>ws.on('framereceived',f=>{
   const m=JSON.parse(f.payload);if(m.type==='state'){last=m;peak=Math.max(peak,m.boat.reactions?.paddleN||0)}
 }));
 const snap=async k=>p.screenshot({path:'test-results/pad-'+k+'.jpg',quality:94});
 const click=key=>p.locator('[data-act="'+key+'"]:visible').first().tap();
 await p.addInitScript(()=>localStorage.setItem('clnota.local.v1',JSON.stringify({prefs:{quality:'low',muted:true}})));
 await p.goto('http://127.0.0.1:8827/?vyvoj=1#zadak',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#startup',{state:'detached'});
 await p.waitForSelector('#peers[data-seat="0"]');await p.waitForSelector('[data-hold=KeyW]');
 await p.waitForSelector('#shipDev li',{state:'attached'});
 await snap('start');await click('toggleLive');await snap('live');await click('toggleLive');
 const f=await p.locator('[data-hold=KeyW]').boundingBox();
 await p.mouse.move(f.x+f.width/2,f.y+f.height/2);
 await p.mouse.down();await p.waitForTimeout(1400);await p.mouse.up();
 await p.waitForTimeout(360);await click('pause');await p.waitForTimeout(800);
 console.log('Dotyk',last.tick,'Ťah',peak,'Pauza',!last.running);
 assert.ok(last.tick>0&&peak>8&&!last.running);
 await click('motor');await p.waitForSelector('#gas');await snap('gas');
 await p.setViewportSize({width:844,height:390});await p.waitForTimeout(500);await snap('wide');
 await p.setViewportSize({width:390,height:844});
 await click('tools');
 await p.locator('#physFilter').fill('vyska vln');
 assert.ok(await p.locator('[data-option=height]:visible').count()===2);
 await snap('filter');await p.locator('#physFilter').fill('');
 await p.locator('#prefs summary').tap();
 await p.locator('[data-local=quality]').selectOption('medium');await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('clnota.local.v1')).prefs.quality),'medium');
 await click('close');
 await p.keyboard.press('r');await p.waitForTimeout(650);
 await snap('medium');
 assert.deepEqual(errors,[]);
 console.log('Dotyk a vývoj OK');
}finally{await b.close()}
