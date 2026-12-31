import { LEVELS, rules } from './levels';
// Krieg: Armeen ziehen von Provinz zu Provinz, Nachschub läuft von der Hauptstadt aus.
import { report } from './actions';
import { operationOf, planOf, type Operation } from './plan';
import { liberate } from './resistance';
import { hasAccess, open } from './passage';
import { annex } from './transfer';
import { outrage } from './blocs';
import { capitalOf, coreOf, km, provinces } from './geo';
import { random } from './rng';
import { clamp, partners, peek, relation, shift } from './relations';
import type { Army, Help, PeaceKind, War, World } from './types';

export const NUCLEAR = ['USA', 'RUS', 'CHN', 'GBR', 'FRA', 'IND', 'PAK', 'PRK', 'ISR'];

export const ownerOf = (w: World, p: number) => w.owner[p] ?? provinces()[p].owner;
export const controllerOf = (w: World, p: number) => w.control[p] ?? ownerOf(w, p);
function setController(w: World, p: number, id: string) {
  if (id === ownerOf(w, p)) delete w.control[p];
  else w.control[p] = id;
}
export const warOf = (w: World, id: string) => w.wars.find((x) => x.attackers.includes(id) || x.defenders.includes(id));
export const sideOf = (war: War, id: string) => (war.attackers.includes(id) ? war.attackers : war.defenders.includes(id) ? war.defenders : null);
const enemiesOf = (war: War, id: string) => (war.attackers.includes(id) ? war.defenders : war.attackers);
export const atWar = (w: World, a: string, b: string) => w.wars.some((x) => sideOf(x, a) && enemiesOf(x, a).includes(b) && sideOf(x, b));

/** Provinzen, die einem Staat samt Eroberungen gehören. */
const landOf = (w: World, id: string) => [...new Set([...coreOf(id), ...Object.keys(w.owner).map(Number)])].filter((p) => ownerOf(w, p) === id);

export const armyCount = (military: number) => clamp(Math.round(Math.sqrt(military) / 7), 1, 20);

function mobilize(w: World, war: War, id: string, count?: number) {
  const n = w.nations[id];
  // Auch besetzte Gebiete gehören zum Aufmarschraum.
  const own = [...new Set([...landOf(w, id), ...Object.keys(w.control).map(Number)])].filter((p) => controllerOf(w, p) === id);
  if (!n || own.length === 0) return;
  const enemies = enemiesOf(war, id);
  const front = own.filter((p) => provinces()[p].n.some((q) => enemies.includes(controllerOf(w, q))));
  const home = capitalOf(id);
  const spots = front.length ? front : [home !== undefined && own.includes(home) ? home : own[0]];
  const total = count ?? armyCount(n.military);
  war.quota[id] = total;
  // Zwei Armeen sichern die Hauptstadt, der Rest geht an die Front.
  const guard = home !== undefined && own.includes(home) ? Math.min(2, total - 1) : 0;
  for (let i = 0; i < total; i++) raise(w, id, i < guard ? home! : spots[(i - guard) % spots.length], 100);
}

function raise(w: World, nation: string, at: number, strength: number) {
  w.armies.push({ id: w.nextId++, nation, at, strength, path: [], wait: 0, manual: false, supply: 1, fighting: false });
}

/** Alle 30 Tage ersetzt jeder Staat verlorene Armeen, solange er Menschen und eigenes Land hat. */
function replace(w: World, war: War) {
  for (const id of [...war.attackers, ...war.defenders]) {
    const n = w.nations[id];
    let missing = war.quota[id] - w.armies.filter((a) => a.nation === id).length;
    const own = landOf(w, id).filter((p) => controllerOf(w, p) === id && !w.armies.some((a) => a.at === p && a.nation !== id && sideOf(war, a.nation)));
    const home = capitalOf(id);
    for (let i = Math.ceil(war.quota[id] / 5); i > 0 && missing > 0 && own.length && n.manpower >= 7000; i--, missing--) {
      raise(w, id, home !== undefined && own.includes(home) ? home : own[0], 70);
      n.manpower -= 7000;
      n.treasury -= n.gdp * 0.0002;
    }
  }
}

