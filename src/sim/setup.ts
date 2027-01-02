import { carry, type Mind } from './mind';
// Ausgangswerte 2026. Alle Zahlen außer Bevölkerung und BIP sind Spielwerte, keine Messungen.
import { ALLIANCES } from '../data/states2026';
import { dayOf } from './calendar';
import { random } from './rng';
import { clamp, relation } from './relations';
import { setupAbyssinia, setupUkraine, standingArmy } from './war';
import { epoch } from './epoch';
import { AUTOCRACY_1936, ELECTIONS_1936, FRIENDS_1936, RIVALS_1936, STATES_1936, TRAITS_1936 } from '../data/epoch1936';
import { createBlocs } from './blocs';
import { createAdvisors } from './advisors';
import type { Level } from './levels';
import { createParties } from './politics';
import type { Nation, Seed, Traits, World } from './types';

const list = (s: string) => s.split(' ');
const ENERGY: Record<string, number> = { USA: 1.1, RUS: 2.2, SAU: 4, ARE: 3, QAT: 5, KWT: 4, IRQ: 3.5, IRN: 2, NOR: 4, CAN: 1.8, AUS: 2.2, KAZ: 2.2, DZA: 2.5, LBY: 3.5, VEN: 2, NGA: 1.8, AGO: 3, AZE: 3, TKM: 3.5, OMN: 3, BRA: 1.1, CHN: 0.8, IND: 0.6, DEU: 0.35, JPN: 0.15, KOR: 0.2, FRA: 0.55, ITA: 0.25, ESP: 0.3, GBR: 0.7, TUR: 0.3, POL: 0.6 };
const MATERIALS: Record<string, number> = { AUS: 4, BRA: 2, CAN: 2, RUS: 1.8, CHN: 1.1, ZAF: 2.5, CHL: 3, PER: 2.5, COD: 3, KAZ: 2, UKR: 1.5, SWE: 1.4, IDN: 1.5, ZMB: 2.5, MNG: 3, USA: 0.8, IND: 0.9, DEU: 0.35, JPN: 0.15, KOR: 0.2, FRA: 0.5, ITA: 0.35, GBR: 0.4 };
const AUTOCRACY = list('AFG AGO ARE AZE BDI BFA BHR BLR BRN CAF CHN CMR COG CUB DJI DZA EGY ERI ETH GAB GIN GNQ IRN JOR KAZ KHM KWT LAO LBY MAR MLI MMR NER NIC OMN PRK QAT RUS RWA SAU SDN SDS SWZ SYR TCD TJK TKM UGA UZB VEN VNM YEM');
const TRAITS: Record<string, Traits> = {
  USA: { aggression: 0.6, trade: 0.4, caution: 0.3 }, RUS: { aggression: 0.85, trade: 0.3, caution: 0.3 },
  CHN: { aggression: 0.55, trade: 0.85, caution: 0.7 }, IND: { aggression: 0.35, trade: 0.7, caution: 0.6 },
  DEU: { aggression: 0.15, trade: 0.85, caution: 0.8 }, FRA: { aggression: 0.35, trade: 0.6, caution: 0.5 },
  GBR: { aggression: 0.35, trade: 0.7, caution: 0.5 }, JPN: { aggression: 0.2, trade: 0.8, caution: 0.8 },
  IRN: { aggression: 0.75, trade: 0.3, caution: 0.4 }, ISR: { aggression: 0.65, trade: 0.5, caution: 0.3 },
  PRK: { aggression: 0.9, trade: 0.1, caution: 0.3 }, TUR: { aggression: 0.55, trade: 0.6, caution: 0.4 },
};
// Monat und Jahr der nächsten landesweiten Wahl und Abstand in Jahren.
export const ELECTIONS: Record<string, [number, number, number]> = {
  USA: [2028, 11, 4], DEU: [2029, 2, 4], FRA: [2027, 4, 5], GBR: [2029, 6, 5], ITA: [2027, 9, 5], ESP: [2027, 7, 4], POL: [2027, 10, 4], TUR: [2028, 5, 5], IND: [2029, 5, 5], JPN: [2030, 2, 4], BRA: [2030, 10, 4], MEX: [2030, 6, 6], ARG: [2027, 10, 4], CAN: [2029, 10, 4], AUS: [2028, 5, 3], KOR: [2030, 6, 5], ZAF: [2029, 5, 5], NGA: [2027, 2, 4], KEN: [2027, 8, 5], GRC: [2027, 6, 4], FIN: [2027, 4, 4], AUT: [2029, 9, 5], NLD: [2029, 10, 4], BEL: [2029, 6, 5], CZE: [2029, 10, 4], SVK: [2027, 9, 4], HUN: [2030, 4, 4], ROU: [2028, 12, 4], SWE: [2030, 9, 4], NOR: [2029, 9, 4], DNK: [2030, 3, 4], ISR: [2030, 10, 4], UKR: [2028, 3, 5], TWN: [2028, 1, 4], PHL: [2028, 5, 6], IDN: [2029, 2, 5], PAK: [2029, 2, 5],
};

