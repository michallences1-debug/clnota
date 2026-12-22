// Outage tests run only in the QA room. No network changes to the host machine.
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
const peer=new WebSocket(url.replace('http:','ws:')+'/posadka',{origin:url});
const control=(type,body)=>peer.send(JSON.stringify({type,...body}));
let received,joined=false,denied=false;
peer.on('message',raw=>{
 const m=JSON.parse(raw);
 if(m.type==='hello')control('join',{seat:1});
 if(m.type==='busy')denied=true;
 if(m.type==='seat')joined=m.seat===1;
 if(m.type==='state')received=m;
});
const check=async(test,text)=>{
 const now=Date.now();
 while(!test()){
   if(Date.now()-now>18000||denied)throw Error('Neprešlo '+text);
   await wait(100);
 }
};
try{
 await check(()=>received&&joined,'predák na QA serveri');
 control('action',{name:'pause'});
 const p=await b.newPage({viewport:{width:1050,height:674}});
 p.setDefaultTimeout(55000);p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 const click=key=>p.locator('[data-act="'+key+'"]:visible').first().click();
 const snap=key=>p.screenshot({path:'test-results/net-'+key+'.jpg',quality:92,timeout:35000});
 const hold=[],upstream=[];
 let mode='online',channel;
 await p.addInitScript(()=>localStorage.setItem('clnota.local.v1',JSON.stringify({prefs:{quality:'low',muted:true}})));
 await p.routeWebSocket('**/posadka',socket=>{
  if(mode==='dead'){hold.push(socket);return}
  console.log('QA WebSocket · pripájam');const link=socket.connectToServer();channel={link,socket};
  socket.onMessage(msg=>{if(mode==='online'){upstream.push(JSON.parse(msg));link.send(msg)}});
  link.onMessage(msg=>{if(mode==='online')socket.send(msg)});
 });
 await p.goto(url+'/?vyvoj=1#zadak',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#startup',{state:'detached'});
 const ready=async()=>{
  await p.waitForSelector('#peers[data-seat="0"]');
  await p.waitForFunction(()=>document.querySelector('#count')?.textContent.endsWith('2/2'));
  await check(()=>received.present.every(Boolean),'dve miesta');
 };
 await ready();console.log('Miesta obsadené');
 control('set',{key:'massB',value:79});await check(()=>received.config.massB===79,'parameter druhého hráča');
 const key=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('clnota-seat-v1'))?.key);
 const original=await key();assert.ok(original.length>=32);
 // First: socket dies silently. Keyboard must be cleared and only a local copy offered.
 mode='dead';const outage=Date.now();
 await p.waitForFunction(()=>document.querySelector('#count')?.textContent.includes('Obnovujem'));
 await p.waitForSelector('[data-act="trial"]:visible');
 console.log('Ponuka pri tichom výpadku po',Date.now()-outage,'ms');
 await snap('offer');await click('trial');
 await p.waitForSelector('[data-act="returnCrew"]:visible');
 const base=received.tick;control('set',{key:'massB',value:67});await check(()=>received.config.massB===67,'zmena na serveri');
 await p.keyboard.press('t');
 const local=p.locator('input[type=number][data-option="massA"]');
 if(!await local.isVisible())await p.locator('details').first().locator('summary').click();
 await local.fill('73');await local.press('Tab');await p.keyboard.press('Escape');
 await p.keyboard.down('w');await p.waitForTimeout(1500);await p.keyboard.up('w');await p.keyboard.press('p');
 await snap('trial');
 assert.equal(received.tick,base);assert.equal(received.config.massB,67);
 assert.notEqual(received.config.massA,73);
 assert.equal(await key(),original);
 const index=upstream.length;
 // Recovery is passive until explicit rejoin. No offline commands may cross.
 mode='online';
 while(hold.length)await hold.pop().close().catch(()=>{});
 await p.waitForFunction(()=>document.querySelector('#count')?.textContent.includes('server dostupný'));
 await p.keyboard.press('l');await p.waitForTimeout(500);
 assert.ok(upstream.slice(index).every(m=>m.type==='join'&&m.seat===-1));
 assert.equal(await key(),original);
 await click('returnCrew');await ready();assert.notEqual(await key(),original);
 await p.keyboard.press('t');
 await p.waitForFunction(()=>document.querySelector('input[type=range][data-option="massB"]')?.value==='67');
 assert.notEqual(await local.inputValue(),'73');
 await p.keyboard.press('Escape');await snap('back');
 const key2=await key();await channel.socket.close();await channel.link.close();
 await p.waitForFunction(k=>JSON.parse(sessionStorage.getItem('clnota-seat-v1'))?.key!==k, key2);
 await ready();assert.equal(received.config.massB,67);
 await p.keyboard.press('t');
 await click('defaults');await click('applyDefaults');
 await check(()=>received.config.massB===90,'obnovenie parametrov v QA');
 assert.deepEqual(errors,[]);console.log('Samostatná skúška izolovaná, návrat aj opakovaná obnova sedadla OK.');
}finally{
 peer.close();await b.close();
}
