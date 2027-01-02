import { breach, motion } from './blocs';
import { decide } from './cards';
import { settle } from './fallout';
// Diplomatie mit dem Spieler: Angebote und Hilferufe im Postfach, Zusagen vor dem Krieg, eigene Bündnisse.
import { act, available, report } from './actions';
import { hasNukes } from './forces';
import { mail, type Mail } from './mail';
import { random } from './rng';
import { clamp, partners, peek, relation, shift } from './relations';
import { exhaustion, friendsOf, foesOf, joinWar, makePeace, withdraw, sideOf, warOf, warsOf } from './war';
import type { War, World } from './types';

// ---------- Hilfe für Freunde ----------

/** Kriege, in denen ein Freund kämpft und man selbst noch nicht. */
export function callsFor(w: World, me: string): { war: War; friend: string }[] {
  return w.wars.filter((x) => !x.civil && !sideOf(x, me)).flatMap((war) => [war.attackers, war.defenders].flatMap((side) => {
    const friend = side.find((id) => { const r = peek(w, me, id); return r.pact || r.value >= 35; });
    return friend && mayJoin(w, war, me, friend) ? [{ war, friend }] : [];
  }));
}
export function mayJoin(w: World, war: War, me: string, friend: string): boolean {
  const side = sideOf(war, friend);
  if (!side || sideOf(war, me)) return false;
  const enemies = side === war.attackers ? war.defenders : war.attackers;
  return !enemies.some((e) => peek(w, me, e).pact) && !enemies.some((e) => friendsOf(w, me).includes(e));
}

export function aidFriend(w: World, war: War, me: string, friend: string, how: 'troops' | 'aid'): boolean {
  if (!mayJoin(w, war, me, friend)) return false;
  const a = w.nations[me];
  if (how === 'aid') {
    const gift = a.gdp * 0.004;
    a.treasury -= gift;
    w.nations[friend].treasury += gift;
    (war.aid ??= {})[friend] = Math.min(3, (war.aid?.[friend] ?? 0) + 1);
    for (const army of w.armies) if (army.nation === friend) army.strength = Math.min(100, army.strength + 10);
    shift(w, me, friend, 15);
    report(w, 'krieg', `${a.name} schickt ${w.nations[friend].name} Waffen und Geld.`, [me, friend]);
    return true;
  }
  joinWar(w, war, friend, me);
  shift(w, me, friend, 25);
  return true;
}

/** Von sich aus Hilfe anbieten: Das Land entscheidet, ob es sie will. */
export type Offer = 'troops' | 'aid' | 'relief';
export const offerWait = (w: World, friend: string) => Math.max(0, (w.treaties[`offer|${friend}`] ?? -999) + 60 - w.day);
export function offerChance(w: World, me: string, friend: string, how: Offer): number {
  const r = peek(w, me, friend);
  return Math.round(clamp({ troops: 45, aid: 70, relief: 85 }[how] + r.value * 0.8 + (r.pact ? 25 : 0), 5, 98));
}
export function offerHelp(w: World, war: War, me: string, friend: string, how: Offer): boolean {
  if (offerWait(w, friend) > 0 || !mayJoin(w, war, me, friend)) return false;
  w.treaties[`offer|${friend}`] = w.day;
  const ok = random(w) * 100 < offerChance(w, me, friend, how);
  const n = w.nations[friend];
  const what = { troops: 'den Kriegsbeitritt', aid: 'die Waffenhilfe', relief: 'die humanitäre Hilfe' }[how];
  if (!ok) shift(w, me, friend, 2);
  else if (how === 'relief') {
    w.nations[me].treasury -= w.nations[me].gdp * 0.001;
    n.stability = clamp(n.stability + 4, 0, 100);
    w.nations[me].prestige = clamp(w.nations[me].prestige + 1, 0, 100);
    shift(w, me, friend, 10);
  } else aidFriend(w, war, me, friend, how);
  mail(w, 'aus', friend, ok ? 'Hilfe angenommen' : 'Hilfe abgelehnt', ok ? `${n.name} nimmt ${what} dankbar an.` : `${n.name} lehnt ${what} ab, dankt aber für das Angebot.`, { other: friend });
  return ok;
}

// ---------- Zusagen vor dem Krieg ----------

