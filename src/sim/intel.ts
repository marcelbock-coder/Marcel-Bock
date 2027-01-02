import { breach } from './blocs';
// Geheimdienste: aufklären, stehlen, sabotieren, beeinflussen, abwehren. Alle Vorgänge sind erfunden und bewusst abstrakt.
import { epoch } from './epoch';
import { SERVICES_1936 } from '../data/epoch1936';
import { SERVICES } from '../data/services2026';
import { report } from './actions';
import { LEVELS } from './levels';
import { random } from './rng';
import { clamp, partners, peek, shift } from './relations';
import type { Nation, World } from './types';

export const OPS = {
  recon: { name: 'Aufklären', text: 'Ein Jahr Einblick in Kasse, Truppen und Absichten.', cost: 0.0005, base: 70 },
  steal: { name: 'Technik ausspähen', text: 'Deine Technik steigt, wenn das Ziel weiter ist.', cost: 0.001, base: 50 },
  cyber: { name: 'Cybersabotage', text: 'Schadet Wirtschaft und Streitkräften des Ziels.', cost: 0.0015, base: 40 },
  influence: { name: 'Einflusskampagne', text: 'Senkt die Stabilität des Ziels.', cost: 0.0015, base: 40 },
} as const;
export type Op = keyof typeof OPS;

export const serviceName = (id: string) => (epoch() === 1936 ? SERVICES_1936 : SERVICES)[id] ?? 'Staatlicher Nachrichtendienst';

/** 5 bis 99: Größe und Technik des Staates, dazu der eigene Ausbau. */
export const skill = (n: Nation) => Math.round(clamp(Math.log10(n.gdp) * 12 - 40 + n.tech * 0.35 + n.agency, 5, 99));

export const opCost = (w: World, from: string, op: Op) => w.nations[from].gdp * OPS[op].cost;
export const agencyCost = (n: Nation) => n.gdp * 0.003;

/** Erfolgschance in Prozent und Risiko, erwischt zu werden. */
export function odds(w: World, from: string, to: string, op: Op) {
  const edge = skill(w.nations[from]) - skill(w.nations[to]);
  return { success: Math.round(clamp(OPS[op].base + edge * 0.7, 5, 92)), exposed: Math.round(clamp(30 - edge * 0.5, 5, 75)) };
}

/** Weiß der Spieler Genaues über diesen Staat? */
export const known = (w: World, id: string) =>
  !w.player || id === w.player || peek(w, w.player, id).pact || (w.intel[id] ?? -1) > w.day;

export function operate(w: World, from: string, to: string, op: Op): boolean {
  const a = w.nations[from];
  const b = w.nations[to];
  if (!a || !b || from === to || w.day < a.spyReady) return false;
  a.treasury -= opCost(w, from, op);
  // Nach einem Einsatz braucht der Dienst zwei Monate.
  a.spyReady = w.day + 60;
  const chances = odds(w, from, to, op);
  const success = random(w) * 100 < chances.success;
  const exposed = random(w) * 100 < chances.exposed;
  const mine = from === w.player;
  let result = 'Der Einsatz ist gescheitert.';
  if (success) {
    if (op === 'recon') {
      if (mine) w.intel[to] = w.day + 365;
      result = `Der Lagebericht über ${b.name} liegt vor.`;
    } else if (op === 'steal') {
      const gain = clamp((b.tech - a.tech) * 0.15, 0, 5);
      a.tech = clamp(a.tech + gain, 0, 100);
      result = gain > 0 ? 'Wertvolle Pläne erbeutet.' : 'Nichts, was wir nicht schon wissen.';
    } else if (op === 'cyber') {
      b.shock = { growth: -2, until: w.day + 180 };
      b.military *= 0.95;
      result = `Netze in ${b.name} sind lahmgelegt.`;
    } else {
      b.stability = clamp(b.stability - 9, 0, 100);
      result = `In ${b.name} wächst der Unmut.`;
    }
  }
  if (mine) report(w, 'geheim', `${OPS[op].name} gegen ${b.name}: ${result}`, [from, to]);
  if (exposed) {
    if (op !== 'recon') breach(w, from, to, 'Agenten gegen ein Mitglied enttarnt');
    shift(w, from, to, op === 'recon' ? -8 : -20);
    a.prestige = clamp(a.prestige - 3, 0, 100);
    if (from === w.player || to === w.player) report(w, 'geheim', `Agenten aus ${a.name} in ${b.name} enttarnt. Das Verhältnis leidet.`, [from, to]);
    else if (a.gdp > 1e6 && b.gdp > 1e6) report(w, 'geheim', `Spionageaffäre zwischen ${a.name} und ${b.name}.`, [from, to]);
  } else if (success && to === w.player && op !== 'recon') {
    const unknown = op === 'steal' ? 'Forschungsdaten sind abgeflossen. Die Täter sind unbekannt.'
      : op !== 'cyber' ? 'Eine gesteuerte Kampagne heizt die Stimmung an.'
      : w.epoch === 1936 ? 'Sabotage legt Fabriken lahm. Die Täter sind unbekannt.' : 'Ein Cyberangriff legt Netze lahm. Die Täter sind unbekannt.';
    report(w, 'geheim', unknown, [to]);
  }
  return success;
}

export function buildAgency(w: World, id: string): boolean {
  const n = w.nations[id];
  if (n.agency >= 30 || n.treasury < 0) return false;
  n.treasury -= agencyCost(n);
  n.agency += 5;
  return true;
}

/** Monatlich setzen die KI-Staaten ihre Dienste gegen Rivalen ein. */
export function intelMonth(w: World) {
  for (const n of Object.values(w.nations)) {
    if (n.id === w.player || n.gdp < 2e5 || w.day < n.spyReady || random(w) > 0.03 + n.traits.aggression * 0.05) continue;
    const rivals = partners(w, n.id).filter(([id, r]) => r.value < -50 && w.nations[id].gdp > 5e4).map(([id]) => id);
    // Den Spieler trifft es je nach Stufe seltener oder öfter.
    const open = rivals.filter((id) => id !== w.player || (w.level !== 'rekrut' && random(w) < 0.4 + LEVELS[w.level].attack * 0.2));
    const target = open[Math.floor(random(w) * open.length)];
    if (!target) continue;
    const ops: Op[] = ['steal', 'cyber', 'influence'];
    operate(w, n.id, target, ops[Math.floor(random(w) * ops.length)]);
  }
}
