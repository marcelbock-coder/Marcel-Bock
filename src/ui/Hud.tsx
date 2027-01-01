// Kennzahlenleiste der eigenen Regierung, wie in Kriegsspielen am oberen Rand.
import { KINDS, type Kind } from '../sim/forces';
import { foesOf } from '../sim/war';
import type { World } from '../sim/types';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1, notation: 'compact' });

export function Hud({ world }: { world: World }) {
  const me = world.player!;
  const n = world.nations[me];
  if (!n) return null;
  const own = world.armies.filter((a) => a.nation === me);
  const items: [string, string, boolean?][] = [
    ['Kasse', `${num.format(n.treasury / 1000)} Mrd. $`, n.treasury < 0],
    ['Wirtschaft', `${num.format(n.gdp / 1000)} Mrd. $`],
    ['Wehrfähige', num.format(n.manpower)],
    ['Stabilität', `${Math.round(n.stability)} %`, n.stability < 35],
    ['Technik', String(Math.round(n.tech))],
    ...(Object.keys(KINDS) as Kind[]).filter((k) => own.some((a) => a.kind === k)).map((k): [string, string] => [KINDS[k].name, String(own.filter((a) => a.kind === k).length)]),
    ['Gegner', String(foesOf(world, me).length), foesOf(world, me).length > 0],
  ];
  return <div className="hud" aria-label="Lage deines Staates">{items.map(([label, value, bad]) => <div key={label}><small>{label}</small><b className={bad ? 'bad' : ''}>{value}</b></div>)}</div>;
}
