// Verlorene Länder: Widerstand wächst über Jahre. Frei wird man nur durch einen neuen Krieg.
import { homeOf } from './secession';
import { report } from './actions';
import { note } from './chronicle';
import { homeBase, marches } from './forces';
import { km, provinces } from './geo';
import { metroAt } from './metros';
import { mail } from './mail';
import { random } from './rng';
import { clamp, peek, relation, shift } from './relations';
import { annex, ownerOf } from './transfer';
import { canDeclare, controllerOf, declareWar, foesOf, joinWar, warBetween, warOf } from './war';
import type { War, World } from './types';

export interface Held { origin: string; holder: string; land: number[] }

/** Alles, was ein Staat an fremdem Land hält, auch im laufenden Krieg. */
export const heldBy = (w: World, id: string) => heldLands(w, true).filter((g) => g.holder === id);

/** Gebiete, die außerhalb eines Krieges nicht mehr beim alten Staat sind. */
export function heldLands(w: World, all = false): Held[] {
  const groups = new Map<string, Held>();
  for (const p of new Set([...Object.keys(w.owner), ...Object.keys(w.control)].map(Number))) {
    const origin = homeOf(w, p);
    const holder = controllerOf(w, p);
    if (holder === origin || !w.nations[origin] || !w.nations[holder] || holder.startsWith('R_') || (!all && warBetween(w, holder, origin))) continue;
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
export const QUIET = 5 * 365;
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
    { label: 'Besatzungstruppen', value: g.holder === w.player ? -Math.min(6, garrisonOf(w, g).length) : 0 },
    { label: 'Krieg', value: warOf(w, g.holder) ? -10 : 0 },
    { label: 'Beziehung zum alten Staat', value: peek(w, g.origin, g.holder).value * 0.08 },
    { label: 'Gewöhnung', value: Math.min(8, (w.day - (w.lost[g.origin] ?? w.day)) / 365) },
    ...(policy ? [{ label: POLICIES[policy].name, value: POLICIES[policy].mood }] : []),
  ].filter((f) => Math.abs(f.value) >= 0.5);
}
export const moodGoal = (w: World, g: Held) => clamp(50 + moodFactors(w, g).reduce((s, f) => s + f.value, 0), 0, 100);

// ---------- Besatzung durch Truppen ----------

const garrisonOf = (w: World, g: Held) => w.armies.filter((a) => a.nation === g.holder && a.garrison === g.origin && g.land.includes(a.at));
/** So viele Verbände halten das Gebiet sicher. Sind die Menschen zufrieden, reicht die Verwaltung. */
export const garrisonNeed = (w: World, g: Held) => (moodOf(w, g.origin) >= SETTLED ? 0 : Math.ceil(g.land.length / 4));
export const garrisonSize = (w: World, g: Held) => garrisonOf(w, g).length;
/** Wie fest ein Gebiet besetzt ist: ab 1 kann es nicht mehr verloren gehen, solange die Truppen dort stehen. */
export function hold(w: World, g: Held): number {
  const need = garrisonNeed(w, g);
  if (!need) return 1;
  // Andere Staaten besetzen mit dem, was sie übrig haben: im Krieg oder bei innerer Schwäche wird es dünn.
  if (g.holder !== w.player) return (warOf(w, g.holder) ? 0.5 : 1) * (w.nations[g.holder].stability < 35 ? 0.5 : 1);
  return Math.min(1, garrisonOf(w, g).reduce((s, a) => s + Math.min(1, a.strength / 70), 0) / need);
}

