import { MindPanel } from './MindPanel';
import { Convene } from './Conference';
import { Arming } from './Arming';
import { HandOver, LostLand, PoliticalHelp } from './Help';
import { NationWars, WedgePanel } from './NationWars';
import { Ministries } from './Ministries';
import { Estimate } from './Strategy';
import { Mailbox, unread } from './Mailbox';
import { Pledges } from './Pledges';
import { EPOCHS, statesOf, type Epoch } from '../sim/epoch';
import { useState } from 'react';
import { ACTIONS, aidCost, available, chance, improveCost } from '../sim/actions';
import { formatDay } from '../sim/calendar';
import { partners, peek } from '../sim/relations';
import type { ActionKind, Budget, Command, Factor, War, World } from '../sim/types';
import { hasNukes } from '../sim/forces';
import { callUp, canDeclare, defendersOf } from '../sim/war';
import { cessionChance, heldFrom, price, treatyReady } from '../sim/treaty';
import { StateForm, Unrest, Zones } from './State';
import { Blocs } from './Blocs';
import { Wars, type FrontControls } from './Wars';
import { known } from '../sim/intel';
import { Intel } from './Intel';
import { LEVELS, type Level } from '../sim/levels';
import { tutorialSeen } from './Tutorial';
import { Cabinet, Chronicle, Parties } from './Politics';
import { countries } from '../world';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
export const money = (m: number) => `${num.format(m / 1000)} Mrd. $`;

function Factors({ title, value, factors }: { title: string; value: string; factors: Factor[] }) {
  return (
    <details>
      <summary><span>{title}</span><strong>{value}</strong></summary>
      {factors.length === 0 ? <p className="muted">Wird zum Monatsanfang berechnet.</p> : (
        <ul>{factors.filter((f) => Math.abs(f.value) >= 0.05).map((f) => <li key={f.label} className="row"><span>{f.label}</span><span>{f.value > 0 ? '+' : ''}{num.format(f.value)}</span></li>)}</ul>
      )}
    </details>
  );
}

const BUDGET: [keyof Budget, string][] = [['industry', 'Industrie'], ['social', 'Soziales'], ['military', 'Militär'], ['research', 'Forschung']];

