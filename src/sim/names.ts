// Staatsname und Staatsform per Volksabstimmung. Die Vorschläge folgen festen Regeln aus der Lage des Landes.
import { homeOf } from './secession';
import { countries } from '../world';
import { report } from './actions';
import { leave } from './blocs';
import { note } from './chronicle';
import { random } from './rng';
import { clamp, partners, shift } from './relations';
import { ownerOf } from './transfer';
import type { World } from './types';

/** Adjektivstämme für Namen wie „Polnisches Reich“. */
const ADJECTIVE: Record<string, string> = Object.fromEntries(
  `ARG:Argentinisch AUS:Australisch AUT:Österreichisch BEL:Belgisch BGR:Bulgarisch BLR:Belarussisch BRA:Brasilianisch CAN:Kanadisch
  CHE:Schweizerisch CHL:Chilenisch CHN:Chinesisch COL:Kolumbianisch CUB:Kubanisch CZE:Tschechisch DEU:Deutsch DNK:Dänisch DZA:Algerisch
  EGY:Ägyptisch ESP:Spanisch EST:Estnisch ETH:Äthiopisch FIN:Finnisch FRA:Französisch GBR:Britisch GRC:Griechisch HRV:Kroatisch HUN:Ungarisch
  IDN:Indonesisch IND:Indisch IRN:Iranisch IRQ:Irakisch ISR:Israelisch ITA:Italienisch JPN:Japanisch KAZ:Kasachisch KOR:Koreanisch
  LTU:Litauisch LVA:Lettisch MAR:Marokkanisch MEX:Mexikanisch NGA:Nigerianisch NLD:Niederländisch NOR:Norwegisch PAK:Pakistanisch PER:Peruanisch
  PHL:Philippinisch POL:Polnisch PRT:Portugiesisch ROU:Rumänisch RUS:Russisch SAU:Saudisch SRB:Serbisch SVK:Slowakisch SWE:Schwedisch
  SYR:Syrisch THA:Thailändisch TUR:Türkisch UKR:Ukrainisch USA:Amerikanisch VEN:Venezolanisch VNM:Vietnamesisch ZAF:Südafrikanisch`
    .split(/\s+/).map((x) => x.split(':')),
);

export const baseName = (id: string) => countries.get(id)?.name ?? id;
/** Regionen, die das Land über seine alten Grenzen hinaus dazugewonnen hat. */
export const gained = (w: World, id: string) => Object.keys(w.owner).filter((p) => ownerOf(w, +p) === id && homeOf(w, +p) !== id).length;

export interface Option { name: string; why: string; allowed: boolean; bonus: number }

export function nameOptions(w: World, id: string): Option[] {
  const n = w.nations[id];
  const base = baseName(id);
  const land = gained(w, id);
  const adj = ADJECTIVE[id];
  const option = (name: string, why: string, allowed: boolean, bonus = 0): Option => ({ name, why, allowed, bonus });
  const list = [
    option(base, 'Zurück zum ursprünglichen Namen', true, 10),
    option(`Republik ${base}`, 'Nur als Demokratie', n.democracy, 8),
    option(`Volksrepublik ${base}`, 'Sozialausgaben mindestens 35 % des Haushalts', n.budget.social / Object.values(n.budget).reduce((a, b) => a + b, 0) >= 0.35),
    option(`Föderation ${base}`, 'Mindestens 3 dazugewonnene Regionen', land >= 3, 5),
    option(`Königreich ${base}`, 'Autoritäre Führung und Stabilität mindestens 60', !n.democracy && n.stability >= 60, -5),
    ...(adj ? [option(`${adj}es Reich`, 'Autoritäre Führung und mindestens 5 dazugewonnene Regionen', !n.democracy && land >= 5, -8)] : []),
    option(`Kaiserreich ${base}`, 'Autoritäre Führung und mindestens 15 dazugewonnene Regionen', !n.democracy && land >= 15, -10),
  ];
  return list.filter((o) => o.name !== n.name);
}

export const ready = (w: World, id: string) => w.day - (w.referendum[id] ?? -9999) >= 730;
/** Erwartete Zustimmung; die Abstimmung schwankt um einige Punkte. */
export const approval = (w: World, id: string, bonus: number) => Math.round(clamp(25 + w.nations[id].stability * 0.45 + bonus, 5, 95));

function ballot(w: World, id: string, bonus: number): number | null {
  if (!ready(w, id)) return null;
  w.referendum[id] = w.day;
  const n = w.nations[id];
  n.treasury -= n.gdp * 0.001;
  return Math.round(clamp(approval(w, id, bonus) + (random(w) - 0.5) * 16, 1, 99));
}

export function rename(w: World, id: string, name: string) {
  const option = nameOptions(w, id).find((o) => o.name === name && o.allowed);
  if (!option) return;
  const yes = ballot(w, id, option.bonus);
  if (yes === null) return;
  const n = w.nations[id];
  if (yes < 50) {
    n.stability = clamp(n.stability - 6, 0, 100);
    report(w, 'politik', `Volksabstimmung gescheitert: ${yes} % für „${name}“.`, [id]);
    return;
  }
  const text = `Volksabstimmung (${yes} % Ja): ${n.name} heißt jetzt „${name}“.`;
  n.name = name;
  if (name === baseName(id)) delete w.renamed[id];
  else w.renamed[id] = name;
  n.stability = clamp(n.stability + 3, 0, 100);
  report(w, 'politik', text, [id]);
  note(w, text);
}

/** Wechsel zwischen Demokratie und autoritärer Führung. */
export function changeRegime(w: World, id: string) {
  const n = w.nations[id];
  const toAutocracy = n.democracy;
  const yes = ballot(w, id, toAutocracy ? -10 + (n.stability < 40 ? 15 : 0) : 10);
  if (yes === null) return;
  if (yes < 50) {
    n.stability = clamp(n.stability - 12, 0, 100);
    report(w, 'krise', `Volksabstimmung gescheitert: Nur ${yes} % für ${toAutocracy ? 'eine autoritäre Führung' : 'die Rückkehr zur Demokratie'}.`, [id]);
    return;
  }
  n.democracy = !toAutocracy;
  n.nextElection = toAutocracy ? null : w.day + 365;
  n.newGovernment = w.day;
  n.trust = clamp(n.trust + (toAutocracy ? 8 : -4), 20, 80);
  if (toAutocracy) {
    n.stability = clamp(n.stability + 10, 0, 100);
    if (w.blocs.eu.includes(id)) leave(w, id, 'eu');
    for (const [other] of partners(w, id)) if (w.nations[other].democracy) shift(w, id, other, -15);
  } else {
    for (const [other] of partners(w, id)) if (w.nations[other].democracy) shift(w, id, other, 10);
  }
  const text = `Volksabstimmung (${yes} % Ja): ${n.name} ${toAutocracy ? 'erhält eine autoritäre Führung. Wahlen sind ausgesetzt.' : 'kehrt zur Demokratie zurück. In einem Jahr wird gewählt.'}`;
  report(w, 'politik', text, [id]);
  note(w, text);
}
