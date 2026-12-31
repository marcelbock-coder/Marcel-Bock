export interface Seed { id: string; name: string; pop: number; gdp: number; lx: number; ly: number }

export interface Budget { industry: number; social: number; military: number; research: number }
export interface Traits { aggression: number; trade: number; caution: number }
export interface Factor { label: string; value: number }

export interface Nation {
  id: string;
  name: string;
  pop: number;
  gdp: number; // Mio. US-$ pro Jahr
  growth: number; // % pro Jahr
  treasury: number; // Mio. US-$, negativ = Schulden
  industry: number;
  energy: { out: number; use: number };
  materials: { out: number; use: number };
  manpower: number;
  military: number;
  tech: number;
  stability: number; // 0..100
  trust: number; // Grundvertrauen, um das die Stabilität pendelt
  prestige: number; // 0..100
  budget: Budget;
  traits: Traits;
  democracy: boolean;
  nextElection: number | null; // Spieltag
  newGovernment: number | null; // Spieltag des letzten Wechsels
  shock: { growth: number; until: number };
  stabilityFactors: Factor[];
  growthFactors: Factor[];
}

export interface Relation {
  value: number; // -100..100
  base: number; // dorthin pendelt das Verhältnis zurück
  trade: boolean;
  pact: boolean;
  sanctions: string[]; // IDs der verhängenden Staaten
  war: boolean;
}

export interface News { day: number; text: string; ids: string[]; kind: 'diplomatie' | 'politik' | 'wirtschaft' | 'krise' }

export interface World {
  seed: number;
  rng: number;
  day: number;
  player: string | null;
  delegate: boolean;
  nations: Record<string, Nation>;
  relations: Record<string, Relation>;
  neighbors: Record<string, string[]>;
  news: News[];
}

export type ActionKind = 'improve' | 'trade' | 'endTrade' | 'pact' | 'endPact' | 'sanction' | 'endSanction' | 'aid';
export type Command =
  | { type: 'action'; kind: ActionKind; target: string }
  | { type: 'budget'; budget: Budget }
  | { type: 'delegate'; on: boolean };
