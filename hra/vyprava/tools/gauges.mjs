// UI regression for the independent dashboard and per-setting resets, QA only.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {catalog} from '../src/readings.js';
const executablePath=[process.env.BROWSER_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 '/usr/bin/chromium','/usr/bin/google-chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));
mkdirSync('test-results',{recursive:true});
const b=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
const errors=[];let last;
try{
 const p=await b.newPage({viewport:{width:1360,height:855},acceptDownloads:true});
 p.setDefaultTimeout(75000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,200))});
 p.on('console',m=>{if(m.type()==='error'){const e=m.text().slice(0,250);errors.push(e);console.error(e)}});
 p.on('websocket',w=>w.on('framereceived',d=>{const m=JSON.parse(d.payload);if(m.type==='state')last=m}));
 const snap=async id=>p.screenshot({path:'test-results/panel-'+id+'.jpg',quality:94});
 const action=k=>p.locator('[data-act="'+k+'"]:visible').first().click();
 await p.addInitScript(()=>localStorage.getItem('clnota.local.v1')||localStorage.setItem('clnota.local.v1',JSON.stringify({prefs:{quality:'low',muted:true}})));
 await p.goto('http://127.0.0.1:8827/?vyvoj=1#zadak',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#startup',{state:'detached'});
 await p.waitForSelector('#peers[data-seat="0"]');await p.waitForSelector('#traces');
 await p.keyboard.press('r');await p.waitForTimeout(600);await p.keyboard.press('t');
 await action('defaults');await action('applyDefaults');
 await p.waitForFunction(()=>document.querySelector('#changeBy')?.textContent.includes('obnovené'));
 const fill=async(k,v)=>{
   const el=p.locator('input[type=number][data-option="'+k+'"]');
   await el.fill(String(v));await el.press('Tab');
   await p.waitForSelector('[data-act="default.'+k+'"]:visible');
 };
 await fill('massA',126);await fill('trimA',.15);await fill('forceA',240);
 await action('modified');
 assert.equal(await p.locator('.parameter:visible').count(),3);
 await snap('changed');await action('default.massA');
 await p.waitForFunction(()=>document.querySelectorAll('.parameter[data-changed=true]').length===2);
 assert.equal(last.config.massA,90);assert.equal(last.config.trimA,.15);assert.equal(last.config.forceA,240);
 assert.equal(last.config.impactFactor,8);assert.equal(last.config.fixed,false);
 await action('modified');
 await p.locator('#physFilter').fill('vonkajsie vlakna');
 assert.equal(await p.locator('.parameter:visible').count(),1);
 await p.locator('#physFilter').fill('');await action('defaults');await action('applyDefaults');
 await p.waitForFunction(()=>!document.querySelector('.parameter[data-changed=true]'));
 await p.keyboard.press('Escape');
 if(!last.boat.paddleOn){await p.keyboard.press('1');await p.waitForTimeout(460)}
 await p.keyboard.down('w');await p.waitForTimeout(1800);
 await p.keyboard.press('u');await p.waitForSelector('#deckGroup');
 await p.keyboard.down('d');await p.waitForTimeout(1500);await p.keyboard.up('d');await p.keyboard.up('w');
 console.log('Stav',last.tick,last.elapsed,last.boat.turn?.net);
 assert.ok(last.running);assert.ok(Number.isFinite(last.boat.turn.net));
 const tick=last.tick;await snap('overview');let count=0;
 for(const label of new Set(catalog.map(([group])=>group))){
  await p.locator('#deckGroup').selectOption({label});
  const expected=catalog.filter(m=>m[0]===label).length;
  assert.equal(await p.locator('#sparks .scope').count(),expected);
  count+=expected;
 }
 assert.equal(count,catalog.length);
 await p.locator('#deckSpan').selectOption('15');await p.waitForTimeout(600);
 await snap('turn');assert.ok(last.running&&last.tick>tick);
 await p.keyboard.press('p');await p.waitForTimeout(520);
 assert.equal(last.running,false);
 await p.locator('#deckGroup').selectOption('Sily');
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(460);await p.waitForSelector('#traces.expanded:visible');await snap('phone');
 await p.setViewportSize({width:820,height:390});await p.waitForTimeout(400);await p.waitForSelector('#traces.expanded:visible');await snap('landscape');
 await p.setViewportSize({width:1360,height:855});await p.waitForTimeout(400);
 const d=p.waitForEvent('download');await action('recordCSV');
 const csv=await d;const out='test-results/panel.csv';await csv.saveAs(out);
 const content=readFileSync(out,'utf8').trim().split('\r\n');
 assert.ok(content.length>10);assert.ok(content.every(row=>row.split(';').length===catalog.length+1));
 console.log('CSV',count,'veličín',content.length-1,'riadkov');
 const prefs=await p.evaluate(()=>JSON.parse(localStorage.getItem('clnota.local.v1'))?.prefs);
 assert.equal(prefs.deckName,'Sily');assert.equal(prefs.showGroup,true);
 console.log('Pred obnovením',prefs.deckName,prefs.deckSpan);
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('#startup',{state:'detached'});
 await p.waitForSelector('#deckGroup');
 assert.equal(await p.locator('#deckGroup').inputValue(),'Sily');
 await p.keyboard.press('j');await p.waitForSelector('#traces.folded');
 await p.keyboard.press('j');await p.waitForSelector('#traces.expanded');
 await action('measure.paddleN');
 await p.waitForSelector('#mainGraph');await action('pinMetric');await p.keyboard.press('Escape');
 assert.equal(await p.locator('#sparks .scope').count(),4);
 console.log('Obnova nastavení, tlačidlá, grafy a rozloženie OK');
 assert.deepEqual(errors,[]);
}finally{await b.close()}
