import { openConference, prepare, type Conference } from './conference';
import { homeOf } from './secession';
import { CANALS, seaRoute } from './sea';
import { lawSum } from './measures';
import { cityStandingToday, metroAt, storm, upgraded } from './metros';
import { LEVELS, rules } from './levels';
// Krieg: Armeen ziehen von Provinz zu Provinz, Nachschub läuft von der Hauptstadt aus.
import { report } from './actions';
import { mail } from './mail';
import { operationOf, planOf, type Operation } from './plan';
import { liberate } from './resistance';
import { armyCount, composition, hasNukes, homeBase, marches, power, done, type Kind } from './forces';
import { annex, distribute } from './transfer';
import { attackFactor, defenceFactor, surgeDay, surgeOf } from './surge';
import { reunite } from './civil';
import { breach, outrage } from './blocs';
import { capitalOf, coreOf, km, provinces } from './geo';
import { random } from './rng';
import { clamp, partners, peek, relation, shift } from './relations';
import type { Army, Help, PeaceKind, War, World } from './types';

export const ownerOf = (w: World, p: number) => w.owner[p] ?? provinces()[p].owner;
export const controllerOf = (w: World, p: number) => w.control[p] ?? ownerOf(w, p);
function setController(w: World, p: number, id: string) {
  if (id === ownerOf(w, p)) delete w.control[p];
  else w.control[p] = id;
}
export const warOf = (w: World, id: string) => w.wars.find((x) => x.attackers.includes(id) || x.defenders.includes(id));
export const sideOf = (war: War, id: string) => (war.attackers.includes(id) ? war.attackers : war.defenders.includes(id) ? war.defenders : null);
export const enemiesOf = (war: War, id: string) => (war.attackers.includes(id) ? war.defenders : war.attackers);
export const warsOf = (w: World, id: string) => w.wars.filter((x) => sideOf(x, id));
export const warBetween = (w: World, a: string, b: string) => w.wars.find((x) => sideOf(x, a) && enemiesOf(x, a).includes(b));
/** Alle Gegner eines Staates über alle seine Kriege. */
export const foesOf = (w: World, id: string) => [...new Set(warsOf(w, id).flatMap((x) => enemiesOf(x, id)))];
/** Er selbst und alle, die an seiner Seite kämpfen. */
export const friendsOf = (w: World, id: string) => {
  const foes = foesOf(w, id);
  return [...new Set([id, ...warsOf(w, id).flatMap((x) => sideOf(x, id)!)])].filter((x) => !foes.includes(x));
};
/** Wessen Gebiet eine Armee betreten darf: die eigene Seite, die Gegner und die Bündnispartner beider. */
const passable = (w: World, id: string) => {
  const foes = foesOf(w, id);
  const leads = [id, ...warsOf(w, id).map((x) => sideOf(x, id)![0])];
  const pacts = leads.flatMap((a) => partners(w, a).filter(([b, r]) => r.pact && !foes.includes(b)).map(([b]) => b));
  return new Set([...friendsOf(w, id), ...foes, ...pacts]);
};
const open = (w: World, id: string) => {
  const ok = passable(w, id);
  return (p: number) => !(p in w.dead) && ok.has(controllerOf(w, p));
};
export const atWar = (w: World, a: string, b: string) => w.wars.some((x) => sideOf(x, a) && enemiesOf(x, a).includes(b) && sideOf(x, b));

/** Hauptstadt; Rebellen haben eine eigene. */
export const capital = (w: World, id: string): number | undefined => w.capitals[id] ?? capitalOf(id);

/** Provinzen, die einem Staat samt Eroberungen gehören. */
const landOf = (w: World, id: string) => [...new Set([...coreOf(id), ...Object.keys(w.owner).map(Number)])].filter((p) => ownerOf(w, p) === id);

export { armyCount };

/** Das stehende Heer des Spielers: schon im Frieden da, alles Gebaute kommt dazu. */
export function standingArmy(w: World, id: string) {
  if (!w.nations[id] || w.armies.some((a) => a.nation === id)) return;
  const parts = composition(w, id);
  for (const k of Object.keys(parts) as Kind[]) {
    const at = homeBase(w, id, k);
    if (at !== undefined) for (let i = 0; i < parts[k]; i++) raise(w, id, at, 100, k);
  }
}

function mobilize(w: World, war: War, id: string, count?: number) {
  const n = w.nations[id];
  // Auch besetzte Gebiete gehören zum Aufmarschraum.
  const own = [...new Set([...landOf(w, id), ...Object.keys(w.control).map(Number)])].filter((p) => controllerOf(w, p) === id);
  if (!n || own.length === 0) return;
  const parts = composition(w, id, count);
  war.quota[id] = parts.land + parts.robot;
  const enemies = enemiesOf(war, id);
  const front = own.filter((p) => provinces()[p].n.some((q) => enemies.includes(controllerOf(w, q))));
  const home = capital(w, id);
  const base = home !== undefined && own.includes(home) ? home : own[0];
  const spots = front.length ? front : [base];
  // Wer schon Krieg führt, schickt keine zweite Armee aus dem Nichts.
  // Was der Spieler im Frieden aufgebaut hat, rückt aus der Garnison an die Front.
  if (id === w.player && warsOf(w, id).length <= 1) {
    const ready = w.armies.filter((a) => a.nation === id && marches(a) && !a.garrison && !a.manual && !front.includes(a.at));
    ready.slice(Math.min(2, ready.length - 1)).forEach((a, i) => { a.at = spots[i % spots.length]; a.path = []; a.wait = 0; });
  }
  const have = (k: Kind) => w.armies.filter((a) => a.nation === id && a.kind === k && !a.garrison).length;
  // Zwei Heeresverbände sichern die Hauptstadt, der Rest geht an die Front.
  const guard = base === home ? Math.min(2, parts.land - 1) : 0;
  for (let i = have('land'); i < parts.land; i++) raise(w, id, i < guard ? home! : spots[(i - guard) % spots.length], 100);
  for (let i = have('robot'); i < parts.robot; i++) raise(w, id, spots[i % spots.length], 100, 'robot');
  for (let i = have('air'); i < parts.air; i++) raise(w, id, base, 100, 'air');
  const coast = own.filter((p) => provinces()[p].c);
  for (let i = have('sea'); i < parts.sea && coast.length; i++) raise(w, id, coast[i % coast.length], 100, 'sea');
}

