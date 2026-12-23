// Die fünf Welten. Koordinaten: x nach rechts, y nach unten (Boden liegt meist bei y = 440).
// Sprunghöhe ca. 165 px, Sprungweite bei voller Geschwindigkeit ca. 270 px.
// Regeln für faire Level: Laternen (Respawn bei x + 30) mindestens 200 px vor Feuer oder Abgrund;
// Krähen nicht direkt vor Abgründen oder unter Eiszapfen.
// Laternen so dicht, dass Flocke nach einem Fehler höchstens ca. 900 px zurück muss (Respawn > 105 px weg von Eiszapfen).
// Nach Schollen immer eine Rampe auf Schollenhöhe – keine Wand über dem Wasser.
// teach: Lern-Bremse – Flocke hält an der ersten Grube/am ersten Feuer an, bis das Kind einmal drübergesprungen ist.
// gold: geheime Goldflocke {x, y} – zählt nicht für die Sterne. robin: [x, y] = Sitzplatz von Pieps
// (Füße), von dem aus er Flocke die Goldflocke zeigt.
// Schilder: range = wie weit vorher/nachher die Sprechblase erscheint (Standard 150).
// say/sayTouch = Text zum Vorlesen, wenn auf dem Schild Pfeil-Zeichen stehen.
// Am Ende jedes Levels: say = was Flocke vor dem Level sagt, goldHint = Rätsel zur Goldflocke
// (bei Wiederholung), quips = Sprüche an bestimmten Orten (has = nur mit diesem Teil, echo = Höhlen-Echo).

export const PART_NAMES = {
  bauch: 'Bauch-Kugel',
  kopf: 'Kopf-Kugel',
  augen: 'Kohle-Augen',
  nase: 'Karotten-Nase',
  mund: 'Kohle-Mund',
  knoepfe: 'Kohle-Knöpfe',
  schal: 'Schal',
  armL: 'Linker Ast-Arm',
  armR: 'Rechter Ast-Arm',
  hut: 'Zylinder-Hut',
  besen: 'Besen',
};

// Teile-Namen mitten im Satz (Akkusativ mit Artikel), z. B. „Huch, den linken Ast-Arm vergessen!“
export const PART_ACC = {
  bauch: 'die Bauch-Kugel',
  kopf: 'die Kopf-Kugel',
  augen: 'die Kohle-Augen',
  nase: 'die Karotten-Nase',
  mund: 'den Kohle-Mund',
  knoepfe: 'die Kohle-Knöpfe',
  schal: 'den Schal',
  armL: 'den linken Ast-Arm',
  armR: 'den rechten Ast-Arm',
  hut: 'den Zylinder-Hut',
  besen: 'den Besen',
};

// Was Flocke bei einem Missgeschick sagt (zufällig, nie zweimal hintereinander gleich: game.line(key)).
// back = nach dem Wiedererscheinen; MISHAP_HELP = Tipp nach mehreren Fehlversuchen an derselben Stelle.
export const MISHAP_LINES = {
  water: ['Platsch!', 'Blubb, blubb!', 'Huch, nass!'],
  chasm: ['Huiii …', 'Hiiilfe!', 'Uiuiui …'],
  fire: ['Autsch, zu heiß!', 'Ich schmelze!', 'Tropf, tropf …'],
  icicle: ['Bonk! Aua!', 'Au, mein Kopf!', 'Klonk!'],
  back: ['Nochmal!', 'Auf ein Neues!', 'Ich bin wieder da!', 'Jetzt aber!'],
};
export const MISHAP_HELP = {
  water: 'Spring kurz vor dem Rand ab!',
  chasm: 'Spring kurz vor dem Rand ab!',
  fire: 'Erst Anlauf, dann springen!',
  icicle: 'Schnell drunter durch!',
};

// Was Flocke sagt, wenn lange niemand spielt (nach 15 s Stillstand)
export const IDLE_LINES = ['Hallo? Wollen wir weiter?', 'Mir ist langweilig …', 'Ich zähle Flocken: 1, 2, 3 …', 'Zzz … Huch! Bin wach!'];

