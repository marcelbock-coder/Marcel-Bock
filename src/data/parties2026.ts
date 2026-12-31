// Parteien zum Spielstart. Richtung und Zustimmung sind grobe Spielwerte, keine Umfragen und keine Wertung.
import type { Family, Party } from '../sim/types';

const p = (name: string, family: Family, support: number, gov = false): Party => ({ name, family, support, gov });

export const PARTIES: Record<string, Party[]> = {
  USA: [p('Republikaner', 'konservativ', 48, true), p('Demokraten', 'sozial', 52)],
  DEU: [p('CDU/CSU', 'konservativ', 27, true), p('SPD', 'sozial', 16, true), p('AfD', 'national', 25), p('Bündnis 90/Die Grünen', 'grün', 13), p('Die Linke', 'links', 11)],
  FRA: [p('Renaissance', 'liberal', 18, true), p('Rassemblement National', 'national', 33), p('La France insoumise', 'links', 17), p('Parti socialiste', 'sozial', 16), p('Les Républicains', 'konservativ', 14)],
  GBR: [p('Labour', 'sozial', 28, true), p('Conservatives', 'konservativ', 20), p('Reform UK', 'national', 25), p('Liberal Democrats', 'liberal', 13), p('Green Party', 'grün', 11)],
  ITA: [p('Fratelli d’Italia', 'national', 30, true), p('Partito Democratico', 'sozial', 24), p('Movimento 5 Stelle', 'links', 14), p('Forza Italia', 'konservativ', 10, true), p('Lega', 'national', 8, true)],
  ESP: [p('PSOE', 'sozial', 28, true), p('Partido Popular', 'konservativ', 33), p('Vox', 'national', 17), p('Sumar', 'links', 9, true)],
  POL: [p('Koalicja Obywatelska', 'liberal', 35, true), p('PiS', 'national', 30), p('Konfederacja', 'national', 14), p('Lewica', 'sozial', 8, true)],
  TUR: [p('AKP', 'konservativ', 34, true), p('CHP', 'sozial', 36), p('MHP', 'national', 8, true), p('DEM-Partei', 'links', 9)],
  IND: [p('BJP', 'national', 42, true), p('Indischer Nationalkongress', 'sozial', 26)],
  JPN: [p('LDP', 'konservativ', 38, true), p('Japan Innovation Party', 'liberal', 10, true), p('Konstitutionell-Demokratische Partei', 'sozial', 16)],
  ISR: [p('Yashar', 'liberal', 22, true), p('Israel Beitenu', 'national', 9, true), p('Die Demokraten', 'sozial', 9, true), p('Jesch Atid', 'liberal', 8, true), p('Vereinigtes Thora-Judentum', 'konservativ', 6, true), p('Likud', 'konservativ', 27)],
  BRA: [p('PT', 'sozial', 40, true), p('PL', 'national', 36), p('PSD', 'konservativ', 14)],
};

/** Für Demokratien ohne gepflegte Liste: allgemeine Lager statt erfundener Parteinamen. */
export const BLOCS: [string, Family][] = [['Konservatives Lager', 'konservativ'], ['Sozialdemokratisches Lager', 'sozial'], ['Liberales Lager', 'liberal'], ['Nationales Lager', 'national']];
