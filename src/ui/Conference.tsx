// Siegerkonferenz: Empfänger wählen, auf der Karte Regionen anklicken, unterzeichnen. Die Karte bleibt dabei frei.
import { useState } from 'react';
import { borderland, convenable, opinion, shareOf } from '../sim/conference';
import { stateColor } from '../map/style';
import { provinces } from '../sim/geo';
import type { Command, World } from '../sim/types';

type Send = (c: Command) => void;

export function ConferencePanel({ world, send, brush, onBrush }: { world: World; send: Send; brush: string | null; onBrush: (id: string | null) => void }) {
  const me = world.player!;
  const c = world.conference!;
  const [open, setOpen] = useState(true);
  const [pair, setPair] = useState<[string, string]>([c.winners.find((id) => id !== me)!, me]);
  const name = (id: string) => world.nations[id]?.name ?? id;
  const views = c.winners.map((id) => ({ id, o: opinion(world, c, id), count: c.land.filter((p) => c.claims[p] === id).length }));
  const against = views.filter((v) => !v.o.ok);
  const [from, to] = pair;
  const current = c.shifts.find((x) => x.from === from && x.to === to)?.land.length ?? 0;
  const possible = borderland(world, from, to, 999).length;
  return (
    <section className="conference" aria-label="Siegerkonferenz">
      <button className="news-head on" onClick={() => setOpen(!open)}>Siegerkonferenz über {c.losers.map(name).join(', ')} {open ? '▾' : '▸'}</button>
      {open && (
        <div>
          <small>{c.land.length} Regionen, noch {c.due - world.day} Tage. Wähle, wer Land bekommen soll, und klicke die Regionen auf der Karte an.</small>
          {views.map(({ id, o, count }) => (
            <div key={id} className="seat">
              <button aria-pressed={brush === id} className={brush === id ? 'active' : ''} onClick={() => onBrush(brush === id ? null : id)}>
                <i style={{ background: id === me ? '#e9b949' : stateColor(id, null, undefined, null) }} />{name(id)}
              </button>
              <span>{count} {count === 1 ? 'Region' : 'Regionen'}<small>Anteil am Sieg {shareOf(c, id)} %</small></span>
              <small className={o.ok ? 'good' : 'bad'}>{id === me ? 'Du' : o.ok ? 'stimmt zu' : 'will mehr'}</small>
            </div>
          ))}
          <div className="actions-row">
            <button onClick={() => send({ type: 'conference', act: 'redraw', how: 'merit' })}>Nach Anteil am Sieg</button>
            <button onClick={() => send({ type: 'conference', act: 'redraw', how: 'held' })}>Jeder behält, was er hält</button>
          </div>
          <details>
            <summary>Grenzen verschieben</summary>
            <small>Wie bei Polen 1945: Ein Sieger gibt Land an einen anderen ab und bekommt dafür mehr vom Verlierer.</small>
            <div className="actions-row">
              <select aria-label="Wer gibt Land ab" value={from} onChange={(e) => setPair([e.target.value, e.target.value === to ? from : to])}>{c.winners.map((id) => <option key={id} value={id}>{name(id)} gibt</option>)}</select>
              <select aria-label="Wer bekommt das Land" value={to} onChange={(e) => setPair([e.target.value === from ? to : from, e.target.value])}>{c.winners.map((id) => <option key={id} value={id}>an {name(id)}</option>)}</select>
            </div>
            <div className="stepper">
              <span><small>{possible ? `Höchstens ${possible} Regionen entlang der Grenze` : 'Keine gemeinsame Grenze'}</small></span>
              <button aria-label="Weniger abtreten" disabled={!current} onClick={() => send({ type: 'conference', act: 'shift', from, to, count: current - 1 })}>−</button>
              <output>{current}</output>
              <button aria-label="Mehr abtreten" disabled={current >= possible} onClick={() => send({ type: 'conference', act: 'shift', from, to, count: current + 1 })}>+</button>
            </div>
          </details>
          {c.shifts.map((x) => (
            <div key={`${x.from}${x.to}`} className="row">
              <small>{name(x.from)} gibt {x.land.length} an {name(x.to)}: {x.land.slice(0, 3).map((p) => provinces()[p].name).join(', ')}{x.land.length > 3 ? ' …' : ''}</small>
              <button className="link" onClick={() => send({ type: 'conference', act: 'shift', from: x.from, to: x.to, count: 0 })}>streichen</button>
            </div>
          ))}
          {against.length > 0 && <small className="bad">{against.map((v) => name(v.id)).join(', ')} {against.length === 1 ? 'lehnt' : 'lehnen'} ab. Unterzeichnest du trotzdem, geben sie nichts heraus und sind verärgert.</small>}
          <button className="primary" onClick={() => {
            if (against.length && !window.confirm('Nicht alle Sieger stimmen zu. Trotzdem unterzeichnen?')) return;
            onBrush(null);
            send({ type: 'conference', act: 'sign' });
          }}>{against.length ? 'Trotzdem unterzeichnen' : 'Vertrag unterzeichnen'}</button>
        </div>
      )}
    </section>
  );
}

/** Später einberufen, wenn mehrere Partner Land desselben Staates halten. */
export function Convene({ world, send }: { world: World; send: Send }) {
  const list = convenable(world, world.player!);
  if (!list.length) return null;
  return (
    <section>
      <h3>Siegerkonferenz</h3>
      {list.map((x) => (
        <div key={x.origin} className="option">
          <div>{world.nations[x.origin].name}: {x.land.length} Regionen bei {x.side.length} Staaten</div>
          <button onClick={() => send({ type: 'conference', act: 'convene', origin: x.origin })}>Konferenz einberufen</button>
        </div>
      ))}
    </section>
  );
}
