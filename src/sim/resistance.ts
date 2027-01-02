// Verlorene Länder: Widerstand wächst über Jahre. Frei wird man nur durch einen neuen Krieg.
import { homeOf } from './secession';
import { report } from './actions';
import { note } from './chronicle';
import { provinces } from './geo';
import { mail } from './mail';
import { random } from './rng';
import { clamp, peek, relation, shift } from './relations';
import { annex, ownerOf } from './transfer';
import { canDeclare, controllerOf, declareWar, joinWar, warBetween, warOf } from './war';
import type { War, World } from './types';

export interface Held { origin: string; holder: string; land: number[] }

/** Gebiete, die außerhalb eines Krieges nicht mehr beim alten Staat sind. */
export function heldLands(w: World): Held[] {
  const groups = new Map<string, Held>();
  for (const p of new Set([...Object.keys(w.owner), ...Object.keys(w.control)].map(Number))) {
    const origin = homeOf(w, p);
    const holder = controllerOf(w, p);
    if (holder === origin || !w.nations[origin] || !w.nations[holder] || holder.startsWith('R_') || warBetween(w, holder, origin)) continue;
    const key = `${origin}|${holder}`;
    (groups.get(key) ?? groups.set(key, { origin, holder, land: [] }).get(key)!).land.push(p);
  }
  return [...groups.values()];
}

export const POLICIES = {
  rights: { name: 'Mitbestimmung', text: 'Eigene Sprache, Wahlen, Selbstverwaltung.', mood: 22, cost: 0.00015, prestige: 0 },
  invest: { name: 'Aufbau und Arbeit', text: 'Straßen, Schulen, Betriebe.', mood: 16, cost: 0.0006, prestige: 0 },
  hard: { name: 'Harte Hand', text: 'Ruhe durch Kontrolle. Hält Aufstände kurz auf, verbittert die Menschen.', mood: -20, cost: 0.0002, prestige: -0.3 },
} as const;
export type Policy = keyof typeof POLICIES;
export const SETTLED = 75;
export const moodOf = (w: World, origin: string) => w.mood[origin] ?? 42;

/** Wonach sich die Menschen in gehaltenen Gebieten richten: deine Politik. Ab 50 Zielwert werden sie zufrieden. */
export function moodFactors(w: World, g: Held): { label: string; value: number }[] {
  const n = w.nations[g.holder];
  const policy = g.holder === w.player ? w.policies[g.origin] : undefined;
  return [
    { label: 'Fremde Herrschaft', value: -12 },
    { label: 'Stabilität deines Landes', value: (n.stability - 50) * 0.9 },
    { label: 'Sozialausgaben', value: (n.budget.social - 35) * 0.6 },
    { label: 'Wirtschaft', value: clamp(n.growth * 3, -12, 12) },
    { label: 'Krieg', value: warOf(w, g.holder) ? -10 : 0 },
    { label: 'Beziehung zum alten Staat', value: peek(w, g.origin, g.holder).value * 0.08 },
    { label: 'Gewöhnung', value: Math.min(8, (w.day - (w.lost[g.origin] ?? w.day)) / 365) },
    ...(policy ? [{ label: POLICIES[policy].name, value: POLICIES[policy].mood }] : []),
  ].filter((f) => Math.abs(f.value) >= 0.5);
}
export const moodGoal = (w: World, g: Held) => clamp(50 + moodFactors(w, g).reduce((s, f) => s + f.value, 0), 0, 100);

