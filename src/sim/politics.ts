// Parteien und Wahlen.
import { PARTIES_1936 } from '../data/epoch1936';
import { BLOCS, PARTIES } from '../data/parties2026';
import { report } from './actions';
import { random } from './rng';
import { clamp } from './relations';
import type { Budget, Family, Nation, Traits, World } from './types';

/** Was eine Richtung an Haushalt und Auftreten verschiebt. */
export const FAMILIES: Record<Family, { budget: Partial<Budget>; traits: Partial<Traits> }> = {
  konservativ: { budget: { military: 4, industry: 2, social: -4 }, traits: { aggression: 0.05, caution: 0.05 } },
  sozial: { budget: { social: 7, military: -3 }, traits: { aggression: -0.08, trade: 0.05 } },
  liberal: { budget: { industry: 4, research: 3, social: -3 }, traits: { trade: 0.15 } },
  grün: { budget: { research: 5, social: 3, military: -3 }, traits: { aggression: -0.12, caution: 0.1 } },
  links: { budget: { social: 10, military: -6, industry: -2 }, traits: { aggression: -0.1, trade: -0.05 } },
  national: { budget: { military: 7, research: -2 }, traits: { aggression: 0.18, trade: -0.15, caution: -0.1 } },
};

export function createParties(w: World, id: string, democracy: boolean): Nation['parties'] {
  if (w.epoch === 1936) {
    const then = PARTIES_1936[id];
    if (then) return then.map(([name, family, gov, support]) => ({ name, family, gov, support }));
  } else if (PARTIES[id]) return PARTIES[id].map((x) => ({ ...x }));
  if (!democracy) return [];
  const ruling = Math.floor(random(w) * BLOCS.length);
  return BLOCS.map(([name, family], i) => ({ name, family, gov: i === ruling, support: 18 + random(w) * 14 + (i === ruling ? 8 : 0) }));
}

export const rulingFamily = (n: Nation) => n.parties.filter((p) => p.gov).sort((a, b) => b.support - a.support)[0]?.family;

/** Monatlich: Die Regierungsparteien gewinnen bei Ruhe und verlieren bei Unruhe. */
export function driftSupport(w: World) {
  for (const n of Object.values(w.nations)) {
    if (!n.parties.length) continue;
    for (const p of n.parties) {
      p.support = clamp(p.support + (random(w) - 0.5) * 2.4 + (p.gov ? (n.stability - 58) * 0.025 : 0), 2, 70);
    }
    const total = n.parties.reduce((s, p) => s + p.support, 0);
    for (const p of n.parties) p.support *= 100 / total;
  }
}

export function changeGovernment(w: World, n: Nation, winner = n.parties.filter((p) => !p.gov).sort((a, b) => b.support - a.support)[0]) {
  n.newGovernment = w.day;
  for (const p of n.parties) p.gov = p === winner;
  const shiftBy = winner ? FAMILIES[winner.family].traits : {};
  const nudge = (v: number, k: keyof Traits) => clamp(v + (shiftBy[k] ?? 0) * 2 + (random(w) - 0.5) * 0.3, 0.05, 0.95);
  n.traits = { aggression: nudge(n.traits.aggression, 'aggression'), trade: nudge(n.traits.trade, 'trade'), caution: nudge(n.traits.caution, 'caution') };
}

/** Wahlausgang. Gibt zurück, ob die Regierung wechselt. */
export function vote(w: World, n: Nation): boolean {
  const ranked = n.parties.map((p) => ({ p, score: p.support + (random(w) - 0.5) * 14 })).sort((a, b) => b.score - a.score);
  const winner = ranked[0]?.p;
  if (!winner) return false;
  const change = !winner.gov;
  if (change) changeGovernment(w, n, winner);
  if (n.gdp > 2e5 || n.id === w.player) {
    report(w, 'politik', change ? `Wahl in ${n.name}: ${winner.name} gewinnt und führt die neue Regierung.` : `Wahl in ${n.name}: ${winner.name} gewinnt und regiert weiter.`, [n.id]);
  }
  return change;
}
