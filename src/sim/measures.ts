// Maßnahmen der Ministerien: Gesetze wirken, solange sie gelten; Einmalpakete sofort.
import { report } from './actions';
import { clamp } from './relations';
import type { World } from './types';

export interface Effects {
  income?: number; // Anteil zusätzlicher Einnahmen
  stability?: number;
  growth?: number;
  military?: number; // Faktor auf die Militärstärke
  manpower?: number; // Faktor auf das Personal
  combat?: number; // Anteil Kampfkraft
  research?: number; // Anteil Forschungstempo
  tech?: number; // Technik je Monat
}
export interface Measure {
  ministry: string;
  name: string;
  text: string;
  law?: Effects; // dauerhaft, abschaltbar
  once?: { treasury?: number; military?: number; stability?: number; tech?: number; gdp?: number; industry?: number }; // Anteile bzw. Punkte
  cost?: number; // Anteil der Wirtschaftsleistung (einmalig)
}

export const MINISTRIES = ['Finanzen', 'Verteidigung', 'Wirtschaft', 'Soziales', 'Gesundheit', 'Forschung', 'Entwicklung', 'Inneres'] as const;

export const MEASURES: Record<string, Measure> = {
  taxes: { ministry: 'Finanzen', name: 'Steuern erhöhen', text: 'Deutlich mehr Einnahmen, weniger Zustimmung.', law: { income: 0.12, stability: -7, growth: -0.3 } },
  austerity: { ministry: 'Finanzen', name: 'Sparprogramm', text: 'Verwaltung kürzen.', law: { income: 0.08, stability: -5, growth: -0.4 } },
  taxOffice: { ministry: 'Finanzen', name: 'Steuerfahndung ausbauen', text: 'Mehr Einnahmen ohne neue Steuern.', law: { income: 0.04 }, cost: 0.004 },
  bonds: { ministry: 'Finanzen', name: 'Staatsanleihe auflegen', text: 'Sofort viel Geld in der Kasse, das Wachstum leidet etwas.', once: { treasury: 0.1, stability: -2 } },
  sell: { ministry: 'Finanzen', name: 'Staatsbetriebe verkaufen', text: 'Geld sofort, Industrie schwächer.', once: { treasury: 0.07, industry: -0.06 } },

  draft: { ministry: 'Verteidigung', name: 'Wehrpflicht einführen', text: 'Dreimal so viel Personal und eine deutlich größere Armee.', law: { manpower: 3, military: 1.6, stability: -6, growth: -0.4 } },
  arms: { ministry: 'Verteidigung', name: 'Rüstungspaket', text: 'Kauft sofort Gerät: Militär um ein Viertel stärker.', once: { military: 0.25 }, cost: 0.02 },
  reserve: { ministry: 'Verteidigung', name: 'Reserve einberufen', text: 'Sofort mehr Truppen, Unmut im Land.', once: { military: 0.15, stability: -4 }, cost: 0.005 },
  training: { ministry: 'Verteidigung', name: 'Berufsarmee ausbilden', text: 'Jeder Verband kämpft um 20 % besser.', law: { combat: 0.2, income: -0.04 } },
  warEconomy: { ministry: 'Verteidigung', name: 'Kriegswirtschaft', text: 'Alles für die Front.', law: { military: 1.5, growth: -1.5, stability: -8, income: 0.05 } },

  stimulus: { ministry: 'Wirtschaft', name: 'Konjunkturprogramm', text: 'Kurbelt das Wachstum an.', law: { growth: 1.2, income: -0.06 } },
  export: { ministry: 'Wirtschaft', name: 'Exportoffensive', text: 'Mehr Wachstum durch Außenhandel.', law: { growth: 0.5 }, cost: 0.004 },
  plants: { ministry: 'Wirtschaft', name: 'Industrie modernisieren', text: 'Sofort mehr Industrie.', once: { industry: 0.08 }, cost: 0.015 },

  housing: { ministry: 'Soziales', name: 'Wohnungsbau', text: 'Bezahlbare Wohnungen beruhigen das Land.', law: { stability: 7, income: -0.05 } },
  pensions: { ministry: 'Soziales', name: 'Rentenreform', text: 'Entlastet die Kasse, sehr unbeliebt.', law: { income: 0.07, stability: -8 } },
  families: { ministry: 'Soziales', name: 'Familienförderung', text: 'Mehr Zustimmung, mehr Nachwuchs.', law: { stability: 4, manpower: 1.15, income: -0.03 } },

  clinics: { ministry: 'Gesundheit', name: 'Kliniken ausbauen', text: 'Zufriedenere und gesündere Bevölkerung.', law: { stability: 5, manpower: 1.1, income: -0.04 } },
  prevention: { ministry: 'Gesundheit', name: 'Vorsorgeprogramm', text: 'Weniger Krankheitstage.', law: { growth: 0.3, stability: 2, income: -0.015 } },

  funding: { ministry: 'Forschung', name: 'Forschungsoffensive', text: 'Projekte 40 % schneller.', law: { research: 0.4, income: -0.05 } },
  defenceLab: { ministry: 'Forschung', name: 'Rüstungsforschung', text: 'Bessere Waffen.', law: { research: 0.15, combat: 0.1, income: -0.04 } },

  schools: { ministry: 'Entwicklung', name: 'Bildungsoffensive', text: 'Die Technik steigt stetig.', law: { tech: 0.25, stability: 2, income: -0.04 } },
  rail: { ministry: 'Entwicklung', name: 'Infrastrukturprogramm', text: 'Straßen, Schienen, Netze.', law: { growth: 0.7, income: -0.05 } },

  police: { ministry: 'Inneres', name: 'Polizei und Zivilschutz', text: 'Mehr Ordnung.', law: { stability: 5, income: -0.025 } },
  reform: { ministry: 'Inneres', name: 'Verwaltungsreform', text: 'Schlanker Staat nach einer Umbauphase.', once: { stability: -3, gdp: 0.02 }, cost: 0.005 },
};

