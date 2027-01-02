import { pactFactor } from './mind';
import { act, available, chance, improveCost } from './actions';
import { offer } from './diplomacy';
import { random } from './rng';
import { peek } from './relations';
import type { ActionKind, Nation, World } from './types';

/** Passt den Haushalt an die Lage an. */
export function aiBudget(n: Nation, threatened: boolean) {
  const b = { industry: 30, social: 40, military: Math.round(8 + n.traits.aggression * 14), research: 15 };
  if (threatened) b.military += 12;
  if (n.stability < 45) { b.social += 8; b.military -= 4; b.industry -= 4; }
  if (n.treasury < -n.gdp * 0.4) { b.social -= 5; b.industry -= 5; }
  n.budget = b;
}

/** Ein Staat wählt höchstens eine Handlung: die mit der höchsten Punktzahl. */
export function aiTurn(w: World, id: string, big: string[]) {
  const n = w.nations[id];
  const pool = new Set<string>([...(w.neighbors[id] ?? [])]);
  for (let i = 0; i < 4; i++) pool.add(big[Math.floor(random(w) * big.length)]);
  let best: { to: string; kind: ActionKind; score: number } | null = null;
  const consider = (to: string, kind: ActionKind, score: number) => {
    if (score > (best?.score ?? 20) && available(w, id, to, kind)) best = { to, kind, score };
  };
  for (const to of pool) {
    const other = w.nations[to];
    if (!other || to === id) continue;
    const r = peek(w, id, to);
    const noise = random(w) * 20;
    const weight = Math.min(20, Math.log10(other.gdp) * 3);
    if (r.value > 5) consider(to, 'trade', (chance(w, id, to, 'trade').percent * 0.5 + weight) * n.traits.trade + noise);
    if (r.value > 45) consider(to, 'pact', (chance(w, id, to, 'pact').percent * 0.6) * n.traits.caution * pactFactor(w, id, to) + noise - 5);
    if (r.value > -30 && r.value < 60 && n.treasury > improveCost(w, id)) consider(to, 'improve', 10 + weight * n.traits.trade + noise);
    if (r.value < -50 && n.gdp > other.gdp * 0.4) consider(to, 'sanction', -r.value * n.traits.aggression * 0.5 + noise - 5);
    if (r.value > -20) consider(to, 'endSanction', 30 + r.value + noise);
    if (r.value < -5) consider(to, 'endTrade', 15 - r.value + noise);
    if (r.value < 0) consider(to, 'endPact', 30 - r.value + noise);
  }
  const chosen = best as { to: string; kind: ActionKind } | null;
  if (!chosen) return;
  // Angebote an den Spieler werden nicht ungefragt angenommen.
  if (chosen.to === w.player && !w.delegate && (chosen.kind === 'trade' || chosen.kind === 'pact')) { offer(w, id, chosen.kind); return; }
  act(w, id, chosen.to, chosen.kind, random(w));
}
