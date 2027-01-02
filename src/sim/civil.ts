// Bürgerkrieg: Ein Teil des Landes erhebt sich. Am Ende gehört alles wieder einem.
import { report } from './actions';
import { note } from './chronicle';
import { coreOf, km, provinces } from './geo';
import { mail } from './mail';
import { createParties } from './politics';
import { random } from './rng';
import { clamp, forget, relation } from './relations';
import { annex, ownerOf } from './transfer';
import { capital, controllerOf, openWar, standsDown, warOf } from './war';
import type { Nation, War, World } from './types';

export const rebelsOf = (id: string) => `R_${id}`;
export const isRebel = (id: string) => id.startsWith('R_');

export function mayRevolt(w: World, id: string) {
  return !isRebel(id) && !!w.nations[id] && !w.nations[rebelsOf(id)] && coreOf(id).filter((p) => ownerOf(w, p) === id && controllerOf(w, p) === id).length >= 6;
}

export function civilWar(w: World, id: string, name = `Rebellen (${w.nations[id].name})`): boolean {
  if (!mayRevolt(w, id)) return false;
  const parent = w.nations[id];
  const land = coreOf(id).filter((p) => ownerOf(w, p) === id && controllerOf(w, p) === id);
  const home = capital(w, id) ?? land[0];
  // Der Aufstand beginnt möglichst weit weg von der Hauptstadt.
  const seed = [...land].sort((a, b) => km(b, home) - km(a, home))[Math.floor(random(w) * 3)];
  const part = [seed];
  const size = Math.max(2, Math.floor(land.length * (0.3 + random(w) * 0.15)));
  for (let i = 0; i < part.length && part.length < size; i++) {
    for (const q of provinces()[part[i]].n) if (part.length < size && q !== home && land.includes(q) && !part.includes(q)) part.push(q);
  }
  const R = rebelsOf(id);
  const state: Nation = {
    ...structuredClone(parent), id: R, name, pop: 1, gdp: 1, industry: 1, treasury: 0, stability: 55, prestige: 10, agency: 0,
    parties: createParties(w, R, false), democracy: false, nextElection: null, newGovernment: w.day, shock: { growth: 0, until: 0 },
    energy: { out: 0, use: 1 }, materials: { out: 0, use: 1 },
  };
  w.nations[R] = state;
  annex(w, R, part);
  state.energy.use = state.materials.use = state.industry = Math.max(1, state.industry);
  state.manpower = Math.round(state.pop * 0.012);
  state.treasury = state.gdp * 0.05;
  // Ein Teil des Militärs läuft über.
  state.military = Math.max(1, Math.round(parent.military * 0.45));
  parent.military = Math.max(1, Math.round(parent.military * 0.55));
  w.armies = w.armies.filter((a, i) => a.nation !== id || (!part.includes(a.at) && i % 2 === 0) || !!warOf(w, id));
  w.capitals[R] = seed;
  w.neighbors = { ...w.neighbors, [R]: [id] };
  Object.assign(relation(w, R, id), { value: -90, base: -60 });
  const war = openWar(w, R, id);
  war.civil = id;
  parent.stability = clamp(parent.stability + 8, 0, 100);
  const text = `Bürgerkrieg in ${parent.name}: ${part.length} Regionen erheben sich.`;
  report(w, 'krieg', text, [id, R]);
  note(w, text);
  if (w.player === id) mail(w, 'in', 'Innenministerium', 'Bürgerkrieg', `${text} Schlage den Aufstand nieder, bevor die Hauptstadt fällt.`);
  return true;
}

/** Nach dem Ende gehört alles wieder dem Staat; siegen die Rebellen, regieren sie ihn. */
export function reunite(w: World, war: War, rebelsWon: boolean) {
  const id = war.civil!;
  const R = rebelsOf(id);
  const rebels = w.nations[R];
  if (!rebels) return;
  const parent = w.nations[id];
  annex(w, id, Object.keys(w.owner).map(Number).filter((p) => w.owner[p] === R));
  for (const p of Object.keys(w.control).map(Number)) {
    if (w.control[p] === R) { if (ownerOf(w, p) === id) delete w.control[p]; else w.control[p] = id; }
    else if (w.control[p] === id && ownerOf(w, p) === id) delete w.control[p];
  }
  w.armies = w.armies.filter((a) => a.nation !== R);
  parent.military += rebels.military;
  if (rebelsWon) {
    parent.democracy = rebels.democracy;
    parent.parties = createParties(w, id, false);
    parent.nextElection = null;
    parent.newGovernment = w.day;
    parent.stability = 45;
  }
  for (const other of [...war.attackers, ...war.defenders]) if (other !== R) Object.assign(relation(w, other, R), { war: false });
  war.attackers = war.attackers.filter((x) => x !== R);
  war.defenders = war.defenders.filter((x) => x !== R);
  w.wars = w.wars.filter((x) => x !== war);
  for (const x of w.wars) { x.attackers = x.attackers.filter((n) => n !== R); x.defenders = x.defenders.filter((n) => n !== R); }
  w.wars = w.wars.filter((x) => x.attackers.length && x.defenders.length);
  delete w.nations[R];
  delete w.capitals[R];
  delete w.neighbors[R];
  forget(w, R);
  // Wer nirgends mehr kämpft, demobilisiert.
  w.armies = w.armies.filter((a) => !!warOf(w, a.nation) || standsDown(w, a));
  w.mails = w.mails.filter((m) => m.other !== R && m.from !== R);
  if (w.card?.other === R) w.card = undefined;
  const text = rebelsWon ? `Die Rebellen übernehmen die Macht in ${parent.name}.` : `Bürgerkrieg beendet: ${parent.name} ist wieder vereint.`;
  report(w, 'krieg', text, [id]);
  note(w, text);
}

export function civilMonth(w: World) {
  // 1936 beginnt im Juli der Spanische Bürgerkrieg.
  if (w.epoch === 1936 && w.day >= 198 && !w.seen.includes('spanien')) {
    w.seen.push('spanien');
    civilWar(w, 'ESP', 'Nationalisten (Spanien)');
  }
  for (const id of Object.keys(w.nations)) {
    const n = w.nations[id];
    if (!n || n.stability >= 28 || w.wars.filter((x) => x.civil).length >= 2 || !mayRevolt(w, id)) continue;
    if (id === w.player && n.stability >= 20 && !w.mails.some((m) => m.title === 'Unruhen im Land' && w.day - m.day < 180)) {
      mail(w, 'in', 'Innenministerium', 'Unruhen im Land', `Die Stabilität liegt bei ${Math.round(n.stability)}. Fällt sie weiter, droht ein Bürgerkrieg. Mehr Sozialausgaben helfen.`);
    }
    if (random(w) < ((28 - n.stability) / 28) * 0.025) { civilWar(w, id); return; }
  }
}
