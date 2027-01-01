// Sperrzonen: Nach einem Atomschlag gehört das getroffene Gebiet niemandem mehr.
import { report } from './actions';
import { note } from './chronicle';
import { provinces } from './geo';
import { mail } from './mail';
import { random } from './rng';
import { clamp, partners, peek, relation, shift } from './relations';
import { landShare, ownerOf } from './transfer';
import { capital, controllerOf } from './war';
import type { World } from './types';

/** So lange dauert es, bis über eine Zone verhandelt werden kann (Tage). */
export const SETTLE_AFTER = 8 * 365;
export const isDead = (w: World, p: number) => p in w.dead;

/** Trifft eine Region des Ziels mit den meisten Truppen und bis zu zwei Nachbarregionen. Die Hauptstadt bleibt verschont, wenn möglich. */
export function contaminate(w: World, target: string) {
  const seat = capital(w, target);
  const land = provinces().flatMap((_, i) => (ownerOf(w, i) === target && !isDead(w, i) ? [i] : []));
  if (!land.length) return [];
  const troops = (p: number) => w.armies.filter((a) => a.at === p && a.nation === target).length;
  const others = land.filter((p) => p !== seat);
  const zero = (others.length ? others : land).sort((a, b) => troops(b) - troops(a) || a - b)[0];
  const hit = [zero, ...provinces()[zero].n.filter((p) => land.includes(p) && p !== seat).slice(0, 2)];
  const share = landShare(w, target, hit);
  const n = w.nations[target];
  for (const key of ['pop', 'gdp', 'industry'] as const) n[key] -= n[key] * share * 0.8;
  for (const p of hit) {
    w.dead[p] = { day: w.day, origin: target };
    delete w.control[p];
  }
  w.armies = w.armies.filter((a) => !hit.includes(a.at));
  for (const a of w.armies) { a.path = a.path.filter((p) => !hit.includes(p)); if (a.strike !== undefined && hit.includes(a.strike)) a.strike = undefined; }
  if (seat !== undefined && hit.includes(seat)) {
    const next = land.find((p) => !hit.includes(p));
    if (next !== undefined) w.capitals[target] = next;
  }
  report(w, 'krise', `${provinces()[zero].name} ist unbewohnbar. Das Gebiet gehört vorerst niemandem.`, [target]);
  return hit;
}

/** Zusammenhängende Sperrzone, zu der diese Region gehört. */
export function zoneAt(w: World, p: number): number[] {
  if (!isDead(w, p)) return [];
  const out = [p];
  for (let i = 0; i < out.length; i++) for (const q of provinces()[out[i]].n) if (isDead(w, q) && !out.includes(q)) out.push(q);
  return out;
}
export function zones(w: World): number[][] {
  const seen = new Set<number>();
  return Object.keys(w.dead).map(Number).flatMap((p) => {
    if (seen.has(p)) return [];
    const zone = zoneAt(w, p);
    zone.forEach((q) => seen.add(q));
    return [zone];
  });
}
/** Staaten, deren Land an die Zone grenzt. */
export const neighborsOfZone = (w: World, zone: number[]) =>
  [...new Set(zone.flatMap((p) => provinces()[p].n.filter((q) => !isDead(w, q)).map((q) => controllerOf(w, q))))];
export const borders = (w: World, id: string, zone: number[]) => neighborsOfZone(w, zone).includes(id);
export const zoneName = (zone: number[]) => provinces()[zone[0]].name;

function clean(w: World, zone: number[], to: string) {
  for (const p of zone) {
    delete w.dead[p];
    delete w.control[p];
    if (provinces()[p].owner === to) delete w.owner[p];
    else w.owner[p] = to;
  }
}

export const seizeCost = (w: World, id: string) => w.nations[id].gdp * 0.01;

