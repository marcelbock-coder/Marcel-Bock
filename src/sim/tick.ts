import { adopt, budgetStyle, freshMind, mindMonth } from './mind';
import { claim, conclude, conferenceDay, convene, moveBorder, redraw } from './conference';
import { armsMonth, build, buildDay, cancelBuild, levy, plant, volunteers } from './arms';
import { handOver, negotiate, politic, reclaim } from './help';
import { assign } from './war';
import { offerHelp } from './diplomacy';
import { PEACE_WAIT, peaceWait } from './war';
import { drive, wedgeMonth } from './wedge';
import { enact } from './measures';
import { upgrade } from './metros';
import { dissolve, motion, voteMonth } from './blocs';
import { pruneMails } from './diplomacy';
import { borders, falloutMonth, seize, zones } from './fallout';
import { annex } from './transfer';
import { startSurge, surgeMonth } from './surge';
import { ZONE_CARDS } from './zoneCards';
import { secessionMonth } from './secession';
import { tensionMonth } from './tension';
import { act } from './actions';
import { aiBudget, aiTurn } from './ai';
import { dateOf } from './calendar';
import { monthlyEconomy } from './economy';
import { elections, monthlyEvents } from './events';
import { random } from './rng';
import { clamp, relation } from './relations';
import { advisorMonth } from './advisors';
import { answer, drawCard, expireCards, present } from './cards';
import { yearly } from './chronicle';
import { cede, offerCession, price, treatyMonth } from './treaty';
import { apply, blocMonth, leave } from './blocs';
import { changeRegime, rename } from './names';
import { garrisonMonth, resistanceMonth, setGarrison } from './resistance';
import { marches } from './forces';
import { civilMonth } from './civil';
import { aidFriend, answerMail, askPledge, diplomacyMonth, found, invite } from './diplomacy';
import { integrate, integrationMonth } from './integrate';
import { researchMonth, startResearch } from './research';
import { nukeMonth, strike } from './nukes';
import { provinces } from './geo';
import { occupationMonth, offerTerms } from './peace';
import { buildAgency, intelMonth, operate } from './intel';
import { driftSupport, FAMILIES, rulingFamily } from './politics';
import { askHelp, atWar, considerWar, declareWar, sectorMove, setFocus, setOperation, makePeace, order, foesOf, peaceChance, controllerOf, sideOf, warDay, warMonth, warOf } from './war';
import type { Command, World } from './types';

const powers = new WeakMap<World, { month: number; ids: string[] }>();
/** Die 25 größten Volkswirtschaften, monatsweise bestimmt. */
function greatPowers(w: World): string[] {
  const d = dateOf(w.day);
  const month = d.getUTCFullYear() * 12 + d.getUTCMonth();
  let hit = powers.get(w);
  if (hit?.month !== month) {
    // Stand zum Monatsersten, damit ein geladener Spielstand gleich weiterläuft.
    hit = { month, ids: Object.keys(w.nations).sort((a, b) => w.nations[b].gdp - w.nations[a].gdp).slice(0, 25) };
    powers.set(w, hit);
  }
  return hit.ids;
}

/** Ein Tag. */
/** Eigene Gebiete, die nach dem Krieg noch ein Bündnispartner hält, gehen zurück. */
function returnHomeland(w: World) {
  const me = w.player;
  if (!me) return;
  const back = [...new Set([...Object.keys(w.control), ...Object.keys(w.owner)].map(Number))].filter((p) => {
    const holder = w.control[p] ?? w.owner[p] ?? provinces()[p].owner;
    return provinces()[p].owner === me && holder !== me && relation(w, me, holder).pact;
  });
  if (back.length) annex(w, me, back);
}

/** Wer an einer Sperrzone liegt oder sie besetzt hat, bekommt von dort zu hören. */
function zoneMonth(w: World) {
  const me = w.player;
  if (!me || w.delegate || w.mails.some((m) => m.kind === 'card' && !m.answer && m.card! in ZONE_CARDS)) return;
  const near = Object.keys(w.seized).some((p) => (w.owner[+p] ?? provinces()[+p].owner) === me) || zones(w).some((z) => borders(w, me, z));
  if (!near || random(w) > 0.2) return;
  const ids = Object.keys(ZONE_CARDS).filter((id) => !w.seen.includes(id));
  if (!ids.length) return;
  const id = ids[Math.floor(random(w) * ids.length)];
  w.seen = [...w.seen, id].slice(-8);
  present(w, id);
}