export const COOLDOWN = 365;
export const lawsOf = (w: World, id: string) => (id === w.player ? w.laws.map((k) => MEASURES[k]).filter(Boolean) : []);
/** Summe bzw. Produkt einer Wirkung über alle geltenden Gesetze. */
export const lawSum = (w: World, id: string, k: 'income' | 'stability' | 'growth' | 'combat' | 'research' | 'tech') => lawsOf(w, id).reduce((s, m) => s + (m.law?.[k] ?? 0), 0);
export const lawFactor = (w: World, id: string, k: 'military' | 'manpower') => lawsOf(w, id).reduce((s, m) => s * (m.law?.[k] ?? 1), 1);

export function mayEnact(w: World, id: string, key: string): string | null {
  const m = MEASURES[key];
  if (!m || id !== w.player) return 'Nicht möglich.';
  if (key === 'warEconomy' && !w.wars.some((x) => [...x.attackers, ...x.defenders].includes(id))) return 'Nur im Krieg.';
  const left = (w.treaties[`measure|${key}`] ?? -9999) + COOLDOWN - w.day;
  if (m.once && left > 0) return `Erst in ${Math.ceil(left / 30)} Monaten wieder.`;
  return null;
}

/** Beschließt ein Paket oder schaltet ein Gesetz ein und aus. */
export function enact(w: World, id: string, key: string): boolean {
  if (mayEnact(w, id, key) && !(w.laws.includes(key) && id === w.player)) return false;
  const m = MEASURES[key];
  const n = w.nations[id];
  if (w.laws.includes(key)) {
    w.laws = w.laws.filter((k) => k !== key);
    n.manpower = Math.round(n.manpower / (m.law?.manpower ?? 1));
    n.military /= m.law?.military ?? 1;
    report(w, 'politik', `${n.name} beendet: ${m.name}.`, [id]);
    return true;
  }
  n.treasury -= n.gdp * (m.cost ?? 0);
  if (m.law) {
    w.laws.push(key);
    // Personal und Gerät stehen sofort bereit, nicht erst nach Jahren.
    n.manpower = Math.round(n.manpower * (m.law.manpower ?? 1));
    n.military *= m.law.military ?? 1;
    n.stability = clamp(n.stability + (m.law.stability ?? 0) / 2, 0, 100);
  }
  const o = m.once;
  if (o) {
    w.treaties[`measure|${key}`] = w.day;
    n.treasury += n.gdp * (o.treasury ?? 0);
    n.military *= 1 + (o.military ?? 0);
    n.stability = clamp(n.stability + (o.stability ?? 0), 0, 100);
    n.tech = clamp(n.tech + (o.tech ?? 0), 0, 100);
    n.gdp *= 1 + (o.gdp ?? 0);
    n.industry *= 1 + (o.industry ?? 0);
  }
  report(w, 'politik', `${n.name} beschließt: ${m.name}.`, [id]);
  return true;
}

