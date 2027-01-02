// Aufrüsten: Werke in Städten, Bauliste, Personal aus der Bevölkerung, Unterhalt und weitere Quellen für Truppen.
import { report } from './actions';
import { capitalOf, coreOf, provinces } from './geo';
import { composition, homeBase, KINDS, type Kind } from './forces';
import { mail } from './mail';
import { lawFactor } from './measures';
import { METROS, metroAt, type Metro } from './metros';
import { random } from './rng';
import { clamp, partners, peek, shift } from './relations';
import { heldBy, moodOf } from './resistance';
import type { Army, World } from './types';

const holder = (w: World, p: number) => w.control[p] ?? w.owner[p] ?? provinces()[p].owner;

// ---------- Werke ----------

export const PLANTS: Record<Kind, { name: string; cost: number; days: number; upkeep: number }> = {
  land: { name: 'Kaserne', cost: 0.003, days: 30, upkeep: 0.00006 },
  air: { name: 'Flugzeugwerk', cost: 0.006, days: 60, upkeep: 0.00012 },
  sea: { name: 'Werft', cost: 0.006, days: 90, upkeep: 0.00012 },
  robot: { name: 'Robotikwerk', cost: 0.008, days: 50, upkeep: 0.0001 },
};
export const TOP_LEVEL = 3;
const SPEED = [1, 1, 0.65, 0.4];

export const plantLevel = (w: World, p: number, kind: Kind) => w.plants[p]?.[kind] ?? 0;
export const plantCost = (w: World, id: string, p: number, kind: Kind) => w.nations[id].gdp * PLANTS[kind].cost * (plantLevel(w, p, kind) + 1);
export const plantCities = (w: World, id: string): Metro[] => METROS.filter((m) => provinces()[m.p] && !(m.p in w.dead) && holder(w, m.p) === id);

export function mayPlant(w: World, id: string, p: number, kind: Kind): string | null {
  if (!metroAt(p) || holder(w, p) !== id) return 'Nur in eigenen Metropolen.';
  if (kind === 'sea' && !provinces()[p].c) return 'Braucht eine Küste.';
  if (kind === 'robot' && !composition(w, id).robot) return 'Erst Robotik erforschen.';
  if (plantLevel(w, p, kind) >= TOP_LEVEL) return 'Höchste Stufe.';
  if (!affordable(w, id, plantCost(w, id, p, kind))) return 'Kein Geld.';
  return null;
}
export function plant(w: World, id: string, p: number, kind: Kind): boolean {
  if (mayPlant(w, id, p, kind)) return false;
  const n = w.nations[id];
  n.treasury -= plantCost(w, id, p, kind);
  (w.plants[p] ??= {})[kind] = plantLevel(w, p, kind) + 1;
  report(w, 'wirtschaft', `${n.name}: ${PLANTS[kind].name} in ${metroAt(p)!.name}, Stufe ${plantLevel(w, p, kind)}.`, [id]);
  return true;
}

// ---------- Personal ----------

/** Wer aus der eigenen Bevölkerung dient. Ausgehobene und Freiwillige von außen zählen nicht. */
export const menOf = (a: Army) => (a.levy || a.guest ? 0 : KINDS[a.kind].men);
export const serving = (w: World, id: string) =>
  w.armies.reduce((s, a) => s + (a.nation === id ? menOf(a) : 0), 0) + (id === w.player ? w.builds.reduce((s, b) => s + KINDS[b.kind].men, 0) : 0);
/** So viele Soldaten gibt die Einwohnerzahl her; Gesetze erhöhen den Anteil. */
export const pool = (w: World, id: string, war: boolean) => w.nations[id].pop * (war ? 0.012 : 0.006) * lawFactor(w, id, 'manpower');
export const freeMen = (w: World, id: string, war: boolean) => Math.max(0, Math.round(pool(w, id, war) - serving(w, id) - w.fallen));

// ---------- Bauliste ----------

export interface Build { id: number; kind: Kind; at: number; left: number; total: number; paid: number }

/** Schulden sind nur in Grenzen erlaubt. */
export const affordable = (w: World, id: string, cost: number) => w.nations[id].treasury - cost > -w.nations[id].gdp * 0.05;
const LOOT = 3;
export const unitCost = (w: World, id: string, kind: Kind) => w.nations[id].gdp * KINDS[kind].cost * (w.loot >= LOOT ? 0.5 : 1);

