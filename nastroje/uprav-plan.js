// Vytvorí plan/cln-v2.html z plan/cln.html: vyššie boky, silnejšie laty dna, výrez pre motor, bez plachtenia.
// Spustenie: node nastroje/uprav-plan.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'); require(path.join(root, 'hra', 'fyzika.js'));
const F = globalThis.FYZ, src = fs.readFileSync(path.join(root, 'plan', 'cln.html'), 'utf8').replace(/\r\n/g, '\n'), rx = /const G=(\{.*?\});\n/s, G = JSON.parse(src.match(rx)[1]), V = JSON.parse(JSON.stringify(G));
const r1 = v => Math.round(v * 10) / 10, sk = v => Math.round(v).toLocaleString('sk-SK').replace(/\u00a0/g, ' '), cm = v => (v / 10).toFixed(0), over = (ok, t) => { if (!ok) throw Error('Nesedí: ' + t); };
const at = (P, x, i) => { for (let k = 1; k < P.length; k++) if (x <= P[k][0] || k === P.length - 1) { const a = P[k - 1], b = P[k]; return a[i] + (b[i] - a[i]) * (x - a[0]) / (b[0] - a[0]); } };
const dl = P => P.slice(1).reduce((s, p, i) => s + Math.hypot(...p.map((v, j) => v - P[i][j])), 0);

// Zdvih boku v mm: 50 po x = 3 300 na spodnej hrane, k prove klesá na 20, aby bok vošiel na tabuľu.
const zdvih = x => x <= 3300 ? 50 : 50 - 30 * ((x - 3300) / 1040) ** 2;
const podiel = x => zdvih(x) / (at2(x)), at2 = x => { const k = x / 108.5, i = Math.min(39, Math.floor(k)), f = k - i, d = j => G.S[j][2] - G.C[j][2]; return d(i) + (d(i + 1) - d(i)) * f; };
V.S = G.S.map((s, k) => { const t = podiel(G.C[k][0]); return s.map((v, j) => r1(v + (v - G.C[k][j]) * t)); });
// Rozvinutý bok: tie isté priamky, len predĺžené, takže tvar ostáva rozvinuteľný.
let draha = 0; const celkom = dl(G.half[0].a) + dl(G.half[1].a);
V.half = G.half.map(h => { const b = h.b.map((q, k) => { if (k) draha += Math.hypot(h.a[k][0] - h.a[k - 1][0], h.a[k][1] - h.a[k - 1][1]); const t = podiel(Math.min(4340, draha / celkom * 4340)); return q.map((v, j) => v + (v - h.a[k][j]) * t); }), x0 = Math.min(0, ...b.map(p => p[0])); return { a: h.a.map(p => [r1(p[0] - x0), p[1]]), b: b.map(p => [r1(p[0] - x0), r1(p[1])]) }; });
over(Math.abs(dl(V.half[0].b) + dl(V.half[1].b) - dl(V.S)) < 6, 'dĺžka hornej hrany boku v rovine a v priestore: ' + (dl(V.half[0].b) + dl(V.half[1].b)).toFixed(1) + ' / ' + dl(V.S).toFixed(1));
// Spoj bokov sa posunie o 8 mm dozadu, aby na oboch tabuliach ostala rezerva na rez.
{ const po = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return p.map((v, j) => r1(v + (q[j] - v) * d / l)); }, [z, f] = V.half;
  for (const k of ['a', 'b']) { z[k][z[k].length - 1] = po(z[k].at(-1), z[k].at(-2), 8); f[k].unshift(po(f[k][0], f[k][1], -8)); }
  const x0 = f.a[0][0]; for (const k of ['a', 'b']) f[k] = f[k].map(p => [r1(p[0] - x0), p[1]]); const y0 = Math.min(...f.a.map(p => p[1])); if (y0 < 0) for (const k of ['a', 'b']) f[k] = f[k].map(p => [p[0], r1(p[1] - y0)]); }
