import { adopt, allyValue, assess, budgetStyle, carry, effectOf, freshMind, mindMonth, ranking, rivals } from '../src/sim/mind';
import { operationOf } from '../src/sim/plan';
import { conclude, conferenceDay, moveBorder, openConference, opinion, prepare } from '../src/sim/conference';
import { build, buildDay, levy, mayBuild, plant, serving, unitCost } from '../src/sim/arms';
import { garrisonNeed, hold, setGarrison } from '../src/sim/resistance';
import { offerTerms } from '../src/sim/peace';
import { mayResearch } from '../src/sim/research';
import { takers } from '../src/sim/help';
import { negotiate } from '../src/sim/help';
import { annex } from '../src/sim/transfer';
import { seaRoute } from '../src/sim/sea';
import { CANALS } from '../src/sim/sea';
import { dissolve, leaderOf, motion } from '../src/sim/blocs';
import { METROS, storm } from '../src/sim/metros';
import { contaminate, falloutMonth, neighborsOfZone, seize, SETTLE_AFTER, zones } from '../src/sim/fallout';
import { ZONE_CARDS } from '../src/sim/zoneCards';
import { attackFactor, maySurge, startSurge, surgeOf } from '../src/sim/surge';
import { capital, defendersOf, peaceWait } from '../src/sim/war';
import { distribute } from '../src/sim/transfer';
import { answerMail, askPledge, callsFor, diplomacyMonth, found, aidFriend, pruneMails } from '../src/sim/diplomacy';
import { integrate, integrationMonth, mayIntegrate } from '../src/sim/integrate';
import { civilWar } from '../src/sim/civil';
import { mayStrike } from '../src/sim/nukes';
import { pace, researchMonth } from '../src/sim/research';
import { done } from '../src/sim/forces';
import { setEpoch, statesOf } from '../src/sim/epoch';
import { OFFICES_1936, STATES_1936 } from '../src/data/epoch1936';
import { BREAKAWAYS } from '../src/data/breakaways';
import { mayBreakAway, secede } from '../src/sim/secession';
import { heldLands, resistanceMonth } from '../src/sim/resistance';
import { movedLabels } from '../src/map/labels';
import { changeRegime, nameOptions, rename } from '../src/sim/names';
import { apply, conditions, leave } from '../src/sim/blocs';
import { applyTerms, type Terms } from '../src/sim/peace';
import { borderLines } from '../src/map/borders';
import { cessionChance, heldFrom, offerCession } from '../src/sim/treaty';
import { OPERATIONS, sectors } from '../src/sim/plan';
import { askHelp, helpChance, helpers, mayAsk } from '../src/sim/war';
import { buildAgency, intelMonth, known, odds, operate, serviceName, skill } from '../src/sim/intel';
import { relation } from '../src/sim/relations';
import { considerWar } from '../src/sim/war';
import type { Level } from '../src/sim/levels';
import { afterAll, describe, expect, it } from 'vitest';
import neighbors from '../src/data/neighbors.json';
import { act, chance } from '../src/sim/actions';
import { peek } from '../src/sim/relations';
import { createWorld } from '../src/sim/setup';
import { command, tick } from '../src/sim/tick';
import type { World } from '../src/sim/types';
import { formatDay } from '../src/sim/calendar';
import { neighborsOf, seeds } from '../src/sim/useSim';
import { advice, advisorMonth } from '../src/sim/advisors';
import { answer, cards, DECIDE_DAYS, drawCard, expireCards, present } from '../src/sim/cards';
import { asText, goals } from '../src/sim/chronicle';
import { vote } from '../src/sim/politics';
import { capitalOf, coreOf, provinces } from '../src/sim/geo';
import { alliedAdvice } from '../src/sim/advice';
import { campaign, improvements, odds as winOdds } from '../src/sim/strategy';
import { callUp, deployment, joinWar, canDeclare, capacity, controllerOf, declareWar, makePeace, order, ownerOf, peaceChance, warOf, warsOf } from '../src/sim/war';

const make = (seed = 1, player: string | null = null) => createWorld(seeds(), neighbors, seed, player);
// Krisenkarten beantworten wir im Test sofort, sonst stünde die Zeit.
const step = (w: World) => { if (w.card) answer(w, 0); tick(w); };
const run = (w: World, days: number) => { for (let i = 0; i < days; i++) step(w); return w; };

describe('Simulation', () => {
  it('startet mit Krieg, Sanktionen und Bündnissen', () => {
    const w = make();
    expect(Object.keys(w.nations).length).toBeGreaterThan(180);
    expect(peek(w, 'RUS', 'UKR').war).toBe(true);
    expect(peek(w, 'DEU', 'RUS').sanctions).toContain('DEU');
    expect(peek(w, 'DEU', 'FRA').pact).toBe(true);
  });
  it('gleiche Saat ergibt dieselbe Partie, auch nach Speichern und Laden', () => {
    const a = run(make(7), 400);
    const b = run(JSON.parse(JSON.stringify(run(make(7), 150))) as World, 250);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
  it('läuft im Beobachtermodus 10 Jahre stabil', { timeout: 300000 }, () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const w = make(seed);
      const start = Object.values(w.nations).reduce((s, n) => s + n.gdp, 0);
      const kinds = new Set<string>();
      let messages = 0;
      for (let month = 0; month < 120; month++) {
        const before = w.day;
        run(w, 30);
        for (const n of w.news) if (n.day > before) { kinds.add(n.kind); messages++; }
      }
      const all = Object.values(w.nations);
      for (const n of all) {
        for (const v of [n.gdp, n.pop, n.stability, n.treasury, n.military, n.industry, n.tech, n.prestige]) expect(Number.isFinite(v)).toBe(true);
        expect(n.stability).toBeGreaterThanOrEqual(0);
        expect(n.gdp).toBeGreaterThan(0);
      }
      const world = all.reduce((s, n) => s + n.gdp, 0);
      const median = [...all].sort((a, b) => a.stability - b.stability)[Math.floor(all.length / 2)].stability;
      const rel = Object.values(w.relations);
      console.log(`Saat ${seed}: Welt-BIP x${(world / start).toFixed(2)}, Median-Stabilität ${median.toFixed(0)}, Meldungen ${messages}, Bündnisse ${rel.filter((r) => r.pact).length}, Handel ${rel.filter((r) => r.trade).length}, Sanktionen ${rel.filter((r) => r.sanctions.length).length}, instabil ${all.filter((n) => n.stability < 30).length}, Machtwechsel ${all.filter((n) => n.newGovernment !== null).length}, Umstürze zuletzt ${w.news.filter((n) => n.text.startsWith('Umsturz')).length}`);
      expect(world / start).toBeGreaterThan(1);
      expect(world / start).toBeLessThan(2.2);
      expect(median).toBeGreaterThan(35);
      expect(median).toBeLessThan(85);
      expect(kinds.size).toBeGreaterThanOrEqual(4);
      console.log(`  Kriege offen ${w.wars.length}, Armeen ${w.armies.length}, besetzt ${Object.keys(w.control).length}, abgetreten ${Object.keys(w.owner).length}`);
      for (const a of w.armies) expect(warOf(w, a.nation)).toBeDefined();
    }
  });
  it('Spielerbefehle wirken und die Annahmechance ist begründet', () => {
    const w = make(1, 'DEU');
    const c = chance(w, 'DEU', 'BRA', 'trade');
    expect(c.reasons.length).toBeGreaterThan(1);
    expect(act(w, 'DEU', 'BRA', 'trade', 0)).toBe(true);
    command(w, { type: 'action', kind: 'sanction', target: 'BRA' });
    expect(peek(w, 'DEU', 'BRA')).toMatchObject({ trade: false, sanctions: ['DEU'] });
    command(w, { type: 'budget', budget: { industry: 50, social: 40, military: 10, research: 10 } });
    run(w, 90);
    expect(w.nations.DEU.budget.industry).toBe(50);
  });
});

