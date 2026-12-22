// Exhibit distances are approximate. "len" is the length of the playable, compressed course.
export const stops=[
 ['Šaľa',0,17.88,48.15], ['Selice',14,17.97,48.07], ['Komárno',57,18.13,47.76],
 ['Budapešť',175,19.05,47.50], ['Moháč',377,18.69,45.99], ['Nový Sad',570,19.85,45.25],
 ['Belehrad',655,20.45,44.82], ['Železné vráta I',880,22.53,44.67],
 ['Železné vráta II',960,22.57,44.3], ['Vidin',1030,22.87,43.99],
 ['Ruse',1330,25.96,43.85], ['Brăila',1650,27.97,45.27], ['Tulcea',1750,28.8,45.18],
 ['Sulina',1825,29.67,45.16]
];
export const stages=[
 {name:'Posledný most doma',river:'Váh',region:'Slovensko',biome:'willow',sky:'dawn',len:425,width:14,bend:0.65,wind:9,flow:1.6,
  art:[['rail',0.28],['dam',1.064]],carry:true,
  goal:'clean', story:'„Stále sa dá otočiť.“\n„Ty si zabudol vypnúť sporák?“',
  brief:'Prejdi medzi oranžovými bójami. Pri Seliciach vytiahneme čln na breh.',
  tip:'Pádlujete sami. Ty drž smer a nechaj sa niesť prúdom.'},
 {name:'Vodný mlyn',river:'Váh',region:'Slovensko',biome:'wetland',sky:'clear',len:560,width:13,bend:1.2,wind:11,flow:2,
  art:[['mill',0.51,1],['crane',0.91,-1]],goal:'boxes',
  story:'„Však to má byť výlet. Prečo mám už v Kolárove mozole?“',
  brief:'Medzi kmeňmi plávajú zásoby. Zober ich skôr, než ich odnesie Dunaj.',
  tip:'Modrá debna doplní sily aj palivo. Náradie pomôže trupu.'},
 {name:'Pod reťazami',river:'Dunaj',region:'Slovensko · Maďarsko',biome:'city',sky:'gold',len:720,width:21,bend:0.8,wind:13,flow:2.6,
  art:[['crane',0.10,1],['parliament',0.67,-1],['chain',0.85]],ship:2,goal:'sail',
  story:'„Pri parlamente sa tvárte, že sme sem prišli na jachte.“',
  brief:'Za ohybom Dunaja čaká parlament a Reťazový most. Daj pozor na lode.',
  tip:'Dobrý vietor šetrí benzín. Vytiahni plachtu a sleduj náklon.'},
 {name:'Keď zhasnú svetlá',river:'Dunaj',region:'Maďarsko',biome:'wetland',sky:'night',len:570,width:17,bend:1.3,wind:14,flow:2.2,
  art:[['rail',0.40]],ship:1,goal:'rescue',
  story:'„Naľavo niečo bliká. To nebude svetluška, chalani.“',
  brief:'Z vody počuť volanie. Doplávaj k svietiacemu záchrannému kolesu.',
  tip:'Pri človeku vo vode prejdi tesne vedľa kolesa.'},
 {name:'Voda až po krk',river:'Dunaj',region:'Maďarsko · Chorvátsko · Srbsko',biome:'willow',sky:'rain',len:710,width:19,bend:1.25,wind:18,flow:2.9,
  art:[['crane',0.32,-1],['steel',0.87]],ship:2,waves:2,goal:'dry',
  story:'„Kto hovoril, že predpoveď je pre padavky?“',
  brief:'Prečkaj lejak s čo najsuchším člnom. Vodu vylievaj vedrom.',
  tip:'V daždi sa plní aj celý čln. Vylievanie stojí trochu rýchlosti.'},
 {name:'Súboj s remorkérom',river:'Dunaj',region:'Srbsko',biome:'city',sky:'clear',len:630,width:22,bend:0.90,wind:10,flow:2.5,
  art:[['steel',0.17],['crane',0.46,-1],['belgrade',0.87,1]],ship:3,goal:'time',limit:60,
  story:'„Remorkér nás trúbením do cieľa nepotlačí. Naštartuj.“',
  brief:'Posádka z prístavu sa stavila, že to pod minútu nedáte.',
  tip:'S motorom máš najvyššiu rýchlosť. Na plný plyn míňa viac benzínu.'},
 {name:'Hrdlo Dunaja',river:'Dunaj',region:'Srbsko · Rumunsko',biome:'gorge',sky:'gold',len:860,width:14,bend:1.50,wind:19,flow:3.3,
  art:[['golubac',0.19,1],['dam',1.033]],carry:true,waves:3,goal:'clean',
  story:'„Tú fotku pri hrade dáme do rámu. Ak prežije mobil.“',
  brief:'Za Golubacom sa rieka zúži. Medzi stenami sa odrážajú vlny.',
  tip:'Na vlnách spomaľ. Proti náklonu presuň váhu posádky na opačnú stranu.'},
 {name:'Druhý múr',river:'Dunaj',region:'Srbsko · Rumunsko',biome:'gorge',sky:'mist',len:565,width:15,bend:1.26,wind:17,flow:2.6,
  art:[['dam',1.05]],carry:true,ship:1,waves:1,goal:'gates',
  story:'„Druhá hrádza. Keby sme dali na čln kolesá, už sme doma.“',
  brief:'Bóje sa vynárajú z hmly. Prejdi všetky brány až k druhej hrádzi.',
  tip:'V hmle ti vzdialenosť k najbližšej bráne ukáže smerovník.'},
 {name:'Hmla nad vrakmi',river:'Dunaj',region:'Srbsko · Bulharsko · Rumunsko',biome:'industry',sky:'dawn',len:650,width:18,bend:1.12,wind:12,flow:2.5,
  art:[['crane',0.18,1],['rail',0.83]],ship:1,goal:'nomotor',
  story:'„Niečo škrípe.“\n„To sú moje kolená. Ideme.“',
  brief:'Za plytčinou ostalo dosť vody len na pádla a plachtu. Ušetri benzín.',
  tip:'Pádla nezlyhajú ani bez benzínu. Keď sa unavíte, uberte.'},
 {name:'Bočný vietor',river:'Dunaj',region:'Bulharsko · Rumunsko',biome:'bluff',sky:'clear',len:785,width:21,bend:1.15,wind:17.5,flow:2.8,
  art:[['rail',0.92]],ship:2,waves:2,goal:'sail',
  story:'„Tak toto je ten vietor zadarmo? Drž tú šnúru!“',
  brief:'Využi bočný vietor na otvorenom Dunaji. V nárazoch zmenši plachtu.',
  tip:'Pri 16 km/h plachtu skráť. Nad 22 km/h ju v hre zložíš prepnutím na pádla.'},
 {name:'Čierna voda',river:'Dunaj',region:'Rumunsko · Bulharsko',biome:'industry',sky:'storm',len:815,width:20,bend:1.08,wind:24,flow:3.35,
  art:[['crane',0.73,1],['steel',0.88]],ship:2,waves:4,goal:'dry',
  story:'„Keď už nič, aspoň sme konečne umyli čln.“',
  brief:'Najhoršia búrka na trase. Vylievanie a brzdenie rozhodnú, či dôjdete do prístavu.',
  tip:'Nejazdi na plachte do víchrice. Vlnu pretni pomaly a s rovným člnom.'},
 {name:'Svetlá v tŕstí',river:'Dunaj',region:'Rumunsko',biome:'delta',sky:'night',len:655,width:16,bend:1.45,wind:10,flow:2.1,
  art:[['crane',0.11,1]],ship:1,goal:'rescue',
  story:'„Ešte jeden človek cez palubu. Hoďte mu lano!“',
  brief:'V delte sa stráca signál. Nájdi človeka pri svetlici skôr, než ho minieš.',
  tip:'Pohľad z výšky ti pomôže nájsť koleso medzi trstinou.'},
 {name:'Posledný záber',river:'Sulinské rameno',region:'Rumunsko · Čierne more',biome:'coast',sky:'sunset',len:855,width:17,bend:1.22,wind:14,flow:2.4,
  art:[['lighthouse',0.87,1]],ship:1,waves:2,goal:'clean',
  story:'„Cítiš tú soľ? A teraz si predstav, že by sme išli aj naspäť.“',
  brief:'Posledný maják. Za ním sa otvorí more. Dovez tam všetkých troch.',
  tip:'V poslednej zákrute sa drž za bójami, potom už uvidíš more.'}
].map((s,i)=>({...s,i,from:stops[i][0],to:stops[i+1][0],start:stops[i][1],end:stops[i+1][1],night:s.sky==='night'||s.sky==='storm',rain:s.sky==='rain'||s.sky==='storm'}));

