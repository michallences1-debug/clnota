// Frozen local samples only. Scrubbing a chart never rewinds the shared boat.
import {catalog,metrics,csv} from './readings.js';
import {button,esc,fmt} from './icons.js';

const storageKey='clnota.previous.v1';
export const seconds=30;
const presets={
 'Stabilita':['heel','margin','water','peak'],
 'Kormidlo a pohony':['speed','yawRate','motorN','sailN'],
 'Pádlovanie':['pullA','pullB','pullC','paddleN'],
 'Vlny a voda':['eta','rise','inflow','water'],
 'Výrez motora':['transomMargin','transomIngress','inflow','water'],
 'Plytčina':['depth','hardClear','boardAngle','boardEffect'],
 'Momenty':['windM','restore','crew','waveM']
};
const tracks=Object.values(metrics);
const columns=tracks.map(m=>m.key).join(',');
const stamp=t=>{
 const d=Math.round(t*10),h=Math.floor(d/36000),m=Math.floor(d/600)%60;
 return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(Math.floor(d/10)%60).padStart(2,'0')+','+d%10;
};
const value=(n,m)=>Number.isFinite(n)?fmt(n,m.digits)+' '+m.unit:'—';
const find=(root,id)=>root.querySelector('[data-r="'+id+'"]');
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export function cutTrip(record,{loss='',street='',events=[],shared=false,people=0,planV2=false}={}){
 const end=record.last?.[0];
 if(!Number.isFinite(end))return null;
 const rows=record.rows.filter(r=>r[0]>=end-seconds-.00001);
 if(rows.length<2||end<=rows[0][0])return null;
 const log=events.filter(e=>Number.isFinite(e.at)&&e.at>=rows[0][0]&&e.at<=end+.001)
  .map(e=>({at:e.at,msg:e.msg})).sort((a,b)=>a.at-b.at).slice(-10);
 // Recorder replaces the row at a paused time, never edits a row in place.
 return {columns,rows,log,loss,street,shared,people,planV2};
}
export function parseTrip(raw){
 try{
   const q=JSON.parse(raw);
   if(q?.columns!==columns||!Array.isArray(q.rows)||q.rows.length<2||q.rows.length>3600)return null;
   let t=-1;
   for(const r of q.rows){
     if(!Array.isArray(r)||r.length!==catalog.length+1||!Number.isFinite(r[0])||r[0]<0||r[0]<=t)return null;
     if(r.some(v=>v!=null&&!Number.isFinite(v)))return null;
     t=r[0];
   }
   if(t-q.rows[0][0]>seconds+.001||!Array.isArray(q.log)||q.log.length>10||
      q.log.some(e=>!e||!Number.isFinite(e.at)||typeof e.msg!=='string'))return null;
   return q;
 }catch{return null}
}
export function nearestRow(rows,t){
 let a=0,b=rows.length-1;
 while(a<b){
   const mid=(a+b)>>1;
   if(rows[mid][0]<t)a=mid+1;else b=mid;
 }
 return a>0&&t-rows[a-1][0]<rows[a][0]-t?a-1:a;
}
export function landmarks(rows){
 const points=[];
 const add=(key,label,test)=>{
  const m=metrics[key];let found=-1;
  for(let i=0;i<rows.length;i++){
    const v=rows[i][m.index];
    if(Number.isFinite(v)&&test(v,found<0?null:rows[found][m.index]))found=i;
  }
  if(found>=0)points.push({label,key,index:found,amount:value(rows[found][m.index],m)});
 };
 add('heel','Najväčší náklon',(x,r)=>r==null||Math.abs(x)>Math.abs(r));
 add('margin','Najmenšia rezerva',(x,r)=>r==null||x<r);
 add('peak','Najväčšie zaťaženie',(x,r)=>r==null||x>r);
 add('inflow','Prvý prítok v zázname',(x,r)=>r==null&&x>0);
 if(points.length<4)add('speed','Najvyššia rýchlosť',(x,r)=>r==null||Math.abs(x)>Math.abs(r));
 return points;
}
const listOfMetrics=()=>{
 let last='',out='';
 for(const m of tracks){
   if(m.group!==last){
     if(last)out+='</optgroup>';
     out+=' <optgroup label="'+esc(m.group)+'">';last=m.group;
   }
   out+='<option value="'+m.key+'">'+esc(m.label)+'</option>';
 }
 return out+'</optgroup>';
};
const metricList=listOfMetrics();

