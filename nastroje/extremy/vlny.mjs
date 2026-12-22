import fs from 'node:fs';import {pathToFileURL} from 'node:url';const im=f=>import(pathToFileURL(process.cwd()+'/src/'+f).href);const {channel}=await im('channel.js');
const c={};for(const n of ['data','fyzika'])new Function('window',fs.readFileSync('../'+n+'.js','utf8'))(c);const F=c.FYZ;
// náraz = najsilnejší nameraný v oblasti (km/h), stály vietor = náraz/1.5; prúd pri povodni m/s (odhad z literatúry)
export const U=[
['Šaľa – Selice',7000,19600,108,1.8],['Selice – Komárno',19600,64093,108,1.6],['Komárno – Vacov',64093,150000,119,2.5],['Budapešť',150000,200000,137,2.5],
['Budapešť – Moháč',200000,383000,119,2.2],['Moháč – Belehrad',383000,662000,119,1.8],['Belehrad – Golubac',662000,792000,130,1.5],['Tiesňava Železné vráta',792000,891000,130,1.5],
['Medzi priehradami',891000,970500,108,1.5],['Dolný Dunaj po Silistru',970500,1455000,119,1.8],['Silistra – Tulcea',1455000,1755000,137,1.8],['Sulinský kanál',1755000,1825000,137,1.2]];
const voda=(x,z)=>{const n=channel.nearest(x,z);return n.dist<(n.offset>=0?n.left:n.right)};
const luc=(x,z,dx,dz)=>{let d=0;while(d<40000){d+=d<1000?20:60;if(!voda(x+dx*d,z+dz*d))break}return d};
export function protiprud(H,T,u){ // u>0 = prúd beží proti vlnám; skrátenie a zvýšenie vlny, potom hranica lámania
 const c0=9.81*T/6.2832,q=1-4*u/c0;let r=q>0?(1+Math.sqrt(q))/2:.5;r=Math.max(r,.56);const L=c0*T*r*r,h=Math.min(H/Math.sqrt(r*(2*r-1)),.075*L);return{H:h,T:Math.sqrt(L*6.2832/9.81),L,lame:h>=.0749*L}}
const V=[];for(const [meno,a,b,naraz,prud] of U){let best=null,bezp=null;const stred=naraz/1.5/3.6,krok=b-a>150000?1500:500;
 for(let s=a+200;s<b;s+=krok){const p=channel.at(s);for(let k=0;k<24;k++){const w=k*Math.PI/12,dx=Math.sin(w),dz=-Math.cos(w); // vietor fúka zo smeru w
   let f=0;for(const o of [-.21,0,.21])f+=luc(p.x,p.z,Math.sin(w+o),-Math.cos(w+o))/3;const v=F.vlny(stred,f),proti=(p.dx*dx+p.dz*dz)*prud; // vlny idú smerom -d, prúd p.d
   const r=protiprud(v.H,v.T,Math.max(0,proti));const o={km:s/1000,smer:k*15,rozbeh:f,H0:v.H,T0:v.T,...r,proti};if(!best||v.H>best.H0)best=o;if(!bezp||r.H/Math.sqrt(r.L)>bezp.H/Math.sqrt(bezp.L))bezp=o}}
 V.push({meno,a,b,naraz,stred:stred*3.6,prud,vyska:best,strma:bezp});console.log(meno.padEnd(26),'náraz',naraz,'stály',(stred*3.6).toFixed(0),'| najvyššia km',best.km.toFixed(0),'od',best.smer+'°','rozbeh',(best.rozbeh/1000).toFixed(1),'km H',best.H0.toFixed(2),'T',best.T0.toFixed(1),'| s protiprúdom km',bezp.km.toFixed(0),'H',bezp.H.toFixed(2),'L',bezp.L.toFixed(1),'T',bezp.T.toFixed(1),bezp.lame?'LÁME SA':'')}
fs.writeFileSync(new URL('./vlny.json',import.meta.url),JSON.stringify(V));
