import { useState } from 'react';
import { hasNukes } from '../sim/forces';
import { defendersOf } from '../sim/war';
import { campaign, improvements, odds, REGIONS, voices, type Region } from '../sim/strategy';
import type { World } from '../sim/types';

const tone = (chance: number) => (chance >= 60 ? 'good' : chance < 40 ? 'bad' : '');

/** Vor der Kriegserklärung: Wie stehen die Chancen? */
export function Estimate({ world, target }: { world: World; target: string }) {
  const me = world.player!;
  const chance = odds(world, me, target);
  const tips = improvements(world, me, target);
  const said = voices(world, me, target);
  return (
    <details className="estimate" open>
      <summary>Siegchance <strong className={tone(chance)}>{chance} %</strong></summary>
      <progress max={100} value={chance} />
      <small>Geschätzt: Sieg {chance} %, Niederlage {100 - chance} %. Keine Garantie.{defendersOf(world, me, target).some((id) => hasNukes(world, id)) && ' Auf der Gegenseite steht eine Atommacht, deshalb höchstens 55 %.'}</small>
      {tips.length > 0 && <small><b>So steigt die Chance:</b></small>}
      {tips.map((t) => <small key={t.text} className="row"><span>{t.text}</span><strong className="good">+{t.gain}</strong></small>)}
      {said.map((v) => <div key={v.from} className="tip"><small><b>{world.nations[v.from].name}:</b> {v.text}</small></div>)}
    </details>
  );
}

export function Campaign({ world, onCountry }: { world: World; onCountry: (id: string) => void }) {
  const [region, setRegion] = useState<Region | ''>('');
  const plan = region ? campaign(world, world.player!, region) : null;
  const name = (id: string) => <button className="link" onClick={() => onCountry(id)}>{world.nations[id].name}</button>;
  return (
    <div className="forces">
      <b>Feldzugsplaner</b>
      <select aria-label="Region erobern" value={region} onChange={(e) => setRegion(e.target.value as Region | '')}>
        <option value="">Welche Region willst du erobern?</option>
        {Object.entries(REGIONS).map(([id, r]) => <option key={id} value={id}>{r.name}</option>)}
      </select>
      {plan && (
        <>
          <small>{plan.total} Staaten liegen außerhalb deines Bündnisses. Der Stab empfiehlt diese Reihenfolge:</small>
          {plan.steps.map((s, i) => (
            <div key={s.target} className="tip">
              <span>{i + 1}. {name(s.target)} <strong className={tone(s.chance)}>{s.chance} %</strong></span>
              <small>{s.how}.{s.warn && ` Achtung: ${s.warn}.`}</small>
            </div>
          ))}
          {plan.partners.length > 0 && <small><b>Sinnvolle Partner:</b> {plan.partners.map((p, i) => <span key={p.id}>{i > 0 && ', '}{name(p.id)} (Zusage {p.ask} %)</span>)}</small>}
          {!plan.partners.length && <small>Für das erste Ziel findet sich derzeit kein Partner, der zusagen würde.</small>}
          <small>Nimm dir ein Ziel nach dem anderen vor und schließe Frieden, bevor du weiterziehst.</small>
        </>
      )}
    </div>
  );
}
