// Deine Berater sind erfundene Figuren mit eigener Haltung. Sie raten, grollen und treten notfalls zurück.
import { available, chance, report } from './actions';
import { random } from './rng';
import { clamp, partners, peek } from './relations';
import { warOf } from './war';
import type { Advisor, Command, World } from './types';

export const ROLES = { finanzen: 'Finanzen', verteidigung: 'Verteidigung', aussen: 'Äußeres', innen: 'Inneres' } as const;
export const CHARACTERS = [
  { name: 'Vorsichtig', quote: 'Erst prüfen, dann handeln.' },
  { name: 'Ehrgeizig', quote: 'Wer zögert, verliert.' },
  { name: 'Prinzipientreu', quote: 'Ich sage, was ich für richtig halte.' },
  { name: 'Pragmatisch', quote: 'Hauptsache, es funktioniert.' },
];

export const createAdvisors = (w: World): Advisor[] =>
  (Object.keys(ROLES) as Advisor['role'][]).map((role) => ({ role, character: Math.floor(random(w) * CHARACTERS.length), mood: 65 }));

export interface Advice { text: string; command?: Command; content: boolean }

/** Was der Berater gerade sagt. content = mit der Lage zufrieden. */
export function advice(w: World, a: Advisor): Advice {
  const me = w.player!;
  const n = w.nations[me];
  const b = n.budget;
  const budget = (patch: Partial<typeof b>): Command => ({ type: 'budget', budget: { ...b, ...patch } });
  if (a.role === 'finanzen') {
    const total = b.industry + b.social + b.military + b.research;
    if (total > 100 && n.treasury < n.gdp * 0.02) return { text: `Wir geben ${total} % der Einnahmen aus. Kürzen wir beim Militär und bei der Industrie.`, command: budget({ military: Math.max(5, b.military - 6), industry: Math.max(10, b.industry - (total - 94)) }), content: false };
    if (b.industry < 25) return { text: 'Ohne Investitionen in die Industrie fallen wir zurück.', command: budget({ industry: 30 }), content: false };
    return { text: 'Der Haushalt ist vertretbar.', content: true };
  }
  if (a.role === 'verteidigung') {
    const threat = warOf(w, me) || (w.neighbors[me] ?? []).some((x) => peek(w, me, x).value < -55);
    const wanted = threat ? 28 : 12;
    if (b.military < wanted) return { text: threat ? 'Wir sind bedroht. Die Truppe braucht Geld.' : 'Selbst im Frieden dürfen wir nicht abrüsten.', command: budget({ military: wanted + 2 }), content: false };
    return { text: 'Die Streitkräfte sind angemessen ausgestattet.', content: true };
  }
  if (a.role === 'innen') {
    if (n.stability < 50) return { text: `Die Stimmung kippt (${Math.round(n.stability)} von 100). Mehr Soziales, sofort.`, command: budget({ social: Math.min(60, b.social + 8) }), content: false };
    if (b.social < 30) return { text: 'Die Sozialausgaben sind gefährlich niedrig.', command: budget({ social: 36 }), content: false };
    return { text: 'Im Land ist es ruhig.', content: true };
  }
  // Außen: das aussichtsreichste Handelsangebot unter den großen Staaten.
  const best = Object.values(w.nations)
    .filter((o) => o.gdp > 3e5 && available(w, me, o.id, 'trade'))
    .map((o) => ({ o, percent: chance(w, me, o.id, 'trade').percent }))
    .sort((x, y) => y.percent - x.percent)[0];
  const pacts = partners(w, me).filter(([, r]) => r.pact).length;
  if (best && best.percent >= 45) return { text: `${best.o.name} ist offen für ein Handelsabkommen (${best.percent} %).`, command: { type: 'action', kind: 'trade', target: best.o.id }, content: pacts > 0 };
  return { text: pacts ? 'Unsere Bündnisse halten.' : 'Wir stehen allein da. Suchen Sie Freunde.', content: pacts > 0 };
}

/** Monatlich: Zufriedenheit ändert sich, wer genug hat, geht. */
export function advisorMonth(w: World) {
  if (!w.player || w.delegate) return;
  for (const a of w.advisors) {
    a.mood = clamp(a.mood + (advice(w, a).content ? 4 : -5), 0, 100);
    if (a.mood > 8) continue;
    report(w, 'politik', `${w.nations[w.player].name}: Rücktritt im Ressort ${ROLES[a.role]}. Der Rat wurde zu lange übergangen.`, [w.player]);
    w.nations[w.player].stability = clamp(w.nations[w.player].stability - 5, 0, 100);
    Object.assign(a, { character: (a.character + 1 + Math.floor(random(w) * 3)) % CHARACTERS.length, mood: 60 });
  }
}
