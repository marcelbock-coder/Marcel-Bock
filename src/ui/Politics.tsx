import { useState } from 'react';
import { advice, CHARACTERS, ROLES } from '../sim/advisors';
import { cardView } from '../sim/cards';
import { formatDay } from '../sim/calendar';
import { asText, goals } from '../sim/chronicle';
import type { Command, Nation, World } from '../sim/types';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

export function Parties({ nation }: { nation: Nation }) {
  if (!nation.parties.length) return null;
  return (
    <section>
      <h3>Parteien</h3>
      {[...nation.parties].sort((a, b) => b.support - a.support).map((p) => (
        <div key={p.name} className="party">
          <span className="row"><span>{p.name}{p.gov && <em> Regierung</em>}</span><b>{num.format(p.support)} %</b></span>
          <div className="bar"><i className={p.gov ? 'gov' : ''} style={{ width: `${Math.min(100, p.support * 1.6)}%` }} /></div>
        </div>
      ))}
      <p className="muted">Grobe Spielwerte, keine Umfragen.</p>
    </section>
  );
}

export function CrisisCard({ world, send }: { world: World; send: (c: Command) => void }) {
  const view = cardView(world);
  if (!view) return null;
  return (
    <div className="overlay">
      <div className="card" role="dialog" aria-label={view.title}>
        <small className="muted">{formatDay(world.day)} · Die Zeit steht, bis du entschieden hast.</small>
        <h2>{view.title}</h2>
        <p>{view.text}</p>
        {view.choices.map((c, i) => (
          <button key={c.label} onClick={() => send({ type: 'card', choice: i })}>{c.label}<small>{c.hint}</small></button>
        ))}
      </div>
    </div>
  );
}

export function Cabinet({ world, send }: { world: World; send: (c: Command) => void }) {
  return (
    <>
      <p className="muted">Deine Berater sind erfundene Figuren.</p>
      {world.advisors.map((a) => {
        const tip = advice(world, a);
        const who = CHARACTERS[a.character];
        return (
          <section key={a.role} className="war">
            <div className="row"><b>{ROLES[a.role]}</b><small>{who.name} · Laune {num.format(a.mood)}</small></div>
            <p>{tip.text}</p>
            {tip.command && <button className="link" onClick={() => send(tip.command!)}>Rat befolgen</button>}
          </section>
        );
      })}
    </>
  );
}

export function Chronicle({ world }: { world: World }) {
  const [copied, setCopied] = useState(false);
  const save = () => {
    const url = URL.createObjectURL(new Blob([asText(world)], { type: 'text/plain' }));
    Object.assign(document.createElement('a'), { href: url, download: 'zeitenwende-chronik.txt' }).click();
    URL.revokeObjectURL(url);
    setCopied(true);
  };
  return (
    <>
      <h3>Ziele</h3>
      {goals(world).map((g) => (
        <div key={g.name} className="party" title={g.text}>
          <span className="row"><span>{g.name}</span><b>{g.score >= 100 ? 'Erreicht' : `${g.score} %`}</b></span>
          <div className="bar"><i className="gov" style={{ width: `${g.score}%` }} /></div>
          <small className="muted">{g.text}</small>
        </div>
      ))}
      {world.history.length > 0 && (
        <table>
          <thead><tr><th>Jahr</th><th>Wirtschaft</th><th>Rang</th><th>Stabilität</th></tr></thead>
          <tbody>{world.history.map((h) => (
            <tr key={h.year}><td>{h.year}{h.war ? ' ⚔' : ''}</td><td>{num.format(h.gdp / 1000)} Mrd.</td><td>{h.rank}</td><td>{num.format(h.stability)}</td></tr>
          ))}</tbody>
        </table>
      )}
      <h3>Deine Geschichte</h3>
      <ul>{[...world.chronicle].reverse().map((e, i) => <li key={i}><small>{formatDay(e.day)}</small> {e.text}</li>)}</ul>
      <button onClick={save}>{copied ? 'Gespeichert' : 'Chronik als Textdatei speichern'}</button>
    </>
  );
}
