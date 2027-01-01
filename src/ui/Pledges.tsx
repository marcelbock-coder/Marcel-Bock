// Vor dem Krieg: Freunde fragen, ob sie mitkämpfen würden.
import { mayPledge, pledgeChance, supporters } from '../sim/diplomacy';
import type { Command, World } from '../sim/types';

export function Pledges({ world, target, send }: { world: World; target: string; send: (c: Command) => void }) {
  const me = world.player!;
  const pledged = world.pledges[`${me}>${target}`] ?? [];
  const list = supporters(world, me, target);
  if (!list.length) return <small>Kein Freund käme als Unterstützer gegen {world.nations[target].name} in Frage.</small>;
  return (
    <details className="pledges">
      <summary>Vor dem Krieg: Unterstützung anfragen{pledged.length ? ` (${pledged.length} Zusagen)` : ''}</summary>
      {list.map((id) => (
        <div key={id} className="row">
          <span>{world.nations[id].name}</span>
          {pledged.includes(id) ? <strong className="good">zugesagt</strong>
            : <button disabled={!mayPledge(world, id, target)} onClick={() => send({ type: 'pledge', friend: id, target })}>{mayPledge(world, id, target) ? `Anfragen (${pledgeChance(world, me, id, target)} %)` : 'abgesagt'}</button>}
        </div>
      ))}
    </details>
  );
}
