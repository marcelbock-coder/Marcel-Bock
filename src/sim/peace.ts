import { openConference, prepare } from './conference';
// Friedensverhandlung: Was gefordert wird, wie es verwaltet wird und wer es bekommt.
import { homeOf } from './secession';
import { report } from './actions';
import { coreOf, provinces } from './geo';
import { random } from './rng';
import { clamp, relation, shift } from './relations';
import { annex, annexOrOccupy, distribute, landShare, ownerOf } from './transfer';
import { endWar, leaveWar, peaceChance } from './war';
import type { War, World } from './types';

export const STATUS = {
  annex: { name: 'Annexion', text: 'Angrenzende Gebiete werden Teil deines Staates. Was nicht an dein Land grenzt, wird Besatzungszone.', chance: 0 },
  admin: { name: 'Besatzungsverwaltung', text: 'Du verwaltest die Gebiete von außen. Rechtlich bleiben sie beim alten Staat, du erhältst Einnahmen.', chance: 12 },
  self: { name: 'Selbstverwaltung mit Tribut', text: 'Der alte Staat verwaltet selbst weiter und zahlt dir zehn Jahre lang Tribut. Beim ganzen Land: Protektorat.', chance: 28 },
} as const;
export type Status = keyof typeof STATUS;
export interface Terms { scope: 'held' | 'all' | 'chosen'; regions: number[]; status: Status; spoils: 'conqueror' | 'me' | 'free' | 'conference'; target?: string }

const sides = (war: War, me: string) => (war.attackers.includes(me) ? [war.attackers, war.defenders] : [war.defenders, war.attackers]);

/** Provinzen des Gegners, die die eigene Seite gerade hält. */
export function conquered(w: World, war: War, me: string, target?: string): number[] {
  const [own, all] = sides(war, me);
  // Bei einem Separatfrieden zählt nur das Land dieses einen Gegners.
  const foes = target && target !== all[0] ? [target] : all;
  return Object.keys(w.control).map(Number).filter((p) => own.includes(w.control[p]) && foes.includes(ownerOf(w, p)));
}

/** Land, das der Gegner früher selbst einem Dritten genommen hat. */
export const freeable = (w: World, war: War, me: string, p: number) => {
  const [own, foes] = sides(war, me);
  const origin = homeOf(w, p);
  return !!w.nations[origin] && !own.includes(origin) && !foes.includes(origin);
};

/** Das ganze Land gibt es nur, wenn der Gegner am Ende ist. */
export const mayTakeAll = (w: World, war: War, me: string, target?: string) => {
  const enemy = target ?? sides(war, me)[1][0];
  return war.surrender === enemy || landShare(w, enemy, conquered(w, war, me, target).filter((p) => ownerOf(w, p) === enemy)) >= 0.5;
};

function demanded(w: World, war: War, me: string, t: Terms): number[] {
  const enemy = t.target ?? sides(war, me)[1][0];
  const held = conquered(w, war, me, t.target);
  if (t.scope === 'all' && mayTakeAll(w, war, me, t.target)) return [...new Set([...held, ...coreOf(enemy).filter((p) => ownerOf(w, p) === enemy)])];
  return t.scope === 'chosen' ? held.filter((p) => t.regions.includes(p)) : held;
}

export function termsChance(w: World, war: War, me: string, t: Terms): { percent: number; reasons: [string, number][] } {
  if (war.surrender) return { percent: 100, reasons: [['Kapitulation', 100]] };
  const base = peaceChance(w, war, me, 'annex', t.target);
  const held = conquered(w, war, me, t.target).length;
  const reasons = [...base.reasons];
  if (STATUS[t.status].chance) reasons.push([STATUS[t.status].name, STATUS[t.status].chance]);
  if (t.scope === 'chosen' && held) reasons.push(['Zurückhaltung', Math.round((1 - demanded(w, war, me, t).length / held) * 30)]);
  if (t.scope === 'all') reasons.push(['Das ganze Land', -40]);
  return { percent: clamp(reasons.reduce((s, [, v]) => s + v, 0), 0, 95), reasons };
}

export function offerTerms(w: World, war: War, me: string, t: Terms): boolean {
  if (sides(war, me)[0][0] !== me || (t.target && !sides(war, me)[1].includes(t.target))) return false;
  const regions = demanded(w, war, me, t);
  if (!war.surrender && (!regions.length || random(w) * 100 >= termsChance(w, war, me, t).percent)) {
    report(w, 'krieg', 'Dein Friedensangebot wurde abgelehnt.', [me]);
    return false;
  }
  applyTerms(w, war, me, t, regions);
  return true;
}

