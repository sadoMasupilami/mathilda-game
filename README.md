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

Auf Handys und Tablets spielt man am besten im Querformat.

## Die Level

1. **Die Schneewiese**: Bauch-Kugel und Kopf-Kugel
2. **Der Tannenwald**: Augen, Nase und Mund
3. **Der Eissee**: Knöpfe und Schal, mit rutschigem Eis und treibenden Schollen
4. **Die Eiszapfen-Höhle**: beide Stock-Arme, aber Achtung vor fallenden Eiszapfen
5. **Der Polarlicht-Gipfel**: Hut und Besen, über Wolken hoch hinauf

Gut zu wissen:

- Lagerfeuer lassen Flocke schmelzen.
- Auf Krähen kann man draufspringen.
- Trampoline schießen Flocke hoch hinauf.
- An Laternen geht es nach einem Missgeschick weiter.
- Für jedes Level gibt es bis zu drei Sterne für gesammelte Schneeflocken.
- Der Fortschritt wird im Browser gespeichert.

## Technik

- Reines HTML, CSS und JavaScript (ES-Module), ohne Build-Schritt und ohne Bibliotheken.
- Alle Grafiken werden im Code auf das Canvas gezeichnet, es gibt keine Bilddateien außer den App-Icons.
- Musik und Geräusche werden live mit der Web-Audio-API erzeugt.
- Lokal starten: `python3 -m http.server` im Ordner ausführen und `http://localhost:8000` öffnen.

```
index.html          Seite mit Menüs und Touch-Knöpfen
style.css           Aussehen der Menüs
js/main.js          Start, Menüs, Speicherstand
js/game.js          Spielschleife, Regeln, Kamera, Zeichnen
js/player.js        Rollende Schneekugel (Physik)
js/world.js         Boden, Plattformen, Gegenstände
js/levels.js        Die fünf Level
js/art.js           Alle Zeichnungen (Schneemann, Bäume, Krähen …)
js/bg.js            Hintergründe mit Parallax
js/audio.js         Musik und Geräusche
js/input.js         Tastatur und Touch
```
