// Hľadá najlepšie úpravy člna. Spustenie: node nastroje/optimalizuj.js  (asi 2 minúty)
// Výsledok zapíše do plan/optimalizacia.md. Vstupy a limity sú hore, dajú sa meniť.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
require(path.join(root, 'hra', 'fyzika.js')); const F = globalThis.FYZ;
const G = JSON.parse(fs.readFileSync(path.join(root, 'plan', 'cln.html'), 'utf8').match(/const G=(\{.*?\});\n/s)[1]);

const MOZNOSTI = { sirka: [0, .1, .2], vyska: [0, .05, .1], kanVon: [0, .1], lata: ['45x20', '20x45', '45x30', '45x40'], dnoHr: [.009, .012] };
const rozvin = ({ lata, ...o }) => { if (!lata) return o; const [w, h] = lata.split('x').map(v => v / 1000); return { ...o, vystSirka: w, vystuha: h }; };
const NEISTOTA = 1 / .8; // drevo o 20 % slabšie, než odhadujeme; tlak je už sám horná hranica
const LIMITY = { trup: 122, rychlost: .95, vystuhy: 1, dno: 1, voda: 40 }; // kg, podiel pôvodnej rýchlosti, podiel pevnosti pri metrovej vlne, litre
const BURKA = { vietor: 12, naraz: .45, H: .8, T: 3.2, trvanie: 90 }; // 43 km/h, vlny 80 cm

const kes = o => { const c = {}; return kg => { const i = Math.min(14, Math.round(kg / 30)); return c[i] ??= F.cln(G, { ...o, voda: i * 30 }); }; };
const vlna = U => F.vlny(U, 400).H;
function posud(uprava) {
  const o = rozvin(uprava), l = kes(o), B = l(0), P = F.cln(G, { ...o, plachta: 2 }); let voda = 0, naklon = 0, fb = 9, koniec = '';
  for (const uh of [0, 45, 90, 135, 180]) for (const semeno of [0, 1, 2]) { const r = F.plavba(l, { ...BURKA, uhol: uh * F.RAD, tah: 1, semeno }); voda = Math.max(voda, r.voda); naklon = Math.max(naklon, r.naklon); fb = Math.min(fb, r.fb); koniec ||= r.koniec; }
  const p5 = F.pevnost(B, .5, 1.8, 0, NEISTOTA), p1 = F.pevnost(B, 1, 1.8, 0, NEISTOTA);
  return { o: uprava, trup: B.trup, v: B.maxRychlost(B.tah) * 3.6, ponor: B.ponor, volny: B.volny, vietor: F.hranica(P, .45, vlna) * 3.6, voda, naklon, fb, koniec, dvaja: B.naklon(2 * 90 * 9.81 * .45), vyst5: p5.vystuhy, vyst: p1.vystuhy, dno5: p5.dno, dno: p1.dno };
}
const Z = posud({}), vyhovuje = r => !r.koniec && r.trup <= LIMITY.trup && r.v >= Z.v * LIMITY.rychlost && r.vyst <= LIMITY.vystuhy && r.dno <= LIMITY.dno && r.voda <= LIMITY.voda;
// Cieľ: čo najväčšia rezerva proti prevráteniu a vode cez bok. 1 km/h vetra váži toľko ako 1 cm boku nad vlnou, každé kilo navyše uberá pol bodu.
const skore = r => r.vietor + 100 * Math.max(-.3, r.fb) - .5 * (r.trup - Z.trup);

