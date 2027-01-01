// Atomschlag: nur mit eigenen Waffen und nur, wenn es keinen Ausweg mehr gibt.
import { report } from './actions';
import { note } from './chronicle';
import { hasNukes } from './forces';
import { contaminate } from './fallout';
import { mail } from './mail';
import { random } from './rng';
import { clamp, relation, shift } from './relations';
import { capital, controllerOf, foesOf, makePeace, occupied, warsOf } from './war';
import type { War, World } from './types';

/** Kein Ausweg: die Hauptstadt ist gefallen oder ein Viertel des Landes besetzt. */
export function lastResort(w: World, id: string): boolean {
  const foes = foesOf(w, id);
  if (!foes.length) return false;
  const home = capital(w, id);
  return (home !== undefined && foes.includes(controllerOf(w, home))) || occupied(w, id, foes) >= 0.25;
}
export const mayStrike = (w: World, id: string) => hasNukes(w, id) && lastResort(w, id);

function devastate(w: World, id: string) {
  const n = w.nations[id];
  n.stability = clamp(n.stability - 35, 0, 100);
  n.gdp *= 0.75;
  n.pop *= 0.97;
  n.industry *= 0.7;
  for (const a of w.armies) if (a.nation === id) a.strength *= 0.35;
  w.armies = w.armies.filter((a) => a.strength > 5);
}

export function strike(w: World, id: string, target: string): boolean {
  if (!mayStrike(w, id) || !foesOf(w, id).includes(target)) return false;
  const name = (x: string) => w.nations[x].name;
  devastate(w, target);
  contaminate(w, target);
  report(w, 'krieg', `${name(id)} setzt Atomwaffen gegen ${name(target)} ein.`, [id, target]);
  // Die Gegenseite schlägt zurück, wenn jemand dort Atomwaffen hat.
  const wars: War[] = warsOf(w, id).filter((x) => [...x.attackers, ...x.defenders].includes(target));
  const avenger = wars.flatMap((x) => (x.attackers.includes(target) ? x.attackers : x.defenders)).find((x) => hasNukes(w, x));
  if (avenger) {
    devastate(w, id);
    contaminate(w, id);
    report(w, 'krieg', `${name(avenger)} antwortet mit einem Gegenschlag auf ${name(id)}.`, [avenger, id]);
  }
  w.nations[id].prestige = 0;
  for (const other of Object.keys(w.nations)) {
    if (other === id) continue;
    shift(w, other, id, -45);
    const r = relation(w, other, id);
    r.pact = false;
    r.base = Math.min(r.base, -40);
    if (w.nations[other].democracy && !r.sanctions.includes(other)) { r.sanctions.push(other); r.trade = false; }
  }
  note(w, `Atomwaffeneinsatz durch ${name(id)}.`);
  for (const war of wars) if (w.wars.includes(war)) makePeace(w, war, 'ceasefire');
  if (w.player === target) mail(w, 'in', 'Verteidigung', 'Atomangriff auf unser Land', `${name(id)} hat Atomwaffen eingesetzt. Wirtschaft, Streitkräfte und Stabilität sind schwer getroffen.`);
  return true;
}

/** Monatlich: Mächte in auswegloser Lage. Selten, aber möglich. */
export function nukeMonth(w: World) {
  for (const id of Object.keys(w.nations)) {
    if (!mayStrike(w, id)) continue;
    if (id === w.player && !w.delegate) {
      if (!w.mails.some((m) => m.title === 'Letztes Mittel' && w.day - m.day < 360)) mail(w, 'in', 'Verteidigung', 'Letztes Mittel', 'Die Lage ist aussichtslos. Unter „Kriege“ steht jetzt der Einsatz von Atomwaffen zur Verfügung. Die Folgen wären verheerend, auch für uns.');
      continue;
    }
    if (random(w) < (w.nations[id].traits.aggression > 0.6 ? 0.06 : 0.015)) strike(w, id, foesOf(w, id)[0]);
  }
}