/** Kann a gegen b Krieg erklären? */
export const canDeclare = (w: World, a: string, b: string) =>
  a !== b && !!w.nations[a] && !!w.nations[b] && !warOf(w, a) && !warOf(w, b) && !peek(w, a, b).pact && coreOf(a).length > 0 && coreOf(b).length > 0;

/** Wer dem Verteidiger laut Bündnis beisteht. */
export const defendersOf = (w: World, attacker: string, target: string) =>
  [target, ...partners(w, target).filter(([id, r]) => r.pact && !peek(w, attacker, id).pact && !warOf(w, id) && id !== attacker).map(([id]) => id)];

/** Freunde, die man im Krieg um Hilfe bitten kann. */
export function helpers(w: World, war: War, from: string): string[] {
  const side = sideOf(war, from);
  if (!side) return [];
  return partners(w, from)
    .filter(([id, r]) => (r.pact || r.value >= 10) && !warOf(w, id) && coreOf(id).length > 0 && !enemiesOf(war, from).some((e) => peek(w, id, e).pact))
    .sort((a, b) => Number(b[1].pact) - Number(a[1].pact) || b[1].value - a[1].value)
    .slice(0, 10)
    .map(([id]) => id);
}

export function helpChance(w: World, war: War, from: string, ally: string, help: Help): { percent: number; reasons: [string, number][] } {
  const r = peek(w, from, ally);
  const enemies = enemiesOf(war, from);
  const reasons: [string, number][] = [
    ['Grundwert', help === 'troops' ? -35 : 5],
    ['Verhältnis', Math.round(r.value * 0.7)],
  ];
  if (r.pact) reasons.push(['Bündnis', 30]);
  if (war.defenders.includes(from)) reasons.push(['Du wirst angegriffen', 15]);
  const grudge = Math.round(-Math.min(0, ...enemies.map((e) => peek(w, ally, e).value)) * 0.25);
  if (grudge) reasons.push(['Groll auf den Gegner', grudge]);
  if (help === 'troops') {
    reasons.push(['Vorsicht', -Math.round((w.nations[ally].traits.caution - 0.5) * 50)]);
    if (enemies.some((e) => NUCLEAR.includes(e))) reasons.push(['Gegner ist Atommacht', -25]);
  }
  return { percent: clamp(reasons.reduce((s, [, v]) => s + v, 0), 0, 95), reasons };
}

/** Darf dieser Freund schon wieder gefragt werden? */
export const mayAsk = (w: World, war: War, ally: string) => w.day - (war.asked?.[ally] ?? -999) >= 180;

export function askHelp(w: World, war: War, from: string, ally: string, help: Help): boolean {
  if (!helpers(w, war, from).includes(ally) || !mayAsk(w, war, ally)) return false;
  (war.asked ??= {})[ally] = w.day;
  const a = w.nations[ally];
  if (random(w) * 100 >= helpChance(w, war, from, ally, help).percent) {
    report(w, 'krieg', `${a.name} lehnt die Bitte um Hilfe ab.`, [from, ally]);
    return false;
  }
  if (help === 'aid') {
    const gift = a.gdp * 0.004;
    a.treasury -= gift;
    w.nations[from].treasury += gift;
    (war.aid ??= {})[from] = Math.min(3, (war.aid?.[from] ?? 0) + 1);
    for (const army of w.armies) if (army.nation === from) army.strength = Math.min(100, army.strength + 10);
    report(w, 'krieg', `${a.name} schickt ${w.nations[from].name} Waffen und Geld.`, [from, ally]);
    return true;
  }
  const side = sideOf(war, from)!;
  side.push(ally);
  for (const e of enemiesOf(war, from)) Object.assign(relation(w, ally, e), { war: true, trade: false, pact: false, value: -90, base: -60 });
  mobilize(w, war, ally);
  report(w, 'krieg', `${a.name} tritt an der Seite von ${w.nations[from].name} in den Krieg ein.`, [ally, from]);
  return true;
}

