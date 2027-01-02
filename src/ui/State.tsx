import { LIMIT, mayIntegrate, stepCost, STEPS, zones } from '../sim/integrate';
import { regionName } from '../sim/peace';
import { formatDay } from '../sim/calendar';
import { heldLands, moodFactors, moodGoal, moodOf, POLICIES, resistCost, type Policy } from '../sim/resistance';
import { approval, nameOptions, ready } from '../sim/names';
import type { Command, World } from '../sim/types';

export function StateForm({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  const n = world.nations[me];
  const free = ready(world, me);
  const regime = n.democracy ? 'Autoritäre Führung einführen' : 'Zur Demokratie zurückkehren';
  return (
    <section className="blocs">
      <h3>Staat und Name</h3>
      <div className="row"><span>Staatsform</span><strong>{n.democracy ? 'Demokratie' : 'Autoritär'}</strong></div>
      <details>
        <summary>Volksabstimmung</summary>
        {!free && <p className="muted">Die nächste Abstimmung ist erst zwei Jahre nach der letzten möglich.</p>}
        <p className="muted">Namensvorschläge nach der Lage deines Landes. In Klammern die erwartete Zustimmung.</p>
        {nameOptions(world, me).map((o) => (
          <div key={o.name} className="option">
            <button disabled={!free || !o.allowed} onClick={() => send({ type: 'rename', name: o.name })}>{o.name}{o.allowed ? ` (${approval(world, me, o.bonus)} %)` : ''}</button>
            {!o.allowed && <small>{o.why}</small>}
          </div>
        ))}
        <p className="muted">{n.democracy ? 'Ohne Wahlen mehr Ruhe, aber Demokratien wenden sich ab und die EU-Mitgliedschaft endet.' : 'Die Demokratien begrüßen die Rückkehr.'}</p>
        <button disabled={!free} onClick={() => { if (window.confirm(`${regime}? Darüber stimmt das Volk ab.`)) send({ type: 'regime' }); }}>{regime}</button>
      </details>
    </section>
  );
}

const bn = (v: number) => `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v / 1000)} Mrd. $`;

/** Besatzungszonen: kleine lassen sich ausnahmsweise eingliedern. */
export function Zones({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  const running = world.integrations.filter((x) => x.by === me);
  const open = zones(world, me).filter((z) => !running.some((x) => x.land.includes(z[0])));
  if (!open.length && !running.length) return null;
  return (
    <section className="blocs">
      <h3>Besatzungszonen</h3>
      {running.map((x) => (
        <div key={x.land[0]} className="option">
          <div>{regionName(x.land[0])}: Eingliederung, Schritt {x.step + 1} von {STEPS.length} ({STEPS[x.step].name}) bis {formatDay(x.due)}</div>
          <small>{STEPS[x.step].text}</small>
        </div>
      ))}
      {open.map((z) => {
        const why = mayIntegrate(world, me, z);
        return (
          <div key={z[0]} className="option">
            <div>{regionName(z[0])}{z.length > 1 ? ` und ${z.length - 1} weitere` : ''}</div>
            <button disabled={!!why} onClick={() => send({ type: 'integrate', region: z[0] })}>Förmlich eingliedern ({bn(stepCost(world, me, 0))})</button>
            {why && <small>{why}</small>}
          </div>
        );
      })}
      <small>Eingliederung dauert vier Jahre in drei Schritten mit Volksabstimmung am Ende. Nur einmal, höchstens {LIMIT} Regionen.</small>
    </section>
  );
}

/** Widerstand in den Gebieten, die der Spieler hält. */
export function Unrest({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  const held = heldLands(world).filter((g) => g.holder === me);
  if (!held.length) return null;
  return (
    <section className="blocs">
      <h3>Gehaltene Gebiete</h3>
      {held.map((g) => (
        <div key={g.origin} className="option">
          <div>{world.nations[g.origin].name} ({g.land.length} Regionen), Widerstand <strong>{Math.min(100, Math.round(world.resistance[g.origin] ?? 0))} %</strong></div>
          <div title={moodFactors(world, g).map((f) => `${f.label}: ${f.value > 0 ? '+' : ''}${Math.round(f.value)}`).join('\n')}>Zufriedenheit <strong className={moodOf(world, g.origin) >= 45 ? 'good' : 'bad'}>{Math.round(moodOf(world, g.origin))} %</strong> <small>{moodGoal(world, g) > moodOf(world, g.origin) + 1 ? 'steigt' : moodGoal(world, g) < moodOf(world, g.origin) - 1 ? 'sinkt' : 'stabil'} (Ziel {Math.round(moodGoal(world, g))} %)</small></div>
          <select aria-label={`Politik in ${world.nations[g.origin].name}`} value={world.policies[g.origin] ?? ''} onChange={(e) => send({ type: 'policy', origin: g.origin, policy: (e.target.value || null) as Policy | null })}>
            <option value="">Keine besondere Politik</option>
            {(Object.keys(POLICIES) as Policy[]).map((k) => <option key={k} value={k}>{POLICIES[k].name} ({bn(world.nations[me].gdp * POLICIES[k].cost)} im Monat)</option>)}
          </select>
          {world.policies[g.origin] && <small>{POLICIES[world.policies[g.origin]].text}</small>}
          <button onClick={() => send({ type: 'resist', target: g.origin, how: 'crush' })}>Niederschlagen ({bn(resistCost(world, me, 'crush'))}, Ansehen sinkt)</button>
          <button onClick={() => send({ type: 'resist', target: g.origin, how: 'concede' })}>Zugeständnisse ({bn(resistCost(world, me, 'concede'))})</button>
        </div>
      ))}
      <small>Widerstand wächst nur, wenn die Zufriedenheit unter 45 % liegt, und frühestens nach drei Jahren. Ab 75 % finden sich die Menschen ab. Bei 100 % Widerstand droht ein Aufstand.</small>
    </section>
  );
}
