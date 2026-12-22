// Výpočty rieky, vetra a člna. Bez grafiky, dá sa použiť aj v Node alebo prepísať do enginu.
// Jednotky: metre, sekundy, newtony, kilogramy, radiány. V člne: x od zrkadla k prove, y na bok, z hore od dna.
(function (root) {
const g = 9.81, RHO = 1000, AIR = 1.225, RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ================= RIEKA
// Prúd z prietoku: v každom reze sa prietok rozdelí podľa hĺbky, v = k · d^(2/3) (Manningov vzťah).
// Hladina stúpa tak, aby korytom pretieklo zadané množstvo. Základ je Q0 pri hladine Y = 0.
const Q0 = 150;
function rieka(os, dno, krok = 25) {
  const DY = 2, rez = os.map((p, i) => {
    const a = os[Math.max(0, i - 2)], b = os[Math.min(os.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], zs = [];
    for (const s of [1, -1]) for (let q = s > 0 ? 0 : DY; q < 160; q += DY) { const z = dno(p[0] - t[1] * q * s, p[1] + t[0] * q * s); if (z > 2.6) break; zs.push(z); }
    return zs;
  });
  const K = (zs, eta) => { let k = 0; for (const z of zs) if (eta > z) k += Math.pow(eta - z, 5 / 3) * DY; return k; };
  const mean = eta => rez.reduce((s, r) => s + K(r, eta), 0) / rez.length, K0 = mean(0);
  const o = { Q: 0, hladina: 0, k: [], krok };
  o.nastav = Q => {
    let lo = -3.5, hi = 2.6; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; mean(m) < K0 * Q / Q0 ? lo = m : hi = m; }
    o.Q = Q; o.hladina = (lo + hi) / 2;
    const k = rez.map(r => Q / Math.max(1, K(r, o.hladina)));
    o.k = k.map((_, i) => { let s = 0, n = 0; for (let j = -2; j <= 2; j++) if (k[i + j] !== undefined) { s += k[i + j]; n++; } return s / n; });
    o.stred = rez.map((r, i) => o.k[i] * Math.pow(Math.max(0, o.hladina - r[0]), 2 / 3)); // rýchlosť v osi
    o.priemer = o.stred.reduce((a, b) => a + b, 0) / o.stred.length; o.max = Math.max(...o.stred);
    return o;
  };
  o.rychlost = (km, z) => { const u = clamp(km * 1000 / krok, 0, o.k.length - 1), i = Math.min(o.k.length - 2, Math.floor(u)), k = o.k[i] + (o.k[i + 1] - o.k[i]) * (u - i); return k * Math.pow(Math.max(0, o.hladina - z), 2 / 3); };
  return o.nastav(Q0);
}
// Vlny od vetra na dĺžke rozbehu F (vzťahy SMB pre hlbokú vodu)
const vlny = (U, F) => U < .5 || F < 5 ? { H: 0, T: 1 } : { H: .0016 * Math.sqrt(g * F / (U * U)) * U * U / g, T: .2857 * Math.cbrt(g * F / (U * U)) * U / g };

// ================= ČLN
const DEF = { ludia: 3, naklad: 124, kanistre: true, plachta: 0, lano: 1, bok: 0, sirka: 0, vyska: 0, kanVon: 0, stoziar: 0, motor: false, voda: 0, vystuha: .02, strecha: false, dnoHr: .009, nakladZ: .41, trupKg: null, vystSirka: .045, konce: 8, vrstvy: 5 };
// hmotnosť trupu podľa úprav: preglejka asi 550 kg/m3, smrek 450 kg/m3, epoxid a spoje 20 % navyše
const vahaTrupu = n => n.trupKg ?? TRUP + 1.2 * (n.sirka * 4.3 * n.dnoHr * 550 + n.sirka * 2.2 * .009 * 550 + 2 * n.vyska * 4.7 * .006 * 550 + (n.dnoHr - .009) * 4.1 * 550 + (n.vystuha * n.vystSirka - .02 * .045) * 3 * 3.1 * 450);
const TRUP = 110, CLOVEK = 90;
// plachta 2 = celá 6,1 m², 1 = zmenšená 3,7 m²; ťažisko plochy podľa plánu
const PLACHTA = [null, { S: 3.7, z: 2.3, ar: 1.05 }, { S: 6.1, z: 2.96, ar: 1.8 }];

function at(P, x, i) { for (let k = 1; k < P.length; k++) if (x <= P[k][0]) { const a = P[k - 1], b = P[k]; return a[i] + (b[i] - a[i]) * (x - a[0]) / (b[0] - a[0]); } return P[P.length - 1][i]; }

function cln(G, vstup) {
  const n = { ...DEF, ...vstup }, trup = vahaTrupu(n), m = trup + n.ludia * CLOVEK + n.naklad + n.voda;
  // ťažisko: trup, sediaci ľudia, náklad (výška doladená podľa tabuľky stability v pláne)
  const KG = (trup * .24 + n.ludia * CLOVEK * .56 + n.naklad * n.nakladZ + n.voda * .12) / m;
  const DX = .1, st = [];
  for (let x = DX / 2; x < 4.6; x += DX) {
    const X = x * 1000, f = Math.min(1, (4.63 - x) / 1.2), bw = Math.max(.002, (X < 4340 ? at(G.C, X, 1) : 0) / 1000 + n.sirka / 2 * f), sw = at(G.S, X, 1) / 1000 + n.sirka / 2 * f, bz = (X < 4340 ? at(G.C, X, 2) : 140 + (X - 4340) * 1.53) / 1000, sz = at(G.S, X, 2) / 1000 + n.vyska;
    st.push({ dx: DX, sy: sw, sz, poly: [[-bw, bz], [bw, bz], [sw, sz], [-sw, sz]] });
  }
  const cans = []; if (n.kanistre) for (const s of [1, -1]) { const a = s * (.695 + n.kanVon + n.sirka / 2), b = s * (1.075 + n.kanVon + n.sirka / 2); cans.push({ dx: 1.12 * .77, poly: s > 0 ? [[a, .202], [b, .202], [b, .447], [a, .447]] : [[b, .202], [a, .202], [a, .447], [b, .447]] }); } // 80 l na bok
  // plocha a ťažisko pod vodou
  const cut = (P, c, s, zw) => { let A = 0, Y = 0, q = null, first = null; const add = p => { if (q) { const k = q[0] * p[1] - p[0] * q[1]; A += k; Y += (q[0] + p[0]) * k; } else first = p; q = p; };
    const R = P.map(([y, z]) => [y * c + z * s, -y * s + z * c]); for (let i = 0; i < 4; i++) { const a = R[i], b = R[(i + 1) % 4]; if (a[1] <= zw) add(a); if ((a[1] <= zw) !== (b[1] <= zw)) { const t = (zw - a[1]) / (b[1] - a[1]); add([a[0] + (b[0] - a[0]) * t, zw]); } } if (q) add(first); return [A / 2, Y / 6]; };
  const all = [...st, ...cans];
  function poloha(phi) { // rovnovážna hladina pri náklone, vracajúci moment a voľný bok
    const c = Math.cos(phi), s = Math.sin(phi), V = m / RHO; let lo = -1, hi = 1.5, v = 0, my = 0;
    for (let i = 0; i < 26; i++) { const z = (lo + hi) / 2; v = my = 0; for (const e of all) { const [a, y] = cut(e.poly, c, s, z); v += a * e.dx; my += y * e.dx; } v < V ? lo = z : hi = z; }
    const zw = (lo + hi) / 2; let fb = 9; for (const e of st) fb = Math.min(fb, -e.sy * s + e.sz * c - zw);
    // voda v kokpite sa preleje na nižší bok a ťahá čln ďalej
    const presun = n.voda > 1 ? Math.min(.33, .26 * Math.tan(Math.min(phi, 1.2)) / (n.voda / RHO)) : 0;
    return { zw, M: m * g * (my / v - KG * s) - n.voda * g * presun * c, fb }; // kladný moment vracia čln späť
  }
  const krivka = []; for (let d = 0; d <= 40; d++) krivka.push(poloha(d * RAD));
  const o = { ...n, m, trup, KG, krivka, ponor: krivka[0].zw, volny: krivka[0].fb };
  o.moment = phi => { const e = Math.abs(phi) / RAD, d = Math.min(39.99, e), i = Math.floor(d), a = krivka[i].M, b = krivka[i + 1].M; return Math.sign(phi) * (a + (b - a) * (d - i)) * (e > 40 ? Math.max(-.4, 1 - (e - 40) / 32) : 1); };
  o.zaliatie = (vlna = 0) => { for (let i = 1; i <= 40; i++) if (krivka[i].fb < vlna / 2) { const a = krivka[i - 1].fb - vlna / 2, b = krivka[i].fb - vlna / 2; return a <= 0 ? 0 : i - 1 + a / (a - b); } return 40; };
  o.vydrzi = vlna => { const z = o.zaliatie(vlna); let M = 0; for (let d = 0; d <= z; d += .5) M = Math.max(M, o.moment(d * RAD)); return M; };
  o.naklon = M => { const z = 40; for (let d = 0; d < z; d += .1) if (o.moment(d * RAD) >= M) return d; return 90; };
  // odpor vo vode: trenie a vlny, ktoré prudko rastú pri rýchlosti trupu
  const Lw = 4.2, wet = 16 * Math.pow(m / 504, .6) * (1 + n.sirka / 1.3), wav = m * g * .035;
  o.odpor = u => { const a = Math.abs(u); return Math.sign(u) * (wet * a * a + wav * Math.pow(a / Math.sqrt(g * Lw) / .4, 6)); };
  o.tah = n.motor ? 400 : 27 * n.ludia; // odhad: 27 N na človeka trvalo, motor pod 4 kW asi 400 N
  o.maxRychlost = F => { let a = 0, b = 6; for (let i = 0; i < 30; i++) { const q = (a + b) / 2; o.odpor(q) < F ? a = q : b = q; } return a; };
  return o;
}

// Plachta: súčiniteľ vztlaku a odporu podľa uhla nábehu, po odtrhnutí prúdenia len tlačí
function profil(a, ar) { const s = 22 * RAD, k = 2 * Math.PI * ar / (ar + 2); let cl, cd; if (a < s) { cl = k * a; cd = .06 + cl * cl / (Math.PI * ar * .85); } else { const t = Math.min(1, (a - s) / (12 * RAD)), c0 = k * s; cl = c0 * (1 - t) + 1.1 * Math.sin(2 * a) * t; cd = (.06 + c0 * c0 / (Math.PI * ar * .85)) * (1 - t) + 1.25 * Math.sin(a) ** 2 * t; } return [cl, cd]; }
// Sily vetra v osiach člna. wx, wy je zdanlivý vietor (kam fúka) vo výške 10 m nad vodou.
const VYS = z => Math.pow(clamp(z, .5, 20) / 10, .14);
function vietorNaCln(b, wx, wy) {
  const V = Math.hypot(wx, wy), r = { X: 0, Y: 0, naklon: 0, rahno: 0, plachta: 0, plX: 0, plY: 0 }; if (V < .05) return r;
  const v1 = V * VYS(.8), q = .5 * AIR * v1 * v1, bokA = 4.7 * Math.max(.1, b.volny) + b.ludia * .42 + (b.kanistre ? .25 : 0), celA = .55 + b.ludia * .12;
  r.X = q * celA * Math.abs(wx / V) * (wx / V); r.Y = q * bokA * Math.abs(wy / V) * (wy / V); r.naklon = r.Y * .55;
  if (b.strecha) { const y = q * 2.1 * Math.abs(wy / V) * (wy / V); r.Y += y; r.naklon += y * 1.4; r.X += q * .7 * Math.abs(wx / V) * (wx / V); } // plachta ako strecha chytá bočný vietor
  const p = PLACHTA[b.plachta]; if (p && b.lano > 0) {
    const beta = Math.acos(clamp(-wx / V, -1, 1)), side = Math.sign(wy) || 1, vs = V * VYS(p.z + b.stoziar), qs = .5 * AIR * vs * vs * p.S; let best = null;
    for (let d = 5; d <= 90; d += 5) { const a = beta - d * RAD; if (a < 0) break; const [cl, cd] = profil(Math.min(a, Math.PI / 2), p.ar), fx = cl * Math.sin(beta) - cd * Math.cos(beta), fy = cl * Math.cos(beta) + cd * Math.sin(beta); if (!best || fx > best[0]) best = [fx, fy, d]; }
    if (best && best[0] > 0) { const F = b.lano; r.plX = qs * best[0] * F; r.X += r.plX; const y = r.plY = qs * best[1] * F * side; r.Y += y; r.naklon += y * (p.z + b.stoziar + .25); r.rahno = best[2] * RAD * side; r.plachta = qs * Math.hypot(best[0], best[1]) * F; }
    else r.rahno = beta * side;
  }
  return r;
}
// Bočný odpor trupu a spustenej dosky
const bocny = (b, u, s) => -Math.sign(s) * (.5 * RHO * .95 * 4.3 * b.ponor * s * s) - (b.plachta ? .5 * RHO * .22 * 3.2 * Math.max(.3, Math.abs(u)) * s : 0) - 25 * s;

// Jeden krok pohybu člna. B je výsledok cln(), S = {x,z,a,u,s,w,r,rw} sa zmení priamo.
// a = 0 je +X, kladné natočenie na sever (-Z). u je rýchlosť dopredu a s na pravobok voči vode, w rýchlosť otáčania,
// r náklon (kladný na pravobok), rw jeho rýchlosť.
// vstup: tah -0,6 až 1, otoc -1 vpravo až 1 vľavo, bok posun posádky v m (kladný na pravobok),
// pohon {motor, padla, padluju} nahradí tah a dovolí motor, pádla aj plachtu naraz (plachta je v B.plachta).
// stacanie true zapne skutočné momenty od vetra, plachty, vody a pádel (padlaSily [{F, bok}]).
// prudX, prudZ, vietorX, vietorZ vo svetových m/s; vietor je vo výške 10 m a smeruje, kam fúka.
// Zrážky, vlny, nárazy vetra a zaliatie rieši volajúci. Vráti rýchlosť voči brehu a sily vetra.
// ================= STÁČANIE
// Moment okolo zvislej osi, kladný točí provu vľavo. x je od zrkadla, y na pravobok.
// Sila dopredu na pravom boku točí vľavo, sila na pravobok pred ťažiskom točí vpravo: N = X*y - Y*x.
const XT = 1.77, XTRUP = 2.2, XDOSKA = 1.98, XSTOZIAR = 2.8, RAMENO = .58, PADLO = .78; // m: ťažisko, stred boku pod vodou, bočná doska, stožiar, ťah plachty za stožiarom, list pádla od osi
const tlmenie = (B, u, w) => (120 + 4600 * B.ponor * Math.abs(u) + 4900 * B.ponor * Math.abs(w)) * w; // priečny odpor trupu pri otáčaní
// Najväčší moment kormidla, odhad: zadák oblúkovým záberom 110 N*m, pádlo vo vidlici ako kormidlo 60*u^2,
// motor vytočený o 35 stupňov na zrkadle. Doterajší jednoduchý model otáčal čln 2 až 3-krát rýchlejšie.
const silaKormidla = (u, motor = 0) => 110 + 60 * Math.min(9, u * u) + Math.abs(motor) * .574 * 1.87;
// vplyvy: vietor z vietorNaCln, padla [{F, bok}] s bokom -1 vľavo, 1 vpravo; otoc je kormidlo -1 až 1
function stacanie(B, S, { vietor = null, padla = [], otoc = 0, motor = 0 } = {}) {
  const v = vietor || { X: 0, Y: 0, plX: 0, plY: 0, rahno: 0 }, d = Math.abs(v.rahno), str = Math.sign(v.rahno), z = B.plachta ? PLACHTA[B.plachta].z + B.stoziar : 0;
  const xp = XSTOZIAR - RAMENO * Math.cos(d), yp = RAMENO * Math.sin(d) * str + z * Math.sin(S.r), tY = v.Y - v.plY, xs = (4.7 * B.volny * 2.35 + .42 * B.ludia * 1.69) / (4.7 * B.volny + .42 * B.ludia); // stred vetra na trup a posádku
  const doska = B.plachta ? -.5 * RHO * .22 * 3.2 * Math.max(.3, Math.abs(S.u)) * S.s : 0, trup = bocny(B, S.u, S.s) - doska, o = {};
  o.plachta = v.plX * yp - v.plY * (xp - XT); o.vietor = -tY * (xs - XT); o.padla = padla.reduce((n, p) => n + p.F * p.bok * PADLO, 0);
  o.voda = -trup * (XTRUP - XT) - doska * (XDOSKA - XT) + .35 * .55 * B.m * S.u * S.s; // posledný člen: pri šikmej plavbe sa trup stavia priečne
  const plne = silaKormidla(S.u, motor); o.kormidlo = clamp(otoc, -1, 1) * plne;
  o.spolu = o.plachta + o.vietor + o.padla + o.voda + o.kormidlo; o.potrebne = clamp(-(o.spolu - o.kormidlo) / plne, -9, 9); // kormidlo na udržanie kurzu, nad 1 čln neudržíš
  return o;
}

const KROK = 1 / 60;
// Motor, pádla a plachta naraz. motor -0,6 až 1, padla -0,6 až 1, padluju počet ľudí pri pádlach.
// Pádlujúci dá trvalo asi 27 N, najviac však 50 W, a nad 10 km/h už vodu nestíha: záber postupne mizne.
const tahPadla = u => Math.min(27, 50 / Math.max(.1, u)) * clamp((4 - u) / 1.2, 0, 1);
function tahSpolu(B, u, { motor = 0, padla = 0, padluju = B.ludia } = {}) { const p = clamp(padla, -.6, 1); return 400 * clamp(motor, -.6, 1) + p * padluju * (p > 0 ? tahPadla(Math.max(0, u)) : 27); }
function krokClna(B, S, vstup, dt) {
  const v = { tah: 0, otoc: 0, bok: 0, prudX: 0, prudZ: 0, vietorX: 0, vietorZ: 0, sklon: 0, ...vstup }, m = B.m, n = Math.max(1, Math.ceil(dt / KROK - 1e-6)), h = dt / n;
  const tah = clamp(v.tah, -.6, 1), otoc = clamp(v.otoc, -1, 1); let vx = 0, vz = 0, w = null;
  for (let i = 0; i < n; i++) {
    const c = Math.cos(S.a), k = Math.sin(S.a); vx = S.u * c + S.s * k + v.prudX; vz = -S.u * k + S.s * c + v.prudZ;
    const ax = v.vietorX - vx, az = v.vietorZ - vz; w = vietorNaCln(B, ax * c - az * k, ax * k + az * c); // zdanlivý vietor v osiach člna
    S.u += ((v.pohon ? tahSpolu(B, S.u, v.pohon) : B.tah * tah) + w.X - B.odpor(S.u)) / (m * 1.05) * h; S.s += (w.Y + bocny(B, S.u, S.s)) / (m * 1.6) * h;
    if (v.stacanie) { // skutočné momenty; padla je zoznam {F, bok}, inak sa posádka strieda na oboch bokoch
      const I = m * 1.18 * 1.18 * 1.7, N = stacanie(B, S, { vietor: w, padla: v.padlaSily || [], otoc, motor: v.pohon ? 400 * clamp(v.pohon.motor || 0, -.6, 1) : 0 }).spolu; S.w += N / I * h; S.w /= 1 + tlmenie(B, S.u, S.w) / (S.w || 1) / I * h;
    } else S.w += (otoc * (.32 + .07 * Math.abs(S.u)) - S.w) * 1.4 * h;
    S.a += S.w * h;
    const M = w.naklon + B.ludia * CLOVEK * g * v.bok * Math.cos(S.r) + m * S.w * S.u * .3; S.rw += (M - B.moment(S.r - v.sklon) - 260 * S.rw) / (m * .3) * h; S.r += S.rw * h;
    S.x += vx * h; S.z += vz * h;
  }
  return { vx, vz, vietor: w };
}

// ================= VLNY, VODA V ČLNE A PEVNOSŤ
// Nepravidelné vlny s významnou výškou H a periódou T zo smeru, kam idú (dx, dz).
function more(H, T, dx, dz) {
  const f = [.76, .91, 1.04, 1.2, 1.46], v = [.55, .95, 1, .7, .42], s = Math.sqrt(v.reduce((a, b) => a + b * b, 0) / 2), fi = [0, 2.1, 4.4, 1.2, 5.3], od = [.16, -.22, .04, .34, -.42];
  const z = H > .005 ? f.map((q, i) => { const w = 2 * Math.PI / T * q, k = w * w / g, c = Math.cos(od[i]), n = Math.sin(od[i]); return { a: H * v[i] / (4 * s), k, w, x: dx * c - dz * n, z: dx * n + dz * c, f: fi[i] }; }) : [];
  return { H, T, zlozky: z, vyska: (x, y, t) => { let e = 0; for (const c of z) e += c.a * Math.cos(c.k * (c.x * x + c.z * y) - c.w * t + c.f); return e; } };
}
// miesta na okraji člna, kde sa voda preleje najskôr: x od zrkadla, polovica šírky, výška boku
const OKRAJ = [[0, .60, .42], [1.5, .675, .433], [2.9, .62, .471], [4.4, .15, .566]], STRED = 2.15;
// Krok s vlnami. S má navyše h zdvih, p pozdĺžny sklon, voda kg v člne. vylievat je počet ľudí s vedrom.
function krokMore(cln, S, vstup, M, t, dt) {
  const B = cln(S.voda || 0), c = Math.cos(S.a), n = Math.sin(S.a), e = (l, b) => M.vyska(S.x + l * c + b * n, S.z - l * n + b * c, t);
  const pr = e(2, 0), za = e(-2, 0), st = e(0, 0), pb = e(0, .6), lb = e(0, -.6), k = q => 1 - Math.exp(-dt / q);
  S.h = (S.h || 0) + ((pr + za + st + pb + lb) / 5 - (S.h || 0)) * k(.14); S.p = (S.p || 0) + (Math.atan((pr - za) / 4) - (S.p || 0)) * k(.22);
  const v = krokClna(B, S, { ...vstup, sklon: Math.atan((lb - pb) / 1.2) }, dt); let fb = 9, q = 0;
  for (const [x, y, z] of OKRAJ) for (const s of [1, -1]) { const l = x - STRED, h = S.h + (z + (B.vyska || 0) - B.ponor) * Math.cos(S.r) - s * y * Math.sin(S.r) + l * Math.sin(S.p) - e(l, s * y); fb = Math.min(fb, h); if (h < 0) q += 1.7 * Math.pow(Math.min(.4, -h), 1.5) * (x === 4.4 ? .35 : .9); }
  S.voda = Math.max(0, (S.voda || 0) + (q * RHO - (vstup.vylievat || 0) * .9) * dt); S.fb = fb; return { ...v, fb, pritok: q * RHO, B };
}
// Namáhanie. Tlak na dno rastie s vlnami a rýchlosťou. Je to horná hranica: nezávislý odhad dáva 1,5 až 2-krát menej.
// konce: 8 = laty voľne podopreté pri laviciach (tak sú v pláne), 12 = dokonale votknuté.
// Dno sa medzi latami ohýba naprieč vláknam vonkajších vrstiev, nesú teda len vnútorné priečne vrstvy preglejky.
const napriec = v => { let i = 0, y = 0; for (let k = 0; k < v; k++) if (k % 2) { const s = k - (v - 1) / 2; i += 1 / 12 + s * s; y = Math.max(y, Math.abs(s) + .5); } return (i / y) / (v * v / 6); }; // podiel z plného prierezu
function pevnost(B, H, u, silaPlachty, neistota = 1) {
  const p = neistota * Math.max(RHO * g * B.ponor * 1.5, (2.4 * Math.pow(B.m, .33) + 20) * 500 * Math.min(.75, .10 + .52 * Math.sqrt(H)) * (1 + .06 * Math.abs(u)));
  const b = .25, t = B.dnoHr, L = 1.0, dno = p * b * b / 12 / (t * t / 6 * napriec(B.vrstvy)); // preglejka medzi výstuhami
  const h = B.vystuha, w = B.vystSirka, A1 = b * t, A2 = w * h, y = (A1 * t / 2 + A2 * (t + h / 2)) / (A1 + A2), I = A1 * (y - t / 2) ** 2 + b * t ** 3 / 12 + A2 * (t + h / 2 - y) ** 2 + w * h ** 3 / 12, vys = p * b * L * L / B.konce * (t + h - y) / I;
  const D = .06, d = .054, sto = B.plachta ? silaPlachty * (PLACHTA[B.plachta].z + B.stoziar - .45) / (Math.PI * (D ** 4 - d ** 4) / (32 * D)) : 0;
  return { tlak: p, dno: dno / 20e6, vystuhy: vys / 22e6, stoziar: sto / 200e6 }; // podiel z dovoleného, odhad: dyha v preglejke 20, smrek 22, hliník 6082 T6 200 MPa
}
// Skúška naslepo: čln drží smer, posádka vylieva. Vráti najhoršie hodnoty.
function plavba(cln, o) {
  const S = { x: 0, z: 0, a: 0, u: 0, s: 0, w: 0, r: 0, rw: 0, voda: 0 }, V = o.vietor, M = more(o.H, o.T, Math.cos(o.uhol), Math.sin(o.uhol)), dt = 1 / 40, r = { naklon: 0, voda: 0, fb: 9, sila: 0, u: 0, cas: 0, koniec: '' };
  for (let t = 0; t < o.trvanie; t += dt) {
    const G = V * (1 + o.naraz * Math.pow(Math.max(0, .5 + .5 * (.55 * Math.sin(t * .47) + .3 * Math.sin(t * 1.13 + 1) + .15 * Math.sin(t * 2.3 + 2))), 1.6)), ot = clamp(-S.a * 2 - S.w * 1.5, -1, 1);
    const k = krokMore(cln, S, { tah: o.tah ?? 1, otoc: ot, vietorX: G * Math.cos(o.uhol), vietorZ: G * Math.sin(o.uhol), vylievat: S.voda > 12 ? 1 : 0 }, M, t, dt);
    r.naklon = Math.max(r.naklon, Math.abs(S.r) / RAD); r.voda = Math.max(r.voda, S.voda); r.fb = Math.min(r.fb, k.fb); r.sila = Math.max(r.sila, k.vietor.plachta); r.u = Math.max(r.u, Math.abs(S.u)); r.cas = t;
    if (Math.abs(S.r) > 65 * RAD) { r.koniec = 'prevrátený'; break; } if (S.voda > 420) { r.koniec = 'zaplavený'; break; }
  }
  return { ...r, ...pevnost(cln(0), o.H, r.u, r.sila) };
}

// Vyhodnotenie: najhorší náklon v náraze zo všetkých smerov, pri ustálenej plavbe
function skuska(b, U, naraz, vlna) {
  const V = U * (1 + naraz), crew = b.ludia * CLOVEK * g * b.bok; let M = 0, smer = 0;
  for (let a = 0; a <= 180; a += 10) { const w = vietorNaCln(b, -V * Math.cos(a * RAD), V * Math.sin(a * RAD)); if (w.naklon > M) { M = w.naklon; smer = a; } }
  M += crew; const naklon = b.naklon(M), zal = b.zaliatie(vlna), max = b.vydrzi(vlna);
  return { M, naklon, zal, max, smer, vyuzitie: M / max };
}
function hranica(b, naraz, vlnaZ, uhol) { // vietor (m/s), pri ktorom náraz dosiahne uhol, alebo čln naberie vodu
  let a = 0, c = 40; for (let i = 0; i < 24; i++) { const U = (a + c) / 2, s = skuska(b, U, naraz, vlnaZ(U)), zle = uhol == null ? s.vyuzitie >= 1 : s.naklon >= uhol || s.vyuzitie >= 1; zle ? c = U : a = U; } return a;
}
root.FYZ = { g, RHO, AIR, RAD, Q0, CLOVEK, TRUP, PLACHTA, DEF, VYS, clamp, rieka, vlny, cln, vietorNaCln, bocny, stacanie, silaKormidla, tahSpolu, krokClna, more, krokMore, pevnost, plavba, skuska, hranica };
})(typeof window === 'undefined' ? globalThis : window);
