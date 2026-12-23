// Vorlesen für Leseanfänger: liest kurze Texte mit einer deutschen Stimme vor (Web Speech API).
// Gibt es keine deutsche Stimme, meldet init() „nicht verfügbar“ und der Knopf bleibt versteckt.

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

/** Zeichen, die eine Stimme nicht (sinnvoll) vorlesen kann, entfernen. */
function clean(text) {
  return String(text || '')
    .replace(/[◀▶⬆⬅➡←→↑↓❄★☆✓✔•]/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const Speech = {
  ok: !!synth && typeof window.SpeechSynthesisUtterance === 'function',
  voice: null,
  utter: null,
  onEnd: null,

  get available() {
    return !!this.voice;
  },

  get speaking() {
    return !!this.utter;
  },

  /** Sucht eine deutsche Stimme; onChange(bool) wird bei jeder Änderung aufgerufen. */
  init(onChange) {
    if (!this.ok) return;
    const pick = () => {
      let voices = [];
      try {
        voices = synth.getVoices() || [];
      } catch (_) {
        voices = [];
      }
      const de = voices.filter((v) => /^de([-_]|$)/i.test(v.lang || ''));
      const deDE = de.filter((v) => /^de[-_]DE$/i.test(v.lang || ''));
      const v = deDE.find((x) => x.localService) || deDE[0] || de.find((x) => x.localService) || de[0] || null;
      if (v !== this.voice) {
        this.voice = v;
        if (onChange) onChange(!!v);
      }
    };
    pick();
    if (synth.addEventListener) synth.addEventListener('voiceschanged', pick);
    else synth.onvoiceschanged = pick;
    // Manche Browser liefern die Stimmen erst später und ohne Ereignis
    setTimeout(pick, 700);
    setTimeout(pick, 2500);
  },

  /** Liest text vor. onEnd wird am Ende, bei Fehlern und bei stop() aufgerufen. */
  say(text, onEnd) {
    if (!this.voice) return false;
    const t = clean(text);
    if (!t) return false;
    this.stop();
    const u = new window.SpeechSynthesisUtterance(t);
    u.voice = this.voice;
    u.lang = this.voice.lang || 'de-DE';
    u.rate = 0.9;
    u.pitch = 1.1;
    const done = () => {
      if (this.utter !== u) return;
      this.utter = null;
      const cb = this.onEnd;
      this.onEnd = null;
      if (cb) cb();
    };
    u.onend = done;
    u.onerror = done;
    this.utter = u; // Referenz halten (sonst verliert Chrome manchmal das Ende-Ereignis)
    this.onEnd = onEnd || null;
    try {
      if (synth.paused) synth.resume();
      synth.speak(u);
    } catch (_) {
      done();
      return false;
    }
    return true;
  },

  /** iOS: Vorlesen ohne Fingertipp (z. B. Schilder im Spiel) geht erst, nachdem einmal bei einem Tipp gesprochen wurde. */
  prime() {
    if (!this.voice || this.primed) return;
    this.primed = true;
    try {
      const u = new window.SpeechSynthesisUtterance(' ');
      u.volume = 0;
      u.voice = this.voice;
      synth.speak(u);
    } catch (_) {
      /* egal */
    }
  },

  stop() {
    if (!this.ok) return;
    const cb = this.utter ? this.onEnd : null;
    this.utter = null;
    this.onEnd = null;
    try {
      synth.cancel();
    } catch (_) {
      /* egal */
    }
    if (cb) cb();
  },
};
