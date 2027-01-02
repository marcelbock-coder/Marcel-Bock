// Krisenkarten: kurze Entscheidungen für den Spieler. Alle Vorfälle sind erfunden.
import { report } from './actions';
import { random } from './rng';
import { clamp, partners, peek, relation, shift } from './relations';
import { mail } from './mail';
import { note } from './chronicle';
import { MORE_CARDS } from './eventCards';
import { ZONE_CARDS } from './zoneCards';
import type { Nation, World } from './types';

export interface Ctx { w: World; me: Nation; other?: Nation }
interface Choice { label: string; hint: string; run: (c: Ctx) => void }
export interface Card {
  title: string;
  text: (c: Ctx) => string;
  /** Sucht einen Gegenüber; null = Karte passt gerade nicht. */
  target?: (w: World, me: string) => string | null | undefined;
  choices: Choice[];
  /** Karte nur, wenn die Lage passt. */
  when?: (w: World, me: string) => boolean;
}

const pick = (w: World, list: string[]) => list[Math.floor(random(w) * list.length)];
const rival = (w: World, me: string) => pick(w, partners(w, me).filter(([id, r]) => r.value < -35 && w.nations[id].gdp > 2e4).map(([id]) => id)) ?? null;
const ally = (w: World, me: string) => pick(w, partners(w, me).filter(([, r]) => r.pact).map(([id]) => id)) ?? null;
const neighbor = (w: World, me: string) => pick(w, (w.neighbors[me] ?? []).filter((x) => w.nations[x])) ?? null;

const stab = (c: Ctx, v: number) => { c.me.stability = clamp(c.me.stability + v, 0, 100); };
const fame = (c: Ctx, v: number) => { c.me.prestige = clamp(c.me.prestige + v, 0, 100); };
const pay = (c: Ctx, share: number) => { c.me.treasury -= c.me.gdp * share; };
const rel = (c: Ctx, v: number) => c.other && shift(c.w, c.me.id, c.other.id, v);
const boom = (c: Ctx, growth: number, months: number) => { c.me.shock = { growth, until: c.w.day + months * 30 }; };
const arm = (c: Ctx, f: number) => { c.me.military *= f; };
export function choice(label: string, hint: string, run: Choice['run']): Choice { return { label, hint, run }; }

