import { useCallback, useEffect, useRef, useState } from 'react';
import neighbors from '../data/neighbors.json';
import provinceInfo from '../data/provinceInfo.json';
import { cities, countries, stateInfo } from '../world';
import { buildGeo, setGeo } from './geo';
import { createAdvisors } from './advisors';
import { createParties } from './politics';
import type { Command, Seed, World } from './types';
import SimWorker from './worker?worker&inline';
import type { ToWorker } from './worker';

const SAVE = 'zeitenwende.save';

export const seeds = (): Seed[] =>
  [...countries.values()].filter((c) => stateInfo(c.id) || c.id === 'DNK').map(({ id, name, pop, gdp, lx, ly }) => ({ id, name, pop, gdp, lx, ly }));

export const geo = () => buildGeo(provinceInfo, cities.filter((c) => c.capital));
setGeo(geo());

export function useSim() {
  const worker = useRef<Worker | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [speed, setSpeedState] = useState(0);
  const post = (m: ToWorker) => worker.current?.postMessage(m);

  useEffect(() => {
    const w = new SimWorker();
    w.onmessage = (e: MessageEvent<World>) => setWorld(e.data);
    worker.current = w;
    w.postMessage({ type: 'geo', geo: geo() } satisfies ToWorker);
    return () => w.terminate();
  }, []);

  const setSpeed = useCallback((daysPerSecond: number) => { setSpeedState(daysPerSecond); post({ type: 'speed', daysPerSecond }); }, []);
  return {
    world,
    speed,
    setSpeed,
    start: (player: string | null) => {
      setSpeedState(0);
      post({ type: 'new', seeds: seeds(), neighbors, seed: Date.now() % 2147483647, player });
    },
    send: (command: Command) => post({ type: 'command', command }),
    save: () => { try { localStorage.setItem(SAVE, JSON.stringify(world)); return true; } catch { return false; } },
    load: () => {
      const text = readSave();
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
      saved.baseline ??= saved.player ? { gdp: saved.nations[saved.player].gdp } : null;
      for (const n of Object.values(saved.nations)) n.parties ??= createParties(saved, n.id, n.democracy);
      setSpeedState(0);
      post({ type: 'load', world: saved });
    },
    hasSave: () => readSave() !== null,
  };
}
const readSave = () => { try { return localStorage.getItem(SAVE); } catch { return null; } };
