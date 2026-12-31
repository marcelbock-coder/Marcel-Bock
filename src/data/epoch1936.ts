// Ausgangslage 1. Januar 1936. Aus Vorwissen zusammengestellt und noch nicht einzeln belegt.
// Bevölkerung (Mio.) und Wirtschaftsleistung (Mrd., Kaufkraft um 1990) sind grobe Schätzungen als Spielwerte.
import type { Office } from './states2026';

const list = (s: string) => s.split(' ');

/** id: Name, Einwohner in Mio., Wirtschaftsleistung in Mrd., Armeefaktor */
export const STATES_1936: [string, string, number, number, number][] = [
  ['USA', 'Vereinigte Staaten', 128, 800, 0.4], ['CAN', 'Kanada', 11, 55, 0.5], ['MEX', 'Mexiko', 19, 30, 0.6], ['GTM', 'Guatemala', 2, 3, 0.5],
  ['HND', 'Honduras', 1, 1, 0.5], ['SLV', 'El Salvador', 1.6, 2, 0.5], ['NIC', 'Nicaragua', 0.8, 1, 0.5], ['CRI', 'Costa Rica', 0.6, 1, 0.3],
  ['PAN', 'Panama', 0.5, 1, 0.3], ['CUB', 'Kuba', 4.2, 7, 0.5], ['HTI', 'Haiti', 2.7, 2, 0.4], ['DOM', 'Dominikanische Republik', 1.6, 2, 0.5],
  ['COL', 'Kolumbien', 8.5, 14, 0.6], ['VEN', 'Venezuela', 3.4, 12, 0.6], ['ECU', 'Ecuador', 2.4, 3, 0.6], ['PER', 'Peru', 6.3, 11, 0.8],
  ['BOL', 'Bolivien', 2.6, 4, 0.9], ['PRY', 'Paraguay', 1, 2, 1], ['URY', 'Uruguay', 2, 7, 0.5], ['ARG', 'Argentinien', 13.5, 55, 0.7],
  ['CHL', 'Chile', 4.7, 14, 0.8], ['BRA', 'Brasilien', 38, 45, 0.8],
  ['GBR', 'Britisches Weltreich', 47, 300, 1.2], ['IRL', 'Irland', 3, 9, 0.4], ['FRA', 'Frankreich', 41.5, 190, 1.4], ['BEL', 'Belgien', 8.3, 40, 0.9],
  ['NLD', 'Niederlande', 8.5, 45, 0.6], ['LUX', 'Luxemburg', 0.3, 2, 0.2], ['CHE', 'Schweiz', 4.2, 26, 0.8], ['DEU', 'Deutsches Reich', 68, 300, 2.2],
  ['AUT', 'Österreich', 6.8, 22, 0.6], ['CZE', 'Tschechoslowakei', 14.5, 40, 1.4], ['HUN', 'Ungarn', 9, 24, 0.8], ['POL', 'Polen', 34, 62, 1.3],
  ['LTU', 'Litauen', 2.4, 4, 0.8], ['LVA', 'Lettland', 1.9, 6, 0.8], ['EST', 'Estland', 1.1, 3, 0.8], ['FIN', 'Finnland', 3.6, 11, 1.1],
  ['SWE', 'Schweden', 6.3, 27, 0.8], ['NOR', 'Norwegen', 2.9, 12, 0.6], ['DNK', 'Dänemark', 3.7, 20, 0.3], ['ISL', 'Island', 0.1, 0.5, 0.1],
  ['PRT', 'Portugal', 7.2, 12, 0.6], ['ESP', 'Spanien', 24.5, 55, 1], ['AND', 'Andorra', 0.01, 0.1, 0.1], ['MCO', 'Monaco', 0.02, 0.1, 0.1],
  ['ITA', 'Italien', 43, 150, 1.8], ['LIE', 'Liechtenstein', 0.01, 0.1, 0.1],
  ['SRB', 'Jugoslawien', 14.8, 22, 1.2], ['ALB', 'Albanien', 1, 1, 0.8], ['GRC', 'Griechenland', 7, 17, 1], ['BGR', 'Bulgarien', 6.2, 9, 0.9],
  ['ROU', 'Rumänien', 19, 27, 1.1], ['TUR', 'Türkei', 16.2, 25, 1.2], ['RUS', 'Sowjetunion', 165, 380, 2], ['MNG', 'Mongolei', 0.8, 1, 1],
  ['JPN', 'Japanisches Kaiserreich', 97, 190, 2], ['MCK', 'Mandschukuo', 32, 30, 1], ['CHN', 'China', 420, 290, 0.9], ['TIB', 'Tibet', 1.2, 1, 0.5],
  ['NPL', 'Nepal', 6, 3, 0.6], ['BTN', 'Bhutan', 0.3, 0.2, 0.3], ['THA', 'Siam', 14, 12, 0.7], ['AFG', 'Afghanistan', 8, 5, 0.8],
  ['IRN', 'Iran', 14, 16, 0.9], ['IRQ', 'Irak', 3.5, 4, 0.8], ['SAU', 'Saudi-Arabien', 3, 2, 0.9], ['YEM', 'Jemen', 3, 2, 0.8], ['OMN', 'Maskat und Oman', 0.4, 0.3, 0.4],
  ['EGY', 'Ägypten', 15.5, 20, 0.6], ['ETH', 'Äthiopien', 12, 6, 1.6], ['LBR', 'Liberia', 1, 0.5, 0.3], ['ZAF', 'Südafrika', 9.8, 20, 0.6],
  ['AUS', 'Australien', 6.8, 36, 0.6], ['NZL', 'Neuseeland', 1.6, 10, 0.5],
];
/** Staaten, die es heute nicht gibt: Kennfarbe (1 bis 13). */
export const EXTRA_1936: Record<string, number> = { MCK: 5, TIB: 9 };