/** Gleichzeitige Bauten an einem Ort: ohne Werk drei, mit Werk vier bis sechs. */
export const lanesAt = (w: World, p: number, kind: Kind) => 3 + plantLevel(w, p, kind);
/** Bauplätze einer Gattung: alle Werke und die Standorte in der Heimat. lanes = wie viele Verbände gleichzeitig entstehen. */
function sites(w: World, id: string, kind: Kind): { at: number; speed: number; lanes: number }[] {
  const list = plantCities(w, id).filter((m) => plantLevel(w, m.p, kind) > 0).map((m) => ({ at: m.p, speed: SPEED[plantLevel(w, m.p, kind)], lanes: lanesAt(w, m.p, kind) }));
  const home = homeBase(w, id, kind);
  if (home !== undefined && !list.some((s) => s.at === home)) list.push({ at: home, speed: 1.4, lanes: lanesAt(w, home, kind) });
  return list;
}
export const buildDays = (w: World, kind: Kind, speed: number) => Math.ceil(PLANTS[kind].days * speed * (w.laws.includes('warEconomy') ? 0.5 : 1));
/** Wo der nächste Verband am frühesten fertig wird. */
export function nextSite(w: World, id: string, kind: Kind) {
  return sites(w, id, kind).map((s) => {
    const days = buildDays(w, kind, s.speed);
    return { at: s.at, days, ready: Math.ceil(days + w.builds.filter((b) => b.kind === kind && b.at === s.at).reduce((x, b) => x + b.left, 0) / s.lanes) };
  }).sort((a, b) => a.ready - b.ready)[0];
}

export function mayBuild(w: World, id: string, kind: Kind): string | null {
  if (kind === 'robot' && (w.epoch === 1936 || !composition(w, id).robot)) return 'Erst Robotik erforschen.';
  if (!nextSite(w, id, kind)) return kind === 'sea' ? 'Dir fehlt eine Küste.' : 'Kein geeigneter Ort.';
  if (w.nations[id].manpower < KINDS[kind].men) return 'Nicht genug Personal. Wehrpflicht hilft.';
  if (!affordable(w, id, unitCost(w, id, kind))) return 'Kein Geld.';
  return null;
}

/** Gibt bis zu count Verbände in Auftrag und liefert, wie viele es wurden. */
export function build(w: World, id: string, kind: Kind, count: number): number {
  let n = 0;
  for (; n < Math.min(count, 50) && !mayBuild(w, id, kind); n++) {
    const cost = unitCost(w, id, kind);
    const site = nextSite(w, id, kind)!;
    w.nations[id].treasury -= cost;
    w.nations[id].manpower -= KINDS[kind].men;
    if (w.loot >= LOOT) w.loot -= LOOT;
    w.builds.push({ id: w.nextId++, kind, at: site.at, left: site.days, total: site.days, paid: cost });
  }
  return n;
}
export function cancelBuild(w: World, id: string, build: number) {
  const b = w.builds.find((x) => x.id === build);
  if (!b) return;
  w.builds = w.builds.filter((x) => x !== b);
  w.nations[id].treasury += b.paid * 0.8;
  w.nations[id].manpower += KINDS[b.kind].men;
}

const enlist = (w: World, id: string, at: number, kind: Kind, strength: number, extra: Partial<Army> = {}) =>
  w.armies.push({ id: w.nextId++, nation: id, kind, at, strength, path: [], wait: 0, manual: false, supply: 1, fighting: false, ...extra });

/** Jeden Tag arbeitet jeder Bauplatz an seinen vordersten Aufträgen. */
export function buildDay(w: World) {
  const id = w.player;
  if (!id || !w.builds.length || !w.nations[id]) return;
  const busy = new Map<string, number>();
  for (const b of [...w.builds]) {
    // Ist die Stadt verloren, geht der Auftrag an einen anderen Ort.
    if (holder(w, b.at) !== id) { const site = nextSite(w, id, b.kind); if (!site) continue; b.at = site.at; }
    const k = `${b.at}|${b.kind}`;
    if ((busy.get(k) ?? 0) >= lanesAt(w, b.at, b.kind)) continue;
    busy.set(k, (busy.get(k) ?? 0) + 1);
    if (--b.left > 0) continue;
    w.builds = w.builds.filter((x) => x !== b);
    enlist(w, id, b.at, b.kind, 90);
    if (!w.builds.length) mail(w, 'in', 'Generalstab', 'Bauliste abgearbeitet', `Der letzte Verband (${KINDS[b.kind].name}) steht in ${provinces()[b.at].name}. Unter „Aufrüsten“ kannst du neue in Auftrag geben.`);
  }
}

