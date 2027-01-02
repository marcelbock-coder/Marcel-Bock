// Siegerkonferenz: Nach einem gemeinsam gewonnenen Krieg handeln die Sieger aus, wer welche Region bekommt. Nach dem
// Muster von 1945 gehören auch Verschiebungen dazu: Ein Sieger gibt Land an einen anderen ab und wird beim Verlierer entschädigt.
import { report } from './actions';
import { note } from './chronicle';
import { capitalOf, km, provinces } from './geo';
import { mail } from './mail';
import { metroAt } from './metros';
import { clamp, peek, shift } from './relations';
import { heldLands } from './resistance';
import { random } from './rng';
import { annex, annexOrOccupy, ownerOf } from './transfer';
import { controllerOf, warBetween } from './war';
import type { World } from './types';

export interface Shift { from: string; to: string; land: number[] }
export interface Conference {
  losers: string[];
  winners: string[]; // der Anführer zuerst
  merit: Record<string, number>; // Anteil am Sieg, zusammen 1
  land: number[];
  claims: Record<number, string>; // der Entwurf: Region -> Empfänger
  shifts: Shift[];
  wishes: Shift[]; // was Verbündete selbst gefordert haben
  due: number;
}

const DAYS = 180;
const MIN_LAND = 4;
const MIN_MERIT = 0.08;
/** Eine Metropole zählt dreifach. */
export const worth = (p: number) => (metroAt(p) ? 3 : 1);
const total = (list: number[]) => list.reduce((s, p) => s + worth(p), 0);

/** Wer hat wie viel zum Sieg beigetragen? Gehaltenes Land, eigene Verluste, militärisches Gewicht. */
function merits(w: World, side: string[], land: number[], losses: Record<string, number>): Record<string, number> {
  const part = (f: (id: string) => number) => { const sum = side.reduce((s, id) => s + f(id), 0) || 1; return (id: string) => f(id) / sum; };
  const held = part((id) => total(land.filter((p) => controllerOf(w, p) === id)));
  const lost = part((id) => losses[id] ?? 0);
  const weight = part((id) => w.nations[id].military);
  const raw = part((id) => held(id) * 0.5 + lost(id) * 0.3 + weight(id) * 0.2);
  const all = Object.fromEntries(side.map((id) => [id, raw(id)]));
  const seats = side.filter((id, i) => i === 0 || id === w.player || all[id] >= MIN_MERIT).sort((a, b) => (a === side[0] ? -1 : b === side[0] ? 1 : all[b] - all[a]));
  const kept = seats.filter((id, i) => i < 6 || id === w.player);
  const sum = kept.reduce((s, id) => s + all[id], 0) || 1;
  return Object.fromEntries(kept.map((id) => [id, all[id] / sum]));
}

const balance = (shifts: Shift[], id: string) => shifts.reduce((s, x) => s + (x.to === id ? total(x.land) : x.from === id ? -total(x.land) * 1.2 : 0), 0);

/**
 * Teilt Land nach Anteilen auf. Jeder wächst von seiner Grenze oder von dem aus, was er schon hält, damit zusammenhängende
 * Gebiete entstehen. Wer Land abgetreten hat, kommt zuerst dran, bis er entschädigt ist.
 */
function partition(w: World, c: Pick<Conference, 'winners' | 'merit' | 'land' | 'shifts'>): Record<number, string> {
  const left = new Set(c.land);
  const claims: Record<number, string> = {};
  const got = Object.fromEntries(c.winners.map((id) => [id, balance(c.shifts, id)]));
  const ceded = new Map(c.shifts.flatMap((x) => x.land.map((p) => [p, x.to] as const)));
  const heart: Record<string, number | undefined> = Object.fromEntries(c.winners.map((id) => [id, capitalOf(id)]));
  const mine = (id: string, q: number) => claims[q] === id || (!left.has(q) && !(q in claims) && (ceded.get(q) ?? ownerOf(w, q)) === id);
  while (left.size) {
    const id = [...c.winners].sort((a, b) => (got[a] + 1.5) / c.merit[a] - (got[b] + 1.5) / c.merit[b])[0];
    const list = [...left];
    const near = list.filter((p) => provinces()[p].n.some((q) => mine(id, q)));
    const held = near.length ? near : list.filter((p) => controllerOf(w, p) === id);
    // Ohne Grenze und ohne eigene Truppen vor Ort: ein Hafen als Besatzungszone.
    const coast = held.length ? held : list.filter((p) => provinces()[p].c);
    const pool = coast.length ? coast : list;
    const far = (p: number) => (heart[id] === undefined ? 0 : km(heart[id]!, p)) - (controllerOf(w, p) === id ? 250 : 0);
    const p = pool.reduce((a, b) => (far(b) < far(a) ? b : a));
    left.delete(p);
    claims[p] = id;
    got[id] += worth(p);
  }
  return claims;
}

