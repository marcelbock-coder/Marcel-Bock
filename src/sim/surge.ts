// Sondermethoden: sehr wirksam, aber nur kurz. Danach dauert es, bis sie wieder möglich sind.
import { done } from './forces';
import { report } from './actions';
import { provinces } from './geo';
import { mail } from './mail';
import { random } from './rng';
import { clamp } from './relations';
import { controllerOf, foesOf, loseStrength, staging, warsOf } from './war';
import type { World } from './types';

export const SURGES = {
  blitz: { name: 'Blitzoffensive', text: 'Angriffe um 70 % stärker, Märsche doppelt so schnell.', days: 20, cool: 300, cost: 0.004 },
  wall: { name: 'Eiserner Wall', text: 'Abwehr um 80 % stärker.', days: 30, cool: 300, cost: 0.003 },
  bombard: { name: 'Luftschlagwelle', text: 'Trifft täglich alle gegnerischen Verbände an der Front. Braucht eine Luftwaffe.', days: 8, cool: 240, cost: 0.006 },
  swarm: { name: 'Drohnenschwarm', text: 'Sehr schwere Verluste für den Gegner an der Front. Braucht Technik 45.', days: 6, cool: 365, cost: 0.008 },
  blackout: { name: 'Cyber-Blackout', text: 'Die gegnerische Abwehr fällt um 40 %. Braucht Technik 50.', days: 12, cool: 365, cost: 0.005 },
  levy: { name: 'Totale Mobilmachung', text: 'Alle eigenen Verbände kämpfen um 35 % stärker. Kostet Stabilität.', days: 45, cool: 540, cost: 0.005 },
} as const;
export type Surge = keyof typeof SURGES;

export const surgeOf = (w: World, id: string): Surge | null => (w.surges.find((s) => s.nation === id && s.until > w.day)?.kind as Surge) ?? null;
export const attackFactor = (w: World, id: string) => ({ blitz: 1.7, levy: 1.35 } as Record<string, number>)[surgeOf(w, id) ?? ''] ?? 1;
export const defenceFactor = (w: World, id: string) => ({ wall: 1.8, levy: 1.35 } as Record<string, number>)[surgeOf(w, id) ?? ''] ?? 1;

export function maySurge(w: World, id: string, kind: Surge): string | null {
  if (!foesOf(w, id).length) return 'Nur im Krieg.';
  if (w.epoch === 1936 && (kind === 'swarm' || kind === 'blackout')) return 'Noch nicht erfunden.';
  if (surgeOf(w, id)) return 'Eine Sondermethode läuft bereits.';
  const left = (w.treaties[`surge|${id}|${kind}`] ?? -9999) + SURGES[kind].cool - w.day;
  if (left > 0) return `Erst in ${Math.ceil(left / 30)} Monaten wieder.`;
  const tech = w.nations[id].tech;
  if (kind === 'bombard' && !w.armies.some((a) => a.nation === id && a.kind === 'air')) return 'Dafür brauchst du eine Luftwaffe.';
  if (kind === 'swarm' && tech < 45 && !done(w, id, 'robotics')) return 'Technik mindestens 45.';
  if (kind === 'blackout' && tech < 50) return 'Technik mindestens 50.';
  return null;
}

export function startSurge(w: World, id: string, kind: Surge): boolean {
  if (maySurge(w, id, kind)) return false;
  const n = w.nations[id];
  n.treasury -= n.gdp * SURGES[kind].cost;
  if (kind === 'levy') n.stability = clamp(n.stability - 8, 0, 100);
  w.surges.push({ nation: id, kind, until: w.day + SURGES[kind].days });
  w.treaties[`surge|${id}|${kind}`] = w.day;
  if (w.player === id || foesOf(w, id).includes(w.player ?? '')) report(w, 'krieg', `${n.name} beginnt: ${SURGES[kind].name}.`, [id]);
  return true;
}

/** Täglich: Schläge aus der Ferne, Ablauf der Fristen. */
export function surgeDay(w: World) {
  for (const s of w.surges) {
    if (s.until <= w.day) {
      if (s.nation === w.player) mail(w, 'in', 'Verteidigung', `${SURGES[s.kind as Surge].name} beendet`, 'Die Sondermethode ist ausgelaufen.');
      continue;
    }
    const damage = s.kind === 'swarm' ? 5 : s.kind === 'bombard' ? 3.5 : 0;
    if (!damage) continue;
    const foes = foesOf(w, s.nation);
    const reach = new Set(staging(w, s.nation).flatMap((p) => provinces()[p].n.filter((q) => foes.includes(controllerOf(w, q)))));
    for (const a of [...w.armies]) if (reach.has(a.at) && foes.includes(a.nation)) loseStrength(w, warsOf(w, a.nation)[0], a, damage);
  }
  w.surges = w.surges.filter((s) => s.until > w.day && foesOf(w, s.nation).length);
}

/** Monatlich: Auch andere greifen im Krieg zu solchen Mitteln. */
export function surgeMonth(w: World) {
  for (const id of Object.keys(w.nations)) {
    if ((id === w.player && !w.delegate) || !foesOf(w, id).length || random(w) > 0.04) continue;
    const kinds = (Object.keys(SURGES) as Surge[]).filter((k) => !maySurge(w, id, k));
    if (kinds.length) startSurge(w, id, kinds[Math.floor(random(w) * kinds.length)]);
  }
}
