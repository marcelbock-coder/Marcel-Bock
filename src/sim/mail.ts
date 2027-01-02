// Postfach: wichtige Nachrichten an den Spieler, getrennt nach Innen und Außen.
import type { World } from './types';

export type Box = 'in' | 'aus';
export interface Mail {
  id: number;
  day: number;
  box: Box;
  from: string; // Absender: Staats-ID oder Ressort
  title: string;
  text: string;
  kind?: 'trade' | 'pact' | 'help' | 'peace' | 'bloc' | 'draft' | 'zone' | 'card' | 'vote'; // Anfragen mit Antwort
  other?: string;
  war?: number;
  province?: number;
  card?: string;
  options?: string[];
  hints?: string[];
  due?: number;
  bloc?: string;
  target?: string;
  answer?: string; // wie entschieden wurde
  read?: boolean;
}

export function mail(w: World, box: Box, from: string, title: string, text: string, extra: Partial<Mail> = {}) {
  if (!w.player) return;
  w.mails.push({ id: w.nextId++, day: w.day, box, from, title, text, ...extra });
  if (w.mails.length > 80) w.mails.shift();
}
