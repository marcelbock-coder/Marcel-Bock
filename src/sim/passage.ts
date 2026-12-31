// Durchmarschrecht: Armeen dürfen durch fremde Staaten, wenn diese zustimmen.
import { report } from './actions';
import { provinces } from './geo';
import { random } from './rng';
import { clamp, peek, shift } from './relations';
import type { War, World } from './types';

const key = (guest: string, host: string) => `${guest}>${host}`;

export function hasAccess(w: World, guest: string, host: string): boolean {
  const r = peek(w, guest, host);
  return !r.war && (r.pact || (w.access[key(guest, host)] ?? 0) > w.day);
}

/** Staaten, deren Gebiet diese Armee betreten darf, ohne dort zu erobern. */
export const open = (w: World, war: War, guest: string, holder: string) =>
  war.attackers.includes(holder) || war.defenders.includes(holder) || hasAccess(w, guest, holder);

export const accessChance = (w: World, guest: string, host: string) => Math.round(clamp(45 + peek(w, guest, host).value * 0.8, 0, 95));

export function requestAccess(w: World, guest: string, host: string): boolean {
  if (hasAccess(w, guest, host)) return true;
  const asked = `?${key(guest, host)}`;
  const name = w.nations[host].name;
  if (w.day - (w.access[asked] ?? -999) < 90) {
    report(w, 'diplomatie', `${name} hat den Durchmarsch abgelehnt. Neue Anfrage erst nach drei Monaten.`, [guest, host]);
    return false;
  }
  w.access[asked] = w.day;
  if (random(w) * 100 >= accessChance(w, guest, host)) {
    report(w, 'diplomatie', `${name} gewährt ${w.nations[guest].name} keinen Durchmarsch.`, [guest, host]);
    return false;
  }
  w.access[key(guest, host)] = w.day + 730;
  shift(w, guest, host, -3);
  report(w, 'diplomatie', `${name} gewährt ${w.nations[guest].name} für zwei Jahre Durchmarschrecht.`, [guest, host]);
  return true;
}

/** Staaten auf dem Weg, die noch zustimmen müssten: kürzeste Strecke, fremdes Gebiet zählt fünffach. */
export function hostsOnWay(w: World, war: War, guest: string, from: number, to: number, holder: (p: number) => string): string[] | null {
  const cost = new Map<number, number>([[from, 0]]);
  const back = new Map<number, number>();
  const buckets: number[][] = [[from]];
  for (let c = 0; c < buckets.length; c++) {
    for (const p of buckets[c] ?? []) {
      if (p === to) {
        const hosts = new Set<string>();
        for (let q = to; q !== from; q = back.get(q)!) if (!open(w, war, guest, holder(q))) hosts.add(holder(q));
        return [...hosts];
      }
      if (cost.get(p) !== c) continue;
      for (const q of provinces()[p].n) {
        const next = c + (open(w, war, guest, holder(q)) ? 1 : 5);
        if (next >= (cost.get(q) ?? Infinity)) continue;
        cost.set(q, next);
        back.set(q, p);
        (buckets[next] ??= []).push(q);
      }
    }
  }
  return null;
}