const BASE_CARDS: Record<string, Card> = {
  drone: {
    title: 'Aufklärungsflugzeug abgeschossen', target: rival,
    text: (c) => `${c.other!.name} hat eine unserer Maschinen abgeschossen. Die Besatzung konnte sich retten.`,
    choices: [
      choice('Scharf protestieren', 'Verhältnis schlechter, Ansehen leicht besser', (c) => { rel(c, -8); fame(c, 2); }),
      choice('Sanktionen verhängen', 'Verhältnis stark schlechter, Zustimmung im Land', (c) => { rel(c, -25); stab(c, 4); const r = peek(c.w, c.me.id, c.other!.id); if (!r.sanctions.includes(c.me.id) && !r.pact) r.sanctions.push(c.me.id); }),
      choice('Leise verhandeln', 'Entspannung, Kritik im Land', (c) => { rel(c, 6); stab(c, -4); }),
    ],
  },
  energy: {
    title: 'Energiepreise explodieren',
    text: () => 'Versorger warnen vor einem harten Winter. Betriebe drosseln die Produktion.',
    choices: [
      choice('Preise bezuschussen', 'Teuer, beruhigt das Land', (c) => { pay(c, 0.015); stab(c, 3); }),
      choice('Eigene Quellen ausbauen', 'Kostet jetzt, mehr Energie auf Dauer', (c) => { pay(c, 0.02); stab(c, -3); c.me.energy.out *= 1.2; }),
      choice('Markt regeln lassen', 'Kostenlos, Wirtschaft und Stimmung leiden', (c) => { stab(c, -7); boom(c, -1.5, 8); }),
    ],
  },
  protests: {
    title: 'Massenproteste in der Hauptstadt',
    text: () => 'Hunderttausende fordern Veränderungen.',
    choices: [
      choice('Reformen zusagen', 'Stimmung besser, kostet Geld', (c) => { pay(c, 0.01); stab(c, 8); }),
      choice('Dialog anbieten', 'Vorsichtig, wirkt langsam', (c) => { stab(c, 3); }),
      choice('Hart durchgreifen', 'Kurz Ruhe, Ansehen leidet', (c) => { stab(c, 2); fame(c, -10); }),
    ],
  },
  cyber: {
    title: 'Cyberangriff auf Behörden', target: rival,
    text: (c) => `Ämter und Banken sind lahmgelegt. Spuren führen nach ${c.other!.name}.`,
    choices: [
      choice('Öffentlich beschuldigen', 'Ansehen oder Ärger', (c) => { rel(c, -12); fame(c, 3); }),
      choice('Abwehr aufbauen', 'Kostet Geld, bringt Technik', (c) => { pay(c, 0.008); c.me.tech = clamp(c.me.tech + 3, 0, 100); }),
      choice('Gegenschlag im Netz', 'Riskant', (c) => { rel(c, -18); if (random(c.w) < 0.5) c.other!.tech = clamp(c.other!.tech - 3, 0, 100); else fame(c, -6); }),
    ],
  },
  disaster: {
    title: 'Flutkatastrophe',
    text: () => 'Ganze Landstriche stehen unter Wasser.',
    choices: [
      choice('Großes Hilfsprogramm', 'Teuer, Vertrauen wächst', (c) => { pay(c, 0.02); stab(c, 5); }),
      choice('Armee einsetzen', 'Günstiger, bindet Truppen', (c) => { pay(c, 0.006); arm(c, 0.95); stab(c, 2); }),
      choice('Die Regionen allein lassen', 'Spart Geld, kostet Vertrauen', (c) => { stab(c, -9); }),
    ],
  },
  bank: {
    title: 'Großbank wankt',
    text: () => 'Sparer stehen Schlange vor den Filialen.',
    choices: [
      choice('Retten', 'Teuer, verhindert den Absturz', (c) => { pay(c, 0.025); stab(c, -2); }),
      choice('Pleite zulassen', 'Rezession droht', (c) => { boom(c, -3, 12); stab(c, -6); }),
    ],
  },
  scandal: {
    title: 'Affäre in deinem Kabinett',
    text: () => 'Zeitungen berichten über fragwürdige Auftragsvergaben.',
    choices: [
      choice('Lückenlos aufklären', 'Kurz unangenehm, dann Ansehen', (c) => { stab(c, -3); fame(c, 4); }),
      choice('Aussitzen', 'Glückssache', (c) => { stab(c, random(c.w) < 0.5 ? 0 : -10); }),
    ],
  },
  border: {
    title: 'Schüsse an der Grenze', target: neighbor,
    text: (c) => `Grenzsoldaten von ${c.other!.name} und uns liefern sich ein Feuergefecht.`,
    choices: [
      choice('Gemeinsame Untersuchung vorschlagen', 'Entspannt', (c) => { rel(c, 4); }),
      choice('Grenze verstärken', 'Kostet, stärkt die Armee', (c) => { pay(c, 0.005); arm(c, 1.05); rel(c, -10); }),
      choice('Ultimatum stellen', 'Starke Geste, großer Ärger', (c) => { rel(c, -28); stab(c, 4); fame(c, -3); }),
    ],
  },
  allyHelp: {
    title: 'Ein Verbündeter bittet um Hilfe', target: ally,
    text: (c) => `${c.other!.name} steckt in Schwierigkeiten und bittet um Unterstützung.`,
    choices: [
      choice('Geld schicken', 'Stärkt das Bündnis', (c) => { pay(c, 0.008); c.other!.treasury += c.me.gdp * 0.008; rel(c, 12); fame(c, 2); }),
      choice('Ablehnen', 'Spart Geld, belastet das Bündnis', (c) => { rel(c, -15); }),
    ],
  },
  research: {
    title: 'Forschungsdurchbruch in Reichweite',
    text: () => 'Ein Forschungsinstitut braucht sofort Geld für den letzten Schritt.',
    choices: [
      choice('Finanzieren', 'Technik steigt deutlich', (c) => { pay(c, 0.012); c.me.tech = clamp(c.me.tech + 6, 0, 100); }),
      choice('Mit Partnern teilen', 'Halbe Kosten, bessere Beziehungen', (c) => { pay(c, 0.006); c.me.tech = clamp(c.me.tech + 3, 0, 100); fame(c, 2); }),
      choice('Absagen', 'Kein Risiko, kein Gewinn', () => {}),
    ],
  },
  epidemic: {
    title: 'Seuchenausbruch',
    text: () => 'Eine unbekannte Krankheit breitet sich aus. Die Kliniken füllen sich.',
    choices: [
      choice('Früh und streng eindämmen', 'Kostet Wirtschaftskraft, schützt das Land', (c) => { boom(c, -2, 6); stab(c, 2); }),
      choice('Impfstoff-Forschung finanzieren', 'Teuer, bringt Technik und Ansehen', (c) => { pay(c, 0.015); c.me.tech = clamp(c.me.tech + 3, 0, 100); fame(c, 3); }),
      choice('Abwarten', 'Riskant', (c) => { stab(c, random(c.w) < 0.5 ? -2 : -14); }),
    ],
  },
  strike: {
    title: 'Generalstreik angekündigt',
    text: () => 'Die Gewerkschaften wollen das Land stilllegen.',
    choices: [
      choice('Forderungen erfüllen', 'Kostet Geld, Ruhe im Land', (c) => { pay(c, 0.012); stab(c, 6); }),
      choice('Hart bleiben', 'Wirtschaft leidet kurz', (c) => { boom(c, -1.5, 4); stab(c, -4); }),
    ],
  },
};

// Erst beim Zugriff zusammengesetzt: die beiden Kartendateien verweisen aufeinander.
let all: Record<string, Card> | null = null;
export const cards = () => (all ??= { ...BASE_CARDS, ...MORE_CARDS, ...ZONE_CARDS });

