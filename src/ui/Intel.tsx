import { peek } from '../sim/relations';
import { agencyCost, known, odds, opCost, OPS, serviceName, skill, type Op } from '../sim/intel';
import { formatDay } from '../sim/calendar';
import type { Command, World } from '../sim/types';

const money = (mio: number) => `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(mio / 1000)} Mrd. $`;

export function Intel({ world, id, send }: { world: World; id: string; send: (c: Command) => void }) {
  const n = world.nations[id];
  const me = world.player;
  const own = id === me;
  const wait = me ? world.nations[me].spyReady - world.day : 0;
  // Absichten: wen dieser Staat am wenigsten mag.
  const worst = !own && me && known(world, id)
    ? Object.keys(world.nations).filter((x) => x !== id).map((x) => [x, peek(world, id, x).value] as const).sort((a, b) => a[1] - b[1])[0]
    : undefined;
  return (
    <section>
      <h3>Geheimdienst</h3>
      <div className="row"><span>{serviceName(id)}</span><strong>{known(world, id) ? `${skill(n)} / 100` : 'Stärke unbekannt'}</strong></div>
      {worst && worst[1] < -30 && <p>Im Visier: {world.nations[worst[0]].name}. Kampflust {n.traits.aggression > 0.65 ? 'hoch' : n.traits.aggression > 0.4 ? 'mittel' : 'gering'}.</p>}
      {(world.intel[id] ?? -1) > world.day && <p className="muted">Lagebericht gültig bis {formatDay(world.intel[id])}.</p>}
      {own && (
        <div className="actions">
          <button disabled={n.agency >= 30 || n.treasury < 0} onClick={() => send({ type: 'agency' })}>
            {n.agency >= 30 ? 'Dienst voll ausgebaut' : `Dienst ausbauen (${money(agencyCost(n))})`}
          </button>
          <small>Ein starker Dienst hat mehr Erfolg und wehrt fremde Agenten besser ab.</small>
        </div>
      )}
      {me && !own && (
        <div className="actions">
          {(Object.keys(OPS) as Op[]).map((op) => {
            const o = odds(world, me, id, op);
            return (
              <button key={op} disabled={wait > 0} title={`${OPS[op].text}\nKosten ${money(opCost(world, me, op))}`} onClick={() => send({ type: 'spy', op, target: id })}>
                {op === 'cyber' && world.epoch === 1936 ? 'Sabotage' : OPS[op].name} ({o.success} %, Risiko {o.exposed} %)
              </button>
            );
          })}
          {wait > 0 && <small>Dein Dienst ist noch {wait} Tage gebunden.</small>}
        </div>
      )}
    </section>
  );
}
