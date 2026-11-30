/**
 * Sistema de audio: efectos y música chiptune original sintetizados con la
 * Web Audio API (onda cuadrada, triángulo y ruido, al estilo de las placas
 * de sonido de DOS). Volúmenes de música y efectos independientes.
 */
export type Sfx =
  | 'step'
  | 'ladder'
  | 'lever'
  | 'correct'
  | 'wrong'
  | 'mummy'
  | 'death'
  | 'scepter'
  | 'door'
  | 'complete'
  | 'gameover'
  | 'menu'
  | 'select'
  | 'denied'
  | 'allSolved'
  | 'slab';

type Wave = OscillatorType;

/** Escala con segunda aumentada (sabor "egipcio"): D Eb F# G A Bb C */
const NOTE: Record<string, number> = {};
(() => {
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  for (let oct = 1; oct <= 7; oct++)
    names.forEach((n, i) => {
      const midi = 12 * (oct + 1) + i;
      NOTE[`${n}${oct}`] = 440 * Math.pow(2, (midi - 69) / 12);
    });
})();

interface Track {
  bpm: number;
  /** cada paso es una semicorchea; '-' sostiene, '.' silencio */
  lead: string[];
  bass: string[];
  drums: string;
  leadWave: Wave;
}

const TRACKS: Record<string, Track> = {
  game: {
    bpm: 132,
    leadWave: 'square',
    lead: [
      'D5 - Eb5 - F#5 - G5 - A5 - - - G5 F#5 Eb5 - D5 - - - A4 - Bb4 - A4 - F#4 - G4 - A4 -',
      'D5 - - Eb5 D5 - C5 - Bb4 - A4 - - - . . G4 - A4 - Bb4 - C5 - Bb4 A4 G4 - F#4 - - -',
      'A5 - G5 - F#5 - G5 A5 Bb5 - A5 - G5 - F#5 - Eb5 - D5 - - - F#5 - G5 - A5 - D6 - - -',
      'C6 - Bb5 - A5 - G5 - F#5 - Eb5 - D5 - - - Eb5 - F#5 - Eb5 - D5 - . . D5 . D4 - - -',
    ],
    bass: [
      'D3 . D3 . A2 . D3 . D3 . D3 . A2 . D3 . Eb3 . Eb3 . Bb2 . Eb3 . D3 . D3 . A2 . D3 .',
      'C3 . C3 . G2 . C3 . Bb2 . Bb2 . F2 . Bb2 . A2 . A2 . A2 . A2 . D3 . A2 . D3 . A2 .',
      'D3 . D3 . A2 . D3 . G2 . G2 . D3 . G2 . Eb3 . Eb3 . Bb2 . Eb3 . D3 . A2 . D3 . A2 .',
      'C3 . C3 . G2 . C3 . Eb3 . Eb3 . Bb2 . Eb3 . D3 . D3 . A2 . A2 . D3 . . . D2 . . .',
    ],
    drums: 'k.h.s.h.k.h.s.hhk.h.s.h.k.k.s.h.',
    // 32 pasos por compás de patrón
  },
  menu: {
    bpm: 84,
    leadWave: 'triangle',
    lead: [
      'D5 - - - Eb5 - D5 - C5 - Bb4 - A4 - - - Bb4 - A4 - G4 - F#4 - G4 - - - - - - -',
      'A4 - Bb4 - C5 - D5 - Eb5 - - - D5 - - - C5 - Bb4 - A4 - G4 - F#4 - - - D4 - - -',
    ],
    bass: [
      'D2 - - - - - - - D2 - - - - - - - G2 - - - - - - - D2 - - - - - - -',
      'Eb2 - - - - - - - D2 - - - - - - - C2 - - - - - - - D2 - - - - - - -',
    ],
    drums: 'k.......s.......k...k...s.......',
  },
};

function parseLine(line: string): (string | null)[] {
  return line
    .trim()
    .split(/\s+/)
    .map((t) => (t === '.' ? null : t));
}

export class AudioSystem {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private noise!: AudioBuffer;
  musicVolume = 0.6;
  sfxVolume = 0.8;
  muted = false;
  private track: Track | null = null;
  private trackName = '';
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;
  /** 0..1: acelera la música cuando una momia está cerca */
  intensity = 0;

