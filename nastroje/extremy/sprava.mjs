// Zapíše plan/extremy.md z výsledkov v_*.json. Spustenie: node nastroje/extremy/sprava.mjs
import fs from 'node:fs';const J=n=>JSON.parse(fs.readFileSync(new URL('./'+n+'.json',import.meta.url))),V=J('vlny'),D=J('v_dnes'),U=J('v_upraveny'),Z=J('v_zhorseny'),W=J('v_vana');
const c=(v,n=0)=>v.toFixed(n).replace('.',','),b=q=>q.pot?`potopený ${q.pot} z 8, najskôr po ${c(q.cas/60,1)} min`:`prežil, ${c(q.w)} l`,RI=13;
const sum=(d,k)=>d.slice(0,RI).reduce((a,x)=>a+(k===undefined?x.r.reduce((p,q)=>p+q.pot,0):x.r[k].pot),0),vaz=W.flat?W:[];
const wana=vaz.reduce((a,x)=>a+x.pot,0);
const tab=d=>`| Úsek | Provou, vlečná kotva | Provou, pádlujú | Bokom | Zadkom |\n|---|---|---|---|---|\n`+d.map(s=>`| ${s.meno} | ${s.r.map(b).join(' | ')} |`).join('\n');
const t=`# Najhoršie podmienky na každom úseku

Vytvoril \`node nastroje/extremy/sprava.mjs\`. **Je to výpočet, nie skúška na vode.** Hra počíta s odhadmi a nepozná lámajúce sa vlny.

## Výsledok

- Čln podľa plánu verzie 2 bez búrkovej výbavy sa na rieke potopil v ${sum(D)} zo 416 búrok, z toho ${sum(D,3)}-krát pri vlnách zozadu. Vtedy šla voda hlavne cez výrez pre motor.
- S vaňou okolo motora, búrkovou plachtou, nízkym sedením a nákladom na dne sa na rieke potopil v ${sum(U)} zo 416.
- Keď plachta prepúšťa polovicu vody, výrez tesní len na 70 %, traja majú po 100 kg, náklad je o 20 kg ťažší a vylieva sa polovičným tempom, potopí sa v ${sum(Z)} zo 416, z toho ${sum(Z,3)}-krát zadkom.
- Rovnako zlé podmienky, ale výrez tesní na 95 % vďaka pevnej vani: ${wana} zo 416.
- Búrku na mori pri Suline čln neznesie. Hra tam navyše preceňuje šance, lebo vlny sa v nej nelámu.

## Aké podmienky sme použili

| Úsek | Náraz vetra | Stály vietor | Výška vĺn | Perióda | Kde |
|---|---|---|---|---|---|
${V.map(v=>`| ${v.meno} | ${v.naraz} km/h | ${c(v.stred)} km/h | ${c(v.vyska.H0,2)} m | ${c(v.vyska.T0,1)} s | km ${c(v.vyska.km)} trasy v hre, vietor od ${v.vyska.smer}° |`).join('\n')}
| Železné vráta, vlny 2 m | 130 km/h | 87 km/h | 2 m | 4,6 s | podľa výpovede vodákov |
| More pri Suline | 137 km/h | 91 km/h | 3 a 5,5 m | 5,5 a 6,8 s | ústie |

- Vietor: najsilnejšie nárazy, ktoré sme našli v okolí. [Budapešť 137 km/h](https://xpatloop.com/channels/2025/07/weather-record-strongest-wind-speeds-ever-in-hungary-on-monday.html), [Železné vráta nad 30 m/s](https://meetingorganizer.copernicus.org/EGU24/EGU24-21913.html), [Sulina 35 až 38 m/s](https://nhess.copernicus.org/preprints/3/3449/2015/nhessd-3-3449-2015.pdf). Na Slovensku 94 až 108 km/h podľa správ s údajmi SHMÚ. Niektoré hodnoty sú z výpisu vyhľadávača, nie z pôvodnej tabuľky. Pre Srbsko a dolný Dunaj sme použili podobné hodnoty ako odhad.
- Stály vietor je náraz delený 1,5, to je odhad.
- Vlny: z vetra a rozbehu po skutočnej hladine na trase, každých 500 až 1 500 m a z 24 smerov.
- [Dvojmetrové vlny](https://wwf.panda.org/wwf_news/?22657%2FThe-rough-side-of-the-beautiful-blue-Danube=) spomína článok o plavbe vodákov. More: [5 až 6 m](https://www.mdpi.com/2673-4834/6/4/158).

## Čln podľa plánu, vylieva sa vedrom

${tab(D)}

## Čln s búrkovou výbavou

${tab(U)}

Číslo v litroch je najviac vody v člne naraz. Každé políčko je osem 10-minútových búrok s iným poradím vĺn. Vlny prvú minútu rastú.

## Čo sme predpokladali

- plachta zastaví 80 % vody cez boky, vaňa 90 % vody cez výrez, vylieva sa 30 l za minútu
- výbava váži 8 kg navyše
- vlečná kotva drží provu do vĺn a cúvanie pod 1,8 km/h, kotvu hra nepozná, správanie je zadané
- pri 2 m vlnách je výsledok neistý, skutočné vlny sa v tiesňave lámu

## Čo výpočet neukáže

- lámajúcu sa vlnu, ktorá čln prevráti bokom. Preto nikdy nestáť bokom, aj keď tabuľka hovorí „prežil“. Vietor ho tam naklonil o 25 až 35°, hranica výpočtu je 40°.
- náraz do kmeňa, piliera alebo lode, vlny od lodí a studenú vodu
- protiprúd pri povodni: v najsilnejšom prúde sa vlny lámu skôr, čln ich tu dostal ako hladké
- či posádka vydrží vylievať a pádlovať
`;
fs.writeFileSync(new URL('../../plan/extremy.md',import.meta.url),t);console.log(t.split('\n').slice(4,12).join('\n'));
