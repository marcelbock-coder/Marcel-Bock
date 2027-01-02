import type { Mind } from './mind';
import type { Conference } from './conference';
import type { Build } from './arms';
import type { Deal, Politic } from './help';
import type { Policy } from './resistance';
import type { Wedge } from './wedge';
import type { Tactic, Upgrade } from './metros';
import type { Surge } from './surge';
import type { Integration } from './integrate';
import type { Kind } from './forces';
import type { Mail } from './mail';
import type { Project } from './research';
import type { Terms } from './peace';
import type { Operation, Plan } from './plan';
import type { Op } from './intel';
import type { Level } from './levels';
export interface Seed { id: string; name: string; pop: number; gdp: number; lx: number; ly: number }

export interface Budget { industry: number; social: number; military: number; research: number }
export interface Traits { aggression: number; trade: number; caution: number }
export type Family = 'konservativ' | 'sozial' | 'liberal' | 'grün' | 'links' | 'national';
export interface Party { name: string; family: Family; support: number; gov: boolean }
export interface Advisor { role: 'finanzen' | 'verteidigung' | 'aussen' | 'innen'; character: number; mood: number }
export interface YearReport { year: number; gdp: number; rank: number; stability: number; prestige: number; war: boolean }
export type Help = 'troops' | 'aid';
export interface Battle { war: number; from: number; to: number; nation: string; day: number }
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
  parties: Party[];
  agency: number; // Ausbau des Geheimdienstes, 0..30
  spyReady: number; // Tag, ab dem der Dienst wieder einsatzbereit ist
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

export interface News { day: number; text: string; ids: string[]; kind: 'geheim' | 'diplomatie' | 'politik' | 'wirtschaft' | 'krise' | 'krieg' }

export interface Army {
  id: number;
  nation: string;
  kind: Kind;
  via?: 'ship' | 'air'; // unterwegs per Transport
  strike?: number; // Angriffsziel einer Staffel
  at: number; // Provinz
  strength: number; // 0..100, entspricht bis zu 10 000 Soldaten
  path: number[];
  sea?: [number, number][]; // Kurs über See, nur zur Anzeige
  wait: number; // Tage bis zur nächsten Provinz
  garrison?: string; // Besatzung in den Gebieten dieses Staates
  levy?: string; // dort ausgehoben
  guest?: string; // Freiwillige aus diesem Land
  manual: boolean; // folgt dem Befehl des Spielers statt den Generälen
  supply: number; // 0..1
  fighting: boolean;
}
export interface Dead { day: number; origin: string }
export interface War { id: number; attackers: string[]; defenders: string[]; start: number; losses: Record<string, number>; quota: Record<string, number>; old?: boolean; civil?: string; uprising?: number[]; liberate?: string; // Befreiungskrieg für diesen Staat
  surrender?: string; // Kapitulation: Der Spieler diktiert noch die Bedingungen
  asked?: Record<string, number>; aid?: Record<string, number>; plan?: Record<string, Plan> }
export type PeaceKind = 'ceasefire' | 'white' | 'annex';

export interface World {
  epoch: 1936 | 2026;
  seed: number;
  rng: number;
  day: number;
  player: string | null;
  delegate: boolean;
  level: Level;
  intel: Record<string, number>; // Lageberichte des Spielers: gültig bis Tag
  ironman: boolean; // ein Spielstand, der sich selbst speichert
  nations: Record<string, Nation>;
  relations: Record<string, Relation>;
  neighbors: Record<string, string[]>;
  news: News[];
  wars: War[];
  armies: Army[];
  control: Record<number, string>; // besetzte Provinzen
  owner: Record<number, string>; // abgetretene Provinzen
  generals: boolean;
  nextId: number;
  battles: Battle[]; // Gefechte der letzten Tage, für die Live-Ansicht
  blocs: Record<string, string[]>; // Mitglieder der Bündnisse
  applications: { id: string; bloc: string; due: number }[];
  left: Record<string, number>; // Austrittstag je Staat und Bündnis
  tributes: { from: string; to: string; share: number; until: number }[];
  nukes: string[]; // Staaten, die Atomwaffen erst im Spiel entwickelt haben
  research: Record<string, { active: string | null; progress: number; done: string[]; level?: Record<string, number>; at?: Record<string, number> }>;
  pledges: Record<string, string[]>; // zugesagte Hilfe je "Angreifer>Ziel"
  capitals: Record<string, number>; // Sitz von Rebellen
  lost: Record<string, number>; // seit wann ein Staat Land verloren hat
  mails: Mail[];
  /** Sperrzonen nach Atomschlägen: Region -> Tag und früherer Staat. */
  dead: Record<number, Dead>;
  /** Abstand eines Mitglieds zu seinem Bündnis, `Bündnis|Staat` → 0 bis 100. */
  wedges: Record<string, number>;
  /** Rüstung des Spielers: Werke je Region, Bauliste, Beutewaffen und Gefallene. */
  plants: Record<number, Partial<Record<Kind, number>>>;
  builds: Build[];
  mind: Mind; // was die lernende KI weiß
  conference: Conference | null; // läuft, bis der Spieler unterzeichnet
  loot: number;
  fallen: number;
  /** Zufriedenheit in gehaltenen Gebieten (0 bis 100) und die Politik dort, je Herkunftsland. */
  mood: Record<string, number>;
  policies: Record<string, Policy>;
  /** Geltende Gesetze der eigenen Regierung. */
  laws: string[];
  /** Ausbau der Metropolen, laufende Stadtkämpfe und gewählte Kampfweise, je Region. */
  upgrades: Record<number, string[]>;
  sieges: Record<number, { progress: number; day: number; by: string }>;
  tactics: Record<number, Tactic>;
  /** Nachwirkungen von Entscheidungen auf die Stabilität. */
  legacy: { label: string; value: number; until: number }[];
  /** Ohne Absprache besetzte Zonen: Region -> Tag. */
  seized: Record<number, number>;
  surges: { nation: string; kind: string; until: number }[];
  ownBlocs: Record<string, { name: string; founder: string; day: number }>;
  integrations: Integration[];
  exclaves: string[]; // Staaten, die ihre Ausnahme schon genutzt haben
  renamed: Record<string, string>; // neue Staatsnamen
  referendum: Record<string, number>; // Tag der letzten Volksabstimmung
  resistance: Record<string, number>; // Widerstand je verlorenem Staat, ab 100 Aufstand
  born: Record<number, string>; // Regionen neu entstandener Staaten
  treaties: Record<string, number>; // letzter Vertragsversuch je Paar
  captures: { p: number; nation: string; day: number }[];
  advisors: Advisor[];
  card?: { id: string; other?: string; day: number }; // offene Entscheidung: Die Zeit steht
  seen: string[];
  chronicle: { day: number; text: string }[];
  history: YearReport[];
  baseline: { gdp: number } | null;
  attacked: boolean; // hat der Spieler je einen Krieg erklärt?
}