/** Heutiger Staat -> wem das Gebiet 1936 gehört (Kolonien und Mandate beim Mutterland). */
const RULE: [string, string][] = [
  ['GBR', 'ESB WSB PSX ISR SDS KEN MWI TZA GUY SDN IND PAK BGD MMR LKA CYP MLT GIB JEY GGY IMN ZMB SLE ZWE UGA NGA GHA GMB BWA SWZ LSO MYS SGP BRN HKG ARE QAT KWT BHR JOR BLZ BHS TCA TTO GRD VCT BRB LCA DMA MSR ATG KNA AIA VGB JAM CYM BMU SHN MUS SYC KIR PCN FJI TON SLB TUV FLK SGS IOT MDV BRT'],
  ['FRA', 'LBN SYR COG DJI DZA TUN VNM KHM LAO GIN CAF CIV MLI SEN BEN TCD CMR GAB NER BFA TGO MRT MDG MAF SPM PYF ATF BLM WLF NCL COM CLP VUT'],
  ['ITA', 'ERI LBY'], ['BEL', 'COD BDI RWA'], ['NLD', 'IDN SUR SXM CUW ABW'], ['PRT', 'AGO MOZ GNB CPV STP TLS MAC'], ['ESP', 'SAH GNQ'],
  ['JPN', 'KOR PRK TWN MHL FSM PLW'], ['USA', 'UMI VIR PRI ASM GUM MNP PGA PHL USG SCR'], ['AUS', 'PNG IOA NFK CSI ATC HMD NRU'], ['NZL', 'COK NIU WSM'],
  ['FIN', 'ALD'], ['SRB', 'HRV SVN BIH MNE MKD KOS'], ['CZE', 'SVK'], ['ROU', 'MDA'], ['DNK', 'GRL FRO'], ['ZAF', 'NAM'], ['RUS', 'UKR BLR KAZ UZB TKM KGZ TJK ARM AZE GEO'], ['BRA', 'BRI'],
];
const MODERN = new Map(RULE.flatMap(([to, from]) => list(from).map((f) => [f, to] as const)));