export function declareWar(w: World, attacker: string, target: string, armies?: Record<string, number>): boolean {
  if (!canDeclare(w, attacker, target)) return false;
  const war: War = { id: w.nextId++, attackers: [attacker], defenders: defendersOf(w, attacker, target), start: w.day, losses: {}, quota: {} };
  w.wars.push(war);
  for (const a of war.attackers) for (const d of war.defenders) {
    const r = relation(w, a, d);
    Object.assign(r, { war: true, trade: false, pact: false, value: -90, base: -60 });
  }
  w.nations[attacker].prestige = clamp(w.nations[attacker].prestige - 15, 0, 100);
  for (const [id, r] of partners(w, target)) if (r.value > 30 && !war.defenders.includes(id) && id !== attacker) shift(w, id, attacker, -20);
  for (const id of [...war.attackers, ...war.defenders]) mobilize(w, war, id, armies?.[id]);
  // Die Ausgangslage 2026 (armies vorgegeben) hat ihre Sanktionen schon.
  if (!armies) outrage(w, attacker, target, [...war.attackers, target]);
  const helpers = war.defenders.length - 1;
  report(w, 'krieg', `${w.nations[attacker].name} erklärt ${w.nations[target].name} den Krieg.${helpers ? ` ${helpers} Verbündete stehen dem Angegriffenen bei.` : ''}`, [attacker, target]);
  return true;
}

/** Ausgangslage 1936: Italien führt seit Oktober 1935 Krieg gegen Äthiopien. */
export function setupAbyssinia(w: World) {
  if (!w.nations.ITA || !w.nations.ETH) return;
  for (const p of coreOf('ETH')) if (provinces()[p].name === 'Tigray') w.control[p] = 'ITA';
  declareWar(w, 'ITA', 'ETH', { ITA: 8, ETH: 5 });
  w.news = [];
  const war = warOf(w, 'ETH');
  if (war) { war.old = true; skirmishes(w, war); }
}

/** Ausgangslage 2026: Russland hält Teile der Ukraine. Die Frontlinie ist grob auf Provinzen gerundet. */
export function setupUkraine(w: World) {
  if (!w.nations.RUS || !w.nations.UKR) return;
  const held = ['Autonome Republik Krim', 'Sewastopol', 'Luhansk', 'Donezk'];
  for (const p of coreOf('UKR')) if (held.includes(provinces()[p].name)) w.control[p] = 'RUS';
  relation(w, 'RUS', 'UKR').war = false;
  declareWar(w, 'RUS', 'UKR', { RUS: 17, UKR: 13 });
  w.news = [];
  const war = warOf(w, 'UKR');
  if (war) { war.old = true; skirmishes(w, war); }
  w.nations.RUS.prestige += 15;
}

/** Waffenhilfe von Freunden stärkt die Armeen. */
function support(w: World, id: string) {
  const friends = 0.1 * Math.min(5, partners(w, id).filter(([, r]) => r.value > 50 && !r.pact).length);
  return (1 + friends + 0.1 * (warOf(w, id)?.aid?.[id] ?? 0)) * rules(w, id).combat;
}
const power = (w: World, a: Army) => (a.strength / 100) * (1 + w.nations[a.nation].tech / 100) * a.supply;

function loseStrength(w: World, war: War, a: Army, amount: number) {
  const lost = Math.min(a.strength, amount);
  a.strength -= lost;
  war.losses[a.nation] = (war.losses[a.nation] ?? 0) + lost * 100;
}

/** Nachschubwege ab den Hauptstädten einer Seite: Entfernung in Provinzen. */
function supplyMap(w: World, side: string[]): Map<number, number> {
  const dist = new Map<number, number>();
  const queue: number[] = [];
  for (const id of side) {
    const c = capitalOf(id);
    if (c !== undefined && side.includes(controllerOf(w, c))) { dist.set(c, 0); queue.push(c); }
  }
  for (let i = 0; i < queue.length; i++) {
    for (const q of provinces()[queue[i]].n) {
      if (dist.has(q) || !side.includes(controllerOf(w, q))) continue;
      dist.set(q, dist.get(queue[i])! + 1);
      queue.push(q);
    }
  }
  return dist;
}

/** Kürzester Landweg durch das Gebiet der Kriegsparteien, ohne den Start. */
export function findPath(w: World, war: War, from: number, to: number, guest = war.attackers[0]): number[] | null {
  const back = new Map<number, number>([[from, from]]);
  const queue = [from];
  for (let i = 0; i < queue.length && !back.has(to); i++) {
    for (const q of provinces()[queue[i]].n) {
      if (back.has(q) || !open(w, war, guest, controllerOf(w, q))) continue;
      back.set(q, queue[i]);
      queue.push(q);
    }
  }
  if (!back.has(to)) return null;
  const path: number[] = [];
  for (let p = to; p !== from; p = back.get(p)!) path.unshift(p);
  return path;
}

