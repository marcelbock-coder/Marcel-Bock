import { act } from './actions';
import { aiBudget, aiTurn } from './ai';
import { dateOf } from './calendar';
import { monthlyEconomy } from './economy';
import { elections, monthlyEvents } from './events';
import { random } from './rng';
import { clamp } from './relations';
import type { Command, World } from './types';

const powers = new WeakMap<World, { month: number; ids: string[] }>();
/** Die 25 größten Volkswirtschaften, monatsweise bestimmt. */
function greatPowers(w: World): string[] {
  const d = dateOf(w.day);
  const month = d.getUTCFullYear() * 12 + d.getUTCMonth();
  let hit = powers.get(w);
  if (hit?.month !== month) {
    // Stand zum Monatsersten, damit ein geladener Spielstand gleich weiterläuft.
    hit = { month, ids: Object.keys(w.nations).sort((a, b) => w.nations[b].gdp - w.nations[a].gdp).slice(0, 25) };
    powers.set(w, hit);
  }
  return hit.ids;
}

/** Ein Tag. */
export function tick(w: World) {
  w.day++;
  const first = dateOf(w.day).getUTCDate() === 1;
  if (first) {
    // Verhältnisse pendeln langsam zu ihrem Grundwert zurück.
    for (const r of Object.values(w.relations)) {
      const anchor = r.pact ? Math.max(r.base, 45) : r.trade ? Math.max(r.base, 15) : r.sanctions.length ? Math.min(r.base, -35) : r.base;
      r.value = clamp(r.value + (anchor - r.value) * 0.04, -100, 100);
    }
    monthlyEconomy(w);
    monthlyEvents(w);
  }
  elections(w);
  // Jeder Staat denkt ungefähr alle zwei bis drei Monate nach, große öfter.
  const ids = Object.keys(w.nations);
  const big = greatPowers(w);
  ids.forEach((id, i) => {
    const n = w.nations[id];
    const every = big.includes(id) ? 30 : 75;
    if ((w.day + i) % every !== 0) return;
    if (id === w.player && !w.delegate) return;
    const threatened = (w.neighbors[id] ?? []).some((x) => (w.relations[id < x ? `${id}|${x}` : `${x}|${id}`]?.value ?? 0) < -55);
    aiBudget(n, threatened);
    aiTurn(w, id, big);
  });
}

export function command(w: World, c: Command) {
  const player = w.player;
  if (!player) return;
  if (c.type === 'action') act(w, player, c.target, c.kind, random(w));
  else if (c.type === 'budget') w.nations[player].budget = { ...c.budget };
  else w.delegate = c.on;
}