const RIVALS: [string, string, number][] = [
  ['RUS', 'UKR', -95], ['USA', 'IRN', -80], ['ISR', 'IRN', -90], ['CHN', 'TWN', -65], ['PRK', 'KOR', -80], ['PRK', 'USA', -75],
  ['PRK', 'JPN', -70], ['IND', 'PAK', -65], ['USA', 'CHN', -35], ['USA', 'RUS', -40], ['CHN', 'JPN', -40], ['CHN', 'IND', -30],
  ['SAU', 'IRN', -50], ['ARM', 'AZE', -45], ['GRC', 'TUR', -20], ['DZA', 'MAR', -55], ['USA', 'CUB', -60], ['ETH', 'ERI', -55],
  ['SRB', 'KOS', -65], ['VEN', 'GUY', -40],
];
const FRIENDS: [string, string, number, boolean][] = [
  ['USA', 'JPN', 70, true], ['USA', 'KOR', 70, true], ['USA', 'AUS', 75, true], ['USA', 'ISR', 75, true], ['USA', 'PHL', 55, true],
  ['RUS', 'BLR', 85, true], ['RUS', 'PRK', 65, true], ['CHN', 'PRK', 55, true], ['CHN', 'RUS', 60, false], ['CHN', 'PAK', 65, false],
  ['RUS', 'IRN', 45, false], ['GBR', 'AUS', 70, true], ['IND', 'RUS', 35, false], ['UKR', 'USA', 35, false], ['UKR', 'GBR', 75, false],
  ['UKR', 'DEU', 70, false], ['UKR', 'FRA', 65, false], ['UKR', 'POL', 55, false], ['TWN', 'USA', 55, false], ['TWN', 'JPN', 50, false],
];

type Set_ = (a: string, b: string, value: number, extra?: { trade?: boolean; pact?: boolean }) => void;
const each = (ids: string[], f: (a: string, b: string) => void) => ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => f(a, b)));
const members = (id: string) => ALLIANCES.find((a) => a.id === id)!.members;
const rivals = (w: World, set: Set_, list: [string, string, number][]) => {
  for (const [a, b, v] of list) {
    set(a, b, v);
    if (w.relations[a < b ? `${a}|${b}` : `${b}|${a}`]) Object.assign(relation(w, a, b), { trade: false, pact: false });
  }
};

function setup1936(w: World, set: Set_) {
  for (const [id, near] of Object.entries(w.neighbors)) for (const other of near) if (id < other) set(id, other, 10, { trade: random(w) < 0.5 });
  each(members('entente'), (a, b) => set(a, b, 55, { pact: true, trade: true }));
  each(members('balkan'), (a, b) => set(a, b, 45, { pact: true }));
  each(members('commonwealth'), (a, b) => set(a, b, 70, { pact: true, trade: true }));
  for (const [a, b, v, pact] of FRIENDS_1936) set(a, b, v, { pact, trade: true });
  rivals(w, set, RIVALS_1936);
  setupAbyssinia(w);
}

function setup2026(w: World, set: Set_, neighbors: World['neighbors']) {
  each(members('brics'), (a, b) => set(a, b, 20, { trade: true }));
  each(members('csto'), (a, b) => set(a, b, 50, { pact: true, trade: true }));
  each(members('nato'), (a, b) => set(a, b, 55, { pact: true }));
  each(members('eu'), (a, b) => set(a, b, 68, { pact: true, trade: true }));
  for (const [id, list_] of Object.entries(neighbors)) for (const other of list_) if (id < other && !w.relations[`${id}|${other}`]) set(id, other, 10, { trade: random(w) < 0.5 });
  for (const [a, b, v, pact] of FRIENDS) set(a, b, v, { pact, trade: true });
  rivals(w, set, RIVALS);
  // Ausgangslage: Krieg und Sanktionen.
  if (w.nations.RUS && w.nations.UKR) relation(w, 'RUS', 'UKR').war = true;
  const west = new Set([...members('eu'), 'USA', 'GBR', 'CAN', 'JPN', 'AUS', 'CHE', 'NOR']);
  for (const id of west) {
    if (!w.nations[id] || !w.nations.RUS) continue;
    const r = relation(w, id, 'RUS');
    Object.assign(r, { value: id === 'USA' ? -40 : -65, base: id === 'USA' ? -30 : -55, trade: false, pact: false, sanctions: [id] });
  }
  if (w.nations.IRN && w.nations.USA) relation(w, 'USA', 'IRN').sanctions = ['USA'];
  if (w.nations.CUB && w.nations.USA) relation(w, 'USA', 'CUB').sanctions = ['USA'];
  setupUkraine(w);
}