function travelDays(w: World, side: string[], from: number, to: number) {
  return Math.max(2, Math.round(km(from, to) / (side.includes(controllerOf(w, to)) ? 70 : 9)));
}

/** Befehl an eine Armee: über Land, sonst per Schiff zu einer Küste. */
export function order(w: World, army: Army, to: number): boolean {
  const war = warOf(w, army.nation);
  if (!war || to === army.at) return false;
  const side = sideOf(war, army.nation)!;
  if (!open(w, war, army.nation, controllerOf(w, to))) return false;
  const land = findPath(w, war, army.at, to, army.nation);
  if (land) {
    army.path = land;
    army.wait = travelDays(w, side, army.at, land[0]);
    return true;
  }
  if (!provinces()[to].c) return false;
  army.path = [to];
  army.wait = Math.round(km(army.at, to) / 350) + 5;
  return true;
}

function retreat(w: World, war: War, a: Army) {
  const side = sideOf(war, a.nation)!;
  const safe = provinces()[a.at].n.find((q) => (side.includes(controllerOf(w, q)) || hasAccess(w, a.nation, controllerOf(w, q))) && !w.armies.some((x) => x.at === q && !side.includes(x.nation)));
  if (safe === undefined) { loseStrength(w, war, a, a.strength); return; }
  a.at = safe;
  a.path = [];
}

function capture(w: World, war: War, a: Army, p: number) {
  const side = sideOf(war, a.nation)!;
  const previous = controllerOf(w, p);
  if (side.includes(previous) || !enemiesOf(war, a.nation).includes(previous)) return;
  const owner = ownerOf(w, p);
  setController(w, p, side.includes(owner) ? owner : a.nation);
  w.captures.push({ p, nation: controllerOf(w, p), day: w.day });
  const capital = capitalOf(owner);
  if (capital === p && !side.includes(owner)) report(w, 'krieg', `${w.nations[a.nation].name} erobert die Hauptstadt von ${w.nations[owner].name}.`, [a.nation, owner]);
  else if (w.player === a.nation || w.player === previous) report(w, 'krieg', `${w.nations[a.nation].name} nimmt ${provinces()[p].name} ein.`, [a.nation, previous]);
}

