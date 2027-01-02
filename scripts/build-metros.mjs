// Metropolen je Staat: Hauptstadt und bis zu zwei weitere Großstädte, mit ihrer Region und Bedeutung.
import fs from 'node:fs';
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../src/data/${f}`, import.meta.url)));
const provinces = read('provinces.json').features;
const cities = read('cities.json').features;
const ports = read('ports.json').features;

const inRing = ([x, y], ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const polygons = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const dist = ([a, b], [c, d]) => Math.hypot((a - c) * Math.cos((b * Math.PI) / 180), b - d);
const vertex = (p, point) => Math.min(...polygons(p.geometry).flatMap((poly) => poly[0].map((v) => dist(point, v))));
function provinceOf(point) {
  const hit = provinces.findIndex((p) => polygons(p.geometry).some((poly) => inRing(point, poly[0])));
  if (hit >= 0) return hit;
  // Küstenstädte liegen durch die Vereinfachung oft knapp daneben.
  let best = -1, d = 0.6;
  provinces.forEach((p, i) => { const x = vertex(p, point); if (x < d) { d = x; best = i; } });
  return best;
}

const byCountry = new Map();
for (const c of cities) (byCountry.get(c.properties.country) ?? byCountry.set(c.properties.country, []).get(c.properties.country)).push(c);
const roles = ['industrie', 'verkehr', 'forschung'];
const out = [];
for (const [country, list] of byCountry) {
  list.sort((a, b) => b.properties.capital - a.properties.capital || b.properties.pop - a.properties.pop);
  const chosen = [list[0], ...list.slice(1).filter((c) => c.properties.pop >= 700000).slice(0, 2)];
  const used = new Set();
  let n = country.charCodeAt(0);
  for (const c of chosen) {
    const p = provinceOf(c.geometry.coordinates);
    if (p < 0 || used.has(p)) continue;
    used.add(p);
    const harbour = ports.some((x) => dist(x.geometry.coordinates, c.geometry.coordinates) < 0.5);
    const role = c.properties.capital ? 'regierung' : harbour ? 'hafen' : roles[n++ % roles.length];
    out.push({ name: c.properties.name, country, p, role });
  }
}
fs.writeFileSync(new URL('../src/data/metros.json', import.meta.url), JSON.stringify(out));
console.log(out.length, 'Metropolen');