export const upkeep = (w: World, id: string) =>
  w.armies.reduce((s, a) => s + (a.nation === id && !a.guest ? PLANTS[a.kind].upkeep * (a.garrison ? 0.7 : 1) : 0), 0) * w.nations[id].gdp;

/** Monatlich: Unterhalt, Verluste wachsen nach, unzufriedene Ausgehobene laufen davon. */
export function armsMonth(w: World) {
  const id = w.player;
  if (!id || !w.nations[id]) return;
  w.nations[id].treasury -= upkeep(w, id);
  w.fallen *= 0.98;
  const gone = w.armies.filter((a) => a.nation === id && a.levy && moodOf(w, a.levy) < 30 && random(w) < 0.05);
  if (!gone.length) return;
  w.armies = w.armies.filter((a) => !gone.includes(a));
  report(w, 'krieg', `${gone.length} ausgehobene ${gone.length === 1 ? 'Verband ist' : 'Verbände sind'} desertiert. Die Menschen dort sind unzufrieden.`, [id]);
}

// ---------- Truppen aus eroberten Ländern ----------

export const levyMax = (land: number[]) => Math.ceil(land.length / 3);
export const levied = (w: World, id: string, origin: string) => w.armies.filter((a) => a.nation === id && a.levy === origin).length;
export const levyWait = (w: World, origin: string) => Math.max(0, (w.treaties[`levy|${origin}`] ?? -999) + 60 - w.day);

export function levy(w: World, id: string, origin: string): boolean {
  const g = heldBy(w, id).find((x) => x.origin === origin);
  if (!g || levyWait(w, origin) || levied(w, id, origin) >= levyMax(g.land)) return false;
  w.treaties[`levy|${origin}`] = w.day;
  const home = homeBase(w, id, 'land') ?? capitalOf(id) ?? g.land[0];
  enlist(w, id, home, 'land', 60, { levy: origin });
  w.mood[origin] = clamp(moodOf(w, origin) - 8, 0, 100);
  if (w.nations[origin]) shift(w, id, origin, -6);
  report(w, 'krieg', `${w.nations[id].name} hebt Truppen in den Gebieten von ${w.nations[origin]?.name ?? origin} aus.`, [id, origin]);
  return true;
}

// ---------- Freiwillige aus verbündeten Ländern ----------

export const volunteerWait = (w: World, ally: string) => Math.max(0, (w.treaties[`volunteers|${ally}`] ?? -999) + 365 - w.day);
export const volunteerChance = (w: World, id: string, ally: string) => Math.round(clamp(10 + peek(w, id, ally).value * 0.7 + (w.wars.some((x) => [...x.attackers, ...x.defenders].includes(id)) ? 15 : 0), 0, 90));
export const volunteerLands = (w: World, id: string) =>
  partners(w, id).filter(([a, r]) => r.pact && w.nations[a] && coreOf(a).length && w.nations[a].military > 60).sort((a, b) => b[1].value - a[1].value).slice(0, 6).map(([a]) => a);

export function volunteers(w: World, id: string, ally: string): boolean {
  if (!volunteerLands(w, id).includes(ally) || volunteerWait(w, ally)) return false;
  w.treaties[`volunteers|${ally}`] = w.day;
  const ok = random(w) * 100 < volunteerChance(w, id, ally);
  const count = w.nations[ally].military > 1500 ? 2 : 1;
  const home = homeBase(w, id, 'land');
  if (ok && home !== undefined) for (let i = 0; i < count; i++) enlist(w, id, home, 'land', 80, { guest: ally });
  shift(w, id, ally, -3);
  mail(w, 'aus', ally, ok ? 'Freiwillige unterwegs' : 'Keine Freiwilligen', ok ? `${count} ${count === 1 ? 'Verband' : 'Verbände'} Freiwillige aus ${w.nations[ally].name} ${count === 1 ? 'kämpft' : 'kämpfen'} für dich. Nach deinem nächsten Krieg kehren sie heim.` : `Aus ${w.nations[ally].name} meldet sich derzeit niemand. In einem Jahr kannst du wieder fragen.`, { other: ally });
  return ok;
}
