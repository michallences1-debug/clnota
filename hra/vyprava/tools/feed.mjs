import {stat,readdir} from 'node:fs/promises';
const names={
 'audio.js':'Zvuk vody, vetra a motora', 'map.json':'Mapa ulíc a Váhu','buildings.json':'Pôdorysy budov','trees.json':'Rozmiestnenie stromov','ground.json':'Terén a brehy',
 'sky.js':'Voda, obloha a odrazy','boat.js':'3D model člna','crew.js':'Pohyb posádky','sala-bridges.js':'Mosty cez Váh','sala-landmarks.js':'Pamiatky Šale',
 'charter.js':'Lodná navigácia','chart.js':'Mapa Šale','sala-roads.js':'Ulice a doprava','sala-houses.js':'Domy a výšky budov','town.js':'Fyzika a ovládanie v Šali','vah.js':'Prúd, vietor a náklon člna',
 'scenery.js':'Ortofoto a terén','woods.js':'Stromy, kroviny a trstina','water.js':'Hladina a vlny','stage3d.js':'Kamera a svetlá','city.js':'Šaľa v mierke 1 : 1',
 'game.js':'Ovládanie a simulácia','game.css':'Rozhranie simulátora','display.js':'Prístroje a palubný denník','wagon.js':'Auto a chôdza','parts.js':'Detaily modelu',
 'live.mjs':'Pripojenie na vývoj','devpanel.js':'Panel živého vývoja','sim.js':'Plavebný simulátor','preview.js':'Živý náhľad',
 'course.js':'Trasa k moru','fleet.js':'Lodná doprava','route.js':'Etapy a vzdialenosti','landmarks.js':'Mosty a pamiatky',
 'globe.js':'Podklady pre celú trasu','skipper.js':'Riadenie lode','controls.js':'Ovládanie','helm.js':'Kormidlo','diary.js':'Palubný denník'
};
export const feed=[];
export async function changed(file,t=Date.now()){
 if(!file||file.includes('..')||(file.startsWith('.')||file.includes('/.'))||!/\.(?:m?js|css|webp|json|obj|glb)$/.test(file))return;
 const leaf=file.split('/').pop();
 if(!names[leaf]&&!file.startsWith('src/')&&!file.startsWith('assets/'))return;
 const name=names[leaf]||(file.startsWith('assets/')?'Textúry a modely':'Zdrojový kód hry');
 const prior=feed.findIndex(f=>f.file===file);
 if(prior>=0)feed.splice(prior,1);
 feed.push({file,t,name});feed.sort((a,b)=>b.t-a.t);feed.splice(9);
}
export async function history(){
 for(const dir of ['src','tools','assets'])for(const name of await readdir(dir,{recursive:true})){
  const file=dir+'/'+name;
  if(names[name.split('/').pop()])await changed(file,Math.round((await stat(file)).mtimeMs));
 }
}