export function NationView({ world, id, send, onCountry }: { world: World; id: string; send: (c: Command) => void; onCountry: (id: string) => void }) {
  const n = world.nations[id];
  if (!n) return null;
  const me = world.player;
  const own = id === me;
  const secret = known(world, id);
  const rel = me && !own ? peek(world, me, id) : null;
  const supply = (s: { out: number; use: number }) => `${Math.round((s.out / s.use) * 100)} % gedeckt`;
  const links = partners(world, id);
  const names = (ids: string[]) => ids.map((x, i) => <span key={x}>{i > 0 && ', '}<button className="link" onClick={() => onCountry(x)}>{world.nations[x].name}</button></span>);
  const pacts = links.filter(([, r]) => r.pact).map(([x]) => x);
  const enemies = links.filter(([, r]) => r.war || r.value < -55).sort((a, b) => a[1].value - b[1].value).slice(0, 6).map(([x]) => x);
  const total = BUDGET.reduce((s, [k]) => s + n.budget[k], 0);

  return (
    <>
      <NationWars world={world} id={id} send={send} onCountry={onCountry} />
      {rel && (
        <section>
          <h3>Verhältnis zu dir</h3>
          <div className="row"><span>Stimmung</span><strong className={rel.value < -30 ? 'bad' : rel.value > 30 ? 'good' : ''}>{Math.round(rel.value)}</strong></div>
          <div>{rel.war && <span className="tag bad">Krieg</span>}{rel.pact && <span className="tag">Bündnis</span>}{rel.trade && <span className="tag">Handel</span>}{rel.sanctions.map((s) => <span key={s} className="tag bad">Sanktionen von {world.nations[s].name}</span>)}</div>
          <div className="actions">
            {(Object.keys(ACTIONS) as ActionKind[]).filter((k) => available(world, me!, id, k)).map((k) => {
              const c = chance(world, me!, id, k);
              const extra = k === 'trade' || k === 'pact' ? ` (${c.percent} %)` : k === 'aid' ? ` (${money(aidCost(world, id))})` : k === 'improve' ? ` (${money(improveCost(world, me!))})` : '';
              return <button key={k} title={c.reasons.map(([l, v]) => `${l}: ${v > 0 ? '+' : ''}${v}`).join('\n')} onClick={() => send({ type: 'action', kind: k, target: id })}>{ACTIONS[k]}{extra}</button>;
            })}
            {!rel.war && heldFrom(world, me!, id).length > 0 && [false, true].map((pay) => {
              const c = cessionChance(world, me!, id, pay);
              return (
                <button key={String(pay)} disabled={!treatyReady(world, me!, id)} title={c.reasons.map(([l, v]) => `${l}: ${v > 0 ? '+' : ''}${v}`).join('\n')} onClick={() => send({ type: 'cede', target: id, pay })}>
                  Abtretungsvertrag{pay ? ` gegen ${money(price(world, me!, id))}` : ''} ({c.percent} %)
                </button>
              );
            })}
            {!rel.war && heldFrom(world, id, me!).length > 0 && (
              <button onClick={() => { if (window.confirm(`Die von ${n.name} besetzten Gebiete auf Dauer abtreten?`)) send({ type: 'sell', target: id }); }}>Besetztes Gebiet abtreten (+{money(price(world, id, me!))})</button>
            )}
            {canDeclare(world, me!, id) && <Estimate world={world} target={id} />}
            {canDeclare(world, me!, id) && <Pledges world={world} target={id} send={send} />}
            {canDeclare(world, me!, id) && (
              <button className="danger" onClick={() => {
                const side = defendersOf(world, me!, id);
                const helpers = side.length > 1 ? `\n${side.length - 1} Verbündete stehen ihm bei.` : '';
                const nuclear = side.some((s) => hasNukes(world, s)) ? '\nAuf der Gegenseite steht eine Atommacht.' : '';
                const call = callUp(world, me!, id);
                const own = call.join.length ? `\nDein Bündnis zieht mit: ${call.join.map((x) => world.nations[x].name).join(', ')}.` : '';
                const out = call.exempt.length ? `\nSondererklärung (nehmen nicht teil): ${call.exempt.map((x) => world.nations[x.id].name).join(', ')}.` : '';
                if (window.confirm(`${n.name} wirklich den Krieg erklären?${helpers}${nuclear}${own}${out}\nUnter „Kriege“ kannst du danach Freunde um Hilfe bitten.`)) send({ type: 'war', target: id });
              }}>Krieg erklären</button>
            )}
          </div>
        </section>
      )}
      {me && !own && <PoliticalHelp world={world} id={id} send={send} />}
      {own && <Convene world={world} send={send} />}
      {me && <HandOver world={world} id={id} send={send} />}
      {me && <LostLand world={world} id={id} send={send} />}
      {me && !own && <WedgePanel key={id} world={world} id={id} send={send} />}
      {own && <Blocs world={world} send={send} />}
      {own && <StateForm world={world} send={send} />}
      {own && <Zones world={world} send={send} />}
      {own && <Unrest world={world} send={send} />}
      <Intel world={world} id={id} send={send} />
      <Parties nation={n} />
      <section>
        <h3>Lage</h3>
        <Factors title="Stabilität" value={`${Math.round(n.stability)} / 100`} factors={n.stabilityFactors} />
        <Factors title="Wachstum" value={`${num.format(n.growth)} %`} factors={n.growthFactors} />
        <dl>
          <dt>Wirtschaft</dt><dd>{money(n.gdp)}</dd>
          <dt>Kasse</dt><dd className={secret && n.treasury < 0 ? 'bad' : ''}>{secret ? money(n.treasury) : '?'}</dd>
          <dt>Industrie</dt><dd>{num.format(n.industry)}</dd>
          <dt>Energie</dt><dd>{supply(n.energy)}</dd>
          <dt>Rohstoffe</dt><dd>{supply(n.materials)}</dd>
          <dt>Personal</dt><dd>{secret ? `${num.format(n.manpower / 1000)} Tsd.` : '?'}</dd>
          <dt>Militärstärke</dt><dd>{secret ? num.format(n.military) : `etwa ${num.format(+n.military.toPrecision(1))}`}</dd>
          <dt>Technik</dt><dd>{Math.round(n.tech)} / 100</dd>
          <dt>Ansehen</dt><dd>{Math.round(n.prestige)} / 100</dd>
          {n.nextElection !== null && <><dt>Nächste Wahl</dt><dd>{formatDay(n.nextElection)}</dd></>}
        </dl>
      </section>
      {own && (
        <section>
          <h3>Haushalt</h3>
          <label className="check"><input type="checkbox" checked={world.delegate} onChange={(e) => send({ type: 'delegate', on: e.target.checked })} /> Berater entscheiden für mich</label>
          {BUDGET.map(([k, label]) => (
            <label key={k} className="slider"><span>{label}</span>
              <input type="range" min={0} max={60} value={n.budget[k]} disabled={world.delegate} onChange={(e) => send({ type: 'budget', budget: { ...n.budget, [k]: +e.target.value } })} />
              <span>{n.budget[k]}</span>
            </label>
          ))}
          <p className={total > 100 ? 'bad' : 'muted'}>{total} % der Einnahmen verplant{total > 100 ? ', das macht Schulden.' : '.'}</p>
        </section>
      )}
      {pacts.length > 0 && <section><h3>Bündnispartner ({pacts.length})</h3><div>{names(pacts.slice(0, 40))}</div></section>}
      {enemies.length > 0 && <section><h3>Gegner</h3><div>{names(enemies)}</div></section>}
    </>
  );
}

