import { foesOf } from '../sim/war';
// Heerführung: Überblick über die eigenen Verbände und Neuaufstellung.
import { composition, done, KINDS, mayRaise, homeBase, raiseCost, type Kind } from '../sim/forces';
import { mayResearch, pace, PROJECTS, type Project } from '../sim/research';
import { provinces } from '../sim/geo';
import type { Command, World } from '../sim/types';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function Forces({ world, send, onPoint }: { world: World; send: (c: Command) => void; onPoint: (province: number) => void }) {
  const me = world.player!;
  const own = world.armies.filter((a) => a.nation === me);
  const places = [...new Set(own.map((a) => a.at))];
  const plan = composition(world, me);
  return (
    <div className="forces">
      <b>Heerführung</b>
      <label className="check"><input type="checkbox" checked={world.generals} onChange={(e) => send({ type: 'generals', on: e.target.checked })} /> Generäle führen meine Armeen</label>
      {!foesOf(world, me).length && <small>Im Frieden steht dein Heer in den Kasernen. Bei Kriegsbeginn rücken aus: {(Object.keys(KINDS) as Kind[]).filter((k) => plan[k]).map((k) => `${plan[k]} ${KINDS[k].name}`).join(', ')}. Zusätzlich kannst du jetzt schon aufstellen.</small>}
      {(Object.keys(KINDS) as Kind[]).filter((k) => world.epoch !== 1936 || k !== 'robot').map((k) => {
        const at = homeBase(world, me, k);
        const why = at === undefined ? 'Dir fehlt dafür eine Küste.' : mayRaise(world, me, k, at);
        return (
          <div key={k} className="recruit">
            <span><b>{KINDS[k].name}: {own.filter((a) => a.kind === k).length} im Einsatz</b><small>{why ?? KINDS[k].text}</small></span>
            <button disabled={!!why} onClick={() => send({ type: 'recruit', kind: k })}>Aufstellen<small>{num.format(raiseCost(world, me, k) / 1000)} Mrd. $</small></button>
          </div>
        );
      })}
      {places.length > 0 && <small>Standorte (antippen, dann die Marke anklicken):</small>}
      <div>{places.map((p) => <button key={p} className="link" onClick={() => onPoint(p)}>{provinces()[p].name} ({own.filter((a) => a.at === p).length})</button>)}</div>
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
            <span><b>{PROJECTS[p].name}</b><small>{why ?? PROJECTS[p].text}</small>{active && <progress max={PROJECTS[p].cost} value={r.progress} />}</span>
            <button disabled={!!why || active} onClick={() => send({ type: 'research', project: p })}>{active ? 'läuft' : 'Forschen'}<small>{done(world, me, p) ? '✓' : speed > 0 ? `${Math.ceil((PROJECTS[p].cost - (active ? r.progress : 0)) / speed)} Mon.` : 'kein Etat'}</small></button>
          </div>
        );
      })}
    </div>
  );
}
