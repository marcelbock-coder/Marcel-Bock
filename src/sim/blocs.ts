// Bündnisse beitreten und verlassen, und wie die Welt auf Angriffe antwortet.
import { ALLIANCES } from '../data/states2026';
import { report } from './actions';
import { random } from './rng';
import { clamp, peek, relation, shift } from './relations';
import type { World } from './types';

const EUROPE = 'ALB AND AUT BEL BGR BIH BLR CHE CYP CZE DEU DNK ESP EST FIN FRA GBR GRC HRV HUN IRL ISL ITA KOS LIE LTU LUX LVA MCO MDA MKD MLT MNE NLD NOR POL PRT ROU SMR SRB SVK SVN SWE UKR'.split(' ');
/** Bündnisse mit Beistandspflicht. */
const DEFENCE = ['nato', 'eu', 'csto'];

export const createBlocs = (): Record<string, string[]> => Object.fromEntries(ALLIANCES.map((a) => [a.id, [...a.members]]));
/** Bestehende und selbst gegründete Bündnisse. */
export const allBlocs = (w: Pick<World, 'ownBlocs'>) => [...ALLIANCES, ...Object.entries(w.ownBlocs).map(([id, b]) => ({ id, name: b.name, color: '#c89b2c', members: [] as string[] }))];
export const blocsOf = (w: World, id: string) => allBlocs(w).filter((a) => w.blocs[a.id].includes(id));
const defends = (w: World, bloc: string) => DEFENCE.includes(bloc) || !!w.ownBlocs[bloc];

export interface Condition { text: string; met: boolean }
export function conditions(w: World, id: string, bloc: string): Condition[] {
  const n = w.nations[id];
  const members = w.blocs[bloc].filter((m) => m !== id && w.nations[m]);
  const values = members.map((m) => peek(w, id, m).value);
  const average = values.reduce((s, v) => s + v, 0) / Math.max(1, values.length);
  const peace: Condition = { text: 'Kein laufender Krieg', met: !w.wars.some((x) => [...x.attackers, ...x.defenders].includes(id)) };
  const liked = (min: number): Condition => ({ text: `Verhältnis zu den Mitgliedern im Schnitt ${min} (jetzt ${Math.round(average)})`, met: average >= min });
  const democracy: Condition = { text: 'Demokratie', met: n.democracy };
  const veto: Condition = { text: 'Kein Mitglied ist verfeindet (Vetorecht)', met: values.every((v) => v > -20) };
  if (bloc === 'nato') return [{ text: 'Lage in Europa oder Nordamerika', met: EUROPE.includes(id) || ['USA', 'CAN', 'TUR'].includes(id) }, democracy, peace, liked(30), veto];
  if (bloc === 'eu') return [{ text: 'Europäischer Staat', met: EUROPE.includes(id) }, democracy, { text: 'Stabilität mindestens 50', met: n.stability >= 50 }, peace, liked(35), veto];
  if (bloc === 'csto') return [peace, { text: `Verhältnis zu Russland mindestens 40 (jetzt ${Math.round(peek(w, id, 'RUS').value)})`, met: id === 'RUS' || peek(w, id, 'RUS').value >= 40 }];
  return [peace, liked(5)];
}

export const mayApply = (w: World, id: string, bloc: string) =>
  !w.blocs[bloc].includes(id) && !w.applications.some((a) => a.id === id && a.bloc === bloc)
  && w.day >= (w.left[`${id}|${bloc}`] ?? -999) + 365 && conditions(w, id, bloc).every((c) => c.met);

export function apply(w: World, id: string, bloc: string): boolean {
  if (!mayApply(w, id, bloc)) return false;
  w.applications.push({ id, bloc, due: w.day + 180 });
  report(w, 'diplomatie', `${w.nations[id].name} beantragt die Aufnahme: ${name(w, bloc)}.`, [id]);
  return true;
}
const name = (w: World, bloc: string) => allBlocs(w).find((a) => a.id === bloc)!.name;