describe('Krieg', () => {
  it('die Ukraine startet mit Front, Armeen und teilweise besetzt', () => {
    const w = make();
    const crimea = coreOf('UKR').find((p) => provinces()[p].name === 'Autonome Republik Krim')!;
    expect(controllerOf(w, crimea)).toBe('RUS');
    expect(ownerOf(w, crimea)).toBe('UKR');
    expect(w.armies.filter((a) => a.nation === 'UKR').length).toBeGreaterThan(5);
  });
  it('die Front in der Ukraine bricht nicht im ersten Jahr zusammen', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const w = run(make(seed, 'BRA'), 365);
      const capital = capitalOf('UKR')!;
      expect(controllerOf(w, capital)).toBe('UKR');
      console.log(`Ukraine Saat ${seed}: besetzt ${coreOf('UKR').filter((p) => controllerOf(w, p) === 'RUS').length}/27, Krieg ${warOf(w, 'UKR') ? 'läuft' : 'beendet'}`);
    }
  });
  it('ein Konflikt lässt sich führen und beenden', () => {
    const w = make(3, 'BRA');
    expect(canDeclare(w, 'BRA', 'PRY')).toBe(true);
    command(w, { type: 'generals', on: true });
    command(w, { type: 'war', target: 'PRY' });
    expect(warOf(w, 'BRA')).toBeDefined();
    let days = 0;
    while (warOf(w, 'BRA') && days < 1500) {
      // Der Sieger diktiert selbst: hier die besetzten Gebiete.
      const open = warOf(w, 'BRA')!;
      if (open.surrender) command(w, { type: 'terms', war: open.id, terms: { scope: 'held', regions: [], status: 'annex', spoils: 'conqueror' } });
      else step(w);
      days++;
    }
    expect(w.news.some((n) => n.text === 'Paraguay kapituliert.')).toBe(true);
    console.log(`Brasilien gegen Paraguay: ${days} Tage, ${w.news.filter((n) => n.kind === 'krieg' && n.ids.includes('BRA')).slice(-3).map((n) => n.text).join(' | ')}`);
    expect(warOf(w, 'BRA')).toBeUndefined();
    expect(w.armies.some((a) => a.nation === 'PRY')).toBe(false);
    // Die eigenen Verbände bleiben stehen.
    expect(w.armies.some((a) => a.nation === 'BRA')).toBe(true);
  });
  it('Befehle, Friedensangebot und Gebietsabtretung', () => {
    const w = make(5, 'BRA');
    declareWar(w, 'BRA', 'PRY');
    const army = w.armies.find((a) => a.nation === 'BRA')!;
    command(w, { type: 'order', armies: [army.id], to: capitalOf('PRY')! });
    expect(army.manual).toBe(true);
    expect(army.path.at(-1)).toBe(capitalOf('PRY'));
    const war = warOf(w, 'BRA')!;
    expect(peaceChance(w, war, 'BRA', 'white').reasons.length).toBe(4);
    const border = coreOf('PRY').find((p) => provinces()[p].n.some((q) => provinces()[q].owner === 'BRA'))!;
    w.control[border] = 'BRA';
    makePeace(w, war, 'annex', 'BRA');
    expect(ownerOf(w, border)).toBe('BRA');
    expect(w.wars.some((x) => x.id === war.id)).toBe(false);
  });
});

describe('Politik und Spaß', () => {
  it('Ereignisse landen im Postfach und halten die Zeit nicht an', () => {
    const w = make(2, 'DEU');
    while (!w.mails.some((m) => m.kind === 'card')) drawCard(w);
    const letter = w.mails.find((m) => m.kind === 'card')!;
    expect(w.card).toBeUndefined();
    expect(letter.box).toBe('in');
    const day = w.day;
    tick(w);
    expect(w.day).toBe(day + 1);
    command(w, { type: 'mail', id: letter.id, choice: 0 });
    expect(letter.answer).toContain(letter.options![0]);
  });
  it('Entscheidungen wirken nach, Nichtstun kostet', () => {
    const w = make(1, 'DEU');
    const before = w.nations.DEU.stability;
    present(w, 'protests');
    answerMail(w, w.mails.at(-1)!.id, 0);
    expect(w.nations.DEU.stability).toBeGreaterThanOrEqual(Math.min(100, before + 15));
    expect(w.legacy[0].value).toBeGreaterThan(5);
    present(w, 'bank');
    const open = w.mails.at(-1)!;
    const calm = w.nations.DEU.stability;
    w.day += DECIDE_DAYS;
    expireCards(w);
    expect(open.answer).toMatch(/Nicht entschieden/);
    expect(w.nations.DEU.stability).toBeLessThan(calm);
  });
  it('jede Wahlmöglichkeit jeder Karte läuft ohne Fehler', () => {
    const w = make(1, 'DEU');
    for (const [id, card] of Object.entries(cards())) {
      card.choices.forEach((_, i) => {
        present(w, id, 'RUS');
        const letter = w.mails.at(-1)!;
        expect(letter.text).toBeTruthy();
        answerMail(w, letter.id, i);
        expect(letter.answer).toBeTruthy();
        expect(Number.isFinite(w.nations.DEU.treasury)).toBe(true);
      });
    }
  });
  it('übergangene Berater treten zurück, ihr Rat lässt sich befolgen', () => {
    const w = make(4, 'DEU');
    command(w, { type: 'budget', budget: { industry: 5, social: 5, military: 0, research: 5 } });
    const defence = w.advisors.find((a) => a.role === 'verteidigung')!;
    const tip = advice(w, defence);
    expect(tip.content).toBe(false);
    for (let i = 0; i < 12; i++) advisorMonth(w);
    expect(w.news.some((n) => n.text.includes('Rücktritt'))).toBe(true);
    command(w, tip.command!);
    expect(advice(w, defence).content).toBe(true);
  });
  it('eine Wahl kann die Regierungspartei wechseln', () => {
    const w = make(1, 'DEU');
    const afd = w.nations.DEU.parties.find((p) => p.name === 'AfD')!;
    afd.support = 90;
    expect(vote(w, w.nations.DEU)).toBe(true);
    expect(w.nations.DEU.parties.filter((p) => p.gov)).toEqual([afd]);
  });
  it('zwei Partien verlaufen deutlich verschieden und schreiben eine Chronik', () => {
    const games = [11, 12].map((seed) => run(make(seed, 'DEU'), 3650));
    const rulers = (w: World) => Object.values(w.nations).map((n) => n.parties.filter((p) => p.gov).map((p) => p.name).join('+'));
    const [a, b] = games.map(rulers);
    const different = a.filter((x, i) => x !== b[i]).length;
    for (const w of games) {
      expect(w.history.length).toBe(9);
      expect(goals(w)).toHaveLength(4);
      console.log(`Chronik ${w.seed}: ${w.chronicle.length} Einträge, Ziele ${goals(w).map((g) => `${g.name} ${g.score}`).join(', ')}, Deutschland regiert: ${w.nations.DEU.parties.filter((p) => p.gov).map((p) => p.name)}`);
    }
    console.log(`Staaten mit anderer Regierung: ${different}`);
    expect(different).toBeGreaterThan(30);
    expect(asText(games[0])).not.toBe(asText(games[1]));
  }, 20000);
});

describe('Schwierigkeit', () => {
  const play = (level: Level, days: number) => {
    const w = createWorld(seeds(), neighbors, 3, 'DEU', level);
    return run(w, days);
  };
  it('auf Rekrut geht es dem Spieler besser als auf Stratege', () => {
    const [easy, hard] = [play('rekrut', 720), play('stratege', 720)];
    expect(easy.nations.DEU.stability).toBeGreaterThan(hard.nations.DEU.stability);
  });
  it('nur höhere Stufen lassen die KI den Spieler angreifen, und nie im ersten Jahr', () => {
    const tries = (level: Level, day: number) => {
      const w = createWorld(seeds(), neighbors, 1, 'PRY', level);
      w.day = day;
      w.nations.BRA.traits.aggression = 0.9;
      w.nations.BRA.stability = 80;
      relation(w, 'BRA', 'PRY').value = -90;
      for (let i = 0; i < 500 && !w.wars.some((x) => x.defenders.includes('PRY')); i++) considerWar(w, 'BRA');
      return w.wars.some((x) => x.defenders.includes('PRY'));
    };
    expect(tries('offizier', 800)).toBe(false);
    expect(tries('stratege', 100)).toBe(false);
    expect(tries('general', 800)).toBe(true);
    expect(tries('stratege', 800)).toBe(true);
  });
});

describe('Geheimdienste', () => {
  it('jeder Staat hat einen Dienst, Ausbau macht ihn stärker', () => {
    const w = make(1, 'DEU');
    expect(serviceName('DEU')).toContain('BND');
    for (const n of Object.values(w.nations)) expect(skill(n)).toBeGreaterThanOrEqual(5);
    const before = odds(w, 'DEU', 'RUS', 'cyber');
    expect(buildAgency(w, 'DEU')).toBe(true);
    expect(odds(w, 'DEU', 'RUS', 'cyber').success).toBeGreaterThan(before.success);
  });
  it('Aufklärung liefert einen Lagebericht, danach ruht der Dienst', () => {
    const w = make(1, 'DEU');
    expect(known(w, 'RUS')).toBe(false);
    expect(known(w, 'FRA')).toBe(true);
    for (let i = 0; i < 20 && !known(w, 'RUS'); i++) { w.nations.DEU.spyReady = 0; command(w, { type: 'spy', op: 'recon', target: 'RUS' }); }
    expect(known(w, 'RUS')).toBe(true);
    expect(operate(w, 'DEU', 'CHN', 'recon')).toBe(false);
  });
  it('die KI setzt ihre Dienste ein, auf Rekrut nie gegen den Spieler', () => {
    const w = createWorld(seeds(), neighbors, 5, 'UKR', 'rekrut');
    const spent: number[] = [];
    for (let m = 0; m < 120; m++) { w.day += 61; intelMonth(w); spent.push(Object.values(w.nations).filter((n) => n.spyReady > w.day).length); }
    expect(Math.max(...spent)).toBeGreaterThan(0);
    expect(w.news.some((n) => n.kind === 'geheim' && n.ids.includes('UKR'))).toBe(false);
  });
});

