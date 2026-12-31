import { ELECTIONS } from './setup';
import { report } from './actions';
import { random } from './rng';
import { clamp, shift } from './relations';
import type { Nation, World } from './types';

const notable = (w: World, n: Nation) => n.gdp > 2e5 || n.id === w.player;
const shock = (w: World, n: Nation, growth: number, months: number) => { n.shock = { growth, until: w.day + months * 30 }; };

function changeGovernment(w: World, n: Nation) {
  n.newGovernment = w.day;
  const nudge = (v: number) => clamp(v + (random(w) - 0.5) * 0.5, 0.05, 0.95);
  n.traits = { aggression: nudge(n.traits.aggression), trade: nudge(n.traits.trade), caution: nudge(n.traits.caution) };
}

export function elections(w: World) {
  for (const n of Object.values(w.nations)) {
    if (n.nextElection === null || w.day < n.nextElection) continue;
    n.nextElection = w.day + (ELECTIONS[n.id]?.[2] ?? 4) * 365;
    const change = random(w) * 100 > n.stability - 5;
    if (change) changeGovernment(w, n);
    n.stability = clamp(n.stability + (change ? 6 : 3), 0, 100);
    if (notable(w, n)) report(w, 'politik', change ? `Wahl in ${n.name}: Die Regierung wird abgelöst.` : `Wahl in ${n.name}: Die Regierung wird bestätigt.`, [n.id]);
  }
}

export function monthlyEvents(w: World) {
  const all = Object.values(w.nations);
  const pick = () => all[Math.floor(random(w) * all.length)];
  for (const n of all) {
    if (n.stability < 22 && random(w) < 0.12) {
      changeGovernment(w, n);
      n.stability += 22;
      shock(w, n, -2, 8);
      report(w, 'krise', `Umsturz in ${n.name}: Nach Unruhen übernimmt eine neue Führung.`, [n.id]);
    } else if (n.stability < 35 && notable(w, n) && random(w) < 0.06) {
      report(w, 'krise', `Massenproteste in ${n.name}.`, [n.id]);
    }
  }
  const EVENTS: [number, (n: Nation) => string][] = [
    [0.25, (n) => { shock(w, n, -3, 9); return `Rezession in ${n.name}.`; }],
    [0.25, (n) => { shock(w, n, 2, 12); return `Wirtschaftsboom in ${n.name}.`; }],
    [0.18, (n) => { n.treasury -= n.gdp * 0.02; n.stability -= 3; return `Schwere Naturkatastrophe in ${n.name}.`; }],
    [0.14, (n) => { n.tech = clamp(n.tech + 4, 0, 100); return `Technologischer Durchbruch in ${n.name}.`; }],
    [0.12, (n) => { n.energy.out *= 1.15; return `${n.name} erschließt neue Energiequellen.`; }],
  ];
  for (let i = 0; i < 2; i++) {
    let roll = random(w);
    const event = EVENTS.find(([p]) => (roll -= p) < 0);
    let n = pick();
    for (let t = 0; t < 4 && !notable(w, n); t++) n = pick();
    if (event) report(w, 'wirtschaft', event[1](n), [n.id]);
  }
  // Affären und Unruhen treffen vor allem ohnehin wacklige Staaten.
  if (random(w) < 0.8) {
    let n = pick();
    for (let t = 0; t < 3; t++) {
      const other = pick();
      if (other.stability < n.stability) n = other;
    }
    n.stability = clamp(n.stability - 14 - random(w) * 14, 0, 100);
    if (notable(w, n)) report(w, 'krise', `Regierungskrise in ${n.name}.`, [n.id]);
  }
  // Reibereien an Grenzen verschlechtern schwierige Verhältnisse.
  if (random(w) < 0.35) {
    const n = pick();
    const near = (w.neighbors[n.id] ?? []).filter((x) => w.nations[x]);
    const other = near[Math.floor(random(w) * near.length)];
    if (other && n.traits.aggression + w.nations[other].traits.aggression > 0.7) {
      shift(w, n.id, other, -15);
      report(w, 'krise', `Grenzzwischenfall zwischen ${n.name} und ${w.nations[other].name}.`, [n.id, other]);
    }
  }
}