// The SVG uses actual simulation seconds. A gap in received packets is a gap
// on every trace. The cursor always lands on a real, common sample.
export function tracePath(rows,m){
 const index=m.index,begin=rows[0][0],duration=rows.at(-1)[0]-begin;
 let lo=Infinity,hi=-Infinity;
 for(const r of rows)if(Number.isFinite(r[index])){lo=Math.min(lo,r[index]);hi=Math.max(hi,r[index])}
 if(!Number.isFinite(lo)||duration<=0)return null;
 const range=Math.max(hi-lo,m.span*.05,1e-4);
 const centre=(hi+lo)/2,y=v=>40-31*(v-centre)*2/range;
 let path='',prior=-Infinity;
 rows.forEach(r=>{
   const t=r[0],v=r[index];
   if(v==null){prior=-Infinity;return}
   path+=(t-prior>.401?'M':'L')+(1000*(t-begin)/duration).toFixed(2)+' '+y(v).toFixed(2);
   prior=t;
 });
 return {path,y,lo,hi};
}
function chart(rows,m){
 const plot=tracePath(rows,m);
 if(!plot)return {html:'<span class="tripEmpty">Bez údajov v tomto úseku</span>'};
 const {path,y,lo,hi}=plot;
 const zero=(m.signed||m.key==='margin'||m.key==='transomMargin')&&lo<=0&&hi>=0;
 const threshold=m.key==='peak'?100:zero?0:null;
 const guide=threshold!=null&&y(threshold)>=0&&y(threshold)<=80?`<path d="M0 ${y(threshold)} H1000" stroke="#f08e67" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>`:'';
 const html=`<svg viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden="true">
  <path stroke="#e9f2d621" d="M250 0V80 M500 0V80 M750 0V80 M0 40H1000"/>
  ${guide}<path d="${path}" fill="none" stroke="${m.color}" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
 </svg><div class="tripMarker"><i></i></div>`;
 return {html,y,lo,hi};
}

