// Lagebild vor dem Krieg: Siegchance, Wege sie zu erhöhen, Stimmen der Verbündeten und Feldzugsplan.
// Alle Prozentzahlen sind Schätzungen des Spiels aus Truppenstärke, Technik, Entfernung und Bündnissen.
import { armyCount, done, hasNukes } from './forces';
import { pledgeChance, supporters } from './diplomacy';
import { capitalOf, km, provinces } from './geo';
import { clamp, partners, peek } from './relations';
import { callUp, capital, controllerOf, defendersOf, ownerOf, warsOf } from './war';
import type { World } from './types';

/** Kampfwert eines Staates in Verbänden. */
function weight(w: World, id: string): number {
  const n = w.nations[id];
  // Wer mehr Verbände aufgestellt hat, als sein Militär sonst ausrückt, ist entsprechend stärker.
  const standing = w.armies.filter((a) => a.nation === id && !a.garrison).length;
  return Math.max(armyCount(n.military), standing) * (0.6 + n.tech / 70) * (done(w, id, 'weapons') ? 1.2 : 1) * (0.6 + n.stability / 150) / (1 + warsOf(w, id).length * 0.5);
}
/** Weit entfernte Helfer wirken nur zum Teil. */
function near(w: World, id: string, at: number | undefined): number {
  const home = capital(w, id);
  if (home === undefined || at === undefined) return 0.7;
  const d = km(home, at);
  return d < 1500 ? 1 : d < 4000 ? 0.7 : 0.45;
}

export function odds(w: World, me: string, target: string, extra: string[] = [], without: string[] = []): number {
  const at = capital(w, target);
  const call = callUp(w, me, target);
  const attackers = [...new Set([me, ...call.join, ...(w.pledges[`${me}>${target}`] ?? []), ...extra])];
  const defenders = defendersOf(w, me, target).filter((id) => !without.includes(id) && !attackers.includes(id));
  const sum = (ids: string[]) => ids.filter((id) => w.nations[id]).reduce((s, id) => s + weight(w, id) * near(w, id, at), 0);
  const a = sum(attackers) * (hasNukes(w, target) && !hasNukes(w, me) ? 0.7 : 1);
  const d = sum(defenders) * 1.3;
  // Gegen eine Atommacht gibt es keinen sicheren Sieg.
  const most = defenders.some((id) => hasNukes(w, id)) ? 55 : 95;
  return Math.round(clamp((100 * a * a) / (a * a + d * d + 0.01), 3, most));
}

export interface Tip { text: string; gain: number }
/** Was die Chance hebt, die größten Gewinne zuerst. */
export function improvements(w: World, me: string, target: string): Tip[] {
  const base = odds(w, me, target);
  const pledged = w.pledges[`${me}>${target}`] ?? [];
  const tips: Tip[] = supporters(w, me, target)
    .filter((id) => !pledged.includes(id))
    .map((id) => ({ text: `${w.nations[id].name} um Unterstützung bitten (Zusage zu ${pledgeChance(w, me, id, target)} %)`, gain: odds(w, me, target, [id]) - base }))
    .sort((x, y) => y.gain - x.gain).slice(0, 3);
  const mine = w.nations[me];
  const with_ = (change: Partial<typeof mine>) => odds({ ...w, nations: { ...w.nations, [me]: { ...mine, ...change } } }, me, target) - base;
  tips.push({ text: 'Verteidigungsetat erhöhen und einige Jahre rüsten', gain: with_({ military: mine.military * 1.6 }) });
  tips.push({ text: 'Forschen: Technik und Bewaffnung verbessern', gain: with_({ tech: Math.min(100, mine.tech + 12) }) });
  if (mine.stability < 60) tips.push({ text: 'Erst das Land beruhigen (Stabilität erhöhen)', gain: with_({ stability: 70 }) });
  return tips.filter((t) => t.gain > 0).sort((x, y) => y.gain - x.gain);
}

/** Was die Verbündeten vorher dazu sagen. */
export function voices(w: World, me: string, target: string): { from: string; text: string }[] {
  const chance = odds(w, me, target);
  const call = callUp(w, me, target);
  const friends = partners(w, me).filter(([id, r]) => r.pact && w.nations[id] && id !== target)
    .sort((a, b) => w.nations[b[0]].military - w.nations[a[0]].military).slice(0, 4);
  return friends.map(([id]) => {
    const out = call.exempt.find((x) => x.id === id);
    if (out) return { from: id, text: `Wir nehmen nicht teil: ${out.why}.` };
    const angry = peek(w, id, target).value > 30;
    const text = angry ? 'Wir haben gute Beziehungen zu dieser Regierung. Bitte überlegt es euch.'
      : chance >= 70 ? 'Die Lage ist günstig. Wenn ihr handelt, dann jetzt und schnell.'
        : chance >= 45 ? 'Machbar, aber nicht sicher. Holt erst weitere Partner dazu.'
          : 'Davon raten wir ab. So verlieren wir eher, als dass wir gewinnen.';
    return { from: id, text };
  });
}

