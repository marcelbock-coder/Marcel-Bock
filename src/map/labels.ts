// Ländernamen dorthin setzen, wo das Land nach Gebietsverlusten noch liegt.
import type { FeatureCollection } from 'geojson';
import { coreOf, provinces } from '../sim/geo';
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

export function movedLabels(moved: Record<number, string>): FeatureCollection {
  const losers = new Set(Object.keys(moved).map((p) => provinces()[Number(p)].owner));
  // Neu entstandene Staaten bekommen einen eigenen Namen auf der Karte.
  const born = [...new Set(Object.values(moved))].filter((id) => id.startsWith('X_')).map((id) => ({
    type: 'Feature' as const, properties: { id, name: countries.get(id)!.name, rank: 5 },
    geometry: { type: 'Point' as const, coordinates: center(Object.keys(moved).map(Number).filter((p) => moved[p] === id)) },
  }));
  return {
    type: 'FeatureCollection',
    features: (born as FeatureCollection['features']).concat(labelsGeo.features.flatMap((f) => {
      const id = (f.properties as { id: string }).id;
      if (!losers.has(id)) return [f];
      const land = coreOf(id).filter((p) => !moved[p] || moved[p] === id);
      return land.length ? [{ ...f, geometry: { type: 'Point' as const, coordinates: center(land) } }] : [];
    })),
  };
}