export class Review{
 constructor(app){
  this.app=app;this.preset='Stabilita';this.keys=presets[this.preset].slice();
  try{this.previous=parseTrip(sessionStorage.getItem(storageKey))}catch{}
 }
 current(){
  const {sim:n,town:s,net,instruments}=this.app;
  return cutTrip(n.record,{loss:n.loss,street:s.street,people:s.config.people,planV2:s.config.planV2,shared:!!net,events:instruments.events});
 }
 finish(trip=this.current()){
  if(trip){
   this.previous=trip;
   try{sessionStorage.setItem(storageKey,JSON.stringify(trip))}catch{}
  }
  this.app.instruments.events=[];
 }
 stop(){
  if(this.frame)cancelAnimationFrame(this.frame);
  this.frame=0;this.root=null;this.data=null;
 }
 open(){
  this.active=this.current();
  this.usePrevious=!this.active&&!!this.previous;
  this.show();
 }
 show(){
  this.stop();
  const data=this.data=this.usePrevious?this.previous:this.active;
  const tabs=`<nav class="tripHead">
    <button data-r="current" aria-pressed="${!this.usePrevious}" ${this.active?'':'disabled'}>Aktuálna</button>
    <button data-r="previous" aria-pressed="${this.usePrevious}" ${this.previous?'':'disabled'}>Predošlá</button>
    <span>${data?(data.shared?'Spoločná':'Samostatná')+' · '+esc(data.street):'Merania tejto karty'}</span>
   </nav>`;
  if(!data){
    this.app.drawer('Záznam plavby',tabs+'<p>Po rozjazde tu uvidíš posledných 30 sekúnd plavby. Po novej skúške ostanú v tejto karte aj merania predošlej jazdy.</p>'+button('close','Vrátiť sa na palubu','back','Paluba'));
    return;
  }
  const rows=data.rows,start=this.start=rows[0][0],end=this.end=rows.at(-1)[0];
  const points=landmarks(rows);
  const title=data.loss?esc(data.loss):'Úsek plavby';
  const options=Object.keys(presets).map(t=>`<option ${t===this.preset?'selected':''}>${esc(t)}</option>`).join('');
  const body=`${tabs}
    <section class="tripSummary"><h3>${title}</h3>
     <span>${stamp(start)} – ${stamp(end)} · ${rows.length} vzoriek</span>
    </section>
    <div class="tripPoints">${points.map(q=>`<button data-index="${q.index}"><small>${q.label}</small><b>${q.amount}</b><time>${stamp(rows[q.index][0])}</time></button>`).join('')}</div>
    <div class="tripControls">
      <button data-r="play">Prehrať</button>
      <select aria-label="Rýchlosť prehrávania" data-r="speed"><option value=".25">0,25×</option><option value=".5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
      <output data-r="at"></output>
      <select data-r="group" aria-label="Skupina kriviek">${options}<option disabled>Vlastné</option></select>
    </div>
    <div class="tripTracks">
    ${this.keys.map((key,i)=>`<div class="tripTrack">
      <div><select aria-label="Meranie ${i+1}" data-key="${i}">${metricList}</select>
      <b></b><small></small></div><div class="tripGraph"></div></div>`).join('')}
    <div class="tripSlider"><span>Čas plavby</span><div>
      <input type="range" min="0" max="${rows.length-1}" step="1" aria-label="Prejsť na vzorku" data-r="seek">
      <div><time>${stamp(start)}</time><time>${stamp(end)}</time></div>
    </div></div></div>
    <div class="tripLog">${data.log.map(e=>`<button data-index="${nearestRow(rows,e.at)}"><time>${stamp(e.at)}</time> ${esc(e.msg)}</button>`).join('')}</div>
    <p>Potiahnutím po grafe prechádzaš všetky štyri krivky naraz. Záznam obsahuje najviac posledných 30 sekúnd odmeraných v tejto karte. Prehrávanie nemení spoločnú jazdu.</p>
    <div class="recordFoot">${button('log','Otvoriť merania','graph','Merania')}<button data-r="export">Stiahnuť CSV</button>${button('close','Vrátiť sa na palubu','back','Paluba')}</div>`;
  this.app.drawer('Záznam plavby',body);
  const root=this.root=document.querySelector('#sheet .drawer');
  this.tracks=[...root.querySelectorAll('.tripTrack')];
  const control=id=>find(root,id);
  control('current').onclick=()=>{this.usePrevious=false;this.active=this.current()??this.active;this.show()};
  control('previous').onclick=()=>{this.usePrevious=true;this.show()};
  control('play').onclick=()=>this.frame?this.pause():this.play();
  control('seek').oninput=e=>{this.pause();this.seek(Number(e.target.value))};
  control('group').onchange=e=>{
   this.preset=e.target.value;this.keys=presets[this.preset].slice();this.draw();
  };
  control('export').onclick=()=>{
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));
   a.download='Clnota-zaznam-'+(this.usePrevious?'predosla':'aktualna')+'.csv';
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200);
  };
  for(const btn of root.querySelectorAll('button[data-index]')){
   btn.onclick=()=>{this.pause();this.seek(+btn.dataset.index)};
  }
  for(const [i,el] of this.tracks.entries()){
   const sel=el.querySelector('select');
   sel.onchange=()=>{this.keys[i]=sel.value;control('group').value='Vlastné';this.draw()};
   const area=el.querySelector('.tripGraph');
   const jump=e=>{
    this.pause();const box=area.getBoundingClientRect();
    const t=start+clamp((e.clientX-box.left)/box.width,0,1)*(end-start);
    this.seek(nearestRow(rows,t));
   };
   area.onpointerdown=e=>{area.setPointerCapture(e.pointerId);jump(e)};
   area.onpointermove=e=>{if(area.hasPointerCapture(e.pointerId))jump(e)};
  }
  this.index=rows.length-1;this.draw();
 }
 draw(){
  const rows=this.data.rows;
  this.charts=this.tracks.map((el,i)=>{
   const m=metrics[this.keys[i]],q=chart(rows,m);
   el.querySelector('select').value=m.key;
   el.querySelector('.tripGraph').innerHTML=q.html;
   el.querySelector('small').textContent=q.y?fmt(q.lo,m.digits)+' – '+fmt(q.hi,m.digits)+' '+m.unit:'';
   return {metric:m,value:el.querySelector('b'),marker:el.querySelector('.tripMarker'),y:q.y};
  });
  this.seek(this.index);
 }
 seek(i){
  this.index=i;
  const row=this.data.rows[i],at=stamp(row[0]),slider=find(this.root,'seek');
  find(this.root,'at').textContent=at;slider.value=i;slider.setAttribute('aria-valuetext',at);
  const position=(row[0]-this.start)/(this.end-this.start)*100+'%';
  for(const q of this.charts){
   const v=row[q.metric.index];
   q.value.textContent=value(v,q.metric);
   if(q.marker){
    q.marker.style.left=position;q.marker.firstElementChild.hidden=v==null;
    if(v!=null)q.marker.firstElementChild.style.top=q.y(v)/.8+'%';
   }
  }
 }
 pause(){
  cancelAnimationFrame(this.frame);this.frame=0;
  if(this.root)find(this.root,'play').textContent='Prehrať';
 }
 play(){
  const rows=this.data.rows;if(this.index===rows.length-1)this.seek(0);
  let t=rows[this.index][0],last=performance.now();
  const speed=find(this.root,'speed');
  find(this.root,'play').textContent='Zastaviť';
  const step=now=>{
   if(!this.root?.isConnected)return this.stop();
   t+=Math.max(0,now-last)*.001*Number(speed.value);last=now;
   const index=nearestRow(rows,t);
   if(index!==this.index)this.seek(index);
   if(t>=this.end)this.pause();
   else this.frame=requestAnimationFrame(step);
  };
  this.frame=requestAnimationFrame(step);
 }
}
