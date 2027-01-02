# Zeitenwende

Weltstrategiespiel im Browser. Stand: **Phase 5, Schwierigkeit und Einstieg** (Einstieg 31.12.2026).

```bash
npm install
npm run dev      # Entwicklung
npm run build    # eine einzige Datei: dist/index.html (Doppelklick genügt)
npm test
npm run data     # Kartendaten neu aus Natural Earth erzeugen
npm run leaders  # Staats- und Regierungschefs aus Wikidata ergänzen
```

## Spielen
Einen Staat übernehmen oder nur beobachten, dann die Zeit laufen lassen (1 Tag, 1 Woche oder 1 Monat je Sekunde).
Staaten anklicken für Diplomatie und Lage; ⓘ zeigt, woraus sich Stabilität und Wachstum ergeben.
Die Ansicht „Beziehungen“ färbt die Karte aus Sicht des gewählten Staates.

**Krieg:** Beim anderen Staat „Krieg erklären“. Verbündete des Angegriffenen ziehen mit. Die Armeen folgen den Generälen,
oder du klickst eine eigene Armee und dann das Ziel an. Nachschub läuft von der Hauptstadt aus; abgeschnittene Armeen schwinden.
Dort bittest du auch Freunde um Truppen oder Waffen. Unter „Kriege“ stehen Verluste, Kriegsmüdigkeit und Friedensangebote.

**Politik:** Jeder Staat mit Wahlen hat Parteien; der Wahlsieger ändert Haushalt und Auftreten. Vier erfundene Berater raten und
treten zurück, wenn man sie zu lange übergeht. Krisenkarten halten die Zeit an, bis du entschieden hast. Die Chronik zeigt vier
Siegwege, Jahresbilanzen und deine Geschichte zum Speichern.

**Stufen:** Rekrut, Offizier, General, Stratege. Erst ab General kann die KI dich angreifen, frühestens nach einem Jahr.
**Ironman** speichert selbst in einen eigenen Spielstand. Eine kurze **Einführung** erklärt die ersten Schritte.

**Geheimdienste:** Jeder Staat hat einen. Aufklären, Technik ausspähen, sabotieren oder beeinflussen; enttarnte Agenten kosten
Vertrauen. Ohne Lagebericht sind Kasse und Truppen fremder Staaten unbekannt oder nur geschätzt.

**Live-Ansicht und Kriegsrat:** Ab mittlerem Zoom siehst du Bodengefechte, Flugzeuge und Drohnen, und eroberte Provinzen leuchten
auf (die Darstellung ist vereinfacht). Unter „Kriege“ wählst du eine Operation, setzt einen Schwerpunkt und greifst an einzelnen
Abschnitten ein. Biologische Waffen gibt es nicht; eine Seuche kommt nur als Krisenkarte vor.

**Grenzen:** Wird Land abgetreten (im Friedensschluss oder später per Vertrag im Fenster des Staates), wandert die Landesgrenze mit.

**Friedensbedingungen:** alle, ausgewählte oder (ab halber Besetzung) das ganze Land; Annexion, Besatzungsverwaltung oder
Selbstverwaltung mit Tribut; mit Verbündeten wählst du, wer die Beute bekommt.
**Bündnisse:** Im Fenster deines Staates trittst du aus oder stellst einen Antrag (mit Bedingungen). Angriffe haben Folgen:
Sanktionen und gekündigte Bündnisse.

**Staat und Name:** Per Volksabstimmung änderst du Staatsform oder Namen. Die Namen sind regelbasierte Vorschläge
(z. B. „Polnisches Reich“ nur mit autoritärer Führung und dazugewonnenem Land).

**Bündnisfall:** Greifst du einen Staat mit Bündnis an, zieht dein Bündnis mit. Draußen bleibt nur, wer schriftlich eine
Sondererklärung abgibt; wirst du selbst hineingezogen, steht diese Wahl unter „Post“.

