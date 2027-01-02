// Lernende KI: beobachtet alle Kriege, Bündnisse und Haushalte der Partie, merkt sich, was gewirkt hat, und entwickelt
// daraus neue Kampfweisen und Truppen. Kein neuronales Netz und kein fremder Dienst: Sie führt Buch über Versuch und
// Erfolg, bevorzugt Bewährtes, probiert Seltenes aus und kreuzt die besten Kampfweisen miteinander.
import { report } from './actions';
import { power } from './forces';
import { coreOf } from './geo';
import { mail } from './mail';
import { OPERATIONS, planOf, type Effect, type Operation } from './plan';
import { random } from './rng';
import { clamp, partners, peek } from './relations';
import { controllerOf, enemiesOf, exhaustion, sideOf, warsOf } from './war';
import type { Budget, War, World } from './types';

// ---------- Gedächtnis ----------

export interface Stat { n: number; v: number } // Zahl der Erfahrungen, mittlerer Erfolg von -1 bis 1
export interface Doctrine { id: string; name: string; unit: string; blocks: Block[]; op: Operation; level: number; generation: number }
interface Trial { war: number; lead: string; key: string; situation: string; since: number; land: number; own: number; foe: number }
interface Watch { war: number; sides: [string[], string[]]; balance: number }
export interface Mind {
  stats: Record<string, Stat>;
  doctrines: Doctrine[];
  log: { day: number; text: string }[];
  made: number; // laufende Nummer der Entwicklungen
  trials: Trial[];
  watch: Watch[];
  style: Record<string, { key: string; since: number; value: number }>;
  habits: Record<string, { wars: number; ops: Record<string, number> }>; // Gewohnheiten je Staat
}

/** Bausteine: Jede Kampfweise besteht aus einem bis drei davon. Stärken und Schwächen sind Spielwerte. */
export const BLOCKS = {
  stoss: { name: 'Stoßtruppen', unit: 'Sturm', attack: 0.14, defence: -0.04, losses: 0.03, modern: false },
  graben: { name: 'Stellungsbau', unit: 'Pionier', attack: -0.04, defence: 0.16, losses: -0.04, modern: false },
  artillerie: { name: 'Artillerie', unit: 'Feuer', attack: 0.09, defence: 0.05, losses: 0, modern: false },
  panzer: { name: 'Panzerkeile', unit: 'Panzer', attack: 0.16, defence: 0, losses: 0.06, modern: false },
  nachschub: { name: 'Nachschub', unit: 'Versorgungs', attack: 0.02, defence: 0.04, losses: -0.1, modern: false },
  gebirge: { name: 'Leichte Infanterie', unit: 'Jäger', attack: 0.05, defence: 0.08, losses: -0.03, modern: false },
  drohnen: { name: 'Drohnenaufklärung', unit: 'Drohnen', attack: 0.08, defence: 0.08, losses: -0.02, modern: true },
  netz: { name: 'Vernetzte Führung', unit: 'Netz', attack: 0.07, defence: 0.06, losses: -0.04, modern: true },
} as const;
export type Block = keyof typeof BLOCKS;

const basic = (b: Block, op: Operation): Doctrine => ({ id: b, name: BLOCKS[b].name, unit: `${BLOCKS[b].unit}verband`, blocks: [b], op, level: 1, generation: 0 });
export const freshMind = (): Mind => ({
  stats: {}, log: [], made: 0, trials: [], watch: [], style: {}, habits: {},
  doctrines: [basic('stoss', 'offensive'), basic('graben', 'defence'), basic('artillerie', 'standard'), basic('panzer', 'encircle'), basic('nachschub', 'standard'), basic('gebirge', 'defence'), basic('drohnen', 'standard'), basic('netz', 'encircle')],
});
/** Was in eine neue Partie mitgeht: das Gelernte, nicht die laufenden Kriege und nicht das Verhalten einzelner Staaten. */
export const carry = (m: Mind | null | undefined): Mind => (m?.doctrines?.length ? { ...structuredClone(m), trials: [], watch: [], style: {}, habits: {}, log: m.log.slice(-10).map((x) => ({ ...x, day: 0 })) } : freshMind());

