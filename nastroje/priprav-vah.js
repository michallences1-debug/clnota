// Spraví 10 km úsek Váhu okolo Šale z OpenStreetMap.
// Spustenie z koreňa repozitára: node nastroje/priprav-vah.js
// Prvý raz stiahne mapu do nastroje/.cache, potom pracuje z nej.
//
// Súradnice: metre, X = východ, Y = hore, Z = juh. Nula je stred Šale, Y = 0 je hladina.
// Z mapy sú: brehy, mosty, cesty, trate, budovy, lesy, časť hrádzí.
// Vymyslené sú: hĺbka, výška brehov a hrádzí, výška budov, piliere, prúd.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const root = path.join(__dirname, '..'), cache = path.join(__dirname, '.cache');
const START = 300, LEN = 10000, MARGIN = 600, CELL = 5; // metre
const LAT0 = 48.1513, LON0 = 17.8748;
const KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KY = 111195;
const RIVER = [304721054, 788109652, 789201132], RIVER_AREA = 1584182;
const BANK = 3, DEPTH = 4, DECK = 8.5; // výška brehu, hĺbka v strede, mostovka nad hladinou

const QUERY_MAP = `[out:json][timeout:120][bbox:48.08,17.76,48.23,17.98];(
way["waterway"="river"];way["natural"="water"];relation["natural"="water"];way["waterway"~"dam|weir|lock_gate"];
way["man_made"~"dyke|embankment"];way["embankment"="yes"];
way["bridge"]["highway"];way["bridge"]["railway"="rail"];
way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"];way["railway"="rail"];
way["landuse"~"forest|residential|industrial"];way["natural"="wood"];relation["landuse"~"forest|residential"];relation["natural"="wood"];
node["place"];);out geom;`;
const QUERY_BUILDINGS = `[out:json][timeout:150];way(id:788109652,789201132)->.r;(way(around.r:550)["building"];);out tags geom;`;

async function osm(name, query) {
  const file = path.join(cache, name);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(cache, { recursive: true });
    for (let i = 0; ; i++) {
      const r = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST', body: new URLSearchParams({ data: query }), headers: { 'User-Agent': 'osm-extract-script/1.0' }
      }).catch(() => null);
      const t = r ? await r.text() : '';
      if (t.startsWith('{')) { fs.writeFileSync(file, t); break; }
      if (i === 7) throw new Error('Mapový server neodpovedá, skús to neskôr.');
      await new Promise(f => setTimeout(f, 12000));
    }
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const P = g => [(g.lon - LON0) * KX, -(g.lat - LAT0) * KY];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r1 = v => Math.round(v * 10) / 10;
const smooth = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

function rings(rel, role) { // pospája úseky relácie do uzavretých obrysov
  const parts = rel.members.filter(m => m.type === 'way' && m.geometry && (m.role || 'outer') === role).map(m => m.geometry.map(P));
  const out = [];
  while (parts.length) {
    let r = parts.pop();
    for (let go = true; go && dist(r[0], r[r.length - 1]) > .1;) {
      go = false;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i], e = r[r.length - 1];
        if (dist(p[0], e) < .1) r = r.concat(p.slice(1));
        else if (dist(p[p.length - 1], e) < .1) r = r.concat(p.slice().reverse().slice(1));
        else continue;
        parts.splice(i, 1); go = true; break;
      }
    }
    out.push(r);
  }
  return out;
}
function inside(p, R) {
  let c = false;
  for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}