/** Ausnahmen innerhalb heutiger Staaten, nach Regionsnamen. Grob auf heutige Verwaltungsregionen gerundet. */
const REGION: [string, RegExp, string][] = [
  ['POL', /Niederschlesien|Opole|Lebus|Westpommern|Ermland/, 'DEU'], ['RUS', /Kaliningrad/, 'DEU'],
  ['UKR', /Wolhynien|Riwne|Iwano|Lwiw|Ternopil/, 'POL'], ['UKR', /Transkarpatien/, 'CZE'], ['UKR', /Tscherniwzi/, 'ROU'],
  ['BLR', /Breszkaja|Hrodna/, 'POL'], ['LTU', /Vilnius/, 'POL'], ['HRV', /Istrien/, 'ITA'],
  ['MAR', /Tanger|Hoceïma/, 'ESP'], ['MAR', /./, 'FRA'], ['SOM', /Somaliland/, 'GBR'], ['SOM', /./, 'ITA'],
  ['YEM', /Adan|Lahidsch|Abyan|Schabwa|Hadramaut|Mahra|Dali/, 'GBR'], ['CAN', /Neufundland/, 'GBR'],
  ['CHN', /Tibet/, 'TIB'], ['CHN', /Heilongjiang|Jilin|Liaoning/, 'MCK'],
];
export const owner1936 = (modern: string, region: string): string =>
  REGION.find(([c, re]) => c === modern && re.test(region))?.[2] ?? MODERN.get(modern) ?? modern;

export const CITY_NAMES_1936: Record<string, string> = {
  'Sankt Petersburg': 'Leningrad', Wolgograd: 'Stalingrad', Kaliningrad: 'Königsberg', Stettin: 'Stettin', Szczecin: 'Stettin', Breslau: 'Breslau', 'Wrocław': 'Breslau',
  Istanbul: 'Istanbul', Oslo: 'Oslo', Donezk: 'Stalino', Dnipro: 'Dnepropetrowsk', Samara: 'Kuibyschew', 'Nischni Nowgorod': 'Gorki', Bischkek: 'Frunse',
  'Ho-Chi-Minh-Stadt': 'Saigon', Jakarta: 'Batavia', Kinshasa: 'Léopoldville', Harare: 'Salisbury', Mumbai: 'Bombay', Chennai: 'Madras', Kolkata: 'Kalkutta',
};

