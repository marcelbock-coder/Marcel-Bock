// Reiter „Aufrüsten“: was da ist, was es kostet und alle Wege zu mehr Truppen.
import { buildDays, levied, levyMax, levyWait, mayBuild, mayPlant, nextSite, plantCities, plantCost, plantLevel, PLANTS, pool, serving, TOP_LEVEL, unitCost, upkeep, volunteerChance, volunteerLands, volunteerWait } from '../sim/arms';
import { KINDS, type Kind } from '../sim/forces';
import { provinces } from '../sim/geo';
import { mayEnact, MEASURES } from '../sim/measures';
import { heldBy } from '../sim/resistance';
import { foesOf } from '../sim/war';
import type { Command, World } from '../sim/types';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const bn = (mio: number) => `${num.format(mio / 1000)} Mrd. $`;
const men = (v: number) => `${num.format(Math.round(v / 1000))} Tsd.`;
const LAWS = ['draft', 'families', 'warEconomy', 'training'];

export function Arming({ world, send, onPoint }: { world: World; send: (c: Command) => void; onPoint: (p: number) => void }) {
  const me = world.player!;
  const n = world.nations[me];
  const war = foesOf(world, me).length > 0;
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => world.epoch !== 1936 || k !== 'robot');
  const own = world.armies.filter((a) => a.nation === me);
  // Vorschlag: höchstens die halbe Kasse und zwei Drittel des freien Personals.
  const quick = Math.max(0, Math.min(10, Math.floor((n.treasury * 0.5) / unitCost(world, me, 'land')), Math.floor((n.manpower * 0.67) / KINDS.land.men)));
  const cities = plantCities(world, me);
  const held = heldBy(world, me);
  const friends = volunteerLands(world, me);
  return (
    <div className="forces arming">
      <b>Überblick</b>
      <div className="row"><span>Verbände</span><strong>{own.length}{world.builds.length ? ` (+${world.builds.length} im Bau)` : ''}</strong></div>
      <div className="row"><span>Soldaten im Dienst</span><strong>{men(serving(world, me))} von {men(pool(world, me, war))}</strong></div>
      <progress max={pool(world, me, war)} value={serving(world, me)} />
      <div className="row"><span>Freies Personal</span><strong>{men(n.manpower)}</strong></div>
      <div className="row"><span>Unterhalt im Monat</span><strong>{bn(upkeep(world, me))}</strong></div>
      <div className="row"><span>Kasse</span><strong className={n.treasury < 0 ? 'bad' : ''}>{bn(n.treasury)}</strong></div>
      <small>Eine feste Obergrenze gibt es nicht. Es zählen Einwohner, Geld und Bauzeit.</small>
      <button disabled={!quick} onClick={() => send({ type: 'build', kind: 'land', count: quick })}>{quick ? `Schnell aufrüsten: ${quick} × Heer (${bn(quick * unitCost(world, me, 'land'))})` : 'Schnell aufrüsten: Geld oder Personal fehlt'}</button>

      <b>Truppen bauen</b>
      {world.loot >= 3 && <small className="good">Erbeutete Waffen: Die nächsten {Math.floor(world.loot / 3)} Verbände kosten nur die Hälfte.</small>}
      {kinds.map((k) => {
        const why = mayBuild(world, me, k);
        const site = nextSite(world, me, k);
        return (
          <div key={k} className="recruit">
            <span><b>{KINDS[k].name}: {own.filter((a) => a.kind === k).length}</b><small>{why ?? `${KINDS[k].text} ${num.format(KINDS[k].men)} Soldaten, fertig in ${site.ready} Tagen (${provinces()[site.at].name}).`}</small></span>
            <span className="actions-row">
              <button disabled={!!why} onClick={() => send({ type: 'build', kind: k, count: 1 })}>+1<small>{bn(unitCost(world, me, k))}</small></button>
              <button disabled={!!why} onClick={() => send({ type: 'build', kind: k, count: 5 })}>+5</button>
            </span>
          </div>
        );
      })}
      {world.builds.length > 0 && (
        <details open>
          <summary>Bauliste <strong>{world.builds.length}</strong></summary>
          {world.builds.slice(0, 20).map((b) => (
            <div key={b.id} className="row"><small>{KINDS[b.kind].name}, {provinces()[b.at].name}: {b.left === b.total ? 'wartet' : `noch ${b.left} Tage`}</small><button className="link" onClick={() => send({ type: 'cancelBuild', id: b.id })}>abbrechen</button></div>
          ))}
        </details>
      )}

      <b>Werke in deinen Städten</b>
      <small>Ohne Werk entstehen drei Verbände gleichzeitig, mit Werk vier bis sechs. Höhere Stufen bauen schneller (Kaserne: {[1, 0.65, 0.4].map((s) => buildDays(world, 'land', s)).join(', ')} Tage).</small>
      {cities.map((c) => (
        <details key={c.p}>
          <summary>{c.name} <strong>{kinds.filter((k) => plantLevel(world, c.p, k)).map((k) => `${PLANTS[k].name} ${plantLevel(world, c.p, k)}`).join(', ')}</strong></summary>
          <button className="link" onClick={() => onPoint(c.p)}>Auf der Karte zeigen</button>
          {kinds.filter((k) => k !== 'sea' || provinces()[c.p].c).map((k) => {
            const why = mayPlant(world, me, c.p, k);
            const level = plantLevel(world, c.p, k);
            return (
              <div key={k} className="recruit">
                <span><b>{PLANTS[k].name}{level ? ` · Stufe ${level}` : ''}</b><small>{why ?? `Baut ${KINDS[k].name}.`}</small></span>
                <button disabled={!!why} onClick={() => send({ type: 'plant', province: c.p, kind: k })}>{level ? 'Ausbauen' : 'Bauen'}{level < TOP_LEVEL && <small>{bn(plantCost(world, me, c.p, k))}</small>}</button>
              </div>
            );
          })}
        </details>
      ))}
      {!cities.length && <small>Du hältst keine Metropole.</small>}

      <b>Mehr Personal und Tempo</b>
      {LAWS.map((key) => {
        const m = MEASURES[key];
        const on = world.laws.includes(key);
        const why = on ? null : mayEnact(world, me, key);
        return (
          <div key={key} className="recruit">
            <span><b>{m.name}</b><small>{m.text}{key === 'warEconomy' ? ' Werke bauen doppelt so schnell.' : ''} {m.law?.stability ? `Stabilität ${m.law.stability > 0 ? '+' : '−'}${Math.abs(m.law.stability)}.` : ''} {why}</small></span>
            <button disabled={!!why} className={on ? 'danger' : ''} onClick={() => send({ type: 'measure', key })}>{on ? 'Beenden' : 'Einführen'}</button>
          </div>
        );
      })}

      {held.length > 0 && <b>Truppen aus eroberten Ländern</b>}
      {held.map((g) => {
        const wait = levyWait(world, g.origin);
        const have = levied(world, me, g.origin);
        const full = have >= levyMax(g.land);
        return (
          <div key={g.origin} className="recruit">
            <span><b>{world.nations[g.origin]?.name}: {have} von {levyMax(g.land)}</b><small>Kostet kein eigenes Personal. Kämpft schwächer, macht die Menschen dort unzufriedener und kann desertieren.{wait ? ` Wieder in ${wait} Tagen.` : ''}</small></span>
            <button disabled={wait > 0 || full} onClick={() => send({ type: 'levy', origin: g.origin })}>Ausheben</button>
          </div>
        );
      })}

      {friends.length > 0 && <b>Freiwillige von Verbündeten</b>}
      {friends.map((id) => {
        const wait = volunteerWait(world, id);
        return (
          <div key={id} className="recruit">
            <span><b>{world.nations[id].name}</b><small>{wait ? `Wieder in ${wait} Tagen.` : 'Sofort da, kein Unterhalt. Kehren nach dem Krieg heim.'}</small></span>
            <button disabled={wait > 0} onClick={() => send({ type: 'volunteers', ally: id })}>Anfragen<small>{volunteerChance(world, me, id)} %</small></button>
          </div>
        );
      })}
    </div>
  );
}