export function tick(w: World) {
  // Nur eine Kapitulation hält die Zeit an, deren Bedingungen noch offen sind.
  if (w.card) { present(w, w.card.id, w.card.other); delete w.card; }
  if (w.wars.some((x) => x.surrender)) return;
  w.day++;
  const first = dateOf(w.day).getUTCDate() === 1;
  if (first) {
    // Verhältnisse pendeln langsam zu ihrem Grundwert zurück.
    for (const r of Object.values(w.relations)) {
      const anchor = r.pact ? Math.max(r.base, 45) : r.trade ? Math.max(r.base, 15) : r.sanctions.length ? Math.min(r.base, -35) : r.base;
      r.value = clamp(r.value + (anchor - r.value) * 0.04, -100, 100);
    }
    monthlyEconomy(w);
    monthlyEvents(w);
    mindMonth(w);
    warMonth(w);
    driftSupport(w);
    advisorMonth(w);
    intelMonth(w);
    treatyMonth(w);
    occupationMonth(w);
    blocMonth(w);
    garrisonMonth(w);
    resistanceMonth(w);
    armsMonth(w);
    researchMonth(w);
    civilMonth(w);
    integrationMonth(w);
    diplomacyMonth(w);
    voteMonth(w);
    wedgeMonth(w);
    nukeMonth(w);
    falloutMonth(w);
    zoneMonth(w);
    surgeMonth(w);
    returnHomeland(w);
    secessionMonth(w);
    tensionMonth(w);
    expireCards(w);
    drawCard(w);
  }
  yearly(w);
  elections(w);
  warDay(w);
  buildDay(w);
  conferenceDay(w);
  pruneMails(w);
  // Jeder Staat denkt ungefähr alle zwei bis drei Monate nach, große öfter.
  const ids = Object.keys(w.nations);
  const big = greatPowers(w);
  ids.forEach((id, i) => {
    const n = w.nations[id];
    const every = big.includes(id) ? 30 : 75;
    if ((w.day + i) % every !== 0) return;
    if (id === w.player && !w.delegate) return;
    const threatened = (w.neighbors[id] ?? []).some((x) => (w.relations[id < x ? `${id}|${x}` : `${x}|${id}`]?.value ?? 0) < -55);
    aiBudget(n, threatened);
    // Was sich bei anderen bewährt hat, färbt den Haushalt.
    for (const [k, v] of Object.entries(budgetStyle(w, id))) n.budget[k as keyof typeof n.budget] += v!;
    // Die regierende Richtung färbt den Haushalt.
    const family = rulingFamily(n);
    if (family) for (const [k, v] of Object.entries(FAMILIES[family].budget)) n.budget[k as keyof typeof n.budget] += v;
    if (warOf(w, id)) n.budget = { industry: 20, social: 35, military: 40, research: 10 };
    aiTurn(w, id, big);
    considerWar(w, id);
  });
}

export function command(w: World, c: Command) {
  run(w, c);
  pruneMails(w);
}