const h = (head: string, gov?: string, ...more: [string, string][]): Office[] => [
  { role: 'Staatsoberhaupt', name: head }, ...(gov ? [{ role: 'Regierungschef', name: gov }] : []), ...more.map(([role, name]) => ({ role, name })),
];
export const OFFICES_1936: Record<string, Office[]> = {
  DEU: h('Adolf Hitler (Führer und Reichskanzler)', undefined, ['Außenminister', 'Konstantin von Neurath'], ['Kriegsminister', 'Werner von Blomberg'], ['Finanzminister', 'Lutz Schwerin von Krosigk'], ['Luftfahrtminister', 'Hermann Göring'], ['Propagandaminister', 'Joseph Goebbels']),
  GBR: h('König Georg V.', 'Stanley Baldwin', ['Außenminister', 'Anthony Eden'], ['Schatzkanzler', 'Neville Chamberlain'], ['Kriegsminister', 'Duff Cooper']),
  FRA: h('Albert Lebrun', 'Pierre Laval', ['Kriegsminister', 'Jean Fabry']),
  USA: h('Franklin D. Roosevelt', undefined, ['Vizepräsident', 'John Nance Garner'], ['Außenminister', 'Cordell Hull'], ['Kriegsminister', 'George Dern'], ['Finanzminister', 'Henry Morgenthau Jr.']),
  RUS: h('Michail Kalinin', 'Wjatscheslaw Molotow', ['Generalsekretär der Partei', 'Josef Stalin'], ['Außenkommissar', 'Maxim Litwinow'], ['Verteidigungskommissar', 'Kliment Woroschilow']),
  ITA: h('König Viktor Emanuel III.', 'Benito Mussolini'),
  JPN: h('Kaiser Hirohito', 'Keisuke Okada', ['Außenminister', 'Kōki Hirota'], ['Kriegsminister', 'Yoshiyuki Kawashima']),
  CHN: h('Lin Sen', 'Chiang Kai-shek', ['Außenminister', 'Zhang Qun']), MCK: h('Kaiser Puyi', 'Zhang Jinghui'),
  POL: h('Ignacy Mościcki', 'Marian Zyndram-Kościałkowski', ['Außenminister', 'Józef Beck'], ['Generalinspekteur der Armee', 'Edward Rydz-Śmigły']),
  CZE: h('Edvard Beneš', 'Milan Hodža'), AUT: h('Wilhelm Miklas', 'Kurt Schuschnigg'), HUN: h('Reichsverweser Miklós Horthy', 'Gyula Gömbös'),
  ROU: h('König Karl II.', 'Gheorghe Tătărescu', ['Außenminister', 'Nicolae Titulescu']), SRB: h('König Peter II. (Regent: Prinz Paul)', 'Milan Stojadinović'),
  BGR: h('Zar Boris III.'), GRC: h('König Georg II.', 'Konstantinos Demertzis'), TUR: h('Kemal Atatürk', 'İsmet İnönü', ['Außenminister', 'Tevfik Rüştü Aras']),
  ESP: h('Niceto Alcalá-Zamora', 'Manuel Portela Valladares'), PRT: h('Óscar Carmona', 'António de Oliveira Salazar'),
  BEL: h('König Leopold III.', 'Paul van Zeeland'), NLD: h('Königin Wilhelmina', 'Hendrikus Colijn'), DNK: h('König Christian X.', 'Thorvald Stauning'),
  NOR: h('König Haakon VII.', 'Johan Nygaardsvold'), SWE: h('König Gustav V.', 'Per Albin Hansson'), FIN: h('Pehr Evind Svinhufvud', 'Toivo Kivimäki'),
  CHE: h('Albert Meyer'), IRL: h('', 'Éamon de Valera'), EST: h('Konstantin Päts'), LVA: h('', 'Kārlis Ulmanis'), LTU: h('Antanas Smetona'),
  ALB: h('König Zogu I.'), ETH: h('Kaiser Haile Selassie'), IRN: h('Reza Schah Pahlavi'), SAU: h('König Abd al-Aziz ibn Saud'), EGY: h('König Fuad I.'),
  AFG: h('König Mohammed Zahir Schah'), IRQ: h('König Ghazi I.'), YEM: h('Imam Yahya'), THA: h('König Ananda Mahidol'),
  CAN: h('König Georg V.', 'William Lyon Mackenzie King'), AUS: h('König Georg V.', 'Joseph Lyons'), NZL: h('König Georg V.', 'Michael Joseph Savage'),
  ZAF: h('König Georg V.', 'J. B. M. Hertzog'), BRA: h('Getúlio Vargas'), ARG: h('Agustín P. Justo'), MEX: h('Lázaro Cárdenas'), CHL: h('Arturo Alessandri'),
};
for (const [id, offices] of Object.entries(OFFICES_1936)) OFFICES_1936[id] = offices.filter((o) => o.name);

