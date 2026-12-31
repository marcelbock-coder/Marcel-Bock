import { describe, expect, it } from 'vitest';
import { ALLIANCES, STATES } from '../src/data/states2026';
import { zoomLevel } from '../src/map/zoom';
import { search } from '../src/ui/Search';
import { cities, countries, sitesNear } from '../src/world';

describe('Weltdaten 2026', () => {
  it('jeder gepflegte Staat und jedes Bündnismitglied existiert auf der Karte', () => {
    const ids = [...Object.keys(STATES), ...ALLIANCES.flatMap((a) => a.members)];
    expect(ids.filter((id) => !countries.has(id))).toEqual([]);
  });
  it('NATO hat 32 und die EU 27 Mitglieder', () => {
    expect(ALLIANCES.find((a) => a.id === 'nato')!.members).toHaveLength(32);
    expect(ALLIANCES.find((a) => a.id === 'eu')!.members).toHaveLength(27);
  });
  it('Berlin ist Hauptstadt Deutschlands und hat einen Flughafen', () => {
    const berlin = cities.find((c) => c.name === 'Berlin' && c.country === 'DEU')!;
    expect(berlin.capital).toBe(1);
    expect(sitesNear(berlin).some((s) => s.kind === 'Flughafen')).toBe(true);
  });
  it('Zoomstufen reichen von Welt bis Stadt', () => {
    expect([1, 3.5, 6, 12].map(zoomLevel)).toEqual([0, 1, 2, 3]);
  });
  it('die Suche findet Staaten und Städte', () => {
    expect(search('Deutsch')[0]).toHaveProperty('country.id', 'DEU');
    expect(search('berl')[0]).toHaveProperty('city.name', 'Berlin');
  });
});
