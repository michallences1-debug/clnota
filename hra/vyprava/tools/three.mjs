// Two independent browser profiles and a bow player on the loopback QA boat.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {existsSync,mkdirSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import WebSocket from 'ws';
const executablePath=[process.env.BROWSER_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 '/usr/bin/chromium','/usr/bin/google-chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));
const url='http://127.0.0.1:8827';
mkdirSync('test-results',{recursive:true});
const b=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
const errors=[];
const until=async(test,text)=>{
 const now=Date.now();
 while(!test()){
   if(Date.now()-now>24000||errors.length)throw Error(text+' '+errors.join('; '));
   await wait(70);
 }
};
let snapshot,seat=-1,occupied=[],votes=[];
const bow=new WebSocket(url.replace('http:','ws:')+'/posadka',{origin:url});
const send=(name,extra)=>bow.send(JSON.stringify({type:'action',name,...extra}));
bow.on('message',raw=>{
 const m=JSON.parse(raw);
 if(m.type==='hello')bow.send(JSON.stringify({type:'join',seat:1}));
 if(m.type==='busy')errors.push('Predák v QA obsadený');
 if(m.type==='seat')seat=m.seat;
 if(m.type==='crew'){occupied=m.occupied;votes=m.votes||[]}
 if(m.type==='state')snapshot=m;
});
try {
 const action=(p,key)=>p.locator('[data-act="'+key+'"]:visible').first().click();
 const snap=(p,k)=>p.screenshot({path:'test-results/three-'+k+'.jpg',quality:92,timeout:65000});
 const open=async(hash,i,width,height)=>{
   const p=await b.newPage({viewport:{width,height}});
   p.setDefaultTimeout(105000);
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
   await p.addInitScript(()=>localStorage.setItem('clnota.local.v1',JSON.stringify({prefs:{quality:'low',muted:true}})));
   await p.goto(url+'/?vyvoj=1'+hash,{waitUntil:'domcontentloaded'});
   await p.waitForSelector('#startup',{state:'detached'});
   await p.waitForSelector('#peers[data-seat="'+i+'"] [data-act="seat0"]:visible');
   return p;
 };
 await until(()=>seat===1&&snapshot,'Predák na serveri');
 send('pause');send('defaults');await wait(460);send('reset');
 const a=await open('#zadak',0,1180,720);
 await until(()=>snapshot.present.every(Boolean)&&snapshot.present.length===2,'Posádka 2/2');
 assert.equal(snapshot.config.people,2);
 assert.equal(snapshot.mass,414);
 assert.equal(occupied.length,2);
 await action(a,'seats');await action(a,'openMiddle');
 await until(()=>votes[0],'Prvý súhlas');
 assert.equal(occupied.length,2);assert.equal(snapshot.config.people,2);
 await a.waitForSelector('[data-act="cancelMiddle"]');await snap(a,'waiting');
 send('middle',{on:true});
 await until(()=>snapshot.config.people===3&&occupied.length===3,'Pasívny člen');
 await a.waitForSelector('#inviteMiddle');
 assert.equal(await a.locator('#inviteMiddle').inputValue(),url+'/#stred');
 assert.deepEqual(snapshot.present,[true,true,false]);assert.equal(snapshot.mass,504);
 await snap(a,'ready');await a.keyboard.press('Escape');
 console.log('2/2 → súhlas prvého → obaja → 504 kg, čaká sa na tretieho.');
 const c=await open('#stred',2,890,630);
 await until(()=>snapshot.present.length===3&&snapshot.present.every(Boolean),'Vstup hráča');
 await snap(c,'view');
 await c.keyboard.press('t');
 const mass=c.locator('#fields input[data-option="massC"][type="number"]');
 await mass.fill('75');await mass.press('Tab');
 await until(()=>snapshot.config.massC===75&&snapshot.mass===489,'Hmotnosť v strede');
 await c.keyboard.press('Escape');
 await c.keyboard.down('w');
 await until(()=>snapshot.boat.crewInput?.[2]?.pull>1,'Samostatný záber');
 assert.equal(snapshot.boat.crewInput[0].pull,0);assert.equal(snapshot.boat.crewInput[1].pull,0);
 await c.keyboard.down('q');await until(()=>Math.abs(snapshot.boat.crewInput[2].lean)>.1,'Náklon');
 await c.keyboard.up('q');await c.keyboard.up('w');send('pause');
 await until(()=>!snapshot.running,'Pauza');
 const {tick,epoch}=snapshot;
 await c.setViewportSize({width:360,height:720});await snap(c,'mobile');
 assert.ok(await c.locator('#peers').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
 await action(c,'seats');await c.waitForSelector('.crewPage');
 assert.equal(await c.locator('[data-act=closeMiddle]').count(),0);
 await c.keyboard.press('Escape');
 await action(a,'seats');await action(a,'closeMiddle');await action(a,'keepMiddle');
 assert.equal(snapshot.config.people,3);
 await action(a,'closeMiddle');await action(a,'dropMiddle');
 await until(()=>snapshot.config.people===2&&occupied.length===2,'Zrušenie súhlasu');
 await c.waitForSelector('#peers[data-seat="-1"]');
 assert.equal(snapshot.tick,tick);assert.equal(snapshot.epoch,epoch);assert.equal(snapshot.mass,414);
 assert.deepEqual(snapshot.present,[true,true]);assert.ok(!votes.some(Boolean));
 assert.ok(!snapshot.boat.crewInput?.[2]);
 await a.keyboard.press('Escape');await action(a,'observe');
 send('defaults');await wait(410);send('reset');await wait(500);
 bow.send(JSON.stringify({type:'leave'}));await until(()=>seat===-1,'Koniec QA');
 console.log('Tretia kamera, vlastná hmotnosť, záber, náklon, odvolanie aj telefón OK.');
 assert.deepEqual(errors,[]);
}finally{
 bow.close();await b.close();
}
