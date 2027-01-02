// Truppenverteilung: Wo steht was, und wie viele Verbände sollen an welchen Frontabschnitt.
import { useState } from 'react';
import { KINDS, marches, type Kind } from '../sim/forces';
import { provinces } from '../sim/geo';
import { controllerOf, foesOf } from '../sim/war';
import type { Army, Command, World } from '../sim/types';

const kinds = (list: Army[]) => (Object.keys(KINDS) as Kind[]).map((k) => [k, list.filter((a) => a.kind === k).length] as const).filter(([, n]) => n).map(([k, n]) => `${n} ${KINDS[k].name}`).join(', ');
const average = (list: Army[]) => Math.round(list.reduce((s, a) => s + a.strength, 0) / Math.max(1, list.length));

export function TroopPlan({ world, send, onPoint }: { world: World; send: (c: Command) => void; onPoint: (p: number) => void }) {
  const me = world.player!;
  const [plan, setPlan] = useState<Record<number, number>>({});
  const all = world.armies.filter((a) => a.nation === me);
  const own = all.filter((a) => !a.garrison);
  if (!all.length) return null;
  const foes = foesOf(world, me);
  const near = (p: number) => provinces()[p].n.filter((q) => foes.includes(controllerOf(world, q)));
  const enemy = (p: number) => { const around = [p, ...near(p)]; return world.armies.filter((a) => around.includes(a.at) && foes.includes(a.nation)).length; };
  const isFront = (p: number) => near(p).length > 0 || foes.includes(controllerOf(world, p));
  const moving = own.filter((a) => a.path.length);
  const standing = own.filter((a) => !a.path.length);
  const at = (p: number) => standing.filter((a) => a.at === p);
  const places = [...new Set(standing.map((a) => a.at))];
  const reserve = places.filter((p) => !isFront(p));
  const front = !foes.length ? [] : provinces().flatMap((_, i) => (controllerOf(world, i) === me && near(i).length ? [i] : []))
    .concat(places.filter((p) => isFront(p) && controllerOf(world, p) !== me))
    .sort((a, b) => enemy(b) - enemy(a) || at(b).length - at(a).length);
  const walkers = own.filter(marches).length;
  const walkersAt = (p: number) => own.filter((a) => marches(a) && (a.path.at(-1) ?? a.at) === p).length;
  const target = (p: number) => plan[p] ?? walkersAt(p);
  const used = front.reduce((s, p) => s + target(p), 0);
  const row = (p: number) => (
    <div key={p} className="stepper">
      <span><button className="link" onClick={() => onPoint(p)}>{provinces()[p].name}</button><small>{at(p).length ? `${kinds(at(p))}, Stärke ${average(at(p))} %` : 'unbesetzt'} · Gegner: {enemy(p)}</small></span>
      <button aria-label={`${provinces()[p].name} weniger`} disabled={target(p) <= 0} onClick={() => setPlan({ ...plan, [p]: target(p) - 1 })}>−</button>
      <output>{target(p)}</output>
      <button aria-label={`${provinces()[p].name} mehr`} disabled={used >= walkers} onClick={() => setPlan({ ...plan, [p]: target(p) + 1 })}>+</button>
    </div>
  );
  return (
    <details className="forces" open={foes.length > 0}>
      <summary>Truppenverteilung <strong>{all.length} Verbände</strong></summary>
      <small>Front: {standing.filter((a) => isFront(a.at)).length} · unterwegs: {moving.length} · Reserve: {standing.filter((a) => !isFront(a.at)).length} · Besatzung: {all.length - own.length}</small>
      {front.length > 0 && (
        <>
          <b>Front (Soll je Abschnitt)</b>
          <div className="troop-list">{front.slice(0, 30).map(row)}</div>
          <small>{walkers - used} Landverbände frei. Ohne Landweg geht es per Schiff oder Flug.</small>
          <div className="actions">
            <button disabled={!Object.keys(plan).length} onClick={() => { send({ type: 'assign', plan: Object.fromEntries(front.map((p) => [p, target(p)])) }); setPlan({}); }}>Verteilung befehlen</button>
            {Object.keys(plan).length > 0 && <button onClick={() => setPlan({})}>Verwerfen</button>}
          </div>
        </>
      )}
      {moving.length > 0 && <><b>Unterwegs</b>{moving.slice(0, 20).map((a) => <small key={a.id}>{KINDS[a.kind].name}: {provinces()[a.at].name} → {provinces()[a.path.at(-1)!].name}{a.via === 'ship' ? ` (Schiff, noch ${a.wait} Tage)` : a.via === 'air' ? ` (Flug, noch ${a.wait} Tage)` : ''}</small>)}</>}
      {reserve.length > 0 && <><b>Reserve</b>{reserve.map((p) => <small key={p}><button className="link" onClick={() => onPoint(p)}>{provinces()[p].name}</button> {kinds(at(p))}, Stärke {average(at(p))} %</small>)}</>}
    </details>
  );
}
