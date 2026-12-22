// Rýchla skúška pred zlúčením: node nastroje/skuska.js
const fs = require('fs'), path = require('path'), zlib = require('zlib'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let chyby = 0; const over = (ok, text) => { console.log((ok ? 'OK    ' : 'CHYBA ') + text); if (!ok) chyby++; };

require(path.join(root, 'hra', 'fyzika.js'));
const F = globalThis.FYZ, G = JSON.parse(read('plan/cln.html').match(/const G=(\{.*?\});\n/s)[1]);

// stabilita proti tabuľke v pláne (stĺpec 2 bez kanistrov, 4 s kanistrami)
for (const [kanistre, stlpec, meno] of [[false, 2, 'bez kanistrov'], [true, 4, 's kanistrami']]) {
  const b = F.cln(G, { kanistre }); let max = 0;
  for (let d = 5; d <= 28; d++) max = Math.max(max, Math.abs(b.krivka[d].M / G.heel[d][stlpec] - 1));
  over(max < .03, `stabilita ${meno}: rozdiel od plánu ${(max * 100).toFixed(1)} %`);
}

const okno = {}; new Function('window', read('hra/data.js'))(okno); const D = okno.VAH, M = D.mriezka;
const b = zlib.inflateSync(Buffer.from(D.vysky, 'base64')), h = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
over(h.length === M.sirka * M.vyska, 'výšky sedia s mriežkou');
over(JSON.stringify(D.cln.tvar.S) === JSON.stringify(G.S) && D.cln.obj === read('model/cln-padla.obj'), 'čln v hre je rovnaký ako v pláne a v modeloch');
const dno = (x, z) => h[Math.round((z - M.z0) / M.bunka) * M.sirka + Math.round((x - M.x0) / M.bunka)] / 100;
over(D.os_rieky.every(p => dno(...p) < -1), 'os rieky je všade vo vode');
const R = F.rieka(D.os_rieky, dno);
for (const Q of [40, 150, 450]) { R.nastav(Q); over(R.priemer > .2 && R.max < 2.5, `prietok ${Q} m³/s: prúd priemer ${(R.priemer * 3.6).toFixed(1)}, najviac ${(R.max * 3.6).toFixed(1)} km/h`); }

const html = read('hra/index.html');
try { new (Object.getPrototypeOf(async function () {}).constructor)(html.match(/<script type="module">([\s\S]*?)<\/script>/)[1]); over(true, 'kód ukážky nemá preklep v syntaxi'); } catch (e) { over(false, 'kód ukážky: ' + e.message); }
over(/OpenStreetMap contributors/.test(html), 'zdroj mapy je uvedený');
over(!/^(<{7}|>{7}) /m.test(html + read('hra/fyzika.js') + read('README.md')), 'nezostali značky konfliktu');
console.log(chyby ? `\nNeprešlo: ${chyby}` : '\nVšetko prešlo.'); process.exit(chyby ? 1 : 0);
