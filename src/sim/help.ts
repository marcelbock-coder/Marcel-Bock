// Politische Hilfe, verlorenes Land und Gespräche mit Rebellen.
import { report } from './actions';
import { provinces } from './geo';
import { mail } from './mail';
import { random } from './rng';
import { clamp, peek, relation, shift } from './relations';
import { heldLands, type Held } from './resistance';
import { annex } from './transfer';
import { reunite } from './civil';
import { canDeclare, controllerOf, declareWar, endWar, enemiesOf, exhaustion, makePeace, sideOf, warBetween, warsOf } from './war';
import type { War, World } from './types';

type Chance = { percent: number; reasons: [string, number][] };
const sum = (reasons: [string, number][], low = 0, high = 95): Chance => {
  const list = reasons.map(([l, v]) => [l, Math.round(v)] as [string, number]).filter(([, v]) => v);
  return { percent: clamp(list.reduce((s, [, v]) => s + v, 0), low, high), reasons: list };
};
const waiting = (w: World, key: string, days: number) => Math.max(0, (w.treaties[key] ?? -9999) + days - w.day);

// ---------- Länder in der Krise ----------

/** Warum ein Land Hilfe brauchen könnte. */
export function troubles(w: World, id: string): string[] {
  const n = w.nations[id];
  if (!n) return [];
  return [
    n.stability < 42 && 'Unruhe im Land',
    n.treasury < -n.gdp * 0.03 && 'leere Staatskasse',
    n.growth < 0 && 'schrumpfende Wirtschaft',
    w.wars.some((x) => x.civil === id) && 'Bürgerkrieg',
    warsOf(w, id).some((x) => !x.civil) && 'Krieg',
    lostLands(w, id).length > 0 && 'verlorenes Land',
  ].filter((x): x is string => !!x);
}

export const POLITICS = {
  advisers: { name: 'Berater entsenden', text: 'Hilft bei Verwaltung und Reformen: Stabilität +8.', cost: 0.0005 },
  credit: { name: 'Kredit und Hilfsgelder', text: 'Füllt die Staatskasse und stützt die Wirtschaft.', cost: 0 },
  mediate: { name: 'Im Krieg vermitteln', text: 'Du lädst beide Seiten zu Gesprächen. Gelingt es, endet der Krieg.', cost: 0.0003 },
} as const;
export type Politic = keyof typeof POLITICS;
const creditOf = (w: World, me: string, id: string) => Math.min(w.nations[id].gdp * 0.03, w.nations[me].gdp * 0.006);
export const politicCost = (w: World, me: string, id: string, how: Politic) => (how === 'credit' ? creditOf(w, me, id) : w.nations[me].gdp * POLITICS[how].cost);
export const politicWait = (w: World, id: string) => waiting(w, `politic|${id}`, 90);
const mediable = (w: World, me: string, id: string) => warsOf(w, id).find((x) => !sideOf(x, me) && !x.surrender);

export function politicChance(w: World, me: string, id: string, how: Politic): Chance {
  const r = peek(w, me, id);
  const need = troubles(w, id).length * 6;
  if (how !== 'mediate') return sum([['Grundwert', how === 'credit' ? 60 : 45], ['Beziehung', r.value * 0.6], ['Notlage', need]], 5, 97);
  const war = mediable(w, me, id);
  if (!war) return { percent: 0, reasons: [['Kein Krieg, in dem du vermitteln kannst', 0]] };
  const foe = enemiesOf(war, id)[0];
  return sum([
    ['Grundwert', -5], ['Dein Ansehen', w.nations[me].prestige * 0.25], [`Beziehung zu ${w.nations[id].name}`, r.value * 0.15], [`Beziehung zu ${w.nations[foe].name}`, peek(w, me, foe).value * 0.25],
    ['Kriegsmüdigkeit', (exhaustion(w, war, id) + exhaustion(w, war, foe)) * 0.3],
  ], 2, 80);
}

export function politic(w: World, me: string, id: string, how: Politic): boolean {
  if (id === me || !troubles(w, id).length || politicWait(w, id) || peek(w, me, id).war || (how === 'mediate' && !mediable(w, me, id))) return false;
  w.treaties[`politic|${id}`] = w.day;
  const n = w.nations[id];
  const a = w.nations[me];
  const ok = random(w) * 100 < politicChance(w, me, id, how).percent;
  const cost = politicCost(w, me, id, how);
  if (ok || how === 'mediate') a.treasury -= cost;
  if (ok) {
    if (how === 'advisers') n.stability = clamp(n.stability + 8, 0, 100);
    if (how === 'credit') { n.treasury += cost; n.stability = clamp(n.stability + 3, 0, 100); n.shock = { growth: 0.8, until: w.day + 365 }; }
    if (how === 'mediate') {
      const war = mediable(w, me, id)!;
      for (const x of enemiesOf(war, id)) shift(w, me, x, 10);
      makePeace(w, war, 'ceasefire');
      a.prestige = clamp(a.prestige + 6, 0, 100);
    }
    shift(w, me, id, how === 'mediate' ? 20 : 14);
    a.prestige = clamp(a.prestige + 1, 0, 100);
    report(w, 'diplomatie', `${a.name} hilft ${n.name}: ${POLITICS[how].name}.`, [me, id]);
  } else shift(w, me, id, 2);
  mail(w, 'aus', id, ok ? 'Hilfe wirkt' : how === 'mediate' ? 'Vermittlung gescheitert' : 'Hilfe abgelehnt', ok ? `${n.name} dankt: ${POLITICS[how].name}.` : `${POLITICS[how].name}: ${n.name} ging nicht darauf ein. In drei Monaten kannst du es wieder versuchen.`, { other: id });
  return ok;
}

