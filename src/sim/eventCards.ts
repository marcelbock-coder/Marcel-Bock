// Weitere Krisenkarten mit spürbaren Folgen. Alle Vorfälle sind erfunden.
import { homeOf } from './secession';
import { choice, type Card, type Ctx } from './cards';
import { report } from './actions';
import { provinces } from './geo';
import { random } from './rng';
import { clamp, partners, shift } from './relations';
import { ownerOf } from './transfer';
import { controllerOf, warOf } from './war';
import type { World } from './types';

const stab = (c: Ctx, v: number) => { c.me.stability = clamp(c.me.stability + v, 0, 100); };
const fame = (c: Ctx, v: number) => { c.me.prestige = clamp(c.me.prestige + v, 0, 100); };
const pay = (c: Ctx, share: number) => { c.me.treasury -= c.me.gdp * share; };
const boom = (c: Ctx, growth: number, months: number) => { c.me.shock = { growth, until: c.w.day + months * 30 }; };
const rel = (c: Ctx, v: number) => c.other && shift(c.w, c.me.id, c.other.id, v);
const armies = (c: Ctx, v: number) => { for (const a of c.w.armies) if (a.nation === c.me.id) a.strength = clamp(a.strength + v, 1, 100); };

const pick = <T>(w: World, list: T[]) => list[Math.floor(random(w) * list.length)];
/** Dazugewonnene Regionen: Dort kann es Aufstände geben. */
const newLand = (w: World, me: string) => Object.keys(w.owner).map(Number).filter((p) => ownerOf(w, p) === me && homeOf(w, p) !== me);
const great = (w: World, me: string) => pick(w, ['USA', w.epoch === 1936 ? 'GBR' : 'CHN'].filter((id) => id !== me && w.nations[id])) ?? null;
const enemy = (w: World, me: string) => { const war = warOf(w, me); return war ? (war.attackers.includes(me) ? war.defenders : war.attackers)[0] : null; };
const friend = (w: World, me: string) => pick(w, partners(w, me).filter(([id, r]) => r.value > 25 && w.nations[id].gdp > 2e5).map(([id]) => id)) ?? null;

/** Ein Teil des dazugewonnenen Landes geht an den früheren Staat zurück. */
function loseRegions(c: Ctx, part: number) {
  const land = newLand(c.w, c.me.id);
  const back = land.slice(0, Math.max(1, Math.round(land.length * part)));
  for (const p of back) {
    if (homeOf(c.w, p) === provinces()[p].owner) delete c.w.owner[p];
    else c.w.owner[p] = homeOf(c.w, p);
  }
  if (back.length) report(c.w, 'krise', `${c.me.name} verliert ${back.length === 1 ? provinces()[back[0]].name : `${back.length} Regionen`}.`, [c.me.id, homeOf(c.w, back[0])]);
}

