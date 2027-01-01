import type { Relation, World } from './types';

export const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const fresh = (): Relation => ({ value: 0, base: 0, trade: false, pact: false, sanctions: [], war: false });
/** Nur lesen, legt nichts an. */
export const peek = (w: World, a: string, b: string): Relation => w.relations[key(a, b)] ?? fresh();
/** Verzeichnis je Staat, damit nicht jedes Mal alle Verhältnisse durchsucht werden. */
type Index = Map<string, [string, Relation][]>;
const indexes = new WeakMap<World['relations'], Index>();

function add(index: Index, k: string, r: Relation) {
  const [a, b] = k.split('|');
  (index.get(a) ?? index.set(a, []).get(a)!).push([b, r]);
  (index.get(b) ?? index.set(b, []).get(b)!).push([a, r]);
}
function indexOf(w: World): Index {
  let index = indexes.get(w.relations);
  if (!index) {
    index = new Map();
    for (const [k, r] of Object.entries(w.relations)) add(index, k, r);
    indexes.set(w.relations, index);
  }
  return index;
}
export function relation(w: World, a: string, b: string): Relation {
  const k = key(a, b);
  let r = w.relations[k];
  if (!r) {
    r = w.relations[k] = fresh();
    const index = indexes.get(w.relations);
    if (index) add(index, k, r);
  }
  return r;
}
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export function shift(w: World, a: string, b: string, delta: number) {
  const r = relation(w, a, b);
  r.value = clamp(r.value + delta, -100, 100);
}
/** Alle Staaten, mit denen ein Eintrag besteht. */
export const partners = (w: World, id: string): [string, Relation][] => indexOf(w).get(id) ?? [];
/** Entfernt alle Verhältnisse eines Staates, den es nicht mehr gibt. */
export function forget(w: World, id: string) {
  for (const k of Object.keys(w.relations)) {
    if (k.split('|').includes(id)) delete w.relations[k];
    else w.relations[k].sanctions = w.relations[k].sanctions.filter((x) => x !== id);
  }
  indexes.delete(w.relations);
}
