import { foesOf } from '../sim/war';
// Heerführung: Überblick über die eigenen Verbände und Neuaufstellung.
import { composition, done, KINDS, levelOf, type Kind } from '../sim/forces';
import { costOf, mayResearch, pace, PROJECTS, type Project } from '../sim/research';
import { TroopPlan } from './TroopPlan';
import type { Command, World } from '../sim/types';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function Forces({ world, send, onPoint }: { world: World; send: (c: Command) => void; onPoint: (province: number) => void }) {
  const me = world.player!;
  const own = world.armies.filter((a) => a.nation === me);
  const plan = composition(world, me);
  return (
    <div className="forces">
      <b>Heerführung</b>
      <label className="check"><input type="checkbox" checked={world.generals} onChange={(e) => send({ type: 'generals', on: e.target.checked })} /> Generäle führen meine Armeen</label>
      {!foesOf(world, me).length && <small>Im Frieden steht dein Heer in den Kasernen. Bei Kriegsbeginn rücken aus: {(Object.keys(KINDS) as Kind[]).filter((k) => plan[k]).map((k) => `${plan[k]} ${KINDS[k].name}`).join(', ')}.</small>}
      <small>{(Object.keys(KINDS) as Kind[]).filter((k) => own.some((a) => a.kind === k)).map((k) => `${own.filter((a) => a.kind === k).length} ${KINDS[k].name}`).join(', ') || 'Keine Verbände im Feld.'} Neue Truppen baust du unter „Aufrüsten“.</small>
      <TroopPlan world={world} send={send} onPoint={onPoint} />
    </div>
  );
}

export function Research({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  const r = world.research[me] ?? { active: null, progress: 0, done: [] };
  const speed = pace(world, me);
  return (
    <div className="forces">
      <b>Forschung</b>
      <small>Tempo {num.format(speed)} Punkte im Monat (Forschungsetat und Technik; im Krieg anderthalbfach).</small>
      {(Object.keys(PROJECTS) as Project[]).filter((p) => world.epoch !== 1936 || p !== 'robotics').map((p) => {
        const why = mayResearch(world, me, p);
        const active = r.active === p;
        return (
          <div key={p} className="recruit">
            <span><b>{PROJECTS[p].name}{levelOf(world, me, p) ? ` · Stufe ${levelOf(world, me, p)}` : ''}</b><small>{why ?? PROJECTS[p].text}</small>{active && <progress max={costOf(world, me, p)} value={r.progress} />}</span>
            <button disabled={!!why || active} onClick={() => send({ type: 'research', project: p })}>{active ? 'läuft' : levelOf(world, me, p) ? 'Nächste Stufe' : 'Forschen'}<small>{why && done(world, me, p) ? '✓' : speed > 0 ? `${Math.ceil((costOf(world, me, p) - (active ? r.progress : 0)) / speed)} Mon.` : 'kein Etat'}</small></button>
          </div>
        );
      })}
    </div>
  );
}
