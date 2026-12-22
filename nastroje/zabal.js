// Zabalí 3D čln, posádku a zvuk z hra/vyprava/src do jedného súboru hra/vyprava.js,
// aby sa hra dala otvoriť dvojklikom. Spustenie: node nastroje/zabal.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const modul = f => { // moduly majú len pomenované exporty a importy, ktoré dodáme ako parametre
  const t = read('hra/vyprava/src/' + f), mena = [...t.matchAll(/^export (?:function|class|const) (\w+)/gm)].map(m => m[1]);
  if (/^export (default|\{|\*)/m.test(t)) throw new Error(f + ': nepodporovaný export');
  return t.replace(/^import .*$/gm, '').replace(/^export /gm, '') + `\nreturn {${mena.join(',')}};`;
};
const J = JSON.stringify, plan = JSON.parse(read('model/cln-data.json'));
fs.writeFileSync(path.join(root, 'hra', 'vyprava.js'), `// Vytvoril nastroje/zabal.js z hra/vyprava/src. Neupravovať ručne.
window.VYPRAVA=(()=>{
const T=window.THREE,plan=${J(plan)};
const shell=${J(read('model/cln-padla.obj'))},rig=${J(read('model/cln-plachta.obj'))},canopy=${J(read('model/cln-strecha.obj'))};
const {Parts}=(()=>{${modul('parts.js')}})();
const {buildCrew}=(()=>{${modul('crew.js')}})();
const cln=shell=>(()=>{${modul('boat.js')}})().makeBoat();
const bezKanistrov=shell.replace(/(^o kanistre\\n(?:usemtl .*\\n)?)(?:f .*\\n)+/m,'$1');
const {Sound}=(()=>{${modul('audio.js')}})();
return {makeBoat:kanistre=>cln(kanistre===false?bezKanistrov:shell),Sound};
})();
`);
console.log('hra/vyprava.js', Math.round(fs.statSync(path.join(root, 'hra', 'vyprava.js')).size / 1024) + ' kB');