(async () => {
  const map = await osm('mapa.json', QUERY_MAP), E = map.elements;
  const B = (await osm('budovy.json', QUERY_BUILDINGS)).elements;

  // ---- os rieky a výber úseku
  const full = RIVER.flatMap(id => E.find(e => e.type === 'way' && e.id === id).geometry.map(P)).filter((p, i, a) => !i || dist(p, a[i - 1]) > .5);
  const walk = (c, s) => { for (let i = 1; i < c.length; i++) { const l = dist(c[i - 1], c[i]); if (s <= l) return c[i - 1].map((v, k) => v + (c[i][k] - v) * s / l); s -= l; } return c[c.length - 1]; };
  const axis = []; for (let s = 0; s <= LEN; s += 25) axis.push(walk(full, START + s));
  const near = p => { // vzdialenosť od osi, kilometráž úseku
    let b = [1e9, 0];
    for (let i = 1; i < axis.length; i++) {
      const a = axis[i - 1], q = axis[i], dx = q[0] - a[0], dy = q[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
      const d = Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
      if (d < b[0]) b = [d, (i - 1 + t) * 25];
    }
    return b;
  };
  const xs = axis.map(p => p[0]), zs = axis.map(p => p[1]);
  const x0 = Math.floor((Math.min(...xs) - MARGIN) / CELL) * CELL, z0 = Math.floor((Math.min(...zs) - MARGIN) / CELL) * CELL;
  const W = Math.ceil((Math.max(...xs) + MARGIN - x0) / CELL) + 1, H = Math.ceil((Math.max(...zs) + MARGIN - z0) / CELL) + 1;
  const inBox = p => p[0] > x0 && p[1] > z0 && p[0] < x0 + (W - 1) * CELL && p[1] < z0 + (H - 1) * CELL;

  // ---- voda: rieka s ostrovmi, kanál pri hrádzi, mŕtve rameno
  const tags = e => e.tags || {};
  const river = E.find(e => e.type === 'relation' && e.id === RIVER_AREA);
  const water = [...rings(river, 'outer'), ...rings(river, 'inner')];
  for (const e of E) if (e.type === 'way' && tags(e).natural === 'water' && ['canal', 'oxbow'].includes(tags(e).water) && e.geometry.some(g => inBox(P(g)))) water.push(e.geometry.map(P));

  // stampuje najkratšiu vzdialenosť od čiary do mriežky
  const stamp = (line, R, fn) => {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1e-9;
      const i0 = Math.max(0, Math.ceil((Math.min(a[0], b[0]) - R - x0) / CELL)), i1 = Math.min(W - 1, Math.floor((Math.max(a[0], b[0]) + R - x0) / CELL));
      const j0 = Math.max(0, Math.ceil((Math.min(a[1], b[1]) - R - z0) / CELL)), j1 = Math.min(H - 1, Math.floor((Math.max(a[1], b[1]) + R - z0) / CELL));
      for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
        const x = x0 + k * CELL - a[0], z = z0 + j * CELL - a[1], t = Math.max(0, Math.min(1, (x * dx + z * dy) / L)), d = Math.hypot(x - t * dx, z - t * dy);
        if (d <= R) fn(j * W + k, d, i, t);
      }
    }
  };
  const FAR = 60, bank = new Float32Array(W * H).fill(FAR), wet = new Uint8Array(W * H);
  for (const r of water) stamp([...r, r[0]], FAR, (n, d) => { if (d < bank[n]) bank[n] = d; });
  for (let j = 0; j < H; j++) { // riadková výplň, párne-nepárne
    const z = z0 + j * CELL + .001, cut = [];
    for (const r of water) for (let i = 0, k = r.length - 1; i < r.length; k = i++) if ((r[i][1] > z) !== (r[k][1] > z)) cut.push((r[k][0] - r[i][0]) * (z - r[i][1]) / (r[k][1] - r[i][1]) + r[i][0]);
    cut.sort((a, b) => a - b);
    for (let c = 0; c + 1 < cut.length; c += 2) for (let i = Math.max(0, Math.ceil((cut[c] - x0) / CELL)); i < W && x0 + i * CELL <= cut[c + 1]; i++) wet[j * W + i] = 1;
  }

  // ---- výšky
  // Verejné meranie dna neexistuje. Základ je odhad, úzke miesta sú hlbšie, aby v nich prúd nebol nereálne silný.
  // Potom sa dno zdvihne tam, kde je plytčina vidno na leteckej snímke, a pri dvoch plytkých úsekoch pri mostoch.
  const h = new Float32Array(W * H), isWet = (x, z) => { const i = Math.round((x - x0) / CELL), j = Math.round((z - z0) / CELL); return i >= 0 && j >= 0 && i < W && j < H && wet[j * W + i]; };
  const wide = axis.map((p, k) => { const a = axis[Math.max(0, k - 1)], b = axis[Math.min(axis.length - 1, k + 1)], l = dist(a, b), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; let w = 0; for (const s of [1, -1]) for (let t = 0; t < 200; t += 2) { if (!isWet(p[0] + n[0] * t * s, p[1] + n[1] * t * s)) break; w += 2; } return w; });
  const shape = axis.map((_, k) => { let s = 0, c = 0; for (let j = -6; j <= 6; j++) if (wide[k + j]) { s += wide[k + j]; c++; } const w = s / c; return [Math.max(3, Math.min(6.5, DEPTH * Math.pow(110 / w, .75))), Math.min(45, w * .42)]; });
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const n = j * W + i, d = bank[n], x = x0 + i * CELL, z = z0 + j * CELL;
    if (wet[n]) { const s = shape[Math.round(near([x, z])[1] / 25)]; h[n] = -.25 - (s[0] - .25) * smooth(d / s[1]); }
    else h[n] = .15 + (BANK - .15) * smooth(d / 14) + (.35 * Math.sin(x / 83) * Math.cos(z / 97) + .15 * Math.sin(x / 31 + z / 23)) * smooth(d / 40);
  }
  const letecky = JSON.parse(fs.readFileSync(path.join(root, 'mapa', 'dno-letecky.json'), 'utf8')), snimka = letecky.hladina_snimky;
  // Pri nízkej vode uvádzal web plavidla.sk hĺbku asi 1,25 m nad cestným a 1,0 m pod železničným mostom. Nízku vodu beriem ako -1,43 m.
  const prahy = [{ s: 5040, pol: 170, dno: -1.43 - 1.25 }, { s: 7650, pol: 230, dno: -1.43 - 1.0 }];
  for (let n = 0; n < h.length; n++) if (wet[n] && h[n] < -2) { const x = x0 + (n % W) * CELL, z = z0 + Math.floor(n / W) * CELL, s = near([x, z])[1]; for (const p of prahy) { const t = Math.abs(s - p.s) / p.pol; if (t < 1.6 && h[n] < p.dno) h[n] += (p.dno - h[n]) * (1 - smooth((t - .6) / 1)); } }
  for (const [x, z, hl] of letecky.plytciny) { // plytčina zo snímky a jej svah do hĺbky
    const ci = Math.round((x - x0) / CELL), cj = Math.round((z - z0) / CELL); for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const i = ci + di, j = cj + dj, n = j * W + i, d = Math.hypot(di, dj) * CELL; if (i < 0 || j < 0 || i >= W || j >= H || !wet[n] || d > 18) continue; h[n] = Math.max(h[n], snimka - hl - d * .11); }
  }
  const lines = [];
  for (const e of E) { // protipovodňové hrádze z mapy
    const t = tags(e); if (e.type !== 'way' || t.bridge || !(t.man_made === 'dyke' || t.man_made === 'embankment' || (t.embankment === 'yes' && /track|path|service|construction/.test(t.highway || 'track')))) continue;
    const g = e.geometry.map(P); if (!g.some(inBox)) continue;
    lines.push(g);
    stamp(g, 14, (n, d) => { if (!wet[n]) h[n] = Math.max(h[n], BANK + 3 - Math.max(0, d - 2.5) * .4); });
  }

  // ---- mosty cez rieku a násypy k nim
  const cross = (g) => { for (let i = 1; i < g.length; i++) for (let j = 1; j < axis.length; j++) { const o = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (o(g[i - 1], g[i], axis[j - 1]) * o(g[i - 1], g[i], axis[j]) < 0 && o(axis[j - 1], axis[j], g[i - 1]) * o(axis[j - 1], axis[j], g[i]) < 0) return near(axis[j])[1]; } return null; };
  const bridges = [], roadWays = E.filter(e => e.type === 'way' && (tags(e).highway || tags(e).railway) && e.geometry);
  for (const e of roadWays) {
    const t = tags(e); if (!t.bridge || !(t.railway || /primary|secondary|tertiary/.test(t.highway))) continue;
    const line = e.geometry.map(P), km = cross(line); if (km == null) continue;
    const rail = !!t.railway; bridges.push({ typ: rail ? 'zeleznica' : 'cesta', km: r1(km / 1000 * 10) / 10, sirka: rail ? 6 : 13, vyska: DECK, os: line.map(p => p.map(r1)) });
    // cesta za mostom klesá na úroveň terénu
    const grade = rail ? .02 : .045, half = rail ? 4 : 7, reach = (DECK - BANK) / grade;
    for (const end of [line[0], line[line.length - 1]]) {
      const best = new Map(), key = p => p.map(v => v.toFixed(1)).join(), queue = [[end, 0]]; best.set(key(end), 0);
      while (queue.length) {
        const [p, d] = queue.shift(); if (d > reach) continue;
        for (const w of roadWays) {
          if (w === e || tags(w).bridge || !!tags(w).railway !== rail) continue;
          const g = w._p || (w._p = w.geometry.map(P)), i = g.findIndex(q => dist(q, p) < .3); if (i < 0) continue;
          for (const j of [i - 1, i + 1]) if (g[j]) {
            const dd = d + dist(g[i], g[j]); if ((best.get(key(g[j])) ?? 1e9) <= dd) continue;
            best.set(key(g[j]), dd); queue.push([g[j], dd]);
            stamp([g[i], g[j]], half + 14, (n, off, _, t) => { if (wet[n]) return; const top = DECK - (d + (dd - d) * t) * grade; h[n] = Math.max(h[n], top - .15 - Math.max(0, off - half) * .5); });
          }
        }
      }
    }
  }
  bridges.sort((a, b) => a.km - b.km);

  const at = (p, F = h) => { const i = Math.round((p[0] - x0) / CELL), j = Math.round((p[1] - z0) / CELL); return i < 0 || j < 0 || i >= W || j >= H ? null : F[j * W + i]; };

  // ---- cesty, trate, budovy, lesy
  const clip = g => { const out = []; let c = []; for (const p of g) { if (inBox(p)) c.push(p.map(r1)); else { if (c.length > 1) out.push(c); c = []; } } if (c.length > 1) out.push(c); return out; };
  const roads = [];
  for (const e of roadWays) { const t = tags(e); if (t.bridge || !(t.railway || /^(motorway|trunk|primary|secondary|tertiary)$/.test(t.highway))) continue; for (const c of clip(e.geometry.map(P))) roads.push({ typ: t.railway ? 'zeleznica' : t.highway, os: c }); }

  const buildings = [];
  for (const b of B) {
    const g = b.geometry.map(P); g.pop(); if (g.length < 3) continue;
    const c = g.reduce((s, p) => [s[0] + p[0] / g.length, s[1] + p[1] / g.length], [0, 0]); if (!inBox(c)) continue;
    let A = 0; for (let i = 0, j = g.length - 1; i < g.length; j = i++) A += g[j][0] * g[i][1] - g[i][0] * g[j][1]; A = Math.abs(A / 2);
    const lv = parseFloat(tags(b)['building:levels']), hh = parseFloat(tags(b).height);
    buildings.push({ v: r1(hh || (lv ? lv * 3 + 1 : A < 40 ? 3 : A < 250 ? 6 : 8)), o: g.map(p => p.map(r1)) });
  }

  const woods = [];
  for (const e of E) { const t = tags(e); if (t.landuse !== 'forest' && t.natural !== 'wood') continue; const R = e.type === 'way' ? [e.geometry.map(P)] : [...rings(e, 'outer'), ...rings(e, 'inner')]; if (R.some(r => r.some(inBox))) woods.push(R); }
  const trees = [], grid = new Set();
  const plant = p => { const k = Math.floor(p[0] / 5) + ',' + Math.floor(p[1] / 5); if (grid.has(k) || !inBox(p) || (at(p, bank) < 5) || at(p, wet) || at(p) > BANK + 1) return; grid.add(k); trees.push([r1(p[0]), r1(p[1])]); };
  for (const R of woods) {
    const all = R.flat(), a0 = Math.max(x0, Math.min(...all.map(p => p[0]))), a1 = Math.min(x0 + W * CELL, Math.max(...all.map(p => p[0]))), b0 = Math.max(z0, Math.min(...all.map(p => p[1]))), b1 = Math.min(z0 + H * CELL, Math.max(...all.map(p => p[1])));
    for (let x = a0; x < a1; x += 13) for (let z = b0; z < b1; z += 13) { const p = [x + rnd() * 12, z + rnd() * 12]; if (near(p)[0] < 420 && inside(p, R)) plant(p); }
  }
  const inTrees = trees.length;

  const damWay = E.find(e => e.type === 'way' && tags(e).waterway === 'dam');
  const dam = damWay.geometry.map(P).map(p => p.map(r1));
  const places = E.filter(e => e.type === 'node' && /^(town|village)$/.test(tags(e).place)).map(e => ({ meno: tags(e).name, p: P(e), n: near(P(e)) })).filter(p => p.n[0] < 1500).map(p => ({ meno: p.meno, km: r1(p.n[1] / 100) / 10, x: r1(p.p[0]), z: r1(p.p[1]) })).sort((a, b) => a.km - b.km);

  // ---- výstup
  const out = path.join(root, 'mapa'), game = path.join(root, 'hra'); fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(game, { recursive: true });
  const cm = Int16Array.from(h, v => Math.round(v * 100));
  const meta = { x0, z0, bunka: CELL, sirka: W, vyska: H };
  const data = {
    zdroj: '© OpenStreetMap contributors, ODbL 1.0, stav ' + map.osm3s.timestamp_osm_base,
    suradnice: 'metre, X východ, Y hore, Z juh; nula je ' + LAT0 + ' N ' + LON0 + ' E, Y = 0 je hladina',
    dno: 'Plytčiny a prekážky: ' + letecky.zdroj + '. Poloha je zo snímky, hĺbka je odhad z farby vody. Ostatná hĺbka je odhad.',
    vymyslene: 'hĺbka mimo plytčín, výška brehov, hrádzí a väčšiny budov, piliere cestného mosta, rýchlosť prúdu', prekazky: letecky.prekazky, material_dna: letecky.material_dna,
    mriezka: meta, os_rieky: axis.map(p => p.map(r1)), voda: water.filter(r => r.some(inBox)).map(r => r.filter((p, i) => !i || dist(p, r[i - 1]) > .2).map(p => p.map(r1))),
    hradze: lines.map(g => g.map(p => p.map(r1))), hradza_kralova: dam, mosty: bridges, cesty: roads, miesta: places, budovy: buildings, stromy: trees
  };
  fs.writeFileSync(path.join(out, 'vah-sala.json'), '{\n' + Object.entries(data).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');

  // 16-bitová výšková mapa: hodnota 0 = -10 m, 65535 = +20 m
  const raw = Buffer.alloc((W * 2 + 1) * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) raw.writeUInt16BE(Math.round((h[j * W + i] + 10) / 30 * 65535), j * (W * 2 + 1) + 1 + i * 2);
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 16; ihdr[9] = 0;
  fs.writeFileSync(path.join(out, 'vah-sala-vyska.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));

  // údaje pre ukážku, aby šla otvoriť aj dvojklikom bez servera
  const G = JSON.parse(fs.readFileSync(path.join(root, 'plan', 'cln.html'), 'utf8').match(/const G=(\{.*?\});\n/s)[1]);
  const lid = [...G.S.filter((p, i) => i % 3 === 0 || i === G.S.length - 1).map(p => p.map(v => v / 1000))];
  const js = { ...data, vysky: zlib.deflateSync(Buffer.from(cm.buffer), { level: 9 }).toString('base64'),
    cln: { obj: fs.readFileSync(path.join(root, 'model', 'cln-padla.obj'), 'utf8'), mtl: fs.readFileSync(path.join(root, 'model', 'cln.mtl'), 'utf8'), siet: fs.readFileSync(path.join(root, 'model', 'cln-strecha.obj'), 'utf8'), okraj: lid, tvar: { C: G.C, S: G.S } } };
  fs.writeFileSync(path.join(game, 'data.js'), '// Vytvoril nastroje/priprav-vah.js. ' + data.zdroj + '\nwindow.VAH=' + JSON.stringify(js) + ';\n');

  const widths = axis.filter((_, i) => i % 20 === 10).map((p, i) => { const k = i * 20 + 10, a = axis[k - 1], b = axis[k + 1], l = dist(a, b), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; let w = 0; for (const s of [1, -1]) for (let t = 0; t < 250; t += 2) { if (!at([p[0] + n[0] * t * s, p[1] + n[1] * t * s], wet)) break; w += 2; } return w; });
  console.log(`mriežka ${W}×${H}, mosty ${bridges.map(b => b.typ + ' ' + b.km + ' km').join(', ')}`);
  console.log(`cesty ${roads.length}, budovy ${buildings.length}, stromy ${inTrees}, hrádze ${lines.length}`);
  console.log('miesta', places.map(p => p.meno + ' ' + p.km).join(', '));
  console.log('šírka rieky každých 500 m:', widths.join(' '));
  console.log('výšky', Math.min(...axis.map(p => at(p))).toFixed(2), 'v osi;', 'os na suchu:', axis.filter(p => !at(p, wet)).length, 'bodov');
})().catch(e => { console.error(e); process.exit(1); });