**Rat der Verbündeten:** Im Kriegsrat schlagen Verbündete Taktik, Schwerpunkt, Verstärkung, Aufrüstung und Forschung vor.

**Lagebild und Feldzug:** Vor einer Kriegserklärung siehst du die geschätzte Siegchance, was sie hebt und was Verbündete
sagen. Der Feldzugsplaner unter „Kriege“ schlägt für eine Region Reihenfolge, Vorgehen und Partner vor. Eigenes Land, aus
dem der Gegner abgezogen ist, ist schnell zurückgeholt.

**Sperrzonen:** Ein Atomschlag macht Gebiete unbewohnbar. Sie sind grau, gehören niemandem und niemand kann hinein.
Nach acht Jahren verhandeln die Nachbarn und ihre Bündnisse. Wer sie vorher ohne Einverständnis besetzt, trägt die Folgen.

**Sondermethoden:** Blitzoffensive, Luftschlagwelle, Drohnenschwarm und andere wirken nur Tage bis Wochen.

**Koalitionen:** Was im Krieg erobert wird, verwaltet der Anführer. Beim Frieden bekommt jedes zusammenhängende Gebiet
einen Herrn; anschließen kann es nur ein Nachbar, sonst bleibt es eine gemeinsame Besatzungszone.

**Ereignisse:** Sie erscheinen ohne Fenster im Postfach (Inland). Entscheidungen wirken kräftig und rund zwei Jahre nach;
wer 90 Tage nicht entscheidet, verliert Vertrauen.

**Glocke:** Neue Post meldet eine Glocke oben rechts. Erledigte Anfragen, etwa Hilferufe aus beendeten Kriegen, verschwinden.

**Bündnisregeln:** Der Anführer kann ein Bündnis auflösen. Jedes Mitglied kann einen Ausschluss beantragen (zwei Drittel
nötig). Bündnisbruch (Angriff, gekündigter Pakt, enttarnte Sabotage, verweigerter Beistand) führt zum sofortigen Rauswurf.

**Ministerien:** Unter „Berater“ bieten acht Ressorts Maßnahmen an, etwa Wehrpflicht, Rüstungspakete, Steuern oder
Wohnungsbau, mit Empfehlung zur Lage.

**Kriegshilfe und Frieden:** Das Landesfenster zeigt laufende Kriege. Dort lassen sich Kriegsbeitritt, Waffen oder
humanitäre Hilfe anbieten. Nach einem abgelehnten Friedensangebot ruhen die Gespräche 60 Tage.

**Keile:** Fremde Bündnismitglieder lassen sich entfremden. Ab 50 % Abstand bleiben sie im Bündnisfall draußen, ab 85 %
können sie austreten.

**Seewege:** Schiffe fahren nur über Wasser. Bosporus, Suez, Panama und Nord-Ostsee-Kanal sind offen, wenn der Anrainer
Partner oder Kriegsgegner ist, sonst geht es außen herum (Netz: `scripts/build-sea.mjs`).

**Aufrüsten:** Ohne feste Obergrenze; es zählen Einwohner, Geld, Bauzeit und Unterhalt. Werke in Metropolen bauen nach
Bauliste. Weitere Quellen: Gesetze, Truppen aus eroberten Ländern, Freiwillige von Verbündeten, Beutewaffen.

**Lernende KI:** Sie bewertet Kampfweisen, Partner und Haushalte nach ihrem Erfolg, kreuzt die besten Kampfweisen zu neuen
und nutzt das Wissen in allen KI-Staaten. Regelbasiert, ohne Server; gespeichert im Browser (`zeitenwende.ki`).

**Siegerkonferenz:** Haben mehrere Staaten gesiegt, verteilen sie das Land nach Anteil am Sieg. Dazu gehören Verschiebungen wie
1945: Ein Sieger gibt Land ab und wird beim Verlierer entschädigt. Siegt der Gegner, teilt er nach denselben Regeln.

