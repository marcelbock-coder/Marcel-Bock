import { MODERN_OWNER } from '../sim/epoch';
import type { FeatureCollection } from 'geojson';
import { provinces } from '../sim/geo';
import { planOf } from '../sim/plan';
import { controllerOf, ownerOf, sideOf, warOf } from '../sim/war';
import type { World } from '../sim/types';
import { countries } from '../world';
import { PALETTE } from './style';

export type FxKind = 'boden' | 'luft' | 'drohne';
export interface Fx {
  battles: { key: string; from: [number, number]; to: [number, number]; color: string; kinds: FxKind[] }[];
  captures: { key: string; at: [number, number]; color: string }[];
}
export interface WarMap {
  /** Provinzen, die den Eigentümer gewechselt haben. */
  moved: Record<number, string>;
  fx: Fx;
  held: { i: number; holder: string; occupied: boolean; mine: boolean }[];
  armies: FeatureCollection;
  arrows: FeatureCollection;
}

const collection = (features: FeatureCollection['features']): FeatureCollection => ({ type: 'FeatureCollection', features });

export function warMap(w: World | null, selected: number[]): WarMap {
  if (!w) return { moved: {}, fx: { battles: [], captures: [] }, held: [], armies: collection([]), arrows: collection([]) };
  const color = (id: string) => (id === w.player ? '#e9b949' : PALETTE[((countries.get(id)?.color ?? 1) - 1) % PALETTE.length]);
  const held = [...new Set([...Object.keys(w.control), ...Object.keys(w.owner)].map(Number))].map((i) => ({
    // Die Karte färbt das Land wie den Staat, der es hält.
    i, holder: controllerOf(w, i), occupied: controllerOf(w, i) !== ownerOf(w, i),
    mine: controllerOf(w, i) !== ownerOf(w, i) && controllerOf(w, i) === w.player,
  }));

  // Armeen desselben Staates in derselben Provinz werden zu einer Marke.
  const groups = new Map<string, typeof w.armies>();
  for (const a of w.armies) {
    const k = `${a.at}:${a.nation}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(a);
  }
  const seen = new Map<number, number>();
  const armies: FeatureCollection['features'] = [];
  const arrows: FeatureCollection['features'] = [];
  for (const group of groups.values()) {
    const { at, nation } = group[0];
    const p = provinces()[at];
    const offset = seen.get(at) ?? 0;
    seen.set(at, offset + 1);
    const at_ = [p.x + offset * 0.35, p.y - offset * 0.2];
    const war = warOf(w, nation);
    const mine = w.player && war && sideOf(war, w.player);
    const tone = nation === w.player ? '#e9b949'
      : mine ? (sideOf(war!, w.player!)!.includes(nation) ? '#3b82f6' : '#dc2626')
      : war?.attackers.includes(nation) ? '#dc2626' : '#3b82f6';
    const strength = Math.round(group.reduce((s, a) => s + a.strength, 0) / group.length);
    armies.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: at_ },
      properties: {
        ids: JSON.stringify(group.map((a) => a.id)), nation, label: String(group.length), strength, color: tone,
        selected: group.some((a) => selected.includes(a.id)) ? 1 : 0, fighting: group.some((a) => a.fighting) ? 1 : 0,
      },
    });
    const targets = new Set(group.flatMap((a) => (a.path.length ? [a.path.at(-1)!] : [])));
    for (const t of targets) {
      const q = provinces()[t];
      arrows.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [at_, [q.x, q.y]] }, properties: { color: tone } });
    }
  }
  const point = (i: number): [number, number] => [provinces()[i].x, provinces()[i].y];
  // Wer Luft- oder Drohnenkrieg befiehlt, sieht ihn; sonst richtet sich die Darstellung nach dem Stand der Technik.
  // Je Frontabschnitt eine Animation: die neueste.
  const latest = [...new Map(w.battles.map((b) => [[b.from, b.to].sort().join('-'), b])).values()].slice(-24);
  const battles = latest.flatMap((b) => {
    const war = w.wars.find((x) => x.id === b.war);
    if (!war) return [];
    const op = planOf(war, b.nation).op;
    const n = w.nations[b.nation];
    const kinds: FxKind[] = ['boden'];
    if (op === 'air' || n.military >= 1000) kinds.push('luft');
    if (w.epoch !== 1936 && (op === 'drones' || n.military >= 200)) kinds.push('drohne');
    return [{ key: `${b.from}-${b.to}`, from: point(b.from), to: point(b.to), color: color(b.nation), kinds }];
  });
  const captures = w.captures.map((c) => ({ key: `${c.p}-${c.nation}-${c.day}`, at: point(c.p), color: color(c.nation) }));
  // Gegenüber der heutigen Karte hat jede Region einen neuen Besitzer, die 1936 jemand anderem gehörte.
  const moved: Record<number, string> = {};
  provinces().forEach((_, i) => {
    const owner = ownerOf(w, i);
    if (owner !== MODERN_OWNER[i]) moved[i] = owner;
  });
  const listed = new Set(held.map((h) => h.i));
  for (const i of Object.keys(moved).map(Number)) if (!listed.has(i)) held.push({ i, holder: controllerOf(w, i), occupied: false, mine: false });
  return { moved, fx: { battles, captures }, held, armies: collection(armies), arrows: collection(arrows) };
}
