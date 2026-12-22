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

// spoločný krok pohybu člna
const plav = (B, vstup, t, dt = 1 / 60, S = {}) => { S = { x: 0, z: 0, a: 0, u: 0, s: 0, w: 0, r: 0, rw: 0, ...S }; let v; for (let i = 0; i < Math.round(t / dt); i++) v = F.krokClna(B, S, vstup, dt); return { ...S, ...v }; };
{
  const B = F.cln(G, {}), P = F.cln(G, { plachta: 2 }), blizko = (a, b, e) => Math.abs(a - b) <= e;
  let p = plav(B, { tah: 1 }, 120); over(blizko(p.u, B.maxRychlost(B.tah), .02) && blizko(p.z, 0, 1e-9), `pádlovanie ide rovno a ustáli sa na ${(p.u * 3.6).toFixed(1)} km/h`);
  p = plav(B, { prudX: .6, prudZ: -.2 }, 120); over(blizko(p.x, 72, 2) && blizko(p.z, -24, 1), 'bez pádlovania čln unáša prúd');
  p = plav(B, { tah: 1, otoc: 1 }, 3); over(p.a > 0 && p.z < 0, 'kladné otočenie točí vľavo, na sever');
  p = plav(P, { vietorZ: 5 }, 30); const q = plav(P, { vietorZ: -5 }, 30); over(p.u > .3 && p.r > 0 && blizko(p.r, -q.r, 1e-9) && blizko(p.u, q.u, 1e-9), `plachta ťahá z oboch strán rovnako, ${(p.u * 3.6).toFixed(1)} km/h`);
  { const V = { vietorZ: 5 }, r = (b, pohon) => plav(b, { ...V, pohon }, 90).u * 3.6, m = r(B, { motor: 1 }), s = r(P, {}), ms = r(P, { motor: 1 }), msp = r(P, { motor: 1, padla: 1, padluju: 1 }), sp = r(P, { padla: 1, padluju: 2 });
    over(ms > m && ms > s && msp >= ms && sp > s, `pohony sa sčítajú: motor ${m.toFixed(1)}, plachta ${s.toFixed(1)}, motor s plachtou ${ms.toFixed(1)}, aj s pádlom ${msp.toFixed(1)}, plachta s dvoma pádlami ${sp.toFixed(1)} km/h`); }
  p = plav(B, { bok: .3 }, 20); over(blizko(B.moment(p.r), 3 * 90 * 9.81 * .3 * Math.cos(p.r), 5), `náklon posádky sa ustáli na ${(p.r / F.RAD).toFixed(1)}°`);
  const a = plav(P, { tah: .5, otoc: .2, vietorX: 3, vietorZ: 4, prudX: .5 }, 20), b = plav(P, { tah: .5, otoc: .2, vietorX: 3, vietorZ: 4, prudX: .5 }, 20, 1 / 120); over(Math.hypot(a.x - b.x, a.z - b.z) < .3, 'výsledok nezávisí od počtu snímok za sekundu');
}