const learn = (m: Mind, key: string, score: number) => {
  const s = (m.stats[key] ??= { n: 0, v: 0 });
  s.n++;
  // Neues zählt immer mindestens zu einem Vierzigstel: So verlernt sie, was nicht mehr stimmt.
  s.v += (clamp(score, -1, 1) - s.v) * Math.max(1 / s.n, 0.025);
};
const stat = (m: Mind, key: string): Stat => m.stats[key] ?? { n: 0, v: 0 };
export const experience = (m: Mind) => Object.entries(m.stats).filter(([k]) => !k.includes('|')).reduce((s, [, x]) => s + x.n, 0);

// ---------- Kampfweisen ----------

/** Wirkung einer Kampfweise. Mehrere Bausteine ergänzen sich, aber nicht voll; jede Stufe bringt ein Zehntel. */
export function effectOf(d: Doctrine): Effect {
  const k = (1 + 0.1 * (d.level - 1)) / Math.sqrt(d.blocks.length);
  const sum = (f: 'attack' | 'defence' | 'losses') => d.blocks.reduce((s, b) => s + BLOCKS[b][f], 0) * k;
  return { name: d.name, attack: 1 + sum('attack'), defence: 1 + sum('defence'), losses: 1 + sum('losses'), cost: 0.0004 * d.blocks.length };
}
const usable = (w: World) => w.mind.doctrines.filter((d) => w.epoch !== 1936 || !d.blocks.some((b) => BLOCKS[b].modern));

/** Wie lohnend ein Versuch ist: Wenige Erfahrungen zählen schwach, und wer selten dran war, bekommt wieder eine Chance. */
const promise = (s: Stat, tries: number) => s.v * (s.n / (s.n + 2)) + 0.25 * Math.sqrt(Math.log(tries + 2) / (s.n + 1));

const might = (w: World, side: string[]) => w.armies.reduce((s, a) => s + (side.includes(a.nation) ? power(w, a) : 0), 0);
/** Die Lage: eigenes Kräfteverhältnis und ob der Gegner angreift oder hält. */
export function situationOf(w: World, war: War, lead: string): string {
  const ratio = might(w, sideOf(war, lead)!) / (might(w, enemiesOf(war, lead)) + 0.01);
  const op = planOf(war, enemiesOf(war, lead)[0]).op;
  return `${ratio > 1.4 ? 'stark' : ratio < 0.7 ? 'schwach' : 'gleich'}-${op === 'defence' ? 'hält' : op === 'offensive' || op === 'encircle' ? 'greift an' : 'wartet'}`;
}
const words: Record<string, string> = { stark: 'überlegen', gleich: 'gleich stark', schwach: 'unterlegen' };
export const situationText = (s: string) => { const [a, b] = s.split('-'); return `Du bist ${words[a]}, der Gegner ${b}`; };

/** Erwarteter Erfolg in dieser Lage; ohne Erfahrung dort zählt der allgemeine Schnitt. */
export function expect(m: Mind, d: Doctrine, situation: string): Stat {
  const here = stat(m, `${d.id}|${situation}`), all = stat(m, d.id);
  const trust = here.n / (here.n + 4);
  return { n: all.n, v: here.v * trust + all.v * (1 - trust) };
}
/** Die besten zuerst; gereiht wird nach erwartetem Erfolg, Unerprobtes steht hinten. */
export const ranking = (w: World, situation: string) =>
  usable(w).map((d) => ({ d, s: expect(w.mind, d, situation) })).sort((a, b) => (b.s.n ? b.s.v : -0.5) - (a.s.n ? a.s.v : -0.5));

const landHeld = (w: World, war: War, lead: string) => {
  const own = sideOf(war, lead)!, foes = enemiesOf(war, lead);
  let n = 0;
  for (const id of foes) for (const p of coreOf(id)) if (own.includes(controllerOf(w, p))) n++;
  for (const id of own) for (const p of coreOf(id)) if (foes.includes(controllerOf(w, p))) n--;
  return n;
};
const lossesOf = (war: War, side: string[]) => side.reduce((s, id) => s + (war.losses[id] ?? 0), 0);

