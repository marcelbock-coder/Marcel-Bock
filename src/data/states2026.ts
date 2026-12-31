// Handgepflegte Ausgangslage, Stichtag 31.12.2026.
// source = per Websuche belegt. Ohne source: aus Vorwissen (Stand Oktober 2026), noch zu prüfen.

export interface Office { role: string; name: string; source?: string }
export interface StateInfo { offices: Office[]; parties?: string[] }

const o = (role: string, name: string, source?: string): Office => ({ role, name, source });
const head = (president: string, government?: string): StateInfo => ({
  offices: [o('Staatsoberhaupt', president), ...(government ? [o('Regierungschef/in', government)] : [])],
});

export const STATES: Record<string, StateInfo> = {
  USA: { offices: [o('Präsident', 'Donald Trump'), o('Vizepräsident', 'JD Vance'), o('Außenminister', 'Marco Rubio'), o('Verteidigungsminister', 'Pete Hegseth'), o('Finanzminister', 'Scott Bessent')], parties: ['Republikaner (Präsidentenpartei)', 'Demokraten (Mehrheit in beiden Kammern ab Januar 2027)'] },
  DEU: { offices: [o('Bundespräsident', 'Frank-Walter Steinmeier'), o('Bundeskanzler', 'Friedrich Merz'), o('Außenminister', 'Johann Wadephul'), o('Verteidigungsminister', 'Boris Pistorius'), o('Finanzminister', 'Lars Klingbeil')], parties: ['CDU/CSU (Regierung)', 'SPD (Regierung)', 'AfD (Opposition)', 'Bündnis 90/Die Grünen (Opposition)', 'Die Linke (Opposition)'] },
  FRA: { offices: [o('Präsident', 'Emmanuel Macron'), o('Premierminister', 'Sébastien Lecornu'), o('Außenminister', 'Jean-Noël Barrot'), o('Verteidigungsministerin', 'Catherine Vautrin')], parties: ['Renaissance', 'Rassemblement National', 'La France insoumise', 'Parti socialiste', 'Les Républicains'] },
  GBR: { offices: [o('König', 'Charles III.'), o('Premierminister', 'Andy Burnham', 'https://gov.uk/government/people/andy-burnham')], parties: ['Labour (Regierung)', 'Conservatives', 'Reform UK', 'Liberal Democrats', 'Green Party', 'SNP'] },
  RUS: { offices: [o('Präsident', 'Wladimir Putin'), o('Ministerpräsident', 'Michail Mischustin'), o('Außenminister', 'Sergei Lawrow'), o('Verteidigungsminister', 'Andrei Beloussow'), o('Generalstabschef', 'Waleri Gerassimow')], parties: ['Einiges Russland', 'KPRF', 'LDPR', 'Gerechtes Russland', 'Neue Leute'] },
  CHN: { offices: [o('Staatspräsident und Parteichef', 'Xi Jinping'), o('Ministerpräsident', 'Li Qiang'), o('Außenminister', 'Wang Yi'), o('Verteidigungsminister', 'Dong Jun')], parties: ['Kommunistische Partei Chinas'] },
  IND: { offices: [o('Präsidentin', 'Droupadi Murmu'), o('Premierminister', 'Narendra Modi'), o('Außenminister', 'S. Jaishankar'), o('Verteidigungsminister', 'Rajnath Singh')], parties: ['BJP', 'Indischer Nationalkongress'] },
  JPN: { offices: [o('Kaiser', 'Naruhito'), o('Premierministerin', 'Sanae Takaichi'), o('Außenminister', 'Toshimitsu Motegi'), o('Verteidigungsminister', 'Shinjirō Koizumi')], parties: ['LDP', 'Japan Innovation Party'] },
  UKR: { offices: [o('Präsident', 'Wolodymyr Selenskyj'), o('Ministerpräsident', 'Serhij Korezkyj', 'https://en.wikipedia.org/wiki/Yevhenii_Khmara'), o('Verteidigungsminister', 'Jewhen Chmara', 'https://en.wikipedia.org/wiki/Yevhenii_Khmara')] },
  ISR: { offices: [o('Präsident', 'Jitzchak Herzog'), o('Ministerpräsident', 'Gadi Eisenkot', 'https://en.wikipedia.org/wiki/2026_Israeli_government_formation')], parties: ['Yashar (Regierung)', 'Israel Beitenu (Regierung)', 'Die Demokraten (Regierung)', 'Jesch Atid (Regierung)', 'Vereinigtes Thora-Judentum (Regierung)', 'Likud (Opposition)'] },
  IRN: { offices: [o('Oberster Führer', 'Modschtaba Chamenei', 'https://www.aljazeera.com/news/2026/4/9/khamenei-says-tehran-astonished-the-world-during-us-israeli-war-on-iran'), o('Präsident', 'Massud Peseschkian'), o('Außenminister', 'Abbas Araghtschi')] },
  SWE: { offices: [o('König', 'Carl XVI. Gustaf'), o('Ministerpräsident', 'Ulf Kristersson', 'https://www.rte.ie/news/world/2026/1130/1601154-swedish_parliament_approves_government/')] },
  ITA: head('Sergio Mattarella', 'Giorgia Meloni'),
  ESP: head('Felipe VI.', 'Pedro Sánchez'),
  POL: head('Karol Nawrocki', 'Donald Tusk'),
  TUR: head('Recep Tayyip Erdoğan'),
  SAU: head('König Salman', 'Mohammed bin Salman'),
  EGY: head('Abdel Fattah as-Sisi'),
  KOR: head('Lee Jae-myung'),
  PRK: head('Kim Jong-un'),
  PAK: head('Asif Ali Zardari', 'Shehbaz Sharif'),
  BRA: head('Luiz Inácio Lula da Silva'),
  CAN: head('Charles III.', 'Mark Carney'),
  MEX: head('Claudia Sheinbaum'),
  ARG: head('Javier Milei'),
  AUS: head('Charles III.', 'Anthony Albanese'),
  NLD: head('Willem-Alexander', 'Rob Jetten'),
  BEL: head('Philippe', 'Bart De Wever'),
  AUT: head('Alexander Van der Bellen', 'Christian Stocker'),
  HUN: head('András Baka', 'Péter Magyar'),
  CZE: head('Petr Pavel', 'Andrej Babiš'),
  SVK: head('Peter Pellegrini', 'Robert Fico'),
  ROU: head('Nicușor Dan'),
  GRC: head('Konstantinos Tasoulas', 'Kyriakos Mitsotakis'),
  FIN: head('Alexander Stubb', 'Petteri Orpo'),
  NOR: head('Haakon VIII. von Norwegen', 'Jonas Gahr Støre'),
  DNK: head('Frederik X.', 'Mette Frederiksen'),
  BLR: head('Alexander Lukaschenko'),
  KAZ: head('Qassym-Schomart Toqajew'),
  VEN: { offices: [o('Geschäftsführende Präsidentin', 'Delcy Rodríguez')] },
  CUB: head('Miguel Díaz-Canel'),
  SYR: head('Ahmed al-Scharaa'),
  LBN: head('Joseph Aoun', 'Nawaf Salam'),
  JOR: head('Abdullah II.'),
  QAT: head('Tamim bin Hamad Al Thani'),
  ARE: head('Mohammed bin Zayid'),
  TWN: head('Lai Ching-te'),
  VNM: head('Tô Lâm'),
  IDN: head('Prabowo Subianto'),
  PHL: head('Ferdinand Marcos Jr.'),
  ZAF: head('Cyril Ramaphosa'),
  NGA: head('Bola Tinubu'),
  ETH: head('Taye Atskeselassie', 'Abiy Ahmed'),
  KEN: head('William Ruto'),
  DZA: head('Abdelmadjid Tebboune'),
  MAR: head('Mohammed VI.'),
};
// Leere Namen (Amt noch nicht erfasst) entfernen.
for (const s of Object.values(STATES)) s.offices = s.offices.filter((x) => x.name);

export interface Alliance { id: string; name: string; color: string; members: string[] }
const list = (s: string) => s.split(' ');
export const ALLIANCES: Alliance[] = [
  { id: 'nato', name: 'NATO', color: '#3b82f6', members: list('ALB BEL BGR CAN CZE DEU DNK ESP EST FIN FRA GBR GRC HRV HUN ISL ITA LTU LUX LVA MKD MNE NLD NOR POL PRT ROU SVK SVN SWE TUR USA') },
  { id: 'eu', name: 'Europäische Union', color: '#eab308', members: list('AUT BEL BGR CYP CZE DEU DNK ESP EST FIN FRA GRC HRV HUN IRL ITA LTU LUX LVA MLT NLD POL PRT ROU SVK SVN SWE') },
  { id: 'brics', name: 'BRICS', color: '#f97316', members: list('BRA RUS IND CHN ZAF EGY ETH IRN ARE IDN') },
  { id: 'csto', name: 'OVKS', color: '#ef4444', members: list('RUS BLR KAZ KGZ TJK') },
];