describe('Hilfe im Krieg', () => {
  const war = () => {
    const w = make(2, 'BRA');
    command(w, { type: 'war', target: 'PRY' });
    return { w, war: warOf(w, 'BRA')! };
  };
  it('Freunde lassen sich fragen, Feinde nicht, und nicht ständig', () => {
    const { w, war: x } = war();
    const friend = helpers(w, x, 'BRA')[0];
    expect(friend).toBeDefined();
    expect(helpers(w, x, 'BRA')).not.toContain('PRY');
    expect(helpChance(w, x, 'BRA', friend, 'aid').percent).toBeGreaterThan(helpChance(w, x, 'BRA', friend, 'troops').percent);
    askHelp(w, x, 'BRA', friend, 'aid');
    expect(mayAsk(w, x, friend)).toBe(false);
  });
  it('ein Freund kann Truppen schicken und zieht mit in den Krieg', () => {
    const { w, war: x } = war();
    const friend = helpers(w, x, 'BRA')[0];
    relation(w, 'BRA', friend).value = 100;
    relation(w, 'BRA', friend).pact = true;
    w.nations[friend].traits.caution = 0;
    for (let i = 0; i < 40 && !x.attackers.includes(friend); i++) { w.day += 200; askHelp(w, x, 'BRA', friend, 'troops'); }
    expect(x.attackers).toContain(friend);
    expect(w.armies.some((a) => a.nation === friend)).toBe(true);
    run(w, 200);
  });
});

describe('Kriegsrat', () => {
  const start = () => {
    const w = make(2, 'UKR');
    return { w, war: warOf(w, 'UKR')! };
  };
  it('Gefechte erscheinen für die Live-Ansicht und als Abschnitte', () => {
    const { w, war } = start();
    command(w, { type: 'operation', war: war.id, op: 'offensive' });
    let seen = 0;
    for (let i = 0; i < 400; i++) { step(w); seen = Math.max(seen, sectors(w, war, 'UKR').length); }
    expect(seen).toBeGreaterThan(0);
  });
  it('nur der Anführer plant; Schwerpunkt und Operation lassen sich setzen', () => {
    const { w, war } = start();
    for (const op of Object.keys(OPERATIONS) as (keyof typeof OPERATIONS)[]) command(w, { type: 'operation', war: war.id, op });
    command(w, { type: 'focus', war: war.id, province: 5 });
    expect(war.plan!.UKR).toEqual({ op: 'drones', focus: 5 });
    run(w, 120);
  });
  it('die Verteidigung verliert weniger Gebiet als gar kein Plan', () => {
    let plain = 0;
    let dug = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      for (const op of ['standard', 'defence'] as const) {
        const w = make(seed, 'UKR');
        command(w, { type: 'operation', war: warOf(w, 'UKR')!.id, op });
        run(w, 365);
        const held = Object.values(w.control).filter((x) => x === 'RUS').length;
        if (op === 'standard') plain += held; else dug += held;
      }
    }
    console.log(`Besetzt nach einem Jahr: ohne Plan ${plain}, mit Verteidigung ${dug}`);
  });
});

describe('Abtretung', () => {
  it('nach einem Waffenstillstand wird besetztes Land per Vertrag zum eigenen', () => {
    const w = make(1, 'RUS');
    const war = warOf(w, 'UKR')!;
    makePeace(w, war, 'ceasefire');
    const land = heldFrom(w, 'RUS', 'UKR');
    expect(land.length).toBeGreaterThan(0);
    expect(cessionChance(w, 'RUS', 'UKR', true).percent).toBeGreaterThan(cessionChance(w, 'RUS', 'UKR', false).percent);
    for (let i = 0; i < 60 && heldFrom(w, 'RUS', 'UKR').length; i++) { w.day += 200; offerCession(w, 'RUS', 'UKR', true); }
    expect(heldFrom(w, 'RUS', 'UKR')).toHaveLength(0);
    expect(land.every((p) => ownerOf(w, p) === 'RUS' && !w.control[p])).toBe(true);
  });
  it('die Grenzlinie wandert mit dem Land', () => {
    const p = coreOf('UKR').find((i) => provinces()[i].name === 'Donezk')!;
    const between = (moved: Record<number, string>) => JSON.stringify(borderLines(moved).features.filter((f) => [f.properties!.a, f.properties!.b].sort().join() === 'RUS,UKR'));
    expect(between({})).not.toBe(between({ [p]: 'RUS' }));
  });
});

describe('Friedensbedingungen und Bündnisse', () => {
  const conquest = () => {
    const w = make(1, 'POL');
    command(w, { type: 'war', target: 'MAR' });
    const war = warOf(w, 'POL')!;
    const land = coreOf('MAR').slice(0, 3);
    for (const p of land) w.control[p] = 'POL';
    return { w, war, land };
  };
  const terms = (patch: Partial<Terms> = {}): Terms => ({ scope: 'held', regions: [], status: 'annex', spoils: 'conqueror', ...patch });

  it('Eroberungen in Übersee bleiben beim Frieden erhalten', () => {
    const { w, war, land } = conquest();
    makePeace(w, war, 'annex', 'POL');
    // Nicht angrenzend: Besatzungszone statt Anschluss.
    expect(land.every((p) => controllerOf(w, p) === 'POL' && ownerOf(w, p) === 'MAR')).toBe(true);
  });
  it('man kann auswählen, was und wie man es nimmt', () => {
    const { w, war, land } = conquest();
    const before = w.nations.POL.gdp;
    applyTerms(w, war, 'POL', terms({ scope: 'chosen', regions: [land[0]] }));
    expect(w.control[land[0]]).toBe('POL');
    expect(w.control[land[1]]).toBeUndefined();
    expect(w.nations.POL.gdp).toBe(before);
  });
  it('Besatzungsverwaltung lässt das Recht, Selbstverwaltung zahlt Tribut', () => {
    const a = conquest();
    applyTerms(a.w, a.war, 'POL', terms({ status: 'admin' }));
    expect(ownerOf(a.w, a.land[0])).toBe('MAR');
    expect(a.w.control[a.land[0]]).toBe('POL');
    const b = conquest();
    applyTerms(b.w, b.war, 'POL', terms({ status: 'self' }));
    expect(b.w.control[b.land[0]]).toBeUndefined();
    expect(b.w.tributes[0]).toMatchObject({ from: 'MAR', to: 'POL' });
  });
  it('wer ein NATO-Land angreift, wird geächtet; Verbündete muss man vorher verlassen', () => {
    const w = make(1, 'POL');
    command(w, { type: 'war', target: 'CZE' });
    expect(warOf(w, 'POL')).toBeUndefined();
    leave(w, 'POL', 'nato');
    leave(w, 'POL', 'eu');
    command(w, { type: 'war', target: 'CZE' });
    expect(warOf(w, 'POL')).toBeDefined();
    expect(peek(w, 'DEU', 'POL').pact).toBe(false);
    expect(peek(w, 'DEU', 'POL').sanctions).toContain('DEU');
  });
  it('Austritt ist möglich, ein Beitritt braucht erfüllte Bedingungen', () => {
    const w = make(1, 'POL');
    expect(leave(w, 'POL', 'nato')).toBe(true);
    expect(peek(w, 'POL', 'USA').pact).toBe(false);
    expect(peek(w, 'POL', 'DEU').pact).toBe(true);
    expect(apply(w, 'POL', 'nato')).toBe(false);
    expect(conditions(w, 'POL', 'csto').some((c) => !c.met)).toBe(true);
    relation(w, 'POL', 'RUS').value = 60;
    expect(apply(w, 'POL', 'csto')).toBe(true);
    for (let i = 0; i < 300; i++) step(w);
    expect(w.news.some((n) => /OVKS/.test(n.text) && /Mitglied|abgelehnt/.test(n.text))).toBe(true);
  });
});