function raise(w: World, nation: string, at: number, strength: number, kind: Kind = 'land') {
  w.armies.push({ id: w.nextId++, nation, kind, at, strength, path: [], wait: 0, manual: false, supply: 1, fighting: false });
}

/** Alle 30 Tage ersetzt jeder Staat verlorene Armeen, solange er Menschen und eigenes Land hat. */
function replace(w: World, war: War) {
  for (const id of [...war.attackers, ...war.defenders]) {
    const n = w.nations[id];
    let missing = war.quota[id] - w.armies.filter((a) => a.nation === id && marches(a) && !a.garrison).length;
    const own = landOf(w, id).filter((p) => controllerOf(w, p) === id && !w.armies.some((a) => a.at === p && a.nation !== id && sideOf(war, a.nation)));
    const home = capital(w, id);
    for (let i = Math.ceil(war.quota[id] / 5); i > 0 && missing > 0 && own.length && n.manpower >= 7000; i--, missing--) {
      raise(w, id, home !== undefined && own.includes(home) ? home : own[0], 70);
      n.manpower -= 7000;
      n.treasury -= n.gdp * 0.0002;
    }
  }
}

/** Kann a gegen b Krieg erklären? */
export const canDeclare = (w: World, a: string, b: string) =>
  a !== b && !!w.nations[a] && !!w.nations[b] && !warBetween(w, a, b) && !friendsOf(w, a).includes(b) && warsOf(w, a).length < 4
  && !peek(w, a, b).pact && coreOf(a).length > 0 && coreOf(b).length > 0;

/** Wer dem Verteidiger laut Bündnis beisteht. */
/** Bleibt dieser Partner dem Bündnisfall fern, weil er sich vom gemeinsamen Bündnis entfremdet hat? */
const estranged = (w: World, id: string, target: string) => {
  const shared = Object.keys(w.blocs).filter((b) => w.blocs[b].includes(id) && w.blocs[b].includes(target));
  return shared.some((b) => (w.wedges[`${b}|${id}`] ?? 0) >= 50);
};

export const defendersOf = (w: World, attacker: string, target: string) =>
  [target, ...partners(w, target).filter(([id, r]) => r.pact && !estranged(w, id, target) && !peek(w, attacker, id).pact && warsOf(w, id).length < 3 && id !== attacker && !friendsOf(w, attacker).includes(id)).map(([id]) => id)];

/**
 * Bündnisfall für den Angreifer: Steht hinter dem Ziel ein Bündnis, zieht das eigene Bündnis mit.
 * Draußen bleibt nur, wer aus einem triftigen Grund eine schriftliche Sondererklärung abgibt.
 */
export function callUp(w: World, attacker: string, target: string): { join: string[]; exempt: { id: string; why: string }[] } {
  const out = { join: [] as string[], exempt: [] as { id: string; why: string }[] };
  const enemies = defendersOf(w, attacker, target);
  if (enemies.length < 2 && !partners(w, target).some(([, r]) => r.pact)) return out;
  for (const [id, r] of partners(w, attacker)) {
    if (!r.pact || !w.nations[id] || id === target || enemies.includes(id)) continue;
    const why = enemies.some((e) => peek(w, id, e).pact) ? 'auch mit der Gegenseite verbündet'
      : w.nations[id].stability < 35 ? 'innenpolitisch nicht handlungsfähig'
      : warsOf(w, id).length >= 3 ? 'bereits in drei Kriegen' : null;
    if (why) out.exempt.push({ id, why });
    else out.join.push(id);
  }
  return out;
}

/** Post an den Spieler, wenn ihn das Bündnis in einen Krieg zieht. */
function draftNotice(w: World, war: War, lead: string) {
  const foe = w.nations[(war.attackers.includes(lead) ? war.defenders : war.attackers)[0]].name;
  mail(w, 'aus', lead, 'Bündnisfall', `${w.nations[lead].name} steht im Krieg gegen ${foe}. Als Bündnispartner bist du dabei. Nur mit einer schriftlichen Sondererklärung bleibst du draußen, das kostet Vertrauen und Ansehen.`, { kind: 'draft', other: lead, war: war.id });
}

/** Die Sondererklärung: Der Staat scheidet aus diesem Krieg aus. */
export function withdraw(w: World, war: War, id: string): boolean {
  const side = sideOf(war, id);
  if (!side || side[0] === id) return false;
  const foes = enemiesOf(war, id);
  const lead = side[0];
  side.splice(side.indexOf(id), 1);
  delete war.quota[id];
  for (const f of foes) if (!warBetween(w, id, f)) Object.assign(relation(w, id, f), { war: false, value: -30, base: -10 });
  for (const p of Object.keys(w.control).map(Number)) {
    const holder = w.control[p];
    if ((holder === id && foes.includes(ownerOf(w, p))) || (foes.includes(holder) && ownerOf(w, p) === id)) delete w.control[p];
  }
  if (!warOf(w, id)) w.armies = w.armies.filter((a) => a.nation !== id || standsDown(w, a));
  shift(w, id, lead, -30);
  w.nations[id].prestige = clamp(w.nations[id].prestige - 8, 0, 100);
  report(w, 'diplomatie', `${w.nations[id].name} erklärt schriftlich, am Krieg von ${w.nations[lead].name} nicht teilzunehmen.`, [id, lead]);
  return true;
}

/** Freunde, die man im Krieg um Hilfe bitten kann. */
export function helpers(w: World, war: War, from: string): string[] {
  const side = sideOf(war, from);
  if (!side) return [];
  return partners(w, from)
    .filter(([id, r]) => (r.pact || r.value >= 10) && !side.includes(id) && !warOf(w, id) && coreOf(id).length > 0 && !enemiesOf(war, from).some((e) => peek(w, id, e).pact))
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
    if (enemies.some((e) => hasNukes(w, e))) reasons.push(['Gegner ist Atommacht', -25]);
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
  joinWar(w, war, from, ally);
  return true;
}

export function joinWar(w: World, war: War, from: string, ally: string) {
  const side = sideOf(war, from);
  if (!side || sideOf(war, ally)) return;
  side.push(ally);
  for (const e of enemiesOf(war, from)) Object.assign(relation(w, ally, e), { war: true, trade: false, pact: false, value: -90, base: -60 });
  mobilize(w, war, ally);
  report(w, 'krieg', `${w.nations[ally].name} tritt an der Seite von ${w.nations[from].name} in den Krieg ein.`, [ally, from]);
}

