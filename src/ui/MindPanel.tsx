// Reiter „KI“: was die lernende KI über Gegner, Kampfweisen, Partner und Haushalte herausgefunden hat.
import { assess, effectOf, experience, goodAllies, ranking, rivals, situationOf, situationText, STYLES, TRAITS, type Stat } from '../sim/mind';
import { formatDay } from '../sim/calendar';
import { planOf } from '../sim/plan';
import { enemiesOf, sideOf, warsOf } from '../sim/war';
import type { Command, World } from '../sim/types';

const sure = (s: Stat) => (s.n < 3 ? 'kaum erprobt' : s.n < 12 ? 'erste Erfahrungen' : 'gut belegt');
const grade = (v: number) => (v > 0.15 ? 'bewährt' : v < -0.15 ? 'schwach' : 'mittel');
const tone = (v: number) => (v > 0.15 ? 'good' : v < -0.15 ? 'bad' : '');
const pct = (v: number) => `${v > 1 ? '+' : ''}${Math.round((v - 1) * 100)} %`;

export function MindPanel({ world, send, onCountry }: { world: World; send: (c: Command) => void; onCountry: (id: string) => void }) {
  const me = world.player!;
  const m = world.mind;
  const led = warsOf(world, me).filter((x) => sideOf(x, me)![0] === me);
  const list = ranking(world, led[0] ? situationOf(world, led[0], me) : 'gleich-wartet');
  const stats = (prefix: string) => Object.entries(m.stats).filter(([k]) => k.startsWith(prefix)).map(([k, s]) => ({ k: k.slice(prefix.length), s })).sort((a, b) => b.s.v - a.s.v);
  const allies = stats('partner:');
  const styles = stats('haushalt:');
  const friends = goodAllies(world, me);
  const foes = rivals(world, me);
  return (
    <div className="forces arming">
      <b>Lernende KI</b>
      <small>Sie wertet alle Kriege, Bündnisse und Haushalte aus. Deine Gegner nutzen dasselbe Wissen. Bisher {experience(m)} Erfahrungen, {m.made} eigene Entwicklungen. Das Gelernte bleibt auf diesem Gerät und gilt auch in neuen Partien.</small>

      <b>Gegner</b>
      {!foes.length && <small>Zurzeit bedroht dich niemand.</small>}
      {foes.map((id) => {
        const a = assess(world, me, id);
        return (
          <div key={id} className="option">
            <div className="row"><button className="link" onClick={() => onCountry(id)}>{world.nations[id].name}</button><strong className={a.danger >= 60 ? 'bad' : a.danger < 35 ? 'good' : ''}>Gefahr {a.danger} von 100</strong></div>
            <progress max={100} value={a.danger} />
            <small>{world.nations[id].name} {a.habits.join(', ')}.</small>
            <small>Schwächen: {a.weak.join(', ') || 'keine erkennbar'}.</small>
            {a.best && <small>Dagegen bisher am besten: <b>{a.best.d.name}</b> ({sure(a.best.s)}).</small>}
          </div>
        );
      })}

      <b>Kampfweisen und Truppen</b>
      <small>{led[0] ? `${situationText(situationOf(world, led[0], me))}. Die beste Wahl für diese Lage steht oben.` : 'Einsetzen kannst du sie in Kriegen, die du anführst.'}</small>
      {list.slice(0, 8).map(({ d, s }) => {
        const e = effectOf(d);
        return (
          <div key={d.id} className="recruit">
            <span>
              <b>{d.unit}{d.level > 1 ? ` · Stufe ${d.level}` : ''}{d.generation ? ' · neu entwickelt' : ''}</b>
              <small>{d.name}. Angriff {pct(e.attack)}, Abwehr {pct(e.defence)}, Verluste {pct(e.losses)}.</small>
              <small className={s.n ? tone(s.v) : ''}>{s.n ? `${grade(s.v)}, ${s.n} Einsätze (${sure(s)})` : 'noch nie eingesetzt'}</small>
            </span>
            <span className="actions-row">{led.map((war) => {
              const on = planOf(war, me).doctrine === d.id;
              return <button key={war.id} aria-pressed={on} onClick={() => send({ type: 'doctrine', war: war.id, doctrine: on ? null : d.id })}>{on ? 'Beenden' : 'Einsetzen'}<small>gegen {world.nations[enemiesOf(war, me)[0]].name}</small></button>;
            })}</span>
          </div>
        );
      })}

      <b>Bündnisse</b>
      {!allies.length && <small>Noch kein Krieg mit Partnern ist zu Ende gegangen.</small>}
      {allies.map(({ k, s }) => <div key={k} className="row"><span>{TRAITS[k as keyof typeof TRAITS]}</span><small className={tone(s.v)}>{s.v > 0.15 ? 'helfen viel' : s.v < -0.15 ? 'halfen wenig' : 'helfen etwas'} ({s.n})</small></div>)}
      {friends.length > 0 && <small>Gute neue Partner für dich: {friends.map(({ id }, i) => <span key={id}>{i > 0 && ', '}<button className="link" onClick={() => onCountry(id)}>{world.nations[id].name}</button></span>)}</small>}

      {styles.length > 0 && <><b>Haushalt</b><small>So entwickelten sich Staaten im Jahr danach, von gut nach schlecht:</small></>}
      {styles.map(({ k, s }) => <div key={k} className="row"><span>{STYLES[k]?.name}</span><small className={tone(s.v)}>{grade(s.v)} ({s.n})</small></div>)}

      <b>Entwicklungen</b>
      {!m.log.length && <small>Noch keine. Die KI braucht erst Erfahrung aus Kriegen.</small>}
      {[...m.log].reverse().slice(0, 10).map((x, i) => <small key={i}>{x.day ? `${formatDay(x.day)}: ` : 'Frühere Partie: '}{x.text}</small>)}
      <button onClick={() => { if (window.confirm('Alles vergessen, was die KI bisher gelernt hat?')) send({ type: 'forget' }); }}>Gelerntes löschen</button>
    </div>
  );
}
