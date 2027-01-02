// Seewegenetz: Wasserzellen im 1-Grad-Raster, Meerengen und Kanäle von Hand, dazu die Häfen je Küstenregion.
import fs from 'node:fs';
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../src/data/${f}`, import.meta.url)));
const countries = read('countries.json').features;
const provinces = read('provinces.json').features;
const info = read('provinceInfo.json');
const W = 360, H = 150, TOP = 84; // Zeile 0 liegt bei 83,5° Nord
const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const rings = countries.flatMap((c) => polys(c.geometry)).map((p) => {
  const xs = p[0].map((v) => v[0]), ys = p[0].map((v) => v[1]);
  return { r: p, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
});
const inside = (x, y, ring) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [c, d] = ring[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
};
const land = (x, y) => rings.some((k) => x >= k.x0 && x <= k.x1 && y >= k.y0 && y <= k.y1 && inside(x, y, k.r[0]) && !k.r.slice(1).some((h) => inside(x, y, h)));
const wet = new Uint8Array(W * H);
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) wet[r * W + c] = land(c - 179.5, TOP - r - 0.5) ? 0 : 1;
const cell = ([x, y]) => Math.floor(TOP - y) * W + (((Math.floor(x + 180) % W) + W) % W);
const pos = (i) => [(i % W) - 179.5, TOP - Math.floor(i / W) - 0.5];
const nearWet = (p) => { let best = -1, d = 9e9; for (let i = 0; i < W * H; i++) if (wet[i]) { const q = pos(i), e = Math.hypot((q[0] - p[0]) * Math.cos(p[1] * Math.PI / 180), q[1] - p[1]); if (e < d) { d = e; best = i; } } return best; };
const at = (x, y) => cell([x + 0.5, y + 0.5]); // linke untere Ecke der Zelle
wet[at(28, 41)] = 0; // Ostthrakien: sonst wäre der Bosporus offen
// Natürliche Meerengen: für alle offen.
const straits = [
  [[42, 13], [43, 12]], [[32, 29], [34, 28]], [[-7, 36], [-5, 36]], [[12, 54], [14, 55]], [[24, 59], [27, 59]], [[27, 59], [28, 60]],
  [[101, 2], [102, 1]], [[102, 1], [104, 1]],
].map(([a, b]) => [at(...a), at(...b)]);
const provinceAt = (spot) => {
  const hit = provinces.findIndex((p) => polys(p.geometry).some((q) => inside(spot[0], spot[1], q[0])));
  if (hit >= 0) return hit;
  let best = -1, d = 9e9;
  provinces.forEach((p, i) => { for (const q of polys(p.geometry)) for (const v of q[0]) { const e = Math.hypot(v[0] - spot[0], v[1] - spot[1]); if (e < d) { d = e; best = i; } } });
  return best;
};
const canals = [
  ['Bosporus', [29, 41], [28, 40], [29, 41]], ['Suezkanal', [32.5, 30.5], [32, 31], [32, 29]],
  ['Panamakanal', [-79.7, 9], [-79, 9], [-79, 8]], ['Nord-Ostsee-Kanal', [9.7, 54.2], [8, 54], [10, 54]],
].map(([name, spot, a, b]) => ({ name, p: provinceAt(spot), a: at(...a), b: at(...b) }));
for (const [a, b] of [...straits, ...canals.map((c) => [c.a, c.b])]) if (!wet[a] || !wet[b]) throw new Error(`trocken: ${pos(a)} ${pos(b)}`);
const shut = (a, b) => canals.some((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a));
function flood(from) {
  const dist = new Int32Array(W * H).fill(-1); dist[from] = 0; const q = [from];
  for (let i = 0; i < q.length; i++) {
    const r = Math.floor(q[i] / W), c = q[i] % W;
    const next = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([y, x]) => [r + y, (c + x + W) % W]).filter(([y]) => y >= 0 && y < H).map(([y, x]) => y * W + x);
    for (const [a, b] of straits) { if (a === q[i]) next.push(b); if (b === q[i]) next.push(a); }
    for (const n of next) if (wet[n] && dist[n] < 0 && !shut(n, q[i])) { dist[n] = dist[q[i]] + 1; q.push(n); }
  }
  return dist;
}
const ocean = flood(nearWet([-30, 30]));
const black = flood(nearWet([34, 43]));
console.log('Kanäle', canals.map((c) => `${c.name}:${info[c.p].owner}/${info[c.p].name} ${pos(c.a)}→${pos(c.b)} ozean ${ocean[c.a] >= 0}/${ocean[c.b] >= 0}`));
for (const [n, p] of Object.entries({ Ostsee: [19, 56], Mittelmeer: [18, 35], Schwarz: [34, 43], Rotes: [38, 20], Persisch: [51, 27.5], Asow: [36.5, 46], Japan: [135, 40], Gelb: [123, 36], Finnisch: [27, 60], Adria: [15, 43], Bottnisch: [19.5, 62], Hudson: [-85, 60], Kaspisch: [51, 41] })) console.log(n, ocean[nearWet(p)], black[nearWet(p)]);
// Kleine Wasserflecken (Seen, Rasterreste) sind kein Meer.
const small = new Set();
{ const seen = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) if (wet[i] && !seen[i]) { const f = flood(i), part = []; for (let k = 0; k < W * H; k++) if (f[k] >= 0) { seen[k] = 1; part.push(k); } if (part.length < 8) part.forEach((k) => small.add(k)); } }
const ports = {};
let none = [];
provinces.forEach((p, i) => {
  if (!info[i].c) return;
  const count = new Map();
  for (const poly of polys(p.geometry)) for (const v of poly[0]) {
    const base = cell(v);
    for (const dr of [-1, 0, 1]) for (const dc of [-1, 0, 1]) {
      const r = Math.floor(base / W) + dr, c = ((base % W) + dc + W) % W, k = r * W + c;
      if (r < 0 || r >= H || !wet[k] || small.has(k)) continue;
      const q = pos(k), e = Math.hypot((q[0] - v[0]) * Math.cos(v[1] * Math.PI / 180), q[1] - v[1]);
      if (e < 1.1) count.set(k, Math.min(count.get(k) ?? 9, e));
    }
  }
  const sorted = [...count].sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  if (!sorted.length) { none.push(info[i].name); return; }
  const list = [sorted[0]];
  const seen = flood(sorted[0]);
  const other = sorted.find((k) => seen[k] < 0 || seen[k] > 12);
  if (other !== undefined) list.push(other);
  ports[i] = list;
});
console.log('Küstenregionen', Object.keys(ports).length, 'ohne Seezugang', none.length, none.slice(0, 40).join(', '));
const bytes = Buffer.alloc(Math.ceil((W * H) / 8));
for (let i = 0; i < W * H; i++) if (wet[i]) bytes[i >> 3] |= 1 << (i & 7);
fs.writeFileSync(new URL('../src/data/sea.json', import.meta.url), JSON.stringify({ mask: bytes.toString('base64'), straits, canals, ports }));
