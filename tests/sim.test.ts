import { describe, expect, it } from 'vitest';
import neighbors from '../src/data/neighbors.json';
import { act, chance } from '../src/sim/actions';
import { peek } from '../src/sim/relations';
import { createWorld } from '../src/sim/setup';
import { command, tick } from '../src/sim/tick';
import type { World } from '../src/sim/types';
import { seeds } from '../src/sim/useSim';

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
      expect(kinds.size).toBe(4);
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
