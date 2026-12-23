# Flocke rollt los! ⛄

Ein kleines Winter-Jump'n'Run für den Browser, gedacht für Kinder von etwa 7 bis 10 Jahren.

Ein Sturm hat den Schneemann **Flocke** in alle Winde geweht. Von ihm ist nur noch die untere
Schneekugel übrig. Rolle durch fünf Winterwelten und sammle seine Teile wieder ein:
Bauch- und Kopf-Kugel, Kohle-Augen, Karotten-Nase, Mund, Knöpfe, Schal, zwei Stock-Arme,
Hut und Besen. Jedes gefundene Teil sieht man sofort an Flocke.

**Spielen:** https://sadomasupilami.github.io/mathilda-game/

## Steuerung

| | Computer | Tablet / Handy |
|---|---|---|
| Rollen | ← → oder A / D | Pfeil-Knöpfe links |
| Springen | Leertaste, ↑ oder W (länger drücken = höher) | Sprung-Knopf rechts |
| Pause | Esc oder P | Pause-Knopf oben rechts |
| Ton an/aus | M | Lautsprecher-Knopf |

Auf Handys und Tablets spielt man am besten im Querformat. Wer mit links springen möchte,
schaltet in den Einstellungen „Linkshänder“ ein.

## Die Level

1. **Die Schneewiese**: Bauch-Kugel und Kopf-Kugel, mit Rodelhang und Schanze
2. **Der Tannenwald**: Augen, Nase und Mund, mit Baumhaus und Seilbahn
3. **Der Eis-See**: Knöpfe und Schal, mit rutschigem Eis und treibenden Schollen
4. **Die Eiszapfen-Höhle**: beide Stock-Arme, fallende Eiszapfen und eine Kristall-Treppe,
   die „Alle meine Entchen“ spielt
5. **Der Polarlicht-Gipfel**: Hut und Besen, über Wolken hoch hinauf und durch den Sturm

Gut zu wissen:

- Lagerfeuer lassen Flocke schmelzen, wackelnde Eiszapfen fallen gleich herunter
  (ihr Schatten zeigt, wo).
- Auf Krähen kann man draufspringen.
- Trampoline schießen Flocke hoch hinauf.
- An Laternen geht es nach einem Missgeschick weiter, und sie stehen so dicht, dass man nie weit
  zurück muss.
- Beim ersten Mal hält Flocke vor der ersten Grube und dem ersten Feuer kurz an und zeigt,
  wie man springt.
- Klappt eine Stelle mehrmals nicht, gibt Flocke einen Tipp und dann hilft das Spiel:
  eine Schneebrücke, ein Feuer geht aus, ein Eiszapfen ist weg oder die Schollen halten still.
- Pieps, das Rotkehlchen, wohnt in jedem Level und verrät mit einem kleinen Flug,
  wo die Goldflocke versteckt ist.
- Für jedes Level gibt es bis zu drei Sterne für gesammelte Schneeflocken. Die Sterne
  leuchten schon während des Spiels oben in der Anzeige auf.
- In jedem Level ist eine **Goldflocke** versteckt.
- Mit Sternen und Goldflocken schaltet man im **Kleiderschrank** neue Schal-Farben frei.
- Wer noch nicht so gut lesen kann, tippt auf den gelben Knopf „Vorlesen“ (bei der Geschichte,
  den Level-Beschreibungen und den Ergebnis-Karten) oder schaltet „Vorlesen im Spiel“ ein: Dann
  werden auch Schilder, Funde und Tipps vorgelesen (wenn das Gerät eine deutsche Stimme hat).
- Der Fortschritt wird im Browser gespeichert. Nach dem ersten Besuch läuft das Spiel auch
  ohne Internet.

## Einstellungen

Im Titel-Menü (und in der Pause) gibt es den Knopf **Einstellungen**:

- **Musik** und **Ton** an oder aus
- **Vorlesen im Spiel**: Schilder, Funde und Tipps werden vorgelesen
- **Leicht-Modus**: Eine Seifenblase rettet Flocke aus jeder Grube, Feuer schubst nur zurück
  und fehlende Teile fliegen hinterher. Das geht auch schnell im Pausen-Menü.
- **Ruhige Bilder**: weniger Wackeln, Blitzen und Bewegung (richtet sich zuerst nach der
  Einstellung des Geräts)
- **Linkshänder**: Sprung-Knopf links, Roll-Knöpfe rechts
- Für Eltern: **Spielstand löschen** (nur mit Bestätigung). Es verlassen keine Daten das Gerät.

## Technik

- Reines HTML, CSS und JavaScript (ES-Module), ohne Build-Schritt und ohne Bibliotheken.
- Alle Grafiken werden im Code auf das Canvas gezeichnet, es gibt keine Bilddateien außer den App-Icons.
- Musik und Geräusche werden live mit der Web-Audio-API erzeugt.
- Lokal starten: `python3 -m http.server` im Ordner ausführen und `http://localhost:8000` öffnen.

```
index.html            Seite mit Menüs und Touch-Knöpfen
style.css             Aussehen der Menüs
manifest.webmanifest  App-Angaben (Name, Icons) für "Zum Home-Bildschirm"
sw.js                 Service Worker: offline spielbar, online immer die neueste Version
icons/                App-Icons (aus der Schneemann-Zeichnung des Spiels erzeugt)
js/main.js            Start, Menüs, Speicherstand, Kleiderschrank
js/game.js            Spielschleife, Regeln, Kamera, Zeichnen, Finale
js/player.js          Rollende Schneekugel (Physik und Animationen)
js/world.js           Boden, Plattformen, Gegenstände
js/levels.js          Die fünf Level und Flockes Sprüche
js/art.js             Alle Zeichnungen (Schneemann, Bäume, Krähen …)
js/bg.js              Hintergründe mit Parallax
js/audio.js           Musik (eigene Variante pro Welt) und Geräusche
js/input.js           Tastatur und Touch (Daumen-Zonen)
js/speech.js          Vorlesen für Leseanfänger
js/util.js            Kleine Hilfsfunktionen
```

## Tests (für Entwickler)

Im Ordner `tests/` liegen automatische Tests (Node.js 18 oder neuer und Playwright mit Chromium).
Sie laufen bei jedem Push auf `main` und bei Pull-Requests auch auf GitHub (`.github/workflows/tests.yml`).

```
cd tests
npm install
npx playwright install chromium
npm test
```

- `npm test -- smoke` startet nur die Specs, deren Dateiname „smoke“ enthält.
- Geprüft wird unter anderem: alle Dateien stehen in `sw.js` und als `modulepreload` in `index.html`,
  Importe passen zu den Exporten, alle Level sind schaffbar, alle Teile und Goldflocken erreichbar,
  der Ablauf mit Enter bis zum Finale, Offline-Start und Updates, das „Hoppla!“-Fenster bei Fehlern
  und der Ladezustand.
- Die Tests steuern das Spiel über `window.__flocke` (das Spiel-Objekt) und `window.__flockeErrors`.
- Wird ein Level umgebaut, stehen die Wege zu Teilen und Goldflocken in `tests/specs/03-levels.js`
  (relativ zur Position des Ziels).