export function pledgeChance(w: World, me: string, friend: string, target: string): number {
  const r = peek(w, me, friend);
  const grudge = -Math.min(0, peek(w, friend, target).value) * 0.35;
  const v = -30 + r.value * 0.7 + (r.pact ? 25 : 0) + grudge - (w.nations[friend].traits.caution - 0.5) * 50 - (hasNukes(w, target) ? 25 : 0);
  return Math.round(clamp(v, 0, 95));
}
/** Wen man vor einem Angriff fragen kann. */
export const supporters = (w: World, me: string, target: string) =>
  partners(w, me)
    .filter(([id, r]) => id !== target && w.nations[id] && !id.startsWith('R_') && (r.pact || r.value >= 20) && !r.war && !peek(w, id, target).pact && !warOf(w, id))
    .sort((a, b) => b[1].value - a[1].value).slice(0, 8).map(([id]) => id);
export const mayPledge = (w: World, friend: string, target: string) => w.day - (w.treaties[`pledge|${friend}|${target}`] ?? -999) >= 180;

export function askPledge(w: World, me: string, friend: string, target: string): boolean {
  if (!supporters(w, me, target).includes(friend) || !mayPledge(w, friend, target)) return false;
  w.treaties[`pledge|${friend}|${target}`] = w.day;
  const ok = random(w) * 100 < pledgeChance(w, me, friend, target);
  const list = (w.pledges[`${me}>${target}`] ??= []);
  if (ok) list.push(friend);
  mail(w, 'aus', friend, ok ? 'Zusage' : 'Absage', ok
    ? `${w.nations[friend].name} kämpft mit, falls du ${w.nations[target].name} den Krieg erklärst.`
    : `${w.nations[friend].name} wird dich gegen ${w.nations[target].name} nicht unterstützen.`, { other: friend });
  return ok;
}

// ---------- Eigene Bündnisse ----------

export function joinChance(w: World, founder: string, who: string): number {
  const r = peek(w, founder, who);
  const common = foesOf(w, founder).length ? 5 : 0;
  const threat = partners(w, who).some(([id, x]) => x.value < -55 && peek(w, founder, id).value < -30) ? 25 : 0;
  return Math.round(clamp(10 + r.value * 0.8 + (r.pact ? 20 : 0) + threat + common - (w.nations[who].traits.caution - 0.5) * 30, 0, 95));
}

function bind(w: World, id: string, members: string[]) {
  for (const m of members) {
    if (m === id) continue;
    const r = relation(w, id, m);
    r.pact = true;
    r.base = Math.max(r.base, 45);
    shift(w, id, m, 12);
  }
}
const invitable = (w: World, founder: string, who: string, members: string[]) =>
  who !== founder && !!w.nations[who] && !members.includes(who) && !peek(w, founder, who).war && !members.some((m) => peek(w, m, who).war);

/** Gründet ein Verteidigungsbündnis. Wer eingeladen ist, entscheidet selbst. */
export function found(w: World, founder: string, name: string, invited: string[]): boolean {
  const clean = name.trim().slice(0, 30);
  if (!clean || Object.values(w.ownBlocs).some((b) => b.founder === founder && w.day - b.day < 365)) return false;
  const members = [founder];
  for (const who of invited.slice(0, 12)) {
    if (!invitable(w, founder, who, members)) continue;
    if (random(w) * 100 < joinChance(w, founder, who)) members.push(who);
    else if (founder === w.player) mail(w, 'aus', who, `${clean}: Einladung abgelehnt`, `${w.nations[who].name} tritt nicht bei.`, { other: who });
  }
  if (members.length < 2) return false;
  const id = `own${w.nextId++}`;
  w.ownBlocs[id] = { name: clean, founder, day: w.day };
  w.blocs[id] = [];
  for (const m of members) { bind(w, m, w.blocs[id]); w.blocs[id].push(m); }
  report(w, 'diplomatie', `Neues Bündnis: ${clean} unter Führung von ${w.nations[founder].name}, ${members.length} Mitglieder.`, members);
  return true;
}

export function invite(w: World, me: string, bloc: string, who: string): boolean {
  const b = w.ownBlocs[bloc];
  const members = w.blocs[bloc];
  if (!b || !members.includes(me) || !invitable(w, me, who, members)) return false;
  if (w.day - (w.treaties[`invite|${bloc}|${who}`] ?? -999) < 180) return false;
  w.treaties[`invite|${bloc}|${who}`] = w.day;
  if (random(w) * 100 >= joinChance(w, me, who)) { mail(w, 'aus', who, `${b.name}: Einladung abgelehnt`, `${w.nations[who].name} tritt nicht bei.`, { other: who }); return false; }
  bind(w, who, members);
  members.push(who);
  report(w, 'diplomatie', `${w.nations[who].name} tritt ${b.name} bei.`, [who, me]);
  return true;
}

const NAMES = ['Pakt', 'Bund', 'Allianz', 'Liga'];

// ---------- Anfragen an den Spieler ----------