  /** Debe llamarse tras un gesto del usuario (política de autoplay). */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.trackName && this.timer === null) this.playMusic(this.trackName, true);
  }

  setVolumes(music: number, sfx: number, muted: boolean) {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.02);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.32, t, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.5, t, 0.02);
  }

  /* ----------------------------- música ----------------------------- */

  playMusic(name: string, force = false) {
    if (this.trackName === name && this.timer !== null && !force) return;
    this.stopMusic();
    this.trackName = name;
    this.track = TRACKS[name] ?? null;
    if (!this.ctx || !this.track) return;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stopMusic() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private schedule() {
    if (!this.ctx || !this.track) return;
    const tr = this.track;
    const bpm = tr.bpm * (1 + this.intensity * 0.22);
    const stepDur = 60 / bpm / 4;
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      const patternLen = 32;
      const pat = Math.floor(this.step / patternLen) % tr.lead.length;
      const i = this.step % patternLen;
      const lead = parseLine(tr.lead[pat]);
      const bass = parseLine(tr.bass[pat % tr.bass.length]);
      this.playStep(lead, i, stepDur, tr.leadWave, 0.22, this.musicGain);
      this.playStep(bass, i, stepDur, 'triangle', 0.5, this.musicGain);
      const d = tr.drums[i % tr.drums.length];
      if (d === 'k') this.drum(this.nextTime, 'kick');
      else if (d === 's') this.drum(this.nextTime, 'snare');
      else if (d === 'h' || (this.intensity > 0.6 && i % 2 === 1)) this.drum(this.nextTime, 'hat');
      this.nextTime += stepDur;
      this.step++;
    }
  }

  private playStep(notes: (string | null)[], i: number, stepDur: number, wave: Wave, vol: number, out: GainNode) {
    const n = notes[i];
    if (!n || n === '-') return;
    let len = 1;
    while (notes[i + len] === '-') len++;
    const f = NOTE[n];
    if (!f) return;
    this.tone(f, this.nextTime, stepDur * len * 0.92, wave, vol, out, true);
  }

  private drum(t: number, kind: 'kick' | 'snare' | 'hat') {
    if (!this.ctx) return;
    if (kind === 'kick') {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(g).connect(this.musicGain);
      o.start(t);
      o.stop(t + 0.16);
    } else {
      this.noiseBurst(t, kind === 'snare' ? 0.12 : 0.03, kind === 'snare' ? 0.25 : 0.08, kind === 'snare' ? 1800 : 7000, this.musicGain);
    }
  }

  /* ---------------------------- primitivas --------------------------- */

  private tone(freq: number, t: number, dur: number, wave: Wave, vol: number, out: GainNode, envelope = true, endFreq?: number) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    if (envelope) g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noiseBurst(t: number, dur: number, vol: number, freq: number, out: GainNode, q = 1) {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  private seq(notes: [string | number, number][], wave: Wave, vol: number, gap = 0) {
    if (!this.ctx) return;
    let t = this.ctx.currentTime;
    for (const [n, d] of notes) {
      const f = typeof n === 'number' ? n : NOTE[n];
      if (f) this.tone(f, t, d, wave, vol, this.sfxGain);
      t += d + gap;
    }
  }

  /* ----------------------------- efectos ----------------------------- */

  play(name: Sfx) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const out = this.sfxGain;
    switch (name) {
      case 'step':
        this.noiseBurst(t, 0.04, 0.25, 900 + Math.random() * 300, out, 2);
        break;
      case 'ladder':
        this.tone(320 + Math.random() * 40, t, 0.05, 'square', 0.08, out);
        this.noiseBurst(t, 0.03, 0.12, 2500, out);
        break;
      case 'lever':
        this.noiseBurst(t, 0.06, 0.4, 600, out, 3);
        this.tone(180, t + 0.04, 0.08, 'square', 0.15, out, true, 90);
        this.tone(660, t + 0.1, 0.05, 'square', 0.1, out);
        break;
      case 'select':
        this.tone(880, t, 0.05, 'square', 0.12, out);
        this.tone(1320, t + 0.05, 0.06, 'square', 0.1, out);
        break;
      case 'menu':
        this.tone(660, t, 0.04, 'square', 0.08, out);
        break;
      case 'denied':
        this.tone(200, t, 0.12, 'square', 0.12, out, true, 150);
        break;
      case 'correct':
        this.seq(
          [
            ['D5', 0.07],
            ['F#5', 0.07],
            ['A5', 0.07],
            ['D6', 0.18],
          ],
          'square',
          0.16,
        );
        break;
      case 'wrong':
        this.tone(220, t, 0.18, 'sawtooth', 0.16, out, true, 110);
        this.tone(208, t + 0.2, 0.3, 'sawtooth', 0.16, out, true, 70);
        break;
      case 'mummy':
        this.noiseBurst(t, 0.9, 0.35, 220, out, 4);
        this.tone(70, t, 0.9, 'sawtooth', 0.14, out, true, 45);
        this.tone(105, t + 0.1, 0.7, 'square', 0.06, out, true, 80);
        break;
      case 'death':
        this.seq(
          [
            ['A4', 0.12],
            ['F#4', 0.12],
            ['Eb4', 0.12],
            ['D4', 0.12],
            ['A3', 0.35],
          ],
          'square',
          0.16,
        );
        break;
      case 'allSolved':
        this.seq(
          [
            ['D5', 0.08],
            ['Eb5', 0.08],
            ['F#5', 0.08],
            ['G5', 0.08],
            ['A5', 0.08],
            ['Bb5', 0.08],
            ['D6', 0.3],
          ],
          'square',
          0.15,
        );
        break;
      case 'scepter':
        for (let i = 0; i < 10; i++) this.tone(1200 + i * 180, t + i * 0.04, 0.08, 'triangle', 0.14, out);
        this.tone(NOTE.D6, t + 0.42, 0.4, 'square', 0.1, out);
        break;
      case 'door':
        this.noiseBurst(t, 1.4, 0.5, 120, out, 1);
        this.tone(55, t, 1.4, 'sawtooth', 0.1, out, true, 40);
        break;
      case 'slab':
        this.noiseBurst(t, 0.5, 0.45, 160, out, 1);
        this.tone(60, t, 0.4, 'square', 0.08, out, true, 40);
        break;
      case 'complete':
        this.seq(
          [
            ['D5', 0.1],
            ['A5', 0.1],
            ['F#5', 0.1],
            ['A5', 0.1],
            ['D6', 0.1],
            ['C6', 0.1],
            ['Bb5', 0.1],
            ['A5', 0.1],
            ['D6', 0.45],
          ],
          'square',
          0.15,
        );
        break;
      case 'gameover':
        this.seq(
          [
            ['D5', 0.3],
            ['C5', 0.3],
            ['Bb4', 0.3],
            ['A4', 0.3],
            ['G4', 0.3],
            ['F#4', 0.3],
            ['Eb4', 0.3],
            ['D4', 0.8],
          ],
          'triangle',
          0.25,
        );
        break;
    }
  }
}

export const audio = new AudioSystem();
