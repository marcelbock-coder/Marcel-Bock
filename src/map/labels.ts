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
export function movedLabels(moved: Record<number, string>): FeatureCollection {
  const owner = (p: number) => moved[p] ?? MODERN_OWNER[p];
  const changed = new Set(Object.keys(moved).flatMap((p) => [MODERN_OWNER[Number(p)], moved[Number(p)]]));
  const land = new Map<string, number[]>();
  MODERN_OWNER.forEach((_, p) => { if (changed.has(owner(p))) (land.get(owner(p)) ?? land.set(owner(p), []).get(owner(p))!).push(p); });
  const kept = labelsGeo.features.filter((f) => !changed.has((f.properties as { id: string }).id));
  const set = [...land].filter(([id]) => countries.has(id)).map(([id, list]) => ({
    type: 'Feature' as const, properties: { id, name: countries.get(id)!.name, rank: countries.get(id)!.rank },
    geometry: { type: 'Point' as const, coordinates: center(list) },
  }));
  return { type: 'FeatureCollection', features: [...kept, ...set] };
}
