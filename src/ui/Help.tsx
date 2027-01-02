// Linkes Fenster: politische Hilfe und verlorenes Land. Rechtes Fenster: Gespräche mit Rebellen.
import { heldLands } from '../sim/resistance';
import { takers, DEALS, dealChance, lostLands, POLITICS, politicChance, politicCost, politicWait, rebelWar, reclaimChance, reclaimWait, talksWait, troubles, type Deal, type Politic } from '../sim/help';
import { canDeclare, defendersOf, sideOf, warsOf } from '../sim/war';
import type { Command, War, World } from '../sim/types';

type Send = (c: Command) => void;
const bn = (mio: number) => `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(mio / 1000)} Mrd. $`;
const why = (c: { reasons: [string, number][] }) => c.reasons.map(([l, v]) => `${l}: ${v > 0 ? '+' : ''}${v}`).join('\n');

export function PoliticalHelp({ world, id, send }: { world: World; id: string; send: Send }) {
  const me = world.player!;
  const list = troubles(world, id);
  if (!list.length || sideOfEnemy(world, me, id)) return null;
  const wait = politicWait(world, id);
  const wars = warsOf(world, id).some((x) => !sideOf(x, me));
  return (
    <section>
      <h3>Politisch helfen</h3>
      <small>In Schwierigkeiten: {list.join(', ')}.</small>
      <div className="actions">
        {(Object.keys(POLITICS) as Politic[]).filter((k) => k !== 'mediate' || wars).map((k) => {
          const c = politicChance(world, me, id, k);
          return <button key={k} disabled={wait > 0} title={`${POLITICS[k].text}\n${why(c)}`} onClick={() => send({ type: 'politic', target: id, how: k })}>{POLITICS[k].name} ({c.percent} %, {bn(politicCost(world, me, id, k))})</button>;
        })}
        {wait > 0 && <small>Wieder möglich in {wait} Tagen.</small>}
      </div>
    </section>
  );
}
const sideOfEnemy = (w: World, me: string, id: string) => w.wars.some((x) => sideOf(x, me) && sideOf(x, id) && sideOf(x, me) !== sideOf(x, id));

export function LostLand({ world, id, send }: { world: World; id: string; send: Send }) {
  const me = world.player!;
  const own = id === me;
  const list = lostLands(world, id).filter((g) => g.holder !== me);
  if (!list.length) return null;
  return (
    <section>
      <h3>Verlorenes Land</h3>
      {list.map((g) => {
        const c = reclaimChance(world, me, g);
        const wait = reclaimWait(world, g);
        const holder = world.nations[g.holder].name;
        return (
          <div key={g.holder} className="option">
            <div>{g.land.length} {g.land.length === 1 ? 'Region' : 'Regionen'} bei {holder}</div>
            <button disabled={wait > 0} title={why(c)} onClick={() => send({ type: 'reclaim', origin: id, holder: g.holder, how: 'demand' })}>{own ? 'Zurückfordern' : 'Rückgabe verlangen'} ({c.percent} %)</button>
            {canDeclare(world, me, g.holder) && (
              <button className="danger" onClick={() => {
                const allies = defendersOf(world, me, g.holder).length - 1;
                if (window.confirm(`${holder} den Krieg erklären, um das Land für ${world.nations[id].name} zurückzuholen?${allies ? `\n${allies} Verbündete stehen ${holder} bei.` : ''}`)) send({ type: 'reclaim', origin: id, holder: g.holder, how: 'war' });
              }}>{own ? 'Zurückerobern' : 'Befreiungskrieg führen'}</button>
            )}
            {wait > 0 && <small>Neue Forderung in {wait} Tagen.</small>}
          </div>
        );
      })}
    </section>
  );
}

export function RebelTalks({ world, war, send }: { world: World; war: War; send: Send }) {
  const me = world.player;
  if (!me || !rebelWar(world, war, me)) return null;
  const wait = talksWait(world, war);
  return (
    <div className="forces">
      <b>Mit den Rebellen verhandeln</b>
      {(Object.keys(DEALS) as Deal[]).map((d) => {
        const c = dealChance(world, war, me, d);
        return (
          <div key={d} className="recruit">
            <span><b>{DEALS[d].name}</b><small>{DEALS[d].text}</small></span>
            <button disabled={wait > 0} title={why(c)} onClick={() => send({ type: 'rebels', war: war.id, deal: d })}>Anbieten<small>{c.percent} %{DEALS[d].cost ? `, ${bn(world.nations[me].gdp * DEALS[d].cost)}` : ''}</small></button>
          </div>
        );
      })}
      <small>{wait > 0 ? `Neue Gespräche in ${wait} Tagen.` : 'Bei Annahme endet der Aufstand und das Land bleibt zusammen.'}</small>
    </div>
  );
}

/** Gehaltenes Land an angrenzende Verbündete geben: an einen oder an alle. */
export function HandOver({ world, id, send }: { world: World; id: string; send: Send }) {
  const me = world.player!;
  const list = heldLands(world).filter((g) => g.holder === me).map((g) => ({ g, who: takers(world, me, g) }))
    .filter(({ g, who }) => who.length && (id === me || id === g.origin || who.includes(id)));
  if (!list.length) return null;
  return (
    <section>
      <h3>Land an Verbündete geben</h3>
      {list.map(({ g, who }) => {
        const land = world.nations[g.origin].name;
        const give = (to: string[]) => { if (window.confirm(`${g.land.length} Regionen von ${land} endgültig an ${to.map((x) => world.nations[x].name).join(', ')} abgeben?`)) send({ type: 'handover', origin: g.origin, to }); };
        return (
          <div key={g.origin} className="option">
            <div>{land}: {g.land.length} {g.land.length === 1 ? 'Region' : 'Regionen'}</div>
            {who.map((x) => <button key={x} onClick={() => give([x])}>Annexion durch {world.nations[x].name}</button>)}
            {who.length > 1 && <button onClick={() => give(who)}>Auf alle {who.length} Verbündeten aufteilen</button>}
          </div>
        );
      })}
      <small>Der Verbündete annektiert das Gebiet vollständig. Das stärkt euer Bündnis.</small>
    </section>
  );
}
