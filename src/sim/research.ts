import { lawSum } from './measures';
import { cityStanding } from './metros';
// Forschung: Ein Projekt zur Zeit; im Krieg geht es schneller, und es wirkt sofort auf dem Feld.
import { done, hasNukes, levelOf } from './forces';
import { formatDay } from './calendar';
import { mail } from './mail';
import { report } from './actions';
import { clamp } from './relations';
import { warOf } from './war';
import type { World } from './types';

export const PROJECTS = {
  weapons: { name: 'Neue Bewaffnung', text: 'Das Heer kämpft um 25 % stärker.', cost: 10 },
  logistics: { name: 'Logistik', text: 'Besserer Nachschub, mehr und schnellere Transporte.', cost: 8 },
  aviation: { name: 'Flugzeugbau', text: 'Luftwaffe 25 % stärker und mit größerer Reichweite.', cost: 12 },
  navy: { name: 'Flottenbau', text: 'Marine 25 % stärker.', cost: 10 },
  robotics: { name: 'Robotik', text: 'Schaltet unbemannte Verbände frei und stärkt sie.', cost: 20 },
  nuclear: { name: 'Atomprogramm', text: 'Atomwaffen als letztes Mittel. Sehr lang und teuer, braucht hohe Technik.', cost: 60 },
} as const;
export type Project = keyof typeof PROJECTS;

export const researchOf = (w: World, id: string) => (w.research[id] ??= { active: null, progress: 0, done: [] });

/** Militärprojekte veralten: Nach zehn Jahren ist die nächste Stufe möglich. */
export const RENEW = 3650;
export const nextStage = (w: World, id: string, p: Project) => (w.research[id]?.at?.[p] ?? 0) + RENEW;
export const costOf = (w: World, id: string, p: Project) => Math.round(PROJECTS[p].cost * (1 + 0.5 * levelOf(w, id, p)));

export function mayResearch(w: World, id: string, p: Project): string | null {
  if (done(w, id, p)) {
    if (p === 'nuclear') return 'Abgeschlossen.';
    if (w.day < nextStage(w, id, p)) return `Stufe ${levelOf(w, id, p)} erreicht. Nächste Stufe ab ${formatDay(nextStage(w, id, p))}.`;
  }
  if (p === 'robotics' && w.epoch === 1936) return 'Noch nicht denkbar.';
  if (p === 'nuclear' && hasNukes(w, id)) return 'Du hast bereits Atomwaffen.';
  if (p === 'nuclear' && w.nations[id].tech < 60) return 'Technik mindestens 60.';
  return null;
}

/** Punkte je Monat. */
export function pace(w: World, id: string): number {
  const n = w.nations[id];
  return (n.budget.research / 20) * (0.4 + n.tech / 80) * (warOf(w, id) ? 1.5 : 1)
    * (1 + lawSum(w, id, 'research') + cityStanding(w, id).built('uni') * 0.05 + cityStanding(w, id).role('forschung') * 0.1);
}

export function startResearch(w: World, id: string, p: Project | null) {
  const r = researchOf(w, id);
  if (p && mayResearch(w, id, p)) return;
  if (r.active !== p) { r.active = p; r.progress = 0; }
}

export function researchMonth(w: World) {
  for (const id of Object.keys(w.nations)) {
    // Der Spieler wählt selbst, alle anderen nehmen im Krieg das Nötigste.
    const own = id === w.player && !w.delegate;
    if (!own && !warOf(w, id) && !w.research[id]) continue;
    const r = researchOf(w, id);
    if (!r.active && !own) r.active = (['weapons', 'logistics', 'aviation', 'robotics', 'navy'] as Project[]).find((p) => !mayResearch(w, id, p)) ?? null;
    if (!r.active) continue;
    r.progress += pace(w, id);
    const p = r.active as Project;
    if (r.progress < costOf(w, id, p)) continue;
    (r.level ??= {})[p] = levelOf(w, id, p) + 1;
    (r.at ??= {})[p] = w.day;
    if (!r.done.includes(p)) r.done.push(p);
    r.active = null;
    r.progress = 0;
    w.nations[id].tech = clamp(w.nations[id].tech + 3, 0, 100);
    if (p === 'nuclear') {
      w.nukes.push(id);
      report(w, 'krise', `${w.nations[id].name} verfügt jetzt über Atomwaffen.`, [id]);
    }
    if (id === w.player) mail(w, 'in', 'Forschung', `${PROJECTS[p].name} abgeschlossen (Stufe ${r.level[p]})`, `${PROJECTS[p].text}${p === 'nuclear' ? '' : ' In zehn Jahren ist die nächste Stufe möglich.'} Wähle unter „Kriege“ das nächste Projekt.`);
  }
}