export const gear=[
 {id:'armor',name:'Ližiny na dno',price:120,icon:'shield',desc:'Nárazy uberú o 30 % menej z trupu.'},
 {id:'pump',name:'Čerpadlo',price:165,icon:'drop',desc:'Odčerpáva vodu aj počas plavby.'},
 {id:'prop',name:'Nová vrtuľa',price:130,icon:'motor',desc:'Motor spotrebuje o 30 % menej paliva.'},
 {id:'rope',name:'Kladkostroj',price:110,icon:'sail',desc:'Plachta nakláňa čln o 25 % menej.'},
 {id:'paddle',name:'Ľahké pádla',price:95,icon:'paddle',desc:'Rýchlejší záber a pomalšia únava.'}
];
export const goalNames={clean:'Bez nárazu',boxes:'Zober 2 zásoby',sail:'30 % pod plachtou',rescue:'Zachráň plavca',dry:'V cieli do 10 % vody',time:'Do 60 sekúnd',nomotor:'Bez motora',gates:'Všetky brány'};
export const modes={paddle:'Pádla',motor:'Motor',sail:'Plachta',reef:'Malá plachta',roof:'Strecha'};
export const total=stops.at(-1)[1];
export const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const damp=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt));
export function rng(seed){let n=seed|0;return ()=>{n=(n+0x6d2b79f5)|0;let x=Math.imul(n^(n>>>15),1|n);x^=x+Math.imul(x^(x>>>7),61|x);return ((x^(x>>>14))>>>0)/4294967296}}
export const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};

