import { ALLIANCES } from '../data/states2026';
import { conditions, mayApply } from '../sim/blocs';
import { formatDay } from '../sim/calendar';
import type { Command, World } from '../sim/types';

export function Blocs({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  return (
    <section className="blocs">
      <h3>Bündnisse</h3>
      {ALLIANCES.map((a) => {
        const member = world.blocs[a.id].includes(me);
        const pending = world.applications.find((x) => x.id === me && x.bloc === a.id);
        return (
          <details key={a.id}>
            <summary>{a.name} <strong>{member ? 'Mitglied' : pending ? 'Antrag läuft' : ''}</strong></summary>
            {member ? (
              <button onClick={() => { if (window.confirm(`${a.name} wirklich verlassen? Die Mitglieder werden das übel nehmen.`)) send({ type: 'bloc', bloc: a.id, move: 'leave' }); }}>Austreten</button>
            ) : pending ? <p className="muted">Entscheidung am {formatDay(pending.due)}.</p> : (
              <>
                <ul>{conditions(world, me, a.id).map((c) => <li key={c.text} className={c.met ? 'good' : 'bad'}>{c.met ? '✓' : '✗'} {c.text}</li>)}</ul>
                <button disabled={!mayApply(world, me, a.id)} onClick={() => send({ type: 'bloc', bloc: a.id, move: 'apply' })}>Aufnahme beantragen</button>
              </>
            )}
          </details>
        );
      })}
    </section>
  );
}
