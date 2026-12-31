import { useState } from 'react';
import { ALLIANCES } from '../data/states2026';
import { ZOOM_LEVELS, zoomLevel } from '../map/zoom';
import { countries, type City } from '../world';
import { Panel } from './Panel';
import { Search, type Hit } from './Search';
import { WorldMap, type Target } from './WorldMap';

const EPOCHS = ['1914', '1936', '1962', '1989', '2001'];

export function App() {
  const [countryId, setCountry] = useState<string | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const [alliance, setAlliance] = useState<string | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [zoom, setZoom] = useState(1.6);
  const [noStreets, setNoStreets] = useState(false);
  const level = zoomLevel(zoom);

  const fly = (lon: number, lat: number, z: number) => setTarget((t) => ({ lon, lat, zoom: z, key: (t?.key ?? 0) + 1 }));
  const openCountry = (id: string) => { setCountry(id); setCity(null); };
  const openCity = (c: City) => { setCountry(c.country); setCity(c); fly(c.lon, c.lat, 11.5); };
  const pick = (h: Hit) => {
    if ('city' in h) return openCity(h.city);
    openCountry(h.country.id);
    fly(h.country.lx, h.country.ly, 4.2);
  };

  return (
    <>
      <WorldMap selected={countryId} alliance={alliance} target={target} onZoom={setZoom} onCountry={openCountry} onCity={openCity} onStreetsMissing={() => setNoStreets(true)} />
      <header>
        <h1>Zeitenwende</h1>
        <label>Einstieg
          <select value="2026" onChange={() => {}}>
            <option value="2026">31.12.2026</option>
            {EPOCHS.map((y) => <option key={y} disabled>{y} (folgt)</option>)}
          </select>
        </label>
        <label>Ansicht
          <select value={alliance ?? ''} onChange={(e) => setAlliance(e.target.value || null)}>
            <option value="">Politisch</option>
            {ALLIANCES.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <Search onPick={pick} />
      </header>
      <nav aria-label="Zoomstufe">
        {ZOOM_LEVELS.map((l, i) => (
          <button key={l.name} className={i === level ? 'active' : ''} onClick={() => {
            const m = (window as unknown as { zwMap: { getCenter(): { lng: number; lat: number } } }).zwMap.getCenter();
            fly(city?.lon ?? m.lng, city?.lat ?? m.lat, l.goto);
          }}>{l.name}</button>
        ))}
      </nav>
      {noStreets && level === 3 && <div className="notice">Straßenkarte nicht erreichbar. Bitte Internetverbindung prüfen.</div>}
      {countryId && countries.has(countryId) && (
        <Panel countryId={countryId} city={city} onCity={openCity} onCountry={openCountry} onClose={() => { setCountry(null); setCity(null); }} />
      )}
    </>
  );
}
