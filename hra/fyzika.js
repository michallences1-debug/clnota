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
const DEF = { ludia: 3, naklad: 124, kanistre: true, plachta: 0, lano: 1, bok: 0, sirka: 0, vyska: 0, kanVon: 0, stoziar: 0, motor: false };
const TRUP = 110, CLOVEK = 90;
// plachta 2 = celá 6,1 m², 1 = zmenšená 3,7 m²; ťažisko plochy podľa plánu
const PLACHTA = [null, { S: 3.7, z: 2.3, ar: 1.05 }, { S: 6.1, z: 2.96, ar: 1.8 }];

function at(P, x, i) { for (let k = 1; k < P.length; k++) if (x <= P[k][0]) { const a = P[k - 1], b = P[k]; return a[i] + (b[i] - a[i]) * (x - a[0]) / (b[0] - a[0]); } return P[P.length - 1][i]; }

function cln(G, vstup) {
  const n = { ...DEF, ...vstup }, m = TRUP + n.ludia * CLOVEK + n.naklad;
  // ťažisko: trup, sediaci ľudia, náklad (výška doladená podľa tabuľky stability v pláne)
  const KG = (TRUP * .24 + n.ludia * CLOVEK * .56 + n.naklad * .41) / m;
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
    return { zw, M: m * g * (my / v - KG * s), fb }; // kladný moment vracia čln späť
  }
  const krivka = []; for (let d = 0; d <= 40; d++) krivka.push(poloha(d * RAD));
  const o = { ...n, m, KG, krivka, ponor: krivka[0].zw, volny: krivka[0].fb };
  o.moment = phi => { const d = Math.min(39.99, Math.abs(phi) / RAD), i = Math.floor(d), a = krivka[i].M, b = krivka[i + 1].M; return Math.sign(phi) * (a + (b - a) * (d - i)); };
  o.zaliatie = (vlna = 0) => { for (let i = 1; i <= 40; i++) if (krivka[i].fb < vlna / 2) { const a = krivka[i - 1].fb - vlna / 2, b = krivka[i].fb - vlna / 2; return a <= 0 ? 0 : i - 1 + a / (a - b); } return 40; };
  o.vydrzi = vlna => { const z = o.zaliatie(vlna); let M = 0; for (let d = 0; d <= z; d += .5) M = Math.max(M, o.moment(d * RAD)); return M; };
  o.naklon = M => { const z = 40; for (let d = 0; d < z; d += .1) if (o.moment(d * RAD) >= M) return d; return 90; };
  // odpor vo vode: trenie a vlny, ktoré prudko rastú pri rýchlosti trupu
  const Lw = 4.2, wet = 16 * Math.pow(m / 504, .6), wav = m * g * .035;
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
  const V = Math.hypot(wx, wy), r = { X: 0, Y: 0, naklon: 0, rahno: 0, plachta: 0 }; if (V < .05) return r;
  const v1 = V * VYS(.8), q = .5 * AIR * v1 * v1, bokA = 4.7 * Math.max(.1, b.volny) + b.ludia * .42 + (b.kanistre ? .25 : 0), celA = .55 + b.ludia * .12;
  r.X = q * celA * Math.abs(wx / V) * (wx / V); r.Y = q * bokA * Math.abs(wy / V) * (wy / V); r.naklon = r.Y * .55;
  const p = PLACHTA[b.plachta]; if (p && b.lano > 0) {
    const beta = Math.acos(clamp(-wx / V, -1, 1)), side = Math.sign(wy) || 1, vs = V * VYS(p.z + b.stoziar), qs = .5 * AIR * vs * vs * p.S; let best = null;
    for (let d = 5; d <= 90; d += 5) { const a = beta - d * RAD; if (a < 0) break; const [cl, cd] = profil(Math.min(a, Math.PI / 2), p.ar), fx = cl * Math.sin(beta) - cd * Math.cos(beta), fy = cl * Math.cos(beta) + cd * Math.sin(beta); if (!best || fx > best[0]) best = [fx, fy, d]; }
    if (best && best[0] > 0) { const F = b.lano; r.X += qs * best[0] * F; const y = qs * best[1] * F * side; r.Y += y; r.naklon += y * (p.z + b.stoziar + .25); r.rahno = best[2] * RAD * side; r.plachta = qs * Math.hypot(best[0], best[1]) * F; }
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
// prudX, prudZ, vietorX, vietorZ vo svetových m/s; vietor je vo výške 10 m a smeruje, kam fúka.
// Zrážky, vlny, nárazy vetra a zaliatie rieši volajúci. Vráti rýchlosť voči brehu a sily vetra.
const KROK = 1 / 60;
function krokClna(B, S, vstup, dt) {
  const v = { tah: 0, otoc: 0, bok: 0, prudX: 0, prudZ: 0, vietorX: 0, vietorZ: 0, ...vstup }, m = B.m, n = Math.max(1, Math.ceil(dt / KROK - 1e-6)), h = dt / n;
  const tah = clamp(v.tah, -.6, 1), otoc = clamp(v.otoc, -1, 1); let vx = 0, vz = 0, w = null;
  for (let i = 0; i < n; i++) {
    const c = Math.cos(S.a), k = Math.sin(S.a); vx = S.u * c + S.s * k + v.prudX; vz = -S.u * k + S.s * c + v.prudZ;
    const ax = v.vietorX - vx, az = v.vietorZ - vz; w = vietorNaCln(B, ax * c - az * k, ax * k + az * c); // zdanlivý vietor v osiach člna
    S.u += (B.tah * tah + w.X - B.odpor(S.u)) / (m * 1.05) * h; S.s += (w.Y + bocny(B, S.u, S.s)) / (m * 1.6) * h;
    S.w += (otoc * (.32 + .07 * Math.abs(S.u)) - S.w) * 1.4 * h; S.a += S.w * h;
    const M = w.naklon + B.ludia * CLOVEK * g * v.bok * Math.cos(S.r) + m * S.w * S.u * .3; S.rw += (M - B.moment(S.r) - 260 * S.rw) / (m * .3) * h; S.r += S.rw * h;
    S.x += vx * h; S.z += vz * h;
  }
  return { vx, vz, vietor: w };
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
root.FYZ = { g, RHO, AIR, RAD, Q0, CLOVEK, TRUP, PLACHTA, DEF, VYS, clamp, rieka, vlny, cln, vietorNaCln, bocny, krokClna, skuska, hranica };
})(typeof window === 'undefined' ? globalThis : window);
