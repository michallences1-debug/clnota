import {button,esc,fmt,icon,clock} from './icons.js';
import {catalog,metrics,csv} from './readings.js';
import {planWarning} from './loads.js';

const $=q=>document.querySelector(q);
const {abs,min,max,round,floor,ceil,log10,PI}=Math;
const defaults=['heel','margin','peak'];
const overview=['speed','yawRate','heel','margin','water','depth','drive','peak'];
const grouped=group=>group==='Prehľad'?overview:catalog.filter(([name])=>name===group).map(([,key])=>key);
const sections=['Prehľad',...new Set(catalog.map(row=>row[0]))];
const fmtVal=(v,m)=>Number.isFinite(v)?fmt(v,m.digits):'—';
const txt=(n,v)=>{if(n&&n.textContent!==v)n.textContent=v};
const val=(v,unit,d=1)=>Number.isFinite(v)?fmt(v,d)+' '+unit:'—';
function canvas(el){
 const w=el.clientWidth,h=el.clientHeight;
 if(!w||!h)return;
 const d=Math.min(2,window.devicePixelRatio||1),width=round(w*d),height=round(h*d);
 if(el.width!==width||el.height!==height){el.width=width;el.height=height}
 const g=el.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
 g.lineCap='round';g.lineJoin='round';g.font='11px Plex, monospace';
 return {g,w,h};
}
function line(g,color,x1,y1,x2,y2,width=1){
 g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
}
function dot(g,color,x,y,r=3){
 g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,PI*2);g.fill();
}
function markText(g,color,text,x,y,align='left'){
 g.fillStyle=color;g.textAlign=align;g.fillText(text,x,y);
}
function tickSpacing(range){
 const q=10**floor(log10(max(1e-6,range*.26))),v=range*.26/q;
 return (v>5?10:v>2?5:v>1?2:1)*q;
}
// Time-domain line chart. Missing measurements remain open and sudden extrema survive decimation.
export function plot(el,rec,m,seconds,mini=false,hover=null){
 const c=canvas(el),last=rec.last;
 if(!c||!last)return;
 const {g,w,h}=c,rows=rec.rows,k=m.index;
 let lo=Infinity,hi=-Infinity;
 const end=last[0];
 // Expand the first few seconds to show individual strokes even near departure.
 seconds=min(seconds,max(4,4*ceil((end-rows[0][0])/4)));
 const start=end-seconds;
 const left=mini?2:54,right=w-(mini?4:11),top=mini?3:12,bottom=h-(mini?4:27);
 if(right<=left)return;
 let first=rows.length-1;
 while(first>0&&rows[first-1][0]>=start)first--;
 for(let j=first;j<rows.length;j++){
  const v=rows[j][k];if(!Number.isFinite(v))continue;lo=min(lo,v);hi=max(hi,v);
 }
 if(lo>hi){if(!mini)markText(g,'#ccd5d2',m.key.startsWith('transom')?'Výrez má iba druhý plán':m.key==='pullC'?'Stredné miesto nie je otvorené':'Čakám na údaje',w/2,h/2,'center');return}
 let lower,upper,range=max(hi-lo,m.span);
 if(m.signed){upper=max(abs(lo),abs(hi),m.span*.5)*1.12;lower=-upper}
 else{lower=min(lo,max(0,(lo+hi-range)*.5-range*.08));upper=max(hi+range*.08,lower+range*1.16)}
 const x=t=>left+(right-left)*(t-start)/seconds,y=v=>bottom-(v-lower)/(upper-lower)*(bottom-top);
 const guide='rgba(219,232,224,.13)',base='rgba(219,232,224,.29)';
 if(!mini){
   const step=tickSpacing(upper-lower);
   for(let v=ceil(lower/step-1e-8)*step;v<=upper+1e-8;v+=step){
     const Y=y(v);line(g,abs(v)<1e-6?base:guide,left,Y,right,Y);
     const label=Number(v.toFixed(5)).toString().replace('.',',');
     markText(g,'#b3c4bd',label,left-6,Y+4,'right');
   }
   for(let i=0;i<5;i++){
     const X=left+(right-left)*i/4;line(g,guide,X,top,X,bottom);
     markText(g,'#b3c4bd',i===4?'teraz':'−'+(seconds*(4-i)/4)+' s',X,bottom+19,i===4?'right':i===0?'left':'center');
   }
 }else{
   for(let i=1;i<=3;i++)line(g,guide,left+i*(right-left)*.25,top,left+i*(right-left)*.25,bottom);
   line(g,base,left,y(max(0,lower)),right,y(max(0,lower)));
 }
 const threshold=m.key==='peak'?100:m.key==='wind'?22:null;
 if(threshold!==null&&lower<threshold&&upper>threshold){
  g.setLineDash([4,3]);line(g,'#f79172',left,y(threshold),right,y(threshold));g.setLineDash([]);
 }
 g.save();g.beginPath();g.rect(left-1,top-3,right-left+5,bottom-top+7);g.clip();
 let pen=false;g.beginPath();g.strokeStyle=m.color;g.lineWidth=mini?1.55:2;
 for(let j=first;j<rows.length;j++){
  const t=rows[j][0],v=rows[j][k];
  if(v==null){pen=false;continue}
  if(!pen||t-rows[j-1][0]>.4)g.moveTo(x(t),y(v));else g.lineTo(x(t),y(v));pen=true;
 }
 g.stroke();
 if(last[k]!=null)dot(g,m.color,right,y(last[k]),mini?2.45:3.2);
 g.restore();
 let current=last;
 if(!mini&&hover!=null&&hover>=left&&hover<=right){
  const wanted=start+seconds*(hover-left)/(right-left);
  let nearest=Infinity;
  for(let j=first;j<rows.length;j++){
    const d=abs(rows[j][0]-wanted);
    if(rows[j][k]!=null&&d<nearest){nearest=d;current=rows[j]}
  }
  if(current[k]!=null){
   const X=x(current[0]);line(g,'#ede7d4a0',X,top,X,bottom);
   dot(g,'#fff7dd',X,y(current[k]),4);
  }
 }
 return {lo,hi,current};
}
function shortChart(key){
 const m=metrics[key];
 return `<button type="button" class="scope" data-act="measure.${key}" title="${m.label} · otvoriť graf"><span>${m.label}</span><b style="color:${m.color}"></b><canvas aria-hidden="true"></canvas></button>`;
}
export function instrumentsHUD(){
 return `<aside class="instrument" id="traces" aria-label="Živé merania">
 <header>${button('log','Merania a grafy · I','graph','Merania')}<small>30 s</small>${button('deck','Skupiny grafov na palube · U','grid')+button('fold','Zbaliť merania · J','minus')}</header>
 <div id="deckBar" hidden><select id="deckGroup" aria-label="Grafy na palube">
 ${sections.map(g=>`<option value="${g}">${g}</option>`).join('')}</select>
 <select id="deckSpan" aria-label="Čas na palube">${[15,30,60,180].map(t=>`<option value="${t}">${t===180?'3 min':t+' s'}</option>`).join('')}</select>
 ${button('recordCSV','Stiahnuť všetky merania CSV','download')}</div>
 <div id="sparks"></div></aside><div id="warning" role="status" hidden><span></span>${button('review','Záznam posledných 30 sekúnd · Y','graph','Záznam · Y')}</div>`;
}
const groups=[...new Set(catalog.map(row=>row[0]))];
const groupList=m=>Object.values(metrics).filter(q=>q.group===m.group);
const unitVal=(n,m)=>fmtVal(n,m)+' '+m.unit;
const tabNames={time:'Grafy',curve:'Stabilita',load:'Namáhanie',journal:'Denník'};
const detailField=(k,title)=>`<div><small>${title}</small><b data-stat="${k}">—</b></div>`;
const peak=(label,key)=>`<div class="rule">${label}<b data-stat="${key}"></b></div>`;
const directions='Kladný náklon je doprava. Smer vetra k prove je 0° spredu, ±90° z boku a ±180° zozadu.';
const captions={
 Plytčina:'Ponor je vzdialenosť od hladiny po najnižší bod. Pri spustenej doske ukazuje, koľko vody by pod ňou zostalo vo zvislej polohe. Mínus znamená, že sa musela odklopiť. Účinok dosky je odhad zostávajúceho bočného odporu. Bez dosky sú jej grafy prázdne. Hĺbka dna je modelová.',
 Plavba:'Rýchlosti rozlišujú pohyb voči vode a voči brehu. Hĺbka a prúd sú odhady. Neznáma hĺbka zostáva prázdna.',
 Zaplavenie:'Celkový prítok zahŕňa boky a na druhom pláne aj výrez pre motor. Záporná rezerva výrezu znamená vodu nad jeho prahom. Pôvodný plán výrez nemá, jeho dve merania ostávajú prázdne.',
 Stabilita:'Voľný bok sa meria od pokojnej hladiny. Rezerva nad vlnou zohľadňuje aj pohyb člna a pri druhom pláne výrez pre motor. '+directions,
 'Vietor a vlny':'Hs je významná výška vĺn. Zdanlivý vietor zahŕňa pohyb člna. '+directions,
 Sily:'Ťah spolu je súčet motora, pádiel a pozdĺžnej zložky sily plachty. Pozdĺžny vietor zahŕňa aj trup. Kladná bočná sila smeruje doprava.',
 Stáčanie:'Kladný moment otáča provu doprava. Na udržanie kurzu pri údajoch nad ±100 % nestačí ani plná výchylka kormidla. Poloha síl aj odpor sú odhady.',
 Momenty:'Kladná hodnota nakláňa čln doprava. Vratný moment a tlmenie sú zobrazené so znamienkom, s ktorým pôsobia na čln.',
 Elektrina:'Príkon je súčet zapnutých svetiel. Osvetlenosť je odhad v osi na kolmej ploche bez hmly. Batéria pri odbere vyjadruje, koľko hodín by vydržala pri súčasnom príkone a 12,8 V.',
 Konštrukcia:'Zaťaženie vyjadruje najvyšší pomer napätia k zadanej referencii. Viac podrobností je v záložke Namáhanie.'
};
function curve(el,s){
 const c=canvas(el);if(!c)return;
 const {g,w,h}=c,model=s.vah.models[s.power];
 const data=model.krivka.map(v=>100*v.M/(model.m*s.vah.F.g));
 const a=43,b=w-14,d=h-26;
 const hi=max(3,...data)*1.12,lo=min(0,...data)*1.12;
 const x=i=>a+(b-a)*i/40,y=v=>d-(d-13)*(v-lo)/(hi-lo);
 const challenge=s.limit,roll=min(40,abs(s.roll)*180/PI);
 const gap=tickSpacing(hi-lo);
 for(let v=ceil(lo/gap)*gap;v<=hi;v+=gap){
  line(g,'#e1ebdf30',a,y(v),b,y(v));markText(g,'#c7cfc9',fmt(v,gap<1?1:0),a-6,y(v)+3,'right');
 }
 for(let i=0;i<=40;i+=10){
  line(g,'#e1ebdf18',x(i),13,x(i),d);markText(g,'#c7cfc9',i+'°',x(i),d+19,'center');
 }
 if(Number.isFinite(challenge)){
  g.fillStyle='rgba(232,130,96,.12)';g.fillRect(x(challenge),13,b-x(challenge),d-13);
  line(g,'#e99478',x(challenge),13,x(challenge),d);
 }
 g.beginPath();data.forEach((v,i)=>{if(i===0)g.moveTo(x(i),y(v));else g.lineTo(x(i),y(v))});
 g.strokeStyle='#a1d6b7';g.lineWidth=2;g.stroke();
 const head=abs(model.moment(roll*PI/180))*100/(model.m*s.vah.F.g);
 line(g,'#f7be70',x(roll),13,x(roll),d);
 dot(g,'#f7be70',x(roll),y(head*Math.sign(data[round(roll)]||1)),4);
}


