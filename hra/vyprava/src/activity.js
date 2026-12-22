import {button,fmt} from './icons.js';
// Optional, same room and build as every other crew member. Display-only.
export function livePanel(app){
 if(!app.online||new URLSearchParams(location.search).get('vyvoj')!=='1')return;
 const view=document.createElement('section');
 view.id='shipDev';view.className='instrument';
 view.innerHTML=`<header>${button('toggleLive','Zobraziť alebo zbaliť vývoj','tools','Vývoj')}<small></small></header><div><h3>Spoločná zostava</h3><span></span><ol aria-live="polite"></ol></div>`;
 document.querySelector('.hud').append(view);
 const stats=view.querySelector('span'),count=view.querySelector('small'),list=view.querySelector('ol');
 const toggle=view.querySelector('button');
 const detail=view.querySelector('div');
 const set=open=>{
   toggle.setAttribute('aria-expanded',String(open));detail.hidden=!open;
   view.classList.toggle('slim',!open);
   if(!open)app.instruments?.paint(true);
 };
 set(innerWidth>=1080&&innerHeight>=700);
 const space=matchMedia('(max-width: 925px), (max-height: 699px)');
 space.addEventListener('change',()=>{if(space.matches)set(false)});
 toggle.addEventListener('click',()=>{
   if(detail.hidden&&innerWidth<=540&&app.instruments.wide&&!app.instruments.folded)app.instruments.handle('deck');
   set(detail.hidden);
 });
 let seen='',reading=false;
 const time=new Intl.DateTimeFormat('sk-SK',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Bratislava'});
 const refresh=async()=>{
  if(reading||document.hidden)return;
  try{
   reading=true;
   const res=await fetch('./vyvoj.json',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6000)});
   if(!res.ok)return;
   const rows=await res.json();
   if(!Array.isArray(rows)||!rows.length||seen===rows[0].at)return;
   seen=rows[0].at;count.textContent=time.format(seen);
   list.replaceChildren(...rows.map(n=>{
     const li=document.createElement('li'),date=document.createElement('time');
     date.textContent=new Date(n.at).toLocaleDateString('sk-SK',{timeZone:'Europe/Bratislava',day:'numeric',month:'numeric'})+'  '+time.format(n.at);
     li.append(date,document.createTextNode(n.text));return li;
   }));
  }catch{}finally{reading=false}
 };
 refresh();setInterval(refresh,14000);
 setInterval(()=>{
   if(document.hidden||detail.hidden)return;
   const n=app.net,tick=n?.queue?.at(-1)?.data?.tick;
   stats.textContent=`${document.documentElement.dataset.version} · ${app.link?.solo?'samostatná skúška':n?.connected?'pripojené':'obnovujem spojenie'} · ${fmt(app.sim.elapsed)} s · krok ${tick??'…'}`+((n?.connected&&app.sim.running)?` · rezerva ${Math.round(n.playback.delay)} ms · rozptyl ${Math.round(n.playback.jitter)} ms`:'');
 },600);
}
