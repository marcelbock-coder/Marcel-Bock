// Schwierigkeitsgrade. Sie ändern nur, wie gut es dem Spieler geht und wie angriffslustig die KI ihm gegenüber ist.
import type { World } from './types';

export const LEVELS = {
  rekrut: { name: 'Rekrut', text: 'Mehr Einnahmen, stärkere Truppen, niemand greift dich an.', income: 1.2, mood: 8, combat: 1.25, peace: 15, attack: 0 },
  offizier: { name: 'Offizier', text: 'Faire Regeln, niemand greift dich an.', income: 1, mood: 0, combat: 1, peace: 0, attack: 0 },
  general: { name: 'General', text: 'Knappere Kasse, und Nachbarn mit Groll können angreifen.', income: 0.95, mood: -4, combat: 0.9, peace: -8, attack: 1 },
  stratege: { name: 'Stratege', text: 'Wenig Spielraum, harte Gegner, schwerer Frieden.', income: 0.9, mood: -8, combat: 0.8, peace: -15, attack: 3 },
} as const;

export type Level = keyof typeof LEVELS;

/** Werte für diesen Staat: Für alle außer dem Spieler gilt Offizier. */
export const rules = (w: World, id: string) => LEVELS[id === w.player ? w.level : 'offizier'];