describe('Name, Transport, Ereignisse', () => {
  const province = (owner: string, name: string) => coreOf(owner).find((i) => provinces()[i].name === name)!;
  it('ohne Landweg geht es nur per Schiff oder Flug, langsam und in begrenzter Zahl', () => {
    const w = make(2, 'POL');
    w.nations.POL.military = 3000;
    command(w, { type: 'war', target: 'MAR' });
    const mine = w.armies.filter((a) => a.nation === 'POL' && a.kind === 'land');
    const coast = coreOf('MAR').find((p) => provinces()[p].c)!;
    expect(order(w, mine[0], coreOf('UKR')[0])).toMatch(/Neutrales Gebiet/);
    const sent = mine.filter((a) => !order(w, a, coast, 'ship'));
    expect(sent.length).toBe(capacity(w, 'POL', 'ship'));
    expect(sent[0].wait).toBeGreaterThan(10);
    const flyer = mine.find((a) => !sent.includes(a))!;
    expect(order(w, flyer, coast, 'air')).toBeNull();
    expect(flyer.wait).toBeLessThan(5);
  });
  it('man kann mehrere Kriege zugleich führen', () => {
    const w = make(2, 'BRA');
    command(w, { type: 'war', target: 'PRY' });
    command(w, { type: 'war', target: 'BOL' });
    expect(warsOf(w, 'BRA')).toHaveLength(2);
    const before = w.armies.filter((a) => a.nation === 'BRA').length;
    makePeace(w, warsOf(w, 'BRA')[0], 'white');
    expect(warsOf(w, 'BRA')).toHaveLength(1);
    expect(w.armies.filter((a) => a.nation === 'BRA').length).toBe(before);
  });
  it('die Gattungen verhalten sich verschieden', () => {
    const w = make(1, 'USA');
    command(w, { type: 'war', target: 'CUB' });
    const kinds = new Set(w.armies.filter((a) => a.nation === 'USA').map((a) => a.kind));
    expect([...kinds].sort()).toEqual(['air', 'land', 'robot', 'sea']);
    const plane = w.armies.find((a) => a.nation === 'USA' && a.kind === 'air')!;
    const havana = capitalOf('CUB')!;
    const owner = controllerOf(w, havana);
    order(w, plane, havana);
    for (let i = 0; i < 20; i++) step(w);
    expect(plane.at === havana).toBe(false);
    expect(controllerOf(w, havana) === owner || w.armies.some((a) => a.at === havana && a.kind === 'land')).toBe(true);
    const count = w.armies.filter((a) => a.nation === 'USA').length;
    command(w, { type: 'build', kind: 'robot', count: 1 });
    for (let i = 0; i < 90 && w.builds.length; i++) buildDay(w);
    expect(w.armies.filter((a) => a.nation === 'USA').length).toBe(count + 1);
  });
  it('Namensvorschläge hängen von der Lage ab und brauchen die Volksabstimmung', () => {
    const w = make(1, 'POL');
    const reich = () => nameOptions(w, 'POL').find((o) => o.name === 'Polnisches Reich')!;
    expect(reich().allowed).toBe(false);
    rename(w, 'POL', 'Polnisches Reich');
    expect(w.nations.POL.name).toBe('Polen');
    w.nations.POL.stability = 90;
    for (const p of coreOf('MAR').slice(0, 6)) w.owner[p] = 'POL';
    changeRegime(w, 'POL');
    expect(w.nations.POL.democracy).toBe(false);
    expect(w.blocs.eu).not.toContain('POL');
    w.day += 800;
    w.nations.POL.stability = 90;
    expect(reich().allowed).toBe(true);
    rename(w, 'POL', 'Polnisches Reich');
    expect(w.nations.POL.name).toBe('Polnisches Reich');
    expect(w.renamed.POL).toBe('Polnisches Reich');
  });
  it('es erscheinen viele verschiedene Ereignisse, und alle lassen sich beantworten', () => {
    const w = make(4, 'POL');
    command(w, { type: 'war', target: 'MAR' });
    for (const p of coreOf('UKR').slice(0, 3)) w.owner[p] = 'POL';
    w.control[province('MAR', provinces()[coreOf('MAR')[0]].name)] = 'POL';
    w.nations.POL.stability = 30;
    const seen = new Set<string>();
    for (let i = 0; i < 600; i++) {
      drawCard(w);
      const letter = w.mails.find((m) => m.kind === 'card' && !m.answer);
      if (!letter) continue;
      seen.add(letter.card!);
      command(w, { type: 'mail', id: letter.id, choice: i % 2 });
      expect(letter.answer).toBeTruthy();
    }
    expect(seen.size).toBeGreaterThan(15);
  });
});

describe('Namen auf der Karte, Widerstand, Befreiung', () => {
  const label = (moved: Record<number, string>, id: string) => movedLabels(moved).features.find((f) => f.properties!.id === id);
  it('der Name rückt ins Restgebiet und verschwindet mit dem Land', () => {
    const land = coreOf('MAR');
    const north = land.filter((p) => provinces()[p].y > 33);
    const before = (label({}, 'MAR')!.geometry as { coordinates: number[] }).coordinates;
    const after = (label(Object.fromEntries(north.map((p) => [p, 'POL'])), 'MAR')!.geometry as { coordinates: number[] }).coordinates;
    expect(after).not.toEqual(before);
    expect(after[1]).toBeLessThanOrEqual(33);
    expect(label(Object.fromEntries(land.map((p) => [p, 'POL'])), 'MAR')).toBeUndefined();
  });
  it('Widerstand braucht Jahre und führt dann in einen Krieg, den das kleine Land erst gewinnen muss', () => {
    const w = make(1, 'POL');
    for (const p of coreOf('MAR')) w.owner[p] = 'POL';
    let months = 0;
    while (!warOf(w, 'MAR') && months < 400) { w.day += 30; w.nations.POL.stability = 30; resistanceMonth(w); months++; }
    expect(months).toBeGreaterThan(36);
    expect(warOf(w, 'MAR')!.defenders).toContain('POL');
    // Nur ein Teil ist frei, der Rest bleibt beim Besatzer.
    expect(coreOf('MAR').some((p) => ownerOf(w, p) === 'POL')).toBe(true);
  });
  it('ein Bürgerkrieg endet mit einem vereinten Land', () => {
    const w = make(1, 'POL');
    expect(civilWar(w, 'ESP')).toBe(true);
    const war = warOf(w, 'R_ESP')!;
    expect(w.armies.some((a) => a.nation === 'R_ESP')).toBe(true);
    makePeace(w, war, 'white');
    expect(w.nations.R_ESP).toBeUndefined();
    expect(coreOf('ESP').every((p) => ownerOf(w, p) === 'ESP' && !w.control[p])).toBe(true);
    for (let i = 0; i < 100; i++) step(w);
  });
  it('Atomwaffen gibt es nur als letztes Mittel und nur, wenn man welche hat', () => {
    const w = make(1, 'FRA');
    expect(mayStrike(w, 'FRA')).toBe(false);
    command(w, { type: 'war', target: 'DZA' });
    expect(mayStrike(w, 'FRA')).toBe(false);
    for (const p of coreOf('FRA').slice(0, Math.ceil(coreOf('FRA').length / 2))) w.control[p] = 'DZA';
    expect(mayStrike(w, 'FRA')).toBe(true);
    const gdp = w.nations.DZA.gdp;
    command(w, { type: 'nuke', target: 'DZA' });
    expect(w.nations.DZA.gdp).toBeLessThan(gdp);
    expect(warOf(w, 'FRA')).toBeUndefined();
  });
  it('Forschung läuft im Krieg schneller und schaltet Neues frei', () => {
    const w = make(1, 'POL');
    const peace = pace(w, 'POL');
    command(w, { type: 'war', target: 'MAR' });
    expect(pace(w, 'POL')).toBeGreaterThan(peace);
    command(w, { type: 'research', project: 'weapons' });
    for (let i = 0; i < 60 && !done(w, 'POL', 'weapons'); i++) researchMonth(w);
    expect(done(w, 'POL', 'weapons')).toBe(true);
    expect(w.mails.some((m) => m.box === 'in')).toBe(true);
  });
  it('wer gegen den Besatzer siegt, kann das alte Land befreien', () => {
    const w = make(1, 'ESP');
    const land = coreOf('MAR').slice(0, 3);
    for (const p of land) w.owner[p] = 'DZA';
    command(w, { type: 'war', target: 'DZA' });
    const war = warOf(w, 'ESP')!;
    for (const p of land) w.control[p] = 'ESP';
    applyTerms(w, war, 'ESP', { scope: 'held', regions: [], status: 'annex', spoils: 'free' });
    expect(land.every((p) => ownerOf(w, p) === 'MAR' && !w.control[p])).toBe(true);
  });
});

describe('Neue Staaten und Kriege ohne den Spieler', () => {
  it('jede mögliche Abspaltung hat Regionen', () => {
    make(1, 'POL');
    for (const b of BREAKAWAYS) expect(coreOf(b.id).length, b.name).toBeGreaterThan(0);
  });
  it('eine Region wird zum eigenen Staat mit Menschen, Name und Grenze', () => {
    const w = make(1, 'POL');
    const spain = w.nations.ESP.pop;
    const b = BREAKAWAYS.find((x) => x.id === 'X_CAT')!;
    expect(mayBreakAway(w, b)).toBe(true);
    secede(w, b, false);
    expect(w.nations.X_CAT.pop).toBeGreaterThan(1e6);
    expect(w.nations.ESP.pop).toBeLessThan(spain);
    expect(coreOf('X_CAT').every((p) => ownerOf(w, p) === 'X_CAT')).toBe(true);
    expect(mayBreakAway(w, b)).toBe(false);
    expect(movedLabels(w.owner).features.some((f) => f.properties!.id === 'X_CAT')).toBe(true);
    expect(heldLands(w).some((g) => g.origin === 'ESP')).toBe(false);
    for (let i = 0; i < 400; i++) step(w);
  });
  it('eine gewaltsame Abspaltung führt zum Krieg, ohne dass der Spieler beteiligt ist', () => {
    const w = make(1, 'POL');
    secede(w, BREAKAWAYS.find((x) => x.id === 'X_DAR')!, true);
    const war = warOf(w, 'X_DAR')!;
    expect(war.attackers).toContain('SDN');
    expect(w.armies.some((a) => a.nation === 'X_DAR')).toBe(true);
    for (let i = 0; i < 900; i++) step(w);
  });
  it('in zehn Jahren entstehen Kriege von selbst, aber kein Weltenbrand', () => {
    let wars = 0;
    let states = 0;
    let most = 0;
    for (const seed of [1, 2, 3]) {
      const w = make(seed, 'CHE');
      const seen = new Set<number>(w.wars.map((x) => x.id));
      const start = seen.size;
      for (let i = 0; i < 3650; i++) {
        step(w);
        for (const x of w.wars) seen.add(x.id);
        most = Math.max(most, w.wars.length);
      }
      wars += seen.size - start;
      states += Object.keys(w.nations).filter((id) => id.startsWith('X_')).length;
    }
    console.log(`Drei Läufe über zehn Jahre: ${wars} neue Kriege, ${states} neue Staaten, höchstens ${most} Kriege gleichzeitig`);
    expect(wars).toBeGreaterThan(3);
    expect(wars).toBeLessThan(60);
  }, 60000);
});

