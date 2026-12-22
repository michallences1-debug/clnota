// Vytiahne 3D model a údaje člna z plan/cln.html do model/.
// Spustenie z koreňa repozitára: node nastroje/export-model.js
// Výstup: metre, os Y hore, prova smeruje na +X, Y = 0 je najnižší bod dna.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), out = path.join(root, 'model');
const html = fs.readFileSync(path.join(root, 'plan', 'cln.html'), 'utf8');

const G = JSON.parse(html.match(/const G=(\{.*?\});\n/s)[1]);
const pick = (from, to) => {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('V pláne chýba: ' + from);
  return html.slice(a, b);
};
const code = pick('const at=(P,x,i)', '\nfunction person') + '\n' + pick('const VV=', ',LT=') +
  ';\nlet mode;\n' + pick('function scene()', '\nfunction draw()') +
  '\n;(m)=>{mode=m;return scene()}';
const scene = vm.runInNewContext(code, { G });

const PEOPLE = ['#e8604c', '#31415f', '#e9b892'];
const NAMES = {
  '#f3f1ea': 'trup', '#a8713a': 'drevo_tmave', '#c4975a': 'dno', '#c99c60': 'zrkadlo',
  '#e2bd85': 'lavice', '#d9ae72': 'preglejka', '#3f8fd6': 'kanistre', '#59616e': 'motor_noha',
  '#d8453a': 'motor', '#e8d3a8': 'padla', '#7cc4f5': 'pvc', '#c9d2de': 'stoziar',
  '#ff9a85': 'plachta_a', '#ffa894': 'plachta_b', '#fff': 'laty_lana', '#dfe6ef': 'acka'
};
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
// milimetre s osou Z hore -> metre s osou Y hore
const conv = p => [p[0], p[2], -p[1]].map(v => +(v / 1000).toFixed(4));

function bar(a, b, w) { // hrubá čiara z plánu ako hranol
  const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1])), v = cross(d, u), h = w / 2;
  const ring = p => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => p.map((c, k) => c + u[k]*h*i + v[k]*h*j));
  const A = ring(a), B = ring(b);
  return [A.slice().reverse(), B, ...[0, 1, 2, 3].map(i => [A[i], A[(i+1)%4], B[(i+1)%4], B[i]])];
}

function build(mode) {
  const groups = new Map();
  for (const o of scene(mode)) {
    if (o.r || o.net || PEOPLE.includes(o.f)) continue; // bez posádky a siete
    const color = o.f === 'WATER' ? '#f3f1ea' : o.f;
    if (!NAMES[color]) throw new Error('Neznáma farba ' + color);
    const faces = o.w ? o.p.slice(1).flatMap((p, i) => bar(o.p[i], p, o.w)) : [o.p];
    if (!groups.has(color)) groups.set(color, []);
    groups.get(color).push(...faces);
  }
  return groups;
}

function write(name, groups) {
  const L = ['# Čln na Váh, ' + name + '. Metre, Y hore, prova +X.', 'mtllib cln.mtl'], idx = new Map();
  const V = [], F = [];
  let tris = 0;
  for (const [color, faces] of groups) {
    F.push('o ' + NAMES[color], 'usemtl ' + NAMES[color]);
    for (const f of faces) {
      const ids = f.map(p => { const k = conv(p).join(' '); if (!idx.has(k)) { idx.set(k, idx.size + 1); V.push('v ' + k); } return idx.get(k); })
        .filter((v, i, a) => v !== a[(i + 1) % a.length]);
      if (new Set(ids).size < 3) continue;
      F.push('f ' + ids.join(' ')); tris += ids.length - 2;
    }
  }
  fs.writeFileSync(path.join(out, name + '.obj'), [...L, ...V, ...F].join('\n') + '\n');
  console.log(name + '.obj', idx.size + ' bodov', tris + ' trojuholníkov');
}

fs.mkdirSync(out, { recursive: true });
write('cln-padla', build('veslo'));
write('cln-plachta', build('plachty'));
write('cln-strecha', build('tabor'));
fs.writeFileSync(path.join(out, 'cln.mtl'), Object.entries(NAMES).map(([c, n]) => {
  const h = c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c;
  return `newmtl ${n}\nKd ${[1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ')}\n`;
}).join('\n'));

const data = {
  jednotky: 'metre, kilogramy, stupne',
  poznamka: 'Vypočítané, nie odskúšané.',
  rozmery: { dlzka: G.LOA / 1000, sirka: 1.35, sirka_s_kanistrami: 2.15, ponor_plny: G.dd / 1000, volny_bok: G.fb / 1000 },
  hmotnost: { spolu: G.m, prazdny_trup: G.hull, polozky: Object.fromEntries(
    G.M.map(([n, v]) => [({ z: 'zadak', s: 'stred', h: 'hacik' })[n] || n, v])) },
  sedadla_x_od_zrkadla: G.seat,
  objem_l: { zadna_komora: G.vol[0], predna_komora: G.vol[1], pena: G.vol[2] },
  zaplavenie_pri_naklone: { bez_kanistrov: G.flood.bez, s_kanistrami: G.flood.s },
  plachta: { plocha_m2: 6.1, zmensena_m2: 3.7, max_vietor_kmh: 22, zmensit_od_kmh: 16 },
  // moment, ktorým sa čln pri danom náklone vracia späť
  stabilita: G.heel.map(r => ({ naklon: r[0], bez_kanistrov: r[2], s_kanistrami: r[4] }))
};
// v pláne je moment človeka na okraji 441 = 90 kg · 9,81 · 0,5 m, teda N·m
data.stabilita_jednotka = 'N·m';
fs.writeFileSync(path.join(out, 'cln-data.json'), JSON.stringify(data, null, 1) + '\n');
