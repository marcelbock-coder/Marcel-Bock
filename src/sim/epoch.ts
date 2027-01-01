// Der gewählte Zeiteinstieg. Beim Wechsel werden die epochenabhängigen Listen an Ort und Stelle ausgetauscht.
import { ALLIANCES } from '../data/states2026';
import { BREAKAWAYS } from '../data/breakaways';
import { BLOCS_1936, CITY_NAMES_1936, EXTRA_1936, owner1936, STATES_1936 } from '../data/epoch1936';
import provinceInfo from '../data/provinceInfo.json';
import { cities, citiesGeo, countries, type Country } from '../world';
import { buildGeo, setGeo, type Geo } from './geo';

export type Epoch = 2026 | 1936;
export const EPOCHS: Record<Epoch, string> = { 2026: '31. Dezember 2026', 1936: '1. Januar 1936' };

export const MODERN_OWNER: string[] = provinceInfo.map((p) => p.owner);
const modern = {
  countries: [...countries.values()].map((c) => ({ ...c })),
  alliances: [...ALLIANCES],
  breakaways: [...BREAKAWAYS],
  cities: citiesGeo.features.map((f) => ({ name: f.properties.name, country: f.properties.country })),
  nuclear: [] as string[],
};

let current: Epoch = 2026;
export const epoch = () => current;
export const startDate = () => (current === 1936 ? Date.UTC(1936, 0, 1) : Date.UTC(2026, 11, 31));

/** Staaten zur Auswahl, ohne etwas umzustellen. */
export const statesOf = (e: Epoch): { id: string; name: string }[] =>
  (e === 1936 ? STATES_1936.map(([id, name]) => ({ id, name })) : modern.countries.filter((c) => c.pop > 100000 && !c.id.startsWith('X_')))
    .slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));

/** Zu jeder Stadt der Staat, dem ihre Region in der Epoche gehört. */
function cityOwners(e: Epoch): string[] {
  if (e === 2026) return modern.cities.map((c) => c.country);
  return citiesGeo.features.map((f, i) => {
    const [x, y] = f.geometry.coordinates;
    const home = modern.cities[i].country;
    let best = '';
    let distance = Infinity;
    for (const p of provinceInfo) {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (p.owner === home && d < distance) { distance = d; best = p.name; }
    }
    return owner1936(home, best);
  });
}

export function geoFor(e: Epoch): Geo {
  const list = e === 1936 ? provinceInfo.map((p) => ({ ...p, owner: owner1936(p.owner, p.name) })) : provinceInfo;
  // Hauptstädte zählen nur, wenn das Land sie in der Epoche selbst hält.
  return buildGeo(list, cities.map((c, i) => ({ ...c, country: modern.cities[i].country })).filter((c) => c.capital));
}

export function setEpoch(e: Epoch): Geo {
  current = e;
  countries.clear();
  for (const c of modern.countries) countries.set(c.id, { ...c });
  if (e === 1936) {
    for (const [id, name, pop, gdp] of STATES_1936) {
      const base: Country = countries.get(id) ?? { ...countries.get('CHN')!, id, color: EXTRA_1936[id] ?? 3 };
      countries.set(id, { ...base, name, pop: pop * 1e6, gdp: gdp * 1000 });
    }
  }
  if (e === 1936) {
    for (const [id, name] of STATES_1936) {
      const c = countries.get(id)!;
      countries.set(`R_${id}`, { ...c, id: `R_${id}`, name: id === 'ESP' ? 'Nationalisten (Spanien)' : `Rebellen (${name})`, pop: 0, gdp: 0, color: ((c.color + 5) % 13) + 1, rank: 9 });
    }
  }
  ALLIANCES.splice(0, ALLIANCES.length, ...(e === 1936 ? BLOCS_1936 : modern.alliances));
  BREAKAWAYS.splice(0, BREAKAWAYS.length, ...(e === 1936 ? modern.breakaways.filter((b) => ['X_CAT', 'X_KUR', 'X_QUE'].includes(b.id)) : modern.breakaways));
  const owners = cityOwners(e);
  citiesGeo.features.forEach((f, i) => {
    const name = modern.cities[i].name;
    f.properties.name = cities[i].name = (e === 1936 && CITY_NAMES_1936[name]) || name;
    f.properties.country = cities[i].country = owners[i];
  });
  const geo = geoFor(e);
  setGeo(geo);
  return geo;
}