/** Ein Kriegstag. */
function battle(w: World, war: War) {
  for (const side of [war.attackers, war.defenders]) {
    const supply = supplyMap(w, side);
    for (const a of w.armies) {
      if (!side.includes(a.nation)) continue;
      const steps = supply.get(a.at);
      a.supply = steps === undefined ? (provinces()[a.at].c ? 0.6 : 0.25) : clamp(1 - Math.max(0, steps - 6) * 0.05, 0.4, 1);
      const holder = controllerOf(w, a.at);
      if (!war.attackers.includes(holder) && !war.defenders.includes(holder)) a.supply = 1;
      a.fighting = false;
      if (a.supply < 0.3) loseStrength(w, war, a, 0.8);
    }
  }
  for (const a of w.armies) {
    const side = sideOf(war, a.nation);
    if (!side || a.strength <= 0 || a.path.length === 0) continue;
    if (a.wait > 0) { a.wait--; continue; }
    const next = a.path[0];
    if (!open(w, war, a.nation, controllerOf(w, next))) { a.path = []; continue; }
    const foes = w.armies.filter((x) => x.at === next && x.strength > 0 && !side.includes(x.nation) && sideOf(war, x.nation));
    if (foes.length === 0) {
      a.at = next;
      a.path.shift();
      capture(w, war, a, next);
      if (a.path.length) a.wait = travelDays(w, side, a.at, a.path[0]);
      continue;
    }
    // Gefecht: Verteidiger haben den Geländevorteil.
    a.fighting = true;
    if (!w.battles.some((b) => b.from === a.at && b.to === next && b.day === w.day)) w.battles.push({ war: war.id, from: a.at, to: next, nation: a.nation, day: w.day });
    const attack = power(w, a) * support(w, a.nation) * operationOf(war, a.nation).attack * (0.75 + random(w) * 0.5);
    const foe = foes[Math.floor(random(w) * foes.length)];
    foe.fighting = true;
    // Wer eigenes Land verteidigt, kennt das Gelände.
    const home = ownerOf(w, next) !== foe.nation ? 1 : capitalOf(foe.nation) === next ? 1.8 : 1.3;
    const defence = (foes.reduce((s, f) => s + power(w, f) * support(w, f.nation), 0) / foes.length) * home * operationOf(war, foe.nation).defence;
    loseStrength(w, war, foe, ((attack * 2.5) / home) * operationOf(war, foe.nation).losses);
    loseStrength(w, war, a, defence * 3.6 * operationOf(war, a.nation).losses);
    if (foe.strength < 25) retreat(w, war, foe);
    if (a.strength < 35) a.path = [];
  }
  // Drohnenkrieg: Wer ihn führt, trifft Armeen in Nachbarprovinzen.
  for (const side of [war.attackers, war.defenders]) {
    if (planOf(war, side[0]).op !== 'drones') continue;
    const reach = new Set(w.armies.filter((x) => side.includes(x.nation)).flatMap((x) => provinces()[x.at].n.map((q) => `${q}`)));
    for (const x of w.armies) {
      if (!reach.has(`${x.at}`) || side.includes(x.nation) || !sideOf(war, x.nation)) continue;
      loseStrength(w, war, x, 0.35);
    }
  }
  // Auffrischen kostet Geld und Menschen.
  for (const a of w.armies) {
    if (!sideOf(war, a.nation) || a.fighting || a.strength <= 0 || a.strength >= 100 || a.supply < 0.5) continue;
    const n = w.nations[a.nation];
    const gain = Math.min(100 - a.strength, 0.8);
    if (n.manpower < gain * 100) continue;
    a.strength += gain;
    n.manpower -= gain * 100;
    n.treasury -= n.gdp * 0.000002 * gain;
  }
  w.armies = w.armies.filter((a) => a.strength > 0);
}

/** Wohin eine Armee ohne eigenen Befehl zieht. */
function general(w: World, war: War, a: Army, ratio: number) {
  const side = sideOf(war, a.nation)!;
  const foes = enemiesOf(war, a.nation);
  if (a.strength < 60 || a.path.length) return;
  // Die Wache der Hauptstadt bleibt stehen.
  const home = capitalOf(a.nation);
  if (a.at === home && w.armies.filter((x) => x.nation === a.nation && x.at === home && x.id < a.id).length < 2) return;
  // Front: feindliche Provinzen, die an eigenes Gebiet grenzen.
  const seen = new Set<number>([a.at]);
  const queue = [a.at];
  const front: number[] = [];
  for (let i = 0; i < queue.length && front.length < 12; i++) {
    for (const q of provinces()[queue[i]].n) {
      if (seen.has(q)) continue;
      seen.add(q);
      const holder = controllerOf(w, q);
      if (foes.includes(holder)) front.push(q);
      else if (side.includes(holder)) queue.push(q);
    }
  }
  // Die Generäle marschieren nicht in das Kernland einer Atommacht ein.
  if (!NUCLEAR.includes(a.nation)) {
    for (let i = front.length - 1; i >= 0; i--) {
      const owner = ownerOf(w, front[i]);
      if (NUCLEAR.includes(owner) && !side.includes(owner)) front.splice(i, 1);
    }
  }
  // Verbündete ohne Weg zur Front verlegen zuerst ins Land des Anführers.
  const lead = side[0];
  const meet = capitalOf(lead);
  if (!front.length && a.nation !== lead && meet !== undefined && ownerOf(w, a.at) !== lead && !foes.includes(controllerOf(w, meet))) {
    order(w, a, meet);
    if (a.path.length) return;
  }
  const goal = capitalOf(foes[0]);
  const { op, focus } = planOf(war, a.nation);
  // Offensive wagt mehr, Verteidigung fast nichts.
  const daring = op === 'offensive' ? 0.75 : op === 'defence' ? 1.7 : 1;
  const score = (p: number) =>
    (side.includes(ownerOf(w, p)) ? 60 : 0)
    + w.armies.filter((x) => side.includes(x.nation) && x.path.at(-1) === p).length * 8
    - w.armies.filter((x) => x.at === p && foes.includes(x.nation)).length * 6
    + (op === 'encircle' ? provinces()[p].n.filter((q) => side.includes(controllerOf(w, q))).length * 14 : 0)
    + (p === focus ? 80 : 0) - (focus === undefined ? 0 : km(p, focus) / 25)
    - km(a.at, p) / 40 - (goal === undefined ? 0 : km(p, goal) / 100) + random(w) * 8;
  if (front.length) {
    const best = front.map((p) => [p, score(p)] as const).sort((x, y) => y[1] - x[1])[0][0];
    // Angriffe brauchen klare Überlegenheit, sonst hält die Front.
    const free = !w.armies.some((x) => x.at === best && foes.includes(x.nation));
    if (ratio > 1.4 * daring || (free && ratio > 1.15 * daring) || (side.includes(ownerOf(w, best)) && ratio > 1.2 * daring)) { order(w, a, best); return; }
    const post = provinces()[best].n.find((q) => side.includes(controllerOf(w, q)));
    if (post !== undefined && post !== a.at) order(w, a, post);
    return;
  }
  if (ratio > 1.3 && (NUCLEAR.includes(a.nation) || !NUCLEAR.includes(foes[0]))) {
    // Keine Landfront: Landung an der Küste nahe der Hauptstadt.
    const coast = foes.flatMap((f) => coreOf(f).filter((p) => provinces()[p].c && foes.includes(controllerOf(w, p))));
    if (coast.length && goal !== undefined) order(w, a, coast.sort((x, y) => km(x, goal) - km(y, goal))[0]);
  }
}

