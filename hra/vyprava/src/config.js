// Measured sections in mm from plan/cln-v2.html in project revision c8e6b6b.
// C = chine and S = upper edge. Keep the original data for unmodified trips.
import updated from '../assets/navrh/plan-v2.json' with {type:'json'};
export const hullLines=(v,p)=>p.planV2===true?updated:v.D.cln.tvar;

// One definition for the two dashboards, the offline simulator and server-side validation.
// Each numeric row is [key, label, unit, nominal, min, max, resolution].
export const groups=[
 ['Kormidelník · vzadu',[
  ['massA','Hmotnosť','kg',90,35,170,1],['forceA','Špička záberu','N',85,0,300,1],
  ['rateA','Tempo','záb./min',55,15,110,1],['trimA','Posun doprava','m',0,-.3,.3,.01],
 ]],
 ['Predák · vpredu',[
  ['massB','Hmotnosť','kg',90,35,170,1],['forceB','Špička záberu','N',85,0,300,1],
  ['rateB','Tempo','záb./min',55,15,110,1],['trimB','Posun doprava','m',0,-.3,.3,.01],
 ]],
 ['Stred · tretie miesto',[
  ['massC','Hmotnosť','kg',90,35,170,1],['forceC','Špička záberu','N',85,0,300,1],
  ['rateC','Tempo','záb./min',55,15,110,1],['trimC','Posun doprava','m',0,-.3,.3,.01],
 ]],
 ['Zaťaženie a stabilita',[
  ['people','Osoby na palube','',2,1,3,1],
  ['cargo','Ostatný náklad','kg',89,0,400,1],['cargoHeight','Výška ťažiska nákladu','m',.32,.08,1.3,.01],
  ['passengerHeight','Výška ťažiska posádky','m',.56,.36,1.25,.01],
  ['planV2','Tvar podľa druhého plánu','',false],
  ['widthExtra','Rozšírenie trupu','m',0,0,.2,.01],['heightExtra','Zvýšenie bokov','m',0,0,.15,.01],
  ['adjustHull','Pripočítať hmotnosť úprav','',true],
  ['hullMass','Základná hmotnosť trupu','kg',110,75,210,1],['hullHeight','Ťažisko trupu','m',.24,.12,.48,.01],
  ['tanks','Bočné kanistre','',true],['tankMass','Hmotnosť kanistrov','kg',8,0,65,1],
  ['tankOffset','Vysunutie kanistrov','m',0,0,.4,.01],
  ['canopy','Strecha','',false],['net','Sieťka proti komárom','',false],['canopyMass','Konštrukcia strechy','kg',12,0,50,1],
 ]],
 ['Pohon',[
  ['motor','Zavesený motor','',true],['motorMass','Motor s palivom','kg',27,10,90,1],
  ['motorThrust','Ťah motora','N',400,50,1250,10],['steering','Účinnosť riadenia','×',1,.15,1.8,.05],
  ['autoReef','Skrátiť a stiahnuť podľa plánu','',false],
  ['sheet','Ťah plachty','×',.9,0,1,.01],['mast','Zvýšenie sťažňa','m',0,-.5,.5,.05],
  ['drag','Odpor trupu','×',1,.45,2.4,.05],
 ]],
 ['Prúd a voda',[
  ['flow','Prietok Váhu','m³/s',150,40,380,5],['currentScale','Rýchlosť prúdu','×',1,0,3,.05],
  ['currentAngle','Odklon prúdu','°',0,-180,180,1],['depthOffset','Odchýlka hĺbky','m',0,-3,5,.05],
  ['density','Hustota vody','kg/m³',1000,990,1030,1],['bailSize','Objem vedra','l',4,1,12,.5],
 ]],
 ['Vietor a vlny',[
  ['wind','Rýchlosť vetra','km/h',12,0,100,1],['windBearing','Fúka zo smeru','°',310,0,360,1],
  ['gust','Nárazy','%',20,0,90,1],['fetch','Rozbeh vĺn','m',410,10,15000,10],
  ['manualSea','Vlastné vlny','',false],['height','Významná výška vĺn','m',.18,0,2,.01],
  ['period','Perióda vĺn','s',2.4,.55,10,.05],['clouds','Oblačnosť','×',.09,0,1,.01],
 ]],
 ['Dno a výstuhy',[
  ['skin','Hrúbka preglejky','mm',9,4,22,1],['skinRef','Referencia napätia dna','MPa',12,3,60,1],
  ['plies','Počet vrstiev dosky','',5,[0,3,5,7]],['outerAcross','Vonkajšie vlákna naprieč člnom','',false],
  ['impactFactor','Náraz vody · odhad C','×',8,0,20,.25],
  ['ribSpace','Rozstup lát','mm',250,100,650,5],['ribSpan','Dĺžka poľa','m',1,.3,2.4,.05],
  ['ribWidth','Šírka laty','mm',45,15,120,1],['ribHeight','Výška laty','mm',20,10,90,1],
  ['ribRef','Referencia laty','MPa',22,4,75,1],['fixed','Votknuté konce','',false],
 ]],
 ['Sťažeň · spodná rúra',[
  ['mastDiameter','Vonkajší priemer','mm',60,35,100,1],['mastWall','Hrúbka steny','mm',3,1,8,.25],
  ['mastRef','Referencia rúrky','MPa',200,35,390,5],
 ]],
 ['Obloha a viditeľnosť',[
  ['hour','Miestny čas','h',14,0,23.75,.25],['dayCycle','Posúvať slnko s časom','',true],
  ['rain','Dážď','×',0,0,1,.01],['fog','Hmla','×',0,0,1,.01],
 ]],
 ['Svetlá a batéria',[
  ['lightbar','LED lišta 11 500 lm','','off',['off','bow','roof']],
  ['white','Biele svetlo','',false],
  ['batteryAh','Kapacita pri 12,8 V','Ah',20,5,80,1],
  ['lampW','Príkon lišty','W',108,35,220,1],
  ['lampAngle','Šírka kužeľa','°',36,16,90,1],
  ['lampTilt','Priklonenie nadol','°',0,-8,15,.5],
 ]],
 ['Čas skúšky',[
  ['speed','Rýchlosť času','×',1,[1,2,5,10]],
 ]],
];
export const params=new Map(groups.flatMap(g=>g[1]).map(row=>[row[0],row]));
export const defaults=Object.freeze(Object.fromEntries([...params].map(([key,row])=>[key,row[3]])));
export function valid(k,value){
 const row=params.get(k);
 if(!row||typeof row[3]!==typeof value)return false;
 if(Array.isArray(row[4]))return row[4].includes(value);
 if(typeof value==='boolean')return true;
 return Number.isFinite(value)&&value>=row[4]&&value<=row[5]&&Math.abs((value-row[4])/row[6]-Math.round((value-row[4])/row[6]))<1e-6;
}
export function configuration(input,online=false){
 const p={...defaults};
 for(const [k] of params)if(valid(k,input?.[k]))p[k]=input[k];
 if(online)p.people=2;
 return p;
}
// Material deltas use the project's estimates (plywood 550, spruce 450 kg/m³, 20% for joints).
export function dryHull(p){
 if(!p.adjustHull)return p.hullMass;
 const skin=.001*p.skin,w=p.widthExtra,h=p.heightExtra;
 const boards=(w*4.3*skin+w*2.2*.009+2*h*4.7*.006+(skin-.009)*4.1)*550;
 // V2's 116 kg already include the 45 × 40 battens and taller flared
 // sides. The extra 6 kg applies once, then only charge material deltas.
 const battens=(p.ribHeight*p.ribWidth*1e-6-(p.planV2?.040:.020)*.045)*3*3.1*450;
 return p.hullMass+(p.planV2?6:0)+1.2*(boards+battens);
}
export function equipment(p){
 const bar=p.lightbar==='off'?0:1.5,high=p.lightbar==='roof',mount=high?1.4:0;
 const nav=p.white ? .45 : 0;
 const battery=(bar||nav) ? .6+.13*p.batteryAh : 0;
 const mass=bar+mount+nav+battery;
 const moment=bar*((high?1.625:.696)+p.heightExtra)+mount*(1.12+p.heightExtra)+nav*(1.2+p.heightExtra)+battery*.31;
 return {mass,moment,battery,offset:-battery*.355};
}
export function loadout(p){
 const crew=p.massA+(p.people>1?p.massB:0)+(p.people===3?p.massC:0);
 const motor=p.motor?p.motorMass:0,tanks=p.tanks?p.tankMass:0,roof=p.canopy?p.canopyMass:0;
 const hull=dryHull(p),kit=equipment(p),mass=hull+crew+p.cargo+motor+tanks+roof+kit.mass;
 const moment=hull*p.hullHeight+crew*p.passengerHeight+p.cargo*p.cargoHeight+motor*.49+tanks*.325+roof*(1.16+p.heightExtra)+kit.moment;
 return {crew,mass,hull,kit,kg:moment/mass};
}
export function models(v,p){
 const {mass,kg}=loadout(p), F=v.F;
 // The common project integrator expects 90 kg per occupant. Offset its load for the actual
 // displacement, then correct the restoring moment for the specified vertical centre of gravity.
 const reference=mass*F.RHO/p.density;
 const tvar=hullLines(v,p);
 const b=F.cln(tvar,{ludia:p.people,naklad:reference-F.TRUP-F.CLOVEK*p.people,
   sirka:p.widthExtra,vyska:p.heightExtra,kanistre:p.tanks,kanVon:p.tankOffset,lano:p.sheet,stoziar:p.mast});
 const referenceKG=b.KG,scale=mass/reference;
 const restore=phi=>b.moment(phi)*scale+mass*F.g*(referenceKG-kg)*Math.sin(phi);
 const curve=b.krivka.map((pt,i)=>({...pt,M:restore(i*Math.PI/180)}));
 const common={...b,tvar,m:mass,KG:kg,moment:restore,krivka:curve,odpor:u=>p.drag*b.odpor(u)*scale*(1+p.widthExtra/1.3)};
 const stroke=p.forceA+(p.people>1?p.forceB:0)+(p.people===3?p.forceC:0);
 return Object.fromEntries(Object.entries({paddle:0,motor:0,reef:1,sail:2}).map(([mode,plachta])=>
   [mode,{...common,plachta,motor:mode==='motor',tah:mode==='motor'?p.motorThrust:stroke}]));
}

// One atomic edit after preview. Never accept unrelated passenger or weather
// changes from a design comparison.
export const designKeys=Object.freeze(['planV2','widthExtra','heightExtra','adjustHull','skin','ribHeight','ribWidth','ribSpace','ribSpan','tanks','tankOffset','plies','outerAcross','fixed']);
export function design(p){
 return Object.fromEntries(designKeys.map(k=>[k,p[k]]));
}
export function validDesign(p){
 return !!p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===designKeys.length&&designKeys.every(k=>Object.hasOwn(p,k)&&valid(k,p[k]));
}
