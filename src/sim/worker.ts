import type { Mind } from './mind';
import { setEpoch, type Epoch } from './epoch';
import { createWorld } from './setup';
import { command, tick } from './tick';
import type { Level } from './levels';
import type { Command, Seed, World } from './types';

export type ToWorker =
  | { type: 'epoch'; epoch: Epoch }
  | { type: 'new'; seeds: Seed[]; neighbors: World['neighbors']; seed: number; player: string | null; level: Level; ironman: boolean; mind: Mind | null }
  | { type: 'load'; world: World }
  | { type: 'speed'; daysPerSecond: number }
  | { type: 'command'; command: Command };

let world: World | null = null;
let speed = 0;
let owed = 0;
const send = () => world && postMessage(world);

onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === 'epoch') { setEpoch(m.epoch); return; }
  else if (m.type === 'new') { world = createWorld(m.seeds, m.neighbors, m.seed, m.player, m.level, m.ironman, m.mind); speed = 0; }
  else if (m.type === 'load') { world = m.world; speed = 0; }
  else if (m.type === 'speed') speed = m.daysPerSecond;
  else if (world) command(world, m.command);
  send();
};

setInterval(() => {
  if (!world || !speed || world.wars.some((x) => x.surrender)) return;
  owed += speed / 4;
  if (owed < 1) return;
  for (; owed >= 1; owed--) tick(world);
  if (world.wars.some((x) => x.surrender)) owed = 0;
  send();
}, 250);
