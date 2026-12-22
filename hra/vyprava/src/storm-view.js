import {button,esc,fmt} from './icons.js';
import {planConditions as conditions,planLimits as limits} from './plan-check.js';

export const stormLines=[['Náklon','°',8],['Rezerva nad vlnou','cm',10],['Voda v člne','l',4],['Vietor','km/h',5]];
export const stormStats=[
 ['mass','Trup s nákladom a ľuďmi','kg',1],['dry','Trup bez výstroja','kg',1],
 ['draft','Ponor v pokoji','cm',1],['free','Voľný bok v pokoji','cm',1],
 ['transom','Výrez nad hladinou v pokoji','cm',1],['transomMargin','Rezerva výrezu nad vlnou','cm',1],
 ['transomWater','Cez výrez za 90 s, najviac','l',2],
 ['margin','Najmenšia rezerva','cm',1],['angle','Najväčší náklon','°',1],
 ['water','Najviac vody','l',1],['mean','Ustálená rýchlosť','km/h',2],
 ['wind','Hranica vetra s plachtou¹','km/h',1],
 ['pressure50','Tlak pri vlne 0,5 m','kPa',1],['pressure100','Tlak pri vlne 1 m','kPa',1],
 ['bottom50','Dno pri 0,5 m','%',1,100],['bottom100','Dno pri 1 m','%',1,100],
 ['rib50','Výstuha pri 0,5 m','%',1,100],['rib100','Výstuha pri 1 m','%',1,100]
];
export const conditionsNote=`Vietor ${fmt(conditions.wind*3.6)} km/h s nárazmi +45 %, vlny Hs 80 cm, perióda 3,2 s. Rovnaký kurz, tri smery vetra, každý najviac 90 s.`;
export const stormInputs=`
<div id="stormInputs" hidden>
 <h3>Skúšobné podmienky</h3>
 <p>${conditionsNote}</p>
 <p>Referenčná skúška podľa plánu. Tri osoby po 90 kg, náklad 124 kg, pádla 81 N, bez motora. Zmena hmotnosti trupu sa započítava vždy.</p>
 <p>Počasie a posádka na spoločnom člne zostanú pôvodné.</p>
</div>`;
export const stormGuide=`Zo 144 návrhov vyberáme podľa limitov plánu. Trup do ${limits.dry} kg, aspoň 95 % pôvodnej rýchlosti, najviac ${limits.water} l vody, dno a výstuhy pri vlne 1 m do 100 %. Čln musí dokončiť všetky tri skúšky.`;
export const stormFooter=`¹ Hranica vetra s plachtou je samostatný výpočet. Búrku prechádza čln na pádlach. Pre laty sa ráta spojenie s pásom dna. Doska má podopretie podľa plánu. Referencia je 20 MPa pre dno a 22 MPa pre laty pri znížení pevnosti o 20 %.`;
const failed={dry:'hmotnosť trupu',speed:'rýchlosť',loss:'nedokončená jazda',bottom100:'dno',rib100:'výstuha',water:'množstvo vody'};
export function assessment(result){
 return result.passes?'V medziach porovnávacej skúšky':'Mimo limitu · '+result.violations.map(f=>failed[f]).join(', ');
}
export function angles(runs,active){
 return `<div class="stormRuns" aria-label="Smer vetra pre graf">
 <div><span>Vietor</span><span>Náklon</span><span>Nad vlnou</span><span>Voda</span></div>
 ${runs.map((r,i)=>`<button data-act="work.bearing${i}" aria-pressed="${i===active}" title="${r.loss?esc(r.loss)+' po '+fmt(r.elapsed)+' s':'Zobraziť priebeh pre '+r.bearing+'°'}">
 <span>${r.bearing}°</span><span>${fmt(r.angle)}°</span><span>${fmt(r.margin)} cm</span><span>${fmt(r.water)} l</span>
 ${r.loss?`<small>${esc(r.loss)} · ${fmt(r.elapsed)} s</small>`:''}</button>`).join('')}</div>`;
}
export function choices(list,current){
 if(!list?.length)return '';
 return `<div class="stormChoices"><h3>Najlepšie podľa plánu</h3>
 <p>Poradie zvýhodňuje rezervu boku, vyššiu modelovú hranicu vetra a ľahší trup. Výber zmení iba návrh v Dielni.</p>
 ${list.map((r,i)=>{
   const p=r.design,selected=Object.keys(p).every(k=>current[k]===p[k]);
   const note=`${p.planV2?'Plán 2 · ':''}+${Math.round(p.widthExtra*100)} cm do šírky · +${Math.round(p.heightExtra*100)} cm do výšky · výstuhy ${p.ribWidth} × ${p.ribHeight} mm · dno ${p.skin} mm · posun kanistrov ${Math.round(p.tankOffset*100)} cm`;
   return `<button type="button" aria-pressed="${selected}" data-act="work.pick${i}"><strong>${i+1}</strong><span>${note}<small>${fmt(r.dry)} kg · nad vlnou ${fmt(r.margin)} cm · ${fmt(r.mean,2)} km/h</small></span></button>`;
 }).join('')}
 ${button('work.allCSV','Všetky výsledky zo 144 variantov','download','Stiahnuť všetky výsledky CSV')}
 </div>`;
}
export function stormCSV(ranked){
 if(!ranked.length)return '';
 const keys=Object.keys(ranked[0].design);
 const head=['Poradie','Podmienky plánu',...keys,...stormStats.map(([,label,unit])=>label+' ['+unit+']')];
 const num=x=>typeof x==='number'?String(Math.round(x*1e4)/1e4).replace('.',','):String(x);
 return '\uFEFF'+[head,...ranked.map((r,i)=>[i+1,assessment(r),...keys.map(k=>r.design[k]),
  ...stormStats.map(([k,,,d,f=1])=>r[k]==null?'':r[k]*f)])].map(row=>row.map(num).join(';')).join('\r\n')+'\r\n';
}
