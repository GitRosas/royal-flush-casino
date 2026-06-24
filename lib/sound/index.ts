/**
 * Gestor de som — sintetiza efeitos com a Web Audio API (sem ficheiros de
 * audio, funciona offline). Respeita as politicas dos browsers: o
 * AudioContext so e criado apos a primeira interacao do utilizador.
 */

export type SoundName =
  | "deal"
  | "chip"
  | "win"
  | "lose"
  | "flip"
  | "click"
  | "shuffle"
  | "check";

// Trio de jazz "lounge": piano eletrico + walking bass + prato/escovas (swing)
// + melodia esparsa. Progressao I-vi-ii-V em Do com extensoes (9as/13as).
const BPM = 76;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const SWING = 0.64; // posicao da colcheia "and" (feel ternario)

interface MusicBar {
  /** Vozes do acorde (piano eletrico). */
  chord: number[];
  /** Walking bass — uma nota por tempo (4). */
  bass: number[];
  /** Melodia esparsa por tempo (0 = silencio). */
  mel: number[];
}

const PROG: MusicBar[] = [
  // Cmaj9  — vozes E G B D ; baixo anda C-E-G-A
  { chord: [329.63, 392.0, 493.88, 587.33], bass: [65.41, 82.41, 98.0, 110.0], mel: [659.25, 0, 587.33, 0] },
  // Am9    — vozes C E G B ; baixo A-G-E-C
  { chord: [261.63, 329.63, 392.0, 493.88], bass: [110.0, 98.0, 82.41, 65.41], mel: [0, 523.25, 0, 493.88] },
  // Dm9    — vozes F A C E ; baixo D-F-A-C
  { chord: [349.23, 440.0, 523.25, 659.25], bass: [73.42, 87.31, 110.0, 130.81], mel: [587.33, 0, 523.25, 0] },
  // G13    — vozes F A B E ; baixo G-A-B-F
  { chord: [349.23, 440.0, 493.88, 659.25], bass: [98.0, 110.0, 123.47, 87.31], mel: [0, 493.88, 587.33, 0] },
];

class SoundManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;
  private volume = 0.6;
  private unlocked = false;

  // Musica de fundo
  private musicGain: GainNode | null = null;
  private musicOn = true;
  private musicVolume = 0.35;
  private musicPlaying = false;
  private musicTimer: ReturnType<typeof setTimeout> | null = null;
  private chordIndex = 0;

  configure(enabled: boolean, volume: number) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master) {
      this.master.gain.value = this.enabled ? this.volume : 0;
    }
  }

  /** Cria/desbloqueia o contexto audio — chamar num handler de interacao. */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? this.volume : 0;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? this.musicVolume : 0;
      // Calor (lowpass) no caminho seco + reverb por convolucao (espaco/lush).
      const tone = this.ctx.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = 3400;
      this.musicGain.connect(tone);
      tone.connect(this.ctx.destination); // seco
      const convolver = this.ctx.createConvolver();
      convolver.buffer = this.makeImpulse(2.2, 2.6);
      const wet = this.ctx.createGain();
      wet.gain.value = 0.34;
      tone.connect(convolver);
      convolver.connect(wet);
      wet.connect(this.ctx.destination); // molhado (reverb)
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.unlocked = true;
    if (this.musicOn) this.startMusic();
  }

  // ---- Musica de fundo --------------------------------------------------

  configureMusic(on: boolean, volume: number) {
    this.musicOn = on;
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (this.musicGain) this.musicGain.gain.value = on ? this.musicVolume : 0;
    if (on) this.startMusic();
    else this.stopMusic();
  }

  startMusic() {
    if (typeof window === "undefined") return;
    if (!this.ctx || !this.musicGain) return; // ainda nao desbloqueado
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.scheduleBar();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleBar() {
    if (!this.musicPlaying || !this.ctx || !this.musicGain) return;
    const bar = PROG[this.chordIndex % PROG.length];
    this.chordIndex++;
    const t0 = this.ctx.currentTime + 0.06;
    const off = BEAT * SWING; // "and" com swing

    // Piano eletrico (comping sincopado): tempo 1 + "and of 2" + tempo 3.
    this.epChord(bar.chord, t0, BEAT * 1.5, 0.05);
    this.epChord(bar.chord, t0 + BEAT + off, BEAT * 0.5, 0.034);
    this.epChord(bar.chord, t0 + BEAT * 3, BEAT * 0.7, 0.04);

    // Walking bass — 4 seminimas.
    for (let b = 0; b < 4; b++) this.bassNote(bar.bass[b], t0 + b * BEAT, BEAT * 0.92);

    // Prato de conducao (swing "spang-a-lang"): 1 · 2 2& · 3 · 4 4&.
    this.ride(t0, 0.03);
    this.ride(t0 + BEAT, 0.022);
    this.ride(t0 + BEAT + off, 0.015);
    this.ride(t0 + BEAT * 2, 0.03);
    this.ride(t0 + BEAT * 3, 0.022);
    this.ride(t0 + BEAT * 3 + off, 0.015);

    // Escovas suaves no 2 e no 4.
    this.brush(t0 + BEAT, 0.02);
    this.brush(t0 + BEAT * 3, 0.02);

    // Melodia esparsa (uma nota por tempo, com silencios).
    bar.mel.forEach((f, b) => {
      if (f) this.leadNote(f, t0 + b * BEAT, BEAT * 0.85);
    });

    this.musicTimer = setTimeout(() => this.scheduleBar(), BAR * 1000);
  }

  /** Acorde de piano eletrico (Rhodes-ish). */
  private epChord(freqs: number[], t0: number, dur: number, gain: number) {
    for (const f of freqs) this.epNote(f, t0, dur, gain);
  }

  private epNote(f: number, t0: number, dur: number, gain: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008); // ataque rapido (tine)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    g.connect(this.musicGain!);
    const o1 = ctx.createOscillator();
    o1.type = "sine";
    o1.frequency.value = f;
    o1.connect(g);
    const o2 = ctx.createOscillator(); // oitava tenue (brilho)
    o2.type = "sine";
    o2.frequency.value = f * 2.003;
    const g2 = ctx.createGain();
    g2.gain.value = 0.32;
    o2.connect(g2);
    g2.connect(g);
    o1.start(t0);
    o2.start(t0);
    o1.stop(t0 + dur + 0.05);
    o2.stop(t0 + dur + 0.05);
  }

  private bassNote(f: number, t0: number, dur: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.13, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.musicGain!);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  private leadNote(f: number, t0: number, dur: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = f;
    // vibrato suave
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.5;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 3.2;
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.045, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.musicGain!);
    lfo.start(t0);
    osc.start(t0);
    lfo.stop(t0 + dur + 0.05);
    osc.stop(t0 + dur + 0.05);
  }

  private ride(t0: number, gain: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = 3150;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 6200;
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    o.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain!);
    o.start(t0);
    o.stop(t0 + 0.2);
  }

  private brush(t0: number, gain: number) {
    const ctx = this.ctx!;
    const dur = 0.18;
    const frames = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 5200;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain!);
    src.start(t0);
  }

  /** Impulso de reverb sintetizado (ruido em decaimento). */
  private makeImpulse(durSec: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * durSec);
    const imp = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = imp.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return imp;
  }

  play(name: SoundName) {
    if (!this.enabled || typeof window === "undefined") return;
    if (!this.unlocked) this.unlock();
    if (!this.ctx || !this.master) return;

    switch (name) {
      case "deal":
        this.noise(0.08, 1200, 0.18);
        break;
      case "shuffle":
        this.noise(0.32, 800, 0.16);
        break;
      case "chip":
        this.tone(880, 0.06, "triangle", 0.25);
        this.tone(1320, 0.05, "triangle", 0.15, 0.02);
        break;
      case "flip":
        this.tone(520, 0.05, "square", 0.12);
        break;
      case "click":
        this.tone(320, 0.04, "square", 0.12);
        break;
      case "check":
        this.tone(420, 0.06, "sine", 0.18);
        break;
      case "win":
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this.tone(f, 0.18, "sine", 0.22, i * 0.09),
        );
        break;
      case "lose":
        this.tone(220, 0.25, "sawtooth", 0.18);
        this.tone(160, 0.3, "sawtooth", 0.16, 0.08);
        break;
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    delay = 0,
  ) {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private noise(duration: number, cutoff: number, gain: number) {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime;
    const frames = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames); // decai
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }
}

export const sound = new SoundManager();