// vlny, voda v člne a pevnosť
{
  const mk = o => { const c = {}; return kg => { const i = Math.min(14, Math.round(kg / 30)); return c[i] ??= F.cln(G, { ...o, voda: i * 30 }); }; }, uhol = Math.PI * .75;
  const pokoj = F.plavba(mk({}), { vietor: 3, naraz: .4, H: .04, T: 1, uhol, trvanie: 120 }), burka = F.plavba(mk({ plachta: 2 }), { vietor: 16, naraz: .5, H: 1, T: 3.6, uhol, trvanie: 120, tah: 0 });
  over(!pokoj.koniec && pokoj.voda < 1 && pokoj.naklon < 6, `pokojný deň: náklon ${pokoj.naklon.toFixed(0)}°, voda ${pokoj.voda.toFixed(0)} l`); over(!!burka.koniec, `búrka s celou plachtou: ${burka.koniec}`);
  const p1 = F.pevnost(F.cln(G, {}), .5, 1, 0), p2 = F.pevnost(F.cln(G, { vystuha: .04 }), .5, 1, 0), p3 = F.pevnost(F.cln(G, { vystuha: .045, vystSirka: .02 }), .5, 1, 0), p4 = F.pevnost(F.cln(G, { vrstvy: 3 }), .5, 1, 0);
  over(Math.abs(F.cln(G, { vystuha: .045, vystSirka: .02 }).trup - 110) < .01 && p3.vystuhy < p1.vystuhy * .65, `tie isté laty na výšku: ${(p1.vystuhy * 100).toFixed(0)} % -> ${(p3.vystuhy * 100).toFixed(0)} %`); over(Math.abs(p4.dno / p1.dno - 9 / 2.8846) < .01, 'trojvrstvová preglejka nesie naprieč asi 3-krát menej než päťvrstvová');
  over(p2.vystuhy < p1.vystuhy * .5, `vyššie výstuhy dna pomáhajú: ${(p1.vystuhy * 100).toFixed(0)} % -> ${(p2.vystuhy * 100).toFixed(0)} %`);
  over(F.cln(G, { voda: 120 }).moment(.2) < F.cln(G, {}).moment(.2), 'voda v člne zhoršuje stabilitu');
}

// presnejšia fyzika: sklon, odpor, motor, kývanie
{
  const B = F.cln(G, {}), sam = F.cln(G, { ludia: 1 }), zs = F.cln(G, { ludia: 2, miesta: [.32, 1.75] }), zh = F.cln(G, { ludia: 2 });
  over(Math.abs(-B.sklon - G.trim) < .001, `pozdĺžny sklon ${(-B.sklon / F.RAD).toFixed(2)}° sedí s plánom ${(G.trim / F.RAD).toFixed(2)}°`);
  over(sam.sklon < B.sklon - .02 && zs.zrkadlo < zh.zrkadlo - .03, `dvaja vzadu: zrkadlo ${(zs.zrkadlo * 100).toFixed(0)} cm nad vodou, vpredu a vzadu ${(zh.zrkadlo * 100).toFixed(0)} cm`);
  const v = u => .075 / (Math.log10(u * 4.2 / 1.14e-6) - 2) ** 2, tren = .5 * 1000 * 4 * B.zmoceny * v(2); over(B.odpor(2) > tren && B.odpor(2) < 5 * tren && B.odpor(2, .7) > B.odpor(2), `odpor pri 2 m/s ${B.odpor(2).toFixed(0)} N, z toho hladké trenie ${tren.toFixed(0)} N; v plytkej vode viac`);
  let u = 0; for (let i = 0; i < 400; i++) u += (F.tahMotora(u) - B.odpor(u)) * .0005; over(F.tahMotora(0) >= 550 && F.tahMotora(0) <= 610 && F.tahMotora(u) * u < 3700 * .6, `motor: ${F.tahMotora(0)} N na mieste, pri ${(u * 3.6).toFixed(1)} km/h ${F.tahMotora(u).toFixed(0)} N, užitočný výkon ${(F.tahMotora(u) * u).toFixed(0)} W`);
  const S = { x: 0, z: 0, a: 0, u: 0, s: 0, w: 0, r: .15, rw: 0 }; let t0 = 0, per = 0; for (let i = 1; i < 600; i++) { const p = S.r; F.krokClna(B, S, {}, 1 / 120); if (p > 0 && S.r <= 0) { per = i / 120 * 4; break; } } over(per > 1 && per < 2.6, `perióda kývania asi ${per.toFixed(1)} s`);
  const kk = o => { const c = {}; return q => { const i = Math.min(14, Math.round(q / 30)); return c[i] ??= F.cln(G, { ...o, voda: i * 30 }); }; }, vz = o => [0, 1, 2].reduce((s, semeno) => s + F.plavba(kk(o), { vietor: 8, naraz: .45, H: .5, T: 2.6, uhol: 0, tah: 1, trvanie: 90, semeno }).voda, 0); const a = vz({}), b = vz({ zadHrana: .47 }); over(b < a, `vlna zozadu: cez výrez pri motore ${(a / 3).toFixed(1)} l, so zakrytým ${(b / 3).toFixed(1)} l`);
}