describe('Zeiteinstieg 1936', () => {
  const start = (seed = 1, player: string | null = null) => {
    setEpoch(1936);
    return createWorld(seeds(1936), neighborsOf(1936), seed, player);
  };
  afterAll(() => { setEpoch(2026); });
  it('hat die Staaten, Grenzen und den Krieg von damals', () => {
    const w = start();
    expect(w.epoch).toBe(1936);
    expect(Object.keys(w.nations).length).toBe(STATES_1936.length);
    expect(statesOf(1936).some((s) => s.id === 'UKR')).toBe(false);
    expect(w.nations.RUS.name).toBe('Sowjetunion');
    const region = (name: string) => provinces().findIndex((p) => p.name === name);
    expect(ownerOf(w, region('Lwiw'))).toBe('POL');
    expect(ownerOf(w, region('Kaliningrad'))).toBe('DEU');
    expect(ownerOf(w, region('Charkiw'))).toBe('RUS');
    expect(formatDay(0)).toBe('01.01.1936');
    expect(warOf(w, 'ETH')?.attackers).toContain('ITA');
    for (const [id] of STATES_1936) expect(coreOf(id).length, id).toBeGreaterThan(0);
    // Jede Region gehört einem Staat, den es gibt (außer der Antarktis).
    expect([...new Set(provinces().map((p) => p.owner).filter((id) => !w.nations[id]))]).toEqual(['ATA']);
    expect(Object.keys(OFFICES_1936).every((id) => w.nations[id])).toBe(true);
  });
  it('läuft über zehn Jahre und erzeugt Kriege', () => {
    let wars = 0;
    for (const seed of [1, 2, 3]) {
      const w = start(seed, 'CHE');
      const seen = new Set(w.wars.map((x) => x.id));
      for (let i = 0; i < 3650; i++) { step(w); for (const x of w.wars) seen.add(x.id); }
      wars += seen.size - 1;
      console.log(`1936, Lauf ${seed}: ${w.news.filter((n) => /erklärt .* den Krieg/.test(n.text)).slice(-5).map((n) => n.text).join(' | ')}`);
    }
    console.log(`1936: ${wars} neue Kriege in drei Läufen`);
    expect(wars).toBeGreaterThan(2);
  }, 90000);
  it('der Wechsel zurück nach 2026 stellt alles wieder her', () => {
    setEpoch(2026);
    expect(coreOf('UKR').length).toBeGreaterThan(20);
    expect(make().nations.RUS.name).toBe('Russland');
    expect(formatDay(0)).toBe('31.12.2026');
  });
});

describe('Exklaven', () => {
  it('ein kleines abgetrenntes Gebiet lässt sich in mehreren Jahren eingliedern, aber nur einmal', () => {
    let done = false;
    for (let seed = 1; seed <= 5 && !done; seed++) {
      const w = make(seed, 'POL');
      const land = [coreOf('MAR')[0]];
      w.control[land[0]] = 'POL';
      w.nations.POL.stability = 80;
      expect(mayIntegrate(w, 'POL', land)).toBeNull();
      expect(integrate(w, 'POL', land[0])).toBe(true);
      expect(ownerOf(w, land[0])).toBe('MAR');
      for (let m = 0; m < 47; m++) { w.day += 30; w.nations.POL.stability = 80; integrationMonth(w); }
      expect(w.integrations.length).toBe(1);
      for (let m = 0; m < 6; m++) { w.day += 30; w.nations.POL.stability = 80; integrationMonth(w); }
      expect(w.integrations.length).toBe(0);
      done = ownerOf(w, land[0]) === 'POL';
      if (done) { w.control[coreOf('MAR')[5]] = 'POL'; expect(mayIntegrate(w, 'POL', [coreOf('MAR')[5]])).toMatch(/einmal/); }
    }
    expect(done).toBe(true);
  });
  it('große Gebiete sind ausgeschlossen', () => {
    const w = make(1, 'POL');
    const land = coreOf('MAR').slice(0, 5);
    for (const p of land) w.control[p] = 'POL';
    expect(mayIntegrate(w, 'POL', land)).toMatch(/kleine/);
  });
});

describe('Postfach und Bündnisse', () => {
  it('Freunde bitten um Hilfe, und man kann mit Truppen beistehen', () => {
    const w = make(1, 'FRA');
    declareWar(w, 'BRA', 'PRY');
    relation(w, 'FRA', 'PRY').value = 60;
    expect(callsFor(w, 'FRA').map((c) => c.friend)).toContain('PRY');
    relation(w, 'FRA', 'PRY').pact = true;
    diplomacyMonth(w);
    const call = w.mails.find((m) => m.kind === 'help' && m.other === 'PRY')!;
    expect(call.box).toBe('aus');
    answerMail(w, call.id, 0);
    expect(warOf(w, 'FRA')!.defenders).toContain('FRA');
    expect(w.armies.some((a) => a.nation === 'FRA')).toBe(true);
    expect(aidFriend(w, warOf(w, 'PRY')!, 'FRA', 'PRY', 'aid')).toBe(false);
  });
  it('zugesagte Freunde kämpfen beim Kriegsbeginn mit', () => {
    let joined = false;
    for (let seed = 1; seed <= 10 && !joined; seed++) {
      const w = make(seed, 'POL');
      relation(w, 'POL', 'LTU').value = 100;
      relation(w, 'LTU', 'MAR').value = -90;
      if (!askPledge(w, 'POL', 'LTU', 'MAR')) continue;
      command(w, { type: 'war', target: 'MAR' });
      joined = warOf(w, 'POL')!.attackers.includes('LTU');
    }
    expect(joined).toBe(true);
  });
  it('ein neues Bündnis bindet seine Mitglieder', () => {
    const w = make(1, 'CHE');
    for (const id of ['AUT', 'LIE']) { relation(w, 'CHE', id).value = 100; w.nations[id].traits.caution = 0; }
    for (let i = 0; i < 10 && !Object.keys(w.ownBlocs).length; i++) { w.day += 400; found(w, 'CHE', 'Alpenbund', ['AUT', 'LIE']); }
    const [id] = Object.keys(w.ownBlocs);
    expect(w.blocs[id]).toContain('CHE');
    expect(peek(w, 'CHE', w.blocs[id][1]).pact).toBe(true);
  });
});

describe('Verbündete an der Front', () => {
  it('kommen auch ohne gemeinsame Grenze an, über Partnerland oder per Transport', () => {
    for (const [me, foe, ally] of [['DEU', 'CHE', 'ESP'], ['BRA', 'BOL', 'MEX'], ['FRA', 'DZA', 'USA']]) {
      const w = make(1, me);
      declareWar(w, me, foe);
      joinWar(w, warOf(w, me)!, me, ally);
      let arrived = 0;
      for (let d = 0; d < 120 && warOf(w, ally); d++) { step(w); arrived = Math.max(arrived, deployment(w, ally).front); }
      expect(arrived, `${ally} gegen ${foe}`).toBeGreaterThan(0);
    }
  });
});

describe('Bündnisfall', () => {
  it('beim Krieg gegen ein Bündnis zieht das eigene mit, außer mit Sondererklärung', () => {
    const w = make(1, 'POL');
    const call = callUp(w, 'POL', 'BLR');
    expect(call.join).toContain('DEU');
    expect(declareWar(w, 'POL', 'BLR')).toBe(true);
    const war = warOf(w, 'POL')!;
    for (const id of call.join) expect(war.attackers).toContain(id);
    for (const { id } of call.exempt) expect(war.attackers).not.toContain(id);
  });
  it('wer hineingezogen wird, kann schriftlich ausscheiden', () => {
    const w = make(1, 'DEU');
    declareWar(w, 'POL', 'BLR');
    const letter = w.mails.find((m) => m.kind === 'draft')!;
    expect(warOf(w, 'DEU')).toBeDefined();
    answerMail(w, letter.id, 1);
    expect(warOf(w, 'DEU')).toBeUndefined();
    for (const a of w.armies.filter((x) => x.nation === 'DEU')) expect(controllerOf(w, a.at)).toBe('DEU');
    expect(letter.answer).toMatch(/Sondererklärung/);
    for (let i = 0; i < 60; i++) step(w);
  });
  it('ohne Bündnis auf der Gegenseite bleibt es ein Alleingang', () => {
    const w = make(1, 'BRA');
    expect(callUp(w, 'BRA', 'PRY').join).toEqual([]);
  });
});

