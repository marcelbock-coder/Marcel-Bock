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
    // Die ersten drei Jahre bleibt es ruhig, danach wächst der Unmut langsam.
    if (w.day - since < 3 * 365) continue;
    const before = w.resistance[g.origin] ?? 0;
    const now = before + Math.max(0.1, 0.8 + (50 - holder.stability) / 40);
    w.resistance[g.origin] = now;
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
  w.resistance[origin] = Math.max(0, (w.resistance[origin] ?? 0) - (how === 'crush' ? 40 : 35));
}