// Was Flocke sagt, wenn er ein Teil wiederfindet
export const PART_QUOTES = {
  bauch: 'Mein Bauch! Schön rund!',
  kopf: 'Juhu, ich hab wieder einen Kopf!',
  augen: 'Ich kann wieder sehen!',
  nase: 'Meine Nase! Riecht nach Keksen!',
  mund: 'Hihi, jetzt kann ich lachen!',
  knoepfe: 'Knöpfe dran – schick!',
  schal: 'Ah, schön kuschelig!',
  armL: 'Ein Arm! Fehlt nur noch einer.',
  armR: 'Zwei Arme! Winke, winke!',
  hut: 'Sehr elegant, oder?',
  besen: 'Jetzt fege ich den Schnee weg!',
};

// Flocken-Muster
const row = (x, n, dx = 50, h = 40) => ({ row: [x, n, dx, h] });
const arc = (x1, x2, n, peak = 120) => ({ arc: [x1, x2, n, peak] });
const at = (x, y) => ({ at: [x, y] });
const line = (x, y, n, dx, dy) => ({ line: [x, y, n, dx, dy] });
// Flocken-Bilder: Punkte relativ zur Mitte (Herz, Stern)
const SHAPES = {
  heart: [[0, -22], [-24, -40], [-48, -28], [-52, -2], [-36, 24], [-18, 44], [0, 60], [18, 44], [36, 24], [52, -2], [48, -28], [24, -40]],
  star: [[0, -60], [15, -21], [57, -19], [25, 8], [35, 49], [0, 26], [-35, 49], [-25, 8], [-57, -19], [-15, -21]],
};
const shape = (x, y, name) => SHAPES[name].map(([dx, dy]) => at(x + dx, y + dy));

