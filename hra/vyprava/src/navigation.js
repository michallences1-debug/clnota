import {courseAt} from './course.js';
import {Chart} from './chart.js';
import {channel} from './channel.js';
import {Town,places} from './town.js';
import {button,esc,fmt} from './icons.js';
const $=q=>document.querySelector(q);
const {abs,min,max,hypot}=Math;
const norm=v=>String(v||'').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
const unit=m=>abs(m)<1000?fmt(m,0)+' m':fmt(m*.001,1)+' km';
const drive={car:'Auto',walk:'Pešo',fly:'Dron',boat:'Čln'};
const icons={car:'wheel',walk:'walk',fly:'fly',boat:'boat'};
const entry={id:'start',name:'Štart v Šali',x:105,z:-1225,mode:'boat',stamp:false};
const outlet={name:'Čierne more · Sulina',s:channel.length-30,kind:'sea'};
const points=[entry,...places];
const placesIndex=[...points,...channel.cities,...channel.locks,...channel.bridges,outlet];
const nearest=(x,z)=>channel.nearest(x,z);
const km=p=>p.s??nearest(p.x,p.z).s;
const launchPoint=p=>{
 if(p.mode)return p;
 const line=courseAt(p.kind==='lock'||p.kind==='iron'?max(0,p.s0-68):p.s);
 return {x:line.x,z:line.z};
};
const initial=km(entry);
export function mapHUD(){
 return `<button type="button" id="compassMap" data-act="map" aria-label="Otvoriť mapu · M" hidden><canvas></canvas><span></span></button>
 <button type="button" id="board" data-act="board" hidden>Späť na čln</button>`;
}
export class Pilot{
 constructor(app){
  this.app=app;this.chart=new Chart(points);this.mini=new Chart(points);
  this.area='town';this.large=false;this.last=0;this.next=0;this.search='';this.goal=null;
 }
 get me(){return this.app.excursion||this.app.town}
 view(s){
  const {x,z,y,yaw,visited,mode}=s;
  return {x,z,y,yaw,visited,mode,target:this.goal};
 }
 update(force=false){
  const now=performance.now(),a=this.app;
  $('#board').hidden=!a.excursion||!!a.page;
  if(!force&&now<this.next)return;
  this.next=now+235;
  const dock=$('#compassMap'),s=this.me;
  dock.hidden=!!a.page||a.settings.mini===false;
  if(!a.page&&this.goal&&hypot(this.goal.x-s.x,this.goal.z-s.z)<8)this.goal=null;
  if(!dock.hidden&&dock.clientWidth){
    const c=dock.querySelector('canvas'),status=this.goal?unit(hypot(this.goal.x-s.x,this.goal.z-s.z)):
     s.mode==='boat'?unit(max(0,channel.length-(s.station||0)))+' do mora':drive[s.mode];
    const stamp=[s.x,s.z,s.yaw,s.y,s.mode,this.goal?.x,this.goal?.z,c.clientWidth,status].join('/');
    if(force||stamp!==this.stamp){
     this.mini.mini(c,this.view(s),a.sim.elapsed);
     dock.querySelector('span').textContent=status;this.stamp=stamp;
    }
  }
  if(a.page==='map')this.draw();
 }
 open(){
  const a=this.app;
  this.armed=false;this.goal=this.goal||null;
  $('#sheet').innerHTML=`<section class="atlas" role="dialog" aria-modal="true" aria-label="Plavebná mapa">
   <div class="paper"><canvas id="chart" tabindex="0" aria-label="Mapa toku. Priblíž kolieskom alebo tlačidlami. Ťahaním posuň, kliknutím vyber bod."></canvas>
   <div class="atlasActions">${button('locate','Ukázať moju polohu','pin','Moja poloha')+button('wholeRoute','Celá trasa','map','K moru')+button('cityMap','Šaľa a Veča','flag','Šaľa')}</div>
   <div class="scaleMap">${button('zoomIn','Priblížiť','plus')+button('zoomOut','Oddialiť','minus')}</div>
   <div id="mapCredit">© OpenStreetMap contributors · GKÚ Bratislava, NLC · model, nie navigácia</div></div>
   <aside>
    <header><h2>Plavebná mapa</h2>${button('close','Zavrieť mapu · Esc','close')}</header>
    <div id="mapPick"></div>
    <div class="mapSearch"><input type="search" id="findPlace" placeholder="Hľadať mesto, most, komoru…" value="${esc(this.search)}" aria-label="Hľadať miesto">
     <select id="areaType" aria-label="Úsek"><option value="town">Šaľa</option><option value="river">Tok</option><option value="works">Mosty a komory</option><option value="all">Všetko</option></select></div>
    <div id="mapList"></div>
    <footer>${button('miniToggle','Malá mapa pri plavbe','map','Malá mapa')+button('close','Späť do simulácie','back','Späť')}</footer>
   </aside></section>`;
  this.bind();this.renderList();this.info();this.draw();
 }
 bind(){
  const c=$('#chart'),points=new Map();
  let trail=0,last,zoom=0;
  const pos=e=>{const box=c.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]};
  c.onwheel=e=>{e.preventDefault();this.chart.zoom(Math.exp(-max(-4,min(4,e.deltaY*.0027))),...pos(e));this.draw()};
  c.onpointerdown=e=>{
    if(e.button!==0)return;
    const a=pos(e);c.setPointerCapture(e.pointerId);points.set(e.pointerId,a);
    if(points.size===1){trail=0;last=a}else{trail=100;zoom=0}
  };
  c.onpointermove=e=>{
   if(!points.has(e.pointerId))return;
   const a=pos(e);points.set(e.pointerId,a);
   if(points.size===2){
    const [[x,z],[u,v]]=[...points.values()],d=hypot(u-x,v-z);
    if(zoom&&d>5){this.chart.zoom(d/zoom,(u+x)*.5,(v+z)*.5);this.draw()}
    zoom=d;last=null;return;
   }
   if(!last){last=a;return}
   const dx=a[0]-last[0],dy=a[1]-last[1];
   trail+=hypot(dx,dy);if(trail>3){this.chart.move(dx,dy);this.draw()}last=a;
  };
  c.onpointerup=e=>{
   const had=points.delete(e.pointerId);
   if(!had||trail>6||points.size)return;
   const point=this.chart.point(...pos(e));
   if(point.feature)this.select(point.feature,false);
   else this.select(point.place||{...point,name:'Zvolený bod',mode:channel.wet(point.x,point.z)?'boat':'fly'},false);
  };
  c.onpointercancel=c.onlostpointercapture=e=>points.delete(e.pointerId);
  c.onkeydown=e=>{
   const key=e.key;
   if(['+','=','-'].includes(key))this.chart.zoom(key==='-'?.6:1.6);
   else if(key.startsWith('Arrow'))this.chart.move(key==='ArrowLeft'?75:key==='ArrowRight'?-75:0,key==='ArrowDown'?-75:key==='ArrowUp'?75:0);
   else return;
   e.preventDefault();this.draw();
  };
  $('#areaType').value=this.area;
  $('#areaType').onchange=e=>{this.area=e.target.value;this.search='';$('#findPlace').value='';this.renderList()};
  $('#findPlace').oninput=e=>{this.search=e.target.value;this.renderList()};
  this.miniButton();
 }
 miniButton(){$('[data-act=miniToggle]')?.setAttribute('aria-pressed',String(this.app.settings.mini!==false))}
 renderList(){
   const list=$('#mapList'),query=norm(this.search);
   const html=[];
   for(const [id,p] of placesIndex.entries()){
    if(query&&!norm(p.name).includes(query))continue;
    if(!query&&this.area!=='all'&&(p.mode?'town':['city','town','sea'].includes(p.kind)?'river':'works')!==this.area)continue;
    const kind=p.mode?drive[p.mode]:unit(km(p)-initial);
    html.push(button('mark.'+id,p.name,p.mode?icons[p.mode]:'pin',`<span>${esc(p.name)}</span><small>${kind}</small>`,'mapItem'));
   }
   list.innerHTML=html.join('')||'<p>Nenašlo sa miesto s týmto názvom.</p>';list.scrollTop=0;
 }
 select(p,focus=true){
   const q=launchPoint(p);
   this.goal={x:q.x,z:q.z,name:p.name,mode:p.mode||'boat'};
   this.armed=false;
   if(focus)this.chart.center(q.x,q.z,p.mode?550:2700);
   this.info();this.draw();
 }
 draw(){
   const el=$('#chart');
   if(el&&el.clientWidth&&el.clientHeight)this.chart.big(el,this.view(this.me),this.app.sim.elapsed);
 }
 info(){
   const a=this.app,box=$('#mapPick'),p=this.goal;
   if(!p){
    const station=(a.town.mode==='boat'?a.town.station:km(this.me))||initial;
    box.innerHTML=`<h3>${esc(this.me.street||'Šaľa')}</h3><div>${unit(channel.length-station)} do Čierneho mora</div>
    <p>Vyber bod na mape alebo položku zo zoznamu. Poloha člna sa zatiaľ nezmení.</p>`;
    return;
   }
   const [lon,lat]=channel.geo(p.x,p.z),s=nearest(p.x,p.z);
   const local=p.x>-3300&&p.x<5100&&p.z>=-5200&&p.z<8450;
   const water=p.mode==='boat'&&channel.wet(p.x,p.z,0);
   const bay=p.mode==='boat'||s.dist<220;
   const option=water?'Sem s člnom':'Čln na tok';
   const shared=a.net?' obom':'';
   const modes=local?['walk','car','fly']:[];
   box.innerHTML=`<header><h3>${esc(p.name)}</h3>${button('clearMark','Odstrániť bod','close')}</header>
    <small>${fmt(lat,5)}° N &nbsp; ${fmt(lon,5)}° E</small>
    <p>${s.dist>100?'K toku '+unit(s.dist)+' · ':''}${unit(channel.length-s.s)} po rieke do mora</p>
    ${this.armed?`<p>Presunúť čln${shared} a začať novú skúšku na tomto úseku?</p><div class="jump">${button('confirmMove','Potvrdiť presun člna','boat','Presunúť','primary')+button('cancelMove','Zrušiť presun','','Zrušiť')}</div>`:
     `<div class="jump">${(bay?button('moveHull',option,'boat',option,'primary'):'')+modes.map(m=>button('explore.'+m,drive[m],icons[m],drive[m])).join('')}</div>
     ${a.net&&local?'<p>Výlet po meste zmení iba tvoj pohľad. Druhý hráč môže pokračovať po vode.</p>':''}`}`;
 }
 go(){
  const p=this.goal;if(!p||!this.armed)return;
  const q=channel.wet(p.x,p.z,0)&&p.mode==='boat'?p:nearest(p.x,p.z);
  this.armed=false;
  if(this.app.excursion)this.board();
  this.app.move(q.x,q.z,'boat');
 }
 board(){
  const a=this.app;
  a.excursion=null;a.level.town=a.town;a.level.shared=null;a.level.view=0;a.world.center();a.world.force=true;
  a.keys.clear();a.net?.clear();a.updateUI();
  if(a.page)a.action('close');
 }
 explore(mode,p=this.me){
   const a=this.app;
   if(!a.net){a.move(p.x,p.z,mode);return}
   if(mode==='boat'){this.board();return}
   if(!['car','fly','walk'].includes(mode))return;
   const local=a.excursion||new Town(a.town.vah,a.town.visited);
   if(!local.jump(p.x,p.z,mode)){a.note('Na tomto mieste nie je dosť voľného priestoru. Skús dron.');return}
   a.keys.clear();a.net.clear();a.excursion=local;a.level.town=local;a.level.shared=a.town;
   local.config=a.town.config;local.wind=a.town.wind;local.wave=a.town.wave;local.waterLevel=a.town.waterLevel;
   a.level.view=0;a.world.center();a.world.force=true;a.localTime=a.sim.time;
   if(a.page)a.action('close');
   a.updateUI();a.note('Mesto · V alebo tlačidlo Čln pre návrat.');
 }
 handle(c){
   if(c==='board'){this.board();return true}
   if(this.app.page!=='map')return false;
   if(c.startsWith('mark.')){const p=placesIndex[Number(c.slice(5))];if(p)this.select(p);return true}
   if(c.startsWith('explore.')){if(this.goal)this.explore(c.slice(8),this.goal);return true}
   if(c==='locate'){this.chart.follow(1700);this.draw();return true}
   if(c==='wholeRoute'){this.chart.fitRoute();this.area='river'}
   else if(c==='cityMap'){this.chart.center(346,-739,6200);this.area='town'}
   else if(c==='zoomIn'||c==='zoomOut'){this.chart.zoom(c==='zoomIn'?1.7:1/1.7);this.draw();return true}
   else if(c==='miniToggle'){this.app.settings.mini=this.app.settings.mini===false;this.miniButton();this.app.save();return true}
   else if(c==='clearMark'){this.goal=null;this.info();this.draw();return true}
   else if(c==='moveHull'||c==='cancelMove'){
    if(c==='moveHull'&&this.app.net&&!this.app.net.control())return true;
    this.armed=c==='moveHull';this.info();return true;
   }else if(c==='confirmMove'){this.go();return true}
   else return false;
   this.search='';$('#findPlace').value='';$('#areaType').value=this.area;this.renderList();this.draw();return true;
 }
}