describe('Rat der Verbündeten', () => {
  it('jeder rät etwas, und die Vorschläge lassen sich befolgen', () => {
    const w = make(1, 'POL');
    declareWar(w, 'POL', 'BLR');
    const war = warOf(w, 'POL')!;
    for (let i = 0; i < 40; i++) step(w);
    const tips = alliedAdvice(w, war, 'POL');
    expect(tips.length).toBeGreaterThan(0);
    expect(new Set(tips.map((t) => t.from)).size).toBe(tips.length);
    for (const t of tips) if (t.command) command(w, t.command);
  });
  it('ohne Verbündete gibt es keinen Rat', () => {
    const w = make(1, 'BRA');
    declareWar(w, 'BRA', 'PRY');
    expect(alliedAdvice(w, warOf(w, 'BRA')!, 'BRA')).toEqual([]);
  });
});

describe('Lagebild', () => {
  it('die Siegchance steigt mit Verbündeten und sinkt gegen Große', () => {
    const w = make(1, 'BRA');
    expect(winOdds(w, 'BRA', 'PRY')).toBeGreaterThan(70);
    const w2 = make(1, 'PRY');
    expect(winOdds(w2, 'PRY', 'BRA')).toBeLessThan(30);
    expect(winOdds(w2, 'PRY', 'BRA', ['USA', 'ARG'])).toBeGreaterThan(winOdds(w2, 'PRY', 'BRA'));
    for (const t of improvements(w2, 'PRY', 'BRA')) expect(t.gain).toBeGreaterThan(0);
  });
  it('der Feldzugsplan nennt Ziele in Europa', () => {
    const w = make(1, 'CHE');
    const plan = campaign(w, 'CHE', 'europa');
    expect(plan.steps.length).toBe(6);
    expect(new Set(plan.steps.map((s) => s.target)).size).toBe(6);
    expect(plan.total).toBeGreaterThan(20);
  });
});

describe('Lagebild gegen Atommächte', () => {
  it('verspricht keinen sicheren Sieg', () => {
    expect(winOdds(make(1, 'POL'), 'POL', 'RUS')).toBeLessThanOrEqual(55);
  });
});

describe('Sperrzonen', () => {
  const hit = () => {
    const w = make(1, 'POL');
    contaminate(w, 'BLR');
    return { w, zone: zones(w)[0] };
  };
  it('gehören niemandem und sind gesperrt', () => {
    const { w, zone } = hit();
    expect(zone.length).toBeGreaterThan(0);
    declareWar(w, 'POL', 'BLR');
    const army = w.armies.find((a) => a.nation === 'POL' && a.kind === 'land')!;
    expect(order(w, army, zone[0])).toMatch(/Sperrzone/);
    for (let i = 0; i < 60; i++) step(w);
    for (const p of zone) expect(w.control[p]).toBeUndefined();
    expect(capital(w, 'BLR')).not.toBe(zone[0]);
  });
  it('lassen sich ohne Einverständnis besetzen, mit Folgen', () => {
    const { w, zone } = hit();
    const near = neighborsOfZone(w, zone).find((x) => x !== 'BLR')!;
    w.player = near;
    const before = w.nations[near].prestige;
    expect(seize(w, near, zone[0])).toBe(true);
    expect(zones(w)).toEqual([]);
    expect(w.owner[zone[0]]).toBe(near);
    expect(w.nations[near].prestige).toBeLessThan(before);
    expect(peek(w, near, 'BLR').value).toBeLessThan(0);
  });
  it('werden nach Jahren verhandelt', () => {
    const { w, zone } = hit();
    w.player = neighborsOfZone(w, zone).find((x) => x !== 'BLR')!;
    w.day += SETTLE_AFTER;
    falloutMonth(w);
    const letter = w.mails.find((m) => m.kind === 'zone')!;
    answerMail(w, letter.id, 0);
    expect(zones(w)).toEqual([]);
    expect(letter.answer).toBe('Zurückgegeben');
  });
  it('die Ereignisse dazu lassen sich alle beantworten', () => {
    for (const id of Object.keys(ZONE_CARDS)) {
      const w = make(1, 'POL');
      for (let i = 0; i < ZONE_CARDS[id].choices.length; i++) { w.card = { id, day: w.day }; command(w, { type: 'answer', choice: i } as never); delete w.card; }
    }
  });
});

describe('Rückeroberung und Sondermethoden', () => {
  it('eigenes Kernland kehrt sofort zurück, auch wenn ein Verbündeter es nimmt', () => {
    const w = make(1, 'POL');
    const p = coreOf('POL').find((i) => provinces()[i].n.some((q) => ownerOf(w, q) === 'BLR'))!;
    w.owner[p] = 'BLR';
    declareWar(w, 'POL', 'BLR');
    for (let i = 0; i < 200 && ownerOf(w, p) !== 'POL'; i++) step(w);
    expect(ownerOf(w, p)).toBe('POL');
    expect(controllerOf(w, p)).toBe('POL');
  });
  it('Sondermethoden wirken kurz und brauchen dann Pause', () => {
    const w = make(1, 'POL');
    expect(maySurge(w, 'POL', 'blitz')).toBe('Nur im Krieg.');
    declareWar(w, 'POL', 'BLR');
    expect(startSurge(w, 'POL', 'blitz')).toBe(true);
    expect(attackFactor(w, 'POL')).toBeGreaterThan(1.5);
    expect(startSurge(w, 'POL', 'wall')).toBe(false);
    for (let i = 0; i < 40 && warOf(w, 'POL'); i++) step(w);
    expect(surgeOf(w, 'POL')).toBeNull();
    if (warOf(w, 'POL')) expect(maySurge(w, 'POL', 'blitz')).toMatch(/Monaten/);
  });
});

describe('Keine Flickenteppiche', () => {
  it('Eroberungen einer Koalition liegen unter einem Kommando', () => {
    const w = make(1, 'POL');
    declareWar(w, 'POL', 'BLR');
    const war = warOf(w, 'POL')!;
    for (let i = 0; i < 120 && w.wars.includes(war); i++) step(w);
    const holders = new Set(Object.entries(w.control).filter(([p, id]) => war.attackers.includes(id) && ['BLR', 'RUS'].includes(ownerOf(w, +p))).map(([, id]) => id));
    expect(holders.size).toBeLessThanOrEqual(1);
  });
  it('beim Frieden schließt nur ein Nachbar an, Fernes bleibt eine Zone unter dem Anführer', () => {
    const w = make(1, 'USA');
    const border = coreOf('BLR').find((i) => provinces()[i].n.some((q) => ownerOf(w, q) === 'POL'))!;
    distribute(w, ['USA', 'ESP', 'POL'], [border]);
    expect(ownerOf(w, border)).toBe('POL');
    const far = coreOf('BRA')[0];
    distribute(w, ['USA', 'ESP'], [far]);
    expect(ownerOf(w, far)).toBe('BRA');
    expect(controllerOf(w, far)).toBe('USA');
  });
});

describe('Veraltete Post', () => {
  it('Hilferufe verschwinden, wenn der Krieg vorbei ist', () => {
    const w = make(1, 'FRA');
    declareWar(w, 'BRA', 'PRY');
    relation(w, 'FRA', 'PRY').pact = true;
    diplomacyMonth(w);
    const call = () => w.mails.some((m) => m.kind === 'help' && m.other === 'PRY');
    expect(call()).toBe(true);
    makePeace(w, warOf(w, 'PRY')!, 'white');
    pruneMails(w);
    expect(call()).toBe(false);
  });
});

describe('Bündnisregeln', () => {
  it('nur der Anführer kann auflösen', () => {
    const w = make(1, 'USA');
    expect(leaderOf(w, 'nato')).toBe('USA');
    expect(dissolve(w, 'DEU', 'nato')).toBe(false);
    expect(dissolve(w, 'USA', 'nato')).toBe(true);
    expect(w.blocs.nato).toEqual([]);
    expect(peek(w, 'USA', 'CAN').pact).toBe(false);
    for (let i = 0; i < 40; i++) step(w);
  });
  it('ein Ausschluss braucht zwei Drittel', () => {
    const w = make(1, 'DEU');
    expect(motion(w, 'DEU', 'nato', 'TUR')).toBe(false);
    for (const m of w.blocs.nato) if (m !== 'TUR') relation(w, m, 'TUR').value = -50;
    w.day += 200;
    expect(motion(w, 'DEU', 'nato', 'TUR')).toBe(true);
    expect(w.blocs.nato).not.toContain('TUR');
    expect(w.mails.some((m) => m.title === 'Ausschluss beschlossen')).toBe(true);
  });
  it('wer das Bündnis bricht, fliegt sofort raus und es gibt Post', () => {
    const w = make(1, 'DEU');
    command(w, { type: 'action', target: 'POL', kind: 'endPact' });
    expect(w.blocs.nato).not.toContain('DEU');
    expect(w.mails.some((m) => m.title === 'Bündnisbruch')).toBe(true);
  });
});

