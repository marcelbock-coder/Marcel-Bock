// Kriegsrat: Operationen, Schwerpunkt und Eingriffe an einzelnen Frontabschnitten.
import { provinces } from './geo';
import type { War, World } from './types';

export const OPERATIONS = {
  standard: { name: 'Ausgewogen', text: 'Keine Besonderheit, keine Zusatzkosten.', attack: 1, defence: 1, losses: 1, cost: 0 },
  offensive: { name: 'Offensive', text: 'Härtere Angriffe, auch bei knapper Überlegenheit. Höhere eigene Verluste.', attack: 1.25, defence: 1, losses: 1.15, cost: 0 },
  defence: { name: 'Verteidigung', text: 'Stellungen halten: viel stärker in der Abwehr, kaum Angriffe.', attack: 1, defence: 1.35, losses: 0.85, cost: 0 },
  encircle: { name: 'Umfassung', text: 'Die Generäle greifen dort an, wo sie den Gegner von mehreren Seiten fassen.', attack: 1.1, defence: 1, losses: 1, cost: 0 },
  air: { name: 'Luftüberlegenheit', text: 'Stärker in Angriff und Abwehr. Teuer.', attack: 1.15, defence: 1.15, losses: 1, cost: 0.004 },
  drones: { name: 'Drohnenkrieg', text: 'Zermürbt feindliche Armeen entlang der Front, auch ohne Angriff.', attack: 1, defence: 1, losses: 1, cost: 0.0015 },
} as const;
export type Operation = keyof typeof OPERATIONS;
/** Wirkung auf die Kämpfe der eigenen Seite, als Faktoren; cost ist der Anteil am BIP im Monat. */
export interface Effect { name: string; attack: number; defence: number; losses: number; cost: number }
export interface Plan { op: Operation; focus?: number; doctrine?: string; effect?: Effect }

/** Der Plan gilt für die ganze Seite, die der Staat anführt oder unterstützt. */
export function planOf(war: War, id: string): Plan {
  const lead = war.attackers.includes(id) ? war.attackers[0] : war.defenders[0];
  return war.plan?.[lead] ?? { op: 'standard' };
}
/** Operation und gewählte Kampfweise zusammen. */
export function operationOf(war: War, id: string): Effect {
  const { op, effect: e } = planOf(war, id);
  const o = OPERATIONS[op];
  return e ? { name: o.name, attack: o.attack * e.attack, defence: o.defence * e.defence, losses: o.losses * e.losses, cost: o.cost + e.cost } : o;
}

/** Umkämpfte Abschnitte mit Beteiligung dieses Staates, je Zielprovinz einer. */
export function sectors(w: World, war: War, id: string) {
  const side = war.attackers.includes(id) ? war.attackers : war.defenders;
  const seen = new Map<number, { at: number; name: string; attacking: boolean }>();
  // Nur der jüngste Stand je Abschnitt, das eigene Angreifen zuerst.
  for (const b of [...w.battles].sort((x, y) => x.day - y.day)) {
    if (b.war !== war.id || (!side.includes(b.nation) && !w.armies.some((a) => a.nation === id && a.at === b.to))) continue;
    seen.set(b.to, { at: b.to, name: provinces()[b.to].name, attacking: side.includes(b.nation) });
  }
  return [...seen.values()].slice(0, 6);
}