const strengthOf = (w: World, side: string[]) => w.armies.filter((a) => side.includes(a.nation)).reduce((s, a) => s + power(w, a) * support(w, a.nation), 0);

/** Anteil des Kernlands eines Staates, den die Gegenseite hält. */
export function occupied(w: World, id: string, by: string[]): number {
  const land = landOf(w, id);
  return land.length ? land.filter((p) => by.includes(controllerOf(w, p))).length / land.length : 0;
}

export function exhaustion(w: World, war: War, id: string): number {
  const n = w.nations[id];
  return clamp(((war.losses[id] ?? 0) / n.pop) * 8000 + (w.day - war.start) / 60 + occupied(w, id, enemiesOf(war, id)) * 40, 0, 100);
}

/** Annahmechance eines Friedensangebots von from an die Gegenseite. */
export function peaceChance(w: World, war: War, from: string, kind: PeaceKind): { percent: number; reasons: [string, number][] } {
  const other = enemiesOf(war, from)[0];
  const gain = occupied(w, other, sideOf(war, from)!);
  const loss = occupied(w, from, sideOf(war, other)!);
  const reasons: [string, number][] = [
    ['Grundwert', kind === 'white' ? 30 : kind === 'ceasefire' ? 20 : -15],
    ['Kriegsmüdigkeit der Gegenseite', Math.round(exhaustion(w, war, other) * (kind === 'annex' ? 0.6 : 1))],
    ['Deine Eroberungen', Math.round(gain * (kind === 'annex' ? 160 : 100))],
    ['Deren Eroberungen', -Math.round(loss * (kind === 'ceasefire' ? 60 : 160))],
  ];
  if (rules(w, from).peace) reasons.push(['Schwierigkeit', rules(w, from).peace]);
  return { percent: clamp(reasons.reduce((s, [, v]) => s + v, 0), 0, 95), reasons };
}

/** Räumt Armeen und Kriegszustand ab; die Gebiete regelt der Aufrufer. */
export function endWar(w: World, war: War) {
  liberate(w, war);
  const all = [...war.attackers, ...war.defenders];
  w.armies = w.armies.filter((a) => !all.includes(a.nation));
  w.wars = w.wars.filter((x) => x.id !== war.id);
  for (const a of war.attackers) for (const d of war.defenders) Object.assign(relation(w, a, d), { war: false, value: -60, base: -30 });
}

