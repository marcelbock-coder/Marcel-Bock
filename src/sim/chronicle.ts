// Deine Chronik: Ereignisse, Jahresbilanzen und Ziele.
import { dateOf, formatDay } from './calendar';
import { LEVELS } from './levels';
import { partners } from './relations';
import { warOf } from './war';
import type { World } from './types';

export function note(w: World, text: string) {
  if (w.chronicle.at(-1)?.text === text) return;
  w.chronicle.push({ day: w.day, text });
}

const rank = (w: World, id: string, value: 'gdp' | 'military' | 'prestige') =>
  1 + Object.values(w.nations).filter((n) => n[value] > w.nations[id][value]).length;

export interface Goal { name: string; text: string; score: number }

/** Vier Siegwege, je 0 bis 100. Ein Weg ist geschafft, wenn er 100 erreicht. */
export function goals(w: World): Goal[] {
  const id = w.player;
  if (!id || !w.nations[id] || !w.baseline) return [];
  const n = w.nations[id];
  const growth = n.gdp / w.baseline.gdp - 1;
  const pacts = partners(w, id).filter(([, r]) => r.pact).length;
  const years = w.day / 365;
  const cap = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  return [
    { name: 'Überleben', text: 'Zehn Jahre stabil durchhalten (Stabilität mindestens 40).', score: cap(n.stability >= 40 ? years * 10 : Math.min(years * 10, n.stability)) },
    { name: 'Wirtschaftsmacht', text: 'Die Wirtschaft um 50 % vergrößern.', score: cap(growth * 200) },
    { name: 'Friedensmacht', text: 'Zehn Jahre ohne eigenen Angriffskrieg bei hohem Ansehen.', score: w.attacked ? 0 : cap(Math.min(years * 10, n.prestige * 1.25)) },
    { name: 'Vorherrschaft', text: 'Unter die drei stärksten Militärmächte und zehn Bündnispartner.', score: cap(Math.min(1, 3 / rank(w, id, 'military')) * 60 + Math.min(10, pacts) * 4) },
  ];
}

/** Am 1. Januar: eine Zeile Bilanz. */
export function yearly(w: World) {
  const id = w.player;
  if (!id || !w.nations[id]) return;
  const d = dateOf(w.day);
  if (w.day < 30 || d.getUTCMonth() !== 0 || d.getUTCDate() !== 1) return;
  const n = w.nations[id];
  w.history.push({ year: d.getUTCFullYear() - 1, gdp: n.gdp, rank: rank(w, id, 'gdp'), stability: n.stability, prestige: n.prestige, war: !!warOf(w, id) });
}

export function asText(w: World): string {
  const name = w.player ? w.nations[w.player].name : 'Beobachtung';
  return [
    `Zeitenwende: Chronik (${name}), Stand ${formatDay(w.day)}`,
    `Stufe ${LEVELS[w.level].name}${w.ironman ? ', Ironman' : ''}. Erfundener Spielverlauf, keine Vorhersage.`,
    '',
    ...goals(w).map((g) => `${g.name}: ${g.score} %`),
    '',
    ...w.chronicle.map((e) => `${formatDay(e.day)}  ${e.text}`),
  ].join('\n');
}
