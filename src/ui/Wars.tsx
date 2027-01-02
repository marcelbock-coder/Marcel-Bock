import { peaceWait } from '../sim/war';
import { Surges, Zones } from './Extra';
import { Campaign } from './Strategy';
import { alliedAdvice } from '../sim/advice';
import { Friends } from './Mailbox';
import { formatDay } from '../sim/calendar';
import { Negotiation } from './Peace';
import { Forces, Research } from './Forces';
import { mayStrike } from '../sim/nukes';
import { provinces } from '../sim/geo';
import { OPERATIONS, planOf, sectors, type Operation } from '../sim/plan';
import { deployment, exhaustion, helpChance, helpers, mayAsk, occupied, peaceChance, sideOf } from '../sim/war';
import type { Command, PeaceKind, War, World } from '../sim/types';

const PEACE: [PeaceKind, string][] = [['ceasefire', 'Waffenstillstand (Front bleibt)'], ['white', 'Frieden auf alten Grenzen']];
const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

function Side({ world, war, ids, onCountry }: { world: World; war: War; ids: string[]; onCountry: (id: string) => void }) {
  const lead = ids[0];
  const enemies = war.attackers.includes(lead) ? war.defenders : war.attackers;
  const armies = world.armies.filter((a) => ids.includes(a.nation));
  const losses = ids.reduce((s, id) => s + (war.losses[id] ?? 0), 0);
  return (
    <div className="side">
      <button className="link" onClick={() => onCountry(lead)}>{world.nations[lead].name}</button>
      {ids.length > 1 && <small> +{ids.length - 1} Verbündete</small>}
      {ids.slice(1).map((id) => {
        const d = deployment(world, id);
        return <small key={id} className="row"><span>{world.nations[id].name}</span><span>{d.front} an der Front{d.moving ? `, ${d.moving} unterwegs` : ''}{d.home ? `, ${d.home} daheim` : ''}</span></small>;
      })}
      <small className="row"><span>Armeen {armies.length}</span><span>Verluste {num.format(losses)}</span></small>
      <small className="row"><span>Besetzt {num.format(occupied(world, lead, enemies) * 100)} %</span><span>Kriegsmüde {num.format(exhaustion(world, war, lead))}</span></small>
    </div>
  );
}

function Council({ world, war, send, onPoint, choosing, onChooseFocus }: { world: World; war: War; send: (c: Command) => void; onPoint: (province: number) => void; choosing: boolean; onChooseFocus: () => void }) {
  const me = world.player!;
  const side = sideOf(war, me)!;
  const leads = side[0] === me;
  const plan = planOf(war, me);
  const enemies = war.attackers.includes(me) ? war.defenders : war.attackers;
  const strength = (ids: string[]) => world.armies.filter((a) => ids.includes(a.nation)).reduce((s, a) => s + a.strength * (1 + world.nations[a.nation].tech / 100), 0);
  const ratio = strength(side) / (strength(enemies) + 1);
  const advised: Operation = ratio > 1.5 ? 'offensive' : ratio < 0.8 ? 'defence' : world.nations[me].treasury > 0 && world.epoch !== 1936 ? 'drones' : 'encircle';
  const allies = side.filter((x) => x !== me);
  return (
    <div className="council">
      <b>Kriegsrat</b>
      <p className="muted">
        Dein Verteidigungsressort: Kräfteverhältnis {num.format(ratio * 100)} %. Empfehlung: <button className="link" disabled={!leads} onClick={() => send({ type: 'operation', war: war.id, op: advised })}>{OPERATIONS[advised].name}</button>.
        {allies.length > 0 && ` Mit dir kämpfen ${allies.slice(0, 5).map((x) => world.nations[x].name).join(', ')}${allies.length > 5 ? ` und ${allies.length - 5} weitere` : ''}; sie folgen dem gemeinsamen Plan.`}
      </p>
      {leads ? (
        <>
          <select aria-label="Operation" value={plan.op} onChange={(e) => send({ type: 'operation', war: war.id, op: e.target.value as Operation })}>
            {Object.entries(OPERATIONS).filter(([id]) => world.epoch !== 1936 || id !== 'drones').map(([id, o]) => <option key={id} value={id}>{o.name}{o.cost ? ` (${num.format(world.nations[me].gdp * o.cost / 1000)} Mrd. $ im Monat)` : ''}</option>)}
          </select>
          <small>{OPERATIONS[plan.op].text}</small>
          <div className="row">
            <button className="link" onClick={onChooseFocus}>{choosing ? 'Jetzt Ziel auf der Karte anklicken …' : plan.focus === undefined ? 'Schwerpunkt auf der Karte wählen' : `Schwerpunkt: ${provinces()[plan.focus].name}`}</button>
            {plan.focus !== undefined && <button className="link" onClick={() => send({ type: 'focus', war: war.id, province: null })}>aufheben</button>}
          </div>
        </>
      ) : <small>Die Operation bestimmt {world.nations[side[0]].name}: {OPERATIONS[plan.op].name}.</small>}
      {alliedAdvice(world, war, me).map((a) => (
        <div key={a.from} className="tip">
          <small><b>{world.nations[a.from].name} rät:</b> {a.text}</small>
          {a.command && <button className="link" onClick={() => send(a.command!)}>{a.label}</button>}
        </div>
      ))}
      {sectors(world, war, me).map((s) => (
        <div key={s.at} className="row">
          <button className="link" onClick={() => onPoint(s.at)}>{s.attacking ? 'Angriff' : 'Abwehr'}: {s.name}</button>
          <span className="actions">
            <button onClick={() => send({ type: 'sector', war: war.id, province: s.at, move: 'reinforce' })}>Verstärken</button>
            {s.attacking && <button onClick={() => send({ type: 'sector', war: war.id, province: s.at, move: 'retreat' })}>Abbrechen</button>}
          </span>
        </div>
      ))}
    </div>
  );
}