/** Die Regionen, die ein Sieger einem anderen entlang der gemeinsamen Grenze abtreten würde. Nie die Hauptstadt. */
export function borderland(w: World, from: string, to: string, count: number): number[] {
  const own = (p: number) => ownerOf(w, p) === from && controllerOf(w, p) === from && p !== capitalOf(from) && !(p in w.dead);
  const all = provinces().map((_, p) => p).filter(own);
  const queue = all.filter((p) => provinces()[p].n.some((q) => ownerOf(w, q) === to));
  const out = new Set<number>();
  const max = Math.min(count, Math.floor(all.length * 0.4));
  for (let i = 0; i < queue.length && out.size < max; i++) {
    if (out.has(queue[i])) continue;
    out.add(queue[i]);
    queue.push(...provinces()[queue[i]].n.filter((q) => own(q) && !out.has(q)));
  }
  return [...out];
}

/** Mächtige Sieger verlangen von schwächeren Nachbarn Land und verweisen sie an den Verlierer. */
function demands(w: World, c: Conference): Shift[] {
  const lead = c.winners[0];
  if (lead === w.player) return [];
  for (const id of c.winners.slice(1)) {
    const touches = c.land.some((p) => provinces()[p].n.some((q) => ownerOf(w, q) === id));
    if (!touches || w.nations[lead].military < w.nations[id].military * 3 || random(w) >= 0.5) continue;
    const land = borderland(w, id, lead, Math.max(1, Math.floor(c.land.length * 0.3)));
    if (land.length) return [{ from: id, to: lead, land }];
  }
  return [];
}

/** Lohnt sich eine Konferenz? Es braucht mindestens zwei Sieger mit Anteil und genug Land. */
export function prepare(w: World, side: string[], losers: string[], regions: number[], losses: Record<string, number>): Conference | null {
  const land = regions.filter((p) => !(p in w.dead));
  const list = side.filter((id) => w.nations[id]);
  if (list.length < 2 || land.length < MIN_LAND) return null;
  const merit = merits(w, list, land, losses);
  const winners = Object.keys(merit);
  return winners.length < 2 ? null : { losers, winners, merit, land, claims: {}, shifts: [], wishes: [], due: w.day + DAYS };
}

/** Eröffnet die Konferenz. Sitzt der Spieler nicht am Tisch, einigen sich die Sieger sofort nach denselben Regeln. */
export function openConference(w: World, c: Conference) {
  c.shifts = demands(w, c);
  c.wishes = [...c.shifts];
  c.claims = partition(w, c);
  if (!w.player || w.delegate || !c.winners.includes(w.player)) { settle(w, c, []); return; }
  if (w.conference) conclude(w);
  w.conference = c;
  const names = c.losers.map((id) => w.nations[id]?.name ?? id).join(', ');
  report(w, 'diplomatie', `Siegerkonferenz über ${names}: ${c.winners.length} Mächte verhandeln über ${c.land.length} Regionen.`, c.winners);
  mail(w, 'aus', c.winners.find((id) => id !== w.player)!, 'Siegerkonferenz', `Ihr entscheidet gemeinsam, wer welche Region von ${names} bekommt. Ohne Einigung in ${DAYS} Tagen gilt der letzte Entwurf, und wer nicht zustimmt, behält, was er besetzt.`);
}

export interface Opinion { got: number; fair: number; percent: number; ok: boolean }
/** Wie ein Sieger den Entwurf sieht: Was er bekommt, gemessen an seinem Anteil am Sieg. */
export function opinion(w: World, c: Conference, id: string): Opinion {
  const fair = total(c.land) * c.merit[id];
  const got = total(c.land.filter((p) => c.claims[p] === id)) + balance(c.shifts, id);
  const denied = c.wishes.some((x) => x.to === id && !c.shifts.some((y) => y.to === id && y.from === x.from));
  const percent = Math.round((got / Math.max(1, fair)) * 100);
  const needed = 80 + (denied ? 15 : 0) - (w.player && id !== w.player ? peek(w, w.player, id).value * 0.15 : 0);
  return { got, fair, percent, ok: id === w.player || percent >= needed || got >= fair - 2 };
}

// ---------- Was der Spieler am Entwurf ändern kann ----------

export function claim(w: World, regions: number[], to: string) {
  const c = w.conference;
  if (!c?.winners.includes(to)) return;
  for (const p of regions) if (c.land.includes(p)) c.claims[p] = to;
}
export function redraw(w: World, how: 'merit' | 'held') {
  const c = w.conference;
  if (!c) return;
  const fair = partition(w, c);
  c.claims = how === 'merit' ? fair : Object.fromEntries(c.land.map((p) => [p, c.winners.includes(controllerOf(w, p)) ? controllerOf(w, p) : fair[p]]));
}
/** Setzt eine Verschiebung (0 streicht sie) und teilt danach neu auf, damit der Gebende entschädigt wird. */
export function moveBorder(w: World, from: string, to: string, count: number) {
  const c = w.conference;
  if (!c || from === to || !c.winners.includes(from) || !c.winners.includes(to)) return;
  c.shifts = c.shifts.filter((x) => !(x.from === from && x.to === to) && !(x.from === to && x.to === from));
  const taken = new Set(c.shifts.flatMap((x) => x.land));
  const land = count > 0 ? borderland(w, from, to, count).filter((p) => !taken.has(p) && !c.land.includes(p)) : [];
  if (land.length) c.shifts.push({ from, to, land });
  c.claims = partition(w, c);
}

