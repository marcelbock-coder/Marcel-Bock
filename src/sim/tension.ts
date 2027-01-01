// Spannungen zwischen anderen Staaten können auch ohne den Spieler in Krieg umschlagen.
import { report } from './actions';
import { random } from './rng';
import { peek, shift } from './relations';
import { hasNukes } from './forces';
import { canDeclare, declareWar, defendersOf, warOf } from './war';
import type { World } from './types';

export function tensionMonth(w: World) {
  const pairs: [string, string, number][] = [];
  for (const [id, near] of Object.entries(w.neighbors)) {
    for (const other of near) {
      if (id >= other || !w.nations[id] || !w.nations[other] || id === w.player || other === w.player) continue;
      const value = peek(w, id, other).value;
      if (value <= -25) pairs.push([id, other, value]);
    }
  }
  if (!pairs.length) return;
  const [a, b, value] = pairs[Math.floor(random(w) * pairs.length)];
  // Je schlechter das Verhältnis, desto eher kippt es.
  if (value > -45 || random(w) > 0.5) {
    if (random(w) < 0.35) {
      shift(w, a, b, -18);
      report(w, 'krise', `Die Spannungen zwischen ${w.nations[a].name} und ${w.nations[b].name} verschärfen sich.`, [a, b]);
    }
    return;
  }
  if (w.wars.length >= 5 || warOf(w, a) || warOf(w, b)) return;
  const [attacker, target] = w.nations[a].military >= w.nations[b].military ? [a, b] : [b, a];
  if (!canDeclare(w, attacker, target) || defendersOf(w, attacker, target).some((d) => hasNukes(w, d)) || hasNukes(w, target)) return;
  if (random(w) < Math.min(0.5, -value / 200)) declareWar(w, attacker, target);
}
