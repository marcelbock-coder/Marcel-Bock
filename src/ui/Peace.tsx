import { peaceWait } from '../sim/war';
import { useState } from 'react';
import { conquered, freeable, mayTakeAll, regionName, STATUS, termsChance, type Status, type Terms } from '../sim/peace';
import type { Command, War, World } from '../sim/types';

export function Negotiation({ world, war, target, send }: { world: World; war: War; target?: string; send: (c: Command) => void }) {
  const me = world.player!;
  const allies = (war.attackers.includes(me) ? war.attackers : war.defenders).length > 1;
  const [choice, setTerms] = useState<Terms>({ scope: 'held', regions: [], status: 'annex', spoils: allies ? 'conference' : 'conqueror' });
  const terms: Terms = { ...choice, target };
  const held = conquered(world, war, me, target);
  const all = mayTakeAll(world, war, me, target);
  const enemy = target ?? (war.attackers.includes(me) ? war.defenders : war.attackers)[0];
  const name = world.nations[enemy].name;
  const chance = termsChance(world, war, me, terms);
  const set = (patch: Partial<Terms>) => setTerms({ ...terms, ...patch });
  const nothing = terms.scope !== 'all' && (terms.scope === 'chosen' ? !held.some((p) => terms.regions.includes(p)) : !held.length);
  return (
    <div className="terms">
      <b>Bedingungen für {name}</b>
      <select aria-label="Umfang" value={terms.scope} onChange={(e) => set({ scope: e.target.value as Terms['scope'], regions: held })}>
        <option value="held">Alle besetzten Gebiete ({held.length})</option>
        <option value="chosen">Nur ausgewählte Gebiete</option>
        <option value="all" disabled={!all}>Das ganze Land{all ? '' : ' (erst ab halber Besetzung)'}</option>
      </select>
      {terms.scope === 'chosen' && (
        <div className="regions">
          {held.map((p) => (
            <label key={p}><input type="checkbox" checked={terms.regions.includes(p)} onChange={(e) => set({ regions: e.target.checked ? [...terms.regions, p] : terms.regions.filter((x) => x !== p) })} /> {regionName(p)}</label>
          ))}
          {!held.length && <small>Noch nichts erobert.</small>}
        </div>
      )}
      <select aria-label="Verwaltung" value={terms.status} onChange={(e) => set({ status: e.target.value as Status })}>
        {Object.entries(STATUS).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
      </select>
      <small>{STATUS[terms.status].text}</small>
      {(allies || held.some((p) => freeable(world, war, me, p))) && (
        <select aria-label="Beute" value={terms.spoils} onChange={(e) => set({ spoils: e.target.value as Terms['spoils'] })}>
          {allies && <option value="conference">Mit den Verbündeten aushandeln (Siegerkonferenz)</option>}
          <option value="conqueror">An angrenzende Sieger aufteilen</option>
          {allies && <option value="me">Alles an mich (verärgert Verbündete)</option>}
          {held.some((p) => freeable(world, war, me, p)) && <option value="free">Alte Staaten befreien, Rest wie erobert</option>}
        </select>
      )}
      <button disabled={(nothing || peaceWait(world, war) > 0) && !war.surrender} title={chance.reasons.map(([l, v]) => `${l}: ${v > 0 ? '+' : ''}${v}`).join('\n')} onClick={() => send({ type: 'terms', war: war.id, terms })}>
        {war.surrender ? `Frieden mit ${name} schließen` : `Von ${name} fordern (${chance.percent} %)`}
      </button>
    </div>
  );
}

/** Nach der Kapitulation des Gegners steht die Zeit, bis der Vertrag steht. */
export function Surrender({ world, send }: { world: World; send: (c: Command) => void }) {
  const war = world.wars.find((x) => x.surrender);
  if (!war) return null;
  return (
    <div className="overlay">
      <div className="card" role="dialog" aria-label="Kapitulation">
        <h2>{world.nations[war.surrender!].name} kapituliert</h2>
        <p>Du diktierst die Bedingungen. Was du nicht forderst, geht zurück.</p>
        <Negotiation world={world} war={war} send={send} />
      </div>
    </div>
  );
}
