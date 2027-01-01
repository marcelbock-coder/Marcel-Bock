import { BREAKAWAYS } from './data/breakaways';
import type { FeatureCollection, Point } from 'geojson';
import airportsRaw from './data/airports.json';
import citiesRaw from './data/cities.json';
import labelsRaw from './data/countryLabels.json';
import portsRaw from './data/ports.json';
import countriesRaw from './data/countries.json';
import wikidataRaw from './data/wikidata.json';
import { STATES, type Office, type StateInfo } from './data/states2026';

export interface Country { id: string; name: string; pop: number; gdp: number; color: number; lx: number; ly: number; rank: number }
export interface City { name: string; alt: string; country: string; pop: number; capital: number; zoom: number; lon: number; lat: number }
export interface Site { name: string; lon: number; lat: number; kind: 'Flughafen' | 'Hafen' }

export const countriesGeo = countriesRaw as unknown as FeatureCollection;
export const citiesGeo = citiesRaw as unknown as FeatureCollection<Point, Omit<City, 'lon' | 'lat'>>;
export const labelsGeo = labelsRaw as unknown as FeatureCollection;
export const airportsGeo = airportsRaw as unknown as FeatureCollection<Point, { name: string }>;
export const portsGeo = portsRaw as unknown as FeatureCollection<Point, { name: string }>;

export const countries = new Map<string, Country>(
  countriesGeo.features.map((f) => [(f.properties as Country).id, f.properties as Country]),
);
// Staaten, die erst im Spiel entstehen: Name und Farbe stehen fest, Zahlen liefert die Simulation.
BREAKAWAYS.forEach((b, i) => {
  const parent = countries.get(b.parent)!;
  countries.set(b.id, { ...parent, id: b.id, name: b.name, pop: 0, gdp: 0, color: ((parent.color + 2 + (i % 3)) % 13) + 1 });
});
// Rebellen eines jeden Staates, falls ein Bürgerkrieg ausbricht.
for (const c of [...countries.values()]) if (!c.id.startsWith('X_')) countries.set(`R_${c.id}`, { ...c, id: `R_${c.id}`, name: `Rebellen (${c.name})`, pop: 0, gdp: 0, color: ((c.color + 5) % 13) + 1, rank: 9 });
export const cities: City[] = citiesGeo.features.map((f) => ({
  ...f.properties, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1],
}));
const sites: Site[] = [
  ...airportsGeo.features.map((f) => toSite(f.properties.name, f.geometry.coordinates, 'Flughafen')),
  ...portsGeo.features.map((f) => toSite(f.properties.name, f.geometry.coordinates, 'Hafen')),
];
function toSite(name: string, [lon, lat]: number[], kind: Site['kind']): Site {
  return { name, lon, lat, kind };
}

export function distanceKm(a: { lon: number; lat: number }, b: { lon: number; lat: number }): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const sitesNear = (city: City, km = 40): Site[] => sites.filter((s) => distanceKm(city, s) <= km);
export const citiesOf = (id: string): City[] => cities.filter((c) => c.country === id).sort((a, b) => b.pop - a.pop);

const wikidata = wikidataRaw as unknown as Record<string, Office[]>;
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/\u2011/g, '-').replace(/\./g, '').toLowerCase();
/** Steht der Nachname auch in Wikidata beim selben Staat? */
export function inWikidata(id: string, name: string): boolean {
  const last = plain(name).split(' ').pop()!;
  return (wikidata[id] ?? []).some((o) => plain(o.name).includes(last));
}

/** Handgepflegte Daten haben Vorrang; Wikidata füllt nur Staaten ohne eigenen Eintrag. */
export function stateInfo(id: string): (StateInfo & { fromWikidata?: boolean }) | undefined {
  return STATES[id] ?? (wikidata[id] ? { offices: wikidata[id], fromWikidata: true } : undefined);
}
