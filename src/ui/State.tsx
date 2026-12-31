import { heldLands, resistCost } from '../sim/resistance';
import { approval, nameOptions, ready } from '../sim/names';
import type { Command, World } from '../sim/types';

export function StateForm({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  const n = world.nations[me];
  const free = ready(world, me);
  const regime = n.democracy ? 'Autoritäre Führung einführen' : 'Zur Demokratie zurückkehren';
  return (
    <section className="blocs">
      <h3>Staat und Name</h3>
      <div className="row"><span>Staatsform</span><strong>{n.democracy ? 'Demokratie' : 'Autoritär'}</strong></div>
      <details>
        <summary>Volksabstimmung</summary>
        {!free && <p className="muted">Die nächste Abstimmung ist erst zwei Jahre nach der letzten möglich.</p>}
        <p className="muted">Namensvorschläge nach der Lage deines Landes. In Klammern die erwartete Zustimmung.</p>
        {nameOptions(world, me).map((o) => (
          <div key={o.name} className="option">
            <button disabled={!free || !o.allowed} onClick={() => send({ type: 'rename', name: o.name })}>{o.name}{o.allowed ? ` (${approval(world, me, o.bonus)} %)` : ''}</button>
            {!o.allowed && <small>{o.why}</small>}
          </div>
        ))}
        <p className="muted">{n.democracy ? 'Ohne Wahlen mehr Ruhe, aber Demokratien wenden sich ab und die EU-Mitgliedschaft endet.' : 'Die Demokratien begrüßen die Rückkehr.'}</p>
        <button disabled={!free} onClick={() => { if (window.confirm(`${regime}? Darüber stimmt das Volk ab.`)) send({ type: 'regime' }); }}>{regime}</button>
      </details>
    </section>
  );
}

const bn = (v: number) => `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v / 1000)} Mrd. $`;

/** Widerstand in den Gebieten, die der Spieler hält. */
export function Unrest({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  const held = heldLands(world).filter((g) => g.holder === me);
  if (!held.length) return null;
  return (
    <section className="blocs">
      <h3>Widerstand</h3>
      {held.map((g) => (
        <div key={g.origin} className="option">
          <div>{world.nations[g.origin].name} ({g.land.length} Regionen): <strong>{Math.min(100, Math.round(world.resistance[g.origin] ?? 0))} %</strong></div>
          <button onClick={() => send({ type: 'resist', target: g.origin, how: 'crush' })}>Niederschlagen ({bn(resistCost(world, me, 'crush'))}, Ansehen sinkt)</button>
          <button onClick={() => send({ type: 'resist', target: g.origin, how: 'concede' })}>Zugeständnisse ({bn(resistCost(world, me, 'concede'))})</button>
        </div>
      ))}
      <small>Bei 100 % kommt es zum Aufstand.</small>
    </section>
  );
}