export const REGIONS = {
  europa: { name: 'Europa', box: [-25, 34, 40, 72] },
  nahost: { name: 'Naher Osten', box: [34, 12, 63, 42] },
  afrika: { name: 'Afrika', box: [-19, -36, 34, 34] },
  asien: { name: 'Asien', box: [60, -11, 150, 55] },
  nordamerika: { name: 'Nordamerika', box: [-170, 7, -52, 72] },
  suedamerika: { name: 'Südamerika', box: [-82, -56, -34, 12] },
} as const;
export type Region = keyof typeof REGIONS;

/** Nachbarstaaten nach der aktuellen Lage auf der Karte. */
function borders(w: World): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  provinces().forEach((p, i) => {
    for (const q of p.n) {
      const a = ownerOf(w, i), b = ownerOf(w, q);
      if (a !== b) (out.get(a) ?? out.set(a, new Set()).get(a)!).add(b);
    }
  });
  return out;
}

export interface Step { target: string; chance: number; how: string; warn: string }
export function campaign(w: World, me: string, region: Region): { steps: Step[]; total: number; partners: { id: string; ask: number }[] } {
  const [west, south, east, north] = REGIONS[region].box;
  const friends = new Set(partners(w, me).filter(([, r]) => r.pact).map(([id]) => id));
  const open = Object.keys(w.nations).filter((id) => {
    const c = capitalOf(id);
    if (id === me || friends.has(id) || id.startsWith('R_') || c === undefined || controllerOf(w, c) === me) return false;
    const p = provinces()[c];
    return p.x >= west && p.x <= east && p.y >= south && p.y <= north;
  });
  const total = open.length;
  const next = borders(w);
  const held = new Set([me]);
  const steps: Step[] = [];
  // Jeder Sieg bringt Rüstungskraft dazu; so wird die Reihenfolge gerechnet.
  let military = w.nations[me].military;
  // Anmarsch: eigenes oder erobertes Land, sonst über einen Partner, sonst über See oder durch die Luft.
  const approach = (id: string, from: string | undefined) => {
    if (from) return `über Land von ${w.nations[from].name}`;
    const via = [...friends].find((f) => next.get(f)?.has(id));
    if (via) return `über Land, Aufmarsch beim Partner ${w.nations[via].name}`;
    return provinces().some((p, i) => p.c && ownerOf(w, i) === id) ? 'Landung von See, dafür Marine und Transporte' : 'nur durch die Luft erreichbar';
  };
  while (steps.length < 6 && open.length) {
    const view = { ...w, nations: { ...w.nations, [me]: { ...w.nations[me], military } } };
    const ranked = open.map((id) => {
      const from = [...held].find((h) => next.get(h)?.has(id));
      const chance = odds(view, me, id);
      // Ein Landweg ist viel wert, weite Seewege kosten.
      return { id, from, chance, score: chance + (from ? 25 : [...friends].some((f) => next.get(f)?.has(id)) ? 15 : 0) - km(capital(w, me)!, capital(w, id)!) / 250 };
    }).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    const allies = defendersOf(w, me, best.id).length - 1;
    const tactic = best.chance >= 70 ? 'Offensive, schnell auf die Hauptstadt' : best.chance >= 45 ? 'Umfassung, erst an mehreren Stellen angreifen' : 'erst rüsten und Partner suchen, dann verteidigen und zermürben';
    steps.push({
      target: best.id, chance: best.chance,
      how: `${approach(best.id, best.from)}; ${tactic}`,
      warn: [allies > 0 ? `${allies} Bündnispartner stehen bei` : '', hasNukes(w, best.id) ? 'Atommacht, ein Atomschlag ist im äußersten Fall möglich' : ''].filter(Boolean).join(', '),
    });
    held.add(best.id);
    open.splice(open.indexOf(best.id), 1);
    military += w.nations[best.id].military * 0.3;
  }
  const first = steps[0]?.target;
  const helpers = !first ? [] : supporters(w, me, first).filter((id) => !friends.has(id)).concat(
    Object.keys(w.nations).filter((id) => id !== me && !friends.has(id) && !id.startsWith('R_') && peek(w, me, id).value >= 0 && !steps.some((s) => s.target === id)))
    .filter((id, i, all) => all.indexOf(id) === i)
    .sort((a, b) => weight(w, b) * (1 + peek(w, me, b).value / 50) - weight(w, a) * (1 + peek(w, me, a).value / 50))
    .map((id) => ({ id, ask: pledgeChance(w, me, id, first) })).filter((x) => x.ask >= 15).slice(0, 3);
  return { steps, total, partners: helpers };
}