const TRIAL = 60;
/** Wertet laufende Versuche aus und lässt jeden Kriegsherrn der KI die nächste Kampfweise wählen. */
function wars(w: World) {
  const m = w.mind;
  m.trials = m.trials.filter((t) => w.wars.some((x) => x.id === t.war && sideOf(x, t.lead)?.[0] === t.lead));
  for (const war of w.wars) for (const lead of [war.attackers[0], war.defenders[0]]) {
    if (!w.nations[lead]) continue;
    const human = lead === w.player && !w.delegate;
    const old = m.trials.find((t) => t.war === war.id && t.lead === lead);
    if (old && w.day - old.since < TRIAL) continue;
    const own = lossesOf(war, sideOf(war, lead)!), foe = lossesOf(war, enemiesOf(war, lead));
    const land = landHeld(w, war, lead);
    if (old) {
      const mine = own - old.own, theirs = foe - old.foe;
      const score = clamp((land - old.land) * 0.15, -0.6, 0.6) + (mine + theirs > 0 ? ((theirs - mine) / (mine + theirs)) * 0.4 : 0);
      if (old.key) { learn(m, old.key, score); learn(m, `${old.key}|${old.situation}`, score); }
      m.trials.splice(m.trials.indexOf(old), 1);
    }
    const situation = situationOf(w, war, lead);
    const plan = planOf(war, lead);
    const habit = (m.habits[lead] ??= { wars: 0, ops: {} });
    habit.ops[plan.op] = (habit.ops[plan.op] ?? 0) + 1;
    let key = plan.doctrine ?? '';
    if (!human) {
      // Bewährtes nutzen, Seltenes ausprobieren.
      const tries = usable(w).reduce((n, d) => n + stat(m, d.id).n, 0);
      const pick = usable(w).map((d) => { const s = expect(m, d, situation); return { d, score: promise(s, tries) + random(w) * 0.15 }; }).sort((a, b) => b.score - a.score)[0].d;
      // Wer klar unterlegen ist, greift nicht an, auch wenn die Kampfweise dafür gedacht ist.
      const op: Operation = situation.startsWith('schwach') && pick.op !== 'standard' ? 'defence' : pick.op;
      (war.plan ??= {})[lead] = { ...war.plan?.[lead], op, doctrine: pick.id, effect: effectOf(pick) };
      key = pick.id;
    }
    m.trials.push({ war: war.id, lead, key, situation, since: w.day, land, own, foe });
  }
}

/** Der Spieler übernimmt eine Kampfweise für einen Krieg, den er anführt. */
export function adopt(w: World, war: War, id: string, doctrine: string | null) {
  if (sideOf(war, id)?.[0] !== id) return;
  const d = usable(w).find((x) => x.id === doctrine);
  (war.plan ??= {})[id] = { ...war.plan?.[id], op: war.plan?.[id]?.op ?? 'standard', doctrine: d?.id, effect: d && effectOf(d) };
  // Der laufende Versuch gehört noch zur alten Kampfweise.
  w.mind.trials = w.mind.trials.filter((t) => t.war !== war.id || t.lead !== id);
}

// ---------- Weiterentwicklung ----------

const MOST = 16;
/** Zweimal im Jahr: Die beste Kampfweise reift, zwei gute werden gekreuzt, die schwächste wird aufgegeben. */
function develop(w: World) {
  const m = w.mind;
  const tried = usable(w).filter((d) => stat(m, d.id).n >= 3).sort((a, b) => stat(m, b.id).v - stat(m, a.id).v);
  if (tried.length < 2) return;
  const say = (text: string) => { m.log.push({ day: w.day, text }); if (m.log.length > 40) m.log.shift(); };
  const best = tried[0];
  if (best.level < 5 && stat(m, best.id).v > 0) { best.level++; say(`${best.unit} verbessert: Stufe ${best.level}.`); }
  // Kreuzen: der beste mit einem der nächsten, sofern etwas Neues entsteht.
  for (const other of tried.slice(1, 5)) {
    const blocks = [...new Set([...best.blocks, ...other.blocks])].slice(0, 3).sort() as Block[];
    const id = blocks.join('+');
    if (blocks.length < 2 || m.doctrines.some((d) => d.id === id)) continue;
    m.made++;
    const d: Doctrine = {
      id, blocks, op: random(w) < 0.7 ? best.op : other.op, level: 1, generation: Math.max(best.generation, other.generation) + 1,
      name: blocks.map((b) => BLOCKS[b].name).join(' mit ').replace(/ mit (?=.* mit )/, ' und '),
      unit: `${BLOCKS[blocks[0]].unit}-${BLOCKS[blocks[1]].unit}-Verband${blocks[2] ? ` mit ${BLOCKS[blocks[2]].name}` : ''}`,
    };
    m.doctrines.push(d);
    say(`Neu entwickelt: ${d.unit} (${d.name}), aus ${best.name} und ${other.name}.`);
    report(w, 'krieg', `Militärs entwickeln eine neue Kampfweise: ${d.name}.`, []);
    if (w.player) mail(w, 'in', 'KI-Analyse', 'Neue Kampfweise entwickelt', `${d.unit}: ${d.name}. Du kannst sie unter „KI“ in deinen Kriegen einsetzen. Auch deine Gegner können sie nutzen.`);
    break;
  }
  if (m.doctrines.length > MOST) {
    const weak = [...tried].reverse().find((d) => d.blocks.length > 1 && d !== best && !w.wars.some((x) => Object.values(x.plan ?? {}).some((p) => p.doctrine === d.id)));
    if (weak) {
      m.doctrines = m.doctrines.filter((d) => d !== weak);
      for (const k of Object.keys(m.stats)) if (k === weak.id || k.startsWith(`${weak.id}|`)) delete m.stats[k];
      say(`Aufgegeben: ${weak.name}, zu wenig Erfolg.`);
    }
  }
}