const asked = (w: World, kind: Mail['kind'], other: string, days: number) => w.mails.some((m) => m.kind === kind && m.other === other && w.day - m.day < days);
export const offer = (w: World, from: string, kind: 'trade' | 'pact') => {
  if (!w.player || asked(w, kind, from, 360) || !available(w, from, w.player, kind)) return;
  mail(w, 'aus', from, kind === 'trade' ? 'Handelsangebot' : 'Bündnisangebot',
    kind === 'trade' ? `${w.nations[from].name} schlägt ein Handelsabkommen vor.` : `${w.nations[from].name} bietet ein Verteidigungsbündnis an: Wir stehen einander bei.`,
    { kind, other: from });
};

/** Wie entschieden wird: 0 ja (Truppen), 1 Waffen bzw. nein, 2 nein. */
export function answerMail(w: World, id: number, choice: number) {
  const m = w.mails.find((x) => x.id === id);
  const me = w.player;
  if (!m || !me || m.answer || !m.kind) return;
  if (m.kind === 'card') { m.answer = decide(w, m.card!, m.other, choice) ?? undefined; return; }
  // Abkommen über Sperrzonen haben keinen einzelnen Absenderstaat.
  if (m.kind === 'zone') { m.answer = settle(w, me, m.province!, choice); return; }
  const other = m.other!;
  const yes = choice === 0;
  if (!w.nations[other]) { m.answer = 'Erledigt'; return; }
  if (m.kind === 'trade' || m.kind === 'pact') {
    if (yes) { const done = act(w, other, me, m.kind, -1); m.answer = done ? 'Angenommen' : 'Nicht mehr möglich'; }
    else { shift(w, me, other, -5); m.answer = 'Abgelehnt'; }
  } else if (m.kind === 'help') {
    const war = w.wars.find((x) => x.id === m.war);
    if (!war) m.answer = 'Der Krieg ist vorbei';
    else if (choice < 2) m.answer = aidFriend(w, war, me, other, yes ? 'troops' : 'aid') ? (yes ? 'Truppen zugesagt' : 'Waffen geschickt') : 'Nicht mehr möglich';
    else {
      shift(w, me, other, peek(w, me, other).pact ? -35 : -15);
      m.answer = 'Abgelehnt';
      if (war.defenders.includes(other)) breach(w, me, other, 'Beistand verweigert');
    }
  } else if (m.kind === 'draft') {
    const war = w.wars.find((x) => x.id === m.war);
    if (!war) m.answer = 'Der Krieg ist vorbei';
    else if (yes) m.answer = 'Du kämpfst mit';
    else m.answer = withdraw(w, war, me) ? 'Sondererklärung abgegeben' : 'Nicht mehr möglich';
  } else if (m.kind === 'peace') {
    const war = w.wars.find((x) => x.id === m.war);
    if (yes && war) makePeace(w, war, 'white');
    m.answer = war ? (yes ? 'Angenommen' : 'Abgelehnt') : 'Der Krieg ist vorbei';
  } else if (m.kind === 'vote') {
    if (!w.blocs[m.bloc!]?.includes(m.target!)) m.answer = 'Erledigt';
    else m.answer = motion(w, other, m.bloc!, m.target!, yes) ? 'Ausschluss beschlossen' : 'Ausschluss abgelehnt';
  } else if (m.kind === 'bloc') {
    const members = m.bloc ? w.blocs[m.bloc] : undefined;
    if (yes && members && !members.includes(me)) { bind(w, me, members); members.push(me); report(w, 'diplomatie', `${w.nations[me].name} tritt ${w.ownBlocs[m.bloc!].name} bei.`, [me, other]); }
    m.answer = yes ? 'Beigetreten' : 'Abgelehnt';
  }
}