// ---------- Verlorenes Land ----------

/** Land, das dieser Staat verloren hat, je heutigem Besitzer. Im laufenden Krieg entscheidet die Front. */
export const lostLands = (w: World, id: string): Held[] => heldLands(w).filter((g) => g.origin === id);
export const reclaimWait = (w: World, g: Held) => waiting(w, `reclaim|${g.origin}|${g.holder}`, 180);

export function reclaimChance(w: World, me: string, g: Held): Chance {
  const mine = w.nations[me].military + (me === g.origin ? 0 : w.nations[g.origin].military);
  const ratio = mine / Math.max(1, w.nations[g.holder].military);
  return sum([
    ['Grundwert', -12], ['Militärisches Gewicht', clamp(Math.log2(ratio) * 14, -40, 40)], [`Beziehung zu ${w.nations[g.holder].name}`, peek(w, me, g.holder).value * 0.3],
    ['Widerstand vor Ort', Math.min(100, w.resistance[g.origin] ?? 0) * 0.25], ['Dein Ansehen', (w.nations[me].prestige - 40) * 0.2], ['Viel Land', -Math.min(25, g.land.length)],
  ], 0, 85);
}

export function reclaim(w: World, me: string, origin: string, holder: string, how: 'demand' | 'war'): boolean {
  const g = lostLands(w, origin).find((x) => x.holder === holder);
  if (!g || holder === me) return false;
  if (how === 'war') {
    if (!canDeclare(w, me, holder) || !declareWar(w, me, holder)) return false;
    const war = warBetween(w, me, holder)!;
    war.liberate = origin;
    (war.plan ??= {})[me] = { op: 'offensive', focus: g.land[0] };
    if (origin !== me) shift(w, me, origin, 30);
    w.attacked = true;
    report(w, 'krieg', `${w.nations[me].name} kämpft um die Rückkehr verlorener Gebiete an ${w.nations[origin].name}.`, [me, origin, holder]);
    return true;
  }
  if (reclaimWait(w, g)) return false;
  w.treaties[`reclaim|${origin}|${holder}`] = w.day;
  const ok = random(w) * 100 < reclaimChance(w, me, g).percent;
  if (ok) {
    annex(w, origin, g.land);
    delete w.resistance[origin];
    if (origin !== me) shift(w, me, origin, 35);
  }
  shift(w, me, holder, ok ? -8 : -15);
  const text = ok ? `${w.nations[holder].name} gibt ${g.land.length} Regionen an ${w.nations[origin].name} zurück.` : `${w.nations[holder].name} lehnt die Rückgabe an ${w.nations[origin].name} ab.`;
  report(w, 'diplomatie', text, [origin, holder]);
  mail(w, 'aus', holder, ok ? 'Rückgabe vereinbart' : 'Rückgabe abgelehnt', text);
  return ok;
}

// ---------- Gespräche mit Rebellen ----------

export const DEALS = {
  amnesty: { name: 'Straffreiheit', text: 'Wer die Waffen niederlegt, geht frei aus. Kostet fast nichts, überzeugt nur Geschwächte.', chance: 5, cost: 0, mood: 3 },
  reforms: { name: 'Reformen und Aufbauhilfe', text: 'Geld für die Regionen und bessere Verwaltung.', chance: 16, cost: 0.015, mood: 8 },
  autonomy: { name: 'Autonomie', text: 'Eigene Regionalregierung im gemeinsamen Staat. Ansehen −5.', chance: 30, cost: 0.004, mood: 10 },
  share: { name: 'Beteiligung an der Regierung', text: 'Rebellenführer ziehen ins Kabinett ein. Ansehen −10, Teile des Landes murren.', chance: 42, cost: 0, mood: -4 },
} as const;
export type Deal = keyof typeof DEALS;
export const talksWait = (w: World, war: War) => waiting(w, `rebels|${war.id}`, 60);

/** Kämpft der Spieler hier gegen Aufständische im eigenen Land? */
export const rebelWar = (w: World, war: War, me: string) => war.civil === me || (!!war.uprising?.length && war.defenders[0] === me && !!w.nations[war.attackers[0]]);

