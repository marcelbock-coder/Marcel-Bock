import { BREAKAWAYS } from '../data/breakaways';
/** Feste Geografie: Sie gehört nicht zum Spielstand und wird Worker und Oberfläche einmal übergeben. */
export interface Province { name: string; owner: string; x: number; y: number; n: number[]; c: number }
export interface Geo { provinces: Province[]; capitals: Record<string, number> }

let geo: Geo = { provinces: [], capitals: {} };
let byOwner = new Map<string, number[]>();
// Regionen der Staaten, die erst im Spiel entstehen können.
let latent = new Map<string, number[]>();

export function setGeo(next: Geo) {
  geo = next;
  byOwner = new Map();
  geo.provinces.forEach((p, i) => (byOwner.get(p.owner) ?? byOwner.set(p.owner, []).get(p.owner)!).push(i));
  latent = new Map(BREAKAWAYS.map((b) => {
    const fits = typeof b.regions === 'function' ? b.regions : (p: Province) => (b.regions as string[]).includes(p.name);
    return [b.id, (byOwner.get(b.parent) ?? []).filter((i) => fits(geo.provinces[i]))];
  }));
}
export const provinces = () => geo.provinces;
export const capitalOf = (id: string): number | undefined => geo.capitals[id] ?? coreOf(id)[0];
export const coreOf = (id: string): number[] => byOwner.get(id) ?? latent.get(id) ?? [];

export function km(a: number, b: number): number {
  const p = geo.provinces[a];
  const q = geo.provinces[b];
  const rad = Math.PI / 180;
  const h = Math.sin(((q.y - p.y) * rad) / 2) ** 2 + Math.cos(p.y * rad) * Math.cos(q.y * rad) * Math.sin(((q.x - p.x) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function buildGeo(list: Province[], capitals: { country: string; lon: number; lat: number }[]): Geo {
  const out: Geo = { provinces: list, capitals: {} };
  for (const c of capitals) {
    let best = -1;
    let distance = Infinity;
    list.forEach((p, i) => {
      const d = (p.x - c.lon) ** 2 + (p.y - c.lat) ** 2;
      if (p.owner === c.country && d < distance) { distance = d; best = i; }
    });
    if (best >= 0) out.capitals[c.country] = best;
  }
  return out;
}