/** Beendet den Krieg. winner nur bei Gebietsforderung. */
export function makePeace(w: World, war: War, kind: PeaceKind, winner?: string) {
  liberate(w, war);
  const all = [...war.attackers, ...war.defenders];
  if (kind !== 'ceasefire') {
    // Bei Gebietsforderungen behält die Siegerseite alles, was sie hält, auch in Übersee.
    const winners = winner ? sideOf(war, winner)! : [];
    const gains = new Map<string, number[]>();
    for (const [p, id] of Object.entries(w.control).map(([p, id]) => [Number(p), id] as const)) {
      if (!all.includes(id) || !all.includes(ownerOf(w, p))) continue;
      if (kind === 'annex' && winners.includes(id)) (gains.get(id) ?? gains.set(id, []).get(id)!).push(p);
      else delete w.control[p];
    }
    for (const [id, list] of gains) annex(w, id, list);
  }
  endWar(w, war);
  const names = `${w.nations[war.attackers[0]].name} und ${w.nations[war.defenders[0]].name}`;
  const text = { ceasefire: `Waffenstillstand zwischen ${names}. Die Front bleibt, wo sie ist.`, white: `Frieden zwischen ${names} auf den alten Grenzen.`, annex: `Friedensvertrag zwischen ${names}: ${winner ? w.nations[winner].name : ''} erhält Gebiete.` }[kind];
  report(w, 'krieg', text, [war.attackers[0], war.defenders[0]]);
}

function capitulate(w: World, war: War, loser: string) {
  const side = sideOf(war, loser)!;
  const foes = enemiesOf(war, loser);
  const n = w.nations[loser];
  report(w, 'krieg', `${n.name} kapituliert.`, [loser, foes[0]]);
  n.newGovernment = w.day;
  n.treasury -= n.gdp * 0.1;
  n.stability = clamp(n.stability - 20, 0, 100);
  if (side[0] === loser) {
    // Siegt der Spieler, diktiert er selbst die Bedingungen.
    if (foes[0] === w.player && !w.delegate) war.surrender = loser;
    else makePeace(w, war, 'annex', foes[0]);
    return;
  }
  // Ein Verbündeter scheidet aus, der Krieg geht weiter. Sein besetztes Land bleibt besetzt.
  side.splice(side.indexOf(loser), 1);
  w.armies = w.armies.filter((a) => a.nation !== loser);
  for (const f of foes) relation(w, loser, f).war = false;
}

/** Läuft jeden Tag. */
/** Stellungskämpfe: Wo eine Armee an gegnerisches Gebiet grenzt, ist etwas los. Nur Anzeige und Abschnitte, die Verluste rechnet battle(). */
function skirmishes(w: World, war: War) {
  const done = new Set<number>();
  const turn = Math.floor(w.day / 7) % 3 !== 0;
  for (const a of w.armies) {
    const side = sideOf(war, a.nation);
    if (!side || done.has(a.at)) continue;
    const foes = enemiesOf(war, a.nation);
    const next = provinces()[a.at].n.filter((q) => foes.includes(controllerOf(w, q)));
    if (!next.length) continue;
    // Meist eröffnen die Angreifer das Feuer, jede dritte Woche die Verteidiger.
    const to = next.find((q) => w.armies.some((x) => x.at === q && foes.includes(x.nation))) ?? next[0];
    if (war.attackers.includes(a.nation) !== turn && w.armies.some((x) => x.at === to && foes.includes(x.nation))) continue;
    if (w.battles.some((b) => b.war === war.id && b.to === to && b.day === w.day)) continue;
    done.add(a.at);
    w.battles.push({ war: war.id, from: a.at, to, nation: a.nation, day: w.day });
  }
}

export function warDay(w: World) {
  // Nur die letzten Tage aufheben.
  w.battles = w.battles.filter((b) => w.day - b.day < 5);
  w.captures = w.captures.filter((c) => w.day - c.day < 20);
  for (const war of [...w.wars]) {
    battle(w, war);
    skirmishes(w, war);
    if ((w.day - war.start) % 30 === 29) replace(w, war);
    const a = strengthOf(w, war.attackers);
    const d = strengthOf(w, war.defenders);
    for (const army of w.armies) {
      if (!sideOf(war, army.nation) || (w.day + army.id) % 5 !== 0) continue;
      if (army.manual || (army.nation === w.player && !w.generals && !w.delegate)) continue;
      const ratio = war.attackers.includes(army.nation) ? a / (d + 0.01) : d / (a + 0.01);
      general(w, war, army, ratio);
    }
    for (const id of [...war.attackers, ...war.defenders]) {
      if (!w.wars.includes(war)) break;
      const share = occupied(w, id, enemiesOf(war, id));
      const capital = capitalOf(id);
      const fallen = capital !== undefined && enemiesOf(war, id).includes(controllerOf(w, capital));
      if (share >= 0.75 || (fallen && share >= 0.4)) capitulate(w, war, id);
    }
  }
}