/** Ohne Einverständnis besetzen. Das nehmen Nachbarn und deren Bündnisse übel. */
export function seize(w: World, id: string, province: number): boolean {
  const zone = zoneAt(w, province);
  if (!zone.length || !borders(w, id, zone)) return false;
  const angry = new Set<string>();
  for (const x of [...neighborsOfZone(w, zone), w.dead[province].origin]) {
    if (x === id || !w.nations[x]) continue;
    angry.add(x);
    for (const [ally, r] of partners(w, x)) if (r.pact && ally !== id) angry.add(ally);
  }
  clean(w, zone, id);
  const n = w.nations[id];
  n.treasury -= seizeCost(w, id);
  n.prestige = clamp(n.prestige - 25, 0, 100);
  n.stability = clamp(n.stability - 10, 0, 100);
  for (const x of angry) {
    shift(w, id, x, -30);
    const r = relation(w, id, x);
    r.base = Math.min(r.base, -20);
    if (w.nations[x]?.democracy && !r.sanctions.includes(x)) { r.sanctions.push(x); r.trade = false; }
  }
  w.seized[province] = w.day;
  const text = `${n.name} besetzt ohne Absprache die Sperrzone ${zoneName(zone)}.`;
  report(w, 'krise', text, [id]);
  note(w, text);
  return true;
}

/** Zustimmung der Nachbarn und ihrer Bündnisse zu einer Übernahme, in Prozent. */
export function consent(w: World, id: string, zone: number[]): number {
  const near = neighborsOfZone(w, zone).filter((x) => x !== id && w.nations[x]);
  const views = [...near, ...near.flatMap((x) => partners(w, x).filter(([, r]) => r.pact).map(([a]) => a))].filter((x) => x !== id);
  const mean = views.length ? views.reduce((s, x) => s + peek(w, id, x).value, 0) / views.length : 40;
  return Math.round(clamp(35 + mean * 0.6 + (w.nations[id].prestige - 50) * 0.4, 5, 95));
}

export const ZONE_ANSWERS = ['Dem früheren Staat zurückgeben', 'Unter eigene Verwaltung', 'Sperrzone belassen'];

/** Antwort auf die Einladung zum Abkommen. */
export function settle(w: World, me: string, province: number, choice: number): string {
  const zone = zoneAt(w, province);
  if (!zone.length) return 'Die Zone gibt es nicht mehr';
  const origin = w.dead[province].origin;
  if (choice === 0 && w.nations[origin]) {
    clean(w, zone, origin);
    if (origin !== me) shift(w, me, origin, 20);
    report(w, 'diplomatie', `Abkommen: ${zoneName(zone)} geht nach der Räumung an ${w.nations[origin].name} zurück.`, [origin, me]);
    return 'Zurückgegeben';
  }
  if (choice === 1) {
    if (!borders(w, me, zone)) return 'Ohne gemeinsame Grenze nicht möglich';
    if (random(w) * 100 >= consent(w, me, zone)) {
      for (const p of zone) w.dead[p].day = w.day - SETTLE_AFTER + 720;
      return 'Die Nachbarn lehnen ab. Neue Gespräche in zwei Jahren';
    }
    clean(w, zone, me);
    report(w, 'diplomatie', `Abkommen: Die Nachbarn und ihre Bündnisse überlassen ${zoneName(zone)} ${w.nations[me].name}.`, [me]);
    return 'Mit Zustimmung übernommen';
  }
  for (const p of zone) w.dead[p].day = w.day - SETTLE_AFTER + 4 * 365;
  return 'Die Zone bleibt gesperrt';
}

/** Monatlich: Nach langer Zeit wird über jede Zone verhandelt. */
export function falloutMonth(w: World) {
  for (const zone of zones(w)) {
    const first = zone[0];
    if (w.day - w.dead[first].day < SETTLE_AFTER) continue;
    const origin = w.dead[first].origin;
    const me = w.player;
    if (me && !w.delegate && (origin === me || borders(w, me, zone))) {
      if (w.mails.some((m) => m.kind === 'zone' && !m.answer && zone.includes(m.province!))) continue;
      mail(w, 'aus', 'Vereinte Gespräche', `Abkommen über ${zoneName(zone)}`, `Die Strahlung ist deutlich gesunken. Die Nachbarn und ihre Bündnisse verhandeln über die Zukunft der Zone. Zustimmung zu eigener Verwaltung: ${consent(w, me, zone)} %.`, { kind: 'zone', province: first });
    } else if (w.nations[origin]) clean(w, zone, origin);
  }
}