export function Newspaper({ world, onCountry, send, onShow, front }: { world: World; onCountry: (id: string) => void; send: (c: Command) => void; onShow: (war: War) => void; front: FrontControls }) {
  const [tab, setTab] = useState<'news' | 'mail' | 'arms' | 'mind' | 'wars' | 'advisors' | 'chronicle'>('news');
  const show = (t: typeof tab) => { setOpen(tab !== t || !open); setTab(t); };
  const [open, setOpen] = useState(() => window.innerWidth > 900);
  const [mine, setMine] = useState(false);
  const items = world.news.filter((n) => !mine || n.ids.includes(world.player!)).slice(-60).reverse();
  const fresh = world.player ? unread(world) : 0;
  return (
    <>
    {world.player && (
      <button className={`bell ${fresh ? 'ring' : ''}`} aria-label={fresh ? `${fresh} neue Nachrichten` : 'Postfach'} title={fresh ? `${fresh} neue Nachrichten` : 'Keine neuen Nachrichten'} onClick={() => { setTab('mail'); setOpen(true); }}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 22a2.2 2.2 0 0 0 2.2-2.2H9.8A2.2 2.2 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.8V3.5a1.5 1.5 0 0 0-3 0v.7A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z" /></svg>
        {fresh > 0 && <span>{fresh}</span>}
      </button>
    )}
    <aside className={`news ${open ? '' : 'closed'}`}>
      <div className="tabs">
        {([['news', 'Zeitung'], ...(world.player ? [['mail', `Post${unread(world) ? ` (${unread(world)})` : ''}`]] : []), ...(world.player ? [['arms', 'Aufrüsten']] : []), ['wars', `Kriege (${world.wars.length})`], ...(world.player ? [['mind', 'KI'], ['advisors', 'Berater'], ['chronicle', 'Chronik']] : [])] as [typeof tab, string][]).map(([t, label]) => (
          <button key={t} className={`news-head ${tab === t ? 'on' : ''}`} onClick={() => show(t)}>{label}</button>
        ))}
      </div>
      {open && tab === 'mail' && <Mailbox world={world} send={send} onCountry={onCountry} />}
      {open && tab === 'arms' && <Arming world={world} send={send} onPoint={front.onPoint} />}
      {open && tab === 'mind' && <MindPanel world={world} send={send} onCountry={onCountry} />}
      {open && tab === 'advisors' && <><Ministries world={world} send={send} /><Cabinet world={world} send={send} /></>}
      {open && tab === 'chronicle' && <Chronicle world={world} />}
      {open && tab === 'wars' && <Wars world={world} send={send} onCountry={onCountry} onShow={onShow} front={front} />}
      {open && tab === 'news' && (
        <>
          {world.player && <label className="check"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Nur {countries.get(world.player)?.name}</label>}
          {items.length === 0 && <p className="muted">Noch keine Meldungen. Lass die Zeit laufen.</p>}
          <ol>{items.map((n, i) => <li key={`${n.day}-${i}-${n.text}`} className={n.kind}><small>{formatDay(n.day)} · {n.kind}</small><button onClick={() => onCountry(n.ids[0])}>{n.text}</button></li>)}</ol>
        </>
      )}
    </aside>
    </>
  );
}