// ---------- Bündnisse ----------

export const TRAITS = { nachbar: 'Nachbarn', fern: 'Ferne Partner', stark: 'Militärisch stärkere Partner', klein: 'Kleinere Partner', technik: 'Technisch führende Partner', stabil: 'Stabile Partner' } as const;
type Trait = keyof typeof TRAITS;
export function traitsOf(w: World, id: string, ally: string): Trait[] {
  const a = w.nations[id], b = w.nations[ally];
  return [
    (w.neighbors[id] ?? []).includes(ally) ? 'nachbar' : 'fern', b.military > a.military ? 'stark' : 'klein',
    ...(b.tech > a.tech + 10 ? ['technik' as const] : []), ...(b.stability >= 60 ? ['stabil' as const] : []),
  ];
}
/** Wie gut solche Partner bisher geholfen haben, im Vergleich zum Alleingang (-1 bis 1). */
export function allyValue(w: World, id: string, ally: string): number {
  const list = traitsOf(w, id, ally).map((t) => stat(w.mind, `partner:${t}`)).filter((s) => s.n > 0);
  return list.length ? list.reduce((s, x) => s + x.v * (x.n / (x.n + 3)), 0) / list.length : 0;
}
export const pactFactor = (w: World, id: string, ally: string) => clamp(1 + allyValue(w, id, ally) * 0.5, 0.6, 1.5);

/** Beobachtet jeden Krieg bis zum Ende und bewertet dann die Partner beider Seiten. */
function alliances(w: World) {
  const m = w.mind;
  for (const old of m.watch) {
    if (w.wars.some((x) => x.id === old.war)) continue;
    for (const [i, side] of old.sides.entries()) {
      const lead = side[0];
      if (!w.nations[lead]) continue;
      const score = i ? -old.balance : old.balance;
      for (const ally of side.slice(1, 9)) if (w.nations[ally]) for (const t of traitsOf(w, lead, ally)) learn(m, `partner:${t}`, score);
    }
  }
  m.watch = w.wars.filter((x) => w.nations[x.attackers[0]] && w.nations[x.defenders[0]]).map((war) => {
    if (!m.watch.some((o) => o.war === war.id)) (m.habits[war.attackers[0]] ??= { wars: 0, ops: {} }).wars++;
    const a = war.attackers[0], d = war.defenders[0];
    const balance = clamp(landHeld(w, war, a) * 0.1 + (exhaustion(w, war, d) - exhaustion(w, war, a)) / 100, -1, 1);
    return { war: war.id, sides: [[...war.attackers], [...war.defenders]], balance };
  });
}

// ---------- Haushalt ----------

export const STYLES: Record<string, { name: string; shift: Partial<Budget> }> = {
  ausgleich: { name: 'Ausgewogen', shift: {} },
  wirtschaft: { name: 'Industrie zuerst', shift: { industry: 8, military: -3, research: -5 } },
  forschung: { name: 'Forschung zuerst', shift: { research: 8, industry: -4, military: -3 } },
  ruestung: { name: 'Militär zuerst', shift: { military: 8, social: -4, industry: -3 } },
  soziales: { name: 'Soziales zuerst', shift: { social: 8, military: -4, research: -3 } },
};
const worthOf = (w: World, id: string) => { const n = w.nations[id]; return Math.log(n.gdp) * 4 + Math.log(Math.max(1, n.military)) * 0.2 + n.stability / 50 + n.tech / 40; };
/** Der Haushaltsstil eines KI-Staats: ein Jahr lang fest, danach ausgewertet und neu gewählt. */
export function budgetStyle(w: World, id: string): Partial<Budget> {
  const m = w.mind;
  const now = m.style[id];
  if (now && w.day - now.since < 365) return STYLES[now.key].shift;
  const value = worthOf(w, id);
  if (now) learn(m, `haushalt:${now.key}`, (value - now.value) * 1.5);
  const key = Object.keys(STYLES).map((k) => { const s = stat(m, `haushalt:${k}`); return { k, score: s.v + 0.3 / Math.sqrt(s.n + 1) + random(w) * 0.3 }; }).sort((a, b) => b.score - a.score)[0].k;
  m.style[id] = { key, since: w.day, value };
  return STYLES[key].shift;
}

