// Alle Töne werden live erzeugt (Web Audio) – keine Sounddateien nötig.

const NAMES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function midi(name) {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  return NAMES[m[1]] + (parseInt(m[2], 10) + 1) * 12;
}
const freq = (n) => 440 * Math.pow(2, (n - 69) / 12);
const f = (name) => freq(midi(name));
const clampI = (v, a, b) => Math.max(a, Math.min(b, v | 0));

// Speicher kann blockiert sein (Cookies aus, Schul-Browser) – dann merken wir uns eben nichts.
function load(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (_) {
    return null;
  }
}
function save(key, val) {
  try {
    window.localStorage.setItem(key, val);
  } catch (_) {
    // nicht schlimm
  }
}

const MASTER = 3.0; // Gesamtlautstärke – der Limiter dahinter verhindert Übersteuern
const LIMIT_OUT = 0.8; // etwas Luft nach dem Limiter, damit nichts an 0 dB stößt
const MUSIC_VOL = 0.45; // Musik bleibt etwas leiser als die Geräusche
const DUCK_VOL = 0.2; // so leise wird die Musik bei großen Jubel-Momenten

// Eigene kleine Spieluhr-Melodie im 3/4-Takt (G-Dur)
const MELODY = [
  ['B4', 1], ['D5', 1], ['G5', 1], ['F#5', 2], ['E5', 1], ['D5', 1], ['B4', 1], ['G4', 1], ['A4', 3],
  ['B4', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['D5', 1], ['C5', 1], ['B4', 1], ['A4', 1], ['F#4', 1], ['G4', 3],
  ['D5', 1], ['E5', 1], ['F#5', 1], ['G5', 2], ['D5', 1], ['E5', 1], ['C5', 1], ['A4', 1], ['D5', 3],
  ['B4', 1], ['D5', 1], ['G5', 1], ['G5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 1], ['F#4', 1], ['G4', 3],
];
const CHORDS = ['G', 'D', 'G', 'D', 'G', 'C', 'D', 'G', 'D', 'G', 'C', 'D', 'G', 'C', 'D', 'G'];
// Zweiter Teil (B), damit die Schleife doppelt so lang ist
const MELODY_B = [
  ['E5', 2], ['G5', 1], ['D5', 2], ['B4', 1], ['C5', 2], ['E5', 1], ['D5', 3],
  ['E5', 2], ['G5', 1], ['G5', 2], ['D5', 1], ['E5', 1], ['F#5', 1], ['G5', 1], ['A5', 3],
  ['G5', 1], ['E5', 1], ['C5', 1], ['F#5', 1], ['D5', 1], ['A4', 1], ['B4', 1], ['D5', 1], ['G5', 1], ['G5', 2], ['E5', 1],
  ['C5', 1], ['E5', 1], ['A5', 1], ['A5', 2], ['F#5', 1], ['G5', 2], ['B4', 1], ['A4', 1], ['B4', 1], ['C5', 1],
];
const CHORDS_B = ['C', 'G', 'Am', 'D', 'C', 'G', 'Em', 'D', 'C', 'D', 'G', 'Em', 'Am', 'D', 'G', 'D'];
const CHORD_NOTES = {
  G: ['G2', ['B3', 'D4', 'G4']],
  D: ['D3', ['A3', 'D4', 'F#4']],
  C: ['C3', ['G3', 'C4', 'E4']],
  Em: ['E3', ['G3', 'B3', 'E4']],
  Am: ['A2', ['A3', 'C4', 'E4']],
};

// Jede Welt klingt ein bisschen anders: gleiche Melodie, eigene Farbe (Tempo, Instrument, Hall, Schlagwerk).
// style: 'waltz' = Hm-ta-ta, 'pizz' = gezupfte Akkorde, 'harp' = Harfen-Wellen
const MUSIC = {
  menu: { bpm: 96, mel: 'sine', oct: 1, vol: 0.8, echo: 0.28, style: 'harp', perc: null, wobble: 0, map: {} },
  meadow: { bpm: 138, mel: 'sine', oct: 1, vol: 1, echo: 0, style: 'waltz', perc: null, wobble: 0, map: {} },
  forest: { bpm: 126, mel: 'triangle', oct: 1, vol: 0.95, echo: 0.12, style: 'pizz', perc: 'wood', wobble: 0, map: {} },
  lake: { bpm: 116, mel: 'sine', oct: 1, vol: 1, echo: 0.3, style: 'harp', perc: null, wobble: 0.006, map: {} },
  cave: { bpm: 104, mel: 'sine', oct: 1, vol: 1, echo: 0.45, style: 'waltz', perc: 'drip', wobble: 0, map: { G: 'Em', C: 'Am' } },
  summit: { bpm: 146, mel: 'sine', oct: 2, vol: 0.85, echo: 0.16, style: 'waltz', perc: 'bells', wobble: 0, map: {} },
};

// Schneeflocken-Serie: jede Flocke kurz nacheinander klingt eine Stufe höher (G-Dur-Pentatonik)
const FLAKE_STEPS = ['B5', 'D6', 'E6', 'G6', 'A6', 'B6', 'D7', 'E7'];
const STAR_NOTES = [['G5', 'D6'], ['B5', 'G6'], ['D6', 'B6']];

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = load('flocke-muted') === '1';
    this.musicOn = load('flocke-music') !== '0';
    this.musicWanted = false;
    this.paused = false;
    this.ducked = false;
    this.duckEnd = 0;
    this.timer = null;
    this.theme = 'meadow';
    this.mt = MUSIC.meadow;
    this.beatDur = 60 / this.mt.bpm;
    this.beat = 0;
    this.nextTime = 0;
    this._buildMelody();
    // Verstecktes Tab: Audio ganz anhalten (spart Akku), beim Zurückkommen wieder an
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) this._suspend();
        else if (!this.muted) this._resume();
      });
    }
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch (_) {
        return;
      }
      this._build();
    }
    // 'suspended' (Autoplay-Sperre) und 'interrupted' (iOS nach Anruf/Siri) – beides wieder anwerfen
    if (!this.muted && this.ctx.state !== 'running') this._resume();
    if (this.musicWanted) this._startScheduler();
  }

  _build() {
    const ctx = this.ctx;
    // Limiter ganz am Ende: alles darf kräftig klingen, aber nichts übersteuert
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -6;
    this.comp.knee.value = 6;
    this.comp.ratio.value = 8;
    this.comp.attack.value = 0.003;
    this.comp.release.value = 0.15;
    this.limOut = ctx.createGain();
    this.limOut.gain.value = LIMIT_OUT;
    this.comp.connect(this.limOut).connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : MASTER;
    this.master.connect(this.comp);
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.8;
    this.sfxGain.connect(this.master);
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0;
    this.musicGain.connect(this.master);
    // Echo für Höhle, See & Co.
    this.echo = ctx.createDelay(1);
    this.echo.delayTime.value = 0.34;
    this.echoFb = ctx.createGain();
    this.echoFb.gain.value = 0.25 + this.mt.echo * 0.4;
    this.echoWet = ctx.createGain();
    this.echoWet.gain.value = this.mt.echo;
    this.musicGain.connect(this.echo);
    this.echo.connect(this.echoFb).connect(this.echo);
    this.echo.connect(this.echoWet).connect(this.master);
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // Älteres iOS: ein stiller Mini-Ton während des Antippens schaltet Audio sicher frei
    try {
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      src.connect(ctx.destination);
      src.start(0);
    } catch (_) {
      // egal
    }
    // Stumm gestartet? Sobald der Kontext anläuft, gleich wieder anhalten (spart Akku).
    try {
      ctx.addEventListener('statechange', () => {
        if (this.muted && ctx.state === 'running') this._suspend();
      });
    } catch (_) {
      // ältere Browser: dann läuft er eben leise mit
    }
    if (this.muted) this._suspend();
  }

  _resume() {
    try {
      const p = this.ctx.resume();
      if (p && p.catch) p.catch(() => {});
    } catch (_) {
      // klappt beim nächsten Antippen
    }
  }

  _suspend() {
    try {
      if (this.ctx.state !== 'running') return;
      const p = this.ctx.suspend();
      if (p && p.catch) p.catch(() => {});
    } catch (_) {
      // egal
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.ctx) {
      // erst die Lautstärke, dann speichern (falls Speichern scheitert)
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(m ? 0 : MASTER, t, 0.05);
      clearTimeout(this.muteTimer);
      // stumm: nach dem Ausblenden ganz anhalten – spart Akku
      if (m) this.muteTimer = setTimeout(() => this.muted && this._suspend(), 300);
      else this._resume();
      this._musicLevel(0.1);
    }
    save('flocke-muted', m ? '1' : '0');
  }

  /** Musik an/aus – getrennt vom Ton-Knopf, wird gemerkt. */
  setMusicOn(on) {
    this.musicOn = !!on;
    this._musicLevel(0.15);
    save('flocke-music', on ? '1' : '0');
  }

  /** Spiel pausiert / Tab versteckt / Drehen-Hinweis: Musik anhalten (Geräusche gehen weiter). */
  setPaused(p) {
    this.paused = !!p;
    this._musicLevel(p ? 0.06 : 0.35);
  }

  /** Musik für ein paar Sekunden leiser machen (große Jubel-Momente). duck(0) hebt das sofort auf. */
  duck(seconds = 1.5) {
    const s = Math.max(0, Number(seconds) || 0);
    const end = Date.now() + s * 1000;
    if (s > 0 && this.ducked && end <= this.duckEnd) return; // läuft schon länger
    clearTimeout(this.duckTimer);
    this.ducked = s > 0;
    this.duckEnd = this.ducked ? end : 0;
    this._musicLevel(this.ducked ? 0.08 : 0.4);
    if (this.ducked) {
      this.duckTimer = setTimeout(() => {
        this.ducked = false;
        this.duckEnd = 0;
        this._musicLevel(0.5);
      }, s * 1000);
    }
  }

  /** Musik-Farbe je Welt: 'menu', 'meadow', 'forest', 'lake', 'cave', 'summit'. */
  setTheme(key) {
    // Ein neuer Bildschirm heißt: keine Pause mehr
    const wasPaused = this.paused;
    this.paused = false;
    const mt = MUSIC[key] || MUSIC.meadow;
    if (mt === this.mt) {
      if (wasPaused) this._musicLevel(0.35);
      return;
    }
    this.theme = MUSIC[key] ? key : 'meadow';
    this.mt = mt;
    this.beatDur = 60 / mt.bpm;
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.echoWet.gain.setTargetAtTime(mt.echo, t, 0.3);
      this.echoFb.gain.setTargetAtTime(0.25 + mt.echo * 0.4, t, 0.3);
      this._musicLevel(0.3);
    }
    this._restart(0.6);
  }

  // Musik nach einer kleinen Lücke wieder vom Anfang spielen
  _restart(delay) {
    this.beat = 0;
    if (this.ctx && this.timer) this.nextTime = Math.max(this.nextTime, this.ctx.currentTime + delay);
  }

  _musicAudible() {
    return this.musicWanted && this.musicOn && !this.paused && !this.muted;
  }

  _musicLevel(tc = 0.15) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    let v = this._musicAudible() ? MUSIC_VOL * this.mt.vol : 0;
    if (this.ducked) v *= DUCK_VOL;
    const g = this.musicGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.setTargetAtTime(v, t, tc);
  }

  // --- Bausteine ---------------------------------------------------------
  tone({ freq: fr, type = 'sine', dur = 0.15, vol = 0.2, attack = 0.005, slide = null, when = 0, out = null, vib = 0, vibRate = 18, filter = null }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(fr, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    if (vib) {
      const lfo = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      lfo.frequency.value = vibRate;
      lg.gain.value = vib;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let src = o;
    if (filter) {
      // Klangfarbe formen (z. B. Krähe, Blech)
      const fl = this.ctx.createBiquadFilter();
      fl.type = filter.type || 'lowpass';
      fl.frequency.value = filter.fr;
      fl.Q.value = filter.q || 1;
      src = o.connect(fl);
    }
    src.connect(g).connect(out || this.sfxGain);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.3, vol = 0.2, type = 'lowpass', fr = 1200, to = null, q = 1, when = 0, out = null }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const fl = this.ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.setValueAtTime(fr, t0);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    fl.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(fl).connect(g).connect(out || this.sfxGain);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.05);
  }

  sfx(name, arg) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    // Hängt das Audio gerade (verstecktes Tab, iOS-Unterbrechung), keine Töne aufstauen
    if (ctx.state !== 'running' && ctx.currentTime > 0) return;
    switch (name) {
      case 'jump':
        this.tone({ freq: 320, slide: 640, dur: 0.16, vol: 0.12, type: 'triangle' });
        break;
      case 'land':
        this.noise({ dur: 0.12, vol: 0.12, fr: 600, to: 200 });
        break;
      case 'flake': {
        // arg = Stufe der Flocken-Serie (0..7): jede weitere Flocke klingt höher
        const i = clampI(arg, 0, FLAKE_STEPS.length - 1);
        const fr = f(FLAKE_STEPS[i]);
        const k = 1 - 0.05 * i;
        const n = 0.015 * Math.random();
        this.tone({ freq: fr, dur: 0.12, vol: 0.13 * k, when: n });
        this.tone({ freq: fr * 1.5, dur: 0.2, vol: 0.075 * k, when: n + 0.05 });
        if (i === FLAKE_STEPS.length - 1) this.tone({ freq: fr * 2, dur: 0.35, vol: 0.035, when: n + 0.1 });
        break;
      }
      case 'part':
        // G-Dur, passt zur Musik
        ['D5', 'G5', 'B5', 'D6', 'G6'].forEach((nm, i) =>
          this.tone({ freq: f(nm), dur: 0.35, vol: 0.12, type: 'triangle', when: i * 0.075 })
        );
        this.tone({ freq: f('B6'), dur: 0.6, vol: 0.06, when: 0.38 });
        break;
      case 'checkpoint':
        this.tone({ freq: f('G5'), dur: 0.25, vol: 0.1, type: 'triangle' });
        this.tone({ freq: f('D6'), dur: 0.4, vol: 0.1, type: 'triangle', when: 0.1 });
        break;
      case 'splash':
        this.noise({ dur: 0.6, vol: 0.2, fr: 2500, to: 300 });
        this.tone({ freq: 500, slide: 140, dur: 0.3, vol: 0.08 });
        break;
      case 'sizzle':
        this.noise({ dur: 0.7, vol: 0.07, type: 'highpass', fr: 3000, to: 6000 });
        this.tone({ freq: 700, slide: 200, dur: 0.6, vol: 0.06, type: 'triangle' });
        break;
      case 'bump':
        this.tone({ freq: 180, slide: 110, dur: 0.18, vol: 0.14, type: 'square' });
        break;
      case 'stomp':
        this.tone({ freq: 260, slide: 520, dur: 0.18, vol: 0.12, type: 'triangle' });
        this.tone({ freq: 720, slide: 520, dur: 0.22, vol: 0.06, type: 'sawtooth', when: 0.05, vib: 40 });
        break;
      case 'spring':
        this.tone({ freq: 200, slide: 900, dur: 0.35, vol: 0.12, type: 'triangle', vib: 30 });
        break;
      case 'crack':
        this.noise({ dur: 0.25, vol: 0.2, type: 'bandpass', fr: 3000, q: 3 });
        this.tone({ freq: f('A6'), dur: 0.2, vol: 0.05 });
        break;
      case 'shake':
        // Eiszapfen wackelt: klirrendes Rasseln (gut hörbar)
        for (let i = 0; i < 4; i++) {
          this.noise({ dur: 0.07, vol: 0.3, type: 'bandpass', fr: 3600 - i * 250, q: 3, when: i * 0.06 });
        }
        this.tone({ freq: f('E7'), dur: 0.09, vol: 0.05 });
        this.tone({ freq: f('D7'), dur: 0.09, vol: 0.05, when: 0.12 });
        break;
      case 'tinkle':
        // Warnung: gleich fällt ein Eiszapfen – helles Glas-Klingeln
        ['E7', 'D7', 'E7', 'D7', 'E7'].forEach((nm, i) => this.tone({ freq: f(nm), dur: 0.1, vol: 0.08, when: i * 0.07 }));
        this.tone({ freq: f('E6'), dur: 0.14, vol: 0.06, type: 'triangle' });
        this.tone({ freq: f('D6'), dur: 0.14, vol: 0.06, type: 'triangle', when: 0.14 });
        this.noise({ dur: 0.35, vol: 0.14, type: 'bandpass', fr: 3500, q: 4 });
        break;
      case 'caw':
        // Krähe: "Krah-krah!"
        [0, 0.22].forEach((w) => {
          this.tone({
            freq: 620, slide: 450, dur: 0.15, vol: 0.12, type: 'sawtooth', vib: 50, when: w,
            filter: { type: 'bandpass', fr: 1300, q: 1.2 },
          });
          this.noise({ dur: 0.12, vol: 0.06, type: 'bandpass', fr: 1800, q: 2, when: w });
        });
        break;
      case 'whistle':
        // Sturz in die Schlucht: Pfeifen nach unten ("Huiii …")
        this.tone({ freq: 1400, slide: 260, dur: 0.95, vol: 0.1, attack: 0.02, vib: 25, vibRate: 7 });
        break;
      case 'respawn':
        // "Plopp – da bin ich wieder!"
        this.tone({ freq: 330, slide: 990, dur: 0.22, vol: 0.12, type: 'triangle' });
        this.tone({ freq: f('G6'), dur: 0.3, vol: 0.06, when: 0.12 });
        this.tone({ freq: f('B6'), dur: 0.35, vol: 0.045, when: 0.18 });
        break;
      case 'deny':
        this.tone({ freq: f('E4'), dur: 0.15, vol: 0.1, type: 'triangle' });
        this.tone({ freq: f('C4'), dur: 0.25, vol: 0.1, type: 'triangle', when: 0.13 });
        break;
      case 'bubble':
        // Leicht-Modus: Flocke wird in eine Seifenblase gehüllt – blubbernd nach oben
        [0, 0.08, 0.17, 0.27].forEach((w, i) =>
          this.tone({ freq: 300 + i * 120, slide: 900 + i * 220, dur: 0.09, vol: 0.07, attack: 0.003, when: w })
        );
        this.tone({ freq: f('G5'), dur: 0.5, vol: 0.05, type: 'triangle', when: 0.3, vib: 20, vibRate: 6 });
        break;
      case 'rescue':
        // Hilfe erscheint (Schneebrücke, Feuer aus …): sanftes Zauber-Glöckchen
        ['G5', 'D6', 'G6', 'B6'].forEach((nm, i) => this.tone({ freq: f(nm), dur: 0.5, vol: 0.07, type: 'triangle', when: i * 0.09 }));
        this.tone({ freq: f('D7'), dur: 0.9, vol: 0.03, when: 0.36 });
        this.noise({ dur: 0.5, vol: 0.05, type: 'highpass', fr: 5000, when: 0.05 });
        break;
      case 'win':
        ['G4', 'B4', 'D5', 'G5'].forEach((nm, i) =>
          this.tone({ freq: f(nm), dur: 0.3, vol: 0.12, type: 'triangle', when: i * 0.12 })
        );
        ['B5', 'D6', 'G6'].forEach((nm) => this.tone({ freq: f(nm), dur: 1.1, vol: 0.06, when: 0.5 }));
        this.duck(1.8);
        break;
      case 'whoosh':
        // Schanze: Absprung mit Rauschen nach oben
        this.noise({ dur: 0.5, vol: 0.22, type: 'bandpass', fr: 700, to: 2600, q: 1.2 });
        this.tone({ freq: 392, slide: 784, dur: 0.35, vol: 0.08, type: 'triangle' });
        break;
      case 'wind': {
        // Sturmböe: Das Rauschen schwillt schon VOR der Böe an (arg = Vorwarnzeit in s), dann ca. 2,6 s Sturm
        if (!this.noiseBuf) break;
        const warn = typeof arg === 'number' ? arg : 0.8;
        const t0 = ctx.currentTime;
        const end = t0 + warn + 3;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.8;
        bp.frequency.setValueAtTime(300, t0);
        bp.frequency.exponentialRampToValueAtTime(900, t0 + warn + 0.4);
        bp.frequency.exponentialRampToValueAtTime(450, end);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.1, t0 + warn * 0.6);
        g.gain.exponentialRampToValueAtTime(0.2, t0 + warn + 0.4);
        g.gain.setValueAtTime(0.2, t0 + warn + 2.2);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        src.connect(bp).connect(g).connect(this.sfxGain);
        src.start(t0, Math.random() * 1.5);
        src.stop(end + 0.05);
        // leises Heulen im Sturm
        this.tone({ freq: 620, slide: 980, dur: 1.8, vol: 0.022, attack: 0.6, when: warn, vib: 30, vibRate: 5 });
        break;
      }
      case 'chime': {
        // Kristall-Glockenspiel: arg = Ton 0..7 (G A H C D E Fis G, passt zur Musik in G-Dur)
        const CH = ['G5', 'A5', 'B5', 'C6', 'D6', 'E6', 'F#6', 'G6'];
        const fr = f(CH[clampI(arg, 0, CH.length - 1)]);
        this.tone({ freq: fr, dur: 0.9, vol: 0.13 });
        this.tone({ freq: fr * 2.76, dur: 0.3, vol: 0.03 });
        this.tone({ freq: fr * 2, dur: 0.15, vol: 0.03, type: 'triangle' });
        break;
      }
      case 'entchen': {
        // Belohnung nach der Kristall-Treppe: „(Ent-)chen, schwim-men auf dem See“ = D – E E E E – D
        const q = 0.28;
        const seq = [['D6', 2, 2], ['E6', 4, 1], ['E6', 5, 1], ['E6', 6, 1], ['E6', 7, 1], ['D6', 8, 4]];
        for (const [nm, at, len] of seq) {
          const fr = f(nm);
          this.tone({ freq: fr, dur: len * q + 0.5, vol: 0.12, when: at * q });
          this.tone({ freq: fr * 2.76, dur: 0.3, vol: 0.025, when: at * q });
          this.tone({ freq: fr * 2, dur: 0.15, vol: 0.03, type: 'triangle', when: at * q });
        }
        this.tone({ freq: f('B5'), dur: 1.5, vol: 0.05, type: 'triangle', when: 8 * q });
        this.tone({ freq: f('G5'), dur: 1.5, vol: 0.05, type: 'triangle', when: 8 * q });
        this.duck(3.4);
        break;
      }
      case 'gondola':
        // Seilbahn-Glocke: „Bim-bam“ bei der Abfahrt (mit Knarzen), „bam-bim“ bei der Ankunft (arg = 1)
        (arg ? ['D6', 'G6'] : ['G6', 'D6']).forEach((nm, i) => {
          this.tone({ freq: f(nm), dur: 0.55, vol: 0.09, when: i * 0.22 });
          this.tone({ freq: f(nm) * 2.4, dur: 0.18, vol: 0.02, when: i * 0.22 });
        });
        if (!arg) this.noise({ dur: 0.45, vol: 0.07, type: 'bandpass', fr: 420, to: 180, q: 3 });
        break;
      case 'click':
        this.tone({ freq: 900, dur: 0.05, vol: 0.06, type: 'triangle' });
        break;
      case 'pieps': {
        // Pieps, das Rotkehlchen: „Tschilp!“ – arg 1 = aufgeregt (mehr und höhere Triller)
        const n = arg === 1 ? 4 : 2;
        for (let i = 0; i < n; i++) {
          const up = i % 2 ? 300 : 0;
          this.tone({ freq: 2800 + up, slide: 3700 + up, dur: 0.06, vol: 0.05, when: i * 0.09 });
        }
        this.tone({ freq: 4200, slide: 3000, dur: 0.09, vol: 0.045, when: n * 0.09 });
        break;
      }
      case 'pop':
        // kleines Blubb (Knöpfe, Blasen)
        this.tone({ freq: 380, slide: 1250, dur: 0.07, vol: 0.08, attack: 0.002 });
        this.noise({ dur: 0.03, vol: 0.05, type: 'highpass', fr: 2500 });
        break;
      case 'star': {
        // arg = Stern Nr. 1..3 – jeder Stern ein Ton höher, der dritte glitzert
        const i = clampI(arg || 1, 1, 3) - 1;
        const [a, b] = STAR_NOTES[i];
        this.tone({ freq: f(a), type: 'triangle', dur: 0.4, vol: 0.15 });
        this.tone({ freq: f(b), dur: 0.6, vol: 0.08, when: 0.04 });
        if (i === 2) {
          ['G6', 'B6', 'D7', 'G7'].forEach((nm, j) => this.tone({ freq: f(nm), dur: 0.4, vol: 0.04, when: 0.18 + j * 0.05 }));
        }
        break;
      }
      case 'record':
        // Neuer Rekord!
        ['G5', 'A5', 'B5', 'D6', 'E6'].forEach((nm, i) =>
          this.tone({ freq: f(nm), dur: 0.15, vol: 0.1, type: 'triangle', when: i * 0.06 })
        );
        this.tone({ freq: f('G6'), dur: 0.7, vol: 0.09, type: 'triangle', when: 0.32, vib: 30, vibRate: 9 });
        this.tone({ freq: f('D7'), dur: 0.6, vol: 0.035, when: 0.36 });
        this.duck(1.2);
        break;
      case 'gold':
        // Goldene Schneeflocke: magischer Glitzer-Lauf nach oben + Glocke
        ['G5', 'A5', 'B5', 'D6', 'E6', 'G6', 'A6', 'B6', 'D7', 'E7'].forEach((nm, i) =>
          this.tone({ freq: f(nm), dur: 0.25, vol: 0.08 - i * 0.004, when: i * 0.04 })
        );
        this.tone({ freq: f('G6'), dur: 1.3, vol: 0.08, type: 'triangle', when: 0.42 });
        this.tone({ freq: f('D6'), dur: 1.2, vol: 0.05, type: 'triangle', when: 0.42 });
        this.tone({ freq: f('G6') * 2.76, dur: 0.9, vol: 0.02, when: 0.42 });
        this.duck(1.6);
        break;
      case 'firework': {
        // Feuerwerk (beim Zerplatzen): Puff + Glitzer-Knistern
        const k = 0.8 + Math.random() * 0.4;
        this.noise({ dur: 0.5, vol: 0.26, fr: 1400 * k, to: 160 });
        this.tone({ freq: 140 * k, slide: 55, dur: 0.3, vol: 0.09, type: 'triangle' });
        for (let i = 0; i < 7; i++) {
          this.noise({ dur: 0.04, vol: 0.12, type: 'bandpass', fr: 4500 + Math.random() * 3000, q: 4, when: 0.12 + Math.random() * 0.7 });
        }
        const pent = ['G6', 'A6', 'B6', 'D7', 'E7'];
        for (let i = 0; i < 3; i++) {
          this.tone({ freq: f(pent[(Math.random() * pent.length) | 0]), dur: 0.3, vol: 0.03, when: 0.1 + i * 0.12 });
        }
        break;
      }
      case 'fanfare':
        this._fanfare();
        break;
      case 'jingle':
        // Los geht's! Danach beginnt die Musik von vorn.
        ['D5', 'G5', 'B5'].forEach((nm, i) => this.tone({ freq: f(nm), dur: 0.16, vol: 0.11, type: 'triangle', when: i * 0.1 }));
        this.tone({ freq: f('D6'), dur: 0.55, vol: 0.11, type: 'triangle', when: 0.3 });
        this.tone({ freq: f('G6'), dur: 0.6, vol: 0.05, when: 0.34 });
        this._restart(0.95);
        this.duck(0.9);
        break;
      default:
        break;
    }
  }

  // Große Schluss-Fanfare (G-Dur) mit Blech, Bass, Akkord und Becken
  _fanfare() {
    const B = 0.19; // Dauer eines Schlags
    const mel = [['G4', 1], ['B4', 1], ['D5', 1], ['G5', 2], ['D5', 1], ['E5', 1], ['F#5', 1], ['A5', 1], ['G5', 4]];
    let beat = 0;
    for (const [nm, len] of mel) {
      const when = beat * B;
      const dur = len * B + 0.12;
      this.tone({ freq: f(nm), dur, vol: 0.09, type: 'triangle', when, attack: 0.01 });
      this.tone({ freq: f(nm), dur, vol: 0.045, type: 'sawtooth', when, attack: 0.02, filter: { type: 'lowpass', fr: 1800, q: 0.7 } });
      beat += len;
    }
    [['G2', 0], ['D3', 6], ['G2', 9]].forEach(([nm, b]) => {
      this.tone({ freq: f(nm), dur: 1.2, vol: 0.08, type: 'triangle', when: b * B });
      this.tone({ freq: f(nm) * 2, dur: 0.9, vol: 0.04, type: 'triangle', when: b * B });
    });
    const tA = 9 * B;
    ['G4', 'B4', 'D5', 'G5', 'B5', 'D6'].forEach((nm, i) => this.tone({ freq: f(nm), dur: 1.8, vol: 0.04, when: tA + i * 0.04 }));
    ['G6', 'B6', 'D7', 'G7'].forEach((nm, i) => this.tone({ freq: f(nm), dur: 0.5, vol: 0.035, when: tA + 0.3 + i * 0.07 }));
    this.noise({ dur: 1.3, vol: 0.07, type: 'highpass', fr: 5000, when: tA });
    this.duck(beat * B + 1.6);
  }

  // --- Musik -------------------------------------------------------------
  _buildMelody() {
    // Teil A + Teil B, Noten nach Schlag nachschlagbar
    this.byBeat = [];
    this.chords = [...CHORDS, ...CHORDS_B];
    let beat = 0;
    for (const [nm, len] of [...MELODY, ...MELODY_B]) {
      this.byBeat[beat] = { n: f(nm), len };
      beat += len;
    }
    this.totalBeats = beat;
  }

  startMusic() {
    this.musicWanted = true;
    if (!this.ctx) return;
    this._startScheduler();
  }

  _startScheduler() {
    if (this.timer || !this.ctx) return;
    this.beat = 0;
    this.nextTime = this.ctx.currentTime + 0.15;
    this._musicLevel(0.4);
    this.timer = setInterval(() => this._schedule(), 60);
  }

  stopMusic() {
    this.musicWanted = false;
    if (!this.ctx) return;
    this._musicLevel(0.2);
    clearInterval(this.timer);
    this.timer = null;
  }

  _schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (!this._musicAudible()) {
      // Pause / stumm / Musik aus: keine Noten erzeugen, nur die Stelle merken
      this.nextTime = Math.max(this.nextTime, now + 0.1);
      return;
    }
    // Hat der Timer gestockt (Hintergrund-Tab, Ruckler)? Verpasste Schläge überspringen statt alle auf einmal zu spielen.
    if (this.nextTime < now - 0.05) {
      const miss = Math.ceil((now - this.nextTime) / this.beatDur);
      this.nextTime += miss * this.beatDur;
      this.beat = (this.beat + miss) % this.totalBeats;
    }
    let n = 0;
    while (this.nextTime < now + 0.3 && n < 8) {
      this._playBeat(this.beat, this.nextTime);
      this.nextTime += this.beatDur;
      this.beat = (this.beat + 1) % this.totalBeats;
      n++;
    }
  }

  _playBeat(b, t) {
    const mt = this.mt;
    const out = this.musicGain;
    const bd = this.beatDur;
    const when = Math.max(0, t - this.ctx.currentTime);
    const ev = this.byBeat[b];
    if (ev) {
      const fr = ev.n * mt.oct;
      const vol = mt.mel === 'sine' ? 0.07 : 0.06;
      this.tone({ freq: fr, type: mt.mel, dur: 0.6 + ev.len * bd * 0.8, vol, when, out, vib: fr * mt.wobble, vibRate: 5 });
      this.tone({ freq: fr * 2.005, dur: 0.5, vol: 0.018, when, out });
    }
    const bar = Math.floor(b / 3);
    const inBar = b % 3;
    const c = this.chords[bar % this.chords.length];
    const [bass, chord] = CHORD_NOTES[mt.map[c] || c];
    const fb = f(bass);
    if (mt.style === 'harp') {
      // Harfe: Akkordtöne als sanfte Wellen
      if (inBar === 0) {
        this.tone({ freq: fb, dur: 1.4, vol: 0.07, type: 'triangle', when, out });
        this.tone({ freq: fb * 2, dur: 0.8, vol: 0.03, type: 'triangle', when, out });
      }
      this.tone({ freq: f(chord[inBar]), dur: 0.7, vol: 0.03, when, out });
      this.tone({ freq: f(chord[(inBar + 1) % 3]) * 2, dur: 0.5, vol: 0.016, when: when + bd / 2, out });
    } else if (inBar === 0) {
      // Hm-ta-ta: Bass auf der Eins (plus Oktave, damit man ihn auch am Handy hört)
      this.tone({ freq: fb, dur: 0.8, vol: 0.08, type: 'triangle', when, out });
      this.tone({ freq: fb * 2, dur: 0.5, vol: 0.035, type: 'triangle', when, out });
    } else {
      for (const nm of chord) {
        if (mt.style === 'pizz') this.tone({ freq: f(nm), dur: 0.16, vol: 0.024, type: 'triangle', when, out });
        else this.tone({ freq: f(nm), dur: 0.3, vol: 0.02, when, out });
      }
    }
    // Schlagwerk je Welt
    if (mt.perc === 'wood' && inBar > 0) {
      // Wald: Holzblock "tok-tok"
      this.tone({ freq: inBar === 1 ? 1250 : 1050, dur: 0.05, vol: 0.05, when, out, attack: 0.002 });
      this.noise({ dur: 0.025, vol: 0.05, type: 'bandpass', fr: 2400, q: 3, when, out });
    } else if (mt.perc === 'bells') {
      // Gipfel: Schlittenglöckchen
      this.noise({ dur: inBar === 0 ? 0.14 : 0.08, vol: inBar === 0 ? 0.07 : 0.045, type: 'highpass', fr: 6500, when, out });
      if (inBar === 1) this.noise({ dur: 0.07, vol: 0.035, type: 'highpass', fr: 7000, when: when + bd / 2, out });
    } else if (mt.perc === 'drip' && inBar === 2 && bar % 2 === 1) {
      // Höhle: Wassertropfen (mit Echo)
      this.tone({ freq: 900, slide: 1900, dur: 0.07, vol: 0.05, when: when + bd / 2, out, attack: 0.002 });
    }
  }
}