/** Setzt die Zahl der Besatzungstruppen. Erst kommen freie Verbände aus der Nähe; gibt es keine, bleibt es dabei. */
export function setGarrison(w: World, id: string, origin: string, count: number) {
  const g = heldBy(w, id).find((x) => x.origin === origin);
  if (!g) return;
  const there = garrisonOf(w, g);
  for (const a of there.slice(Math.max(0, count))) a.garrison = undefined;
  const spots = [...g.land].filter((p) => !(p in w.dead)).sort((a, b) => Number(!!metroAt(b)) - Number(!!metroAt(a)));
  for (let n = there.length; n < count; n++) {
    // Eine Region ohne Besatzung, Metropolen zuerst.
    const at = [...spots].sort((a, b) => there.filter((x) => x.at === a).length - there.filter((x) => x.at === b).length)[0];
    const free = freeForGarrison(w, id, origin).sort((a, b) => km(a.at, at) - km(b.at, at))[0];
    if (!free || at === undefined) break;
    Object.assign(free, { at, garrison: origin, path: [], wait: 0, via: undefined, sea: undefined, manual: false });
    there.push(free);
  }
}
/** Verbände, die weder besetzen noch unterwegs sind noch am Gegner stehen. Wer von dort stammt, besetzt nicht die Heimat. */
export const freeForGarrison = (w: World, id: string, origin: string) => {
  const foes = foesOf(w, id);
  return w.armies.filter((a) => a.nation === id && marches(a) && !a.garrison && !a.fighting && !a.path.length && a.levy !== origin
    && !provinces()[a.at].n.some((q) => foes.includes(controllerOf(w, q))));
};

/** Besatzungen erholen sich; ist das Gebiet weg, kehren sie heim. */
export function garrisonMonth(w: World) {
  for (const a of w.armies) {
    if (!a.garrison) continue;
    if (controllerOf(w, a.at) !== a.nation || homeOf(w, a.at) === a.nation) {
      a.garrison = undefined;
      const home = homeBase(w, a.nation, a.kind);
      if (controllerOf(w, a.at) !== a.nation && !warOf(w, a.nation) && home !== undefined) a.at = home;
    }
  }
}

/** Der Aufstand: ein Teil des Landes erklärt sich frei und muss sich gegen den Besatzer behaupten. */
export function uprising(w: World, g: Held) {
  const holder = w.nations[g.holder];
  const origin = w.nations[g.origin];
  w.resistance[g.origin] = 0;
  // Wo Besatzungstruppen stehen, gelingt kein Aufstand.
  const guarded = new Set(garrisonOf(w, g).map((a) => a.at));
  const open = g.land.filter((p) => !guarded.has(p));
  if (!open.length) return;
  const part = [...open].sort(() => random(w) - 0.5).slice(0, Math.max(1, Math.ceil(g.land.length * 0.35)));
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
    // Fünf Jahre bleibt es ruhig. Danach wächst Widerstand nur aus Unzufriedenheit, und Truppen halten ihn klein.
    if (w.day - since < QUIET) continue;
    const grip = hold(w, g);
    const before = w.resistance[g.origin] ?? 0;
    const growth = (0.3 + (45 - mood) / 15) * (policy === 'hard' ? 0.5 : 1) * (1 - 0.7 * grip);
    const now = clamp(mood < 45 ? (grip >= 1 && before > 50 ? before - 2 : before + growth) : before - (mood - 40) / 8, 0, 100);
    w.resistance[g.origin] = now;
    if (mood >= 45 || grip >= 1) continue;
    if (before < 60 && now >= 60) {
      report(w, 'krise', `Widerstand formiert sich: ${w.nations[g.origin].name} gibt nicht auf.`, [g.holder, g.origin]);
      if (g.holder === w.player) mail(w, 'in', 'Innenministerium', 'Widerstand formiert sich', `In den Gebieten von ${w.nations[g.origin].name} gärt es. Mehr Besatzungstruppen oder eine bessere Politik dort helfen.`);
    }
    // Ein offener Aufstand braucht einen schwachen Besatzer: im Krieg, im Innern zerrüttet oder fast ohne Truppen vor Ort.
    const weak = !!warOf(w, g.holder) || holder.stability < 35 || (grip < 0.25 && random(w) < 0.03);
    if (now >= 100 && weak) { uprising(w, g); shift(w, g.origin, g.holder, -10); }
    else if (now >= 70 && random(w) < 0.15) {
      // Sabotage statt Aufstand.
      for (const a of garrisonOf(w, g)) a.strength = Math.max(20, a.strength - 8);
      holder.treasury -= holder.gdp * 0.0003;
      if (g.holder === w.player) report(w, 'krise', `Anschläge in den Gebieten von ${w.nations[g.origin].name}. Mehr Besatzungstruppen würden helfen.`, [g.holder, g.origin]);
    } else if (w.day - since > 2 * QUIET && random(w) < 0.001) liberation(w, g);
  }
}