export class Instruments{
 constructor(app){
  this.app=app;this.metric=metrics.heel;this.tab='time';this.seconds=60;
  const p=app.settings;
  this.pins=Array.isArray(p.pins)?[...new Set(p.pins.filter(k=>Object.hasOwn(metrics,k)))].slice(0,4):[...defaults];
  if(!this.pins.length)this.pins=[...defaults];
  this.folded=!!p.folded;this.events=[];
  this.wide=!!p.showGroup;this.deckName=sections.includes(p.deckName)?p.deckName:sections[0];
  this.deckSpan=[15,30,60,180].includes(p.deckSpan)?p.deckSpan:30;
  const setDeck=el=>{
    if(el.id==='deckGroup')p.deckName=this.deckName=el.value;
    else p.deckSpan=this.deckSpan=+el.value;
    el.blur();this.mount();app.save();
  };
  for(const key of ['#deckSpan','#deckGroup'])$(key).onchange=e=>setDeck(e.target);
  this.mount();
 }
 mount(){
  const m=$('#traces');m.classList.toggle('folded',this.folded);
  m.querySelector('[data-act=fold]').innerHTML=icon(this.folded?'plus':'minus',17);
  const show=this.wide&&!this.folded;
  const trigger=m.querySelector('[data-act=deck]');
  trigger.setAttribute('aria-pressed',String(show));trigger.setAttribute('aria-expanded',String(show));
  trigger.title=show?'Späť na pripnuté grafy · U':'Skupiny grafov na palube · U';
  $('#deckBar').hidden=!show;$('#deckGroup').value=this.deckName;$('#deckSpan').value=this.deckSpan;
  m.classList.toggle('expanded',show);
  const keys=show?grouped(this.deckName):this.pins;
  $('#sparks').innerHTML=keys.map(shortChart).join('');
  $('#sparks').scrollTop=0;
  this.series=keys.map((key,i)=>{
   const node=$('#sparks').children[i];
   return {metric:metrics[key],el:node.querySelector('canvas'),value:node.querySelector('b')};
  });
  this.lastN=-1;this.paint(true);
 }
 event(ev){
  const at=Number.isFinite(ev.at)?ev.at:this.app.sim.elapsed;
  if(ev.event==='move')this.events=[];
  const who=['Zadák','Predák','Stred'][ev.seat];
  const msg=(who?who+' · ':'')+ev.text;
  this.events.unshift({at,msg});
  this.events.length=min(this.events.length,80);
  if(this.app.page==='log'&&this.tab==='journal')this.journal();
 }
 journal(){
  const el=$('#trialEvents');if(!el)return;
  el.innerHTML=this.events.length?this.events.map(e=>`<li><time>${clock(e.at)}</time>${esc(e.msg)}</li>`).join(''):'<li>Udalosti sa tu objavia počas skúšky.</li>';
 }
 paint(force=false){
  const a=this.app,s=a.town,rec=a.sim.record,now=rec.last;
  const m=$('#traces');
  if(!m)return;
  m.hidden=s.mode!=='boat'||!!a.excursion||a.page==='map';
  if(m.hidden)$('#warning').hidden=true;
  if(!now||m.hidden)return;
  const span=this.wide?this.deckSpan:30;
  txt(m.querySelector('small'),min(span,max(4,4*ceil((now[0]-rec.rows[0][0])/4)))+' s');
  const alert=$('#warning');
  let why=a.sim.loss||planWarning(s);
  if(!why&&s.margin<=0)why='Voda dosahuje po okraj člna';
  if(!why&&s.structure?.peak>=1){
   const {mast,rib,bottom,peak}=s.structure;
   why=(peak===mast.ratio?'Sťažeň':peak===rib.ratio?'Výstuha':'Dno')+' · '+round(peak*100)+' % referencie';
  }
  const board=s.hydro?.board;
  if(!why&&board?.tankConflict)why='Sklopená doska môže naraziť do kanistra';
  if(!why&&board?.contact)why='Doska sa zdvíha pri dne · účinok '+round(100*board.effect)+' %';
  if(!a.sim.loss&&s.litres>=5)why=(why?why+' · ':'Voda v člne · ')+fmt(s.litres,0)+' l · B na vylievanie';
  alert.hidden=!why;txt(alert.firstElementChild,why);
  alert.lastElementChild.hidden=!a.sim.loss;
  if(!force&&this.lastN===rec.n&&this.last===now)return;
  this.lastN=rec.n;this.last=now;
  if(!this.folded)for(const {metric,el,value} of this.series){
    txt(value,unitVal(now[metric.index],metric));
    if(el.clientWidth)plot(el,rec,metric,span,true);
  }
  if(a.page==='log')this.detail();
 }
 handle(c){
  if(c==='deck'){
   if(this.app.town.mode!=='boat'||this.app.excursion){this.app.note('Grafy sú dostupné na člne.');return true}
   if(innerWidth<=540&&$('#shipDev:not(.slim)'))$('#shipDev header button')?.click();
   this.app.settings.showGroup=this.wide=!this.wide||this.folded;
   this.app.settings.folded=this.folded=false;this.mount();this.app.save();return true;
  }
  if(c==='fold'){
   this.app.settings.folded=this.folded=!this.folded;this.mount();this.app.save();return true;
  }
  if(c==='recordCSV'){
   const raw=csv(this.app.sim.record.rows),url=URL.createObjectURL(new Blob([raw],{type:'text/csv;charset=utf-8'}));
   const link=document.createElement('a');link.download='Clnota-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.csv';
   link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),1200);return true;
  }
  if(c==='pinMetric'){
   const key=this.metric.key,has=this.pins.includes(key);
   if(has&&this.pins.length===1){this.app.note('Na palube ponechaj aspoň jeden graf.');return true}
   if(has)this.pins=this.pins.filter(k=>k!==key);
   else{if(this.pins.length>=4)this.pins.shift();this.pins.push(key);this.app.settings.folded=this.folded=false}
   this.app.settings.showGroup=this.wide=false;this.app.settings.pins=this.pins;this.app.save();this.mount();this.pinText();return true;
  }
  const [cmd,key]=c.split('.');
  if(cmd==='measure'&&Object.hasOwn(metrics,key)){
    this.metric=metrics[key];this.tab='time';this.app.show('log');return true;
  }
  if(cmd==='tab'&&Object.hasOwn(tabNames,key)){this.tab=key;this.open();return true}
  if(cmd==='range'&&[20,60,180].includes(+key)){this.seconds=+key;this.open();return true}
  return false;
 }
 pinText(){
  const el=$('[data-act=pinMetric]');if(!el)return;
  const pinned=this.pins.includes(this.metric.key);
  el.setAttribute('aria-pressed',String(pinned));
  el.innerHTML=icon('pin',17)+(pinned?'Odopnúť z paluby':this.pins.length===4?'Nahradiť prvý graf':'Pripnúť na palubu');
 }
 open(){
  const m=this.metric;
  this.hover=null;
  const tab='<div class="detailTabs">'+Object.entries(tabNames).map(([k,v])=>button('tab.'+k,v,'',v)).join('')+'</div>';
  let body;
  if(this.tab==='time'){
    const group=`<select id="groupName" aria-label="Skupina meraní">${groups.map(g=>`<option ${g===m.group?'selected':''}>${g}</option>`).join('')}</select>`;
    body=`<div class="rangeRow">${group}<div>${[20,60,180].map(s=>button('range.'+s,s+' sekúnd','',s===180?'3 min':s+' s')).join('')}</div></div>
    <div class="detailName"><h3>${m.label}</h3><span data-stat="reading"></span></div>
    <canvas id="mainGraph" aria-label="Graf · ${m.label} (${m.unit})" role="img"></canvas>
    <div class="detailStats">${detailField('lo','Minimum')+detailField('hi','Maximum')+detailField('when','Čas vzorky')}</div>
    <div class="resetBar">${button('pinMetric','Pripnúť alebo odopnúť graf na palube','pin')+button('tools','Nastavenia · T','tools','Nastavenia')}</div>
    <div class="chooseMeasure">${groupList(m).map(q=>`<button data-act="measure.${q.key}" aria-pressed="${q===m}"><span>${q.label}</span><b data-stat="v.${q.key}"></b></button>`).join('')}</div><p>${captions[m.group]}</p>`;
  }else if(this.tab==='curve'){
    body=`<h3>Rameno statickej stability GZ v cm</h3>
    <canvas id="curve" role="img" aria-label="Rameno GZ podľa uhla náklonu 0 až 40 stupňov"></canvas>
    <div class="detailStats">${detailField('roll','Náklon')+detailField('angle','Zaliatie')+detailField('gz','GZ')}</div>
    <p>Žltá čiara ukazuje náklon. Červenkastá plocha začína pri odhadovanom zaliatí cez bok vrátane polovice výšky vlny. Krivka GZ je pre aktuálnu zostavu bez nabratej vody.</p>
    <h3>Rovnováha síl</h3>
    ${peak('Plocha plachty','area')+peak('Vietor k prove','relative')+peak('Sila na plachtu','sail')+peak('Od vetra','windM')+peak('Vratný moment','restore')+peak('Od posádky','crew')+peak('Od vody a vĺn','waveM')+peak('Výsledný moment','net')}
    <p>${directions} Výpočet končí pri 40°. Model za tento uhol neextrapoluje.</p>`;
  }else if(this.tab==='load'){
    body=`<div class="detailStats">${detailField('pressure','Tlak vody')+detailField('slam','Náraz vody')+detailField('maximum','Maximum')}</div>
    <p>Napätie oproti nastavenej referencii. Čiarka na stupnici je 100 %. Podiel nad 100 % znamená prekročenie zvolenej hodnoty.</p>
    ${[['bottom','Dno z preglejky'],['rib','Pozdĺžna výstuha'],['mast','Sťažeň pri päte']].map(([k,title])=>`<section class="loadpart"><header><b>${title}</b><strong data-stat="ratio.${k}"></strong></header>
    <div class="scale"><div id="scale-${k}"></div></div>
    <div><small data-stat="ref.${k}"></small><small data-stat="peak.${k}"></small></div></section>`).join('')}
    ${peak('Ohybový moment pri päte','mastM')+peak('Sila v plachte','sail')+peak('Zdanlivý vietor','apparent')}
    ${button('work','Porovnať dve konštrukcie · O','boat','Dielňa · porovnať dva člny','openWork')}
    <p>Odhad ohybu pásu dna, samostatnej laty a spodnej rúry. Nezahŕňa spoje, únavu, poškodenie pri náraze ani skutočné vlastnosti materiálu. Prekročenie hodnoty nepredpovedá okamih lomu.</p>
    ${button('tools','Zmeniť rozmery a referenčné napätia','tools','Upraviť parametre','action')}`;
  }else{
    body=`<div class="detailStats">${detailField('elapsed','Čas jazdy')+detailField('dist','Vzdialenosť')+detailField('samples','Vzorky')}</div>
    <h3>Od začiatku skúšky</h3>
    ${peak('Najvyššia rýchlosť','maxSpeed')+peak('Najväčší náklon','maxRoll')+peak('Najmenšia rezerva nad vlnou','low')+peak('Najviac vody v člne','maxWater')+peak('Najsilnejší vietor','maxWind')+peak('Najvyšší ťah','maxThrust')+peak('Najvyššie zaťaženie','maximum')}
    <h3>Udalosti počas pripojenia</h3><ul id="trialEvents"></ul>`;
  }
  this.app.drawer('Merania a grafy',tab+body+`<div class="recordFoot">${button('recordCSV','Uložiť všetky merania CSV','download','Stiahnuť CSV')+button('review','Záznam posledných 30 sekúnd · Y','graph','Záznam · Y')+button('close','Späť na palubu','back','Paluba')}</div><p>${catalog.length} veličín · 10 vzoriek za sekundu simulácie · posledných 6 minút. Pri pripojení sa doplní až 30 sekúnd.</p>`);
  $('[data-act="tab.'+this.tab+'"]')?.setAttribute('aria-pressed','true');
  $('[data-act="range.'+this.seconds+'"]')?.setAttribute('aria-pressed','true');
  const sel=$('#groupName');if(sel)sel.onchange=()=>{this.metric=Object.values(metrics).find(q=>q.group===sel.value);this.open()};
  const graph=$('#mainGraph');
  if(graph){
   graph.onpointermove=e=>{this.hover=e.clientX-graph.getBoundingClientRect().left;this.detail()};
   graph.onpointerleave=()=>{this.hover=null;this.detail()};
  }
  this.pinText();this.journal();this.detail();
 }
 detail(){
  const {sim:n,town:s}=this.app,r=n.record,row=r.last,q=n.stats;
  if(!row)return;
  const set=(k,v)=>txt($('[data-stat="'+k+'"]'),v);
  const from=k=>unitVal(row[metrics[k].index],metrics[k]);
  if(this.tab==='time'){
   const m=this.metric,el=$('#mainGraph');if(!el)return;
   const o=plot(el,r,m,this.seconds,false,this.hover);
   set('reading',o?unitVal(o.current[m.index],m):'—');
   set('when',o?clock(o.current[0]):'—');
   set('lo',o?unitVal(o.lo,m):'—');set('hi',o?unitVal(o.hi,m):'—');
   for(const a of groupList(m))set('v.'+a.key,from(a.key));
  }else if(this.tab==='curve'){
   const el=$('#curve');if(!el)return;
   curve(el,s);
   set('roll',from('heel'));set('angle',from('limit'));
   set('area',val(s.power==='sail'?6.1:s.power==='reef'?3.7:0,'m²'));
   for(const k of ['gz','relative','windM','restore','crew','waveM','net','sail'])set(k,from(k));
  }else if(this.tab==='load'){
   for(const k of ['pressure','slam','mastM','sail','apparent'])set(k,from(k));
   set('maximum',val(q.peakLoad*100,'%',0));
   for(const k of ['bottom','rib','mast']){
    const el=$('#scale-'+k),v=s.structure?.[k];
    if(!v||!el)continue;
    el.style.width=min(100,v.ratio*100/1.5)+'%';
    el.style.background=v.ratio>=1?'#eb8b6c':v.ratio>.8?'#efba69':'#8fcba9';
    const peak=q['peak'+k[0].toUpperCase()+k.slice(1)];
    set('ratio.'+k,val(v.ratio*100,'%',1));set('peak.'+k,'Max. '+val(peak*100,'%',0));
    set('ref.'+k,fmt(v.stress,2)+' / '+s.config[k==='bottom'?'skinRef':k+'Ref']+' MPa');
   }
  }else{
   set('elapsed',clock(n.elapsed));set('dist',val(n.length*.001,'km',3));set('samples',String(r.rows.length));
   set('maxSpeed',val(q.maxSpeed*3.6,'km/h'));set('maxRoll',val(q.maxRoll,'°'));set('low',q.low<9?val(q.low*100,'cm'):'—');
   set('maxWater',val(q.water,'l'));set('maxWind',val(q.maxWind,'km/h'));set('maxThrust',val(q.maxThrust,'N',0));
   set('maximum',val(q.peakLoad*100,'%',0));
  }
 }
}
