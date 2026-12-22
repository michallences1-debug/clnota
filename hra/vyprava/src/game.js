import {livePanel} from './activity.js';
import {Helm} from './helm.js';

const app=new Helm(__CLNOTA_TEST__,!__CLNOTA_TEST__&&/^https?:$/.test(location.protocol));
if(__CLNOTA_TEST__)window.clnota=app;
const startup=document.getElementById('startup'),label=document.getElementById('loadText');
app.progress=async text=>{
 if(label)label.textContent=text;
 await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
};

// The release server exposes just the verified HTML and its version. A disk copy works offline.
function syncBuild(){
 if(__CLNOTA_TEST__||!/^https?:$/.test(location.protocol))return;
 const version=document.documentElement.dataset.version;
 let pending=false,running=false,changed=false;
 const update=async()=>{
  if(document.hidden||running||app.link?.solo)return;
  running=true;
  try{
   if(!pending){
    const res=await fetch('./version.json',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6000)});
    if(!res.ok)return;
    const m=await res.json();
    if(!/^[a-f0-9]{9}$/.test(m.version)||m.version===version)return;
    pending=true;
   }
   if(app.sim.running||app.page){
    if(!changed){changed=true;app.note('Nová verzia je pripravená. Načíta sa po pozastavení.',5200)}
    return;
   }
   // Do not reload on an intermittent network error or lose a user's pending changes.
   const head=await fetch(location.href,{method:'HEAD',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)});
   if(head.ok&&head.headers.get('x-clnota-version')&&head.headers.get('x-clnota-version')!==version){
     app.save();location.reload();
   }
  }catch{}finally{running=false}
 };
 document.addEventListener('visibilitychange',update);
 window.addEventListener('focus',update);
 setInterval(()=>{if(pending)update()},1800);
 setInterval(update,30000);
}
app.start().then(async()=>{
 syncBuild();livePanel(app);
 await app.progress(app.online?'Pripájam k spoločnému člnu…':'Dokončujem scénu…');
 await Promise.race([Promise.all([app.level.ready,app.net?.firstState]),new Promise(r=>setTimeout(r,6400))]);
 app.world.force=true;
 await app.progress('Pripravujem pohľad z paluby…');
 startup?.remove();
}).catch(error=>{
 console.error(error);
 const p=label||document.getElementById('notice');
 p.innerText='Člnota sa nespustila. '+error.message+' · Použi prehliadač s podporou WebGL 2.';
 p.classList.add('active');
});
