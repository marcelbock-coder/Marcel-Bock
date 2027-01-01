import { useState } from 'react';
import { allBlocs, conditions, mayApply } from '../sim/blocs';
import { joinChance } from '../sim/diplomacy';
import { peek } from '../sim/relations';
import { formatDay } from '../sim/calendar';
import type { Command, World } from '../sim/types';

export function Blocs({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  return (
    <section className="blocs">
      <h3>Bündnisse</h3>
      {allBlocs(world).map((a) => {
        const member = world.blocs[a.id].includes(me);
        const own = world.ownBlocs[a.id];
        const pending = world.applications.find((x) => x.id === me && x.bloc === a.id);
        return (
          <details key={a.id}>
            <summary>{a.name} <strong>{member ? 'Mitglied' : pending ? 'Antrag läuft' : ''}</strong></summary>
            {member ? (
              <>
                <button onClick={() => { if (window.confirm(`${a.name} wirklich verlassen? Die Mitglieder werden das übel nehmen.`)) send({ type: 'bloc', bloc: a.id, move: 'leave' }); }}>Austreten</button>
                {own && (
                  <>
                    <small>Mitglieder: {world.blocs[a.id].map((m) => world.nations[m]?.name).join(', ')}</small>
                    <select aria-label={`Zu ${a.name} einladen`} value="" onChange={(e) => send({ type: 'invite', bloc: a.id, who: e.target.value })}>
                      <option value="">Staat einladen …</option>
                      {candidates(world, me).filter((id) => !world.blocs[a.id].includes(id)).map((id) => <option key={id} value={id}>{world.nations[id].name} ({joinChance(world, me, id)} %)</option>)}
                    </select>
                  </>
                )}
              </>
            ) : own ? <p className="muted">Eigenes Bündnis von {world.nations[own.founder]?.name}. Beitritt nur auf Einladung.</p> : pending ? <p className="muted">Entscheidung am {formatDay(pending.due)}.</p> : (
              <>
                <ul>{conditions(world, me, a.id).map((c) => <li key={c.text} className={c.met ? 'good' : 'bad'}>{c.met ? '✓' : '✗'} {c.text}</li>)}</ul>
                <button disabled={!mayApply(world, me, a.id)} onClick={() => send({ type: 'bloc', bloc: a.id, move: 'apply' })}>Aufnahme beantragen</button>
              </>
            )}
          </details>
        );
      })}
      <Found world={world} send={send} />
    </section>
  );
}

/** Die Staaten, mit denen man sich am besten versteht. */
const candidates = (world: World, me: string) => Object.keys(world.nations)
  .filter((id) => id !== me && !id.startsWith('R_') && !peek(world, me, id).war)
  .sort((a, b) => peek(world, me, b).value - peek(world, me, a).value).slice(0, 14);

function Found({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  const [name, setName] = useState('Verteidigungspakt');
  const [invited, setInvited] = useState<string[]>([]);
  return (
    <details>
      <summary>Neues Bündnis gründen</summary>
      <input aria-label="Name des Bündnisses" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
      {candidates(world, me).map((id) => (
        <label key={id} className="check">
          <input type="checkbox" checked={invited.includes(id)} onChange={(e) => setInvited(e.target.checked ? [...invited, id] : invited.filter((x) => x !== id))} />
          {world.nations[id].name} ({joinChance(world, me, id)} %)
        </label>
      ))}
      <button disabled={!invited.length || !name.trim()} onClick={() => { send({ type: 'found', name, invited }); setInvited([]); }}>Einladungen verschicken</button>
      <small>Mitglieder stehen einander bei einem Angriff bei. Eine Gründung pro Jahr.</small>
    </details>
  );
}
