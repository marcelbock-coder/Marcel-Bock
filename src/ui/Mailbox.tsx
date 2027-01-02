import { blocsOf } from '../sim/blocs';
import { ZONE_ANSWERS } from '../sim/fallout';
// Postfach: Nachrichten aus dem Ausland und aus den eigenen Ressorts.
import { useEffect, useState } from 'react';
import { callsFor } from '../sim/diplomacy';
import { formatDay } from '../sim/calendar';
import type { Box, Mail } from '../sim/mail';
import type { Command, World } from '../sim/types';

const ANSWERS: Record<Exclude<NonNullable<Mail['kind']>, 'card'>, string[]> = {
  trade: ['Annehmen', 'Ablehnen'], pact: ['Annehmen', 'Ablehnen'], peace: ['Annehmen', 'Ablehnen'], bloc: ['Beitreten', 'Ablehnen'], vote: ['Für den Ausschluss', 'Dagegen'], draft: ['Mitkämpfen', 'Sondererklärung abgeben'], zone: ZONE_ANSWERS,
  help: ['Truppen schicken', 'Waffen schicken', 'Ablehnen'],
};
const allied = (world: World, friend: string, war: number) =>
  !!world.wars.find((x) => x.id === war)?.defenders.includes(friend)
  && blocsOf(world, world.player!).some((a) => a.id !== 'brics' && world.blocs[a.id].includes(friend));
export const unread = (world: World) => world.mails.filter((m) => !m.read).length;

export function Mailbox({ world, send, onCountry }: { world: World; send: (c: Command) => void; onCountry: (id: string) => void }) {
  // Zuerst das Fach mit neuer Post zeigen.
  const [box, setBox] = useState<Box>(() => (world.mails.some((m) => !m.read && m.box === 'aus') || !world.mails.some((m) => !m.read) ? 'aus' : 'in'));
  const list = world.mails.filter((m) => m.box === box).reverse();
  const fresh = list.filter((m) => !m.read).length;
  useEffect(() => { if (fresh) send({ type: 'read', box }); }, [box, fresh, send]);
  return (
    <div className="mailbox">
      <div className="segments">
        {([['aus', 'Ausland'], ['in', 'Inland']] as const).map(([b, label]) => {
          const n = world.mails.filter((m) => m.box === b && (!m.read || (m.kind && !m.answer))).length;
          return <button key={b} className={box === b ? 'active' : ''} onClick={() => setBox(b)}>{label}{n ? ` (${n})` : ''}</button>;
        })}
      </div>
      {!list.length && <p className="muted">Noch keine Post. Lass die Zeit laufen.</p>}
      {list.map((m) => (
        <article key={m.id} className={m.kind && !m.answer ? 'open' : ''}>
          <small>{formatDay(m.day)} · {world.nations[m.from]?.name ?? m.from}</small>
          {world.nations[m.from] ? <button className="link" onClick={() => onCountry(m.from)}><b>{m.title}</b></button> : <b>{m.title}</b>}
          <p>{m.text}</p>
          {!m.answer && m.due && <small>Noch {Math.max(0, m.due - world.day)} Tage, sonst kostet das Vertrauen.</small>}
          {m.answer ? <small>→ {m.answer}</small> : m.kind === 'card' ? (
            <div className="choices">
              {m.options!.map((label, i) => <button key={label} onClick={() => send({ type: 'mail', id: m.id, choice: i })}>{label}<small>{m.hints![i]}</small></button>)}
            </div>
          ) : m.kind && (
            <div className="actions-row">
              {ANSWERS[m.kind].map((label: string, i: number) => <button key={label} className={i === ANSWERS[m.kind as keyof typeof ANSWERS].length - 1 ? 'quiet' : ''} onClick={() => {
                // Die Ablehnung eines angegriffenen Bündnispartners ist ein Bündnisbruch.
                if (m.kind === 'help' && i === 2 && allied(world, m.other!, m.war!) && !window.confirm('Beistand verweigern? Das ist ein Bündnisbruch: Du wirst aus dem gemeinsamen Bündnis ausgeschlossen.')) return;
                send({ type: 'mail', id: m.id, choice: i });
              }}>{label}</button>)}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}

/** Kriege, in denen Freunde kämpfen: Man kann auch ungebeten helfen. */
export function Friends({ world, send }: { world: World; send: (c: Command) => void }) {
  const calls = callsFor(world, world.player!);
  if (!calls.length) return null;
  return (
    <div className="forces">
      <b>Freunde im Krieg</b>
      {calls.map(({ war, friend }) => {
        const foe = world.nations[(war.attackers.includes(friend) ? war.defenders : war.attackers)[0]].name;
        return (
          <div key={`${war.id}-${friend}`} className="recruit">
            <span><b>{world.nations[friend].name}</b><small>gegen {foe}</small></span>
            <span className="actions-row">
              <button onClick={() => { if (window.confirm(`An der Seite von ${world.nations[friend].name} in den Krieg gegen ${foe} eintreten?`)) send({ type: 'support', war: war.id, friend, how: 'troops' }); }}>Truppen</button>
              <button onClick={() => send({ type: 'support', war: war.id, friend, how: 'aid' })}>Waffen</button>
            </span>
          </div>
        );
      })}
    </div>
  );
}