/** Krieg ohne Bündnisfall und Empörung: für Aufstände im Innern. */
export function openWar(w: World, attacker: string, target: string): War {
  const war: War = { id: w.nextId++, attackers: [attacker], defenders: [target], start: w.day, losses: {}, quota: {} };
  w.wars.push(war);
  Object.assign(relation(w, attacker, target), { war: true, trade: false, pact: false });
  mobilize(w, war, attacker);
  mobilize(w, war, target);
  return war;
}

export function declareWar(w: World, attacker: string, target: string, armies?: Record<string, number>, alone = false): boolean {
  if (!canDeclare(w, attacker, target)) return false;
  // Die Ausgangslage (armies vorgegeben) und Aufstände ziehen kein Bündnis mit.
  const call = armies || alone ? { join: [], exempt: [] } : callUp(w, attacker, target);
  const war: War = { id: w.nextId++, attackers: [attacker], defenders: defendersOf(w, attacker, target), start: w.day, losses: {}, quota: {} };
  w.wars.push(war);
  for (const a of war.attackers) for (const d of war.defenders) {
    const r = relation(w, a, d);
    Object.assign(r, { war: true, trade: false, pact: false, value: -90, base: -60 });
  }
  w.nations[attacker].prestige = clamp(w.nations[attacker].prestige - 15, 0, 100);
  for (const [id, r] of partners(w, target)) if (r.value > 30 && !war.defenders.includes(id) && id !== attacker) shift(w, id, attacker, -20);
  for (const id of [...war.attackers, ...war.defenders]) mobilize(w, war, id, armies?.[id]);
  // Zugesagte Unterstützer steigen sofort mit ein.
  for (const friend of w.pledges[`${attacker}>${target}`] ?? []) {
    if (w.nations[friend] && !war.defenders.includes(friend) && !peek(w, friend, target).pact) joinWar(w, war, attacker, friend);
  }
  delete w.pledges[`${attacker}>${target}`];
  if (!armies) breach(w, attacker, target, 'Angriff auf ein Mitglied');
  for (const ally of call.join) joinWar(w, war, attacker, ally);
  for (const { id, why } of call.exempt) {
    const text = `${w.nations[id].name} gibt eine Sondererklärung ab und nimmt nicht teil: ${why}.`;
    report(w, 'diplomatie', text, [id, attacker]);
    if (attacker === w.player) mail(w, 'aus', id, 'Sondererklärung', text);
  }
  if (w.player && w.player !== attacker && w.player !== target) {
    if (war.attackers.includes(w.player)) draftNotice(w, war, attacker);
    else if (war.defenders.includes(w.player)) draftNotice(w, war, target);
  }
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
  return (1 + lawSum(w, id, 'combat') + friends + 0.1 * Math.min(4, warsOf(w, id).reduce((s, x) => s + (x.aid?.[id] ?? 0), 0))) * rules(w, id).combat;
}
export function loseStrength(w: World, war: War | undefined, a: Army, amount: number) {
  const lost = Math.min(a.strength, amount);
  a.strength -= lost;
  if (a.nation === w.player && !a.levy && !a.guest) w.fallen += lost * 60;
  if (!war) return;
  war.losses[a.nation] = (war.losses[a.nation] ?? 0) + lost * 100;
}