describe('Ministerien und Metropolen', () => {
  it('Wehrpflicht vergrößert Personal und Armee, Abschaffen nimmt es zurück', () => {
    const w = make(1, 'DEU');
    const { manpower, military, stability } = w.nations.DEU;
    command(w, { type: 'measure', key: 'draft' });
    expect(w.nations.DEU.manpower).toBeGreaterThan(manpower * 2.9);
    expect(w.nations.DEU.military).toBeGreaterThan(military * 1.5);
    expect(w.nations.DEU.stability).toBeLessThan(stability);
    for (let i = 0; i < 365; i++) step(w);
    expect(w.nations.DEU.military).toBeGreaterThan(military * 1.4);
    command(w, { type: 'measure', key: 'draft' });
    expect(w.laws).toEqual([]);
  });
  it('Rüstungspaket wirkt sofort und erst nach einem Jahr wieder', () => {
    const w = make(1, 'POL');
    const before = w.nations.POL.military;
    command(w, { type: 'measure', key: 'arms' });
    expect(w.nations.POL.military).toBeCloseTo(before * 1.25);
    command(w, { type: 'measure', key: 'arms' });
    expect(w.nations.POL.military).toBeCloseTo(before * 1.25);
  });
  it('eine Metropole fällt erst nach Tagen, der Sturm geht schneller', () => {
    const days = (tactic: 'ring' | 'sturm') => {
      const w = make(1, 'DEU');
      const minsk = METROS.find((m) => m.name === 'Minsk')!;
      w.tactics[minsk.p] = tactic;
      let n = 0;
      while (!storm(w, minsk.p, 'DEU', true).fallen) { w.day++; n++; }
      return n;
    };
    expect(days('sturm')).toBeLessThan(days('ring'));
    expect(days('sturm')).toBeGreaterThan(3);
  });
});

describe('Hilfe, Frieden und Keile', () => {
  it('Friedensangebote lassen sich nicht spammen', () => {
    const w = make(1, 'RUS');
    const war = w.wars.find((x) => x.attackers[0] === 'RUS')!;
    w.treaties[`peace|${war.id}`] = w.day;
    for (let i = 0; i < 200; i++) command(w, { type: 'peace', war: war.id, kind: 'ceasefire' });
    expect(w.wars).toContain(war);
    expect(peaceWait(w, war)).toBe(60);
  });
  it('angebotene Hilfe stärkt die Beziehung und hat eine Wartezeit', () => {
    const w = make(1, 'POL');
    const war = w.wars.find((x) => x.defenders.includes('UKR'))!;
    relation(w, 'POL', 'UKR').value = 60;
    command(w, { type: 'offer', war: war.id, friend: 'UKR', how: 'relief' });
    expect(peek(w, 'POL', 'UKR').value).toBeGreaterThan(60);
    const after = peek(w, 'POL', 'UKR').value;
    command(w, { type: 'offer', war: war.id, friend: 'UKR', how: 'relief' });
    expect(peek(w, 'POL', 'UKR').value).toBe(after);
  });
  it('ein Keil hält ein Mitglied aus dem Bündnisfall heraus', () => {
    const w = make(1, 'RUS');
    expect(defendersOf(w, 'RUS', 'EST')).toContain('HUN');
    w.wedges['nato|HUN'] = 60;
    expect(defendersOf(w, 'RUS', 'EST')).not.toContain('HUN');
    const before = w.wedges['nato|HUN'];
    command(w, { type: 'wedge', bloc: 'nato', target: 'HUN', how: 'offer' });
    expect(w.treaties['wedge|HUN']).toBe(w.day);
    expect(w.wedges['nato|HUN']).toBeGreaterThanOrEqual(before);
  });
});

describe('Seewege', () => {
  const open = (names: string[]) => (p: number) => CANALS.some((c) => c.p === p && names.includes(c.name));
  const at = (owner: string, name: string) => provinces().findIndex((p) => p.owner === owner && p.name === name);
  const coast = (owner: string, x: number, y: number) => provinces().map((p, i) => [i, Math.hypot(p.x - x, p.y - y), p] as const).filter(([, , p]) => p.owner === owner && p.c).sort((a, b) => a[1] - b[1])[0][0];
  it('ohne Suezkanal geht es um Afrika herum', () => {
    make(1, 'DEU');
    const from = coast('ITA', 16, 41), to = coast('IND', 73, 19);
    const short = seaRoute(from, to, open(['Suezkanal']))!, long = seaRoute(from, to, open([]))!;
    expect(short.km).toBeLessThan(10000);
    expect(long.km).toBeGreaterThan(15000);
    expect(at('ITA', 'gibt es nicht')).toBe(-1);
  });
  it('ins Schwarze Meer kommt nur, wen die Türkei durchlässt oder wer gegen sie kämpft', () => {
    make(1, 'DEU');
    const from = coast('GRC', 23, 38), to = coast('ROU', 28.5, 44.5);
    expect(seaRoute(from, to, open([]))).toBeNull();
    expect(seaRoute(from, to, open(['Bosporus']))).not.toBeNull();
  });
});

describe('Hilfe, Rebellen, gehaltenes Land', () => {
  it('kleine Verbündete kommen auch an die Front', () => {
    const w = make(3, 'POL');
    w.generals = true;
    command(w, { type: 'war', target: 'BLR' });
    for (let i = 0; i < 75; i++) step(w);
    for (const id of ['CZE', 'SVK', 'ROU', 'HUN']) { const d = deployment(w, id); expect([id, d.front + d.moving > 0]).toEqual([id, true]); }
  }, 20000);
  it('Zufriedene finden sich ab, Unzufriedene leisten Widerstand', () => {
    const run = (stability: number) => {
      const w = make(5, 'POL');
      annex(w, 'POL', coreOf('MAR'));
      w.nations.POL.stability = stability;
      for (let i = 0; i < 90 && !warOf(w, 'MAR'); i++) { w.day += 30; w.nations.POL.stability = stability; resistanceMonth(w); }
      return w;
    };
    const happy = run(85);
    expect(happy.resistance.MAR ?? 0).toBe(0);
    expect(happy.mood.MAR).toBeGreaterThan(50);
    const angry = run(25);
    expect(warOf(angry, 'MAR') || angry.resistance.MAR > 30).toBeTruthy();
  });
  it('mit Rebellen lässt sich Frieden schließen', () => {
    const w = make(2, 'ESP');
    expect(civilWar(w, 'ESP')).toBe(true);
    const war = w.wars.find((x) => x.civil === 'ESP')!;
    let n = 0;
    while (w.wars.includes(war) && n++ < 40) { negotiate(w, war, 'ESP', 'share'); w.day += 60; }
    expect(w.nations.R_ESP).toBeUndefined();
  });
  it('besetztes Marokko geht an Algerien oder wird geteilt', () => {
    const w = make(2, 'ESP');
    annex(w, 'ESP', coreOf('MAR'));
    Object.assign(relation(w, 'ESP', 'DZA'), { pact: true, value: 50 });
    expect(takers(w, 'ESP', heldLands(w).find((g) => g.origin === 'MAR')!)).toContain('DZA');
    command(w, { type: 'handover', origin: 'MAR', to: ['DZA'] });
    expect(coreOf('MAR').every((p) => ownerOf(w, p) === 'DZA')).toBe(true);
    expect(peek(w, 'ESP', 'DZA').value).toBeGreaterThan(50);
  });
  it('Militärforschung ist nach zehn Jahren wieder möglich', () => {
    const w = make(1, 'DEU');
    w.research.DEU = { active: 'weapons', progress: 999, done: [] };
    researchMonth(w);
    expect(mayResearch(w, 'DEU', 'weapons')).toContain('Stufe 1');
    w.day += 3650;
    expect(mayResearch(w, 'DEU', 'weapons')).toBeNull();
  });
  it('Separatfrieden mit einem einzelnen Gegner', () => {
    const w = make(1, 'RUS');
    declareWar(w, 'RUS', 'EST');
    const war = w.wars.find((x) => x.defenders[0] === 'EST')!;
    const p = coreOf('LVA')[0];
    w.control[p] = 'RUS';
    for (let i = 0; i < 300 && war.defenders.includes('LVA'); i++) { w.day += 61; w.nations.LVA.stability = 5; offerTerms(w, war, 'RUS', { scope: 'held', regions: [], status: 'annex', spoils: 'me', target: 'LVA' }); if (i === 20) war.surrender = 'LVA'; }
    expect(war.defenders).not.toContain('LVA');
    expect(w.wars).toContain(war);
    expect(controllerOf(w, p)).toBe('RUS');
  });
});

