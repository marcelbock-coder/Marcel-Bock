// Verlorene Länder geben nicht auf: Widerstand, Aufstände und Befreiungskriege.
import { homeOf } from './secession';
import { report } from './actions';
import { note } from './chronicle';
import { provinces } from './geo';
import { random } from './rng';
import { clamp, peek, relation, shift } from './relations';
import { annex, ownerOf } from './transfer';
import { canDeclare, controllerOf, declareWar, warOf } from './war';
import type { War, World } from './types';

export interface Held { origin: string; holder: string; land: number[] }

/** Gebiete, die außerhalb eines Krieges nicht mehr beim alten Staat sind. */
export function heldLands(w: World): Held[] {
  const groups = new Map<string, Held>();
  for (const p of new Set([...Object.keys(w.owner), ...Object.keys(w.control)].map(Number))) {
    const origin = homeOf(w, p);
    const holder = controllerOf(w, p);
    if (holder === origin || !w.nations[origin]) continue;
    const war = warOf(w, holder);
    if (war && [...war.attackers, ...war.defenders].includes(origin)) continue;
    const key = `${origin}|${holder}`;
    (groups.get(key) ?? groups.set(key, { origin, holder, land: [] }).get(key)!).land.push(p);
  }
  return [...groups.values()];
}

function free(w: World, origin: string, land: number[]) {
  annex(w, origin, land);
  delete w.resistance[origin];
}

function uprising(w: World, g: Held) {
  const holder = w.nations[g.holder];
  const chance = clamp(0.4 + (50 - holder.stability) / 120, 0.12, 0.8);
  const name = w.nations[g.origin].name;
  if (random(w) >= chance) {
    w.resistance[g.origin] = 35;
    holder.stability = clamp(holder.stability - 5, 0, 100);
    report(w, 'krise', `Aufstand für ${name} niedergeschlagen.`, [g.holder, g.origin]);
    return;
  }
  free(w, g.origin, g.land);
  holder.stability = clamp(holder.stability - 10, 0, 100);
  holder.prestige = clamp(holder.prestige - 6, 0, 100);
  shift(w, g.origin, g.holder, -10);
  const text = `Aufstand erfolgreich: ${name} ist zurück und holt ${g.land.length === 1 ? provinces()[g.land[0]].name : `${g.land.length} Regionen`} von ${holder.name} zurück.`;
  report(w, 'krise', text, [g.origin, g.holder]);
  note(w, text);
}

/** Ein starker Freund zieht für das verlorene Land in den Krieg. */
function liberation(w: World, g: Held) {
  if (warOf(w, g.holder)) return;
  const friend = Object.keys(w.nations).find((f) => {
    if (f === g.holder || f === g.origin || f === w.player || warOf(w, f)) return false;
    const r = peek(w, g.origin, f);
    return (r.pact || r.value >= 45) && w.nations[f].military > w.nations[g.holder].military * 1.2 && !peek(w, f, g.holder).pact && canDeclare(w, f, g.holder);
  });
  if (!friend) return;
  declareWar(w, friend, g.holder);
  const war = warOf(w, friend);
  if (!war) return;
  war.liberate = g.origin;
  (war.plan ??= {})[friend] = { op: 'offensive', focus: g.land[0] };
  const text = `${w.nations[friend].name} beginnt einen Befreiungskrieg für ${w.nations[g.origin].name}.`;
  report(w, 'krieg', text, [friend, g.holder]);
  note(w, text);
}

/** Beim Kriegsende geht befreites Land an den alten Staat zurück. */
export function liberate(w: World, war: War) {
  if (!war.liberate) return;
  const land = Object.keys(w.control).map(Number).filter((p) => war.attackers.includes(w.control[p]) && homeOf(w, p) === war.liberate && ownerOf(w, p) !== war.liberate);
  if (!land.length) return;
  free(w, war.liberate, land);
  relation(w, war.liberate, war.attackers[0]).value = 70;
  report(w, 'krieg', `${w.nations[war.liberate].name} ist befreit: ${land.length} Regionen kehren zurück.`, [war.liberate, war.attackers[0]]);
}

export function resistanceMonth(w: World) {
  for (const g of heldLands(w)) {
    const holder = w.nations[g.holder];
    // Tempo schwankt stark: Mal brodelt es nach Wochen, mal erst nach Jahrzehnten.
    const before = w.resistance[g.origin] ?? 0;
    const now = before + Math.max(0.1, random(w) * 3 + (50 - holder.stability) / 25) + (random(w) < 0.01 ? 60 : 0);
    w.resistance[g.origin] = now;
    if (before < 60 && now >= 60) report(w, 'krise', `Widerstand formiert sich: ${w.nations[g.origin].name} gibt nicht auf.`, [g.holder, g.origin]);
    if (now >= 100) uprising(w, g);
    else if (random(w) < 0.006) liberation(w, g);
  }
}

export const resistCost = (w: World, holder: string, how: 'crush' | 'concede') => w.nations[holder].gdp * (how === 'crush' ? 0.005 : 0.012);

export function resist(w: World, holder: string, origin: string, how: 'crush' | 'concede') {
  if (!heldLands(w).some((g) => g.origin === origin && g.holder === holder)) return;
  const n = w.nations[holder];
  n.treasury -= resistCost(w, holder, how);
  if (how === 'crush') { n.prestige = clamp(n.prestige - 4, 0, 100); shift(w, holder, origin, -8); }
  else shift(w, holder, origin, 8);
  w.resistance[origin] = Math.max(0, (w.resistance[origin] ?? 0) - (how === 'crush' ? 35 : 30));
}
