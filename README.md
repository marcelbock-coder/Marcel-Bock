# Zeitenwende

Weltstrategiespiel im Browser. Stand: **Phase 1, Weltkarte** (Einstieg 31.12.2026).

```bash
npm install
npm run dev      # Entwicklung
npm run build    # eine einzige Datei: dist/index.html (Doppelklick genügt)
npm test
npm run data     # Kartendaten neu aus Natural Earth erzeugen
npm run leaders  # Staats- und Regierungschefs aus Wikidata ergänzen
```

## Datenquellen
- Übersichtskarte, Städte, Häfen, Flughäfen: [Natural Earth](https://www.naturalearthdata.com) (gemeinfrei), Grenzen in deutscher Sichtweise.
- Straßenkarte ab Stadtzoom: © OpenStreetMap-Mitwirkende, Kacheln von [OpenFreeMap](https://openfreemap.org) (braucht Internet).
- Personen: `src/data/states2026.ts` von Hand; Einträge ohne Quelle sind ungeprüft.

## Bekannte Lücken
- Figuren sind nur für die wichtigsten Staaten erfasst.
- Häfen und Flughäfen sind unvollständig und teils veraltet.
- Die Straßenkarte zeigt den heutigen Stand.
