// Gebietsübergang: Mit dem Land wechseln Menschen und Wirtschaftskraft den Staat.
import { coreOf, provinces } from './geo';
import type { World } from './types';

export const ownerOf = (w: World, p: number) => w.owner[p] ?? provinces()[p].owner;

/** Anteil am Staatsgebiet, den diese Provinzen ausmachen. */
export const landShare = (w: World, owner: string, part: number[]) =>
  Math.min(1, part.length / Math.max(1, new Set([...coreOf(owner), ...Object.keys(w.owner).map(Number)].filter((p) => ownerOf(w, p) === owner)).size));

export function annex(w: World, to: string, list: number[]) {
  // Sperrzonen gehören niemandem.
  const regions = list.filter((p) => !(p in w.dead));
  const byOwner = new Map<string, number[]>();
  for (const p of regions) {
    const from = ownerOf(w, p);
    if (from !== to) (byOwner.get(from) ?? byOwner.set(from, []).get(from)!).push(p);
  }
  for (const [from, list] of byOwner) {
    const share = landShare(w, from, list) * 0.9;
    const a = w.nations[from];
    const b = w.nations[to];
    for (const key of ['pop', 'gdp', 'industry'] as const) {
      b[key] += a[key] * share;
      a[key] -= a[key] * share;
    }
    for (const res of ['energy', 'materials'] as const) {
      b[res].out += a[res].out * share;
      a[res].out -= a[res].out * share;
    }
  }
  for (const p of regions) {
    delete w.control[p];
    if (provinces()[p].owner === to) delete w.owner[p];
    else w.owner[p] = to;
  }
}

/** Was ans eigene Gebiet grenzt (auch über andere neue Regionen), wird angeschlossen. Der Rest wird Besatzungszone. */
export function annexOrOccupy(w: World, to: string, regions: number[]): { annexed: number; occupied: number } {
  const left = new Set(regions);
  const joined: number[] = [];
  const queue = regions.filter((p) => provinces()[p].n.some((q) => ownerOf(w, q) === to));
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (!left.delete(p)) continue;
    joined.push(p);
    queue.push(...provinces()[p].n.filter((q) => left.has(q)));
  }
  annex(w, to, joined);
  for (const p of left) if (!(p in w.dead)) w.control[p] = to;
  return { annexed: joined.length, occupied: left.size };
}

/**
 * Aufteilung beim Friedensschluss: Jedes zusammenhängende Gebiet bekommt genau einen Herrn. Angeschlossen wird es
 * nur von einem Sieger, der angrenzt (der Anführer zuerst). Sonst bleibt es eine gemeinsame Zone unter dem Anführer.
 */
export function distribute(w: World, winners: string[], regions: number[]) {
  const left = new Set(regions);
  for (const first of regions) {
    if (!left.delete(first)) continue;
    const block = [first];
    for (let i = 0; i < block.length; i++) for (const q of provinces()[block[i]].n) if (left.delete(q)) block.push(q);
    const border = (id: string) => block.reduce((s, p) => s + provinces()[p].n.filter((q) => ownerOf(w, q) === id).length, 0);
    const neighbour = border(winners[0]) ? winners[0] : winners.map((id) => [id, border(id)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0]?.[0];
    annexOrOccupy(w, neighbour ?? winners[0], block);
  }
}
