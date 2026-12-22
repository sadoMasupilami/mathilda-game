// Alle Töne werden live erzeugt (Web Audio) – keine Sounddateien nötig.

const NAMES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function midi(name) {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  return NAMES[m[1]] + (parseInt(m[2], 10) + 1) * 12;
}
const freq = (n) => 440 * Math.pow(2, (n - 69) / 12);
const f = (name) => freq(midi(name));

// Eigene kleine Spieluhr-Melodie im 3/4-Takt (G-Dur)
const MELODY = [
  ['B4', 1], ['D5', 1], ['G5', 1], ['F#5', 2], ['E5', 1], ['D5', 1], ['B4', 1], ['G4', 1], ['A4', 3],
  ['B4', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['D5', 1], ['C5', 1], ['B4', 1], ['A4', 1], ['F#4', 1], ['G4', 3],
  ['D5', 1], ['E5', 1], ['F#5', 1], ['G5', 2], ['D5', 1], ['E5', 1], ['C5', 1], ['A4', 1], ['D5', 3],
  ['B4', 1], ['D5', 1], ['G5', 1], ['F#5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 1], ['F#4', 1], ['G4', 3],
];
const CHORDS = ['G', 'D', 'G', 'D', 'G', 'C', 'D', 'G', 'D', 'G', 'C', 'D', 'G', 'C', 'D', 'G'];
const CHORD_NOTES = {
  G: ['G2', ['B3', 'D4', 'G4']],
  D: ['D3', ['A3', 'D4', 'F#4']],
  C: ['C3', ['G3', 'C4', 'E4']],
};

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('flocke-muted') === '1';
    this.musicWanted = false;
    this.timer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.8;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._buildMelody();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.musicWanted) this._startScheduler();
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('flocke-muted', m ? '1' : '0');
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  // --- Bausteine ---------------------------------------------------------
  tone({ freq: fr, type = 'sine', dur = 0.15, vol = 0.2, attack = 0.005, slide = null, when = 0, out = null, vib = 0 }) {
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
      lfo.frequency.value = 18;
      lg.gain.value = vib;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(out || this.sfxGain);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.3, vol = 0.2, type = 'lowpass', fr = 1200, to = null, q = 1, when = 0 }) {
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
    src.connect(fl).connect(g).connect(this.sfxGain);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.05);
  }

  sfx(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'jump':
        this.tone({ freq: 320, slide: 640, dur: 0.16, vol: 0.12, type: 'triangle' });
        break;
      case 'land':
        this.noise({ dur: 0.12, vol: 0.12, fr: 600, to: 200 });
        break;
      case 'flake': {
        const n = 0.02 * Math.random();
        this.tone({ freq: f('E6'), dur: 0.12, vol: 0.08, when: n });
        this.tone({ freq: f('B6'), dur: 0.18, vol: 0.07, when: n + 0.06 });
        break;
      }
      case 'part':
        ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((nm, i) =>
          this.tone({ freq: f(nm), dur: 0.35, vol: 0.12, type: 'triangle', when: i * 0.075 })
        );
        this.tone({ freq: f('G6'), dur: 0.6, vol: 0.06, when: 0.38 });
        break;
      case 'checkpoint':
        this.tone({ freq: f('G5'), dur: 0.25, vol: 0.1, type: 'triangle' });
        this.tone({ freq: f('D6'), dur: 0.4, vol: 0.1, type: 'triangle', when: 0.1 });
        break;
      case 'splash':
        this.noise({ dur: 0.6, vol: 0.25, fr: 2500, to: 300 });
        this.tone({ freq: 500, slide: 140, dur: 0.3, vol: 0.08 });
        break;
      case 'sizzle':
        this.noise({ dur: 0.7, vol: 0.18, type: 'highpass', fr: 3000, to: 6000 });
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
        this.noise({ dur: 0.2, vol: 0.06, type: 'bandpass', fr: 5000, q: 6 });
        break;
      case 'deny':
        this.tone({ freq: f('E4'), dur: 0.15, vol: 0.1, type: 'triangle' });
        this.tone({ freq: f('C4'), dur: 0.25, vol: 0.1, type: 'triangle', when: 0.13 });
        break;
      case 'win':
        ['G4', 'B4', 'D5', 'G5'].forEach((nm, i) =>
          this.tone({ freq: f(nm), dur: 0.3, vol: 0.12, type: 'triangle', when: i * 0.12 })
        );
        ['B5', 'D6', 'G6'].forEach((nm) => this.tone({ freq: f(nm), dur: 1.1, vol: 0.06, when: 0.5 }));
        break;
      case 'click':
        this.tone({ freq: 900, dur: 0.05, vol: 0.06, type: 'triangle' });
        break;
      default:
        break;
    }
  }

  // --- Musik -------------------------------------------------------------
  _buildMelody() {
    this.events = [];
    let beat = 0;
    for (const [nm, len] of MELODY) {
      this.events.push({ beat, n: f(nm), len });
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
    if (this.timer) return;
    this.beatDur = 60 / 138;
    this.beat = 0;
    this.nextTime = this.ctx.currentTime + 0.15;
    this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicGain.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.4);
    this.timer = setInterval(() => this._schedule(), 60);
  }

  stopMusic() {
    this.musicWanted = false;
    if (!this.ctx) return;
    this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    clearInterval(this.timer);
    this.timer = null;
  }

  _schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    while (this.nextTime < this.ctx.currentTime + 0.3) {
      this._playBeat(this.beat, this.nextTime);
      this.nextTime += this.beatDur;
      this.beat = (this.beat + 1) % this.totalBeats;
    }
  }

  _playBeat(b, t) {
    const when = t - this.ctx.currentTime;
    const ev = this.events.find((e) => e.beat === b);
    if (ev) {
      this.tone({ freq: ev.n, dur: 0.9 + ev.len * 0.25, vol: 0.07, when, out: this.musicGain });
      this.tone({ freq: ev.n * 2.005, dur: 0.5, vol: 0.018, when, out: this.musicGain });
    }
    const bar = Math.floor(b / 3);
    const inBar = b % 3;
    const [bass, chord] = CHORD_NOTES[CHORDS[bar % CHORDS.length]];
    if (inBar === 0) {
      this.tone({ freq: f(bass), dur: 0.8, vol: 0.08, type: 'triangle', when, out: this.musicGain });
    } else {
      for (const nm of chord) {
        this.tone({ freq: f(nm), dur: 0.3, vol: 0.017, when, out: this.musicGain });
      }
    }
  }
}
