import { freeMen } from './arms';
import { lawFactor, lawSum } from './measures';
import { cityStanding } from './metros';
import { rules } from './levels';
import { clamp, partners } from './relations';
import { exhaustion, warOf } from './war';
import type { Factor, Nation, Relation, World } from './types';

const sum = (f: Factor[]) => f.reduce((s, x) => s + x.value, 0);

/** Ein Monat Wirtschaft und Stimmung für jeden Staat. */
export function monthlyEconomy(w: World) {
  for (const n of Object.values(w.nations)) update(w, n, partners(w, n.id));
}

function update(w: World, n: Nation, links: [string, Relation][]) {
  const trading = links.filter(([, r]) => r.trade).length;
  // Sanktionen wirken mit dem Gewicht des Verhängenden.
  let pressure = 0;
  for (const [other, r] of links) if (r.sanctions.includes(other)) pressure += w.nations[other].gdp;
  const sanctions = Math.min(3, (pressure / (pressure + n.gdp * 12 + 1)) * 3.5);
  const conflict = warOf(w, n.id);
  const war = !!conflict;
  const weary = conflict ? exhaustion(w, conflict, n.id) : 0;
  const gap = (s: { out: number; use: number }) => Math.max(0, 1 - s.out / s.use);
  // Handel deckt Lücken bei Energie und Rohstoffen größtenteils.
  const cover = Math.min(0.85, trading * 0.17);
  const shortage = (gap(n.energy) + gap(n.materials)) * (1 - cover);
  const b = n.budget;
  const cities = cityStanding(w, n.id);
  const catchUp = clamp((60 - n.tech) / 25, -0.5, 1.5);
  const debt = Math.max(0, -n.treasury / n.gdp);

  n.growthFactors = [
    { label: 'Grundwachstum', value: 1 + catchUp },
    { label: 'Investitionen in Industrie', value: (b.industry - 25) * 0.08 },
    { label: 'Gesetze', value: lawSum(w, n.id, 'growth') },
    { label: 'Metropolen', value: cities.built('industrie') * 0.25 + cities.role('industrie') * 0.2 - cities.lost.length * 0.8 },
    { label: 'Forschung', value: (b.research - 15) * 0.04 },
    { label: 'Handel', value: Math.min(1, trading * 0.12) },
    { label: 'Sanktionen', value: -sanctions },
    { label: 'Engpässe', value: -shortage * 2 },
    { label: 'Krieg', value: war ? -1.5 : 0 },
    { label: 'Schulden', value: -Math.max(0, debt - 0.4) * 2 },
    { label: 'Unruhe', value: n.stability < 35 ? -(35 - n.stability) * 0.06 : 0 },
    { label: 'Sondereffekt', value: w.day < n.shock.until ? n.shock.growth : 0 },
  ];
  n.growth = clamp(sum(n.growthFactors), -10, 9);
  n.gdp *= 1 + n.growth / 1200;
  n.pop *= 1 + (n.tech > 50 ? 0.001 : 0.012) / 12;

  // Haushalt: Ausgaben über 100 % des Plans erzeugen Schulden.
  const spent = b.industry + b.social + b.military + b.research;
  n.treasury += (n.gdp * 0.2 * (100 * (rules(w, n.id).income + lawSum(w, n.id, 'income')) - spent)) / 100 / 12 - (debt * n.gdp * 0.03) / 12;
  n.treasury = Math.max(n.treasury, -n.gdp * 1.5);
  if (n.treasury > n.gdp * 0.3) n.treasury = n.gdp * 0.3;

  n.industry += (n.industry * (n.growth / 100)) / 12;
  n.energy.use = n.materials.use = n.industry;
  n.energy.out *= 1 + (b.industry * 0.00004 + b.research * 0.00005);
  n.materials.out *= 1 + b.industry * 0.00006;
  n.tech = clamp(n.tech + (b.research - 8) * 0.014 * (1 - n.tech / 110) + lawSum(w, n.id, 'tech'), 0, 100);
  const strength = (((n.gdp / 1000) * b.military) / 15) * lawFactor(w, n.id, 'military');
  n.military += (strength - n.military) * 0.05;
  // Beim Spieler zählt jeder Soldat: Wer dient oder gefallen ist, fehlt.
  n.manpower = n.id === w.player ? freeMen(w, n.id, !!war) : Math.round(n.pop * (war ? 0.012 : 0.004) * lawFactor(w, n.id, 'manpower'));

  n.stabilityFactors = [
    { label: 'Grundvertrauen', value: n.trust },
    { label: 'Wirtschaftslage', value: clamp(n.growth * 4, -20, 16) },
    { label: 'Sozialausgaben', value: (b.social - 35) * 0.7 },
    { label: 'Gesetze', value: lawSum(w, n.id, 'stability') },
    { label: 'Verlorene Metropolen', value: -cities.lost.length * 4 },
    { label: 'Versorgungslücken', value: -shortage * 15 },
    { label: 'Sanktionen', value: -sanctions * 3 },
    { label: 'Krieg', value: war ? -5 - weary * 0.2 : 0 },
    { label: 'Schulden', value: -Math.max(0, debt - 0.5) * 15 },
    { label: 'Hohe Rüstung', value: -Math.max(0, b.military - 30) * 0.4 },
  ];
  if (n.id === w.player) for (const l of w.legacy) if (w.day < l.until) n.stabilityFactors.push({ label: l.label, value: l.value });
  const mood = rules(w, n.id).mood;
  if (mood) n.stabilityFactors.push({ label: 'Schwierigkeit', value: mood });
  n.stability = clamp(n.stability + (clamp(sum(n.stabilityFactors), 0, 95) - n.stability) * 0.05, 0, 100);
  const standing = clamp(Math.log10(n.gdp) * 14 - 30 + links.filter(([, r]) => r.pact).length * 0.3 - (war ? 5 : 0), 0, 100);
  n.prestige += (standing - n.prestige) * 0.05;
}