/** Nachschubwege ab den Hauptstädten einer Seite: Entfernung in Provinzen. */
function supplyMap(w: World, side: string[]): Map<number, number> {
  const dist = new Map<number, number>();
  const queue: number[] = [];
  for (const id of side) {
    const c = capital(w, id);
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

/** Kürzester Landweg über eigenes, befreundetes oder feindliches Gebiet, ohne den Start. */
export function findPath(w: World, id: string, from: number, to: number): number[] | null {
  const may = open(w, id);
  const back = new Map<number, number>([[from, from]]);
  const queue = [from];
  for (let i = 0; i < queue.length && !back.has(to); i++) {
    for (const q of provinces()[queue[i]].n) {
      if (back.has(q) || !may(q)) continue;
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
  if (side.includes(controllerOf(w, to))) return Math.max(2, Math.round(km(from, to) / 70));
  // Eigenes Land, aus dem der Gegner abgezogen ist, ist viel schneller zurückgeholt.
  const empty = side.includes(ownerOf(w, to)) && !w.armies.some((a) => a.at === to && !side.includes(a.nation));
  return Math.max(2, Math.round(km(from, to) / (empty ? 50 : 9)));
}

export const airRange = (w: World, id: string) => (w.epoch === 1936 ? 900 : 2000) * (done(w, id, 'aviation') ? 1.4 : 1);
const inTransit = (w: World, id: string, via: 'ship' | 'air') => w.armies.filter((a) => a.nation === id && a.via === via && a.path.length).length;
/** Wie viele Verbände gleichzeitig unterwegs sein können. */
export const capacity = (w: World, id: string, via: 'ship' | 'air') =>
  (via === 'ship' ? 2 + w.armies.filter((a) => a.nation === id && a.kind === 'sea').length : 1) + (done(w, id, 'logistics') ? (via === 'ship' ? 3 : 2) : 0)
  + (id === w.player ? 0 : via === 'ship' ? 4 : 2) + (via === 'ship' ? cityStandingToday(w, id).role('hafen') : 0);

/**
 * Befehl an einen Verband. Liefert null oder den Grund, warum es nicht geht.
 * Heer und Robotik marschieren; ohne Landweg (oder auf Wunsch) per Schiff oder Flugzeug.
 */
export function order(w: World, army: Army, to: number, via?: 'ship' | 'air'): string | null {
  const foes = foesOf(w, army.nation);
  const may = passable(w, army.nation);
  const side = [...may].filter((x) => !foes.includes(x));
  const holder = controllerOf(w, to);
  if (to in w.dead) return 'Sperrzone: Dort kann niemand hin.';
  if (!may.has(holder)) return foes.length ? 'Neutrales Gebiet darf niemand betreten.' : 'Im Frieden nur auf eigenem Gebiet oder bei Verbündeten.';
  const go = (path: number[], days: number, how?: 'ship' | 'air') => {
    army.path = path; army.wait = Math.max(1, Math.round(days)); army.via = how; army.strike = undefined; army.sea = undefined;
    return null;
  };
  // Schiffe brauchen einen Wasserweg. Kanäle sind offen bei Freunden, Partnern und im Krieg mit dem Anrainer.
  const sail = (speed: number, extra: number) => {
    const through = (p: number) => !(p in w.dead) && may.has(controllerOf(w, p));
    const route = seaRoute(army.at, to, through);
    if (!route) {
      const closed = CANALS.filter((c) => !through(c.p)).map((c) => c.name);
      return `Kein Seeweg dorthin.${closed.length ? ` Gesperrt: ${closed.join(', ')}.` : ''}`;
    }
    go([to], route.km / speed + extra, 'ship');
    army.sea = route.points;
    return null;
  };
  if (army.kind === 'air') {
    const far = km(army.at, to);
    if (foes.includes(holder)) {
      if (far > airRange(w, army.nation)) return 'Außer Reichweite. Verlege die Staffel erst näher heran.';
      army.strike = to; army.path = []; army.via = undefined;
      return null;
    }
    return to === army.at ? ((army.strike = undefined), null) : go([to], far / 3000 + 1, 'air');
  }
  if (to === army.at) return null;
  if (army.kind === 'sea') {
    if (!provinces()[to].c) return 'Die Marine erreicht nur Küsten.';
    return sail(450, 2);
  }
  if (!via) {
    const land = findPath(w, army.nation, army.at, to);
    if (land) return go(land, travelDays(w, side, army.at, land[0]));
    via = provinces()[to].c ? 'ship' : 'air';
  }
  if (via === 'ship') {
    if (!provinces()[to].c) return 'Dort gibt es keine Küste. Nimm den Luftweg.';
    if (inTransit(w, army.nation, 'ship') >= capacity(w, army.nation, 'ship')) return 'Alle Transportschiffe sind unterwegs.';
    return provinces()[army.at].c ? sail(done(w, army.nation, 'logistics') ? 500 : 350, 7) : sailFromPort(w, army, to, side);
  }
  if (inTransit(w, army.nation, 'air') >= capacity(w, army.nation, 'air')) return 'Alle Transportflugzeuge sind unterwegs.';
  w.nations[army.nation].treasury -= w.nations[army.nation].gdp * 0.0004;
  return go([to], km(army.at, to) / 2500 + 1, 'air');
}

/** Aus dem Binnenland geht es erst zum nächsten eigenen oder befreundeten Hafen mit Seeweg; die Anreise kostet Zeit. */
function sailFromPort(w: World, army: Army, to: number, side: string[]): string | null {
  const may = passable(w, army.nation);
  const ports = provinces().flatMap((q, i) => (q.c && !(i in w.dead) && side.includes(controllerOf(w, i)) ? [i] : []))
    .sort((a, b) => km(army.at, a) - km(army.at, b)).slice(0, 4);
  for (const port of ports) {
    const route = seaRoute(port, to, (p) => !(p in w.dead) && may.has(controllerOf(w, p)));
    if (!route) continue;
    army.path = [to]; army.via = 'ship'; army.strike = undefined;
    army.wait = Math.max(1, Math.round(km(army.at, port) / 70 + route.km / (done(w, army.nation, 'logistics') ? 500 : 350) + 7));
    army.sea = [[provinces()[army.at].x, provinces()[army.at].y], ...route.points];
    return null;
  }
  return 'Kein Seeweg dorthin.';
}

/** Verteilt die Landverbände nach Plan: Jeder Abschnitt bekommt die nächsten freien. */
export function assign(w: World, id: string, plan: Record<number, number>): string | null {
  const free = w.armies.filter((a) => a.nation === id && marches(a) && !a.garrison);
  const goal = (a: Army) => a.path.at(-1) ?? a.at;
  const open: [number, number][] = [];
  for (const [p, n] of Object.entries(plan).map(([p, n]) => [Number(p), n] as const)) {
    const there = free.filter((a) => goal(a) === p).slice(0, n);
    for (const a of there) { free.splice(free.indexOf(a), 1); a.manual = true; }
    if (n > there.length) open.push([p, n - there.length]);
  }
  let refused = 0;
  let why = '';
  for (const [p, n] of open) {
    free.sort((a, b) => km(a.at, p) - km(b.at, p));
    for (let i = 0; i < n && free.length; i++) {
      const a = free.shift()!;
      const no = order(w, a, p);
      if (no) { refused++; why = no; } else a.manual = true;
    }
  }
  return refused ? `${refused} ${refused === 1 ? 'Verband konnte' : 'Verbände konnten'} den Befehl nicht ausführen: ${why}` : null;
}

function retreat(w: World, a: Army) {
  const side = friendsOf(w, a.nation);
  const safe = provinces()[a.at].n.find((q) => !(q in w.dead) && side.includes(controllerOf(w, q)) && !w.armies.some((x) => x.at === q && !side.includes(x.nation)));
  a.path = [];
  a.strike = undefined;
  if (safe !== undefined) { a.at = safe; return; }
  // Kein Rückweg: Schiffe und Flugzeuge weichen in die Heimat aus, das Heer wird aufgerieben.
  const home = marches(a) ? undefined : homeBase(w, a.nation, a.kind);
  if (home !== undefined) a.at = home;
  else loseStrength(w, warsOf(w, a.nation)[0], a, a.strength);
}

function capture(w: World, war: War, a: Army, p: number) {
  const side = sideOf(war, a.nation)!;
  const previous = controllerOf(w, p);
  if (side.includes(previous) || !enemiesOf(war, a.nation).includes(previous)) return;
  if (!marches(a)) return;
  const owner = ownerOf(w, p);
  // Altes Kernland der eigenen Seite geht sofort an seinen Staat zurück, so entsteht kein Flickenteppich.
  const home = provinces()[p].owner;
  if (!side.includes(owner) && side.includes(home) && w.nations[home]) annex(w, home, [p]);
  // Koalitionen haben ein gemeinsames Kommando: Erobertes verwaltet der Anführer, nicht jede Armee für sich.
  else setController(w, p, side.includes(owner) ? owner : side[0]);
  // Erbeutetes Gerät verbilligt die nächsten Verbände.
  if (w.player && side.includes(w.player) && a.nation === w.player) w.loot += metroAt(p) ? 6 : 1;
  w.captures.push({ p, nation: controllerOf(w, p), day: w.day });
  const seat = capital(w, owner);
  if (seat === p && !side.includes(owner)) report(w, 'krieg', `${w.nations[a.nation].name} erobert die Hauptstadt von ${w.nations[owner].name}.`, [a.nation, owner]);
  else if (w.player === a.nation || w.player === previous) report(w, 'krieg', `${w.nations[a.nation].name} nimmt ${provinces()[p].name} ein.`, [a.nation, previous]);
}

/** Luft- und Seeüberlegenheit: Was eine Seite an einem Ort mehr hat als die andere. */
function cover(w: World, mine: string[], theirs: string[], at: number): number {
  const reach = (a: Army) => (a.kind === 'air' ? a.strike === at || km(a.at, at) <= 500 : a.kind === 'sea' && provinces()[at].c && km(a.at, at) <= 400);
  const sum = (ids: string[]) => w.armies.filter((a) => ids.includes(a.nation) && !a.path.length && reach(a)).reduce((s, a) => s + power(w, a), 0);
  return Math.min(0.5, Math.max(0, sum(mine) - sum(theirs)) * 0.15);
}

/** Ein Kriegstag: erst Nachschub, dann alle Bewegungen und Gefechte. */
function fight(w: World) {
  surgeDay(w);
  const supplies = new Map<string, Map<number, number>>();
  // Der Spieler kann seine Verbände auch im Frieden verlegen.
  const active = w.armies.filter((a) => a.nation === w.player || warOf(w, a.nation));
  for (const a of active) {
    const side = friendsOf(w, a.nation);
    const key = side.join();
    const supply = supplies.get(key) ?? supplies.set(key, supplyMap(w, side)).get(key)!;
    const steps = supply.get(a.at);
    const cities = cityStandingToday(w, a.nation);
    const floor = done(w, a.nation, 'logistics') || cities.built('verkehr') + cities.role('verkehr') > 0 ? 0.7 : 0.4;
    // Schiffe und Flugzeuge versorgen sich aus ihren Häfen und Basen.
    a.supply = !marches(a) ? 1 : steps === undefined ? (provinces()[a.at].c ? 0.6 : 0.25) : clamp(1 - Math.max(0, steps - 6) * 0.05, floor, 1);
    if (!foesOf(w, a.nation).includes(controllerOf(w, a.at)) && !side.includes(controllerOf(w, a.at))) a.supply = 1;
    a.fighting = false;
    if (a.supply < 0.3) loseStrength(w, warsOf(w, a.nation)[0], a, 0.8);
  }
  for (const a of active) {
    if (a.strength <= 0 || !a.path.length) continue;
    if (a.wait > 0) { a.wait -= surgeOf(w, a.nation) === 'blitz' ? 2 : 1; continue; }
    const side = friendsOf(w, a.nation);
    const foes = foesOf(w, a.nation);
    const next = a.path[0];
    const holder = controllerOf(w, next);
    const may = passable(w, a.nation);
    if (!may.has(holder) || next in w.dead) { a.path = []; a.via = undefined; continue; }
    const there = w.armies.filter((x) => x.at === next && x.strength > 0 && foes.includes(x.nation) && (!x.path.length || x.wait > 0));
    const ground = there.filter(marches);
    if (ground.length === 0) {
      if (metroAt(next) && foes.includes(holder) && marches(a)) {
        const fight = storm(w, next, sideOf(warBetween(w, a.nation, holder)!, a.nation)![0], a.nation === w.player || friendsOf(w, w.player ?? '').includes(a.nation));
        const war = warBetween(w, a.nation, holder)!;
        a.fighting = true;
        if (!w.battles.some((b) => b.to === next && b.day === w.day)) w.battles.push({ war: war.id, from: a.at, to: next, nation: a.nation, day: w.day });
        loseStrength(w, war, a, fight.loss);
        if (!fight.fallen) { if (a.strength < 35) { a.path = []; a.via = undefined; } continue; }
      }
      // Wer überraschend auf Flugzeuge oder Schiffe trifft, vertreibt sie.
      if (marches(a)) for (const x of there) retreat(w, x);
      // Eine Luftlandung beim Gegner ist verlustreich; bei Freunden kommt alles an.
      if (a.via === 'air' && marches(a) && foes.includes(holder)) a.strength *= 0.6;
      a.at = next;
      a.path.shift();
      const war = warBetween(w, a.nation, holder);
      if (war) capture(w, war, a, next);
      if (a.path.length) a.wait = travelDays(w, [...may].filter((x) => !foes.includes(x)), a.at, a.path[0]);
      else a.via = undefined;
      continue;
    }
    if (!marches(a)) { a.path = []; continue; }
    // Gefecht: Verteidiger haben den Geländevorteil.
    const war = warBetween(w, a.nation, ground[0].nation)!;
    a.fighting = true;
    if (!w.battles.some((b) => b.from === a.at && b.to === next && b.day === w.day)) w.battles.push({ war: war.id, from: a.at, to: next, nation: a.nation, day: w.day });
    const foe = ground[Math.floor(random(w) * ground.length)];
    foe.fighting = true;
    const enemySide = friendsOf(w, foe.nation);
    // Landung von See oder aus der Luft ist schwerer als ein Angriff über Land.
    const landing = a.via ? (a.via === 'air' ? 0.7 : 0.8) : 1;
    const attack = power(w, a) * attackFactor(w, a.nation) * support(w, a.nation) * operationOf(war, a.nation).attack * (1 + cover(w, side, enemySide, next)) * landing * (0.75 + random(w) * 0.5);
    // Wer eigenes Land verteidigt, kennt das Gelände.
    const home = ownerOf(w, next) !== foe.nation ? 1 : (capital(w, foe.nation) === next ? 1.8 : 1.3) * (metroAt(next) ? (upgraded(w, next, 'festung') ? 1.7 : 1.25) : 1);
    const defence = (ground.reduce((s, f) => s + power(w, f) * support(w, f.nation), 0) / ground.length) * home * operationOf(war, foe.nation).defence * defenceFactor(w, foe.nation) * (surgeOf(w, a.nation) === 'blackout' ? 0.6 : 1) * (1 + cover(w, enemySide, side, next));
    loseStrength(w, war, foe, ((attack * 2.5) / home) * operationOf(war, foe.nation).losses);
    loseStrength(w, war, a, defence * 3.6 * operationOf(war, a.nation).losses);
    if (foe.strength < 25) retreat(w, foe);
    if (a.strength < 35) { a.path = []; a.via = undefined; }
  }
  // Luftangriffe und Küstenbeschuss treffen ohne eigene Gegenwehr, kosten aber etwas.
  for (const a of active) {
    if (a.strength <= 25 || marches(a) || a.path.length) continue;
    const foes = foesOf(w, a.nation);
    const at = a.kind === 'air' ? a.strike : provinces()[a.at].n.concat(a.at).find((q) => foes.includes(controllerOf(w, q)) && provinces()[q].c && w.armies.some((x) => x.at === q && foes.includes(x.nation)));
    if (at === undefined) continue;
    const targets = w.armies.filter((x) => x.at === at && x.strength > 0 && foes.includes(x.nation));
    if (!targets.length) { if (a.kind === 'air' && !foes.includes(controllerOf(w, at))) a.strike = undefined; continue; }
    const x = targets[Math.floor(random(w) * targets.length)];
    const war = warBetween(w, a.nation, x.nation)!;
    a.fighting = true;
    loseStrength(w, war, x, power(w, a) * support(w, a.nation) * (a.kind === 'air' ? 1.1 : 0.6));
    loseStrength(w, war, a, 0.25 + w.armies.filter((y) => y.kind === 'air' && foes.includes(y.nation) && km(y.at, at) < 600).length * 0.35);
    if (w.day % 3 === 0 && !w.battles.some((b) => b.to === at && b.day === w.day)) w.battles.push({ war: war.id, from: a.at, to: at, nation: a.nation, day: w.day });
  }
  // Drohnenkrieg: Wer ihn führt, trifft Armeen in Nachbarprovinzen.
  for (const war of w.wars) for (const side of [war.attackers, war.defenders]) {
    if (planOf(war, side[0]).op !== 'drones') continue;
    const reach = new Set(w.armies.filter((x) => side.includes(x.nation)).flatMap((x) => provinces()[x.at].n));
    for (const x of w.armies) if (reach.has(x.at) && enemiesOf(war, side[0]).includes(x.nation)) loseStrength(w, war, x, 0.35);
  }
  // Auffrischen kostet Geld und Menschen.
  for (const a of active) {
    if (a.fighting || a.strength <= 0 || a.strength >= 100 || a.supply < 0.5) continue;
    const n = w.nations[a.nation];
    const gain = Math.min(100 - a.strength, 0.8);
    const men = a.kind === 'robot' ? 5 : 100;
    if (n.manpower < gain * men) continue;
    a.strength += gain;
    n.manpower -= gain * men;
    n.treasury -= n.gdp * 0.000002 * gain;
  }
  w.armies = w.armies.filter((a) => a.strength > 0);
}

/** Wohin eine Armee ohne eigenen Befehl zieht. */
function general(w: World, war: War, a: Army, ratio: number) {
  const side = friendsOf(w, a.nation);
  const foes = foesOf(w, a.nation);
  if (a.strength < 60 || a.path.length) return;
  if (!marches(a)) {
    // Staffeln und Flotten suchen das nächste lohnende Ziel.
    const near = w.armies.filter((x) => foes.includes(x.nation)).map((x) => x.at).sort((x, y) => km(a.at, x) - km(a.at, y));
    if (a.kind === 'air') {
      const hit = near.find((p) => km(a.at, p) <= airRange(w, a.nation) && foes.includes(controllerOf(w, p)));
      if (hit !== undefined) order(w, a, hit);
      else {
        const base = near.length ? provinces()[near[0]].n.find((p) => side.includes(controllerOf(w, p))) : undefined;
        if (base !== undefined && base !== a.at) order(w, a, base);
      }
    } else {
      const ports = [...new Set(near.flatMap((p) => provinces()[p].n.concat(p)).filter((p) => provinces()[p].c && side.includes(controllerOf(w, p))))].slice(0, 6);
      for (const port of ports) if (port === a.at || !order(w, a, port)) break;
    }
    return;
  }
  const may = passable(w, a.nation);
  // Die Wache der Hauptstadt bleibt stehen.
  const home = capital(w, a.nation);
  // Ist der Gegner fern, schicken Verbündete alles; mindestens ein Verband geht immer.
  if (a.at === home) {
    const near = staging(w, a.nation).some((p) => km(p, home) < 350);
    const total = w.armies.filter((x) => x.nation === a.nation && marches(x)).length;
    const guards = Math.min(near ? 2 : [war.attackers[0], war.defenders[0]].includes(a.nation) ? 1 : 0, total - 1);
    if (w.armies.filter((x) => x.nation === a.nation && x.at === home && marches(x) && x.id < a.id).length < guards) return;
  }
  // Front: feindliche Provinzen, die an eigenes Gebiet grenzen.
  const seen = new Set<number>([a.at]);
  const queue = [a.at];
  const front: number[] = [];
  for (let i = 0; i < queue.length && front.length < 12; i++) {
    for (const q of provinces()[queue[i]].n) {
      if (seen.has(q) || q in w.dead) continue;
      seen.add(q);
      const holder = controllerOf(w, q);
      if (foes.includes(holder)) front.push(q);
      else if (may.has(holder)) queue.push(q);
    }
  }
  // Die Generäle marschieren nicht in das Kernland einer Atommacht ein.
  if (!hasNukes(w, a.nation)) {
    for (let i = front.length - 1; i >= 0; i--) {
      const owner = ownerOf(w, front[i]);
      if (hasNukes(w, owner) && !side.includes(owner)) front.splice(i, 1);
    }
  }
  // Ohne Landweg zur Front wird verlegt: per Schiff oder Flugzeug dorthin, wo die Seite an den Gegner grenzt.
  if (!front.length && deploy(w, a)) return;
  const goal = capital(w, foes[0]);
  const hot = hotspots(w, a.nation);
  const { op, focus } = planOf(war, a.nation);
  // Offensive wagt mehr, Verteidigung fast nichts.
  const daring = op === 'offensive' ? 0.75 : op === 'defence' ? 1.7 : 1;
  const score = (p: number) =>
    (side.includes(ownerOf(w, p)) ? 60 : 0)
    + w.armies.filter((x) => side.includes(x.nation) && x.path.at(-1) === p).length * 8
    - w.armies.filter((x) => x.at === p && foes.includes(x.nation)).length * 6
    + (op === 'encircle' ? provinces()[p].n.filter((q) => side.includes(controllerOf(w, q))).length * 14 : 0)
    + (hot.some((h) => km(h, p) < 250) ? 12 : 0)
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
  if (ratio > 1.3 && (hasNukes(w, a.nation) || !hasNukes(w, foes[0]))) {
    // Keine Landfront: Landung an der Küste nahe der Hauptstadt.
    const coast = foes.flatMap((f) => coreOf(f).filter((p) => provinces()[p].c && foes.includes(controllerOf(w, p))));
    if (coast.length && goal !== undefined) order(w, a, coast.sort((x, y) => km(x, goal) - km(y, goal))[0]);
  }
}

/** Eigene und verbündete Provinzen, die an den Gegner grenzen. */
export function staging(w: World, id: string): number[] {
  const side = friendsOf(w, id);
  const foes = foesOf(w, id);
  // Alle Verbände einer Seite teilen sich das Ergebnis eines Tages.
  const key = `${w.day}|${side.slice().sort()}|${foes.slice().sort()}`;
  let cache = staged.get(w);
  if (cache?.day !== w.day) staged.set(w, (cache = { day: w.day, sides: new Map() }));
  const known = cache.sides.get(key);
  if (known) return known;
  const mine = new Set(side);
  const theirs = new Set(foes);
  const list = provinces().flatMap((q, i) => (!(i in w.dead) && mine.has(controllerOf(w, i)) && q.n.some((x) => !(x in w.dead) && theirs.has(controllerOf(w, x))) ? [i] : []));
  cache.sides.set(key, list);
  return list;
}
const staged = new WeakMap<World, { day: number; sides: Map<string, number[]> }>();

/** Orte der letzten Gefechte, in denen die eigene Seite steht. */
const hotspots = (w: World, id: string) => {
  const mine = warsOf(w, id).map((x) => x.id);
  return [...new Set(w.battles.filter((b) => mine.includes(b.war)).map((b) => b.to))].slice(-8);
};

/** Schickt eine Armee ohne Landweg an die Front. */
function deploy(w: World, a: Army): boolean {
  // Zuerst dorthin, wo gekämpft wird, erst dann nach Entfernung.
  const hot = hotspots(w, a.nation);
  const worth = new Map(staging(w, a.nation).map((p) => [p, hot.length ? km(a.at, p) * 0.25 + Math.min(...hot.map((h) => km(h, p))) : km(a.at, p)]));
  const posts = [...worth.keys()].sort((x, y) => worth.get(x)! - worth.get(y)!);
  if (!posts.length || posts.includes(a.at)) return false;
  const post = posts[a.id % Math.min(3, posts.length)];
  if (!order(w, a, post)) return true;
  // Liegt die Front im Binnenland: zum nächsten befreundeten Hafen, von dort zu Land weiter.
  const side = friendsOf(w, a.nation);
  // Nur die nächsten Häfen prüfen: Wegsuchen sind teuer.
  const port = provinces().flatMap((q, i) => (q.c && side.includes(controllerOf(w, i)) ? [i] : []))
    .sort((x, y) => km(x, post) - km(y, post)).slice(0, 5).find((i) => findPath(w, a.nation, i, post));
  if (port !== undefined && port !== a.at && !order(w, a, port, 'ship')) return true;
  return !order(w, a, post, 'air');
}

/** Wo die Landtruppen eines Staates gerade sind. */
export function deployment(w: World, id: string) {
  const foes = foesOf(w, id);
  const out = { front: 0, moving: 0, home: 0 };
  for (const a of w.armies) {
    if (a.nation !== id || !marches(a)) continue;
    // Wer schon an den Gegner grenzt, ist an der Front, auch wenn er gerade angreift.
    if (!a.via && (foes.includes(controllerOf(w, a.at)) || provinces()[a.at].n.some((q) => foes.includes(controllerOf(w, q))))) out.front++;
    else if (a.path.length) out.moving++;
    else out.home++;
  }
  return out;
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
export function peaceChance(w: World, war: War, from: string, kind: PeaceKind, other = enemiesOf(war, from)[0]): { percent: number; reasons: [string, number][] } {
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

/** Nach einer Ablehnung redet die Gegenseite eine Weile nicht mehr. */
export const PEACE_WAIT = 60;
export const peaceWait = (w: World, war: War) => Math.max(0, (w.treaties[`peace|${war.id}`] ?? -999) + PEACE_WAIT - w.day);

/**
 * Kriegsende: Die Verbände des Spielers bleiben bestehen. In erobertem Land werden sie zur Besatzung, sonst kehren sie
 * heim. Freiwillige aus dem Ausland gehen. Alle anderen Staaten schicken ihre Leute in die Kasernen.
 */
export function standsDown(w: World, a: Army): boolean {
  if (a.nation !== w.player || a.guest) return false;
  Object.assign(a, { path: [], wait: 0, via: undefined, strike: undefined, sea: undefined, fighting: false, manual: false });
  if (controllerOf(w, a.at) === a.nation) {
    if (homeOf(w, a.at) !== a.nation && marches(a)) a.garrison = homeOf(w, a.at);
    return true;
  }
  a.garrison = undefined;
  const home = homeBase(w, a.nation, a.kind);
  if (home !== undefined) a.at = home;
  return home !== undefined;
}

/** Räumt Armeen und Kriegszustand ab; die Gebiete regelt der Aufrufer. */
export function endWar(w: World, war: War) {
  liberate(w, war);
  const all = [...war.attackers, ...war.defenders];
  w.wars = w.wars.filter((x) => x.id !== war.id);
  // Nur wer nirgends mehr kämpft, demobilisiert.
  w.armies = w.armies.filter((a) => !all.includes(a.nation) || warOf(w, a.nation) || standsDown(w, a));
  for (const a of war.attackers) for (const d of war.defenders) if (!warBetween(w, a, d)) Object.assign(relation(w, a, d), { war: false, value: -60, base: -30 });
}

/** Beendet den Krieg. winner nur bei Gebietsforderung. */
export function makePeace(w: World, war: War, kind: PeaceKind, winner?: string) {
  // Ein Bürgerkrieg endet immer mit einem vereinten Staat, außer die Front friert ein.
  if (war.civil && kind !== 'ceasefire') { reunite(w, war, !!winner && winner !== war.civil); return; }
  liberate(w, war);
  let table: Conference | null = null;
  if (kind !== 'ceasefire') {
    // Angrenzendes wird angeschlossen, Entferntes bleibt Besatzungszone.
    const winners = winner ? sideOf(war, winner)! : [];
    const gains = new Map<string, number[]>();
    for (const [p, id] of Object.entries(w.control).map(([p, id]) => [Number(p), id] as const)) {
      if (!sideOf(war, id) || !enemiesOf(war, id).includes(ownerOf(w, p))) continue;
      if (kind === 'annex' && winners.includes(id)) (gains.get(id) ?? gains.set(id, []).get(id)!).push(p);
      else delete w.control[p];
    }
    // Haben mehrere gesiegt, verhandeln sie über die Beute. Bis dahin bleibt jeder, wo er steht.
    const land = [...gains.values()].flat();
    if (kind === 'annex' && winner) table = prepare(w, winners, [enemiesOf(war, winner)[0]], land, war.losses);
    if (!table) distribute(w, winners, land);
  }
  endWar(w, war);
  if (table) openConference(w, table);
  const names = `${w.nations[war.attackers[0]].name} und ${w.nations[war.defenders[0]].name}`;
  const text = { ceasefire: `Waffenstillstand zwischen ${names}. Die Front bleibt, wo sie ist.`, white: `Frieden zwischen ${names} auf den alten Grenzen.`, annex: `Friedensvertrag zwischen ${names}: ${winner ? w.nations[winner].name : ''} erhält Gebiete.` }[kind];
  report(w, 'krieg', text, [war.attackers[0], war.defenders[0]]);
}

/** Ein einzelner Staat scheidet aus, der Krieg geht weiter. */
export function leaveWar(w: World, war: War, id: string) {
  const foes = enemiesOf(war, id);
  const side = sideOf(war, id)!;
  side.splice(side.indexOf(id), 1);
  delete war.quota[id];
  if (!warOf(w, id)) w.armies = w.armies.filter((a) => a.nation !== id || standsDown(w, a));
  for (const f of foes) if (!warBetween(w, id, f)) Object.assign(relation(w, id, f), { war: false, value: -50, base: -25 });
}

function capitulate(w: World, war: War, loser: string) {
  const side = sideOf(war, loser)!;
  const foes = enemiesOf(war, loser);
  const n = w.nations[loser];
  report(w, 'krieg', `${n.name} kapituliert.`, [loser, foes[0]]);
  if (war.civil) { reunite(w, war, loser === war.civil); return; }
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
  if (!warOf(w, loser)) w.armies = w.armies.filter((a) => a.nation !== loser || standsDown(w, a));
  for (const f of foes) if (!warBetween(w, loser, f)) relation(w, loser, f).war = false;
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
  fight(w);
  for (const war of [...w.wars]) {
    if (!w.wars.includes(war)) continue;
    skirmishes(w, war);
    if ((w.day - war.start) % 30 === 29) replace(w, war);
    const a = strengthOf(w, war.attackers);
    const d = strengthOf(w, war.defenders);
    for (const army of w.armies) {
      // Wer in mehreren Kriegen steht, teilt seine Verbände auf sie auf.
      const mine = warsOf(w, army.nation);
      if (mine[army.id % mine.length] !== war || (w.day + army.id) % 5 !== 0) continue;
      if (army.garrison || army.manual || (army.nation === w.player && !w.generals && !w.delegate)) continue;
      const ratio = war.attackers.includes(army.nation) ? a / (d + 0.01) : d / (a + 0.01);
      general(w, war, army, ratio);
    }
    for (const id of [...war.attackers, ...war.defenders]) {
      if (!w.wars.includes(war)) break;
      const share = occupied(w, id, enemiesOf(war, id));
      const seat = capital(w, id);
      const fallen = seat !== undefined && enemiesOf(war, id).includes(controllerOf(w, seat));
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
  (war.plan ??= {})[from] = { ...war.plan?.[from], op: war.plan?.[from]?.op ?? 'standard', focus: province ?? undefined };
}

/** Eingriff an einem Abschnitt: die zwei nächsten freien Armeen dorthin, oder alle Angreifer dort zurück. */
export function sectorMove(w: World, war: War, from: string, province: number, move: 'reinforce' | 'retreat') {
  if (!sideOf(war, from)) return;
  const own = w.armies.filter((a) => a.nation === from);
  if (move === 'retreat') {
    for (const a of own) if (a.path[0] === province) { a.path = []; a.manual = true; }
    return;
  }
  const free = own.filter((a) => marches(a) && !a.fighting && a.strength >= 50).sort((a, b) => km(a.at, province) - km(b.at, province));
  for (const a of free.slice(0, 2)) if (!order(w, a, province)) a.manual = true;
}

/** Selten greift ein angriffslustiger Staat einen schwachen, verfeindeten Nachbarn an. */
export function considerWar(w: World, id: string) {
  const n = w.nations[id];
  if (n.traits.aggression < 0.55 || n.stability < 40 || warOf(w, id) || w.wars.length >= 6) return;
  for (const target of w.neighbors[id] ?? []) {
    // Den Spieler trifft es nur auf höheren Stufen, und nie im ersten Jahr.
    const boldness = target === w.player ? LEVELS[w.level].attack : 1;
    const grudge = target === w.player && w.level === 'stratege' ? -35 : -60;
    if (!w.nations[target] || !boldness || (target === w.player && w.day < 365)) continue;
    if (peek(w, id, target).value > (target === w.player ? grudge : -50) || !canDeclare(w, id, target)) continue;
    const defenders = defendersOf(w, id, target);
    if (defenders.some((d) => hasNukes(w, d))) continue;
    const needed = target === w.player ? (w.level === 'stratege' ? 1.1 : 1.8) : 1.3;
    if (n.military < defenders.reduce((s, d) => s + w.nations[d].military, 0) * needed) continue;
    if (random(w) < 0.06 * n.traits.aggression * boldness) { declareWar(w, id, target); return; }
  }
}
