import { useCallback, useEffect, useRef, useState } from 'react';
import neighbors from '../data/neighbors.json';
import provinceInfo from '../data/provinceInfo.json';
import { cities, countries, stateInfo } from '../world';
import { buildGeo, setGeo } from './geo';
import { createBlocs } from './blocs';
import { createAdvisors } from './advisors';
import { formatDay } from './calendar';
import type { Level } from './levels';
import { createParties } from './politics';
import type { Command, Seed, World } from './types';
import SimWorker from './worker?worker&inline';
import type { ToWorker } from './worker';

const SAVE = 'zeitenwende.save';
// Ironman hat einen eigenen Platz, damit normales Speichern ihn nie überschreibt.
const IRON = 'zeitenwende.ironman';

export const seeds = (): Seed[] =>
  [...countries.values()].filter((c) => stateInfo(c.id) || c.id === 'DNK').map(({ id, name, pop, gdp, lx, ly }) => ({ id, name, pop, gdp, lx, ly }));

export const geo = () => buildGeo(provinceInfo, cities.filter((c) => c.capital));
setGeo(geo());

export function useSim() {
  const worker = useRef<Worker | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [speed, setSpeedState] = useState(0);
  const post = (m: ToWorker) => worker.current?.postMessage(m);
  const [saveFailed, setSaveFailed] = useState(false);
  const latest = useRef<World | null>(null);
  const paused = useRef(true);
  const savedMonth = useRef('');

  // Ironman speichert selbst: bei jedem Monatswechsel, in der Pause und beim Verlassen.
  const autosave = useCallback((force: boolean) => {
    const w = latest.current;
    if (!w?.ironman || !w.player) return;
    const month = formatDay(w.day).slice(3);
    if (!force && month === savedMonth.current) return;
    savedMonth.current = month;
    try { localStorage.setItem(IRON, JSON.stringify(w)); setSaveFailed(false); } catch { setSaveFailed(true); }
  }, []);

  useEffect(() => {
    const w = new SimWorker();
    w.onmessage = (e: MessageEvent<World>) => { latest.current = e.data; autosave(paused.current); setWorld(e.data); };
    worker.current = w;
    w.postMessage({ type: 'geo', geo: geo() } satisfies ToWorker);
    const leave = () => autosave(true);
    window.addEventListener('pagehide', leave);
    return () => { window.removeEventListener('pagehide', leave); w.terminate(); };
  }, [autosave]);

  const setSpeed = useCallback((daysPerSecond: number) => { paused.current = !daysPerSecond; setSpeedState(daysPerSecond); post({ type: 'speed', daysPerSecond }); }, []);
  return {
    world,
    speed,
    setSpeed,
    saveFailed,
    start: (player: string | null, level: Level = 'offizier', ironman = false) => {
      paused.current = true;
      savedMonth.current = '';
      setSpeedState(0);
      post({ type: 'new', seeds: seeds(), neighbors, seed: Date.now() % 2147483647, player, level, ironman });
    },
    send: (command: Command) => post({ type: 'command', command }),
    save: () => { try { localStorage.setItem(SAVE, JSON.stringify(world)); return true; } catch { return false; } },
    load: (ironman = false) => {
      const text = readSave(ironman ? IRON : SAVE);
      if (!text) return;
      const saved = JSON.parse(text) as World;
      // Spielstände aus Phase 2 kennen noch keinen Krieg.
      Object.assign(saved, { wars: saved.wars ?? [], armies: saved.armies ?? [], control: saved.control ?? {}, owner: saved.owner ?? {}, generals: saved.generals ?? true, nextId: saved.nextId ?? 1 });
      for (const war of saved.wars) war.quota ??= {};
      // Ältere Spielstände: Parteien, Berater und Chronik nachrüsten.
      saved.advisors ??= saved.player ? createAdvisors(saved) : [];
      saved.seen ??= [];
      saved.chronicle ??= [];
      saved.history ??= [];
      saved.attacked ??= false;
      saved.level ??= 'offizier';
      saved.ironman = ironman;
      saved.intel ??= {};
      saved.battles ??= [];
      saved.captures ??= [];
      saved.treaties ??= {};
      saved.born ??= {};
      saved.resistance ??= {};
      saved.access ??= {};
      saved.renamed ??= {};
      saved.referendum ??= {};
      saved.blocs ??= createBlocs();
      saved.applications ??= [];
      saved.left ??= {};
      saved.tributes ??= [];
      for (const n of Object.values(saved.nations)) { n.agency ??= 0; n.spyReady ??= 0; }
      saved.baseline ??= saved.player ? { gdp: saved.nations[saved.player].gdp } : null;
      for (const n of Object.values(saved.nations)) n.parties ??= createParties(saved, n.id, n.democracy);
      paused.current = true;
      savedMonth.current = '';
      setSpeedState(0);
      post({ type: 'load', world: saved });
    },
    hasSave: (ironman = false) => readSave(ironman ? IRON : SAVE) !== null,
  };
}
const readSave = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
