// Frieden und Annexion: nur im Krieg sichtbar, das Land wird zuerst ausgewählt.
import { useState } from 'react';
import { enemiesOf, peaceChance, peaceWait, sideOf, warsOf } from '../sim/war';
import { Negotiation } from './Peace';
import type { Command, PeaceKind, World } from '../sim/types';

const PEACE: [PeaceKind, string][] = [['ceasefire', 'Waffenstillstand'], ['white', 'Alte Grenzen']];

export function PeacePanel({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  const [choice, setChoice] = useState('');
  const wars = warsOf(world, me);
  if (!wars.length) return null;
  const led = wars.filter((x) => sideOf(x, me)![0] === me);
  const options = led.flatMap((war) => enemiesOf(war, me).map((id) => ({ key: `${war.id}|${id}`, war, id })));
  const now = options.find((o) => o.key === choice) ?? options[0];
  if (!now) return <div className="terms"><b>Frieden und Annexion</b><small>Über den Frieden entscheidet {world.nations[sideOf(wars[0], me)![0]].name}.</small></div>;
  const { war, id } = now;
  const lead = enemiesOf(war, me)[0] === id;
  const others = enemiesOf(war, me).length - 1;
  const name = world.nations[id].name;
  const wait = peaceWait(world, war);
  return (
    <div className="terms">
      <b>Frieden und Annexion</b>
      <select aria-label="Land auswählen" value={now.key} onChange={(e) => setChoice(e.target.value)}>
        {options.map((o) => <option key={o.key} value={o.key}>{world.nations[o.id].name}{enemiesOf(o.war, me)[0] === o.id && enemiesOf(o.war, me).length > 1 ? ' (Anführer, beendet den ganzen Krieg)' : ''}</option>)}
      </select>
      <small>{lead ? `Der Vertrag gilt für ${name}${others ? ` und ${others} Verbündete` : ''}.` : `Separatfrieden: Nur ${name} scheidet aus, der Krieg geht weiter.`}</small>
      {lead && <div className="actions">{PEACE.map(([kind, label]) => {
        const c = peaceChance(world, war, me, kind);
        return <button key={kind} disabled={wait > 0} title={c.reasons.map(([l, v]) => `${l}: ${v > 0 ? '+' : ''}${v}`).join('\n')} onClick={() => send({ type: 'peace', war: war.id, kind })}>{label} mit {name} ({c.percent} %)</button>;
      })}</div>}
      <Negotiation key={now.key} world={world} war={war} target={id} send={send} />
      {wait > 0 && <small>Angebot abgelehnt. Neue Verhandlungen in {wait} Tagen.</small>}
    </div>
  );
}