let vsetky = [{}]; for (const [k, h] of Object.entries(MOZNOSTI)) vsetky = vsetky.flatMap(o => h.map(v => ({ ...o, [k]: v })));
const vys = vsetky.map(posud), ok = vys.filter(vyhovuje).sort((a, b) => skore(b) - skore(a));
const f = (v, n = 0) => v.toFixed(n).replace('.', ','), cm = v => f(v * 100), popis = o => [o.sirka && `trup širší o ${cm(o.sirka)} cm`, o.vyska && `boky vyššie o ${cm(o.vyska)} cm`, o.kanVon && `kanistre ďalej o ${cm(o.kanVon)} cm`, o.lata && o.lata !== '45x20' && (o.lata === '20x45' ? 'laty dna otočené na výšku' : `laty dna ${o.lata.replace('x', ' × ')} mm`), o.dnoHr !== .009 && `dno hrubé ${f(o.dnoHr * 1000)} mm`].filter(Boolean).join(', ') || 'bez zmeny';
const riadok = (n, r) => `| ${n} | ${f(r.trup)} kg | ${f(r.v, 1)} | ${f(r.vietor)} | ${f(r.dvaja)}° | ${f(r.fb * 100)} cm | ${f(r.voda)} l | ${f(r.vyst5 * 100)} % | ${f(r.vyst * 100)} % | ${f(r.dno * 100)} % |`;
const hlava = '| Verzia | Trup | Rýchlosť na pádlach km/h | Limit vetra s celou plachtou km/h | Dvaja na jednej strane | Bok nad vlnou v búrke | Voda v búrke | Laty dna, vlna 0,5 m | Laty dna, vlna 1 m | Dosky dna, vlna 1 m |\n|---|---|---|---|---|---|---|---|---|---|';
const jedna = [['Laty otočené na výšku, 20 × 45', { lata: '20x45' }], ['Laty 45 × 30', { lata: '45x30' }], ['Laty 45 × 40', { lata: '45x40' }], ['Trojvrstvová preglejka na dne', { vrstvy: 3 }], ['Dno 12 mm', { dnoHr: .012 }], ['Trup širší o 10 cm', { sirka: .1 }], ['Trup širší o 20 cm', { sirka: .2 }], ['Boky vyššie o 5 cm', { vyska: .05 }], ['Boky vyššie o 10 cm', { vyska: .1 }], ['Kanistre ďalej o 10 cm', { kanVon: .1 }], ['Bez kanistrov', { kanistre: false }], ['Ťažký náklad nízko pri dne', { nakladZ: .2 }], ['Náklad o 40 kg menší', { naklad: 84 }]].map(([n, o]) => [n, posud(o)]);
const text = `# Optimalizácia člna

Vytvoril \`node nastroje/optimalizuj.js\`. Prešlo ${vsetky.length} kombinácií, vyhovelo ${ok.length}.

**Je to výpočet, nie skúška.** Tlak vody na dno a pevnosť dreva sú odhad. Preto sa pevnosť posudzuje prísne: tlak je horná hranica, asi 1,5 až 2-krát nad nezávislým odhadom, a drevo sa berie o 20 % slabšie. Laty sa rátajú ako voľne podopreté pri laviciach a dno ako päťvrstvová preglejka ohýbaná naprieč vláknam. Nad 100 % znamená, že diel pri takej prísnosti nevyhovie.

**Požiadavky:** trup do ${LIMITY.trup} kg, najviac 5 % straty rýchlosti, dno a výstuhy pod 100 % pri metrovej vlne, v búrke najviac ${LIMITY.voda} l vody. Búrka je vietor 43 km/h s nárazmi a vlny 80 cm. Každá verzia prejde 15 plavieb: päť smerov a tri rôzne poradia vĺn, počíta sa najhoršia. Limit vetra je priemer, náraz je o 45 % silnejší.

## Najlepšie zostavy

${hlava}
${riadok('Podľa plánu', Z)}
${ok.slice(0, 5).map((r, i) => riadok(`${i + 1}. ${popis(r.o)}`, r)).join('\n')}

## Čo spraví každá zmena sama

${hlava}
${riadok('Podľa plánu', Z)}
${jedna.map(([n, r]) => riadok(n, r)).join('\n')}

## Čo výpočet nevie

- lepené spoje a chyby pri stavbe
- lámajúce sa vlny a náraz do kmeňa alebo skaly
- únavu materiálu a navlhnuté drevo
- presný odpor trupu a ťah posádky: odpor je z trenia podľa ITTC-57 a odhadu vĺn, čln nikto neťahal na váhe
`;
fs.writeFileSync(path.join(root, 'plan', 'optimalizacia.md'), text); console.log(text);