export function dealChance(w: World, war: War, me: string, deal: Deal): Chance {
  const rebels = enemiesOf(war, me)[0];
  const ratio = w.nations[me].military / Math.max(1, w.nations[rebels].military);
  return sum([
    ['Grundwert', 5], [DEALS[deal].name, DEALS[deal].chance], ['Kriegsmüdigkeit der Rebellen', exhaustion(w, war, rebels) * 0.6],
    ['Kräfteverhältnis', clamp(Math.log2(ratio) * 8, -20, 25)], ['Vertrauen in deine Regierung', (w.nations[me].stability - 45) * 0.4],
  ], 2, 92);
}

export function negotiate(w: World, war: War, me: string, deal: Deal): boolean {
  if (!rebelWar(w, war, me) || talksWait(w, war)) return false;
  w.treaties[`rebels|${war.id}`] = w.day;
  const rebels = enemiesOf(war, me)[0];
  const name = w.nations[rebels].name;
  const n = w.nations[me];
  const ok = random(w) * 100 < dealChance(w, war, me, deal).percent;
  if (ok) {
    const d = DEALS[deal];
    n.treasury -= n.gdp * d.cost;
    n.prestige = clamp(n.prestige - (deal === 'share' ? 10 : deal === 'autonomy' ? 5 : 0), 0, 100);
    w.legacy.push({ label: `Abkommen mit Rebellen: ${d.name}`, value: d.mood, until: w.day + 1460 });
    if (war.civil) {
      reunite(w, war, false);
      n.stability = clamp(n.stability + 10, 0, 100);
    } else {
      const land = war.uprising!.filter((p) => !(p in w.dead));
      endWar(w, war);
      annex(w, me, land);
      w.resistance[rebels] = 0;
      w.mood[rebels] = 60;
      if (deal === 'autonomy') w.policies[rebels] = 'rights';
      relation(w, me, rebels).value = 10;
    }
    report(w, 'politik', `${n.name} einigt sich mit ${name}: ${d.name}. Das Land bleibt zusammen.`, [me]);
  }
  mail(w, 'in', 'Unterhändler', ok ? 'Einigung mit den Rebellen' : 'Gespräche gescheitert', ok ? `${name} legt die Waffen nieder. Vereinbart: ${DEALS[deal].name}.` : `${name} lehnt „${DEALS[deal].name}“ ab. In zwei Monaten sind neue Gespräche möglich.`);
  return ok;
}

// ---------- Gehaltenes Land an Verbündete geben ----------

/** Verbündete, deren Land an das gehaltene Gebiet grenzt und die nicht mit dem alten Staat verbündet sind. */
export function takers(w: World, me: string, g: Held): string[] {
  const near = new Set(g.land.flatMap((p) => provinces()[p].n.map((q) => controllerOf(w, q))));
  return [...near].filter((id) => id !== me && id !== g.origin && w.nations[id] && peek(w, me, id).pact && !peek(w, id, g.origin).pact).sort();
}

/** Teilt das Land so auf, dass jeder von seiner Grenze aus reihum weiterwächst. */
export function shareOut(w: World, land: number[], who: string[]): Map<string, number[]> {
  const left = new Set(land);
  const out = new Map(who.map((id) => [id, [] as number[]]));
  const touches = (id: string, p: number) => provinces()[p].n.some((q) => controllerOf(w, q) === id || out.get(id)!.includes(q));
  while (left.size) {
    let moved = false;
    for (const id of who) {
      const p = [...left].find((x) => touches(id, x));
      if (p === undefined) continue;
      left.delete(p); out.get(id)!.push(p); moved = true;
    }
    // Inseln und Abgetrenntes gehen an den mit dem wenigsten Land.
    if (!moved) for (const p of left) { [...out.values()].sort((a, b) => a.length - b.length)[0].push(p); left.delete(p); }
  }
  return out;
}

export function handOver(w: World, me: string, origin: string, who: string[]): boolean {
  const g = heldLands(w).find((x) => x.origin === origin && x.holder === me);
  const list = g ? takers(w, me, g).filter((id) => who.includes(id)) : [];
  if (!g || !list.length) return false;
  for (const [id, land] of shareOut(w, g.land, list)) {
    if (!land.length) continue;
    annex(w, id, land);
    shift(w, me, id, 25);
    relation(w, me, id).base = clamp(relation(w, me, id).base + 15, -100, 100);
    report(w, 'diplomatie', `${w.nations[me].name} überlässt ${w.nations[id].name} ${land.length} Regionen von ${w.nations[origin].name}. Das Bündnis wird enger.`, [me, id, origin]);
    mail(w, 'aus', id, 'Gebiete angenommen', `${w.nations[id].name} nimmt ${land.length} Regionen von ${w.nations[origin].name} an und wird dir das nicht vergessen.`, { other: id });
  }
  shift(w, me, origin, -10);
  delete w.policies[origin];
  return true;
}