const hrana = (P, x) => x < P[0][0] - .6 || x > P.at(-1)[0] + .6 ? null : Math.round(at(P, x, 1));
V.tabs = V.half.map(h => { const m = Math.max(...h.b.map(p => p[0])), r = []; for (let x = 0; x < m - 5; x += 250) r.push(x); r.push(m); return r.map(x => [Math.round(x), hrana(h.a, x), hrana(h.b, x)]); });
V.corners = V.half.map(h => [h.a[0], h.b[0], h.b.at(-1), h.a.at(-1)].map(p => p.map(Math.round)));
const vys = V.half.map(h => Math.max(...h.b.map(p => p[1]))), dlz = V.half.map(h => Math.max(...h.b.map(p => p[0])));
over(dlz.every(v => v <= 2486), 'bok sa nezmestí na dĺžku tabule'); over(vys.every(v => 2 * v + 30 <= 1250), 'dva boky sa nezmestia na šírku tabule');

const DNO = { vystuha: .04 }, NAKLAD = 112, trup = Math.round(F.cln(G, { ...DNO, vyska: .05 }).trup - 1.4), o = { ...DNO, trupKg: trup, naklad: NAKLAD }, B = F.cln(V, o), N = F.cln(V, { ...o, kanistre: false }), P0 = F.cln(G, {});
V.hull = trup; V.m = Math.round(B.m); V.wl = Math.round(B.ponor * 1000); V.dd = B.ponor * 1000; V.fb = Math.round(B.volnyBok * 1000);
V.heel = Array.from({ length: 36 }, (_, d) => [d, r1(N.krivka[d].zw * 1000), Math.round(N.krivka[d].M), r1(B.krivka[d].zw * 1000), Math.round(B.krivka[d].M)]);
const zal = [Math.floor(N.zaliatie(0)), Math.floor(B.zaliatie(0))]; V.flood = { bez: zal[0], s: zal[1] }; V.M = G.M.filter(m => m[0] !== 'plachty').map(m => m[0] === 'trup' ? ['trup', trup] : /kanistre/.test(m[0]) ? ['strecha so sieťkou a kanistre', 28] : m);
V.B1 = { ...G.B1, sy: r1(at(V.S, 3700, 1)), sz: r1(at(V.S, 3700, 2)) }; V.mid = { ...G.mid, sy: 696, sz: 487 };
const pev = (n, H) => Math.round(100 * F.pevnost(n, H, 1.8, 0, 1.25).vystuhy), hrot = V.S.at(-1), zr = V.S[0], loa = hrot[0] - zr[0], sir = 2 * Math.max(...V.S.map(p => p[1])), zrV = Math.hypot(zr[0] - G.C[0][0], zr[2] - G.C[0][2]), zrP = Math.hypot(G.S[0][0], G.S[0][2] - 35), vyrez = zrV - zrP, pr = V.B1.sz - V.B1.cz;

