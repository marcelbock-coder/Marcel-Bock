// Keile in Bündnissen: Ein Mitglied entfremden, bis es im Bündnisfall fernbleibt oder austritt.
// Alles bewusst abstrakt; die Zahlen sind erfunden.
import { report } from './actions';
import { blocsOf, leave } from './blocs';
import { skill } from './intel';
import { mail } from './mail';
import { random } from './rng';
import { clamp, peek, shift } from './relations';
import type { World } from './types';

export const WEDGES = {
  offer: { name: 'Sonderangebot', text: 'Günstige Verträge nur für dieses Land. Offen und legal, aber teuer.', cost: 0.003, gain: 14 },
  quarrel: { name: 'Streit anheizen', text: 'Nutzt bestehende Spannungen mit den Partnern aus. Wirkt stark, wo es schon kriselt.', cost: 0.001, gain: 10 },
  rumours: { name: 'Misstrauen säen', text: 'Verdeckte Kampagne. Wirkt stark; fliegt sie auf, rückt das Bündnis zusammen.', cost: 0.0015, gain: 24 },
} as const;
export type Wedge = keyof typeof WEDGES;
export const STAYS_OUT = 50;
export const MAY_LEAVE = 85;
const WAIT = 60;

const key = (bloc: string, id: string) => `${bloc}|${id}`;
export const wedgeOf = (w: World, bloc: string, id: string) => w.wedges[key(bloc, id)] ?? 0;

/** Bündnisse, in denen dieser Staat ist und der Spieler nicht. */
export const targetsIn = (w: World, me: string, id: string) => blocsOf(w, id).filter((a) => !w.blocs[a.id].includes(me) && w.blocs[a.id].length > 1);

/** Schlechtestes Verhältnis zu einem Partner: dort lässt sich Streit anheizen. */
export function sorePoint(w: World, bloc: string, id: string) {
  return w.blocs[bloc].filter((m) => m !== id && w.nations[m]).map((m) => ({ id: m, value: peek(w, id, m).value })).sort((a, b) => a.value - b.value)[0];
}

export function wedgeOdds(w: World, me: string, bloc: string, id: string, how: Wedge) {
  const edge = skill(w.nations[me]) - skill(w.nations[id]);
  const success = how === 'offer' ? 45 + peek(w, me, id).value * 0.5 : how === 'quarrel' ? 75 - (sorePoint(w, bloc, id)?.value ?? 50) * 0.6 : 50 + edge * 0.6;
  const exposed = how === 'offer' ? 0 : how === 'quarrel' ? 15 - edge * 0.2 : 30 - edge * 0.5;
  return { success: Math.round(clamp(success, 5, 92)), exposed: how === 'offer' ? 0 : Math.round(clamp(exposed, 5, 75)) };
}

export const wedgeWait = (w: World, id: string) => Math.max(0, (w.treaties[`wedge|${id}`] ?? -999) + WAIT - w.day);

export function drive(w: World, me: string, bloc: string, id: string, how: Wedge): boolean {
  if (wedgeWait(w, id) > 0 || !targetsIn(w, me, id).some((a) => a.id === bloc) || peek(w, me, id).war) return false;
  const a = w.nations[me];
  const b = w.nations[id];
  const title = blocsOf(w, id).find((x) => x.id === bloc)!.name;
  w.treaties[`wedge|${id}`] = w.day;
  a.treasury -= a.gdp * WEDGES[how].cost;
  const odds = wedgeOdds(w, me, bloc, id, how);
  const success = random(w) * 100 < odds.success;
  const exposed = random(w) * 100 < odds.exposed;
  const sore = sorePoint(w, bloc, id);
  if (success) {
    w.wedges[key(bloc, id)] = clamp(wedgeOf(w, bloc, id) + WEDGES[how].gain + (how === 'quarrel' && sore && sore.value < 20 ? 15 : 0), 0, 100);
    if (how === 'offer') shift(w, me, id, 10);
    if (how === 'quarrel' && sore) shift(w, id, sore.id, -12);
  }
  if (exposed) {
    w.wedges[key(bloc, id)] = clamp(wedgeOf(w, bloc, id) - 30, 0, 100);
    for (const m of w.blocs[bloc]) if (w.nations[m]) shift(w, me, m, -15);
    a.prestige = clamp(a.prestige - 5, 0, 100);
    report(w, 'geheim', `${a.name} wollte ${b.name} und das Bündnis „${title}“ entzweien. Das Bündnis rückt zusammen.`, [me, id]);
  }
  const level = Math.round(wedgeOf(w, bloc, id));
  mail(w, 'in', 'Geheimdienst', `${WEDGES[how].name}: ${b.name}`, `${exposed ? 'Wir sind aufgeflogen. ' : success ? 'Es wirkt. ' : 'Ohne Erfolg. '}Abstand von ${b.name} zum Bündnis „${title}“: ${level} %.${level >= STAYS_OUT ? ' Im Bündnisfall bliebe das Land wohl draußen.' : ''}`);
  return success;
}

/** Zerstrittene Mitglieder entfernen sich oder finden wieder zueinander. */
export function wedgeMonth(w: World) {
  for (const k of Object.keys(w.wedges)) {
    const [bloc, id] = k.split('|');
    if (!w.nations[id] || !w.blocs[bloc]?.includes(id)) { delete w.wedges[k]; continue; }
    if (w.wedges[k] >= MAY_LEAVE && id !== w.player && random(w) < 0.15) {
      leave(w, id, bloc);
      delete w.wedges[k];
      continue;
    }
    w.wedges[k] -= 1;
    if (w.wedges[k] <= 0) delete w.wedges[k];
  }
}