/** Der Aufstand: ein Teil des Landes erklärt sich frei und muss sich gegen den Besatzer behaupten. */
export function uprising(w: World, g: Held) {
  const holder = w.nations[g.holder];
  const origin = w.nations[g.origin];
  w.resistance[g.origin] = 0;
  const part = [...g.land].sort(() => random(w) - 0.5).slice(0, Math.max(1, Math.ceil(g.land.length * 0.35)));
  annex(w, g.origin, part);
  // Eine junge Widerstandsarmee ist klein.
  origin.military = Math.max(origin.military, Math.round(holder.military * 0.05) + 5);
  origin.manpower = Math.max(origin.manpower, 30000);
  relation(w, g.origin, g.holder).pact = false;
  if (!canDeclare(w, g.origin, g.holder)) return;
  declareWar(w, g.origin, g.holder, undefined, true);
  const war = warBetween(w, g.origin, g.holder)!;
  war.uprising = part;
  for (const friend of Object.keys(w.nations)) {
    if (friend === g.holder || friend === g.origin || friend === w.player || warOf(w, friend)) continue;
    const r = peek(w, g.origin, friend);
    if ((r.pact || r.value >= 45) && !peek(w, friend, g.holder).pact && random(w) < 0.2) joinWar(w, war, g.origin, friend);
  }
  const text = `Aufstand: ${origin.name} kämpft in ${part.length === 1 ? provinces()[part[0]].name : `${part.length} Regionen`} wieder um seine Freiheit.`;
  report(w, 'krieg', text, [g.origin, g.holder]);
  note(w, text);
  if (g.holder === w.player) mail(w, 'in', 'Innenministerium', 'Aufstand', text);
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
  const war = warBetween(w, friend, g.holder);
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
  // Auch Besatzungszonen des Befreiten werden frei.
  for (const p of Object.keys(w.control).map(Number)) if (war.attackers.includes(w.control[p]) && homeOf(w, p) === war.liberate && ownerOf(w, p) === war.liberate) delete w.control[p];
  if (!land.length) return;
  annex(w, war.liberate, land);
  delete w.resistance[war.liberate];
  relation(w, war.liberate, war.attackers[0]).value = 70;
  report(w, 'krieg', `${w.nations[war.liberate].name} ist befreit: ${land.length} Regionen kehren zurück.`, [war.liberate, war.attackers[0]]);
}

export function resistanceMonth(w: World) {
  for (const g of heldLands(w)) {
    const holder = w.nations[g.holder];
    const since = (w.lost[g.origin] ??= w.day);
    const policy = g.holder === w.player ? w.policies[g.origin] : undefined;
    if (policy) {
      holder.treasury -= holder.gdp * POLICIES[policy].cost;
      holder.prestige = clamp(holder.prestige + POLICIES[policy].prestige, 0, 100);
    }
    // Die Stimmung folgt der Politik langsam.
    const was = moodOf(w, g.origin);
    const mood = was + (moodGoal(w, g) - was) * 0.04;
    w.mood[g.origin] = mood;
    if (was < SETTLED && mood >= SETTLED) {
      report(w, 'politik', `Die Menschen aus ${w.nations[g.origin].name} sind unter ${holder.name} zufrieden und finden sich damit ab.`, [g.holder, g.origin]);
      if (g.holder === w.player) mail(w, 'in', 'Innenministerium', 'Zufriedene Gebiete', `In den Gebieten von ${w.nations[g.origin].name} sind die Menschen mit deiner Politik zufrieden. Mit Widerstand ist nicht mehr zu rechnen, solange das so bleibt.`);
    }
    // Die ersten drei Jahre bleibt es ruhig. Danach wächst Widerstand nur aus Unzufriedenheit.
    if (w.day - since < 3 * 365) continue;
    const before = w.resistance[g.origin] ?? 0;
    const now = Math.max(0, before + (mood < 45 ? (0.4 + (45 - mood) / 12) * (policy === 'hard' ? 0.5 : 1) : -(mood - 40) / 8));
    w.resistance[g.origin] = now;
    if (mood >= 45) continue;
    if (before < 60 && now >= 60) {
      report(w, 'krise', `Widerstand formiert sich: ${w.nations[g.origin].name} gibt nicht auf.`, [g.holder, g.origin]);
      if (g.holder === w.player) mail(w, 'in', 'Innenministerium', 'Widerstand formiert sich', `In den Gebieten von ${w.nations[g.origin].name} gärt es. Du kannst gegensteuern.`);
    }
    // Wer schwach ist oder im Krieg steht, lädt zum Aufstand ein.
    if (now >= 100 && (holder.stability < 55 || warOf(w, g.holder) || random(w) < 0.05)) { uprising(w, g); shift(w, g.origin, g.holder, -10); }
    else if (random(w) < 0.002) liberation(w, g);
  }
}

export const resistCost = (w: World, holder: string, how: 'crush' | 'concede') => w.nations[holder].gdp * (how === 'crush' ? 0.001 : 0.0025);

export function resist(w: World, holder: string, origin: string, how: 'crush' | 'concede') {
  if (!heldLands(w).some((g) => g.origin === origin && g.holder === holder)) return;
  const n = w.nations[holder];
  n.treasury -= resistCost(w, holder, how);
  if (how === 'crush') { n.prestige = clamp(n.prestige - 4, 0, 100); shift(w, holder, origin, -8); }
  else shift(w, holder, origin, 8);
  w.mood[origin] = clamp(moodOf(w, origin) + (how === 'crush' ? -8 : 7), 0, 100);
  w.resistance[origin] = Math.max(0, (w.resistance[origin] ?? 0) - (how === 'crush' ? 40 : 35));
}
