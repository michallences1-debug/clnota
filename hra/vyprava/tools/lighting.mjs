// Compare pixels from a single frozen clock and camera, no live connection.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {candela,lightOutput} from '../src/optics.js';
const executablePath=[process.env.BROWSER_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 '/usr/bin/chromium','/usr/bin/google-chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));
mkdirSync('test-results',{recursive:true});
const b=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
const errors=[];
try {
 const p=await b.newPage({viewport:{width:1080,height:656}});
 p.setDefaultTimeout(105000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))});
 await p.addInitScript(()=>localStorage.setItem('clnota.local.v1',JSON.stringify({prefs:{quality:'low',muted:true,motion:false}})));
 await p.goto(pathToFileURL(resolve('dist/test.html')).href,{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#startup',{state:'detached'});
 await p.waitForFunction(()=>window.clnota?.world?.boat);
 await p.waitForTimeout(1000);
 const frame=async(name,power,angle=36,rain=0,tilt=-4,yaw=32)=>{
  const info=await p.evaluate(({power,angle,rain,tilt,yaw})=>{
   const {world:w,town:s,sim:n,level}=window.clnota;
   n.running=false;level.view=1;
   s.yaw=yaw*Math.PI/180;s.ship.a=Math.PI/2-s.yaw;
   n.configure({...s.config,hour:23,dayCycle:false,rain,fog:0,lightbar:'roof',lampW:power||108,lampAngle:angle,lampTilt:tilt});
   s.lights=!!power;n.readout();
   w.center();w.force=true;w.draw(0,0);
   const spot=w.boat.beamOrigin.children.find(v=>v.isSpotLight);
   const gl=w.renderer.getContext(),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
   const pixels=new Uint8Array(width*height*4);
   gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   const data=w.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1];
   // Central strip above the waterline in this stern view.
   const band=(l,r,b,t)=>{
    let sum=0,count=0;
    for(let y=Math.floor(b*height);y<height*t;y++)for(let x=Math.floor(l*width);x<width*r;x++){
     const i=4*(width*y+x);
     sum+=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];count++;
    }
    return sum/count;
   };
   return {bank:band(.39,.61,.557,.77),edge:band(.04,.18,.557,.77),cd:spot?.intensity||0,cutoff:spot?.distance||0,
     half:spot?.angle||0,water:w.water.u.beam.value,data};
  },{power,angle,rain,tilt,yaw});
  writeFileSync('test-results/light-'+name+'.jpg',Buffer.from(info.data,'base64'));
  console.log(name, 'breh',info.bank.toFixed(2),'okraj',info.edge.toFixed(2),'cd',info.cd.toFixed(2));
  assert.equal(info.cutoff,0);
  assert.ok(Math.abs(info.cd-candela(lightOutput(power),angle))<1e-4);
  assert.ok(Math.abs(info.water-info.cd/candela(11500,36))<1e-6);
  if(power)assert.ok(Math.abs(info.half-Math.PI*angle/360)<1e-6);
  return info.bank;
 };
 await frame('cold',0);
 const dark=await frame('off',0);
 const low=await frame('35',35);
 const full=await frame('108',108);
 await frame('wide',108,75);
 await frame('narrow',108,25,.75);
 await frame('bridge',108,36,0,0,122);
 assert.deepEqual(errors,[]);
 assert.ok(full>low&&low>dark&&full>dark+4);
 await p.keyboard.press('t');await p.locator('#physFilter').fill('svetlá');
 await p.locator('.lampReport').scrollIntoViewIfNeeded();
 await p.waitForFunction(()=>document.querySelector('#lamp100')?.textContent.includes('5,11'));
 await p.screenshot({path:'test-results/light-settings.jpg',quality:94});
 await p.locator('#physFilter').blur();
 await p.keyboard.press('l');
 await p.waitForFunction(()=>document.querySelector('#lampState')?.textContent.startsWith('Po zapnutí'));
 await p.locator('.lampReport button').click();
 await p.waitForFunction(()=>document.querySelector('#lampState')?.textContent.startsWith('Svieti'));
 assert.deepEqual(errors,[]);
}finally{
 if(errors.length)console.error(errors.slice(0,2));
 await b.close();
}