export interface FrontControls { onPoint: (province: number) => void; choosing: number | null; onChooseFocus: (war: number) => void }

export function Wars({ world, send, onCountry, onShow, front }: { world: World; send: (c: Command) => void; onCountry: (id: string) => void; onShow: (war: War) => void; front: FrontControls }) {
  const own = (w: War) => (world.player && sideOf(w, world.player) ? 1 : 0);
  const wars = [...world.wars].sort((a, b) => own(b) - own(a));
  return (
    <>
      {world.player && <Forces world={world} send={send} onPoint={front.onPoint} />}
      {world.player && <Friends world={world} send={send} />}
      {world.player && <Surges world={world} send={send} />}
      {world.player && <Zones world={world} send={send} />}
      {world.player && <Campaign world={world} onCountry={onCountry} />}
      {world.player && <Research world={world} send={send} />}
      {!wars.length && <p className="muted">Zurzeit herrscht kein Krieg.</p>}
      {wars.map((war) => {
        const own = world.player && sideOf(war, world.player);
        return (
          <section key={war.id} className="war">
            <div className="row"><small>seit {war.old ? 'vor Spielbeginn' : formatDay(war.start)}</small><button className="link" onClick={() => onShow(war)}>Zur Front</button></div>
            <Side world={world} war={war} ids={war.attackers} onCountry={onCountry} />
            <div className="muted">gegen</div>
            <Side world={world} war={war} ids={war.defenders} onCountry={onCountry} />
            {own && world.player && mayStrike(world, world.player) && (
              <button className="danger" onClick={() => {
                const target = (war.attackers.includes(world.player!) ? war.defenders : war.attackers)[0];
                if (window.confirm(`Atomwaffen gegen ${world.nations[target].name} einsetzen?\nDas ist das letzte Mittel. Die Folgen sind verheerend, die Welt wird sich abwenden, und ein Gegenschlag ist möglich.`)) send({ type: 'nuke', target });
              }}>Atomwaffen einsetzen (letztes Mittel)</button>
            )}
            {own && <Council world={world} war={war} send={send} onPoint={front.onPoint} choosing={front.choosing === war.id} onChooseFocus={() => front.onChooseFocus(war.id)} />}
            {own && world.player && helpers(world, war, world.player).length > 0 && (
              <div className="help">
                <b>Um Hilfe bitten</b>
                {helpers(world, war, world.player).map((id) => (
                  <div key={id} className="row">
                    <button className="link" onClick={() => onCountry(id)}>{world.nations[id].name}</button>
                    <span className="actions">
                      {(['troops', 'aid'] as const).map((help) => {
                        const c = helpChance(world, war, world.player!, id, help);
                        return <button key={help} disabled={!mayAsk(world, war, id)} title={c.reasons.map(([l, v]) => `${l}: ${v > 0 ? '+' : ''}${v}`).join('\n')} onClick={() => send({ type: 'ask', war: war.id, ally: id, help })}>{help === 'troops' ? 'Truppen' : 'Waffen'} {c.percent} %</button>;
                      })}
                    </span>
                  </div>
                ))}
                <small>Truppen schicken fast nur enge Freunde und Bündnispartner. Jeden kannst du alle sechs Monate einmal fragen.</small>
              </div>
            )}
            {own && (
              <div className="actions">
                {own[0] === world.player ? PEACE.map(([kind, label]) => {
                  const c = peaceChance(world, war, world.player!, kind);
                  return <button key={kind} disabled={peaceWait(world, war) > 0} title={c.reasons.map(([l, v]) => `${l}: ${v > 0 ? '+' : ''}${v}`).join('\n')} onClick={() => send({ type: 'peace', war: war.id, kind })}>{label} ({c.percent} %)</button>;
                }).concat(<Negotiation key="terms" world={world} war={war} send={send} />) : <small>Über den Frieden entscheidet {world.nations[own[0]].name}.</small>}
                {peaceWait(world, war) > 0 && <small>Angebot abgelehnt. Neue Verhandlungen in {peaceWait(world, war)} Tagen.</small>}
                <small>Eigene Marke auf der Karte anklicken, Anzahl wählen, dann das Ziel.</small>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
