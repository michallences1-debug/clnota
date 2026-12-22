// UI test of the navigable chart and personal camera. Only uses a disposable loopback room.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {existsSync,mkdirSync} from 'node:fs';
const executablePath=[process.env.BROWSER_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 '/usr/bin/chromium','/usr/bin/google-chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));
const url='http://127.0.0.1:8827/';
mkdirSync('test-results',{recursive:true});
const b=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
const errors=[];let latest,tiles=0;
try{
 const p=await b.newPage({viewport:{width:1080,height:715}});
 p.setDefaultTimeout(75000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,200))});
 p.on('console',m=>{if(m.type()==='error'){const e=m.text().slice(0,210);errors.push(e);console.error(e)}});
 p.on('response',r=>{if(r.url().includes('/sala/')&&r.url().endsWith('.webp')){if(!r.ok())console.warn(r.status(),r.url());else tiles++}});
 p.on('websocket',ws=>ws.on('framereceived',f=>{
   const m=JSON.parse(f.payload);if(m.type==='state')latest=m;
 }));
 await p.addInitScript(()=>{localStorage.setItem('clnota.local.v1',JSON.stringify({prefs:{quality:'low',muted:true}}))});
 await p.goto(url+'#zadak',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#startup',{state:'detached'});
 await p.waitForSelector('#peers[data-seat="0"]');
 const press=async key=>p.keyboard.press(key);
 const click=async cmd=>p.locator('[data-act="'+cmd+'"]').first().click();
 const snap=async id=>{await p.waitForTimeout(800);await p.screenshot({path:'test-results/trip-'+id+'.jpg',quality:94});console.log(id,latest?.boat?.street,tiles)};
 await press('r');await p.waitForTimeout(650);
 await snap('start');const base=latest;
 await press('m');await p.waitForSelector('#chart');await snap('map');
 await click('wholeRoute');await snap('all');
 const find=async name=>{
   await p.locator('#findPlace').fill(name);
   await p.locator('#mapList .mapItem').first().click();
 };
 await find('Kaštieľ');await snap('mark');await click('explore.walk');
 await p.waitForSelector('#board');await snap('castle');
 assert.equal(latest.boat.x,base.boat.x);assert.equal(latest.boat.z,base.boat.z);assert.equal(latest.tick,base.tick);
 await press('m');await find('Železničná stanica');await click('explore.fly');await snap('station');
 await press('v');await p.waitForSelector('#board',{state:'hidden'});
 for(const [name,id] of [['Budapešť','danube'],['Sulina','delta'],['Štart v Šali','return']]){
   const before=latest.epoch;
   await press('m');await find(name);await click('moveHull');
   assert.equal(latest.epoch,before);
   await click('confirmMove');
   await p.waitForTimeout(2700);await snap(id);
   assert.ok(latest.epoch>before);
   if(id==='danube')assert.ok(latest.boat.station>110000);
   if(id==='delta')assert.ok(latest.boat.station>1800000);
   if(id==='return')assert.equal(latest.boat.x,105);
 }
 await p.setViewportSize({width:390,height:844});await press('m');await click('cityMap');await snap('mobile');
 assert.deepEqual(errors,[]);
 console.log('Trasa OK · úspešne načítané podklady',tiles);
}finally{await b.close()}
