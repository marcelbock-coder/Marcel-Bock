import { freshMind } from './mind';
import { standingArmy } from './war';
import { useCallback, useEffect, useRef, useState } from 'react';
import neighbors from '../data/neighbors.json';
import provinceInfo from '../data/provinceInfo.json';
import { cities, countries, stateInfo } from '../world';
import { epoch, setEpoch, type Epoch } from './epoch';
import { provinces } from './geo';
import { STATES_1936 } from '../data/epoch1936';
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
// Das Wissen der lernenden KI gilt über alle Partien hinweg.
const MIND = 'zeitenwende.ki';

export const seeds = (era: Epoch = 2026): Seed[] =>
  [...countries.values()]
    .filter((c) => (era === 1936 ? STATES_1936.some(([id]) => id === c.id) : !c.id.startsWith('X_') && !c.id.startsWith('R_') && (stateInfo(c.id) || c.id === 'DNK')))
    .map(({ id, name, pop, gdp, lx, ly }) => ({ id, name, pop, gdp, lx, ly }));

/** Wer grenzt an wen? Für 1936 aus den Regionen abgeleitet. */
export function neighborsOf(era: Epoch): World['neighbors'] {
  if (era === 2026) return neighbors;
  const near: Record<string, Set<string>> = {};
  for (const p of provinces()) for (const q of p.n) {
    const other = provinces()[q].owner;
    if (other !== p.owner) (near[p.owner] ??= new Set()).add(other);
  }
  return Object.fromEntries(Object.entries(near).map(([id, set]) => [id, [...set]]));
}
setEpoch(2026);

export function useSim() {
  const worker = useRef<Worker | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [speed, setSpeedState] = useState(0);
  const post = (m: ToWorker) => worker.current?.postMessage(m);
  const [saveFailed, setSaveFailed] = useState(false);
  const latest = useRef<World | null>(null);
  const paused = useRef(true);
  const savedMonth = useRef('');
  const savedMind = useRef('');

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
    w.onmessage = (e: MessageEvent<World>) => {
      // Nachzügler aus dem vorigen Zeiteinstieg verwerfen.
      if (e.data.epoch !== epoch()) return;
      latest.current = e.data; autosave(paused.current); setWorld(e.data);
      const known = `${e.data.seed}|${Math.floor(e.data.day / 90)}|${e.data.mind.made}|${Object.keys(e.data.mind.stats).length}`;
      if (known !== savedMind.current) {
        savedMind.current = known;
        try { localStorage.setItem(MIND, JSON.stringify(e.data.mind)); } catch { /* ohne Speicher lernt sie nur in dieser Partie */ }
      }
    };
    worker.current = w;
    w.postMessage({ type: 'epoch', epoch: 2026 } satisfies ToWorker);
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
    start: (era: Epoch, player: string | null, level: Level = 'offizier', ironman = false) => {
      latest.current = null;
      setWorld(null);
      setEpoch(era);
      post({ type: 'epoch', epoch: era });
      paused.current = true;
      savedMonth.current = '';
      setSpeedState(0);
      post({ type: 'new', seeds: seeds(era), neighbors: neighborsOf(era), seed: Date.now() % 2147483647, player, level, ironman, mind: readMind() });
    },
    send: (command: Command) => post({ type: 'command', command }),
    save: () => { try { localStorage.setItem(SAVE, JSON.stringify(world)); return true; } catch { return false; } },
    load: (ironman = false) => {
      const text = readSave(ironman ? IRON : SAVE);
      if (!text) return;
      const saved = JSON.parse(text) as World;
      saved.epoch ??= 2026;
      latest.current = null;
      setWorld(null);
      setEpoch(saved.epoch);
      post({ type: 'epoch', epoch: saved.epoch });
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
      saved.nukes ??= [];
      saved.research ??= {};
      saved.pledges ??= {};
      saved.capitals ??= {};
      saved.lost ??= {};
      saved.mails ??= [];
      saved.dead ??= {};
      saved.laws ??= [];
      saved.wedges ??= {};
      if (!saved.plants && saved.player && !saved.wars.length) standingArmy(saved, saved.player);
      saved.plants ??= {};
      saved.builds ??= [];
      saved.loot ??= 0;
      saved.conference ??= null;
      saved.mind ??= readMind() ?? freshMind();
      saved.fallen ??= 0;
      saved.mood ??= {};
      saved.policies ??= {};
      saved.upgrades ??= {};
      saved.sieges ??= {};
      saved.tactics ??= {};
      saved.legacy ??= [];
      saved.seized ??= {};
      saved.surges ??= [];
      saved.ownBlocs ??= {};
      saved.integrations ??= [];
      saved.exclaves ??= [];
      for (const a of saved.armies) a.kind ??= 'land';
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
const readMind = () => { try { return JSON.parse(readSave(MIND) ?? 'null'); } catch { return null; } };
const readSave = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