/** Monatlich: kriegsmüde KI sucht den Frieden. */
export function warMonth(w: World) {
  for (const war of [...w.wars]) {
    // Luftwaffe und Drohnen kosten den Anführer laufend Geld.
    for (const lead of [war.attackers[0], war.defenders[0]]) w.nations[lead].treasury -= w.nations[lead].gdp * operationOf(war, lead).cost;
    for (const lead of [war.attackers[0], war.defenders[0]]) {
      if (!w.wars.includes(war) || (lead === w.player && !w.delegate)) continue;
      const other = enemiesOf(war, lead)[0];
      // Mit dem Spieler wird nicht über seinen Kopf hinweg Frieden geschlossen.
      if (other === w.player && !w.delegate) continue;
      // Kämpft der Spieler als Verbündeter mit, bleibt seine Eroberung: höchstens Waffenstillstand.
      const spoils = w.player && sideOf(war, w.player) && Object.values(w.control).includes(w.player);
      if (random(w) * 100 > exhaustion(w, war, lead) - 25) continue;
      const kind: PeaceKind = random(w) < 0.5 && !spoils ? 'white' : 'ceasefire';
      if (random(w) * 100 < peaceChance(w, war, lead, kind).percent) makePeace(w, war, kind);
    }
  }
}

export function setOperation(war: War, from: string, op: Operation) {
  if (sideOf(war, from)?.[0] !== from) return;
  (war.plan ??= {})[from] = { ...war.plan?.[from], op };
}

/** Schwerpunkt: Alle Generäle der Seite drängen dorthin. */
export function setFocus(war: War, from: string, province: number | null) {
  if (sideOf(war, from)?.[0] !== from) return;
  (war.plan ??= {})[from] = { op: war.plan?.[from]?.op ?? 'standard', focus: province ?? undefined };
}

/** Eingriff an einem Abschnitt: die zwei nächsten freien Armeen dorthin, oder alle Angreifer dort zurück. */
export function sectorMove(w: World, war: War, from: string, province: number, move: 'reinforce' | 'retreat') {
  if (!sideOf(war, from)) return;
  const own = w.armies.filter((a) => a.nation === from);
  if (move === 'retreat') {
    for (const a of own) if (a.path[0] === province) { a.path = []; a.manual = true; }
    return;
  }
  const free = own.filter((a) => !a.fighting && a.strength >= 50).sort((a, b) => km(a.at, province) - km(b.at, province));
  for (const a of free.slice(0, 2)) if (order(w, a, province)) a.manual = true;
}

/** Selten greift ein angriffslustiger Staat einen schwachen, verfeindeten Nachbarn an. */
export function considerWar(w: World, id: string) {
  const n = w.nations[id];
  if (n.traits.aggression < 0.55 || n.stability < 40 || warOf(w, id) || w.wars.length >= 4) return;
  for (const target of w.neighbors[id] ?? []) {
    // Den Spieler trifft es nur auf höheren Stufen, und nie im ersten Jahr.
    const boldness = target === w.player ? LEVELS[w.level].attack : 1;
    const grudge = target === w.player && w.level === 'stratege' ? -35 : -60;
    if (!w.nations[target] || !boldness || (target === w.player && w.day < 365)) continue;
    if (peek(w, id, target).value > (target === w.player ? grudge : -50) || !canDeclare(w, id, target)) continue;
    const defenders = defendersOf(w, id, target);
    if (defenders.some((d) => NUCLEAR.includes(d))) continue;
    const needed = target === w.player ? (w.level === 'stratege' ? 1.1 : 1.8) : 1.3;
    if (n.military < defenders.reduce((s, d) => s + w.nations[d].military, 0) * needed) continue;
    if (random(w) < 0.06 * n.traits.aggression * boldness) { declareWar(w, id, target); return; }
  }
}
