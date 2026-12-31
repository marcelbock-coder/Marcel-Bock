import { useCallback, useEffect, useRef, useState } from 'react';
import neighbors from '../data/neighbors.json';
import { countries, stateInfo } from '../world';
import type { Command, Seed, World } from './types';
import SimWorker from './worker?worker&inline';
import type { ToWorker } from './worker';

const SAVE = 'zeitenwende.save';

export const seeds = (): Seed[] =>
  [...countries.values()].filter((c) => stateInfo(c.id) || c.id === 'DNK').map(({ id, name, pop, gdp, lx, ly }) => ({ id, name, pop, gdp, lx, ly }));

export function useSim() {
  const worker = useRef<Worker | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [speed, setSpeedState] = useState(0);
  const post = (m: ToWorker) => worker.current?.postMessage(m);

  useEffect(() => {
    const w = new SimWorker();
    w.onmessage = (e: MessageEvent<World>) => setWorld(e.data);
    worker.current = w;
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
      if (text) { setSpeedState(0); post({ type: 'load', world: JSON.parse(text) as World }); }
    },
    hasSave: () => readSave() !== null,
  };
}
const readSave = () => { try { return localStorage.getItem(SAVE); } catch { return null; } };
