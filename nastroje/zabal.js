// Zabalí 3D čln, posádku a zvuk z hra/vyprava, aby sa simulátor dal otvoriť dvojklikom, bez npm a servera.
// Spustenie: node nastroje/zabal.js
// Vytvorí hra/vyprava.js.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const zaklad = path.join(root, 'hra', 'vyprava', 'src'), J = JSON.stringify;
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const moduly = new Map(), poradie = [];

function viazania(zoznam) { return zoznam.split(',').map(s => s.trim()).filter(Boolean).map(s => s.replace(/\s+as\s+/, ':')).join(','); }
function preloz(kod, odkial) { // importy zmení na konštanty, exporty vráti ako objekt
  const mena = [];
  kod = kod.replace(/^import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"](?:\s+with\s+\{[^}]*\})?;?/gm, (_, co, z) => {
    let zdroj;
    if (z === 'three') zdroj = 'window.THREE';
    else { const f = path.resolve(odkial, z); zdroj = /\.js$/.test(f) ? 'm.' + nacitaj(f) : /\.json$/.test(f) ? J(JSON.parse(read(f))) : J(read(f)); }
    const m = co.match(/^\*\s+as\s+(\w+)$/); if (m) return `const ${m[1]}=${zdroj};`;
    const n = co.match(/^\{([\s\S]*)\}$/); if (n) return `const {${viazania(n[1])}}=${zdroj};`;
    if (/^\w+$/.test(co)) return `const ${co}=${zdroj};`;
    throw new Error(odkial + ': neznámy import ' + co);
  });
  kod = kod.replace(/^export\s+(async\s+function\*?|function\*?|class|const|let)\s+(\w+)/gm, (_, t, n) => (mena.push(n), `${t} ${n}`));
  if (/^\s*(export|import)\b(?!\()/m.test(kod)) throw new Error(odkial + ': nepodporovaný import alebo export');
  return { kod, mena };
}
function nacitaj(f) {
  const id = path.basename(f, '.js'); if (moduly.has(id)) return id;
  moduly.set(id, null); const { kod, mena } = preloz(read(f), path.dirname(f));
  moduly.set(id, `m.${id}=(()=>{${kod}\nreturn {${mena.join(',')}};})();`); poradie.push(id); return id;
}
for (const f of ['boat.js', 'audio.js']) nacitaj(path.join(zaklad, f));

// čln bez kanistrov: ten istý modul s vynechanými plochami kanistrov
const boat = moduly.get('boat'), bez = boat.replace(/(o kanistre\\n(?:usemtl [^\\]*\\n)?)(?:f [^\\]*\\n)+/, '$1').replace('m.boat=', 'm.boatBez=');
if (bez.length > boat.length - 200) throw new Error('V člne som nenašiel kanistre.');
const hlava = '// Vytvoril nastroje/zabal.js z hra/vyprava. Neupravovať ručne.\n';
fs.writeFileSync(path.join(root, 'hra', 'vyprava.js'), `${hlava}window.VYPRAVA=(()=>{const m={};\n${poradie.map(i => moduly.get(i)).join('\n')}\n${bez}\nreturn {m,Sound:m.audio.Sound,makeBoat:kan=>(kan===false?m.boatBez:m.boat).makeBoat()};})();\n`);

console.log('moduly:', poradie.join(', '), '| vyprava.js', Math.round(fs.statSync(path.join(root, 'hra', 'vyprava.js')).size / 1024) + ' kB');
