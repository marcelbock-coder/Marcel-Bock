import { ConferencePanel } from './Conference';
import { MetroPanel } from './City';
import { Hud } from './Hud';
import { allBlocs } from '../sim/blocs';
import { useMemo, useState } from 'react';
import { warMap } from '../map/warLayers';
import { provinces } from '../sim/geo';
import { formatDay } from '../sim/calendar';
import { peek } from '../sim/relations';
import { useSim } from '../sim/useSim';
import { NationView, Newspaper, StartDialog, type NewGame } from './Game';
import { Tutorial } from './Tutorial';
import { Surrender } from './Peace';
import { chosenArmies, Orders, type Selection } from './Orders';
import { ALLIANCES } from '../data/states2026';
import { ZOOM_LEVELS, zoomLevel } from '../map/zoom';
import { countries, type City } from '../world';
import { Panel } from './Panel';
import { Search, type Hit } from './Search';
import { WorldMap, type Target } from './WorldMap';

const LATER = ['1914', '1962', '1989', '2001'];

export function App() {
  const [countryId, setCountry] = useState<string | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const [alliance, setAlliance] = useState<string | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [zoom, setZoom] = useState(1.6);
  const [noStreets, setNoStreets] = useState(false);
  const [note, setNote] = useState('');
  const level = zoomLevel(zoom);
  const sim = useSim();
  const { world } = sim;
  const [started, setStarted] = useState(false);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [focusWar, setFocusWar] = useState<number | null>(null);
  const chosen = useMemo(() => chosenArmies(world, selection), [world, selection]);
  const [brush, setBrush] = useState<string | null>(null);
  const table = started && world?.player ? world.conference : null;
  const war = useMemo(() => {
    const map = warMap(world, chosen);
    if (!table || !world) return map;
    // Während der Siegerkonferenz zeigt die Karte den Entwurf.
    const draft: Record<string, string> = { ...table.claims, ...Object.fromEntries(table.shifts.flatMap((x) => x.land.map((p) => [p, x.to]))) };
    const held = [...map.held.filter((h) => !(h.i in draft)), ...Object.entries(draft).map(([i, holder]) => ({ i: +i, holder, occupied: false, mine: holder === world.player }))];
    return { ...map, held };
  }, [world, chosen, table]);
  // Ansicht "Beziehungen" zeigt das Verhältnis zum gewählten oder eigenen Staat.
  const focus = alliance === 'relations' ? (countryId ?? world?.player ?? null) : null;
  const relations = world && focus && world.nations[focus]
    ? { own: focus, values: Object.fromEntries(Object.keys(world.nations).map((id) => [id, Math.round(peek(world, focus, id).value)])) }
    : null;
  const [tutorial, setTutorial] = useState(false);
  const begin = ({ era, player, level: difficulty, ironman, tutorial: guide }: NewGame) => {
    sim.start(era, player, difficulty, ironman);
    setSelection(null);
    setStarted(true);
    setTutorial(guide);
    setAlliance(null);
    setFocusWar(null);
    setCountry(null);
    if (player) pick({ country: countries.get(player)! });
  };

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
      <WorldMap selected={countryId} alliance={alliance} blocs={world?.blocs} renamed={world?.renamed} relations={relations} target={target} onZoom={setZoom} onCountry={openCountry} onCity={openCity} onStreetsMissing={() => setNoStreets(true)}
        war={war} ordering={chosen.length > 0 || focusWar !== null || (!!table && !!brush)}
        onArmy={(nation, ids) => {
          if (nation !== world?.player) return openCountry(nation);
          // Beim Anklicken ist zunächst die ganze Marke gewählt.
          const group = world.armies.filter((a) => ids.includes(a.id));
          if (group.length) setSelection({ at: group[0].at, via: '', counts: { [group[0].kind]: group.length } });
        }}
        onProvince={(to) => {
          if (focusWar !== null) { sim.send({ type: 'focus', war: focusWar, province: to }); setFocusWar(null); return; }
          if (table && brush && !chosen.length) { sim.send({ type: 'conference', act: 'claim', regions: [to], to: brush }); return; }
          sim.send({ type: 'order', armies: chosen, to, via: selection?.via || undefined }); setSelection(null);
        }} />
      {world && started && selection && <Orders world={world} sel={selection} onChange={setSelection} send={sim.send} />}
      <header>
        <h1>Zeitenwende</h1>
        <label>Einstieg
          {/* Gewechselt wird über eine neue Partie. */}
          <select value={world?.epoch ?? 2026} onChange={() => setStarted(false)}>
            <option value={2026}>31.12.2026</option>
            <option value={1936}>01.01.1936</option>
            {LATER.map((y) => <option key={y} disabled>{y} (folgt)</option>)}
          </select>
        </label>
        <label>Ansicht
          <select value={alliance ?? ''} onChange={(e) => setAlliance(e.target.value || null)}>
            <option value="">Politisch</option>
            <option value="relations">Beziehungen</option>
            {(world ? allBlocs(world) : ALLIANCES).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        {world && (
          <div className="clock">
            <strong>{formatDay(world.day)}</strong>
            {([['⏸', 0, 'Pause'], ['▶', 1, '1 Tag je Sekunde'], ['▶▶', 7, '1 Woche je Sekunde'], ['▶▶▶', 30, '1 Monat je Sekunde']] as const).map(([icon, days, title]) => (
              <button key={days} title={title} aria-label={title} className={sim.speed === days ? 'active' : ''} onClick={() => sim.setSpeed(days)}>{icon}</button>
            ))}
            {world.ironman
              ? <small title="Speichert jeden Monat, in der Pause und beim Schließen">Ironman</small>
              : <button onClick={() => { setNote(sim.save() ? 'Gespeichert' : 'Speichern nicht möglich'); setTimeout(() => setNote(''), 2000); }}>Speichern</button>}
            <button onClick={() => { sim.setSpeed(0); setStarted(false); }}>Neu</button>
            {note && <small>{note}</small>}
            {sim.saveFailed && <small className="bad">Ironman kann nicht speichern</small>}
          </div>
        )}
        <Search onPick={pick} />
      </header>
      {world?.player && started && <Hud world={world} />}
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
        <Panel countryId={countryId} city={city} onCity={openCity} onCountry={openCountry} onClose={() => { setCountry(null); setCity(null); }}
          newGovernment={world?.nations[countryId]?.newGovernment} members={world?.blocs} ownBlocs={world?.ownBlocs} name={world?.nations[countryId]?.name} pop={world?.nations[countryId]?.pop}
          cityExtra={world && city ? <MetroPanel world={world} name={city.name} send={sim.send} /> : null}>
          {world?.nations[countryId] && <NationView world={world} id={countryId} send={sim.send} onCountry={openCountry} />}
        </Panel>
      )}
      {world && table && <ConferencePanel key={table.due} world={world} send={sim.send} brush={brush} onBrush={setBrush} />}
      {world && started && <Surrender world={world} send={sim.send} />}
      {world && started && <Newspaper world={world} onCountry={openCountry} send={sim.send}
        front={{ choosing: focusWar, onChooseFocus: setFocusWar, onPoint: (p) => fly(provinces()[p].x, provinces()[p].y, 5.5) }}
        onShow={(w) => { const a = world.armies.find((x) => x.nation === w.defenders[0]) ?? world.armies.find((x) => x.nation === w.attackers[0]); if (a) fly(provinces()[a.at].x, provinces()[a.at].y, 4.8); }} />}
      {started && tutorial && world && <Tutorial world={world} country={countryId} running={sim.speed > 0} onDone={() => setTutorial(false)} />}
      {!started && <StartDialog onStart={begin} onLoad={sim.hasSave() ? () => { sim.load(); setStarted(true); setTutorial(false); } : null}
        onIronman={sim.hasSave(true) ? () => { sim.load(true); setStarted(true); setTutorial(false); } : null} />}
    </>
  );
}
