import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../../fyzika.js';
import plan from '../../../model/cln-data.json' with {type:'json'};
import {hydroReset,hydroReadout,hydroStep,renderWaves} from '../src/hydro.js';

const F=globalThis.FYZ;
const zdroj=readFileSync(new URL('../../data.js',import.meta.url),'utf8');
const G=JSON.parse(zdroj.split('window.VAH=')[1].trim().replace(/;$/,'')).cln.tvar;
// Samostatná rekonštrukcia 41 horných bodov podľa výkresu c8e6b6b.
// Dno zostalo, na každej priamke sa predĺžila iba horná časť boku.
// Test nepotrebuje HTML, úpravu zdieľanej fyziky ani mapu rieky.
const V={C:G.C,S:G.S.map((p,i)=>{
  const d=G.C[i],x=d[0],h=x<=3300?50:50-30*((x-3300)/1040)**2;
  return p.map((a,j)=>Math.round(10*(a+h*(a-d[j])/(p[2]-d[2])))/10);
})};
const dt=1/60,datum=plan.rozmery.ponor_plny;
const {sin,cos,sqrt,abs}=Math;
const weir=2/3*.6*sqrt(2*F.g);
const near=(a,b,e=1e-8)=>assert.ok(abs(a-b)<e,`${a} ≉ ${b}`);

function boat(version=true,people=3,other={}){
  const v2=version===true;
  // Výkres V2 počíta s trupom 116 kg. Starému jadru dorovnáme rozdiel
  // nákladom, aby sa test opieral o rovnaký výtlak ako pri 510 kg.
  const b=F.cln(v2?V:G,{ludia:people,naklad:v2?130:124,...other});
  if(v2)b.tvar=V;
  const s={config:{planV2:version,motor:true,density:1000},power:'paddle',
    vah:{F,D:{cln:{tvar:G}},models:{paddle:b}},ship:{u:0,s:0,w:0},
    roll:0,depth:3,yaw:0,windBearing:0,convergence:0,wave:0,period:1.75};
  hydroReset(s);return s;
}

// Nezávislá kontrola v súradniciach renderovanej vody. Najprv otočíme
// body výrezu (±210, 420, −70) okolo zvislého stredu referenčného modelu,
// potom pripočítame lokálnu výšku všetkých 14 zložiek vlny.
function point(s,y,waves=[]){
  const roll=s.roll,pitch=s.hydro.pitch+.004*s.ship.u;
  const u=y*cos(roll)+(.420-datum)*sin(roll);
  const v=-y*sin(roll)+(.420-datum)*cos(roll);
  const w=v*sin(pitch)+2.35*cos(pitch);
  const dx=u*cos(s.yaw)-w*sin(s.yaw),dz=u*sin(s.yaw)+w*cos(s.yaw);
  const level=waves.reduce((h,q)=>h+q.w*cos(q.z-q.x*dx-q.y*dz),0);
  return datum-s.draft+s.hydro.heave+v*cos(pitch)-2.35*sin(pitch)-level;
}

test('Pôvodný dvojmiestny čln aj ručne zvýšené boky bez voľby V2 zachovajú priebeh',()=>{
  for(const height of [0,.05,.15]){
    const s=boat(false,2,{vyska:height});
    const b=s.vah.models.paddle;
    near(s.hydro.mass,414);near(s.margin,b.volny);near(s.limit,b.zaliatie());
    s.wave=.24;s.period=1.6;s.roll=.14;s.windBearing=151;s.yaw=.43;s.ship.u=1.6;s.ship.s=.14;
    const copy=boat(false,2,{vyska:height});
    Object.assign(copy,{wave:s.wave,period:s.period,roll:s.roll,windBearing:s.windBearing,yaw:s.yaw,ship:{...s.ship}});
    delete copy.config.planV2;
    copy.vah.models.paddle.tvar=V;
    for(let i=0;i<90;i++)for(const p of [s,copy])hydroStep(p,dt,i*dt);
    assert.deepEqual(s.hydro,copy.hydro);
    assert.equal(s.hydro.transomMargin,null);assert.equal(s.hydro.transomIngress,0);
    if(!height){
      near(s.draft,.122063,1e-6);near(s.margin,.141943,1e-6);
      near(s.hydro.heave,-.018714792166696);near(s.hydro.pitch,-.017822903829406);
      near(s.litres,0);
    }
  }
});

test('V2 pri 510 kg má 32 cm na bokoch a približne 27 cm nad vodou vo výreze',()=>{
  assert.deepEqual(V.S[0],[-79.1,622.1,470]);
  assert.deepEqual(V.S.at(-1),[4643,12.5,605]);
  const s=boat(),h=s.hydro;
  near(h.mass,510);near(s.draft,.1541,.0001);
  near(s.freeboard,.31634,.0001);
  near(h.transomMargin,.420-s.draft);near(s.margin,h.transomMargin);
  near(h.transomIngress,0);near(h.inflow,0);
  const taller=boat(true,3,{vyska:.11,sirka:.14});
  near(taller.hydro.transomMargin,.420-taller.draft);
  assert.ok(taller.freeboard>taller.margin+.15);
  const pair=boat(true,2);
  near(pair.hydro.mass,420);near(pair.margin,.420-pair.draft);
  assert.ok(pair.margin>s.margin);
});

