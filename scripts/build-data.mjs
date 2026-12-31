// Lädt Natural Earth (gemeinfrei) und erzeugt die kompakten Kartendaten in src/data.
import fs from 'node:fs';
import path from 'node:path';
import mapshaper from 'mapshaper';

const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const CACHE = '.cache/ne';
const OUT = 'src/data';
fs.mkdirSync(CACHE, { recursive: true });

async function load(name) {
  const file = path.join(CACHE, `${name}.geojson`);
  if (!fs.existsSync(file)) {
    const res = await fetch(`${BASE}${name}.geojson`);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
const write = (name, data) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(data));
const point = (lon, lat, properties) => ({
  type: 'Feature',
  properties,
  geometry: { type: 'Point', coordinates: [+lon.toFixed(4), +lat.toFixed(4)] },
});
const collection = (features) => ({ type: 'FeatureCollection', features });
async function simplify(data, percent) {
  const out = await mapshaper.applyCommands(
    `-i in.geojson -simplify ${percent} keep-shapes -o out.geojson format=geojson precision=0.001`,
    { 'in.geojson': data },
  );
  return JSON.parse(out['out.geojson'].toString());
}

// Deutsche Sichtweise der Grenzen (z. B. Krim völkerrechtlich bei der Ukraine).
const raw = await load('ne_10m_admin_0_countries_deu');
const countries = raw.features.map((f) => {
  const p = f.properties;
  return {
    type: 'Feature',
    geometry: f.geometry,
    properties: {
      id: p.ADM0_A3,
      name: p.ADM0_A3 === 'TWN' ? 'Taiwan' : p.NAME_DE || p.NAME,
      pop: Math.max(0, p.POP_EST || 0),
      gdp: Math.max(0, p.GDP_MD || 0),
      color: p.MAPCOLOR9,
      lx: +p.LABEL_X.toFixed(3),
      ly: +p.LABEL_Y.toFixed(3),
      rank: p.LABELRANK,
    },
  };
});
const slim = await simplify(collection(countries), '12%');
write('countries.json', slim);

// Nachbarn: Staaten, die sich Grenzpunkte teilen.
const owners = new Map();
const neighbors = {};
for (const f of slim.features) {
  for (const [lon, lat] of f.geometry.coordinates.flat(f.geometry.type === 'Polygon' ? 1 : 2)) {
    const key = `${lon},${lat}`;
    const ids = owners.get(key) ?? owners.set(key, new Set()).get(key);
    for (const other of ids) {
      if (other === f.properties.id) continue;
      (neighbors[other] ??= new Set()).add(f.properties.id);
      (neighbors[f.properties.id] ??= new Set()).add(other);
    }
    ids.add(f.properties.id);
  }
}
write('neighbors.json', Object.fromEntries(Object.entries(neighbors).map(([id, set]) => [id, [...set].sort()])));
write('countryLabels.json', collection(countries.filter((c) => !['BRT', 'ESB', 'WSB', 'USG', 'BRI'].includes(c.properties.id)).map((c) => point(c.properties.lx, c.properties.ly, {
  id: c.properties.id, name: c.properties.name, rank: c.properties.rank,
}))));

const admin = await load('ne_10m_admin_1_states_provinces_lines');
write('admin1.json', await simplify(collection(admin.features.map((f) => ({
  type: 'Feature', properties: {}, geometry: f.geometry,
}))), '10%'));

const places = await load('ne_10m_populated_places');
write('cities.json', collection(places.features.map((f) => {
  const p = f.properties;
  return point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
    name: p.NAME_DE || p.NAME,
    alt: p.NAME,
    country: p.ADM0_A3,
    pop: Math.max(0, p.POP_MAX || 0),
    capital: p.ADM0CAP === 1 ? 1 : 0,
    zoom: p.MIN_ZOOM,
  });
})));

// Natural Earth hinkt an einzelnen Stellen hinterher.
const CLOSED = ['TXL'];
const ADDED = { airports: [point(13.5033, 52.3667, { name: 'Flughafen Berlin Brandenburg' })], ports: [] };
for (const kind of ['airports', 'ports']) {
  const data = await load(`ne_10m_${kind}`);
  const open = data.features.filter((f) => !CLOSED.includes(f.properties.iata_code));
  write(`${kind}.json`, collection([...open.map((f) =>
    point(f.geometry.coordinates[0], f.geometry.coordinates[1], { name: f.properties.name_de || f.properties.name })), ...ADDED[kind]]));
}
console.log('Kartendaten erzeugt in', OUT);
