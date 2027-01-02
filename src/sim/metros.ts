// Metropolen: Wer sie hält, hat Vorteile; wer sie verliert, spürt es. Im Krieg müssen sie erkämpft werden.
import raw from '../data/metros.json';
import { provinces } from './geo';
import { report } from './actions';
import { clamp } from './relations';
import type { World } from './types';

export const ROLES = {
  regierung: { name: 'Regierungssitz', text: 'Fällt sie, wankt der Staat.' },
  hafen: { name: 'Hafenstadt', text: 'Erobert bringt sie einen zusätzlichen Schiffstransport.' },
  industrie: { name: 'Industriezentrum', text: 'Erobert stärkt sie die Wirtschaft.' },
  verkehr: { name: 'Verkehrsknoten', text: 'Erobert verbessert sie den Nachschub.' },
  forschung: { name: 'Forschungsstandort', text: 'Erobert beschleunigt sie die Forschung.' },
} as const;
export type Role = keyof typeof ROLES;
export interface Metro { name: string; country: string; p: number; role: Role }
export const METROS = raw as Metro[];
const byProvince = new Map(METROS.map((m) => [m.p, m]));
export const metroAt = (p: number) => byProvince.get(p);

export const UPGRADES = {
  festung: { name: 'Stadtbefestigung', text: 'Verteidigung der Stadt um 40 % stärker, Eroberung dauert doppelt so lange.', cost: 0.006 },
  industrie: { name: 'Industriepark', text: 'Dauerhaft mehr Wachstum.', cost: 0.008 },
  uni: { name: 'Universität', text: 'Technik +3, Forschung schneller.', cost: 0.007 },
  verkehr: { name: 'Verkehrsdrehkreuz', text: 'Nachschub deiner Truppen wird nie schlechter als 70 %.', cost: 0.005 },
} as const;
export type Upgrade = keyof typeof UPGRADES;

export const TACTICS = {
  ring: { name: 'Einschließen', text: 'Langsam, kaum eigene Verluste; die Stadt wird zur Übergabe aufgefordert.', rate: 3, loss: 0.15 },
  druck: { name: 'Vorrücken', text: 'Mittleres Tempo, mittlere Verluste.', rate: 6, loss: 0.7 },
  sturm: { name: 'Sturmangriff', text: 'Sehr schnell, aber verlustreich.', rate: 14, loss: 2.4 },
} as const;
export type Tactic = keyof typeof TACTICS;

const owner = (w: World, p: number) => w.owner[p] ?? provinces()[p].owner;
const holder = (w: World, p: number) => w.control[p] ?? owner(w, p);
export const upgraded = (w: World, p: number, u: Upgrade) => w.upgrades[p]?.includes(u) ?? false;

/** Eigene Metropolen in fremder Hand, fremde in eigener, und der eigene Ausbau. */
const daily = new WeakMap<World, { day: number; by: Map<string, ReturnType<typeof cityStanding>> }>();
/** Wie cityStanding, aber je Tag und Staat nur einmal berechnet. */
export function cityStandingToday(w: World, id: string) {
  let c = daily.get(w);
  if (c?.day !== w.day) daily.set(w, (c = { day: w.day, by: new Map() }));
  return c.by.get(id) ?? c.by.set(id, cityStanding(w, id)).get(id)!;
}

export function cityStanding(w: World, id: string) {
  const lost: Metro[] = [], won: Metro[] = [], home: Metro[] = [];
  for (const m of METROS) {
    if (m.p in w.dead || !provinces()[m.p]) continue;
    const h = holder(w, m.p), origin = provinces()[m.p].owner;
    if (origin === id && h !== id) lost.push(m);
    else if (h === id && origin !== id) won.push(m);
    if (h === id) home.push(m);
  }
  const built = (u: Upgrade) => home.filter((m) => upgraded(w, m.p, u)).length;
  return { lost, won, home, built, role: (r: Role) => won.filter((m) => m.role === r).length };
}

export const mayUpgrade = (w: World, id: string, p: number, u: Upgrade) => !!metroAt(p) && holder(w, p) === id && !upgraded(w, p, u);

export function upgrade(w: World, id: string, p: number, u: Upgrade): boolean {
  if (!mayUpgrade(w, id, p, u)) return false;
  const n = w.nations[id];
  n.treasury -= n.gdp * UPGRADES[u].cost;
  (w.upgrades[p] ??= []).push(u);
  if (u === 'uni') n.tech = clamp(n.tech + 3, 0, 100);
  report(w, 'wirtschaft', `${n.name} baut in ${metroAt(p)!.name}: ${UPGRADES[u].name}.`, [id]);
  return true;
}

/** Ein Tag Kampf um eine Stadt. Liefert die Verluste des Angreifers und ob die Stadt gefallen ist. */
export function storm(w: World, p: number, by: string, ours: boolean): { loss: number; fallen: boolean } {
  const t = TACTICS[ours ? w.tactics[p] ?? 'druck' : 'druck'];
  const siege = w.sieges[p]?.day >= w.day - 2 ? w.sieges[p] : (w.sieges[p] = { progress: 0, day: w.day, by });
  siege.progress += t.rate / (upgraded(w, p, 'festung') ? 2 : 1);
  siege.day = w.day;
  if (siege.progress < 100) return { loss: t.loss, fallen: false };
  delete w.sieges[p];
  delete w.tactics[p];
  report(w, 'krieg', `${metroAt(p)!.name} ist in der Hand von ${w.nations[by].name}.`, [by, owner(w, p)]);
  return { loss: t.loss, fallen: true };
}