test('Prietok cez vodorovný výrez pri 10 mm vody zodpovedá šírke 420 mm',()=>{
  const s=boat(),h=s.hydro;
  h.heave=s.draft-.420-.010;hydroReadout(s);
  near(h.transomMargin,-.010);near(h.transomIngress,1000*weir*.42*.01**1.5);
  near(h.inflow,h.transomIngress);near(h.impact,0);near(s.litres,0);
  h.heave+=.010001;hydroReadout(s);
  near(h.transomMargin,.000001);near(h.transomIngress,0);
});

test('Pri priečnom náklone natečie iba cez zatopený koniec a moment zmení znamienko',()=>{
  for(const sign of [-1,1]){
    const s=boat(),h=s.hydro;s.roll=sign*.055;hydroReadout(s);
    // Nastavíme hladinu do stredu prahu. Mokrá je presne polovica.
    h.heave=-point(s,0);hydroReadout(s);
    const head=.210*sin(.055),span=.210*cos(.055);
    near(h.transomMargin,-head);
    near(h.transomIngress,1000*weir*span*head**1.5/2.5);
    near(h.inflow,h.transomIngress);
    near(h.impact,sign*1000*weir*sqrt(2*F.g)*span*.210*head**2/4);
  }
});

test('Zdvihnutá prova zníži prah. Výrez môže naberať vodu skôr než boky',()=>{
  const s=boat(),h=s.hydro;
  h.pitch=.12;hydroReadout(s);
  near(h.transomMargin,point(s,0));
  assert.ok(h.transomIngress>1.69&&h.transomIngress<1.71);
  near(h.inflow,h.transomIngress);
  h.pitch=-.12;hydroReadout(s);
  assert.ok(h.transomMargin>.54);near(h.transomIngress,0);
  h.pitch=.1;s.ship.u=4;s.roll=-.035;hydroReadout(s);
  near(h.transomMargin,point(s,-.210));assert.ok(h.transomIngress>0);
});

test('Prítok v kroku zvýši litre, hmotnosť aj ponor. Po odľahčení kormy ustane',()=>{
  const s=boat(),h=s.hydro,before=s.draft,events=[];
  h.pitch=.12;hydroStep(s,dt,dt,(...e)=>events.push(e));
  assert.deepEqual(events,[['splash','Voda cez výrez zrkadla']]);
  near(s.litres,h.transomIngress*dt);
  near(h.mass,510+s.litres);assert.ok(s.draft>before);
  near(h.transomMargin,point(s,0));near(s.margin,h.transomMargin);
  hydroStep(s,dt,2*dt);const total=s.litres;
  hydroStep(s,dt,3*dt);
  near(s.litres,total);near(h.transomIngress,0);assert.ok(h.transomMargin>0);
});

test('Výška aj prítok v zrkadle súhlasia s hustou vzorkou 2 049 bodov vlny',()=>{
  const s=boat(),h=s.hydro;
  s.wave=.21;s.period=1.9;s.ship.u=1.15;s.yaw=.84;s.windBearing=27;s.convergence=.1;
  s.roll=.04;h.pitch=.10;
  for(let i=0;i<48;i++){
    s.yaw+=.81;h.heave=0;
    hydroReadout(s);
    const waves=renderWaves(s);
    h.heave=-point(s,0,waves)-.009;
    hydroReadout(s);
    const n=2048,dy=.42/n;
    let low=Infinity,flow=0;
    for(let j=0;j<=n;j++){
      const free=point(s,-.21+j*dy,waves);
      low=Math.min(low,free);
      flow+=(j===0||j===n?.5:1)*Math.max(0,-free)**1.5;
    }
    const projected=sqrt(1-(sin(s.roll)*cos(h.pitch+.004*s.ship.u))**2);
    near(h.transomMargin,low,.000005);
    near(h.transomIngress,1000*weir*flow*dy*projected,.0002);
    assert.ok(h.transomIngress>0&&h.inflow>=h.transomIngress);
  }
});

test('Vlna od kormy zaleje samotný výrez aj s voľným zdvihom a sklonom člna',()=>{
  const s=boat(),h=s.hydro;
  s.wave=.4;s.period=2.5;s.windBearing=180;
  for(let i=1;i<=240&&!s.litres;i++)hydroStep(s,dt,i*dt);
  assert.ok(s.litres>0&&h.transomMargin<0);
  assert.ok(abs(h.pitch)>.001&&abs(h.heave)>.001);
  near(h.transomIngress,h.inflow);
  near(s.litres,h.inflow*dt);
  near(s.margin,h.transomMargin);
});

test('Prítok sa spočíta s bokmi presne raz. Starý výrez nezostane aktívny po prepnutí',()=>{
  const s=boat(),h=s.hydro;
  s.roll=.08;h.pitch=.16;hydroReadout(s);
  const all=h.inflow,cut=h.transomIngress;
  assert.ok(all>cut&&cut>0);
  // Porovnanie na zhodnej krivke a bokoch bez dodatočného otvoru.
  s.vah.D.cln.tvar=V;s.config.planV2=false;hydroReadout(s);
  near(h.inflow,all-cut);near(h.transomIngress,0);assert.equal(h.transomMargin,null);
  s.config.planV2=true;hydroReadout(s);
  near(h.inflow,all);near(h.transomIngress,cut);
});

test('Statická rezerva Hs/2 a horná hranica objemu zahŕňajú prepad výrezu',()=>{
  const s=boat(),h=s.hydro;
  s.wave=.55;s.period=3;hydroReadout(s);
  assert.ok(s.freeboard>s.wave*.5);near(s.limit,0);
  s.wave=0;s.litres=h.capacity-.00001;h.heave=-.2;
  hydroStep(s,dt,dt);
  near(s.litres,h.capacity);
  assert.equal(h.loss,'Čln je plný vody');
});