/** Lagebericht und Rat je Ressort. */
export function briefing(w: World, id: string, ministry: (typeof MINISTRIES)[number]): { text: string; advise: string[] } {
  const n = w.nations[id];
  const atWar = w.wars.some((x) => [...x.attackers, ...x.defenders].includes(id));
  const free = (keys: string[]) => keys.filter((k) => !w.laws.includes(k) && !mayEnact(w, id, k)).slice(0, 2);
  const pct = (v: number) => `${Math.round(v)} %`;
  switch (ministry) {
    case 'Finanzen': return n.treasury < 0 ? { text: `Die Kasse ist im Minus (${pct((-n.treasury / n.gdp) * 100)} der Wirtschaftsleistung). Wir brauchen Einnahmen.`, advise: free(['taxOffice', 'austerity', 'taxes']) }
      : { text: `Die Kasse ist im Plus (${pct((n.treasury / n.gdp) * 100)} der Wirtschaftsleistung). Reserven sind Gold wert.`, advise: free(['taxOffice']) };
    case 'Verteidigung': return atWar || n.military < 300 ? { text: atWar ? 'Wir sind im Krieg. Jetzt zählt jeder Verband.' : 'Unsere Streitkräfte sind klein. Wer verhandeln will, sollte rüsten.', advise: free(['draft', 'arms', 'training']) }
      : { text: 'Die Streitkräfte sind gut aufgestellt.', advise: free(['training', 'arms']) };
    case 'Wirtschaft': return { text: `Wachstum derzeit ${n.growth.toFixed(1)} %.`, advise: n.growth < 2 ? free(['export', 'stimulus']) : free(['plants']) };
    case 'Soziales': return { text: `Stabilität ${pct(n.stability)}.`, advise: n.stability < 55 ? free(['housing', 'families']) : n.treasury < 0 ? free(['pensions']) : [] };
    case 'Gesundheit': return { text: n.stability < 55 ? 'Die Kliniken sind überlastet, das merkt man an der Stimmung.' : 'Die Versorgung läuft.', advise: n.stability < 55 ? free(['clinics']) : free(['prevention']) };
    case 'Forschung': return { text: `Technikstand ${Math.round(n.tech)} von 100.`, advise: atWar ? free(['defenceLab', 'funding']) : free(['funding']) };
    case 'Entwicklung': return { text: 'Bildung und Infrastruktur zahlen sich über Jahre aus.', advise: n.tech < 60 ? free(['schools', 'rail']) : free(['rail']) };
    default: return { text: n.stability < 40 ? 'Die Lage auf den Straßen ist angespannt.' : 'Im Inneren ist es ruhig.', advise: n.stability < 50 ? free(['police']) : [] };
  }
}