export const AUTOCRACY_1936 = list('DEU ITA RUS JPN MCK CHN TIB HUN AUT POL PRT ROU SRB BGR GRC TUR ALB EST LVA LTU ETH IRN SAU YEM OMN AFG NPL BTN THA IRQ MNG VEN CUB DOM GTM HND SLV NIC PER BOL PRY BRA MCO VAT LBR EGY');
/** [Name, Richtung, Regierung, Anteil] */
export const PARTIES_1936: Record<string, [string, 'konservativ' | 'sozial' | 'liberal' | 'links' | 'national', boolean, number][]> = {
  USA: [['Demokraten', 'liberal', true, 55], ['Republikaner', 'konservativ', false, 40]],
  GBR: [['Conservative Party', 'konservativ', true, 48], ['Labour Party', 'sozial', false, 38], ['Liberal Party', 'liberal', false, 7]],
  FRA: [['Rechtsbündnis', 'konservativ', true, 40], ['SFIO', 'sozial', false, 22], ['Radikale Partei', 'liberal', false, 20], ['PCF', 'links', false, 15]],
  ESP: [['CEDA', 'konservativ', true, 35], ['PSOE', 'sozial', false, 25], ['Republikanische Linke', 'liberal', false, 20], ['PCE', 'links', false, 6]],
};
export const ELECTIONS_1936: Record<string, [number, number, number]> = {
  USA: [1936, 11, 4], FRA: [1936, 5, 4], ESP: [1936, 2, 4], GBR: [1940, 11, 5], BEL: [1936, 5, 4], NLD: [1937, 5, 4], SWE: [1936, 9, 4], NOR: [1936, 10, 3], CAN: [1940, 3, 4], AUS: [1937, 10, 3], CHL: [1938, 10, 6], IRL: [1937, 7, 5],
};
export const TRAITS_1936: Record<string, { aggression: number; trade: number; caution: number }> = {
  DEU: { aggression: 0.95, trade: 0.3, caution: 0.2 }, ITA: { aggression: 0.85, trade: 0.4, caution: 0.3 }, JPN: { aggression: 0.95, trade: 0.4, caution: 0.2 },
  RUS: { aggression: 0.6, trade: 0.2, caution: 0.5 }, GBR: { aggression: 0.2, trade: 0.8, caution: 0.85 }, FRA: { aggression: 0.2, trade: 0.6, caution: 0.8 },
  USA: { aggression: 0.15, trade: 0.6, caution: 0.85 }, CHN: { aggression: 0.3, trade: 0.4, caution: 0.6 },
  CZE: { aggression: 0.1, trade: 0.8, caution: 0.85 }, POL: { aggression: 0.35, trade: 0.5, caution: 0.6 },
};
export const RIVALS_1936: [string, string, number][] = [
  ['ITA', 'ETH', -95], ['JPN', 'CHN', -85], ['MCK', 'CHN', -80], ['DEU', 'RUS', -75], ['DEU', 'FRA', -55], ['DEU', 'CZE', -60], ['DEU', 'AUT', -55], ['DEU', 'POL', -35], ['DEU', 'LTU', -55],
  ['JPN', 'RUS', -65], ['ITA', 'ALB', -55], ['ITA', 'GBR', -40], ['ITA', 'SRB', -40], ['HUN', 'ROU', -55], ['HUN', 'CZE', -55], ['BGR', 'GRC', -30], ['POL', 'RUS', -45], ['POL', 'LTU', -55], ['RUS', 'FIN', -40], ['RUS', 'JPN', -65],
];
export const FRIENDS_1936: [string, string, number, boolean][] = [
  ['FRA', 'POL', 45, true], ['FRA', 'CZE', 70, true], ['FRA', 'RUS', 30, true], ['FRA', 'GBR', 65, false], ['FRA', 'SRB', 45, true], ['FRA', 'ROU', 45, true], ['FRA', 'BEL', 60, false],
  ['DEU', 'ITA', 15, false], ['DEU', 'JPN', 30, false], ['ITA', 'AUT', 55, false], ['ITA', 'HUN', 50, false], ['JPN', 'MCK', 90, true], ['RUS', 'MNG', 90, true],
  ['GBR', 'PRT', 60, true], ['GBR', 'EGY', 30, true], ['GBR', 'IRQ', 45, true], ['USA', 'CHN', 40, false], ['USA', 'GBR', 55, false], ['USA', 'CUB', 45, false],
];
export const BLOCS_1936 = [
  { id: 'league', name: 'Völkerbund', color: '#38bdf8', members: list('GBR FRA ITA RUS CHN POL CZE HUN AUT SRB ROU BGR GRC TUR ALB BEL NLD LUX CHE DNK NOR SWE FIN EST LVA LTU IRL ESP PRT IRN IRQ AFG THA ETH LBR ZAF AUS NZL CAN MEX ARG CHL PER COL VEN ECU BOL URY PAN CUB HTI DOM NIC') },
  { id: 'entente', name: 'Kleine Entente', color: '#22c55e', members: list('CZE SRB ROU') },
  { id: 'balkan', name: 'Balkanbund', color: '#f97316', members: list('SRB ROU GRC TUR') },
  { id: 'commonwealth', name: 'Commonwealth', color: '#ef4444', members: list('GBR CAN AUS NZL ZAF') },
];
export const SERVICES_1936: Record<string, string> = {
  DEU: 'Abwehr', RUS: 'NKWD', GBR: 'Secret Intelligence Service', FRA: 'Deuxième Bureau', ITA: 'Servizio Informazioni Militare', POL: 'Zweite Abteilung des Generalstabs', JPN: 'Nachrichtenabteilung der Armee', USA: 'Office of Naval Intelligence',
};