// ---------- Ablauf und Auskunft ----------

export function mindMonth(w: World) {
  alliances(w);
  wars(w);
  if (Math.floor(w.day / 30) % 6 === 0) develop(w);
}

/** Auskunft über einen Gegner: Was er kann, was er gern tut und wo er schwach ist. */
export function assess(w: World, me: string, id: string): { danger: number; habits: string[]; weak: string[]; best?: { d: Doctrine; s: Stat }; situation?: string } {
  const n = w.nations[id], mine = w.nations[me];
  const war = warsOf(w, me).find((x) => enemiesOf(x, me).includes(id));
  const habit = w.mind.habits[id];
  const fav = habit && Object.entries(habit.ops).sort((a, b) => b[1] - a[1])[0];
  const busy = warsOf(w, id).length;
  const helpers = partners(w, id).filter(([, r]) => r.pact).length;
  const weight = Math.log2((n.military + 1) / (mine.military + 1));
  const danger = Math.round(clamp(45 + weight * 14 - peek(w, me, id).value * 0.25 + n.traits.aggression * 15 + (habit?.wars ?? 0) * 5 - busy * 6, 0, 100));
  const habits = [
    habit?.wars ? `hat in dieser Partie ${habit.wars} ${habit.wars === 1 ? 'Krieg' : 'Kriege'} begonnen` : 'hat in dieser Partie noch keinen Krieg begonnen',
    ...(fav ? [`kämpft meist mit „${OPERATIONS[fav[0] as Operation].name}“`] : []),
    helpers ? `hat ${helpers} Bündnispartner` : 'steht ohne Bündnispartner da',
  ];
  const weak = [
    ...(n.stability < 40 ? ['im Innern instabil'] : []), ...(busy > (war ? 1 : 0) ? ['durch andere Kriege gebunden'] : []), ...(n.treasury < 0 ? ['hoch verschuldet'] : []),
    ...(n.tech < mine.tech - 10 ? ['technisch unterlegen'] : []), ...(n.energy.out < n.energy.use * 0.7 ? ['abhängig von Energieimporten'] : []), ...(war && exhaustion(w, war, id) > 50 ? ['kriegsmüde'] : []),
  ];
  const situation = war && sideOf(war, me)![0] === me ? situationOf(w, war, me) : `${weight < -0.5 ? 'stark' : weight > 0.5 ? 'schwach' : 'gleich'}-wartet`;
  const best = ranking(w, situation)[0];
  return { danger, habits, weak, best: best?.s.n ? best : undefined, situation };
}
/** Gegner, die den Spieler etwas angehen: Kriegsgegner zuerst, dann die schlechtesten Beziehungen. */
export function rivals(w: World, me: string): string[] {
  const foes = warsOf(w, me).flatMap((x) => enemiesOf(x, me));
  const bad = partners(w, me).filter(([id, r]) => w.nations[id] && (r.value < -25 || r.war) && coreOf(id).length).sort((a, b) => a[1].value - b[1].value).map(([id]) => id);
  return [...new Set([...foes.filter((id) => w.nations[id]), ...bad])].slice(0, 5);
}
/** Staaten, die nach aller Erfahrung gute neue Partner wären. */
export function goodAllies(w: World, me: string): { id: string; value: number }[] {
  return partners(w, me).filter(([id, r]) => w.nations[id] && !r.pact && !r.war && r.value > 0 && coreOf(id).length)
    .map(([id, r]) => ({ id, value: allyValue(w, me, id) + r.value / 200 + Math.min(0.4, w.nations[id].military / (w.nations[me].military * 5 + 1)) }))
    .sort((a, b) => b.value - a.value).slice(0, 3);
}
