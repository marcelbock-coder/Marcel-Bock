import { formatDay } from '../sim/calendar';
import { exhaustion, helpChance, helpers, mayAsk, occupied, peaceChance, sideOf, warOf } from '../sim/war';
import type { Command, PeaceKind, War, World } from '../sim/types';

const PEACE: [PeaceKind, string][] = [['ceasefire', 'Waffenstillstand (Front bleibt)'], ['white', 'Frieden auf alten Grenzen'], ['annex', 'Gebiete fordern']];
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
      <small className="row"><span>Armeen {armies.length}</span><span>Verluste {num.format(losses)}</span></small>
      <small className="row"><span>Besetzt {num.format(occupied(world, lead, enemies) * 100)} %</span><span>Kriegsmüde {num.format(exhaustion(world, war, lead))}</span></small>
    </div>
  );
}

export function Wars({ world, send, onCountry, onShow }: { world: World; send: (c: Command) => void; onCountry: (id: string) => void; onShow: (war: War) => void }) {
  const mine = world.player ? warOf(world, world.player) : undefined;
  const wars = [...world.wars].sort((a) => (a.id === mine?.id ? -1 : 0));
  if (!wars.length) return <p className="muted">Zurzeit herrscht kein Krieg.</p>;
  return (
    <>
      {wars.map((war) => {
        const own = world.player && sideOf(war, world.player);
        return (
          <section key={war.id} className="war">
            <div className="row"><small>seit {war.old ? 'vor Spielbeginn' : formatDay(war.start)}</small><button className="link" onClick={() => onShow(war)}>Zur Front</button></div>
            <Side world={world} war={war} ids={war.attackers} onCountry={onCountry} />
            <div className="muted">gegen</div>
            <Side world={world} war={war} ids={war.defenders} onCountry={onCountry} />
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
                <label className="check"><input type="checkbox" checked={world.generals} onChange={(e) => send({ type: 'generals', on: e.target.checked })} /> Generäle führen meine Armeen</label>
                {own[0] === world.player ? PEACE.map(([kind, label]) => {
                  const c = peaceChance(world, war, world.player!, kind);
                  return <button key={kind} title={c.reasons.map(([l, v]) => `${l}: ${v > 0 ? '+' : ''}${v}`).join('\n')} onClick={() => send({ type: 'peace', war: war.id, kind })}>{label} ({c.percent} %)</button>;
                }) : <small>Über den Frieden entscheidet {world.nations[own[0]].name}.</small>}
                <small>Eigene Armee auf der Karte anklicken, dann das Ziel.</small>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