let s = src.replace(rx, () => 'const G=' + JSON.stringify(V) + ';\n');
const z = (a, b, n = 1) => { const k = s.split(a).length - 1; over(k === n, `„${a.slice(0, 60)}“ je v pláne ${k}-krát, čakám ${n}`); s = s.split(a).join(b); };
// kresby
z('[676,437],[-676,437]', '[696,487],[-696,487]', 3);
z('[[676*g,437],[(676+22)*g,437],[(661+22)*g,397],[661*g,397]]', '[[696*g,487],[718*g,487],[703*g,447],[681*g,447]]'); z('[[668*g,437],[646*g,437],[631*g,397],[653*g,397]]', '[[688*g,487],[666*g,487],[651*g,447],[673*g,447]]');
z("[[y-22,9],[y+22,9],[y+22,29],[y-22,29]]", "[[y-22,9],[y+22,9],[y+22,49],[y-22,49]]", 2); z("dimH(X(-676),X(676),Y(490),'hore 1 350')", `dimH(X(-696),X(696),Y(535),'hore ${sk(sir)}')`); z("tx(X(-150),Y(48),'výstuha 45 × 20')", "tx(X(-150),Y(62),'lata 45 × 40')");
z("dimH(X(-70),X(4630),Y(-330),'4 700')", `dimH(X(${zr[0]}),X(${hrot[0]}),Y(-330),'${sk(loa)}')`); z("dimH(X(3700),X(4630),Y(-190),'930')", `dimH(X(3700),X(${hrot[0]}),Y(-190),'${sk(hrot[0] - 3700)}')`); z("dimV(X(4760),Y(sz(4630)),Y(0),'585')", `dimV(X(4770),Y(${hrot[2]}),Y(0),'${sk(hrot[2])}')`); z("dimV(X(1370),Y(439),Y(0),'439')", "dimV(X(1370),Y(sz(1370)),Y(0),String(R(sz(1370))))");
z("dimV(X(4800),Y(676),Y(-676),'1 350')", `dimV(X(4800),Y(${sir / 2}),Y(${-sir / 2}),'${sk(sir)}')`); z('Y(-655)],[X(2790),Y(655)]', 'Y(-675)],[X(2790),Y(675)]');
z('[1500,436],[20,425]', '[1500,486],[20,475]'); z("Y(1470),'95 cm')", `Y(1470),'${cm(1470 - at(V.S, 3950, 2))} cm')`);
z('P([640*g,437])', 'P([660*g,487])'); z('P([680*g,437])', 'P([700*g,487])'); z("dimV(X(-970),Y(437),Y(1000),'56 cm')", "dimV(X(-970),Y(487),Y(1000),'51 cm')");
z("[T1[0],T1[1],T1[2]],[T1[0],-T1[1],T1[2]]],'#c99c60'", "[T1[0],T1[1],T1[2]],[T1[0],210,T1[2]],[-70,210,420],[-70,-210,420],[T1[0],-210,T1[2]],[T1[0],-T1[1],T1[2]]],'#c99c60'");
z('fl=can?28:25', `fl=can?${zal[1]}:${zal[0]}`); z('Math.min(29.999,a)', 'Math.min(34.999,a)');
// rezací plán
const d0 = 10 + vys[0] + 12, d1 = 10 + vys[1] + 12;
z('half(0,20)+half(0,560)', `half(0,10)+half(0,${r1(d0)})`); z("Y(290),'ľavý bok, zadná", "Y(300),'ľavý bok, zadná"); z("Y(830),'pravý bok, zadná", `Y(${Math.round(d0 + 290)}),'pravý bok, zadná`); z('half(1,20)+half(1,570)', `half(1,10)+half(1,${r1(d1)})`); z("Y(300),'ľavý bok, predná", "Y(310),'ľavý bok, predná"); z("Y(850),'pravý bok, predná", `Y(${Math.round(d1 + 300)}),'pravý bok, predná`); z("Y(1190),'zvyšok'", "Y(1210),'zvyšok'");
z("rc(2300,10,180,480,'spojka','boku')+rc(2300,505,180,480,'spojka','boku')", "rc(2300,10,180,530,'spojka','boku')+rc(2300,550,180,530,'spojka','boku')");
const a = s.indexOf("tz(10,10,860,1200,391"), b = s.indexOf(");\n", a), zs = Math.round(2 * zr[1]), zv = Math.round(zrV), hv = Math.round(vyrez), ph = Math.round(pr), ps = Math.round(2 * V.B1.sy); over(a > 0 && b > a, 'tabuľa 6');
const diely = [[10, 10, zs, zv], [zs + 18, 10, 1180, 285], [zs + 18, 303, ps, ph], [10, zv + 18, 620, 391], [640, zv + 18, 480, 100], [1262, 815, 460, 215], [1740, 815, 300, 215], [2050, 815, 300, 215]];
for (const [i, p] of diely.entries()) { over(p[0] + p[2] <= 2490 && p[1] + p[3] <= 1240, 'diel ' + i + ' na tabuli 6 ' + p); for (const [j, q] of diely.entries()) if (j > i) over(p[0] + p[2] + 4 <= q[0] || q[0] + q[2] + 4 <= p[0] || p[1] + p[3] + 4 <= q[1] || q[1] + q[3] + 4 <= p[1], `diely ${i} a ${j} na tabuli 6 sa kryjú`); }
const [, D2, D3, D4, D5] = diely, sx = 10 + zs / 2, u = d => d.join(',');
s = s.slice(0, a) + `pg([[${sx}-430,${10 + zv}],[${sx}+430,${10 + zv}],[${10 + zs},10],[${sx}+210,10],[${sx}+210,${10 + hv}],[${sx}-210,${10 + hv}],[${sx}-210,10],[10,10]].map(p=>[X(p[0]),Y(p[1])]),'p')+tx(X(${sx}),Y(210),'zrkadlo','pt m')+tx(X(${sx}),Y(280),'hore ${sk(zs)}, dole 860, výška ${zv}','pt m')+tx(X(${sx}),Y(350),'výrez pre motor 420 × ${hv}','pt m')+tz(${D2[0]},${D2[1]},941,1180,285,'zadná priečka','1 180 / 941 × 285')+tz(${D3[0]},${D3[1]},456,${ps},${ph},'predná priečka','${ps} / 456 × ${ph}')+rc(${u(D4)},'zdvojenie pod motor','620 × 391')+rc(${u(D5)},'doska do výrezu')+tx(X(900),Y(1080),'zvyšok','m')+rc(1262,815,460,215,'vaňa motora','predok')+rc(1740,815,300,215,'vaňa','bok')+rc(2050,815,300,215,'vaňa','bok')` + s.slice(b);
// texty
z('504 kg', V.m + ' kg', s.split('504 kg').length - 1); z('~110 kg', `~${trup} kg`); z('Prázdny trup má 110 kg', `Prázdny trup má ${trup} kg`);
const spec = (t, n) => { const r = new RegExp('<b>[^<]*</b>(\\s*<span>' + t + ')'); over(r.test(s), 'údaj ' + t); s = s.replace(r, (_, k) => `<b>${n}</b>${k}`); };
spec('dĺžka', (loa / 1000).toFixed(2).replace('.', ',') + ' m'); spec('šírka, s kanistrami', (sir / 1000).toFixed(2).replace('.', ',') + ' m'); spec('ponor s plným', cm(V.wl) + ' cm'); spec('bok nad vodou v najnižšom bode', cm(V.fb) + ' cm'); z('bok nad vodou v najnižšom bode', `bok nad vodou, vo výreze pre motor ${cm(B.zrkadlo * 1000)} cm`);
z('Zrkadlo je 385 mm vysoké a sklonené o 10°', 'Zrkadlo má v strede výrez široký 420 mm, v ňom je vysoké 385 mm ako v prvej verzii, aby motor s krátkou nohou siahal do vody. Po bokoch je o 50 mm vyššie. Je sklonené o 10°');
z('S tromi latami v rozostupe 250 mm je to pod milimeter.', `S tromi latami v rozostupe 250 mm je to pod milimeter. Laty sú teraz 45 × 40 mm, položené na 45 mm stranu. V prvej verzii mali výšku 20 mm a vo vlnách boli najslabším miestom člna. Do kokpitu medzi ne vlož laťkovú rohož, aby sa o ne nezakopávalo.`);
z('Vlep tri laty na dno', 'Vlep na dno tri laty 45 × 40 mm, spodok im najprv zbrús do oblúka dna, lebo sa neohnú. Konce opri o priečky a lavice a zalep ich zo všetkých strán'); z('rozrež na 2 100 mm od zrkadla', 'rozrež na 2 100 mm od zrkadla');
z('["Smrekové laty 20 × 45, bez hrčí","asi 10 m","tri výstuhy dna zvnútra"]', '["Smrekové laty 45 × 40, bez hrčí","asi 10 m","tri výstuhy dna zvnútra"]'); z('["Preglejka 9 mm","3 tabule"', '["Preglejka 9 mm, aspoň 5 vrstiev","3 tabule"'); z('"1,3 m","priečny trám na stožiar, zároveň operadlo háčika"', '"1,4 m","priečny trám, drží boky od seba a je operadlom háčika"');
z('440 až 825 €', '450 až 840 €'); z('610 až 1 105 €', '620 až 1 120 €'); s = s.replace(/<title>[^<]*<\/title>/, '<title>Čln na Váh, verzia 2</title>').replace(/(<h1[^>]*>)Čln na Váh/, '$1Čln na Váh, verzia 2');
// bez plachtenia
const vyrez2 = (od, po, nove = '') => { const i = s.indexOf(od), j = s.indexOf(po, i); over(i >= 0 && j > i, 'úsek ' + od.slice(0, 40)); s = s.slice(0, i) + nove + s.slice(j + po.length); };
vyrez2('<section><h2>Plachta</h2>', '</section>\n'); vyrez2('<button data-m="plachty"', '</button>'); vyrez2("addEventListener('load',()=>{const w=$('sails')", '\n'); vyrez2('function sailPlan(){', "v mierke',o)}\n"); vyrez2("$('sails').innerHTML=sailPlan();", '\n');
z('pomáha plachta a v núdzi dvojtaktný motor', 'v núdzi pomôže dvojtaktný motor'); z('plachtu, ktorá slúži aj ako strecha so sieťou, kotvu', 'strechu so sieťkou, kotvu');
z('<h2>Plachta je zároveň strecha</h2>', '<h2>Strecha so sieťkou</h2>'); { const i = s.indexOf('<ol class="steps"', s.indexOf('id="roof"')), k = s.indexOf('>', i) + 1, j = s.indexOf('</ol>', i); over(i > 0 && j > i, 'postup strechy'); const L = [['Postav dve áčka', 'na okraje člna, jedno pri zrkadle, druhé pred háčikom.'], ['Polož na ne hrebeň', 'z dvoch rúrok Ø 40 × 2 mm, spolu 3,4 m. V strede ich spája vsunutý kus menšej rúrky so závlačkou.'], ['Prehoď strešnú plachtu', 'od zrkadla dopredu, laty idú naprieč člnom.'], ['Napni lano v PVC rúrkach', 'na spodnom okraji asi na 60 kg. Rúrky sa zoprú o seba a okraj je tuhý.'], ['Pritiahni okraj k člnu', 'šnúrou pri každej late. Laty sa ohnú do oblúka, na jeden koniec treba asi 7 kg. Potom zaves sieťku.']]; s = s.slice(0, k) + L.map(([a, b]) => `\n<li><span><b>${a}</b> ${b}</span></li>`).join('') + s.slice(j); }
vyrez2(' Ako bočnica funguje, vidno na stránke', '</a>.'); z('Naraz môže byť hore len jedno: plachta alebo strecha. Prestavbu robte', 'Strechu stavajte');
z('stožiar vysunutý na 3,2 m ako hrebeň', 'hrebeň, rúrka Ø 40, 3,4 m'); z("Plachta položená na dĺžku ako oblúková strecha, bočný pohľad", 'Oblúková strecha so sieťkou, bočný pohľad'); z("tx(X(70),Y(1530),'stožiar')", "tx(X(70),Y(1530),'hrebeň')"); z('napnutá PVC bočnica', 'napnutá PVC rúrka');
vyrez2('o+=`<circle cx="${X(2800)}" cy="${Y(0)}" r="7" style="fill:#fff;stroke:#222"/>`+tx(', "X(300)", 'o+=tx(X(300)'); z("tx(X(2570),Y(-420),'stožiar','m')+ln([X(2790),Y(-40)],[X(2640),Y(-330)],'h')", "tx(X(2560),Y(-420),'priečny trám','m')");
z('priečny trám a pätka stožiara', 'priečny trám'); z('Tabuľa s priečkami, zrkadlom a bočnou doskou', 'Tabuľa s priečkami a zrkadlom'); z('zrkadlo, priečky, bočná doska', 'zrkadlo, priečky, zdvojenie pod motor');
z(', čln s nákladom do 1 000 kg a plachty do 12 m².', ' a čln s nákladom do 1 000 kg.'); z(' Limit pre plachty som jednoznačne nenašiel, preto sú pod 10 m². Pred cestou si to over.', ' Pred cestou si to over.'); z('Tu skúšajte plachtu. Motor nechajte', 'Na šírke vie vietor zdvihnúť vlny, držte sa pri brehu. Motor nechajte'); z('prenáška a prvé vytiahnutie plachty', 'prenáška a prvá noc pod strechou'); z('a plachty 150 až 300 €', 'a strešná plachta s latami a hrebeňom 40 až 90 €');
z('["Plachta s latami, PVC bočnicami a stožiarom","na stránke Plachty","strecha aj pohon"]', '["Nepremokavá plachtovina","asi 3,4 × 2 m","strecha, so sťahovacími okami"],["Ohybné laty","6 × 1,95 m","oblúky strechy"],["PVC rúrka Ø 40 a lano","2 × 3,2 m","tuhý spodný okraj strechy"],["Hliníková rúrka Ø 40 × 2","2 × 1,7 m","hrebeň strechy"]');
z("['strecha a kanistre',20],['plachty',20]", "['strecha so sieťkou a kanistre',28]");
// výbava do búrky, dôvody sú v plan/extremy.md
z('maj na zápästí šnúrku, ktorá motor vypne. Ak ju motor nemá, dorob ju.</p>', `maj na zápästí šnúrku, ktorá motor vypne. Ak ju motor nemá, dorob ju.</p><p><b>Vaňa okolo výrezu.</b> Pred výrez prilep na zadnú komoru nízku ohrádku z 12 mm preglejky: predok 460 × 215 mm, dva boky 300 × 215 mm, spoje ako všade inde. Vlna, ktorá vojde výrezom, ostane vo vani a vytečie späť. Dolu do zrkadla navŕtaj dva odtoky Ø 25 mm a okraje natri epoxidom. Vaňa musí byť pevná a tesná, plachta na to nestačí. <b>Dĺžku 300 mm si najprv vyskúšaj s motorom:</b> musí sa dať sklopiť a kormidlovať.</p>`);
z('<section><h2>Postup stavby</h2>', `<section><h2>Do búrky</h2><p>V simulácii čln najčastejšie potopila vlna zozadu, ktorá vošla cez výrez pre motor. S touto výbavou prežil najhoršie počasie na každom úseku rieky. Je to výpočet, nie skúška.</p><ul>
<li><b>Vaňa okolo motora</b> je popísaná pri motore. Je najdôležitejšia.</li>
<li><b>Búrková plachta</b> z PVC plachtoviny asi 4,2 × 1,9 m. Napni ju nízko ponad celý čln cez priečny trám a dve ohnuté laty a pritiahni gumou pod okrajovú latu. Pre každého nechaj otvor s rukávom, ktorý si stiahne okolo pása. Musí sa dať odhodiť jedným ťahom, aby pod ňou nikto neuviazol.</li>
<li><b>Vlečná kotva</b> na prove: plátenný lievik s priemerom asi 60 cm na 25 m lane. Drží čln nosom do vĺn, aj keď už nevládzete pádlovať.</li>
<li><b>Ručná pumpa</b> pod plachtu, k tomu dve priviazané vedrá.</li></ul>
<p><b>Ako sa správať.</b> Pri prvom hromobití alebo vetre nad 40 km/h choď na breh. Ak to už nestihneš: strechu dolu, vesty zapnúť, plachtu napnúť, sadnúť si na dno, náklad nízko a priviazať. Provu drž do vĺn. Nikdy sa neotáčaj zadkom ani bokom. V silnom vetre pádlami proti nemu nepôjdete, čln bude cúvať asi 5 až 7 km/h, preto treba miesto za sebou.</p><p><b>Na more pri Suline v búrke nechoď.</b> Na to tento čln nie je a výpočet tam neplatí.</p></section>

<section><h2>Postup stavby</h2>`);
z('zadnú priečku, lavice s penou a zdvojenie zrkadla.', 'zadnú priečku, lavice s penou, zdvojenie zrkadla a po zatvorení zadnej komory vaňu okolo výrezu.');
z('hrebeňom 40 až 90 €.', 'hrebeňom 40 až 90 €. Výbava do búrky (plachta, vlečná kotva, pumpa) je ďalších 75 až 155 €.');
z('zrkadlo, priečky, zdvojenie pod motor', 'zrkadlo, priečky, zdvojenie a vaňa pod motor');
const zvysok = s.replace(/const G=\{.*?\};/s, '').match(/plachtíme|plachtu\b|plachty\b|stožiar|bočná doska|bočnej dosk/gi) || [];
const r = (n, x, y, t) => `<tr><td>${n}</td><td>${x}</td><td>${y}</td><td>${t}</td></tr>`, sek = s.lastIndexOf('<section', s.indexOf('Bočný pohľad')); over(sek > 0, 'miesto na prehľad zmien');
s = s.slice(0, sek) + `<section><h2>Čo je nové oproti prvej verzii</h2><div class="wide"><table style="min-width:640px"><thead><tr><th>Diel</th><th>Verzia 1</th><th>Verzia 2</th><th>Prečo</th></tr></thead><tbody>
${r('Laty dna', '45 × 20 mm', '45 × 40 mm', `Namáhanie pri polmetrovej vlne klesne z ${pev(P0, .5)} % na ${pev(B, .5)} % dovoleného.`)}
${r('Boky', '439 mm v strede', `${Math.round(at(V.S, 1370, 2))} mm v strede`, `O 5 cm viac nad vodou, pri prove o 2 cm. Voda sa cez bok preleje až pri náklone ${zal[1]}°, predtým pri 28°.`)}
${r('Zrkadlo', '1 200 / 860 × 391', `${sk(zs)} / 860 × ${zv}, výrez 420 × ${hv}`, 'Bok je vyšší, no motor ostáva v pôvodnej výške.')}
${r('Doska do výrezu', 'nebola', '12 mm, asi 480 × 100', 'Odnímateľná, z odrezku tabule 6. Keď motor nie je nasadený, zastaví vlnu zozadu. Pri polmetrových vlnách ňou podľa výpočtu nevojde nič, bez nej pár litrov.')}
${r('Plachta a stožiar', '6,1 m², stožiar, bočná doska', 'vynechané', 'Na Váhu by čln takmer nezrýchlili a pridali by riziko prevrátenia. Strecha so sieťkou ostáva.')}
${r('Vaňa okolo motora', 'nebola', '12 mm, 460 × 300 × 215', 'Vlna zozadu cez výrez vojde len do vane a vytečie von. V búrke je to najdôležitejšia zmena.')}
${r('Predná priečka', '906 / 456 × 452', `${ps} / 456 × ${ph}`, 'Nadväzuje na vyšší bok.')}
${r('Preglejka na dno', '9 mm', '9 mm, aspoň 5 vrstiev', 'Trojvrstvová by medzi latami podľa výpočtu nestačila.')}
${r('Prázdny trup', '110 kg', trup + ' kg', 'Hrubšie laty a vyššie boky.')}
</tbody></table></div><p>Dno, lavice, sedadlo zadáka a zadná priečka sú bez zmeny. Preglejky treba stále šesť tabúľ, z dvanásťmilimetrovej ostane asi polovica voľná.</p><p><b>Kam si sadnúť vo dvojici.</b> Jeden dozadu a druhý celkom dopredu. Keď sedíte zadák a stred, zadok klesne a zrkadlo je len asi 24 cm nad vodou. Keď jazdíš sám, sadni si do stredu, čln pôjde rovnejšie aj rýchlejšie.</p><p><b>Kanistre o 10 cm ďalej som nechal len ako možnosť.</b> Náklon s dvoma ľuďmi na boku by klesol asi o 1,5°. Čln by však bol s kanistrami široký 2,35 m a pevnejšie držiaky by pridali asi 5 kg.</p><p><b>Percentá sú prísny odhad.</b> Tlak vlny na dno a pevnosť dreva nie sú zmerané. Pred lepením zaťaž kúsok dna s latou a zmeraj priehyb.</p></section>\n` + s.slice(sek);
fs.writeFileSync(path.join(root, 'plan', 'cln-v2.html'), s);
console.log(JSON.stringify({ trup, m: V.m, ponor: V.wl, bok: V.fb, loa: r1(loa), sir: r1(sir), zaliatie: zal, vysky: vys.map(r1), dlzky: dlz, zrkadlo: [zs, zv, hv], priecka: [ps, ph], hrot, laty: [pev(P0, .5), pev(B, .5)], zvysok }));
