import { MODERN_OWNER } from '../sim/epoch';
import type { FeatureCollection } from 'geojson';
import { provinces } from '../sim/geo';
import { unitImage } from './units';
import { planOf } from '../sim/plan';
import { controllerOf, foesOf, friendsOf, ownerOf, warBetween, warOf } from '../sim/war';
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
  /** Besatzungszonen im Frieden: Region -> Besatzer. */
  zones: Record<number, string>;
  fx: Fx;
  held: { i: number; holder: string; occupied: boolean; mine: boolean; dead?: boolean }[];
  /** Sperrzonen. */
  dead: number[];
  armies: FeatureCollection;
  arrows: FeatureCollection;
}

const collection = (features: FeatureCollection['features']): FeatureCollection => ({ type: 'FeatureCollection', features });

export function warMap(w: World | null, selected: number[]): WarMap {
  if (!w) return { moved: {}, dead: [], zones: {}, fx: { battles: [], captures: [] }, held: [], armies: collection([]), arrows: collection([]) };
  const color = (id: string) => (id === w.player ? '#e9b949' : PALETTE[((countries.get(id)?.color ?? 1) - 1) % PALETTE.length]);
  // Was außerhalb eines Krieges unter fremder Verwaltung steht, ist Besatzungszone.
  const zones: Record<number, string> = {};
  const held = [...new Set([...Object.keys(w.control), ...Object.keys(w.owner)].map(Number))].map((i) => {
    const holder = controllerOf(w, i);
    const foreign = holder !== ownerOf(w, i);
    const fought = foreign && !!warBetween(w, holder, ownerOf(w, i));
    if (foreign && !fought) zones[i] = holder;
    // Die Karte färbt das Land wie den Staat, der es hält; Gelb nur für frische Eroberungen im Krieg.
    return { i, holder, occupied: fought, mine: fought && holder === w.player };
  });

  // Je Ort höchstens eine Marke pro Seite: eigene, verbündete, gegnerische, übrige.
  const friends = w.player ? friendsOf(w, w.player) : [];
  const foes = w.player ? foesOf(w, w.player) : [];
  const toneOf = (nation: string) => {
    const war = warOf(w, nation);
    return nation === w.player ? '#c89b2c'
      : friends.includes(nation) && war ? '#2f6db5' : foes.includes(nation) ? '#b3362c'
      : war?.attackers.includes(nation) ? '#b3362c' : war ? '#2f6db5' : '#5d6650';
  };
  const groups = new Map<string, typeof w.armies>();
  for (const a of w.armies) {
    const k = `${a.at}:${toneOf(a.nation)}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(a);
  }
  const seen = new Map<number, number>();
  const armies: FeatureCollection['features'] = [];
  const arrows: FeatureCollection['features'] = [];
  for (const group of groups.values()) {
    const { at, nation } = group[0];
    const p = provinces()[at];
    const slot = seen.get(at) ?? 0;
    seen.set(at, slot + 1);
    const tone = toneOf(nation);
    // Das Zeichen zeigt die häufigste Gattung.
    const count = (kind: string) => group.filter((a) => a.kind === kind).length;
    const kind = (['land', 'robot', 'air', 'sea'] as const).reduce((best, k) => (count(k) > count(best) ? k : best), group[0].kind);
    const strength = Math.round(group.reduce((s, a) => s + a.strength, 0) / group.length);
    // Weitere Seiten am selben Ort stehen dicht daneben.
    const shift = [0, 1, -1, 2][slot % 4];
    armies.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.x, p.y] },
      properties: {
        ids: JSON.stringify(group.map((a) => a.id)), nation, icon: unitImage(kind, tone), label: group.length > 1 ? String(group.length) : '', strength,
        offset: [shift * 38, 0], textOffset: [shift * 1.15 + 0.75, -0.45],
        selected: group.some((a) => selected.includes(a.id)) ? 1 : 0, fighting: group.some((a) => a.fighting) ? 1 : 0,
      },
    });
    const targets = new Set(group.flatMap((a) => (a.sea && a.path.length ? [] : a.strike !== undefined ? [a.strike] : a.path.length ? [a.path.at(-1)!] : [])));
    for (const line of new Map(group.filter((a) => a.sea && a.path.length).map((a) => [a.path.at(-1)!, a.sea!])).values()) {
      arrows.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: line }, properties: { color: tone } });
    }
    for (const t of targets) {
      const q = provinces()[t];
      arrows.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [[p.x, p.y], [q.x, q.y]] }, properties: { color: tone } });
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
  const dead = Object.keys(w.dead).map(Number);
  for (const i of dead) {
    delete zones[i];
    const grey = { i, holder: '', occupied: false, mine: false, dead: true };
    const at = held.findIndex((h) => h.i === i);
    if (at >= 0) held[at] = grey; else held.push(grey);
  }
  return { moved, dead, zones, fx: { battles, captures }, held, armies: collection(armies), arrows: collection(arrows) };
}