// stáčanie: čln treba kormidlovať ako na vode
{
  const B = F.cln(G, {}), P = F.cln(G, { plachta: 2 }), R = F.cln(G, { plachta: 1 }), st = (b, v, t, S, dt) => plav(b, { stacanie: true, ...v }, t, dt, S), st2 = r => r.a / F.RAD, pad = (F0, bok) => [{ F: F0, bok }];
  const l = st(B, { pohon: { padla: 1, padluju: 1 }, padlaSily: pad(27, -1) }, 20), p = st(B, { pohon: { padla: 1, padluju: 1 }, padlaSily: pad(27, 1) }, 20); over(st2(l) < -5 && Math.abs(l.a + p.a) < 1e-9, `jeden pádlujúci vľavo stočí čln vpravo o ${(-st2(l)).toFixed(0)}° za 20 s`);
  const dva = st(B, { pohon: { padla: 1, padluju: 2 }, padlaSily: [...pad(27, -1), ...pad(27, 1)] }, 60); over(Math.abs(dva.a) < 1e-9, 'dvaja oproti sebe idú rovno');
  for (const [n, v] of [['na pádlach', { tah: 1 }], ['na motore', { pohon: { motor: 1 } }]]) { const k = st(B, { otoc: 1, ...v }, 40), pol = Math.hypot(k.u, k.s) / k.w; over(pol > 5 && pol < 20, `plné kormidlo ${n}: ${(k.w / F.RAD).toFixed(0)}°/s, kruh s polomerom ${pol.toFixed(0)} m`); }
  const b = st(B, { tah: 1, vietorZ: 11 }, 15), bz = st(B, { tah: 1, vietorZ: -11 }, 15); over(b.a > .03 && Math.abs(b.a + bz.a) < 1e-9, `bočný vietor 40 km/h stáča plávajúci čln proti vetru, ${st2(b).toFixed(0)}° za 15 s`);
  const a = st(P, { vietorZ: 5, vietorX: 1, otoc: -.2 }, 15), c = st(P, { vietorZ: 5, vietorX: 1, otoc: -.2 }, 15, {}, 1 / 240); over(Math.abs(a.a - c.a) < .02, 'stáčanie nezávisí od počtu snímok');
  const drz = (q, kmh) => { const S = { x: 0, z: 0, a: 0, u: 0, s: 0, w: 0, r: 0, rw: 0 }; let mx = 0; for (let i = 0; i < 60 * 60; i++) { const o = Math.max(-1, Math.min(1, -S.a * 3 - S.w * 4)); F.krokClna(q, S, { stacanie: true, vietorZ: kmh / 3.6, otoc: o }, 1 / 60); if (i > 1800) mx = Math.max(mx, Math.abs(o)); } return { mx, a: Math.abs(S.a) / F.RAD, u: S.u * 3.6 }; };
  const d15 = drz(P, 15), d22 = drz(R, 22); over(d15.mx < .9 && d22.mx < .9, `kormidlo na udržanie kurzu: celá plachta 15 km/h ${(d15.mx * 100).toFixed(0)} %, zmenšená 22 km/h ${(d22.mx * 100).toFixed(0)} %`);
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
{ const { execFileSync } = require('child_process'), pred = read('hra/vyprava.js'); let po = ''; try { execFileSync(process.execPath, [path.join(__dirname, 'zabal.js')], { stdio: 'pipe' }); po = read('hra/vyprava.js'); } catch (e) { console.log(String(e.stderr || e).slice(0, 400)); } over(po === pred, 'čln a zvuk sú zabalené z aktuálneho zdroja'); }
over(/OpenStreetMap contributors/.test(html), 'zdroj mapy je uvedený');
over(!/^(<{7}|>{7}) /m.test(html + read('hra/fyzika.js') + read('README.md')), 'nezostali značky konfliktu');
console.log(chyby ? `\nNeprešlo: ${chyby}` : '\nVšetko prešlo.'); process.exit(chyby ? 1 : 0);
