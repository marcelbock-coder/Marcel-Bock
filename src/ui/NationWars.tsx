// Linkes Fenster: laufende Kriege eines Landes samt Hilfsangebot, und Keile in seinen Bündnissen.
import { useState } from 'react';
import { formatDay } from '../sim/calendar';
import { mayJoin, offerChance, offerWait, type Offer } from '../sim/diplomacy';
import { enemiesOf, sideOf, warsOf } from '../sim/war';
import { MAY_LEAVE, STAYS_OUT, targetsIn, WEDGES, wedgeOdds, wedgeOf, wedgeWait, type Wedge } from '../sim/wedge';
import type { Command, World } from '../sim/types';

const OFFERS: [Offer, string, string][] = [['troops', 'Kriegsbeitritt anbieten', 'Du kämpfst mit eigenen Truppen mit.'], ['aid', 'Waffen anbieten', 'Waffen und Geld, du bleibst draußen.'], ['relief', 'Humanitäre Hilfe anbieten', 'Hilfsgüter stabilisieren das Land.']];

export function NationWars({ world, id, send, onCountry }: { world: World; id: string; send: (c: Command) => void; onCountry: (id: string) => void }) {
  const me = world.player;
  const wars = warsOf(world, id);
  const wait = offerWait(world, id);
  const list = (ids: string[]) => ids.slice(0, 8).map((x) => <button key={x} className="link" onClick={() => onCountry(x)}>{world.nations[x]?.name}</button>);
  return (
    <section>
      <h3>Aktuelle Kriege{wars.length ? ` (${wars.length})` : ''}</h3>
      {!wars.length && <p className="muted">Keine.</p>}
      {wars.map((war) => {
        const friends = sideOf(war, id)!.filter((x) => x !== id);
        return (
          <div key={war.id} className="nation-war">
            <small>{war.attackers.includes(id) ? 'Angreifer' : 'Verteidiger'} seit {formatDay(war.start)}</small>
            <div>Gegen {list(enemiesOf(war, id))}</div>
            {friends.length > 0 && <div>Mit {list(friends)}</div>}
            {me && me !== id && mayJoin(world, war, me, id) && (
              <div className="actions">
                {OFFERS.map(([how, label, text]) => (
                  <button key={how} disabled={wait > 0} title={text} onClick={() => {
                    if (how !== 'troops' || window.confirm(`${world.nations[id].name} anbieten, in den Krieg einzutreten? Bei Zusage bist du sofort im Krieg.`)) send({ type: 'offer', war: war.id, friend: id, how });
                  }}>{label} ({offerChance(world, me, id, how)} %)</button>
                ))}
                <small>{wait > 0 ? `Nächstes Angebot in ${wait} Tagen.` : 'Angenommene Hilfe stärkt die Beziehung.'}</small>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

export function WedgePanel({ world, id, send }: { world: World; id: string; send: (c: Command) => void }) {
  const me = world.player!;
  const blocs = targetsIn(world, me, id);
  const [choice, setChoice] = useState('');
  const bloc = blocs.find((b) => b.id === choice) ?? blocs[0];
  if (!bloc) return null;
  const level = Math.round(wedgeOf(world, bloc.id, id));
  const wait = wedgeWait(world, id);
  return (
    <section>
      <h3>Keil ins Bündnis treiben</h3>
      {blocs.length > 1 && <select aria-label="Bündnis" value={bloc.id} onChange={(e) => setChoice(e.target.value)}>{blocs.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
      <div className="row"><span>Abstand zu {bloc.name}</span><strong>{level} %</strong></div>
      <progress max={100} value={level} />
      <small>Ab {STAYS_OUT} % bleibt das Land im Bündnisfall draußen, ab {MAY_LEAVE} % kann es austreten.</small>
      <div className="actions">
        {(Object.keys(WEDGES) as Wedge[]).map((how) => {
          const o = wedgeOdds(world, me, bloc.id, id, how);
          return <button key={how} disabled={wait > 0} title={WEDGES[how].text} onClick={() => send({ type: 'wedge', bloc: bloc.id, target: id, how })}>{WEDGES[how].name} ({o.success} %{o.exposed ? `, Risiko ${o.exposed} %` : ''})</button>;
        })}
        {wait > 0 && <small>Wieder möglich in {wait} Tagen.</small>}
      </div>
    </section>
  );
}
