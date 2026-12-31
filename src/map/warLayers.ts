import type { FeatureCollection } from 'geojson';
import { provinces } from '../sim/geo';
import { controllerOf, ownerOf, sideOf, warOf } from '../sim/war';
import type { World } from '../sim/types';
import { countries } from '../world';
import { PALETTE } from './style';

export interface WarMap {
  held: { i: number; color: string; occupied: boolean }[];
  armies: FeatureCollection;
  arrows: FeatureCollection;
}

const collection = (features: FeatureCollection['features']): FeatureCollection => ({ type: 'FeatureCollection', features });

export function warMap(w: World | null, selected: number[]): WarMap {
  if (!w) return { held: [], armies: collection([]), arrows: collection([]) };
  const color = (id: string) => (id === w.player ? '#e9b949' : PALETTE[((countries.get(id)?.color ?? 1) - 1) % PALETTE.length]);
  const held = [...new Set([...Object.keys(w.control), ...Object.keys(w.owner)].map(Number))].map((i) => ({
    i, color: color(controllerOf(w, i)), occupied: controllerOf(w, i) !== ownerOf(w, i),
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
  return { held, armies: collection(armies), arrows: collection(arrows) };
}
