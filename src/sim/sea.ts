// Seewege: Schiffe fahren nur über Wasser. Meerengen sind frei, Kanäle nur mit Zustimmung oder im Krieg mit dem Anrainer.
import raw from '../data/sea.json';
import { provinces } from './geo';

const W = 360, H = 150, TOP = 84, SIZE = W * H;
const data = raw as unknown as { mask: string; straits: [number, number][]; canals: { name: string; p: number; a: number; b: number }[]; ports: Record<string, number[]> };
const bits = atob(data.mask);
const wet = (i: number) => (bits.charCodeAt(i >> 3) >> (i & 7)) & 1;
export const CANALS = data.canals;

const lon = (i: number) => (i % W) - 179.5;
const lat = (i: number) => TOP - Math.floor(i / W) - 0.5;
const length = (a: number, b: number) => {
  let dx = Math.abs(lon(a) - lon(b));
  if (dx > 180) dx = 360 - dx;
  return 111 * Math.hypot(dx * Math.cos(((lat(a) + lat(b)) / 2) * Math.PI / 180), lat(a) - lat(b));
};
const links = new Map<number, number[]>();
for (const [a, b] of data.straits) { links.set(a, [...(links.get(a) ?? []), b]); links.set(b, [...(links.get(b) ?? []), a]); }

interface Field { dist: Float32Array; prev: Int32Array }
const fields = new Map<string, Field>();

/** Entfernungen über See ab den Häfen einer Region, mit den offenen Kanälen. */
function field(from: number, open: boolean[]): Field {
  const key = `${from}|${open.map(Number).join('')}`;
  const known = fields.get(key);
  if (known) return known;
  const dist = new Float32Array(SIZE).fill(Infinity);
  const prev = new Int32Array(SIZE).fill(-1);
  // Fächer statt Heap: Schritte sind höchstens wenige hundert Kilometer lang.
  const buckets: number[][] = [];
  const push = (i: number, d: number, by: number) => {
    if (d >= dist[i]) return;
    dist[i] = d; prev[i] = by;
    (buckets[Math.floor(d / 20)] ??= []).push(i);
  };
  for (const p of data.ports[from] ?? []) push(p, 0, -1);
  const settled = new Uint8Array(SIZE);
  for (let k = 0; k < buckets.length; k++) {
    const list = buckets[k];
    if (!list) continue;
    for (let n = 0; n < list.length; n++) {
      const i = list[n];
      if (settled[i]) continue;
      settled[i] = 1;
      const r = Math.floor(i / W), c = i % W;
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        if ((!x && !y) || r + y < 0 || r + y >= H) continue;
        const col = (c + x + W) % W, j = (r + y) * W + col;
        if (!wet(j) || settled[j]) continue;
        // Nicht über Landecken springen, und nicht ungefragt durch einen Kanal.
        if (x && y && (!wet(r * W + col) || !wet((r + y) * W + c))) continue;
        if (data.canals.some((q) => (q.a === i && q.b === j) || (q.a === j && q.b === i))) continue;
        push(j, dist[i] + length(i, j), i);
      }
      for (const j of links.get(i) ?? []) push(j, dist[i] + length(i, j), i);
      data.canals.forEach((q, m) => {
        if (open[m] && (q.a === i || q.b === i)) { const j = q.a === i ? q.b : q.a; push(j, dist[i] + length(i, j), i); }
      });
    }
  }
  if (fields.size >= 60) fields.delete(fields.keys().next().value!);
  const out = { dist, prev };
  fields.set(key, out);
  return out;
}

export interface Route { km: number; points: [number, number][] }

/** Kürzester Seeweg zwischen zwei Küstenregionen. open entscheidet je Kanalregion, ob die Durchfahrt erlaubt ist. */
export function seaRoute(from: number, to: number, open: (province: number) => boolean): Route | null {
  const f = field(from, data.canals.map((c) => open(c.p)));
  const end = (data.ports[to] ?? []).slice().sort((a, b) => f.dist[a] - f.dist[b])[0];
  if (end === undefined || f.dist[end] === Infinity) return null;
  const cells: number[] = [];
  for (let i = end; i >= 0; i = f.prev[i]) cells.unshift(i);
  const points: [number, number][] = [[provinces()[from].x, provinces()[from].y]];
  const add = (x: number, y: number) => {
    // Über die Datumsgrenze hinweg weiterzählen, sonst zieht die Linie um die halbe Erde.
    const last = points.at(-1)![0];
    while (x - last > 180) x -= 360;
    while (last - x > 180) x += 360;
    points.push([x, y]);
  };
  cells.forEach((c, i) => {
    // Gerade Stücke zusammenfassen.
    if (i > 0 && i < cells.length - 1 && cells[i] - cells[i - 1] === cells[i + 1] - cells[i]) return;
    add(lon(c), lat(c));
  });
  add(provinces()[to].x, provinces()[to].y);
  return { km: f.dist[end] + 60, points };
}
