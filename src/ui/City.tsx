// Metropole: Bedeutung, Ausbau in eigener Hand, Kampfweise beim Erobern.
import { METROS, mayUpgrade, ROLES, TACTICS, UPGRADES, upgraded, type Tactic, type Upgrade } from '../sim/metros';
import { controllerOf, foesOf } from '../sim/war';
import type { Command, World } from '../sim/types';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function MetroPanel({ world, name, send }: { world: World; name: string; send: (c: Command) => void }) {
  const metro = METROS.find((m) => m.name === name);
  const me = world.player;
  if (!metro || !me) return null;
  const holder = controllerOf(world, metro.p);
  const enemy = foesOf(world, me).includes(holder);
  const siege = world.sieges[metro.p];
  const tactic = world.tactics[metro.p] ?? 'druck';
  return (
    <section>
      <h3>Metropole: {ROLES[metro.role].name}</h3>
      <p className="muted">{ROLES[metro.role].text} In der Hand von {world.nations[holder]?.name}.</p>
      {siege && <><small>Kampf um die Stadt: {Math.min(100, Math.round(siege.progress))} %</small><progress max={100} value={siege.progress} /></>}
      {enemy && (
        <>
          <small><b>So sollen deine Truppen hier vorgehen:</b></small>
          <div className="segments">
            {(Object.keys(TACTICS) as Tactic[]).map((t) => <button key={t} className={tactic === t ? 'active' : ''} onClick={() => send({ type: 'tactic', province: metro.p, tactic: t })}>{TACTICS[t].name}</button>)}
          </div>
          <small>{TACTICS[tactic].text} Schicke Heeresverbände in diese Region.</small>
        </>
      )}
      {holder === me && (Object.keys(UPGRADES) as Upgrade[]).map((u) => (
        <div key={u} className="recruit">
          <span><b>{UPGRADES[u].name}</b><small>{UPGRADES[u].text}</small></span>
          {upgraded(world, metro.p, u) ? <strong className="good">gebaut</strong>
            : <button disabled={!mayUpgrade(world, me, metro.p, u)} onClick={() => send({ type: 'upgrade', province: metro.p, upgrade: u })}>Bauen<small>{num.format(world.nations[me].gdp * UPGRADES[u].cost / 1000)} Mrd. $</small></button>}
        </div>
      ))}
    </section>
  );
}
