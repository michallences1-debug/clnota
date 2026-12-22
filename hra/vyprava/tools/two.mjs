// Two independent browser storage areas share a boat. Only use an empty QA room.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {existsSync,mkdirSync} from 'node:fs';
const executablePath=[process.env.BROWSER_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 '/usr/bin/chromium','/usr/bin/google-chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));
const url='http://127.0.0.1:8827/';
mkdirSync('test-results',{recursive:true});
const b=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
const errors=[],latest=[null,null];
try{
 const pages=[];
 for(let seat=0;seat<2;seat++){
  const p=await b.newPage({viewport:{width:930,height:625}});
  pages.push(p);p.setDefaultTimeout(85000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,200))});
  p.on('console',m=>{if(m.type()==='error'){const e=m.text().slice(0,360);errors.push(e);console.error(e)}});
  p.on('websocket',ws=>ws.on('framereceived',f=>{
   const m=JSON.parse(f.payload);if(m.type==='state')latest[seat]=m;
  }));
  await p.addInitScript(()=>{localStorage.setItem('clnota.local.v1',JSON.stringify({prefs:{quality:'low',muted:true}}))});
  await p.goto(url+(seat?'#predak':'#zadak'),{waitUntil:'domcontentloaded'});
  await p.waitForSelector('#startup',{state:'detached'});
  await p.waitForSelector('#peers[data-seat="'+seat+'"]');
  await p.waitForFunction(()=>document.querySelector('#count')?.textContent.startsWith('Posádka'));
  console.log('Miesto',seat,await p.locator('#peers').innerText());
 }
 const [a,c]=pages;
 await a.waitForFunction(()=>document.querySelector('#count')?.textContent.endsWith('2/2'));
 await a.waitForSelector('#startup',{state:'detached'});
 await c.waitForSelector('#startup',{state:'detached'});
 const ready=async p=>p.waitForFunction(()=>document.querySelector('#count')?.textContent.endsWith('2/2')&&document.querySelector('#peers')?.dataset.seat!=='-1');
 await Promise.all(pages.map(ready));
 await a.keyboard.press('r');
 await a.keyboard.press('t');
 const defaults=async p=>{
   await ready(p);
   await p.locator('[data-act=defaults]').click();
   await p.locator('[data-act=applyDefaults]').click();
   await p.waitForFunction(()=>document.querySelector('#changeBy')?.textContent.includes('obnovené'));
 };
 await defaults(a);await a.keyboard.press('Escape');
 await a.waitForTimeout(500);
 const snap=async(p,id)=>p.screenshot({path:'test-results/mp-'+id+'.jpg',quality:92,timeout:40000});
 await snap(a,'rear');await snap(c,'front');
 await a.keyboard.down('w');await c.keyboard.down('w');
 await c.waitForFunction(()=>document.querySelector('#release')?.hidden);
 await c.waitForTimeout(950);
 await a.keyboard.up('w');await c.keyboard.up('w');await a.keyboard.press('p');
 await a.waitForFunction(()=>!document.querySelector('#release')?.hidden);
 await a.waitForTimeout(220);
 console.log('Dva vstupy',latest.map(m=>[m.tick,m.boat.x,m.boat.z,m.mass]));
 assert.equal(latest[0].tick,latest[1].tick);assert.equal(latest[0].boat.x,latest[1].boat.x);
 assert.notEqual(latest[0].boat.x,105);
 await a.keyboard.press('i');
 await a.waitForSelector('#mainGraph');
 assert.ok(await a.locator('#mainGraph').evaluate(e=>e.width>300));
 await snap(a,'graph');
 await a.locator('[data-act="tab.curve"]').click();await snap(a,'curve');
 await a.locator('[data-act="tab.load"]').click();await snap(a,'load');
 await a.locator('[data-act="tab.journal"]').click();
 const [download]=await Promise.all([a.waitForEvent('download'),a.locator('.recordFoot [data-act=recordCSV]').click()]);
 await download.saveAs('test-results/merania.csv');
 await a.keyboard.press('Escape');
 await a.waitForSelector('#traces');
 await a.keyboard.press('t');await c.keyboard.press('t');
 const front=c.locator('details:has(input[data-option=massB])');
 if(!await front.evaluate(el=>el.open))await front.locator('summary').click();
 await c.locator('input[type=number][data-option="massB"]').fill('76');
 await c.locator('input[type=number][data-option="massB"]').press('Tab');
 await a.waitForFunction(()=>document.querySelector('input[type=range][data-option=massB]')?.value==='76');
 await a.locator('input[type=number][data-option="massA"]').fill('82');
 await a.locator('input[type=number][data-option="massA"]').press('Tab');
 await c.waitForFunction(()=>document.querySelector('input[type=range][data-option=massA]')?.value==='82');
 await snap(c,'config');
 const x=await a.locator('#weight').innerText(),y=await c.locator('#weight').innerText();
 assert.equal(x,y);assert.equal(latest[0].mass,392);
 console.log('Súčet posádky a výstroja',x,y);
 await c.keyboard.press('Escape');
 await c.reload({waitUntil:'domcontentloaded'});
 await c.waitForSelector('#peers[data-seat="1"]');
 await c.waitForFunction(()=>document.querySelector('#count')?.textContent.endsWith('2/2'));
 assert.equal(latest[1].config.massA,82);
 const before=latest[0];
 await defaults(a);
 await c.waitForTimeout(500);
 for(const m of latest){
  assert.equal(m.mass,414);assert.equal(m.config.massB,90);assert.equal(m.config.massA,90);
  assert.equal(m.boat.x,before.boat.x);assert.equal(m.boat.z,before.boat.z);
  assert.equal(m.tick,before.tick);
 }
 console.log('Reset bez presunu',latest[0].mass);
 await a.keyboard.press('Escape');
 await c.setViewportSize({width:390,height:844});await c.waitForTimeout(1000);await snap(c,'phone');
 assert.deepEqual(errors,[]);
 console.log('MP OK');
}finally{await b.close()}