export interface NewGame { era: Epoch; player: string | null; level: Level; ironman: boolean; tutorial: boolean }

export function StartDialog({ onStart, onLoad, onIronman }: { onStart: (game: NewGame) => void; onLoad: (() => void) | null; onIronman: (() => void) | null }) {
  const [era, setEra] = useState<Epoch>(2026);
  const [pick, setPick] = useState('DEU');
  const [level, setLevel] = useState<Level>('offizier');
  const [ironman, setIronman] = useState(false);
  const [tutorial, setTutorial] = useState(() => !tutorialSeen());
  const options = statesOf(era);
  return (
    <div className="start" role="dialog" aria-label="Neue Partie">
      <div>
        <h2>{EPOCHS[era]}</h2>
        <label>Einstieg
          <select value={era} onChange={(e) => { setEra(Number(e.target.value) as Epoch); setPick('DEU'); }}>
            {Object.entries(EPOCHS).reverse().map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        {era === 1936 && <p className="muted">Grenzen nur grob (auf heutige Regionen gerundet), Kolonien beim Mutterland. Personen und Zahlen sind noch ungeprüft.</p>}
        <p>Führe einen Staat oder sieh zu, wie sich die Welt entwickelt.</p>
        <label>Staat
          <select value={pick} onChange={(e) => setPick(e.target.value)}>{options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </label>
        <label>Stufe
          <select value={level} onChange={(e) => setLevel(e.target.value as Level)}>
            {Object.entries(LEVELS).map(([id, l]) => <option key={id} value={id}>{l.name}</option>)}
          </select>
        </label>
        <p className="muted">{LEVELS[level].text}</p>
        <label className="check"><input type="checkbox" checked={ironman} onChange={(e) => setIronman(e.target.checked)} /> Ironman: Das Spiel speichert selbst, kein Zurück</label>
        <label className="check"><input type="checkbox" checked={tutorial} onChange={(e) => setTutorial(e.target.checked)} /> Einführung anzeigen</label>
        <button className="primary" onClick={() => {
          if (ironman && onIronman && !window.confirm('Es gibt schon eine Ironman-Partie. Wirklich überschreiben?')) return;
          onStart({ era, player: pick, level, ironman, tutorial });
        }}>Regierung übernehmen</button>
        <button onClick={() => onStart({ era, player: null, level: 'offizier', ironman: false, tutorial: false })}>Nur beobachten</button>
        {onLoad && <button onClick={onLoad}>Gespeicherte Partie laden</button>}
        {onIronman && <button onClick={onIronman}>Ironman-Partie fortsetzen</button>}
        <p className="muted">Spielwerte, Ereignisse und Kriegsverläufe sind erfunden und keine Vorhersage.</p>
      </div>
    </div>
  );
}
