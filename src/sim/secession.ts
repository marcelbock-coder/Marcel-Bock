// Neue Staaten: Wo die Lage angespannt ist, spalten sich Regionen ab, friedlich oder im Krieg.
import { BREAKAWAYS, type Breakaway } from '../data/breakaways';
import { report } from './actions';
import { note } from './chronicle';
import { coreOf, provinces } from './geo';
import { createParties } from './politics';
import { random } from './rng';
import { clamp, relation } from './relations';
import { annex, ownerOf } from './transfer';
import { armyCount, controllerOf, declareWar, warOf } from './war';
import type { Nation, World } from './types';

/** Das Land, zu dem eine Region ursprünglich gehört: nach einer Abspaltung der neue Staat. */
export const homeOf = (w: World, p: number) => w.born[p] ?? provinces()[p].owner;

const homeland = (b: Breakaway) => coreOf(b.id);

export function mayBreakAway(w: World, b: Breakaway): boolean {
  const land = homeland(b);
  return !!w.nations[b.parent] && !w.nations[b.id] && land.length > 0 && land.every((p) => ownerOf(w, p) === b.parent && controllerOf(w, p) === b.parent);
}

export function secede(w: World, b: Breakaway, violent: boolean) {
  const parent = w.nations[b.parent];
  const land = homeland(b);
  const state: Nation = {
    ...structuredClone(parent), id: b.id, name: b.name, pop: 1, gdp: 1, industry: 1, treasury: 0, manpower: 0, military: 0,
    energy: { out: 0, use: 1 }, materials: { out: 0, use: 1 }, stability: 60, prestige: 20, agency: 0, newGovernment: w.day,
    parties: createParties(w, b.id, parent.democracy), nextElection: parent.democracy ? w.day + 365 : null, shock: { growth: 0, until: 0 },
  };
  w.nations[b.id] = state;
  annex(w, b.id, land);
  for (const p of land) w.born[p] = b.id;
  state.energy.use = state.materials.use = state.industry = Math.max(1, state.industry);
  state.manpower = Math.round(state.pop * 0.006);
  state.military = Math.max(1, Math.round(parent.military * (state.pop / parent.pop) * 1.5));
  state.treasury = state.gdp * 0.03;
  // Nachbarschaft aus den Regionen ableiten.
  const near = new Set(land.flatMap((p) => provinces()[p].n.map((q) => ownerOf(w, q))).filter((id) => id !== b.id && w.nations[id]));
  w.neighbors = { ...w.neighbors, [b.id]: [...near] };
  for (const id of near) w.neighbors[id] = [...new Set([...(w.neighbors[id] ?? []), b.id])];
  Object.assign(relation(w, b.id, b.parent), violent ? { value: -80, base: -55 } : { value: -20, base: 0 });
  parent.stability = clamp(parent.stability - 6, 0, 100);
  const text = violent ? `${b.name} erklärt sich für unabhängig. ${parent.name} will das nicht hinnehmen.` : `${b.name} wird unabhängig. ${parent.name} erkennt den neuen Staat an.`;
  report(w, 'krise', text, [b.id, b.parent]);
  note(w, text);
  // Über den Kopf des Spielers hinweg wird kein Krieg erklärt.
  if (violent && (b.parent !== w.player || w.delegate) && !warOf(w, b.parent)) {
    declareWar(w, b.parent, b.id, { [b.parent]: Math.min(6, armyCount(parent.military)), [b.id]: Math.max(1, armyCount(state.military)) });
  }
}

export function secessionMonth(w: World) {
  for (const b of BREAKAWAYS) {
    if (!mayBreakAway(w, b)) continue;
    const parent = w.nations[b.parent];
    const tension = Math.max(0, 45 - parent.stability) / 45;
    const chance = 0.0004 + tension * 0.03 + (warOf(w, b.parent) ? 0.002 : 0);
    if (random(w) >= chance) continue;
    secede(w, b, random(w) < (parent.democracy ? 0.3 : 0.85));
    return;
  }
}
