// Eingliederung: Ein kleines, abgelegenes Gebiet (wie Kaliningrad oder Ostpreußen) kann ausnahmsweise
// doch Teil des Staates werden. Nicht sofort, sondern in drei Schritten über mehrere Jahre.
import { report } from './actions';
import { note } from './chronicle';
import { provinces } from './geo';
import { mail } from './mail';
import { random } from './rng';
import { clamp, shift } from './relations';
import { homeOf } from './secession';
import { annex, ownerOf } from './transfer';
import { warBetween, warOf } from './war';
import type { World } from './types';

/** Höchstens so viele zusammenhängende Regionen, und höchstens eine Exklave je Staat. */
export const LIMIT = 3;
export const STEPS = [
  { name: 'Verwaltungsvertrag', text: 'Behörden, Recht und Währung werden eingeführt.', days: 360, cost: 0.004 },
  { name: 'Wiederaufbau', text: 'Verkehr, Versorgung und Schulen werden aufgebaut.', days: 720, cost: 0.008 },
  { name: 'Volksabstimmung', text: 'Die Bevölkerung entscheidet über die Zugehörigkeit.', days: 360, cost: 0.002 },
] as const;

export interface Integration { by: string; origin: string; land: number[]; step: number; due: number }

/** Zusammenhängende Besatzungszonen eines Staates. */
export function zones(w: World, by: string): number[][] {
  const left = new Set(Object.keys(w.control).map(Number).filter((p) => w.control[p] === by && ownerOf(w, p) !== by && !warBetween(w, by, ownerOf(w, p))));
  const out: number[][] = [];
  for (const start of [...left]) {
    if (!left.delete(start)) continue;
    const part = [start];
    for (let i = 0; i < part.length; i++) for (const q of provinces()[part[i]].n) if (ownerOf(w, q) === ownerOf(w, start) && left.delete(q)) part.push(q);
    out.push(part);
  }
  return out;
}

/** Hat der Staat schon ein abgetrenntes Gebiet auf diese Weise erworben oder in Arbeit? */
const used = (w: World, by: string) => w.integrations.some((x) => x.by === by) || w.exclaves.includes(by);

export function mayIntegrate(w: World, by: string, land: number[]): string | null {
  if (!land.length || !land.every((p) => w.control[p] === by)) return 'Das Gebiet ist nicht unter deiner Verwaltung.';
  if (land.length > LIMIT) return `Nur kleine Gebiete mit höchstens ${LIMIT} Regionen.`;
  if (used(w, by)) return 'Diese Ausnahme gibt es nur einmal.';
  if (warBetween(w, by, ownerOf(w, land[0]))) return 'Erst nach Kriegsende.';
  if (w.nations[by].stability < 45) return 'Stabilität mindestens 45.';
  return null;
}
export const stepCost = (w: World, by: string, step: number) => w.nations[by].gdp * STEPS[step].cost;

export function integrate(w: World, by: string, region: number): boolean {
  const land = zones(w, by).find((z) => z.includes(region));
  if (!land || mayIntegrate(w, by, land)) return false;
  w.nations[by].treasury -= stepCost(w, by, 0);
  w.integrations.push({ by, origin: ownerOf(w, land[0]), land, step: 0, due: w.day + STEPS[0].days });
  report(w, 'diplomatie', `${w.nations[by].name} beginnt, ${provinces()[land[0]].name} förmlich einzugliedern.`, [by, ownerOf(w, land[0])]);
  return true;
}

export function integrationMonth(w: World) {
  for (const x of [...w.integrations]) {
    const drop = (why: string) => {
      w.integrations = w.integrations.filter((y) => y !== x);
      if (x.by === w.player) mail(w, 'in', 'Innenministerium', 'Eingliederung gescheitert', why);
    };
    const n = w.nations[x.by];
    if (!n || !x.land.every((p) => w.control[p] === x.by)) { drop('Das Gebiet ist nicht mehr unter unserer Verwaltung.'); continue; }
    // Im Krieg mit dem früheren Besitzer ruht das Verfahren.
    if (warBetween(w, x.by, x.origin)) { x.due += 30; continue; }
    if (w.day < x.due) continue;
    if (x.step === STEPS.length - 1) {
      // Wer Frieden hält und stabil regiert, überzeugt eher.
      const yes = clamp(35 + n.stability * 0.5 - (warOf(w, x.by) ? 20 : 0), 10, 85);
      if (random(w) * 100 >= yes) { drop('Die Bevölkerung hat mit Nein gestimmt. Das Gebiet bleibt Besatzungszone.'); continue; }
      w.integrations = w.integrations.filter((y) => y !== x);
      const holder = x.by;
      annex(w, holder, x.land.filter((p) => homeOf(w, p) !== holder));
      w.exclaves.push(holder);
      shift(w, x.origin, holder, -10);
      const text = `${n.name} gliedert ${provinces()[x.land[0]].name} vollständig ein.`;
      report(w, 'politik', text, [holder, x.origin]);
      note(w, text);
      if (holder === w.player) mail(w, 'in', 'Innenministerium', 'Eingliederung abgeschlossen', text);
      continue;
    }
    n.treasury -= stepCost(w, x.by, x.step + 1);
    x.step++;
    x.due = w.day + STEPS[x.step].days;
    if (x.by === w.player) mail(w, 'in', 'Innenministerium', `Eingliederung: ${STEPS[x.step].name}`, `Schritt ${x.step + 1} von ${STEPS.length} hat begonnen. ${STEPS[x.step].text}`);
  }
}