export const LEVELS = [
  // -------------------------------------------------------------------------
  {
    id: 1,
    name: 'Die Schneewiese',
    tip: 'Roll los und finde Flockes Bauch und Kopf!',
    theme: 'meadow',
    length: 5300,
    pit: 'water',
    waterY: 520,
    top: -200,
    start: 140,
    ground: [
      { pts: [[-60, 440], [500, 440], [750, 410], [1000, 440], [1250, 400], [1450, 440], [1560, 440]] },
      { pts: [[1680, 440], [1900, 440], [2150, 380], [2400, 330], [2600, 330], [2950, 425], [3150, 442], [3300, 420]] },
      { pts: [[3450, 440], [3700, 440], [3950, 420], [4200, 440], [4500, 440], [4800, 380], [5360, 380]] },
    ],
    platforms: [
      { x: 3580, y: 340, w: 200, kind: 'snow' },
      { x: 3840, y: 250, w: 190, kind: 'snow' },
      { x: 4090, y: 170, w: 210, kind: 'snow' },
    ],
    parts: [
      { id: 'bauch', x: 2500, y: 262 },
      { id: 'kopf', x: 4195, y: 108 },
    ],
    flakes: [
      row(320, 5, 45), row(700, 4, 50, 45), arc(1520, 1720, 5, 120), row(1760, 4, 45),
      row(2050, 6, 50), at(2430, 236), at(2570, 236), row(2650, 4, 50),
      at(3330, 352), at(3390, 318), at(3450, 298), at(3510, 296), at(3570, 312), // Flugbahn über der Schanze
      at(3645, 300), at(3700, 300), at(3860, 210), at(3920, 210),
      at(4120, 128), at(4270, 128), row(4300, 5, 50), ...shape(4560, 325, 'heart'),
    ],
    checkpoints: [1320, 1900, 3060, 3520],
    signs: [
      { x: 250, text: 'Rollen mit  ←  →', touch: 'Rollen: ◀ ▶ drücken', say: 'Mit den Pfeiltasten rollst du.', sayTouch: 'Drück auf die Pfeile, dann rollst du.' },
      { x: 1210, text: 'Springen mit  ↑  oder Leertaste', touch: 'Springen: ⬆ drücken', range: 300, say: 'Springen mit Pfeil nach oben oder der Leertaste.', sayTouch: 'Drück auf den großen Knopf, dann springst du.' },
      { x: 1990, text: 'Hüpf auf die Krähe drauf!' },
      { x: 2690, range: 110, text: 'Rodelhang!\nSaus runter und flieg!' },
      { x: 3520, text: 'Da oben glitzert etwas …', icon: '?' },
      { x: 4660, text: 'Alle Teile gefunden?\nDann ab ins Iglu!' },
    ],
    fires: [],
    springs: [],
    crows: [{ x1: 2050, x2: 2300 }],
    icicles: [],
    exit: 4980,
    gold: { x: 40, y: 330, robin: [620, 333] }, // Pieps sitzt auf dem Hüttendach
    // Sprung-Tutorial: zwischen from und to pulsiert der Sprungknopf, bis Flocke springt
    jumpHint: { from: 1000, to: 1700 },
    decor: [{ type: 'hut', x: 620 }],
    teach: { type: 'pit' },
    // Schanze am Ende des Rodelhangs: Wer darüber rollt, fliegt über das Wasser (sled: Deko-Schlitten oben)
    ramps: [{ x: 3285, sled: 2615 }],
    say: 'Wo sind mein Bauch und mein Kopf? Los, wir rollen!',
    goldHint: 'Psst! Roll am Anfang nach links!',
  },
  // -------------------------------------------------------------------------
  {
    id: 2,
    name: 'Der Tannenwald',
    tip: 'Im Wald liegen Flockes Augen, Nase und Mund.',
    theme: 'forest',
    length: 6050,
    pit: 'water',
    waterY: 520,
    top: -250,
    start: 120,
    ground: [
      { pts: [[-60, 440], [700, 440], [950, 405], [1200, 450], [1450, 410], [1650, 440], [1800, 440]] },
      { pts: [[1960, 440], [2200, 440], [2400, 400], [2700, 400], [2900, 440], [3700, 440], [3900, 420], [4100, 440], [4300, 440]] },
      { pts: [[4560, 440], [4800, 440], [5000, 400], [5300, 400], [5500, 440], [6110, 440]] },
    ],
    platforms: [
      { x: 2780, y: 330, w: 130, kind: 'wood' },
      { x: 2990, y: 250, w: 130, kind: 'wood' },
      { x: 3110, y: 100, w: 250, kind: 'wood' },
      { x: 3420, y: 180, w: 120, kind: 'wood' },
      { x: 3600, y: 270, w: 120, kind: 'wood' },
      { x: 4350, y: 420, w: 190, kind: 'wood' },
      { x: 5080, y: 310, w: 150, kind: 'wood' },
      // Seilbahn: fährt vom Baumhaus über Wald und Bach, sobald Flocke draufsteht
      { x: 3362, y: 100, w: 84, kind: 'gondola', ride: { to: [4545, 400], speed: 380 } },
    ],
    parts: [
      { id: 'augen', x: 2550, y: 285 },
      { id: 'nase', x: 3300, y: 42 },
      { id: 'mund', x: 5155, y: 236 },
    ],
    flakes: [
      row(150, 4, 45), arc(455, 605, 4, 120), row(950, 5, 50), arc(1770, 1990, 5, 130),
      row(2200, 5, 45), at(2490, 280), at(2610, 280), at(2810, 290), at(2860, 290), at(2910, 290),
      at(3020, 210), at(3070, 210), at(3120, 210), line(3200, 330, 4, 0, -70), at(3160, 60), at(3220, 60),
      at(3450, 140), at(3510, 140), at(3630, 230), at(3690, 230), row(3800, 6, 50),
      arc(4280, 4410, 3, 100), arc(4450, 4580, 3, 100), row(4700, 2, 40), arc(4900, 5020, 3, 120),
      at(5110, 270), at(5200, 270), row(5350, 6, 50),
      // Flocken-Band an der Seilbahn (jede klingt einen Ton höher)
      at(3445, 70), at(3553, 98), at(3711, 138), at(3897, 185), at(4094, 235), at(4280, 282), at(4438, 322), at(4546, 350),
    ],
    checkpoints: [1560, 2030, 2950, 3640, 4610],
    signs: [
      { x: 260, text: 'Vorsicht, Feuer ist heiß!\nSpring drüber!' },
      { x: 3080, text: 'Trampolin! Spring drauf\nund flieg nach oben!' },
      // Schild oben auf dem Baumhaus (nur zu sehen, wenn Flocke oben ist)
      { x: 3345, y: 100, maxY: 200, range: 140, text: 'Seilbahn!\nRoll mit  →  drauf!', touch: 'Seilbahn!\nRoll mit ▶ drauf!' },
    ],
    fires: [520, 3480, 4960],
    springs: [{ x: 3200 }],
    crows: [{ x1: 1230, x2: 1420 }, { x1: 3760, x2: 4060 }],
    icicles: [],
    exit: 5800,
    gold: { x: 3125, y: -28, robin: [3140, 100] },
    decor: [],
    teach: { type: 'fire' },
    say: 'Ohne Nase rieche ich keine Kekse! Ab in den Wald!',
    goldHint: 'Psst! Spring oben ganz links hoch!',
    quips: [{ x: 760, text: 'Feuer? Nein danke!' }],
  },
  // -------------------------------------------------------------------------
  {
    id: 3,
    name: 'Der Eis-See',
    tip: 'Auf dem Eis rutschst du! Finde Flockes Knöpfe und Schal.',
    theme: 'lake',
    length: 6450,
    pit: 'water',
    waterY: 520,
    top: -120,
    start: 120,
    ground: [
      { pts: [[-60, 440], [300, 440], [550, 432], [800, 450], [900, 450]] },
      { type: 'ice', pts: [[900, 450], [1500, 450]] },
      { type: 'ice', pts: [[1640, 450], [2150, 450]] },
      { pts: [[2150, 450], [2300, 450]] },
      { pts: [[2875, 488], [2960, 452], [3050, 420], [3300, 420], [3450, 450]] },
      { type: 'ice', pts: [[3450, 450], [3800, 450]] },
      { type: 'ice', pts: [[3920, 450], [4150, 450]] },
      { pts: [[4150, 450], [4300, 450]] },
      { pts: [[4895, 488], [4970, 452], [5100, 440], [5400, 400], [5700, 400], [5900, 440], [6510, 440]] },
    ],
    platforms: [
      // Erste Schollen: dicht beieinander und schaukeln gemeinsam (zum Üben)
      { x: 2360, y: 490, w: 230, kind: 'floe', move: { ay: 6, period: 3 } },
      { x: 2610, y: 490, w: 250, kind: 'floe', move: { ay: 6, period: 3 } },
      // Zweite Schollen: bewegen sich, aber ohne große Lücken (Überspringen landet auf dem nächsten Stück)
      { x: 4330, y: 490, w: 200, kind: 'floe', move: { ax: 35, period: 4 } },
      { x: 4560, y: 470, w: 160, kind: 'iceblock' },
      { x: 4740, y: 490, w: 150, kind: 'floe', move: { ax: 25, period: 4, phase: Math.PI } },
      { x: 5140, y: 340, w: 170, kind: 'iceblock' },
      { x: 5340, y: 250, w: 170, kind: 'iceblock' },
    ],
    parts: [
      { id: 'knoepfe', x: 2000, y: 330 },
      { id: 'schal', x: 5440, y: 178 },
    ],
    flakes: [
      row(150, 5, 50), row(950, 6, 80), arc(1470, 1670, 5, 120), row(1750, 4, 60),
      at(1940, 345), at(2060, 345), at(2440, 440), at(2720, 440), row(2950, 5, 60),
      ...shape(3640, 320, 'star'), arc(3770, 3950, 4, 110), row(4000, 4, 70),
      at(4430, 440), at(4640, 420), at(4815, 440), row(4950, 3, 50),
      at(5190, 300), at(5250, 300), at(5370, 210), at(5440, 210), row(5600, 5, 60),
    ],
    checkpoints: [740, 1700, 2960, 3400, 4040, 4960],
    signs: [
      { x: 820, text: 'Achtung, Eis! Hier rutschst du.\nBremsen mit  ←', touch: 'Achtung, Eis! Hier rutschst du.\nBremsen: ◀ drücken', say: 'Achtung, Eis! Hier rutschst du. Zum Bremsen drück Pfeil nach links.', sayTouch: 'Achtung, Eis! Hier rutschst du. Zum Bremsen drück den Pfeil nach links.' },
      { x: 2200, text: 'Spring auf die Eisschollen!' },
    ],
    fires: [],
    springs: [],
    crows: [{ x1: 3070, x2: 3290 }, { x1: 380, x2: 680 }],
    icicles: [],
    exit: 6170,
    gold: { x: 4640, y: 195, robin: [4590, 470] },
    decor: [],
    say: 'Brrr, mir ist kalt am Hals! Wo ist mein Schal?',
    goldHint: 'Psst! Spring auf dem Eisblock im Wasser hoch!',
    quips: [{ x: 1100, text: 'Huiii, ist das glatt!' }],
  },
  // -------------------------------------------------------------------------
  {
    id: 4,
    name: 'Die Eiszapfen-Höhle',
    tip: 'In der Höhle sind Flockes Ast-Arme. Pass auf die Eiszapfen auf!',
    theme: 'cave',
    length: 6250,
    pit: 'water',
    waterY: 520,
    top: -40,
    start: 120,
    // über der Kristall-Treppe wölbt sich die Decke hoch (sonst stößt Flocke beim Hüpfen an)
    ceiling: [
      [-60, 50], [400, 30], [800, 80], [1200, 40], [1600, 70], [2000, 20], [2400, 60], [2800, 30],
      [3200, 70], [3600, 40], [4000, 70], [4400, 30], [4800, 60], [5200, 40], [5500, 55], [5900, -25], [6150, 30], [6320, 50],
    ],
    ground: [
      { type: 'rock', pts: [[-60, 440], [500, 440], [800, 420], [1100, 440], [1400, 440]] },
      { type: 'rock', pts: [[1560, 440], [1900, 440], [2100, 410], [2400, 410], [2600, 440], [3000, 440]] },
      { type: 'rock', pts: [[3290, 440], [3700, 440], [3900, 400], [4100, 440], [4500, 440]] },
      { type: 'rock', pts: [[4650, 440], [5000, 440], [5300, 420], [5600, 440], [6320, 440]] },
    ],
    platforms: [
      { x: 1910, y: 330, w: 170, kind: 'crystal' },
      { x: 2120, y: 250, w: 170, kind: 'crystal' },
      { x: 3070, y: 400, w: 180, kind: 'crystal' },
      { x: 4250, y: 340, w: 120, kind: 'crystal' },
      // Kristall-Glockenspiel: jede Stufe klingt (G A H C D – „Alle meine Entchen“)
      { x: 5570, y: 380, w: 58, kind: 'crystal', note: 0 },
      { x: 5645, y: 340, w: 58, kind: 'crystal', note: 1 },
      { x: 5720, y: 300, w: 58, kind: 'crystal', note: 2 },
      { x: 5795, y: 260, w: 58, kind: 'crystal', note: 3 },
      { x: 5870, y: 220, w: 58, kind: 'crystal', note: 4 },
    ],
    parts: [
      { id: 'armL', x: 2215, y: 176 },
      { id: 'armR', x: 4310, y: 266 },
    ],
    flakes: [
      row(150, 5, 50), row(560, 5, 70), arc(1370, 1590, 5, 130), row(1650, 4, 50),
      at(1960, 290), at(2030, 290), at(2160, 210), row(2250, 6, 60),
      arc(2970, 3110, 3, 90), at(3200, 330), arc(3240, 3320, 2, 80), row(3420, 4, 50), row(3540, 5, 90),
      arc(4470, 4680, 5, 120), row(4750, 6, 60), row(5100, 5, 80),
      at(5599, 340), at(5674, 300), at(5749, 260), at(5824, 220), at(5899, 180), // je eine über jeder Kristall-Stufe
    ],
    checkpoints: [1050, 1640, 2380, 3380, 4130, 4720],
    signs: [
      { x: 220, text: 'Eiszapfen fallen herunter!\nNicht stehen bleiben!' },
      { x: 5540, range: 60, text: 'Hüpf die Kristalle hoch!\nHörst du das Lied?', touch: 'Hüpf mit ⬆ die Kristalle hoch!\nHörst du das Lied?' },
    ],
    fires: [],
    springs: [],
    crows: [{ x1: 1760, x2: 1890 }],
    icicles: [620, 900, 1200, 2560, 2760, 3550, 3700, 3850, 4000, 5100, 5250, 5450],
    exit: 5960,
    gold: { x: 4330, y: 150, robin: [4352, 340] },
    decor: [],
    say: 'Ohne Arme kann ich nicht winken. Ab in die Höhle!',
    goldHint: 'Psst! Spring beim rechten Arm hoch!',
    quips: [{ x: 450, text: 'Hallo-o-o!', echo: true }],
  },
  // -------------------------------------------------------------------------
  {
    id: 5,
    name: 'Der Polarlicht-Gipfel',
    tip: 'Ganz oben warten Flockes Hut und Besen!',
    theme: 'summit',
    length: 7000,
    pit: 'chasm',
    waterY: 600,
    top: -440,
    start: 120,
    ground: [
      { pts: [[-60, 460], [400, 460], [700, 420], [1000, 380], [1200, 380], [1400, 400], [1600, 400]] },
      { pts: [[1760, 400], [2000, 380], [2300, 330], [2600, 330], [2800, 300], [3100, 300]] },
      { pts: [[3700, 300], [3900, 300], [4200, 250], [4500, 250], [4700, 200], [5000, 200], [5200, 220]] },
      { pts: [[5370, 220], [5600, 200], [5900, 150], [6200, 150], [6400, 120], [7060, 120]] },
    ],
    platforms: [
      { x: 2590, y: -40, w: 340, kind: 'cloud' },
      { x: 3000, y: 80, w: 160, kind: 'cloud', move: { ax: 50, period: 4.4 } },
      { x: 3150, y: 280, w: 190, kind: 'cloud', move: { ax: 40, period: 4 } },
      { x: 3370, y: 240, w: 160, kind: 'cloud' },
      { x: 3560, y: 280, w: 190, kind: 'cloud', move: { ax: 30, period: 4, phase: Math.PI } },
      { x: 5980, y: 50, w: 160, kind: 'cloud' },
    ],
    parts: [
      { id: 'hut', x: 2800, y: -102 },
      { id: 'besen', x: 6060, y: -14 },
    ],
    flakes: [
      row(150, 5, 50), row(700, 5, 60), arc(1090, 1210, 3, 120), arc(1570, 1790, 5, 130),
      row(1900, 5, 60), row(2250, 5, 60), line(2700, 230, 4, 0, -80), at(2640, -80), at(2700, -80),
      at(3060, 20), at(3250, 240), at(3440, 200), at(3620, 240), row(3800, 5, 60),
      arc(4290, 4410, 3, 120), row(4500, 4, 50), arc(5170, 5400, 5, 130), arc(5740, 5860, 3, 120),
      at(6010, 10), at(6120, 10), row(6250, 6, 60),
    ],
    checkpoints: [640, 1360, 1840, 2830, 3780, 4500, 5450],
    signs: [
      { x: 200, text: 'Der Sturm hat Hut und Besen\nganz nach oben geweht!' },
      { x: 2560, text: 'Mit dem Trampolin\nhoch zu den Wolken!' },
      { x: 6235, range: 110, text: 'Achtung, Sturm!\nHalte  →  gedrückt!', touch: 'Achtung, Sturm!\nHalte ▶ gedrückt!' },
    ],
    fires: [1150, 4350, 5800],
    springs: [{ x: 2700 }],
    crows: [{ x1: 2320, x2: 2580 }, { x1: 4720, x2: 4980 }],
    icicles: [],
    exit: 6760,
    gold: { x: 2620, y: -170, robin: [2615, -40] },
    decor: [{ type: 'hut', x: 900 }, { type: 'hut', x: 6550 }],
    // Der Sturm ist zurück: Böen von rechts vor dem Iglu. Erst Vorwarnung (warn s: Streifen + Rauschen),
    // dann Böe (on s), dann Pause (off s). Mit gedrücktem → kommt Flocke immer voran.
    winds: [{ x1: 6270, x2: 6700, dir: -1, force: 650, warn: 0.8, on: 2.6, off: 1.4 }],
    say: 'Nur noch Hut und Besen! Dann bin ich wieder ganz.',
    goldHint: 'Psst! Spring auf der Hut-Wolke links hoch!',
    quips: [{ x: 420, text: 'Was für eine Aussicht!' }],
  },
];