export function createWorld(seeds: Seed[], neighbors: World['neighbors'], seed: number, player: string | null, level: Level = 'offizier', ironman = false, mind?: Mind | null): World {
  const era = epoch();
  const then = era === 1936 ? new Map(STATES_1936.map((s) => [s[0], s])) : null;
  const w: World = { epoch: era, seed, rng: seed | 0, day: 0, player, delegate: false, level, ironman, intel: {}, battles: [], captures: [], treaties: {}, born: {}, resistance: {}, nukes: [], research: {}, pledges: {}, capitals: {}, lost: {}, mails: [], dead: {}, laws: [], wedges: {}, plants: {}, builds: [], conference: null, mind: carry(mind), loot: 0, fallen: 0, mood: {}, policies: {}, upgrades: {}, sieges: {}, tactics: {}, legacy: [], seized: {}, surges: [], ownBlocs: {}, integrations: [], exclaves: [], renamed: {}, referendum: {}, blocs: createBlocs(), applications: [], left: {}, tributes: [], nations: {}, relations: {}, neighbors, news: [], wars: [], armies: [], control: {}, owner: {}, generals: false, nextId: 1, advisors: [], seen: [], chronicle: [], history: [], baseline: null, attacked: false };
  for (const s of seeds) {
    const pop = Math.max(s.pop, 10000);
    const gdp = Math.max(s.gdp, 200);
    const industry = Math.max(1, Math.round(gdp / (then ? 20000 : 100000)));
    const rich = gdp / pop > (then ? 0.003 : 0.02);
    const el = (then ? ELECTIONS_1936 : ELECTIONS)[s.id];
    const democracy = !(then ? AUTOCRACY_1936 : AUTOCRACY).includes(s.id);
    const n: Nation = {
      id: s.id, name: s.name, pop, gdp, growth: rich ? 1.5 : 3, treasury: gdp * 0.05, industry,
      energy: { out: industry * (ENERGY[s.id] ?? 0.7), use: industry },
      materials: { out: industry * (MATERIALS[s.id] ?? 0.8), use: industry },
      manpower: Math.round(pop * 0.004),
      military: Math.round(then ? (gdp / 100) * then.get(s.id)![4] : (gdp / 1000) * (s.id === 'RUS' || s.id === 'UKR' || s.id === 'PRK' || s.id === 'ISR' ? 3 : 1)),
      tech: rich ? 60 : 30, stability: clamp((rich ? 68 : 50) + (random(w) - 0.5) * 16, 20, 90), trust: (rich ? 58 : 45) + (random(w) - 0.5) * 24, prestige: clamp(Math.log10(gdp) * 14 - 30, 5, 90),
      budget: { industry: 30, social: 40, military: (then ? ['DEU', 'JPN', 'RUS', 'ITA'].includes(s.id) : s.id === 'RUS' || s.id === 'UKR') ? 30 : 15, research: 15 },
      traits: (then ? TRAITS_1936 : TRAITS)[s.id] ?? { aggression: 0.15 + random(w) * 0.45, trade: 0.35 + random(w) * 0.5, caution: 0.35 + random(w) * 0.5 },
      agency: 0, spyReady: 0, democracy, parties: createParties(w, s.id, democracy), nextElection: el ? dayOf(el[0], el[1]) : democracy ? Math.floor(200 + random(w) * 1400) : null,
      newGovernment: null, shock: { growth: 0, until: 0 }, stabilityFactors: [], growthFactors: [],
    };
    w.nations[s.id] = n;
  }
  const set = (a: string, b: string, value: number, extra: { trade?: boolean; pact?: boolean } = {}) => {
    if (!w.nations[a] || !w.nations[b] || a === b) return;
    const r = relation(w, a, b);
    r.value = r.base = value;
    if (extra.trade) r.trade = true;
    if (extra.pact) r.pact = true;
  };
  if (then) setup1936(w, set);
  else setup2026(w, set, neighbors);
  if (player && w.nations[player]) {
    w.advisors = createAdvisors(w);
    standingArmy(w, player);
    w.baseline = { gdp: w.nations[player].gdp };
    w.chronicle.push({ day: 0, text: `Du übernimmst die Regierung von ${w.nations[player].name}.` });
  }
  return w;
}
