import { breach } from './blocs';
import { clamp, partners, peek, relation, shift } from './relations';
import { note } from './chronicle';
import type { ActionKind, News, World } from './types';

export const ACTIONS: Record<ActionKind, string> = {
  improve: 'Beziehungen pflegen', trade: 'Handelsabkommen anbieten', endTrade: 'Handel kündigen', pact: 'Verteidigungsbündnis anbieten',
  endPact: 'Bündnis kündigen', sanction: 'Sanktionen verhängen', endSanction: 'Sanktionen aufheben', aid: 'Hilfsgelder senden',
};

export const improveCost = (w: World, from: string) => Math.round(w.nations[from].gdp * 0.0002);
export const aidCost = (w: World, to: string) => Math.round(Math.max(100, w.nations[to].gdp * 0.01));

export function available(w: World, from: string, to: string, kind: ActionKind): boolean {
  if (from === to || !w.nations[from] || !w.nations[to]) return false;
  const r = peek(w, from, to);
  const mine = r.sanctions.includes(from);
  switch (kind) {
    case 'improve': return !r.war && r.value < 95;
    case 'trade': return !r.war && !r.trade && r.sanctions.length === 0;
    case 'endTrade': return r.trade;
    case 'pact': return !r.war && !r.pact && r.sanctions.length === 0;
    case 'endPact': return r.pact;
    case 'sanction': return !mine && !r.pact;
    case 'endSanction': return mine && !r.war;
    case 'aid': return !r.war && !mine;
  }
}

/** Annahmechance in Prozent samt Gründen. Nur Angebote brauchen Zustimmung. */
export function chance(w: World, from: string, to: string, kind: ActionKind): { percent: number; reasons: [string, number][] } {
  if (kind !== 'trade' && kind !== 'pact') return { percent: 100, reasons: [] };
  const r = peek(w, from, to);
  const a = w.nations[from];
  const b = w.nations[to];
  const reasons: [string, number][] = [];
  if (kind === 'trade') {
    reasons.push(['Grundwert', 30], ['Verhältnis', Math.round(r.value * 0.8)], ['Offenheit für Handel', Math.round((b.traits.trade - 0.5) * 60)]);
    if (a.gdp > b.gdp) reasons.push(['Attraktiver Markt', 10]);
  } else {
    const common = partners(w, to).filter(([id, x]) => x.value < -50 && peek(w, from, id).value < -30).length;
    reasons.push(['Grundwert', -30], ['Verhältnis', Math.round(r.value)], ['Gemeinsame Gegner', Math.min(30, common * 10)], ['Vorsicht', -Math.round((b.traits.caution - 0.5) * 40)]);
    if (a.military > b.military * 2) reasons.push(['Starker Schutz', 15]);
    const count = partners(w, to).filter(([, x]) => x.pact).length;
    if (count > 0) reasons.push(['Bestehende Bindungen', -Math.min(20, count)]);
  }
  return { percent: clamp(reasons.reduce((s, [, v]) => s + v, 0), 0, 95), reasons };
}

export function report(w: World, kind: News['kind'], text: string, ids: string[]) {
  w.news.push({ day: w.day, kind, text, ids });
  // In die Chronik: eigene Schicksalsmomente und die großen Kriege der Welt.
  const mine = !!w.player && ids.includes(w.player) && (kind === 'krieg' || kind === 'krise' || (kind === 'politik' && /Wahl|Rücktritt/.test(text)));
  const world = kind === 'krieg' && /erklärt|kapituliert|Frieden|Waffenstillstand/.test(text);
  if (mine || world) note(w, text);
  if (w.news.length > 400) w.news.splice(0, w.news.length - 400);
}

/** Führt eine Handlung aus. roll entscheidet über die Annahme (0..1). */
export function act(w: World, from: string, to: string, kind: ActionKind, roll: number): boolean {
  if (!available(w, from, to, kind)) return false;
  const a = w.nations[from];
  const b = w.nations[to];
  const r = relation(w, from, to);
  const names = [from, to];
  const notable = a.gdp > 8e5 || b.gdp > 8e5 || from === w.player || to === w.player;
  const say = (text: string) => { if (notable) report(w, 'diplomatie', text, names); };
  if (kind === 'trade' || kind === 'pact') {
    if (roll * 100 >= chance(w, from, to, kind).percent) {
      shift(w, from, to, -2);
      if (from === w.player) report(w, 'diplomatie', `${b.name} lehnt ${kind === 'trade' ? 'das Handelsabkommen' : 'das Bündnis'} ab.`, names);
      return false;
    }
    if (kind === 'trade') { r.trade = true; shift(w, from, to, 8); say(`${a.name} und ${b.name} schließen ein Handelsabkommen.`); }
    else { r.pact = true; shift(w, from, to, 12); say(`${a.name} und ${b.name} vereinbaren ein Verteidigungsbündnis.`); }
  } else if (kind === 'improve') {
    a.treasury -= improveCost(w, from);
    shift(w, from, to, 6);
    r.base = clamp(r.base + 1.5, -100, 100);
    if (from === w.player) say(`${a.name} verstärkt die Gespräche mit ${b.name}.`);
  } else if (kind === 'aid') {
    const cost = aidCost(w, to);
    a.treasury -= cost;
    b.treasury += cost;
    shift(w, from, to, 12);
    a.prestige = clamp(a.prestige + 1, 0, 100);
    say(`${a.name} sendet Hilfsgelder an ${b.name}.`);
  } else if (kind === 'sanction') {
    r.sanctions.push(from);
    r.trade = false;
    shift(w, from, to, -25);
    say(`${a.name} verhängt Sanktionen gegen ${b.name}.`);
  } else if (kind === 'endSanction') {
    r.sanctions = r.sanctions.filter((x) => x !== from);
    shift(w, from, to, 10);
    say(`${a.name} hebt Sanktionen gegen ${b.name} auf.`);
  } else if (kind === 'endTrade') {
    r.trade = false;
    shift(w, from, to, -10);
    say(`${a.name} kündigt den Handel mit ${b.name}.`);
  } else {
    r.pact = false;
    shift(w, from, to, -15);
    say(`${a.name} kündigt das Bündnis mit ${b.name}.`);
    breach(w, from, to, 'Beistandspakt einseitig gekündigt');
  }
  return true;
}
