// Sondermethoden im Krieg und Sperrzonen.
import { borders, consent, seizeCost, SETTLE_AFTER, zoneName, zones } from '../sim/fallout';
import { maySurge, SURGES, surgeOf, type Surge } from '../sim/surge';
import { foesOf } from '../sim/war';
import type { Command, World } from '../sim/types';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function Surges({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  if (!foesOf(world, me).length) return null;
  const running = surgeOf(world, me);
  const until = world.surges.find((s) => s.nation === me)?.until;
  return (
    <div className="forces">
      <b>Sondermethoden (kurz und stark)</b>
      {running && <small className="good">{SURGES[running].name} läuft noch {until! - world.day} Tage.</small>}
      {(Object.keys(SURGES) as Surge[]).filter((k) => world.epoch !== 1936 || (k !== 'swarm' && k !== 'blackout')).map((k) => {
        const why = maySurge(world, me, k);
        return (
          <div key={k} className="recruit">
            <span><b>{SURGES[k].name}</b><small>{SURGES[k].text} Wirkt {SURGES[k].days} Tage.{why && !running ? ` ${why}` : ''}</small></span>
            <button disabled={!!why} onClick={() => send({ type: 'surge', kind: k })}>Starten<small>{num.format(world.nations[me].gdp * SURGES[k].cost / 1000)} Mrd. $</small></button>
          </div>
        );
      })}
    </div>
  );
}

export function Zones({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  const list = zones(world);
  if (!list.length) return null;
  return (
    <div className="forces">
      <b>Sperrzonen</b>
      {list.map((zone) => {
        const near = borders(world, me, zone);
        const origin = world.nations[world.dead[zone[0]].origin]?.name;
        const years = Math.max(0, Math.ceil((world.dead[zone[0]].day + SETTLE_AFTER - world.day) / 365));
        return (
          <div key={zone[0]} className="recruit">
            <span><b>{zoneName(zone)}</b><small>Früher {origin}. {zone.length} Regionen. Gespräche {years ? `in etwa ${years} Jahren` : 'laufen'}.{near ? ` Zustimmung zu dir derzeit ${consent(world, me, zone)} %.` : ' Grenzt nicht an dein Land.'}</small></span>
            <button className="danger" disabled={!near} onClick={() => {
              if (window.confirm(`Die Sperrzone ${zoneName(zone)} ohne Einverständnis besetzen?\nNachbarn und ihre Bündnisse werden das übel nehmen: schlechtere Beziehungen, Sanktionen, weniger Ansehen und Stabilität.`)) send({ type: 'seize', province: zone[0] });
            }}>Besetzen<small>{num.format(seizeCost(world, me) / 1000)} Mrd. $</small></button>
          </div>
        );
      })}
    </div>
  );
}
