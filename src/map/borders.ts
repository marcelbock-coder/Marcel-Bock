// Grenzlinien aus den Provinzen: Nötig, sobald Land den Besitzer gewechselt hat.
import type { FeatureCollection } from 'geojson';
import provincesRaw from '../data/provinces.json';
import { provinces } from '../sim/geo';

type Ring = [number, number][];
interface Segment { line: [number, number][]; owners: number[] }
let segments: Segment[] | null = null;

/** Jede Kante der Provinzumrisse einmal, mit den angrenzenden Provinzen. */
function edges(): Segment[] {
  if (segments) return segments;
  const found = new Map<string, Segment>();
  const shapes = (provincesRaw as unknown as { features: { geometry: { type: string; coordinates: unknown } }[] }).features;
  shapes.forEach((f, i) => {
    const polygons = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as Ring[][];
    for (const ring of polygons.flat()) {
      for (let k = 1; k < ring.length; k++) {
        const a = `${ring[k - 1]}`;
        const b = `${ring[k]}`;
        const key = a < b ? `${a};${b}` : `${b};${a}`;
        const hit = found.get(key);
        if (hit) hit.owners.push(i);
        else found.set(key, { line: [ring[k - 1], ring[k]], owners: [i] });
      }
    }
  });
  return (segments = [...found.values()]);
}

/** Landesgrenzen und Küsten nach heutigem Besitz. moved: Provinzen mit neuem Eigentümer. */
export function borderLines(moved: Record<number, string>): FeatureCollection {
  const owner = (p: number) => moved[p] ?? provinces()[p].owner;
  const byPair = new Map<string, [number, number][][]>();
  for (const s of edges()) {
    const a = owner(s.owners[0]);
    const b = s.owners.length > 1 ? owner(s.owners[1]) : '';
    if (a === b) continue;
    const key = `${a}|${b}`;
    (byPair.get(key) ?? byPair.set(key, []).get(key)!).push(s.line);
  }
  return {
    type: 'FeatureCollection',
    features: [...byPair].map(([key, lines]) => {
      const [a, b] = key.split('|');
      return { type: 'Feature', properties: { a, b }, geometry: { type: 'MultiLineString', coordinates: lines } };
    }),
  };
}