export function applyTerms(w: World, war: War, me: string, t: Terms, regions = demanded(w, war, me, t)) {
  const [own, foes] = sides(war, me);
  const enemy = t.target ?? foes[0];
  // Wer bekommt was? Der Eroberer behält, was er hält, oder alles geht an den Anführer.
  const taker = (p: number) => (t.spoils === 'free' && freeable(w, war, me, p) ? homeOf(w, p) : t.spoils === 'me' || !own.includes(w.control[p]) ? me : w.control[p]);
  const shares = new Map<string, number[]>();
  for (const p of regions) (shares.get(taker(p)) ?? shares.set(taker(p), []).get(taker(p))!).push(p);
  if (t.spoils === 'me') for (const ally of own.slice(1)) if (conquered(w, war, me, t.target).some((p) => w.control[p] === ally)) shift(w, me, ally, -25);
  const names = [...shares].map(([id, list]) => `${w.nations[id].name} (${list.length})`).join(', ');
  const whole = t.scope === 'all';
  const tribute = new Map([...shares].map(([id, list]) => [id, landShare(w, enemy, list)]));

  // Befreites Land geht an den alten Staat zurück, unabhängig von der Verwaltungsform.
  for (const [id, list] of [...shares]) {
    const back = list.filter((p) => t.spoils === 'free' && homeOf(w, p) === id);
    if (!back.length) continue;
    annex(w, id, back);
    delete w.resistance[id];
    shift(w, id, me, 60);
    shares.set(id, list.filter((p) => !back.includes(p)));
    if (!shares.get(id)!.length) shares.delete(id);
  }
  // Was nicht gefordert wird, geht zurück.
  for (const p of conquered(w, war, me, t.target)) if (!regions.includes(p)) delete w.control[p];
  const table = t.status === 'annex' && t.spoils === 'conference' ? prepare(w, own, [enemy], regions, war.losses) : null;
  for (const [id, list] of shares) {
    // Bis zum Ende der Siegerkonferenz bleibt alles besetzt.
    if (table) { for (const p of list) if (!(p in w.dead)) w.control[p] = id; continue; }
    // Aufteilen: Jedes zusammenhängende Gebiet geht an genau einen Sieger, der angrenzt.
    if (t.status === 'annex' && (t.spoils === 'conqueror' || t.spoils === 'conference') && id === me) distribute(w, own, list);
    else if (t.status === 'annex') annexOrOccupy(w, id, list);
    else if (t.status === 'admin') for (const p of list) w.control[p] = id;
    else {
      for (const p of list) delete w.control[p];
      w.tributes.push({ from: enemy, to: id, share: tribute.get(id)!, until: w.day + 3650 });
    }
  }
  // Eigenes, vom Verlierer besetztes Land wird frei.
  const separate = enemy !== foes[0];
  for (const p of Object.keys(w.control).map(Number)) if ((separate ? w.control[p] === enemy : foes.includes(w.control[p])) && own.includes(ownerOf(w, p))) delete w.control[p];
  if (separate) leaveWar(w, war, enemy);
  else endWar(w, war);
  if (table) openConference(w, table);
  if (whole && t.status === 'self') Object.assign(relation(w, me, enemy), { pact: true, value: 0, base: 0 });
  const how = whole ? (t.status === 'self' ? 'Protektorat' : `das ganze Land, ${STATUS[t.status].name}`) : STATUS[t.status].name;
  report(w, 'krieg', `Friedensvertrag zwischen ${w.nations[me].name} und ${w.nations[enemy].name}: ${how}. ${table ? 'Über die Gebiete entscheidet eine Siegerkonferenz.' : `Gebiete an ${names || 'niemanden'}.`}`, [me, enemy]);
}

/** Monatlich: Tribute und Einnahmen aus verwalteten Gebieten. */
export function occupationMonth(w: World) {
  w.tributes = w.tributes.filter((t) => w.day < t.until);
  for (const t of w.tributes) {
    const amount = (w.nations[t.from].gdp * t.share * 0.1) / 12;
    w.nations[t.from].treasury -= amount;
    w.nations[t.to].treasury += amount;
  }
  const held = new Map<string, number[]>();
  for (const [p, holder] of Object.entries(w.control)) {
    const owner = ownerOf(w, +p);
    if (w.wars.some((x) => [...x.attackers, ...x.defenders].includes(holder))) continue;
    const key = `${holder}|${owner}`;
    (held.get(key) ?? held.set(key, []).get(key)!).push(+p);
  }
  for (const [key, list] of held) {
    const [holder, owner] = key.split('|');
    const amount = (w.nations[owner].gdp * landShare(w, owner, list) * 0.08) / 12;
    w.nations[holder].treasury += amount;
    w.nations[owner].treasury -= amount;
  }
}
export const regionName = (p: number) => provinces()[p].name;
