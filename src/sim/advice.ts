// Lagebeurteilung der Verbündeten: Jeder schlägt aus seiner Sicht etwas vor, befolgen muss man es nicht.
import { done, homeBase, KINDS, mayRaise, power } from './forces';
import { provinces } from './geo';
import { OPERATIONS, planOf, sectors, type Operation } from './plan';
import { mayResearch, PROJECTS, researchOf, type Project } from './research';
import { capital, controllerOf, ownerOf, sideOf } from './war';
import type { Command, War, World } from './types';

export interface Advice { from: string; text: string; label?: string; command?: Command }

export function alliedAdvice(w: World, war: War, me: string): Advice[] {
  const side = sideOf(war, me);
  const allies = (side ?? []).filter((id) => id !== me && w.nations[id]).sort((a, b) => w.nations[b].military - w.nations[a].military);
  if (!side || !allies.length) return [];
  const enemies = side === war.attackers ? war.defenders : war.attackers;
  const leads = side[0] === me;
  const plan = planOf(war, me);
  const strength = (ids: string[]) => w.armies.filter((a) => ids.includes(a.nation)).reduce((s, a) => s + power(w, a), 0);
  const ratio = strength(side) / (strength(enemies) + 0.01);
  const count = (ids: string[], kind: string) => w.armies.filter((a) => ids.includes(a.nation) && a.kind === kind).length;
  const ideas: Omit<Advice, 'from'>[] = [];

  // Bedrohte Abschnitte zuerst.
  const threat = sectors(w, war, me).find((s) => !s.attacking);
  if (threat) ideas.push({ text: `Bei ${threat.name} greift der Gegner an. Verstärkt dort, bevor die Front reißt.`, label: 'Verstärken', command: { type: 'sector', war: war.id, province: threat.at, move: 'reinforce' } });

  if (leads) {
    const op: Operation = ratio > 1.5 ? 'offensive' : ratio < 0.8 ? 'defence' : 'encircle';
    const why = ratio > 1.5 ? 'Wir sind klar überlegen. Jetzt angreifen, ehe sich der Gegner fängt.'
      : ratio < 0.8 ? 'Wir sind unterlegen. Stellungen halten, Verluste sparen und Zeit gewinnen.'
        : 'Die Kräfte sind ausgeglichen. Wir sollten den Gegner von mehreren Seiten fassen.';
    if (plan.op !== op) ideas.push({ text: why, label: OPERATIONS[op].name, command: { type: 'operation', war: war.id, op } });
    const goal = capital(w, enemies[0]);
    if (goal !== undefined && ratio >= 0.8 && plan.focus !== goal && enemies.includes(controllerOf(w, goal))) {
      ideas.push({ text: `Der Krieg entscheidet sich in ${provinces()[goal].name}. Macht die Hauptstadt zum Schwerpunkt.`, label: 'Schwerpunkt setzen', command: { type: 'focus', war: war.id, province: goal } });
    }
  }

  const base = homeBase(w, me, 'air');
  if (count(enemies, 'air') > count(side, 'air') && base !== undefined && !mayRaise(w, me, 'air', base)) {
    ideas.push({ text: 'Der Gegner beherrscht den Luftraum. Wir brauchen mehr Staffeln.', label: `${KINDS.air.name} aufstellen`, command: { type: 'recruit', kind: 'air' } });
  }

  if (!researchOf(w, me).active) {
    const order: Project[] = count(side, 'air') ? ['weapons', 'logistics', 'aviation', 'robotics'] : ['weapons', 'logistics', 'robotics', 'navy'];
    const next = order.find((p) => !done(w, me, p) && !mayResearch(w, me, p));
    if (next) ideas.push({ text: `Eure Forschung steht still. ${PROJECTS[next].name} würde uns im Feld helfen.`, label: `${PROJECTS[next].name} erforschen`, command: { type: 'research', project: next } });
  }

  const lost = provinces().findIndex((_, i) => ownerOf(w, i) === me && enemies.includes(controllerOf(w, i)));
  if (lost >= 0) ideas.push({ text: `${provinces()[lost].name} ist besetzt. Holt es zurück, sonst verliert ihr es beim Frieden.` });
  if (ratio < 0.5) ideas.push({ text: 'Militärisch ist das kaum zu gewinnen. Sucht weitere Unterstützer oder verhandelt, solange ihr noch etwas in der Hand habt.' });
  ideas.push({ text: ratio >= 1 ? 'Der Plan trägt. Haltet den Nachschub aufrecht und lasst die Hauptstadt nicht ungeschützt.' : 'Zieht Verbände an die Front zusammen, statt sie einzeln zu schicken.' });

  // Jeder Verbündete trägt höchstens einen Vorschlag bei.
  return ideas.slice(0, Math.min(3, allies.length)).map((idea, i) => ({ ...idea, from: allies[i] }));
}
