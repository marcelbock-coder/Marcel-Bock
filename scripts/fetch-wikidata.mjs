// Holt Staats- und Regierungschefs aller Staaten aus Wikidata (CC0) nach src/data/wikidata.json.
import fs from 'node:fs';

const query = `
SELECT ?iso ?role ?personLabel WHERE {
  ?state wdt:P31 wd:Q3624078; wdt:P298 ?iso.
  { ?state wdt:P35 ?person. BIND("Staatsoberhaupt" AS ?role) }
  UNION { ?state wdt:P6 ?person. BIND("Regierungschef/in" AS ?role) }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "de,mul,en". }
}`;
const res = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query), {
  headers: { 'User-Agent': 'zeitenwende-datenimport/0.1', Accept: 'application/sparql-results+json' },
});
if (!res.ok) throw new Error(`Wikidata: HTTP ${res.status}`);
const out = {};
for (const row of (await res.json()).results.bindings) {
  const offices = (out[row.iso.value] ??= []);
  const entry = { role: row.role.value, name: row.personLabel.value };
  if (!offices.some((x) => x.role === entry.role && x.name === entry.name)) offices.push(entry);
}
// Natural Earth weicht bei wenigen Kürzeln von ISO ab.
for (const [iso, ne] of [['SSD', 'SDS'], ['PSE', 'PSX'], ['ESH', 'SAH']]) {
  if (out[iso]) { out[ne] = out[iso]; delete out[iso]; }
}
fs.writeFileSync('src/data/wikidata.json', JSON.stringify(out, null, 1));
console.log(`${Object.keys(out).length} Staaten gespeichert`);