**Gehaltene Gebiete:** Besatzungstruppen halten ein Gebiet fest (ein Verband je vier Regionen). Aufstände gelingen nur bei
dünner Besatzung und schwachem Staat. Widerstand entsteht nur aus Unzufriedenheit; Zufriedene finden sich ab.
Mit Rebellen lässt sich verhandeln, verlorenes Land zurückfordern oder zurückerobern, auch für andere.

**Truppenverteilung:** Unter „Kriege“ steht jeder Verband mit Ort; je Frontabschnitt lässt sich die Anzahl festlegen.

**Forschung:** Militärprojekte haben Stufen; nach zehn Jahren ist die nächste möglich.

**Metropolen:** Große Städte bringen Vorteile, lassen sich ausbauen und müssen im Krieg erkämpft werden (einschließen,
vorrücken oder stürmen).

**Truppen verlegen:** Neutrale Länder darf niemand betreten; ohne Landweg geht es per Schiff oder Flug.

**Widerstand:** Verlorene Länder bleiben drei Jahre ruhig, danach wächst der Widerstand langsam. Bei einem Aufstand muss
sich das Land in einem neuen Krieg freikämpfen; ohne Verbündete hat ein kleines Land gegen eine Großmacht kaum Chancen.

**Die Welt bewegt sich selbst:** Spannungen zwischen anderen Staaten können zum Krieg werden, und bei Unruhe spalten sich
Regionen ab (Liste in `src/data/breakaways.ts`, ein Spielszenario).

**Zeiteinstieg 1936:** Im Startfenster wählbar. Grenzen auf heutige Regionen gerundet, Kolonien beim Mutterland,
Personen und Zahlen noch ungeprüft (`src/data/epoch1936.ts`).

**Krieg:** Heer, Marine, Luftwaffe und Robotik mit eigener Aufstellung; mehrere Kriege zugleich; ohne Landweg nur per Schiff
oder Flug; Forschungsprojekte; Bürgerkriege; Atomschlag nur als letztes Mittel. Nicht angrenzende Eroberungen werden
Besatzungszonen, kleine davon lassen sich einmalig über vier Jahre eingliedern.

**Diplomatie und Oberfläche:** Postfach für Aus- und Inland mit Angeboten und Hilferufen, Unterstützung vor und im Krieg,
eigene Bündnisse, Kennzahlenleiste und Einheitenmarken im Stil von Kriegsspielen (Schriften Oswald und Barlow, OFL).

Die Simulation liegt in `src/sim` und läuft in einem Web Worker. Außer Bevölkerung und BIP sind alle Werte erfundene Spielwerte.

## Datenquellen
- Übersichtskarte, Städte, Häfen, Flughäfen: [Natural Earth](https://www.naturalearthdata.com) (gemeinfrei), Grenzen in deutscher Sichtweise.
- Straßenkarte ab Stadtzoom: © OpenStreetMap-Mitwirkende, Kacheln von [OpenFreeMap](https://openfreemap.org) (braucht Internet).
- Personen: `src/data/states2026.ts` von Hand, ergänzt um Staats- und Regierungschefs aus [Wikidata](https://www.wikidata.org) (CC0). „ungeprüft“ heißt: weder belegt noch von Wikidata bestätigt.

## Bekannte Lücken
- Minister und Parteien sind nur für die wichtigsten Staaten erfasst.
- Häfen und Flughäfen sind unvollständig und teils veraltet.
- Die Straßenkarte zeigt den heutigen Stand.
- Nur Landstreitkräfte: keine Flotten, Luftwaffe oder Atomwaffen.
- Die Front in der Ukraine ist grob auf ganze Provinzen gerundet.
- Nach Wahlen in der Partie werden keine neuen Personen erzeugt, nur die Regierungsparteien wechseln.
- Parteiwerte sind grobe Spielwerte. Demokratien ohne gepflegte Liste haben allgemeine Lager statt Parteinamen.
- Die Datei braucht einen Browser (Chrome, Edge, Firefox). Die Dateivorschau in Chat-Apps führt sie nicht aus.
