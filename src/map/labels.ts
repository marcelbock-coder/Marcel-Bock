// Ländernamen dorthin setzen, wo das Land nach Gebietsverlusten noch liegt.
import type { FeatureCollection } from 'geojson';
import { MODERN_OWNER } from '../sim/epoch';
import { provinces } from '../sim/geo';
import { countries, labelsGeo } from '../world';

/** Mitte des größten zusammenhängenden Restgebiets. */
function center(land: number[]): [number, number] {
  const rest = new Set(land);
  let best: number[] = [];
  for (const start of land) {
    if (!rest.delete(start)) continue;
    const part = [start];
    for (let i = 0; i < part.length; i++) for (const q of provinces()[part[i]].n) if (rest.delete(q)) part.push(q);
    if (part.length > best.length) best = part;
  }
  const x = best.reduce((s, p) => s + provinces()[p].x, 0) / best.length;
  const y = best.reduce((s, p) => s + provinces()[p].y, 0) / best.length;
  const near = best.map((p) => provinces()[p]).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  return [near.x, near.y];
}

/** Namen neu setzen: für Staaten mit geändertem Gebiet, neuem Namen oder die es heute nicht gibt. */
export function movedLabels(moved: Record<number, string>, zones: Record<number, string> = {}, dead: number[] = []): FeatureCollection {
  const owner = (p: number) => moved[p] ?? MODERN_OWNER[p];
  const changed = new Set(Object.keys(moved).flatMap((p) => [MODERN_OWNER[Number(p)], moved[Number(p)]]));
  const land = new Map<string, number[]>();
  MODERN_OWNER.forEach((_, p) => { if (changed.has(owner(p))) (land.get(owner(p)) ?? land.set(owner(p), []).get(owner(p))!).push(p); });
  const kept = labelsGeo.features.filter((f) => !changed.has((f.properties as { id: string }).id));
  const set = [...land].filter(([id]) => countries.has(id)).map(([id, list]) => ({
    type: 'Feature' as const, properties: { id, name: countries.get(id)!.name, rank: countries.get(id)!.rank },
    geometry: { type: 'Point' as const, coordinates: center(list) },
  }));
  // Besetzte Länder heißen auf der Karte auch so, wie Deutschland nach 1945.
  const byZone = new Map<string, { origin: string; by: string; list: number[] }>();
  for (const [p, by] of Object.entries(zones)) {
    const origin = owner(Number(p));
    const key = `${origin}|${by}`;
    (byZone.get(key) ?? byZone.set(key, { origin, by, list: [] }).get(key)!).list.push(Number(p));
  }
  const features = [...kept, ...set] as FeatureCollection['features'];
  for (const { origin, by, list } of byZone.values()) {
    if (!countries.has(origin) || !countries.has(by)) continue;
    const total = MODERN_OWNER.filter((_, p) => owner(p) === origin).length;
    if (list.length >= total * 0.5) {
      for (const [i, f] of features.entries()) if (f.properties!.id === origin) features[i] = { ...f, properties: { ...f.properties, name: `Besetztes ${countries.get(origin)!.name}` } };
    }
    features.push({ type: 'Feature', properties: { id: origin, name: `Zone: ${countries.get(by)!.name}`, rank: 8 }, geometry: { type: 'Point', coordinates: center(list) } });
  }
  if (dead.length) features.push({ type: 'Feature', properties: { id: '', name: 'Sperrzone', rank: 8 }, geometry: { type: 'Point', coordinates: center(dead.slice(0, 3)) } });
  return { type: 'FeatureCollection', features };
}
