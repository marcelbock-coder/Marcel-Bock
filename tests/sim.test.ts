import { describe, expect, it } from 'vitest';
import neighbors from '../src/data/neighbors.json';
import { act, chance } from '../src/sim/actions';
import { peek } from '../src/sim/relations';
import { createWorld } from '../src/sim/setup';
import { command, tick } from '../src/sim/tick';
import type { World } from '../src/sim/types';
import { seeds } from '../src/sim/useSim';
import { capitalOf, coreOf, provinces } from '../src/sim/geo';
import { canDeclare, controllerOf, declareWar, makePeace, ownerOf, peaceChance, warOf } from '../src/sim/war';

const make = (seed = 1, player: string | null = null) => createWorld(seeds(), neighbors, seed, player);
const run = (w: World, days: number) => { for (let i = 0; i < days; i++) tick(w); return w; };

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
    command(w, { type: 'war', target: 'PRY' });
    expect(warOf(w, 'BRA')).toBeDefined();
    let days = 0;
    while (warOf(w, 'BRA') && days < 1500) { tick(w); days++; }
    expect(w.news.some((n) => n.text === 'Paraguay kapituliert.')).toBe(true);
    console.log(`Brasilien gegen Paraguay: ${days} Tage, ${w.news.filter((n) => n.kind === 'krieg' && n.ids.includes('BRA')).slice(-3).map((n) => n.text).join(' | ')}`);
    expect(warOf(w, 'BRA')).toBeUndefined();
    expect(w.armies.some((a) => a.nation === 'PRY' || a.nation === 'BRA')).toBe(false);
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