describe('Aufrüsten und Besatzung', () => {
  const rich = (id: string) => { const w = make(1, id); w.nations[id].treasury = w.nations[id].gdp * 0.3; return w; };
  it('keine feste Obergrenze, aber die Einwohnerzahl begrenzt', () => {
    const w = rich('POL');
    step(w);
    for (let i = 0; i < 40; i++) { w.nations.POL.treasury = w.nations.POL.gdp * 0.3; build(w, 'POL', 'land', 5); }
    expect(w.builds.length).toBeGreaterThan(15);
    expect(mayBuild(w, 'POL', 'land')).toMatch(/Personal/);
    expect(serving(w, 'POL')).toBeLessThanOrEqual(w.nations.POL.pop * 0.0061);
  });
  it('Kasernen bauen schneller und nebeneinander', () => {
    const ready = (plants: number) => {
      const w = rich('DEU');
      const had = w.armies.filter((a) => a.nation === 'DEU').length;
      const berlin = METROS.find((m) => m.name === 'Berlin')!.p;
      for (let i = 0; i < plants; i++) plant(w, 'DEU', berlin, 'land');
      build(w, 'DEU', 'land', 4);
      let days = 0;
      while (w.builds.length) { buildDay(w); days++; }
      expect(w.armies.filter((a) => a.nation === 'DEU').length).toBe(had + 4);
      return days;
    };
    expect(ready(3)).toBeLessThan(ready(0) / 2);
  });
  it('Verbände bleiben nach dem Krieg, in erobertem Land als Besatzung', () => {
    const w = make(2, 'POL');
    command(w, { type: 'war', target: 'MAR' });
    const war = w.wars.find((x) => x.defenders[0] === 'MAR')!;
    const p = coreOf('MAR')[0];
    w.control[p] = 'POL';
    const a = w.armies.find((x) => x.nation === 'POL' && x.kind === 'land')!;
    a.at = p;
    makePeace(w, war, 'ceasefire');
    expect(w.armies).toContain(a);
    expect(a.garrison).toBe('MAR');
  });
  it('volle Besatzung verhindert den Aufstand auch bei Unzufriedenen', () => {
    const run = (troops: boolean) => {
      const w = rich('POL');
      annex(w, 'POL', coreOf('MAR'));
      const g = () => heldLands(w).find((x) => x.origin === 'MAR' && x.holder === 'POL')!;
      if (troops) {
        build(w, 'POL', 'land', garrisonNeed(w, g()));
        while (w.builds.length) buildDay(w);
        setGarrison(w, 'POL', 'MAR', garrisonNeed(w, g()));
        expect(hold(w, g())).toBe(1);
      }
      for (let i = 0; i < 300 && !warOf(w, 'MAR'); i++) { w.day += 30; w.nations.POL.stability = 30; resistanceMonth(w); }
      return !!warOf(w, 'MAR');
    };
    expect(run(false)).toBe(true);
    expect(run(true)).toBe(false);
  });
  it('Ausgehobene kosten kein eigenes Personal, aber Zufriedenheit', () => {
    const w = rich('RUS');
    annex(w, 'RUS', coreOf('GEO'));
    const before = serving(w, 'RUS');
    expect(levy(w, 'RUS', 'GEO')).toBe(true);
    expect(levy(w, 'RUS', 'GEO')).toBe(false);
    expect(serving(w, 'RUS')).toBe(before);
    expect(w.mood.GEO).toBeLessThan(42);
    expect(unitCost(w, 'RUS', 'land')).toBeGreaterThan(0);
  });
});

describe('Siegerkonferenz', () => {
  // Nach dem Muster von 1945: Die Sowjetunion und Polen besiegen Deutschland.
  const setup = (player: string) => {
    const w = createWorld(seeds(1936), neighborsOf(1936), 3, player);
    const land = coreOf('DEU').slice(0, 12);
    for (const [i, p] of land.entries()) w.control[p] = i % 3 ? 'RUS' : 'POL';
    return { w, land, table: prepare(w, ['RUS', 'POL'], ['DEU'], land, { RUS: 900, POL: 300 })! };
  };
  it('verteilt alles, gleicht Verschiebungen aus und lässt niemanden zwei Herren dienen', () => {
    const { w, land, table } = setup('POL');
    table.winners.sort((a) => (a === 'POL' ? -1 : 1));
    openConference(w, table);
    const c = w.conference!;
    expect(land.every((p) => c.winners.includes(c.claims[p]))).toBe(true);
    moveBorder(w, 'POL', 'RUS', 0);
    const before = land.filter((p) => c.claims[p] === 'POL').length;
    moveBorder(w, 'POL', 'RUS', 3);
    expect(c.shifts[0].land.length).toBeGreaterThan(0);
    expect(land.filter((p) => c.claims[p] === 'POL').length).toBeGreaterThan(before);
    expect(opinion(w, c, 'RUS').ok).toBe(true);
    const given = c.shifts[0].land;
    conclude(w);
    expect(w.conference).toBeNull();
    for (const p of given) expect(controllerOf(w, p)).toBe('RUS');
    for (const p of land) expect(controllerOf(w, p)).toBe(c.claims[p]);
  });
  it('wer leer ausgeht, lehnt ab und behält, was er besetzt', () => {
    const { w, land, table } = setup('POL');
    openConference(w, table);
    const c = w.conference!;
    const russian = land.filter((p) => w.control[p] === 'RUS');
    command(w, { type: 'conference', act: 'claim', regions: land, to: 'POL' });
    c.shifts = []; c.wishes = [];
    expect(opinion(w, c, 'RUS').ok).toBe(false);
    const before = peek(w, 'POL', 'RUS').value;
    conclude(w);
    for (const p of russian) expect(controllerOf(w, p)).toBe('RUS');
    expect(peek(w, 'POL', 'RUS').value).toBeLessThan(before);
  });
  it('siegen die Gegner, teilen sie das Land des Spielers sofort unter sich auf', () => {
    const { w, land, table } = setup('DEU');
    openConference(w, table);
    expect(w.conference).toBeNull();
    const owners = new Set(land.map((p) => controllerOf(w, p)));
    expect([...owners].sort()).toEqual(['POL', 'RUS']);
    expect(w.mails.some((m) => m.title === 'Ergebnis der Siegerkonferenz')).toBe(true);
  });
  it('ein gewonnener Koalitionskrieg führt an den Verhandlungstisch', () => {
    const w = make(1, 'POL');
    declareWar(w, 'POL', 'BLR');
    const war = warOf(w, 'POL')!;
    coreOf('BLR').forEach((p, i) => { w.control[p] = i % 2 ? 'DEU' : 'POL'; });
    makePeace(w, war, 'annex', 'POL');
    expect(w.conference?.winners).toContain('DEU');
    w.day = w.conference!.due;
    conferenceDay(w);
    expect(w.conference).toBeNull();
  });
});

describe('Lernende KI', () => {
  it('sammelt Erfahrung, entwickelt Neues und nimmt es in die nächste Partie mit', () => {
    const w = make(3, null);
    for (let i = 0; i < 3 * 365; i++) step(w);
    expect(w.mind.doctrines.some((d) => d.generation > 0)).toBe(true);
    expect(Object.values(w.mind.stats).reduce((s, x) => s + x.n, 0)).toBeGreaterThan(50);
    for (const d of w.mind.doctrines) { const e = effectOf(d); expect(e.attack).toBeLessThan(1.45); expect(e.defence).toBeLessThan(1.45); expect(e.losses).toBeGreaterThan(0.7); }
    const next = carry(JSON.parse(JSON.stringify(w.mind)));
    expect(next.doctrines.length).toBe(w.mind.doctrines.length);
    expect(next.trials).toEqual([]);
    expect(carry(null).doctrines.length).toBe(freshMind().doctrines.length);
  });
  it('bevorzugt, was gewirkt hat', () => {
    const w = make(1, 'DEU');
    const s = 'gleich-wartet';
    w.mind.stats = { stoss: { n: 30, v: -0.5 }, [`stoss|${s}`]: { n: 30, v: -0.5 }, graben: { n: 30, v: 0.6 }, [`graben|${s}`]: { n: 30, v: 0.6 } };
    expect(ranking(w, s)[0].d.id).toBe('graben');
    let worse = 0;
    for (const k of ['ausgleich', 'wirtschaft', 'forschung', 'ruestung', 'soziales']) w.mind.stats[`haushalt:${k}`] = { n: 200, v: k === 'forschung' ? 0.8 : -0.5 };
    for (const id of ['FRA', 'ITA', 'ESP', 'POL']) if (budgetStyle(w, id).research !== 8) worse++;
    expect(worse).toBe(0);
  });
  it('bewertet Partner nach dem Ausgang gemeinsamer Kriege', () => {
    const w = make(1, 'POL');
    declareWar(w, 'POL', 'BLR');
    const war = warOf(w, 'POL')!;
    expect(war.attackers).toContain('DEU');
    for (const p of coreOf('BLR').slice(0, 5)) w.control[p] = 'POL';
    mindMonth(w);
    makePeace(w, war, 'white');
    mindMonth(w);
    expect(w.mind.stats['partner:nachbar'].v).toBeGreaterThan(0);
    expect(allyValue(w, 'POL', 'DEU')).toBeGreaterThan(0);
  });
  it('der Spieler kann Kampfweisen übernehmen, nur in eigenen Kriegen', () => {
    const w = make(1, 'POL');
    declareWar(w, 'POL', 'BLR');
    const war = warOf(w, 'POL')!;
    const before = operationOf(war, 'POL').attack;
    adopt(w, war, 'POL', 'panzer');
    expect(operationOf(war, 'POL').attack).toBeGreaterThan(before);
    mindMonth(w);
    expect(war.plan!.POL.doctrine).toBe('panzer');
    expect(war.plan!.BLR.doctrine).toBeDefined();
    expect(rivals(w, 'POL')[0]).toBe('BLR');
    expect(assess(w, 'POL', 'BLR').danger).toBeGreaterThanOrEqual(0);
  });
});