export const MORE_CARDS: Record<string, Card> = {
  independence: {
    title: 'Unabhängigkeitsbewegung', when: (w, me) => newLand(w, me).length > 0,
    text: () => 'In den neu angeschlossenen Gebieten fordern viele die Trennung.',
    choices: [
      choice('Autonomie gewähren', 'Kostet Geld, das Land bleibt', (c) => { pay(c, 0.015); stab(c, 2); }),
      choice('Abstimmen lassen', 'Riskant, hohes Ansehen', (c) => { fame(c, 10); if (random(c.w) < 0.55) loseRegions(c, 0.5); else stab(c, 8); }),
      choice('Militärisch niederhalten', 'Gebiet bleibt, Ansehen und Ruhe leiden', (c) => { fame(c, -15); stab(c, -8); pay(c, 0.008); }),
      choice('Die Gebiete zurückgeben', 'Alles Dazugewonnene ist weg, Ruhe im Land', (c) => { loseRegions(c, 1); stab(c, 10); fame(c, 8); }),
    ],
  },
  coup: {
    title: 'Putschgerüchte', when: (w, me) => w.nations[me].stability < 45,
    text: () => 'Teile der Armee sollen einen Umsturz planen.',
    choices: [
      choice('Verdächtige festsetzen', 'Ruhe, aber Armee geschwächt', (c) => { c.me.military *= 0.92; armies(c, -10); stab(c, 6); }),
      choice('Sold erhöhen', 'Teuer, die Armee steht zu dir', (c) => { pay(c, 0.015); c.me.military *= 1.03; stab(c, 4); }),
      choice('Ignorieren', 'Vielleicht nur Gerede, vielleicht nicht', (c) => { if (random(c.w) < 0.45) { stab(c, -20); pay(c, 0.02); boom(c, -3, 9); report(c.w, 'krise', `Putschversuch in ${c.me.name}.`, [c.me.id]); } }),
    ],
  },
  deposit: {
    title: 'Riesiges Rohstoffvorkommen entdeckt',
    text: () => 'Geologen melden den größten Fund seit Jahrzehnten.',
    choices: [
      choice('Selbst fördern', 'Teuer, deutlich mehr Rohstoffe und Wachstum', (c) => { pay(c, 0.02); c.me.materials.out *= 1.35; boom(c, 1.5, 24); }),
      choice('An ausländische Firmen vergeben', 'Sofort Geld, weniger Ertrag', (c) => { pay(c, -0.025); c.me.materials.out *= 1.1; }),
      choice('Naturschutzgebiet ausweisen', 'Großes Ansehen', (c) => { fame(c, 9); stab(c, 2); }),
    ],
  },
  invest: {
    title: 'Milliardenangebot einer Großmacht', target: great,
    text: (c) => `${c.other!.name} bietet an, Häfen, Netze und Fabriken zu finanzieren.`,
    choices: [
      choice('Annehmen', 'Geld und Industrie, die andere Großmacht ist verärgert', (c) => { pay(c, -0.03); c.me.industry *= 1.08; rel(c, 18); const rival = c.other!.id === 'USA' ? 'CHN' : 'USA'; if (c.w.nations[rival] && rival !== c.me.id) shift(c.w, c.me.id, rival, -20); }),
      choice('Höflich ablehnen', 'Unabhängig bleiben', (c) => { rel(c, -6); fame(c, 3); }),
    ],
  },
  refugees: {
    title: 'Hunderttausende an der Grenze', target: (w, me) => pick(w, (w.neighbors[me] ?? []).filter((x) => w.nations[x])) ?? null,
    text: (c) => `Aus ${c.other!.name} fliehen Menschen zu uns.`,
    choices: [
      choice('Aufnehmen', 'Kostet, mehr Einwohner und Ansehen', (c) => { pay(c, 0.012); c.me.pop *= 1.01; fame(c, 8); stab(c, -4); rel(c, 4); }),
      choice('Grenze schließen', 'Ruhe im Land, Ansehen leidet', (c) => { fame(c, -8); stab(c, 2); rel(c, -12); }),
    ],
  },
  armsDeal: {
    title: 'Rüstungsangebot', target: friend,
    text: (c) => `${c.other!.name} bietet moderne Waffensysteme an.`,
    choices: [
      choice('Großes Paket kaufen', 'Sehr teuer, Armee deutlich stärker', (c) => { pay(c, 0.025); c.me.military *= 1.15; c.me.tech = clamp(c.me.tech + 2, 0, 100); armies(c, 15); rel(c, 10); }),
      choice('Kleines Paket kaufen', 'Maßvoll', (c) => { pay(c, 0.01); c.me.military *= 1.05; armies(c, 5); rel(c, 4); }),
      choice('Verzichten', 'Spart Geld', () => {}),
    ],
  },
  mutiny: {
    title: 'Kriegsmüdigkeit an der Front', target: enemy,
    text: () => 'Einheiten verweigern den Befehl. Zu Hause wachsen die Proteste.',
    choices: [
      choice('Truppen ablösen und Sold zahlen', 'Teuer, Armeen erholen sich', (c) => { pay(c, 0.012); armies(c, 10); }),
      choice('Durchhalteparolen', 'Kostenlos, Stimmung sinkt', (c) => { armies(c, -10); stab(c, -6); }),
      choice('Mit Härte durchgreifen', 'Front hält, Ruhe im Land leidet', (c) => { stab(c, -10); fame(c, -5); }),
    ],
  },
  breakthrough: {
    title: 'Der Geheimdienst hat die Pläne des Gegners', target: enemy,
    text: (c) => `Wir kennen die Stellungen von ${c.other!.name}.`,
    choices: [
      choice('Sofort zuschlagen', 'Gegnerische Armeen schwer getroffen', (c) => { for (const a of c.w.armies) if (a.nation === c.other!.id) a.strength = clamp(a.strength - 18, 1, 100); }),
      choice('Geduldig nutzen', 'Eigene Technik und Armeen profitieren', (c) => { c.me.tech = clamp(c.me.tech + 2, 0, 100); armies(c, 8); }),
    ],
  },
  partisans: {
    title: 'Partisanen im besetzten Gebiet', target: enemy,
    when: (w, me) => Object.keys(w.control).some((p) => controllerOf(w, +p) === me),
    text: () => 'Anschläge treffen unseren Nachschub hinter der Front.',
    choices: [
      choice('Nachschub schützen', 'Kostet Geld und etwas Kampfkraft', (c) => { pay(c, 0.008); armies(c, -4); }),
      choice('Versorgung der Bevölkerung verbessern', 'Teurer, hohes Ansehen', (c) => { pay(c, 0.012); fame(c, 7); }),
      choice('Ein Gebiet räumen', 'Kürzere Front', (c) => { const held = Object.keys(c.w.control).map(Number).filter((p) => c.w.control[p] === c.me.id); const p = pick(c.w, held); if (p !== undefined) { delete c.w.control[p]; armies(c, 6); } }),
    ],
  },
  summit: {
    title: 'Einladung zum Friedensgipfel', target: enemy,
    text: (c) => `Vermittler wollen uns und ${c.other!.name} an einen Tisch holen.`,
    choices: [
      choice('Hinfahren', 'Entspannung und Ansehen', (c) => { rel(c, 20); fame(c, 5); }),
      choice('Absagen', 'Stärke zeigen', (c) => { stab(c, 3); fame(c, -5); }),
    ],
  },
};
