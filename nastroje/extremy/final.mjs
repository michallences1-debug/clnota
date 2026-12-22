import fs from 'node:fs';const {S,REZ,skus}=await import('./matica.mjs');const {plav}=await import('./sim.mjs');
const nizko={passengerHeight:.42,cargoHeight:.2,cargo:93},tazko={...nizko,massA:100,massB:100,massC:100,cargo:113};
const V={dnes:[{},{vylieva:.5}],upraveny:[nizko,{vylieva:.5,zadok:.9,kryt:.8}],zhorseny:[tazko,{vylieva:.25,zadok:.7,kryt:.5}],vyssi:[{...tazko,heightExtra:.1},{vylieva:.25,zadok:.7,kryt:.5}],bezplachty:[nizko,{vylieva:.5,zadok:.9}]};
const m=process.argv[2],[c,o]=V[m],out=[];for(const s of S){const r=REZ.map(z=>skus(s,c,z[1],o,8,600));out.push({...s,r});fs.writeFileSync(new URL('./v_'+m+'.json',import.meta.url),JSON.stringify(out))}
if(m==='upraveny'){globalThis.PLYN=1;fs.writeFileSync(new URL('./v_rychlost.json',import.meta.url),JSON.stringify(S.slice(0,12).map(s=>({meno:s.meno,padla:plav(nizko,{...s,seed:1,sek:200,...o,H:s.H}).v,motor:plav({...nizko,motorThrust:400},{...s,seed:1,sek:200,...o,tak:'motor'}).v}))))}
console.log(m,'hotovo');
