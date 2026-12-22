// Optional desktop rendering checks. Use only a disposable local room on port 8827.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync} from 'node:fs';
const executablePath=[process.env.BROWSER_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/chromium','/usr/bin/google-chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));
mkdirSync('test-results',{recursive:true});
const b=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
const errors=[];const preset=process.argv[2]||'high';let latest;
try{
 const p=await b.newPage({viewport:{width:1360,height:840}});
 p.setDefaultTimeout(155000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,200))});
 p.on('console',m=>{if(m.type()==='error'){const e=m.text().slice(0,230);errors.push(e);console.error(e)}});
 p.on('websocket',ws=>ws.on('framereceived',f=>{
   const m=JSON.parse(f.payload);if(m.type==='state')latest=m;
 }));
 const click=k=>p.locator('[data-act="'+k+'"]').first().click();
 await p.addInitScript(quality=>localStorage.setItem('clnota.local.v1',JSON.stringify({prefs:{quality,muted:true}})),preset);
 await p.goto('http://127.0.0.1:8827/?vyvoj=1#zadak',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#startup',{state:'detached'});
 await p.waitForSelector('#peers[data-seat="0"]');
 const press=key=>p.keyboard.press(key);
 const pause=ms=>p.waitForTimeout(ms);
 const snap=async (id,delay=600)=>{await pause(delay);await p.screenshot({path:'test-results/'+preset+'-'+id+'.jpg',quality:94});console.log(id,latest?.tick)};
 const set=async (key,v)=>{
   const el=p.locator('[data-option="'+key+'"]').first();
   await el.evaluate(e=>{e.closest('details').open=true});
   if(await el.evaluate(e=>e.nodeName==='SELECT'))await el.selectOption(v);
   else{await el.fill(String(v));await el.press('Tab')}
   await pause(280);
 };
 await press('r');await pause(400);
 await press('t');await click('defaults');await click('applyDefaults');await press('Escape');
 if(latest?.boat.motorOn){await press('3');await pause(350)}
 await snap('dev');
 await click('toggleLive');await snap('helm');
 await press('c');await snap('boat');
 await press('t');await set('lightbar','bow');await set('hour',21);await press('Escape');await press('l');
 await snap('night');
 await press('t');await click('defaults');await click('applyDefaults');await press('Escape');
 const visit=async (name,mode,id)=>{
  await press('m');await p.locator('#findPlace').fill(name);
  await p.locator('#mapList .mapItem').first().click();
  await click('explore.'+mode);
  await p.waitForSelector('#board');await snap(id,id.startsWith('station-')?3300:1800);
 };
 await visit('Kostol sv. Margity','fly','church');
 await visit('Železničná stanica','fly','station');
 await visit('Železničná stanica','walk','station-front');
 await visit('Autobusová stanica','walk','station-bus');
 await visit('Autobusová stanica','fly','terminal');
 await visit('Lodenica','fly','club');
 await visit('Hlavná','car','car');
 await press('v');await snap('return');
 assert.deepEqual(errors,[]);
 console.log(preset,'OK');
}finally{await b.close()}