/** Monatlich: Post aus dem Ausland, Meldungen der Ressorts, neue Bündnisse der anderen. */
export function diplomacyMonth(w: World) {
  const me = w.player;
  const ids = Object.keys(w.nations).filter((id) => !id.startsWith('R_'));
  if (me && !w.delegate && w.nations[me]) {
    const n = w.nations[me];
    // Hilferufe von Freunden.
    for (const { war, friend } of callsFor(w, me)) {
      if (w.mails.some((m) => m.kind === 'help' && m.war === war.id && m.other === friend)) continue;
      const attacked = war.defenders.includes(friend);
      if (!attacked && !peek(w, me, friend).pact) continue;
      const enemy = w.nations[(attacked ? war.attackers : war.defenders)[0]].name;
      mail(w, 'aus', friend, 'Hilferuf', `${w.nations[friend].name} ${attacked ? `wird von ${enemy} angegriffen` : `führt Krieg gegen ${enemy}`} und bittet um Unterstützung.`, { kind: 'help', other: friend, war: war.id });
    }
    // Angebote.
    const friends = ids.filter((id) => id !== me && peek(w, me, id).value >= 5);
    if (friends.length && random(w) < 0.3) offer(w, friends[Math.floor(random(w) * friends.length)], 'trade');
    const close = friends.filter((id) => peek(w, me, id).value >= 35 && !peek(w, me, id).pact);
    if (close.length && random(w) < 0.12) offer(w, close[Math.floor(random(w) * close.length)], 'pact');
    const club = Object.entries(w.ownBlocs).find(([id, b]) => !w.blocs[id].includes(me) && peek(w, me, b.founder).value >= 20);
    if (club && random(w) < 0.15 && !asked(w, 'bloc', club[1].founder, 720)) mail(w, 'aus', club[1].founder, 'Einladung', `${w.nations[club[1].founder].name} lädt dich in das Bündnis „${club[1].name}“ ein.`, { kind: 'bloc', other: club[1].founder, bloc: club[0] });
    // Friedensfühler der Gegner.
    for (const war of warsOf(w, me)) {
      if (war.civil) continue;
      const foe = (war.attackers.includes(me) ? war.defenders : war.attackers)[0];
      if (exhaustion(w, war, foe) > 45 && random(w) < 0.25 && !asked(w, 'peace', foe, 180)) mail(w, 'aus', foe, 'Friedensangebot', `${w.nations[foe].name} bietet Frieden auf den alten Grenzen an.`, { kind: 'peace', other: foe, war: war.id });
    }
    // Inneres.
    const note = (title: string, from: string, text: string) => { if (!w.mails.some((m) => m.title === title && w.day - m.day < 360)) mail(w, 'in', from, title, text); };
    if (n.treasury < -n.gdp * 0.5) note('Schulden', 'Finanzministerium', 'Die Schulden übersteigen die Hälfte der Wirtschaftsleistung. Wir sollten Ausgaben senken.');
    if (n.stability < 40) note('Unzufriedenheit', 'Innenministerium', `Die Stabilität liegt bei ${Math.round(n.stability)}. Es gibt Streiks und Proteste.`);
    if (warsOf(w, me).some((x) => exhaustion(w, x, me) > 60)) note('Kriegsmüdigkeit', 'Verteidigungsministerium', 'Die Truppe und die Bevölkerung sind erschöpft. Ein Frieden wäre ratsam.');
    if (!w.research[me]?.active) note('Forschung ohne Auftrag', 'Forschung', 'Unsere Labore warten auf ein Projekt. Du findest die Auswahl unter „Kriege“.');
  }
  // Bedrohte Staaten schließen sich zusammen.
  if (random(w) < 0.02 && Object.keys(w.ownBlocs).length < 6) {
    const scared = ids.filter((id) => id !== me && partners(w, id).some(([, r]) => r.value < -55));
    const founder = scared[Math.floor(random(w) * scared.length)];
    if (founder) {
      const near = partners(w, founder).filter(([id, r]) => id !== me && r.value >= 20 && w.nations[id]).sort((a, b) => b[1].value - a[1].value).slice(0, 5).map(([id]) => id);
      const region = w.nations[founder].name;
      if (near.length >= 2) found(w, founder, `${region.slice(0, 22)}-${NAMES[Math.floor(random(w) * NAMES.length)]}`, near);
    }
  }
}

/** Anfragen, die sich erledigt haben (Krieg vorbei, Abkommen schon geschlossen …), verschwinden aus dem Postfach. */
export function pruneMails(w: World) {
  const me = w.player;
  if (!me) return;
  w.mails = w.mails.filter((m) => {
    if (!m.kind || m.answer || m.kind === 'card') return true;
    if (m.kind === 'zone') return m.province! in w.dead;
    const other = m.other!;
    if (!w.nations[other]) return false;
    const war = w.wars.find((x) => x.id === m.war);
    const r = peek(w, me, other);
    if (m.kind === 'help') return !!war && !!sideOf(war, other) && !sideOf(war, me);
    if (m.kind === 'peace' || m.kind === 'draft') return !!war && !!sideOf(war, me);
    if (m.kind === 'trade') return !r.trade && !r.war;
    if (m.kind === 'pact') return !r.pact && !r.war;
    if (m.kind === 'vote') return !!w.blocs[m.bloc!]?.includes(me) && w.blocs[m.bloc!].includes(m.target!);
    return !!w.blocs[m.bloc!] && !w.blocs[m.bloc!].includes(me);
  });
}
