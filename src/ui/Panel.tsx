import { allBlocs } from '../sim/blocs';
import type { World } from '../sim/types';
import { epoch } from '../sim/epoch';
import { OFFICES_1936, PARTIES_1936 } from '../data/epoch1936';
import type { ReactNode } from 'react';
import { formatDay } from '../sim/calendar';
import { citiesOf, countries, inWikidata, sitesNear, stateInfo, type City } from '../world';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const people = (n: number) => (n >= 1e6 ? `${num.format(n / 1e6)} Mio.` : num.format(n));

interface Props { countryId: string; city: City | null; onCity: (c: City) => void; onCountry: (id: string) => void; onClose: () => void; newGovernment?: number | null; members?: Record<string, string[]>; ownBlocs?: World['ownBlocs']; name?: string; pop?: number; children?: ReactNode; cityExtra?: ReactNode }

export function Panel({ countryId, city, onCity, onCountry, onClose, newGovernment, members, ownBlocs, name, pop, children, cityExtra }: Props) {
  const country = countries.get(countryId);
  // 1936 gibt es eine eigene Liste; heutige Quellen gelten dafür nicht.
  const then = epoch() === 1936;
  const info = then ? (OFFICES_1936[countryId] ? { offices: OFFICES_1936[countryId], parties: PARTIES_1936[countryId]?.map((x) => x[0]), fromWikidata: false } : undefined) : stateInfo(countryId);
  if (city) {
    const sites = sitesNear(city);
    return (
      <aside className="panel">
        <button className="close" onClick={onClose} aria-label="Schließen">×</button>
        <h2>{city.name}</h2>
        {country && <button className="link" onClick={() => onCountry(countryId)}>{country.name}</button>}
        <dl><dt>Einwohner</dt><dd>{people(city.pop)}</dd><dt>Rang</dt><dd>{city.capital ? 'Hauptstadt' : 'Stadt'}</dd></dl>
        {cityExtra}
        <h3>Schlüsselobjekte im Umkreis von 40 km</h3>
        {sites.length ? <ul>{sites.map((s, i) => <li key={i}><span className="tag">{s.kind}</span> {s.name}</li>)}</ul> : <p className="muted">Keine Häfen oder Flughäfen erfasst.</p>}
      </aside>
    );
  }
  if (!country) return null;
  const capital = citiesOf(countryId).find((c) => c.capital);
  const blocs = allBlocs({ ownBlocs: ownBlocs ?? {} }).filter((a) => (members?.[a.id] ?? a.members).includes(countryId));
  return (
    <aside className="panel">
      <button className="close" onClick={onClose} aria-label="Schließen">×</button>
      <h2>{name ?? country.name}</h2>
      <div>{blocs.map((a) => <span key={a.id} className="tag" style={{ borderColor: a.color }}>{a.name}</span>)}</div>
      <dl>
        <dt>Einwohner</dt><dd>{people(pop ?? country.pop)}</dd>
        {!children && <><dt>BIP</dt><dd>{num.format(country.gdp / 1000)} Mrd. US-$</dd></>}
        {capital && <><dt>Hauptstadt</dt><dd><button className="link" onClick={() => onCity(capital)}>{capital.name}</button></dd></>}
      </dl>
      {children}
      <h3>Personen</h3>
      {newGovernment != null ? <p className="muted">Neue Regierung seit {formatDay(newGovernment)}. Die Personen vom Spielstart sind hier nicht mehr im Amt oder neu aufgestellt.</p> : info ? (
        <ul className="people">
          {info.offices.map((o) => (
            <li key={o.role + o.name}>
              <small>{o.role}</small>
              <strong>{o.name}</strong>
              {o.source ? <a href={o.source} target="_blank" rel="noreferrer">belegt</a> : <span className="muted">{!then && (info.fromWikidata || inWikidata(countryId, o.name)) ? 'Wikidata' : 'ungeprüft'}</span>}
            </li>
          ))}
        </ul>
      ) : <p className="muted">Noch nicht erfasst.</p>}
      {info?.parties && <><h3>Parteien</h3><ul>{info.parties.map((p) => <li key={p}>{p}</li>)}</ul></>}
      <h3>Größte Städte</h3>
      <ul>{citiesOf(countryId).slice(0, 6).map((c) => <li key={c.name + c.lon}><button className="link" onClick={() => onCity(c)}>{c.name}</button></li>)}</ul>
    </aside>
  );
}