export type ActionKind = 'improve' | 'trade' | 'endTrade' | 'pact' | 'endPact' | 'sanction' | 'endSanction' | 'aid';
export type Command =
  | { type: 'action'; kind: ActionKind; target: string }
  | { type: 'budget'; budget: Budget }
  | { type: 'delegate'; on: boolean }
  | { type: 'war'; target: string }
  | { type: 'order'; armies: number[]; to: number; via?: 'ship' | 'air' }
  | { type: 'research'; project: Project | null }
  | { type: 'dissolve'; bloc: string }
  | { type: 'expel'; bloc: string; target: string }
  | { type: 'measure'; key: string }
  | { type: 'politic'; target: string; how: Politic }
  | { type: 'reclaim'; origin: string; holder: string; how: 'demand' | 'war' }
  | { type: 'rebels'; war: number; deal: Deal }
  | { type: 'policy'; origin: string; policy: Policy | null }
  | { type: 'handover'; origin: string; to: string[] }
  | { type: 'assign'; plan: Record<number, number> }
  | { type: 'wedge'; bloc: string; target: string; how: Wedge }
  | { type: 'offer'; war: number; friend: string; how: 'troops' | 'aid' | 'relief' }
  | { type: 'upgrade'; province: number; upgrade: Upgrade }
  | { type: 'tactic'; province: number; tactic: Tactic }
  | { type: 'seize'; province: number }
  | { type: 'surge'; kind: Surge }
  | { type: 'nuke'; target: string }
  | { type: 'integrate'; region: number }
  | { type: 'mail'; id: number; choice: number }
  | { type: 'read'; box: 'in' | 'aus' }
  | { type: 'support'; war: number; friend: string; how: Help }
  | { type: 'pledge'; friend: string; target: string }
  | { type: 'found'; name: string; invited: string[] }
  | { type: 'invite'; bloc: string; who: string }
  | { type: 'disband'; armies: number[] }
  | { type: 'spread'; armies: number[] }
  | { type: 'generals'; on: boolean }
  | { type: 'card'; choice: number }
  | { type: 'spy'; op: Op; target: string }
  | { type: 'agency' }
  | { type: 'rename'; name: string }
  | { type: 'regime' }
  | { type: 'conference'; act: 'claim'; regions: number[]; to: string }
  | { type: 'conference'; act: 'redraw'; how: 'merit' | 'held' }
  | { type: 'conference'; act: 'shift'; from: string; to: string; count: number }
  | { type: 'conference'; act: 'sign' }
  | { type: 'conference'; act: 'convene'; origin: string }
  | { type: 'doctrine'; war: number; doctrine: string | null }
  | { type: 'forget' }
  | { type: 'garrison'; origin: string; count: number }
  | { type: 'build'; kind: Kind; count: number }
  | { type: 'cancelBuild'; id: number }
  | { type: 'plant'; province: number; kind: Kind }
  | { type: 'levy'; origin: string }
  | { type: 'volunteers'; ally: string }
  | { type: 'terms'; war: number; terms: Terms }
  | { type: 'bloc'; bloc: string; move: 'apply' | 'leave' }
  | { type: 'cede'; target: string; pay: boolean }
  | { type: 'sell'; target: string }
  | { type: 'operation'; war: number; op: Operation }
  | { type: 'focus'; war: number; province: number | null }
  | { type: 'sector'; war: number; province: number; move: 'reinforce' | 'retreat' }
  | { type: 'ask'; war: number; ally: string; help: Help }
  | { type: 'peace'; war: number; kind: PeaceKind };
