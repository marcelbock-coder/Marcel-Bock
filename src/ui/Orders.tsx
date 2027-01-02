// Befehlsleiste: Wie viele Verbände welcher Gattung gehen wohin, und auf welchem Weg.
import { KINDS, marches, type Kind } from '../sim/forces';
import { provinces } from '../sim/geo';
import { capacity, foesOf } from '../sim/war';
import type { Command, World } from '../sim/types';

export interface Selection { at: number; counts: Partial<Record<Kind, number>>; via: '' | 'ship' | 'air' }

/** Die IDs der gewählten Verbände, die stärksten zuerst. */
export function chosenArmies(world: World | null, sel: Selection | null): number[] {
  if (!world || !sel) return [];
  return (Object.keys(KINDS) as Kind[]).flatMap((k) => world.armies
    .filter((a) => a.nation === world.player && a.at === sel.at && a.kind === k)
    .sort((a, b) => b.strength - a.strength).slice(0, sel.counts[k] ?? 0).map((a) => a.id));
}

export function Orders({ world, sel, onChange, send }: { world: World; sel: Selection; onChange: (s: Selection | null) => void; send: (c: Command) => void }) {
  const me = world.player!;
  const here = world.armies.filter((a) => a.nation === me && a.at === sel.at);
  const ids = chosenArmies(world, sel);
  const atWar = foesOf(world, me).length > 0;
  const walkers = here.some((a) => marches(a) && ids.includes(a.id));
  return (
    <div className="orders">
      <div className="row"><b>{provinces()[sel.at].name}</b><button className="link" onClick={() => onChange(null)}>schließen</button></div>
      {(Object.keys(KINDS) as Kind[]).map((k) => {
        const all = here.filter((a) => a.kind === k);
        if (!all.length) return null;
        const n = sel.counts[k] ?? 0;
        const strength = Math.round(all.reduce((s, a) => s + a.strength, 0) / all.length);
        const set = (v: number) => onChange({ ...sel, counts: { ...sel.counts, [k]: Math.max(0, Math.min(all.length, v)) } });
        return (
          <div key={k} className="stepper" title={KINDS[k].text}>
            <span><b>{KINDS[k].name}</b><small>Stärke {strength} %{all.some((a) => a.path.length) ? ' · teils unterwegs' : ''}</small></span>
            <button aria-label={`${KINDS[k].name} weniger`} onClick={() => set(n - 1)}>−</button>
            <output>{n} / {all.length}</output>
            <button aria-label={`${KINDS[k].name} mehr`} onClick={() => set(n + 1)}>+</button>
          </div>
        );
      })}
      {(
        <>
          {walkers && (
            <div className="segments">
              {([['', 'Marsch'], ['ship', 'Schiff'], ['air', 'Flug']] as const).map(([v, label]) => (
                <button key={v} className={sel.via === v ? 'active' : ''} onClick={() => onChange({ ...sel, via: v })}>{label}</button>
              ))}
            </div>
          )}
          <small>
            {sel.via === 'ship' ? `Langsam, Ziel an der Küste. Höchstens ${capacity(world, me, 'ship')} Verbände gleichzeitig.`
              : sel.via === 'air' ? `Schnell, aber klein: höchstens ${capacity(world, me, 'air')} Verbände, und nur ein Teil kommt an.`
              : ids.length ? 'Jetzt das Ziel auf der Karte anklicken.' : 'Anzahl wählen.'}
          </small>
          {atWar && <div className="row">
            <button disabled={!walkers} onClick={() => send({ type: 'spread', armies: ids })}>Auf die Front verteilen</button>
          </div>}
          {!atWar && <small>Im Frieden kannst du auf eigenem Gebiet und zu Verbündeten verlegen.</small>}
        </>
      )}
      <button className="danger" disabled={!ids.length} onClick={() => { send({ type: 'disband', armies: ids }); onChange(null); }}>Gewählte auflösen</button>
    </div>
  );
}