/** Gibt es nach einem Austritt noch ein anderes Band zwischen beiden? */
const stillAllied = (w: World, a: string, b: string) => Object.keys(w.blocs).some((d) => defends(w, d) && w.blocs[d].includes(a) && w.blocs[d].includes(b));

function join(w: World, id: string, bloc: string) {
  for (const m of w.blocs[bloc]) {
    if (!w.nations[m] || m === id) continue;
    const r = relation(w, id, m);
    if (DEFENCE.includes(bloc)) { r.pact = true; r.base = Math.max(r.base, 45); }
    if (bloc !== 'nato') r.trade = true;
    shift(w, id, m, 10);
  }
  w.blocs[bloc].push(id);
}

export function leave(w: World, id: string, bloc: string): boolean {
  if (!w.blocs[bloc].includes(id)) return false;
  w.blocs[bloc] = w.blocs[bloc].filter((m) => m !== id);
  w.left[`${id}|${bloc}`] = w.day;
  for (const m of w.blocs[bloc]) {
    if (!w.nations[m]) continue;
    const r = relation(w, id, m);
    if (defends(w, bloc) && !stillAllied(w, id, m)) { r.pact = false; r.base = Math.min(r.base, 15); }
    shift(w, id, m, bloc === 'brics' ? -8 : -20);
  }
  const n = w.nations[id];
  if (bloc === 'eu') { n.shock = { growth: -2, until: w.day + 720 }; n.stability = clamp(n.stability - 4, 0, 100); }
  // Die Gegenseite begrüßt den Schritt.
  if (bloc === 'nato') for (const other of ['RUS', 'CHN']) if (other !== id && w.nations[other]) shift(w, id, other, 20);
  report(w, 'diplomatie', `${n.name} tritt aus: ${name(w, bloc)}.`, [id]);
  return true;
}

export function blocMonth(w: World) {
  for (const a of w.applications.filter((x) => w.day >= x.due)) {
    w.applications = w.applications.filter((x) => x !== a);
    const ok = conditions(w, a.id, a.bloc).every((c) => c.met) && random(w) < 0.8;
    if (ok) join(w, a.id, a.bloc);
    report(w, 'diplomatie', ok ? `${w.nations[a.id].name} wird Mitglied: ${name(w, a.bloc)}.` : `Aufnahme abgelehnt: ${w.nations[a.id].name}, ${name(w, a.bloc)}.`, [a.id]);
  }
}

/** Ein Angriff bleibt nicht ohne Antwort: Verurteilung, Sanktionen, gekündigte Bündnisse, Ausschluss. */
export function outrage(w: World, attacker: string, target: string, involved: string[]) {
  // Verbündete lassen sich nicht angreifen, man muss vorher austreten. Die übrigen Mitglieder reagieren hart.
  const attacked = blocsOf(w, target).filter((a) => defends(w, a.id));
  let sanctions = 0;
  let pacts = 0;
  for (const c of Object.values(w.nations)) {
    if (c.id === attacker || involved.includes(c.id)) continue;
    const before = peek(w, c.id, attacker);
    const bond = peek(w, c.id, target);
    const sameClub = attacked.some((a) => w.blocs[a.id].includes(c.id));
    const sides = sameClub || bond.pact || bond.value - before.value > 25;
    if (!sides && !(c.democracy && before.value < 60)) continue;
    shift(w, c.id, attacker, sameClub ? -60 : sides ? -35 : -10);
    const r = relation(w, c.id, attacker);
    if (r.pact && (sameClub || (sides && r.value < 30))) {
      r.pact = false;
      pacts++;
      r.base = Math.min(r.base, 0);
    }
    if (!r.pact && sides && r.value < -20 && !r.sanctions.includes(c.id) && c.gdp > 2e4) {
      r.sanctions.push(c.id);
      r.trade = false;
      r.base = Math.min(r.base, -30);
      sanctions++;
    }
  }
  if (sanctions || pacts) report(w, 'krise', `Empörung über ${w.nations[attacker].name}. Neue Sanktionen: ${sanctions}, gekündigte Bündnisse: ${pacts}.`, [attacker, target]);
}