/** So lange hat die Regierung Zeit (Tage). */
export const DECIDE_DAYS = 90;
const openCards = (w: World) => w.mails.filter((m) => m.kind === 'card' && !m.answer);

const context = (w: World, other?: string): Ctx => ({ w, me: w.nations[w.player!], other: other ? w.nations[other] : undefined });

/** Ein Ereignis landet im Postfach Inland. Die Zeit läuft weiter. */
export function present(w: World, id: string, other?: string) {
  const card = cards()[id];
  mail(w, 'in', 'Kabinett', card.title, card.text(context(w, other)), {
    kind: 'card', card: id, other, due: w.day + DECIDE_DAYS,
    options: card.choices.map((c) => c.label), hints: card.choices.map((c) => c.hint),
  });
}

/** Gelegentlich ein Ereignis, nie mehr als zwei offene zugleich. */
export function drawCard(w: World) {
  if (!w.player || openCards(w).length >= 2 || random(w) > 0.25) return;
  const me = w.player;
  const ids = Object.keys(cards()).filter((id) => !w.seen.includes(id) && !(w.epoch === 1936 && id === 'cyber') && (cards()[id].when?.(w, me) ?? true));
  const id = pick(w, ids);
  const card = cards()[id];
  const other = card.target ? card.target(w, w.player) : undefined;
  if (other === null) return;
  // Dieselbe Karte frühestens nach fünf anderen wieder.
  w.seen = [...w.seen, id].slice(-8);
  if (w.delegate) decide(w, id, other ?? undefined, 0);
  else present(w, id, other ?? undefined);
}

const signed = (v: number) => `${v > 0 ? '+' : '−'}${Math.abs(Math.round(v))}`;
/** Folgen wirken doppelt so stark wie auf der Karte beschrieben und halten zwei Jahre an. */
export function decide(w: World, id: string, otherId: string | undefined, index: number): string | null {
  const card = cards()[id];
  const chosen = card?.choices[index];
  if (!chosen || !w.player) return null;
  const ctx = context(w, otherId);
  const me = ctx.me;
  const other = ctx.other && ctx.other.id !== me.id ? ctx.other : undefined;
  const before = { stability: me.stability, prestige: me.prestige, tech: me.tech, military: me.military, treasury: me.treasury, relation: other ? peek(w, me.id, other.id).value : 0 };
  chosen.run(ctx);
  const d = {
    stability: me.stability - before.stability, prestige: me.prestige - before.prestige, tech: me.tech - before.tech,
    military: me.military - before.military, treasury: me.treasury - before.treasury, relation: other ? peek(w, me.id, other.id).value - before.relation : 0,
  };
  me.stability = clamp(me.stability + d.stability, 0, 100);
  me.prestige = clamp(me.prestige + d.prestige, 0, 100);
  me.tech = clamp(me.tech + d.tech, 0, 100);
  me.military = Math.max(0, me.military + d.military);
  me.treasury += d.treasury;
  if (other && d.relation) {
    shift(w, me.id, other.id, d.relation);
    // Auch der Grundwert verschiebt sich, sonst wäre die Entscheidung bald vergessen.
    const r = relation(w, me.id, other.id);
    r.base = clamp(r.base + d.relation, -100, 100);
  }
  if (d.stability) w.legacy.push({ label: card.title, value: clamp(d.stability * 1.5, -15, 15), until: w.day + 730 });
  const parts = [
    d.stability && `Stabilität ${signed(d.stability * 2)}`, d.prestige && `Ansehen ${signed(d.prestige * 2)}`,
    d.tech && `Technik ${signed(d.tech * 2)}`, Math.abs(d.military) > 1 && `Militär ${d.military > 0 ? 'stärker' : 'schwächer'}`,
    d.treasury && `Kasse ${signed((d.treasury * 2) / 1000)} Mrd. $`, d.relation && `Verhältnis zu ${other!.name} ${signed(d.relation * 2)}`,
  ].filter(Boolean).join(', ');
  note(w, `${card.title}${other ? ` (${other.name})` : ''}: ${chosen.label}.`);
  report(w, 'politik', `${me.name}: ${card.title}. Die Regierung entscheidet: ${chosen.label}.`, [me.id]);
  return `${chosen.label}${parts ? ` (${parts}; wirkt rund zwei Jahre)` : ''}`;
}

/** Wer nicht entscheidet, verliert Vertrauen. */
export function expireCards(w: World) {
  w.legacy = w.legacy.filter((l) => l.until > w.day);
  for (const m of openCards(w)) {
    if (w.day < m.due! || !w.player) continue;
    const me = w.nations[w.player];
    me.stability = clamp(me.stability - 6, 0, 100);
    me.prestige = clamp(me.prestige - 4, 0, 100);
    w.legacy.push({ label: `${m.title}: nicht entschieden`, value: -6, until: w.day + 730 });
    m.answer = 'Nicht entschieden (Stabilität −6, Ansehen −4)';
  }
}

/** Alte Spielstände mit offener Karte: ab ins Postfach. */
export function answer(w: World, index: number) {
  if (w.card && decide(w, w.card.id, w.card.other, index) !== null) delete w.card;
}