function run(w: World, c: Command) {
  const player = w.player;
  if (!player) return;
  if (c.type === 'dissolve') { dissolve(w, player, c.bloc); return; }
  if (c.type === 'expel') { motion(w, player, c.bloc, c.target); return; }
  if (c.type === 'wedge') { drive(w, player, c.bloc, c.target, c.how); return; }
  if (c.type === 'offer') { const war = w.wars.find((x) => x.id === c.war); if (war) offerHelp(w, war, player, c.friend, c.how); return; }
  if (c.type === 'politic') { politic(w, player, c.target, c.how); return; }
  if (c.type === 'reclaim') { reclaim(w, player, c.origin, c.holder, c.how); return; }
  if (c.type === 'rebels') { const war = w.wars.find((x) => x.id === c.war); if (war) negotiate(w, war, player, c.deal); return; }
  if (c.type === 'policy') { if (c.policy) w.policies[c.origin] = c.policy; else delete w.policies[c.origin]; return; }
  if (c.type === 'handover') { handOver(w, player, c.origin, c.to); return; }
  if (c.type === 'assign') {
    const why = assign(w, player, c.plan);
    if (why) w.news.push({ day: w.day, kind: 'krieg', text: why, ids: [player] });
    return;
  }
  if (c.type === 'doctrine') { const war = w.wars.find((x) => x.id === c.war); if (war) adopt(w, war, player, c.doctrine); return; }
  if (c.type === 'forget') { w.mind = freshMind(); for (const x of w.wars) for (const p of Object.values(x.plan ?? {})) { p.doctrine = undefined; p.effect = undefined; } return; }
  if (c.type === 'conference') {
    if (c.act === 'claim') claim(w, c.regions, c.to);
    else if (c.act === 'redraw') redraw(w, c.how);
    else if (c.act === 'shift') moveBorder(w, c.from, c.to, c.count);
    else if (c.act === 'convene') convene(w, player, c.origin);
    else conclude(w);
    return;
  }
  if (c.type === 'build') { build(w, player, c.kind, c.count); return; }
  if (c.type === 'cancelBuild') { cancelBuild(w, player, c.id); return; }
  if (c.type === 'plant') { plant(w, player, c.province, c.kind); return; }
  if (c.type === 'levy') { levy(w, player, c.origin); return; }
  if (c.type === 'volunteers') { volunteers(w, player, c.ally); return; }
  if (c.type === 'measure') { enact(w, player, c.key); return; }
  if (c.type === 'upgrade') { upgrade(w, player, c.province, c.upgrade); return; }
  if (c.type === 'tactic') { w.tactics[c.province] = c.tactic; return; }
  if (c.type === 'seize') { seize(w, player, c.province); return; }
  if (c.type === 'surge') { startSurge(w, player, c.kind); return; }
  if (c.type === 'action') act(w, player, c.target, c.kind, random(w));
  else if (c.type === 'budget') w.nations[player].budget = { ...c.budget };
  else if (c.type === 'delegate') w.delegate = c.on;
  else if (c.type === 'card') answer(w, c.choice);
  else if (c.type === 'spy') operate(w, player, c.target, c.op);
  else if (c.type === 'agency') buildAgency(w, player);
  else if (c.type === 'rename') rename(w, player, c.name);
  else if (c.type === 'regime') changeRegime(w, player);
  else if (c.type === 'garrison') setGarrison(w, player, c.origin, c.count);
  else if (c.type === 'bloc') { if (c.move === 'apply') apply(w, player, c.bloc); else leave(w, player, c.bloc); }
  else if (c.type === 'terms') {
    const war = w.wars.find((x) => x.id === c.war);
    if (!war || peaceWait(w, war) > 0) return;
    offerTerms(w, war, player, c.terms);
    if (w.wars.includes(war)) w.treaties[`peace|${war.id}`] = w.day;
  }
  else if (c.type === 'cede') offerCession(w, player, c.target, c.pay);
  // Eigenes besetztes Land verkaufen: Der Besatzer zahlt, die Grenze verschiebt sich.
  else if (c.type === 'sell') { if (!atWar(w, player, c.target)) cede(w, c.target, player, price(w, c.target, player)); }
  else if (c.type === 'operation' || c.type === 'focus' || c.type === 'sector') {
    const war = w.wars.find((x) => x.id === c.war);
    if (!war) return;
    if (c.type === 'operation') setOperation(war, player, c.op);
    else if (c.type === 'focus') setFocus(war, player, c.province);
    else sectorMove(w, war, player, c.province, c.move);
  } else if (c.type === 'ask') {
    const war = w.wars.find((x) => x.id === c.war);
    if (war) askHelp(w, war, player, c.ally, c.help);
  }
  else if (c.type === 'war') { if (declareWar(w, player, c.target)) w.attacked = true; }
  else if (c.type === 'generals') {
    w.generals = c.on;
    if (c.on) for (const a of w.armies) if (a.nation === player) a.manual = false;
  } else if (c.type === 'order') {
    const mine = w.armies.filter((a) => a.nation === player && c.armies.includes(a.id));
    let refused: string | null = null;
    for (const a of mine) {
      const why = order(w, a, c.to, c.via);
      if (why) refused = why;
      else { a.manual = true; a.garrison = undefined; }
    }
    if (refused) w.news.push({ day: w.day, kind: 'krieg', text: refused, ids: [player] });
  } else if (c.type === 'research') startResearch(w, player, c.project);
  else if (c.type === 'nuke') strike(w, player, c.target);
  else if (c.type === 'integrate') integrate(w, player, c.region);
  else if (c.type === 'mail') answerMail(w, c.id, c.choice);
  else if (c.type === 'read') { for (const m of w.mails) if (m.box === c.box) m.read = true; }
  else if (c.type === 'support') { const war = w.wars.find((x) => x.id === c.war); if (war) aidFriend(w, war, player, c.friend, c.how); }
  else if (c.type === 'pledge') askPledge(w, player, c.friend, c.target);
  else if (c.type === 'found') found(w, player, c.name, c.invited);
  else if (c.type === 'invite') invite(w, player, c.bloc, c.who);
  else if (c.type === 'disband') {
    const gone = w.armies.filter((a) => a.nation === player && c.armies.includes(a.id));
    for (const a of gone) { w.nations[player].manpower += a.strength * 50; const war = warOf(w, player); if (war && marches(a)) war.quota[player] = Math.max(0, war.quota[player] - 1); }
    w.armies = w.armies.filter((a) => !gone.includes(a));
  } else if (c.type === 'spread') {
    // Gewählte Verbände gleichmäßig auf die eigene Front verteilen.
    const foes = foesOf(w, player);
    const front = provinces().flatMap((q, i) => (controllerOf(w, i) === player && q.n.some((x) => foes.includes(controllerOf(w, x))) ? [i] : []));
    w.armies.filter((a) => a.nation === player && c.armies.includes(a.id) && marches(a) && !a.garrison).forEach((a, i) => {
      if (front.length && !order(w, a, front[i % front.length])) a.manual = true;
    });
  } else {
    const war = w.wars.find((x) => x.id === c.war);
    if (!war || !sideOf(war, player) || peaceWait(w, war) > 0) return;
    if (random(w) * 100 < peaceChance(w, war, player, c.kind).percent) makePeace(w, war, c.kind, player);
    else {
      w.treaties[`peace|${war.id}`] = w.day;
      w.news.push({ day: w.day, kind: 'krieg', text: `Dein Friedensangebot wurde abgelehnt. Die Gegenseite verhandelt erst in ${PEACE_WAIT} Tagen wieder.`, ids: [player] });
    }
  }
}