/** Unterzeichnet den Entwurf. Wer nicht zustimmt, gibt nichts heraus und ist verärgert. */
export function conclude(w: World) {
  const c = w.conference;
  if (!c) return;
  w.conference = null;
  settle(w, c, c.winners.filter((id) => w.nations[id] && !opinion(w, c, id).ok));
}

function settle(w: World, c: Conference, against: string[]) {
  const there = c.winners.filter((id) => w.nations[id]);
  const shares = new Map<string, number[]>(there.map((id) => [id, []]));
  for (const x of c.shifts) {
    if (!w.nations[x.from] || !w.nations[x.to] || against.includes(x.from)) continue;
    const land = x.land.filter((p) => ownerOf(w, p) === x.from && controllerOf(w, p) === x.from);
    if (!land.length) continue;
    annex(w, x.to, land);
    shift(w, x.from, x.to, -8);
    const text = `${w.nations[x.from].name} tritt ${land.length} Regionen an ${w.nations[x.to].name} ab und wird mit Land des Verlierers entschädigt.`;
    report(w, 'diplomatie', text, [x.from, x.to]);
    note(w, text);
  }
  for (const p of c.land) {
    const now = controllerOf(w, p);
    // Was inzwischen wieder verloren ging, wird nicht verteilt.
    if (!there.includes(now)) continue;
    const to = against.includes(now) || !shares.has(c.claims[p]) ? now : c.claims[p];
    if (ownerOf(w, p) === to) delete w.control[p];
    else shares.get(to)!.push(p);
  }
  for (const [id, land] of shares) if (land.length) annexOrOccupy(w, id, land);
  const me = w.player;
  if (me && there.includes(me)) for (const id of there) if (id !== me) shift(w, me, id, against.includes(id) ? -25 : 10);
  const list = [...shares].filter(([, land]) => land.length).map(([id, land]) => `${w.nations[id].name} ${land.length}`).join(', ');
  const losers = c.losers.map((id) => w.nations[id]?.name ?? id).join(', ');
  const text = `Die Sieger teilen Land von ${losers} auf: ${list || 'niemand erhält etwas'}.`;
  report(w, 'diplomatie', text, [...c.losers, ...there]);
  if (me && [...c.losers, ...there].includes(me)) {
    note(w, text);
    mail(w, 'aus', there[0], 'Ergebnis der Siegerkonferenz', `${text}${against.length ? ` Nicht zugestimmt: ${against.map((id) => w.nations[id].name).join(', ')}. Sie behalten, was sie besetzt halten.` : ''} Angrenzendes Land ist angeschlossen, entferntes bleibt Besatzungszone.`);
  }
}

/** Die Frist läuft; zerstreiten sich die Sieger bis zum Krieg, ist die Konferenz zu Ende. */
export function conferenceDay(w: World) {
  const c = w.conference;
  if (!c) return;
  if (c.winners.some((a) => c.winners.some((b) => a < b && warBetween(w, a, b)))) {
    w.conference = null;
    mail(w, 'aus', c.winners[0], 'Siegerkonferenz gescheitert', 'Die Sieger führen Krieg gegeneinander. Jeder behält, was er besetzt hält.');
  } else if (w.day >= c.due || w.delegate) conclude(w);
}

// ---------- Nachträglich einberufen ----------

/** Alte Staaten, deren Land der Spieler und mindestens ein Partner halten. */
export function convenable(w: World, me: string): { origin: string; side: string[]; land: number[] }[] {
  if (w.conference) return [];
  const all = heldLands(w);
  return all.filter((g) => g.holder === me).map((g) => {
    const groups = all.filter((x) => x.origin === g.origin && (x.holder === me || peek(w, me, x.holder).pact || peek(w, me, x.holder).value > 30));
    return { origin: g.origin, side: [me, ...groups.map((x) => x.holder).filter((id) => id !== me)], land: groups.flatMap((x) => x.land) };
  }).filter((x) => x.side.length > 1 && x.land.length >= MIN_LAND && w.day - (w.treaties[`conference|${x.origin}`] ?? -999) > 365);
}
export function convene(w: World, me: string, origin: string): boolean {
  const x = convenable(w, me).find((g) => g.origin === origin);
  const c = x && prepare(w, x.side, [origin], x.land, {});
  if (!c) return false;
  w.treaties[`conference|${origin}`] = w.day;
  openConference(w, c);
  return true;
}
export const shareOf = (c: Conference, id: string) => clamp(Math.round(c.merit[id] * 100), 0, 100);
