// Regionen, die sich bei Spannungen als eigener Staat abspalten können. Grob auf heutige Verwaltungsregionen gerundet.
// Das ist ein Spielszenario und keine Aussage darüber, was wahrscheinlich oder wünschenswert wäre.
export interface Breakaway { id: string; name: string; parent: string; regions: string[] | ((p: { name: string; x: number; y: number }) => boolean) }

export const BREAKAWAYS: Breakaway[] = [
  { id: 'X_CAT', name: 'Katalonien', parent: 'ESP', regions: ['Barcelona', 'Tarragona', 'Girona', 'Lleida'] },
  { id: 'X_SCO', name: 'Schottland', parent: 'GBR', regions: (p) => p.y > 55.35 || (p.name === 'Dumfries and Galloway') },
  { id: 'X_FLA', name: 'Flandern', parent: 'BEL', regions: ['Westflandern', 'Ostflandern', 'Antwerpen', 'Limburg', 'Flämisch-Brabant'] },
  { id: 'X_QUE', name: 'Québec', parent: 'CAN', regions: ['Québec'] },
  { id: 'X_KUR', name: 'Kurdistan', parent: 'IRQ', regions: ['Gouvernement Dahuk', 'Arbil', 'as-Sulaimaniyya'] },
  { id: 'X_SOL', name: 'Somaliland', parent: 'SOM', regions: ['Somaliland'] },
  { id: 'X_TIG', name: 'Tigray', parent: 'ETH', regions: ['Tigray'] },
  { id: 'X_DAR', name: 'Darfur', parent: 'SDN', regions: (p) => p.name.includes('Darfur') },
  { id: 'X_SYE', name: 'Südjemen', parent: 'YEM', regions: (p) => /Adan|Lahidsch|Abyan|Schabwa|Hadramaut|al-Mahra|ad-Dali/.test(p.name) },
  { id: 'X_CYR', name: 'Cyrenaika', parent: 'LBY', regions: ['al-Butnan', 'Bengasi', 'al-Dschabal al-Achdar', 'al-Mardsch', 'Al Qubbah', 'Adschdabiya', 'al-Kufra'] },
  { id: 'X_AZA', name: 'Azawad', parent: 'MLI', regions: ['Timbuktu', 'Gao', 'Kidal'] },
  { id: 'X_BIA', name: 'Biafra', parent: 'NGA', regions: ['Enugu', 'Anambra', 'Imo', 'Abia', 'Ebonyi'] },
  { id: 'X_AMB', name: 'Ambazonien', parent: 'CMR', regions: ['Nord-Ouest', 'Sud-Ouest'] },
  { id: 'X_KAT', name: 'Katanga', parent: 'COD', regions: ['Katanga'] },
  { id: 'X_BAL', name: 'Belutschistan', parent: 'PAK', regions: ['Belutschistan'] },
  { id: 'X_TIB', name: 'Tibet', parent: 'CHN', regions: ['Autonomes Gebiet Tibet'] },
  { id: 'X_TSC', name: 'Tschetschenien', parent: 'RUS', regions: ['Tschetschenien'] },
  { id: 'X_ACE', name: 'Aceh', parent: 'IDN', regions: ['Aceh'] },
  { id: 'X_RSK', name: 'Republika Srpska', parent: 'BIH', regions: ['Banja Luka', 'Doboj', 'Bijeljina', 'Vlasenica', 'Sarajevo-Romanija', 'Foča', 'Trebinje'] },
];
