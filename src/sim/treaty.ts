// Abtretungsverträge: Besetztes Land geht friedlich und dauerhaft an den Besatzer über.
import { report } from './actions';
import { note } from './chronicle';
import { capitalOf, coreOf, provinces } from './geo';
import { random } from './rng';
import { clamp, peek, shift } from './relations';
import { atWar, ownerOf } from './war';
import type { World } from './types';

/** Provinzen, die holder besetzt hält und die rechtlich owner gehören. */
export const heldFrom = (w: World, holder: string, owner: string) =>
  Object.keys(w.control).map(Number).filter((p) => w.control[p] === holder && ownerOf(w, p) === owner);

const share = (w: World, owner: string, part: number[]) => part.length / Math.max(1, coreOf(owner).filter((p) => ownerOf(w, p) === owner).length);

/** Ausgleichszahlung nach dem Anteil am Staatsgebiet. */
export const price = (w: World, holder: string, owner: string) => w.nations[owner].gdp * share(w, owner, heldFrom(w, holder, owner)) * 0.5;

export function cessionChance(w: World, holder: string, owner: string, pay: boolean): { percent: number; reasons: [string, number][] } {
  const land = heldFrom(w, holder, owner);
  const capital = capitalOf(owner);
  if (!land.length || (capital !== undefined && land.includes(capital))) return { percent: 0, reasons: [] };
  const a = w.nations[holder];
  const b = w.nations[owner];
  const reasons: [string, number][] = [
    ['Grundwert', 10],
    ['Verhältnis', Math.round(peek(w, holder, owner).value * 0.4)],
    ['Anteil am Staatsgebiet', -Math.round(share(w, owner, land) * 120)],
  ];
  if (pay) reasons.push(['Ausgleichszahlung', 35]);
  if (a.military > b.military * 2) reasons.push(['Kräfteverhältnis', 15]);
  if (b.stability < 40) reasons.push(['Schwache Regierung', 15]);
  return { percent: clamp(reasons.reduce((s, [, v]) => s + v, 0), 0, 95), reasons };
}

/** Schreibt die Provinzen um: Die Grenze verschiebt sich. */
export function cede(w: World, holder: string, owner: string, money = 0) {
  const land = heldFrom(w, holder, owner);
  if (!land.length) return;
  for (const p of land) {
    delete w.control[p];
    if (provinces()[p].owner === holder) delete w.owner[p];
    else w.owner[p] = holder;
  }
  w.nations[holder].treasury -= money;
  w.nations[owner].treasury += money;
  shift(w, holder, owner, 15);
  const text = `Abtretungsvertrag: ${w.nations[owner].name} überlässt ${w.nations[holder].name} ${land.length === 1 ? provinces()[land[0]].name : `${land.length} Regionen`} auf Dauer.`;
  report(w, 'diplomatie', text, [holder, owner]);
  note(w, text);
}

export const treatyReady = (w: World, holder: string, owner: string) => w.day - (w.treaties[`${holder}|${owner}`] ?? -999) >= 180;

/** Angebot des Besatzers an den rechtlichen Eigentümer. */
export function offerCession(w: World, holder: string, owner: string, pay: boolean): boolean {
  if (atWar(w, holder, owner) || !treatyReady(w, holder, owner) || !heldFrom(w, holder, owner).length) return false;
  w.treaties[`${holder}|${owner}`] = w.day;
  const money = pay ? price(w, holder, owner) : 0;
  if (random(w) * 100 >= cessionChance(w, holder, owner, pay).percent) {
    report(w, 'diplomatie', `${w.nations[owner].name} lehnt den Abtretungsvertrag ab.`, [holder, owner]);
    return false;
  }
  cede(w, holder, owner, money);
  return true;
}

/** Monatlich: Auch die KI-Staaten regeln alte Fronten gelegentlich vertraglich. */
export function treatyMonth(w: World) {
  const pairs = new Set(Object.entries(w.control).map(([p, holder]) => `${holder}|${ownerOf(w, Number(p))}`));
  for (const pair of pairs) {
    const [holder, owner] = pair.split('|');
    if (holder === w.player || owner === w.player) continue;
    if (random(w) < 0.03) offerCession(w, holder, owner, random(w) < 0.5);
  }
}
