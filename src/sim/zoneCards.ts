// Ereignisse rund um Sperrzonen. Eigene Szenarien, angeregt von Motiven aus Filmen und Büchern über verseuchte
// Landschaften und Endzeiten; alle Vorfälle sind erfunden.
import { choice, type Card, type Ctx } from './cards';
import { clamp, shift } from './relations';
import { random } from './rng';

const stab = (c: Ctx, v: number) => { c.me.stability = clamp(c.me.stability + v, 0, 100); };
const fame = (c: Ctx, v: number) => { c.me.prestige = clamp(c.me.prestige + v, 0, 100); };
const pay = (c: Ctx, share: number) => { c.me.treasury -= c.me.gdp * share; };
const tech = (c: Ctx, v: number) => { c.me.tech = clamp(c.me.tech + v, 0, 100); };
const angry = (c: Ctx, v: number) => { for (const id of c.w.neighbors[c.me.id] ?? []) if (c.w.nations[id]) shift(c.w, c.me.id, id, v); };
const never = () => false;
const card = (title: string, text: string, choices: Card['choices']): Card => ({ title, when: never, text: () => text, choices });

export const ZONE_CARDS: Record<string, Card> = {
  zoneSeekers: card('Die Schatzsucher', 'Ortskundige führen Fremde für Geld in die Sperrzone. Dort soll ein Ort liegen, der Wünsche erfüllt, und nicht alle kommen zurück.', [
    choice('Zäune und Streifen', 'Teuer, sicher', (c) => { pay(c, 0.006); stab(c, 2); }),
    choice('Die Führer anwerben', 'Wissen über die Zone, Kritik', (c) => { tech(c, 2); fame(c, -3); }),
    choice('Wegsehen', 'Kostet nichts, Gerüchte wachsen', (c) => { stab(c, -5); }),
  ]),
  zoneReturn: card('Die Rückkehrer', 'Alte Leute sind heimlich in ihre Dörfer zurückgekehrt. Sie bestellen ihre Gärten und weigern sich zu gehen.', [
    choice('Ärzte und Lebensmittel schicken', 'Menschlich, kostet Geld', (c) => { pay(c, 0.004); stab(c, 3); fame(c, 4); }),
    choice('Zwangsweise räumen', 'Sicher, aber bitter', (c) => { stab(c, -4); fame(c, -4); }),
  ]),
  zoneCrews: card('Die Krankheit der Aufräumtrupps', 'Helfer, die den Schutt abgetragen haben, werden krank. Ihre Familien fragen, was man ihnen verschwiegen hat.', [
    choice('Alles offenlegen und entschädigen', 'Teuer, schafft Vertrauen', (c) => { pay(c, 0.015); stab(c, 4); fame(c, 6); }),
    choice('Akten unter Verschluss', 'Billig, bis es herauskommt', (c) => { if (random(c.w) < 0.6) { stab(c, -12); fame(c, -10); } }),
  ]),
  zoneBunker: card('Signale aus dem Bunker', 'Aus der Zone kommt ein Funksignal, immer dieselbe Zahlenfolge. Unter den Trümmern liegt offenbar eine alte Anlage.', [
    choice('Expedition entsenden', 'Riskant: Fund oder Verlust', (c) => { pay(c, 0.004); if (random(c.w) < 0.5) tech(c, 6); else stab(c, -6); }),
    choice('Eingang versiegeln', 'Kostet wenig', (c) => { pay(c, 0.001); }),
  ]),
  zoneForest: card('Der Wald kommt zurück', 'Wo niemand mehr lebt, wachsen Bäume durch die Dächer, Wölfe streifen durch die Straßen. Forscher wollen ein Schutzgebiet.', [
    choice('Schutzgebiet ausrufen', 'Ansehen und Forschung', (c) => { pay(c, 0.002); fame(c, 8); tech(c, 2); }),
    choice('Rohstoffe herausholen', 'Geld, aber verstrahlte Ware', (c) => { pay(c, -0.012); fame(c, -10); angry(c, -8); }),
  ]),
  zoneCommune: card('Die Leute am Rand', 'In der Zone hat sich eine eigene Gemeinschaft gebildet, mit eigenen Regeln, Tauschhandel und Wachen an den Brücken.', [
    choice('Verhandeln und versorgen', 'Langsam, friedlich', (c) => { pay(c, 0.005); stab(c, 3); }),
    choice('Als Gesetzlose behandeln', 'Hart, Unruhe im Land', (c) => { stab(c, -7); }),
    choice('Selbstverwaltung dulden', 'Billig, wirkt schwach', (c) => { fame(c, -5); }),
  ]),
  zoneWind: card('Der Wind dreht', 'Nach Waldbränden in der Zone zieht eine belastete Wolke über die Grenze.', [
    choice('Nachbarn sofort warnen und helfen', 'Kostet, rettet Vertrauen', (c) => { pay(c, 0.008); angry(c, 6); fame(c, 3); }),
    choice('Messwerte zurückhalten', 'Riskant', (c) => { if (random(c.w) < 0.7) { angry(c, -18); fame(c, -8); } }),
  ]),
  zoneMarket: card('Ware aus der Zone', 'Auf Märkten tauchen Metall und Geräte auf, die stark strahlen.', [
    choice('Kontrollen an allen Straßen', 'Teuer, wirksam', (c) => { pay(c, 0.007); stab(c, 2); }),
    choice('Nur Stichproben', 'Billig, Skandal möglich', (c) => { if (random(c.w) < 0.5) { stab(c, -9); angry(c, -6); } }),
  ]),
};
