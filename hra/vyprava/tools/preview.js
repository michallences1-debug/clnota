import {Stage, Reach} from '../src/stage3d.js';
import {stages,clamp,modes} from '../src/route.js';
import {freshRun,makeCourse,voyageStep,drive,bail,mileage,validRun} from '../src/voyage.js';
import {Sound} from '../src/audio.js';
const $=s=>document.querySelector(s);
document.body.innerHTML=`<style>
*{box-sizing:border-box}body{font:600 14px/1.3 -apple-system,system-ui,sans-serif;overflow:hidden}canvas,main{position:fixed;inset:0;width:100%;height:100%}main{pointer-events:none;background:linear-gradient(#0414189c,transparent 19%,transparent 78%,#031211cd);display:flex;flex-direction:column;justify-content:space-between;padding:3vh 3vw}
:root{--accent:#ffb443}h1{font-size:clamp(23px,3vw,54px);font-stretch:condensed;font-weight:900;margin:.18em 0;letter-spacing:-.04em;line-height:1.04;text-shadow:0 2px 8px #0006}header,footer,.row{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:flex-start}header,footer{text-shadow:0 2px 6px #0008}small{text-transform:uppercase;letter-spacing:.13em;font-weight:700;color:#fff4db;font-size:11px}
button,a,select{pointer-events:auto;font:inherit;font-weight:700;color:#fff5e3;background:#081619c9;border:1px solid #fff4;padding:10px 15px;border-radius:4px;text-decoration:none;cursor:pointer}button:hover,a:hover,select:hover,.primary{background:var(--accent);border-color:var(--accent);color:#182023}a[hidden]{display:none}header strong{display:inline-block;bordeR-radius:2px;background:#011921bd;padding:7px 10px 6px;letter-spacing:.16em;color:var(--accent);font-size:11px}.row{align-items:center;justify-content:flex-end;gap:5px}#msg{padding:10px 0;max-width:90vw;color:#fff5dd}#line{height:3px;background:#fff3;margin:10px 0 0;width:min(36vw,410px)}#bar{height:100%;background:var(--accent)}#km{font-variant-numeric:tabular-nums}footer{align-items:end}#stats{font-size:18px}#time{font-variant-numeric:tabular-nums;opacity:.8;margin-left:10px}
@media(max-width:750px){button,select,a{padding:8px;font-size:12px}#msg{font-size:12px}#line{width:90vw}#stats{font-size:14px}.row{justify-content:flex-start}small{font-size:9px}}
</style><canvas></canvas><main><header><section><strong>● &nbsp; VÝVOJ NAŽIVO</strong><small id="time"></small><h1></h1><small id="km"></small><div id="line"><div id="bar"></div></div></section><div class="row"><a hidden href="/hra" id="play" class="primary">Otvoriť hru →</a><select aria-label="Etapa">${stages.map((s,i)=>`<option value="${i}">${i+1} · ${s.name}</option>`).join('')}</select><button id="sound">Zapnúť zvuk</button><button id="cam">Kamera</button></div></header>
<footer><section><div id="stats"></div><div id="msg"></div><small>A / D &nbsp; smer &nbsp;&nbsp; W &nbsp; zrýchliť &nbsp;&nbsp; S &nbsp; brzdiť &nbsp;&nbsp; C &nbsp; kamera</small></section>
<div class="row"><button id="auto" class="primary">Prebrať kormidlo</button><button id="pause">Pauza</button><button id="again">Od začiatku</button></div></footer></main>`;
const sound=new Sound(),world=new Stage($('canvas'),{quality:'high',motion:true});
let r,c,lvl,auto=true,pause=false,unmuted=false,old=0,ended=0,revision=0;
const held=new Set();
function setup(i,save=null){
 r=save||freshRun('free',i);
 c=makeCourse(r);lvl=new Reach(r,c,(e,p)=>sound.fx(e,p));
 world.load(lvl);ended=0;
 $('select').value=i;$('h1').textContent=c.s.from+' → '+c.s.to;
 $('#auto').textContent=auto?'Prebrať kormidlo':'Zapnúť autopilota';
 $('#pause').textContent=pause?'Pokračovať':'Pauza';
}
const save=()=>{try{sessionStorage.setItem('dev',JSON.stringify({r,auto,pause,v:lvl.view}))}catch{}};
try{const d=JSON.parse(sessionStorage.getItem('dev'));if(validRun(d?.r)&&d.r.phase==='river'){auto=d.auto;pause=d.pause;setup(d.r.stage,d.r);lvl.view=d.v||0}}catch{}
if(!r)setup(0);
const channel=new EventSource('/live');
channel.onmessage=({data})=>{
 const u=JSON.parse(data);
 if(revision&&u.revision>revision){save();location.reload();return}
 revision=u.revision;$('#msg').textContent=u.info;$('#play').hidden=!u.release;
 $('#time').textContent=new Date(u.revision).toLocaleTimeString('sk-SK');
};
addEventListener('pagehide',save);
addEventListener('resize',()=>world.resize());
const toggle=force=>{auto=force;$('#auto').textContent=auto?'Prebrať kormidlo':'Zapnúť autopilota'};
$('#auto').onclick=()=>toggle(!auto);
$('#pause').onclick=()=>{pause=!pause;$('#pause').textContent=pause?'Pokračovať':'Pauza'};
$('#again').onclick=()=>setup(r.stage);
$('select').onchange=e=>{setup(+e.target.value);e.target.blur()};
$('#sound').onclick=()=>{sound.init();unmuted=!unmuted;sound.set({muted:!unmuted,volume:.55});$('#sound').textContent=unmuted?'Vypnúť zvuk':'Zapnúť zvuk'};
$('#cam').onclick=()=>lvl.view=(lvl.view+1)%3;
addEventListener('keydown',e=>{
 if(e.target.matches('select')||e.metaKey||e.ctrlKey)return;
 const k=e.code;held.add(k);
 if(e.repeat)return;
 if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))toggle(false);
 if(k==='KeyC')$('#cam').click();
 if(k==='KeyP'||k==='Escape')$('#pause').click();
 if(k==='Digit1')drive(r,'paddle');
 if(k==='Digit2')drive(r,'sail');
 if(k==='Digit3')drive(r,'motor');
 if(k==='KeyB')bail(r);
});
addEventListener('keyup',e=>held.delete(e.code));addEventListener('blur',()=>held.clear());
const key=(a,b)=>held.has(a)||held.has(b);
function tick(now){
 const dt=Math.max(.001,Math.min(.075,(now-(old||now))/1000));old=now;
 if(!pause){
  const n=Math.ceil(dt*60);
  for(let j=0;j<n;j++){
   const l=r.leg,x=c.safe(l.d+6);
   const steer=auto?clamp((x-l.x)*.36-.106*l.vx,-1,1):Number(key('KeyD','ArrowRight'))-Number(key('KeyA','ArrowLeft'));
   voyageStep(r,c,{steer,boost:!auto&&key('KeyW','ArrowUp'),brake:!auto&&key('KeyS','ArrowDown')},dt/n,(a,p)=>sound.fx(a,a==='horn'?p:0));
  }
  if(r.phase!=='river'){ended+=dt;if(ended>2.6)setup((r.stage+1)%stages.length)}
 }
 const l=r.leg;
 world.draw(l.time+.65,pause?0:dt);
 $('#km').textContent=c.s.river+'   /   '+Math.floor(mileage(r))+' km   /   '+(auto?'Autopilot':'Ručné ovládanie');
 $('#bar').style.width=(l.d/c.s.len*100)+'%';
 $('#stats').textContent=modes[r.mode]+'   ·   '+Math.round(l.speed*3.6)+' km/h   ·   '+l.gates+' / '+c.gates.length+' brán';
 sound.update({scene:pause?'pause':'river',dt,speed:l.speed,drive:r.mode,effort:l.effort,wind:c.s.wind,night:c.s.night,storm:c.s.rain?1:0});
 requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
