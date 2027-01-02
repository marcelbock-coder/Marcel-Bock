// Truppengattungen: wer was kann, was es kostet und woraus eine Streitmacht besteht.
import { capitalOf, coreOf, provinces } from './geo';
import { clamp } from './relations';
import type { Army, World } from './types';

export const KINDS = {
  land: { name: 'Heer', text: 'Nimmt Land ein und hält es. Über weite Strecken nur per Schiff oder Flug.', cost: 0.001, men: 7000 },
  sea: { name: 'Marine', text: 'Fährt von Küste zu Küste, unterstützt Gefechte an der Küste und schützt Transporte.', cost: 0.0025, men: 3000 },
  air: { name: 'Luftwaffe', text: 'Verlegt schnell, greift Ziele in Reichweite an und unterstützt das Heer. Erobert nichts.', cost: 0.0025, men: 1000 },
  robot: { name: 'Robotik', text: 'Unbemannte Verbände: braucht kaum Menschen, wird durch Forschung stark. Teuer.', cost: 0.005, men: 500 },
} as const;
export type Kind = keyof typeof KINDS;

export const hasNukes = (w: World, id: string) =>
  (w.epoch === 2026 && ['USA', 'RUS', 'CHN', 'GBR', 'FRA', 'IND', 'PAK', 'PRK', 'ISR'].includes(id)) || w.nukes.includes(id);

export const done = (w: World, id: string, project: string) => w.research[id]?.done.includes(project) ?? false;
/** Erreichte Stufe eines Projekts; alte Spielstände kennen nur erledigt oder nicht. */
export const levelOf = (w: World, id: string, project: string) => w.research[id]?.level?.[project] ?? (done(w, id, project) ? 1 : 0);
const coastal = (id: string) => coreOf(id).some((p) => provinces()[p].c);
export const armyCount = (military: number) => clamp(Math.round(Math.sqrt(military) / 7), 1, 20);

/** Aus wie vielen Verbänden je Gattung die Streitmacht eines Staates besteht. */
export function composition(w: World, id: string, total = armyCount(w.nations[id].military)): Record<Kind, number> {
  const n = w.nations[id];
  const big = n.military >= (w.epoch === 1936 ? 60 : 100);
  const robots = w.epoch === 2026 && (done(w, id, 'robotics') || (n.military >= 1000 && n.tech >= 60));
  const robot = robots ? Math.max(1, Math.floor(total * 0.1)) : 0;
  return {
    land: Math.max(1, total - robot),
    air: big ? Math.max(1, Math.round(total * 0.15)) : 0,
    sea: big && coastal(id) ? Math.max(1, Math.round(total * 0.12)) : 0,
    robot,
  };
}

/** Kampfwert. Forschung zählt im Krieg viel: Technik und abgeschlossene Projekte. */
export function power(w: World, a: Army): number {
  const tech = w.nations[a.nation].tech;
  const base = a.kind === 'robot' ? 0.5 + tech / 40 : 0.6 + tech / 70;
  const project = { land: 'weapons', sea: 'navy', air: 'aviation', robot: 'robotics' }[a.kind];
  return (a.strength / 100) * base * a.supply * (1 + 0.25 * levelOf(w, a.nation, project));
}

export const marches = (a: Army) => a.kind === 'land' || a.kind === 'robot';

/** Darf dieser Staat hier einen Verband dieser Gattung aufstellen? */
export function mayRaise(w: World, id: string, kind: Kind, at: number): string | null {
  const n = w.nations[id];
  if (!n) return 'Unbekannter Staat.';
  if ((w.control[at] ?? w.owner[at] ?? provinces()[at].owner) !== id) return 'Nur auf eigenem Gebiet.';
  if (kind === 'sea' && !provinces()[at].c) return 'Die Marine braucht eine Küste.';
  if (kind === 'robot' && (w.epoch === 1936 || !composition(w, id).robot)) return 'Erst Robotik erforschen.';
  if (w.armies.filter((a) => a.nation === id).length >= armyCount(n.military) * 2 + 4) return 'Mehr Verbände kann dein Militär nicht führen.';
  if (n.manpower < KINDS[kind].men) return 'Nicht genug Wehrfähige.';
  return null;
}
export const raiseCost = (w: World, id: string, kind: Kind) => w.nations[id].gdp * KINDS[kind].cost;
export const homeBase = (w: World, id: string, kind: Kind): number | undefined => {
  const home = capitalOf(id);
  if (kind !== 'sea' && home !== undefined && (w.control[home] ?? w.owner[home] ?? provinces()[home].owner) === id) return home;
  return coreOf(id).find((p) => (kind !== 'sea' || provinces()[p].c) && (w.control[p] ?? w.owner[p] ?? provinces()[p].owner) === id);
};
