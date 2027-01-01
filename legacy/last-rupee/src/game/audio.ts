import chase from '../assets/music/chase.mp3';
import night from '../assets/music/night.mp3';
import radio1 from '../assets/music/radio1.mp3';
import radio2 from '../assets/music/radio2.mp3';
import radio3 from '../assets/music/radio3.mp3';
import walk from '../assets/music/walk.mp3';
import { clamp } from './util';

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export const STATIONS = ['Radio Dhadkan', 'Masala FM', 'Midnight Jazz', 'Off'] as const;

/** On foot you hear the score; in a car, the radio; with sirens behind you, the chase. */
export type Track = 'walk' | 'night' | 'radio1' | 'radio2' | 'radio3' | 'chase' | 'none';
const FILES: Record<Exclude<Track, 'none'>, string> = { walk, night, radio1, radio2, radio3, chase };
const LEVEL: Record<Exclude<Track, 'none'>, number> = { walk: 0.3, night: 0.32, radio1: 0.42, radio2: 0.42, radio3: 0.46, chase: 0.36 };

/** Engines, impacts and interface sounds are synthesised; the music is recorded. */
class Sound {
  private c: AudioContext | null = null;
  private master!: GainNode;
  /** recorded speech goes here */
  voiceBus: GainNode | null = null;
  get ctx() {
    return this.c;
  }
  private sfx!: GainNode;
  private decks = new Map<string, HTMLAudioElement>();
  private track: Track = 'none';
  private retry = 0;
  private noise!: AudioBuffer;
  private eng!: { a: OscillatorNode; b: OscillatorNode; lp: BiquadFilterNode; g: GainNode };
  private skid!: GainNode;
  private wind!: GainNode;
  private sea!: GainNode;
  private siren!: { o: OscillatorNode; g: GainNode };
  private hornG!: GainNode;
  station = 0;
  volume = 0.8;
  musicOn = true;

  get ready() {
    return !!this.c;
  }

  start() {
    if (this.c) {
      void this.c.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = new AC();
    this.c = c;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.connect(c.destination);
    const gain = (v: number, to: AudioNode) => {
      const g = c.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    this.master = gain(this.volume, comp);
    this.sfx = gain(0.9, this.master);
    this.voiceBus = gain(1.25, this.master);

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type: BiquadFilterType, f: number, q: number) => {
      const s = c.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      const b = c.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      const g = gain(0, this.sfx);
      s.connect(b).connect(g);
      s.start();
      return g;
    };
    this.skid = loop('bandpass', 1350, 3.2);
    this.wind = loop('lowpass', 520, 0.4);
    this.sea = loop('lowpass', 620, 0.3);

    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.2;
    const g = gain(0, this.sfx);
    const osc = (type: OscillatorType, to: AudioNode) => {
      const o = c.createOscillator();
      o.type = type;
      o.connect(to);
      o.start();
      return o;
    };
    this.eng = { a: osc('sawtooth', lp), b: osc('square', lp), lp, g };
    lp.connect(g);

    const sg = gain(0, this.sfx);
    this.siren = { o: osc('triangle', sg), g: sg };
    this.hornG = gain(0, this.sfx);
    const hl = c.createBiquadFilter();
    hl.frequency.value = 1500;
    hl.connect(this.hornG);
    osc('sawtooth', hl).frequency.value = 370;
    osc('sawtooth', hl).frequency.value = 466;
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.c) this.master.gain.setTargetAtTime(v, this.c.currentTime, 0.05);
  }

  suspend(on: boolean) {
    if (!this.c) return;
    if (on) {
      void this.c.suspend();
      for (const d of this.decks.values()) d.pause();
    } else void this.c.resume();
  }

  /* ---------- continuous ---------- */

  /** Phones and tabs can put the sound engine to sleep; wake it when play goes on. */
  wake() {
    if (this.c && this.c.state !== 'running') void this.c.resume();
  }

  drive(o: { on: boolean; speed: number; top: number; load: number; skid: number; pitch: number; siren: number; horn: boolean; sea: number; t: number }) {
    const c = this.c;
    if (!c) return;
    const t = c.currentTime;
    const set = (p: AudioParam, v: number, k = 0.05) => p.setTargetAtTime(v, t, k);
    const gears = [0, 0.17, 0.33, 0.5, 0.7, 1.35];
    const v = clamp(o.speed / o.top, 0, 1.3);
    let i = 0;
    while (i < 4 && v > gears[i + 1]) i++;
    const rpm = 0.24 + 0.76 * ((v - gears[i]) / (gears[i + 1] - gears[i])) * (i ? 0.62 : 1) + (i ? 0.26 : 0);
    const f = (36 + rpm * 86) * o.pitch;
    set(this.eng.a.frequency, f);
    set(this.eng.b.frequency, f * 0.502);
    set(this.eng.lp.frequency, 150 + rpm * 900 * (0.4 + o.load * 0.8));
    set(this.eng.g.gain, o.on ? 0.075 + o.load * 0.07 : 0, 0.08);
    set(this.skid.gain, o.skid * 0.17, 0.04);
    set(this.wind.gain, o.on ? v * v * 0.16 : 0.012, 0.2);
    set(this.sea.gain, o.sea * (0.1 + 0.05 * Math.sin(o.t * 0.7)), 0.4);
    set(this.siren.o.frequency, 820 + 380 * Math.sin(o.t * 3.4), 0.02);
    set(this.siren.g.gain, o.siren * 0.075, 0.12);
    set(this.hornG.gain, o.horn ? 0.12 : 0, 0.015);
  }

  quiet() {
    if (!this.c) return;
    const t = this.c.currentTime;
    for (const g of [this.eng.g, this.skid, this.siren.g, this.hornG, this.wind]) g.gain.setTargetAtTime(0, t, 0.08);
  }

  /* ---------- one-shots ---------- */

  private tone(f: number, d: number, type: OscillatorType, vol: number, to?: number, at = 0, out: AudioNode = this.sfx) {
    const c = this.c;
    if (!c) return;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + d + 0.02);
  }

  private hiss(d: number, vol: number, f: number, type: BiquadFilterType = 'lowpass', to?: number, at = 0, out: AudioNode = this.sfx) {
    const c = this.c;
    if (!c) return;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const b = c.createBiquadFilter();
    b.type = type;
    b.frequency.setValueAtTime(f, t);
    if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(b).connect(g).connect(out);
    s.start(t, Math.random());
    s.stop(t + d + 0.02);
  }

  crash(p: number) {
    const v = clamp(p / 22, 0.12, 1);
    this.hiss(0.16 + v * 0.35, 0.5 * v, 2600, 'lowpass', 260);
    this.tone(95, 0.22 + v * 0.15, 'sine', 0.5 * v, 38);
    if (p > 11) this.hiss(0.5, 0.13 * v, 5200, 'highpass', 3000, 0.05);
  }
  thud() {
    this.hiss(0.12, 0.28, 900, 'lowpass', 200);
    this.tone(120, 0.12, 'sine', 0.3, 60);
  }
  prop() {
    this.hiss(0.14, 0.2, 3400, 'bandpass', 900);
    this.tone(240, 0.1, 'triangle', 0.14, 120);
  }
  coin(k = 0) {
    this.tone(hz(83 + k), 0.09, 'square', 0.045);
    this.tone(hz(88 + k), 0.26, 'square', 0.05, undefined, 0.07);
  }
  cash() {
    this.hiss(0.05, 0.12, 5000, 'highpass');
    this.tone(1568, 0.3, 'sine', 0.13, undefined, 0.05);
    this.tone(2093, 0.5, 'sine', 0.11, undefined, 0.12);
    this.tone(2637, 0.6, 'sine', 0.06, undefined, 0.14);
  }
  tap() {
    this.tone(620, 0.05, 'triangle', 0.09, 480);
  }
  combo(n: number) {
    this.tone(hz(67 + Math.min(12, n * 2)), 0.11, 'triangle', 0.11);
  }
  gate() {
    [76, 81, 88].forEach((m, i) => this.tone(hz(m), 0.16, 'triangle', 0.13, undefined, i * 0.055));
  }
  beep(high = false) {
    this.tone(high ? 988 : 494, high ? 0.5 : 0.16, 'square', 0.07);
  }
  win() {
    [60, 64, 67, 72, 76].forEach((m, i) => {
      this.tone(hz(m), 0.4, 'triangle', 0.13, undefined, i * 0.09);
      this.tone(hz(m + 12), 0.3, 'square', 0.025, undefined, i * 0.09);
    });
  }
  level() {
    [55, 60, 64, 67, 72, 76, 79].forEach((m, i) => this.tone(hz(m), 0.7, 'triangle', 0.12, undefined, i * 0.1));
    this.hiss(1.2, 0.09, 500, 'bandpass', 6000);
  }
  lose() {
    [64, 60, 57, 52].forEach((m, i) => this.tone(hz(m), 0.34, 'sawtooth', 0.05, undefined, i * 0.14));
  }
  star() {
    this.tone(880, 0.12, 'square', 0.05);
    this.tone(660, 0.2, 'square', 0.05, undefined, 0.12);
  }
  splash() {
    this.hiss(1.1, 0.5, 1800, 'lowpass', 240);
  }
  whoosh() {
    this.hiss(0.32, 0.16, 500, 'bandpass', 2400);
  }
  door() {
    this.hiss(0.07, 0.3, 700);
    this.tone(150, 0.09, 'sine', 0.3, 80, 0.02);
  }
  jump() {
    this.hiss(0.1, 0.07, 1200, 'bandpass', 2200);
  }
  foot(run: boolean) {
    this.hiss(0.05, run ? 0.075 : 0.035, 1100 + Math.random() * 500, 'bandpass');
  }
  honk(v: number) {
    if (v < 0.02) return;
    const f = 330 + Math.random() * 120;
    this.tone(f, 0.36, 'sawtooth', 0.07 * v);
    this.tone(f * 1.26, 0.36, 'sawtooth', 0.06 * v);
  }
  voice(pitch: number) {
    this.tone(pitch * (0.9 + Math.random() * 0.25), 0.055, 'triangle', 0.06, pitch * 0.85);
  }
  printer() {
    this.hiss(0.045, 0.09, 3200, 'bandpass');
  }

  /* ---------- music ---------- */

  tune(n: number) {
    this.station = n;
  }

  /** Call every frame: fades towards the wanted track and pauses the rest. */
  play(want: Track, duck: number, dt: number) {
    if (!this.c) return;
    if (!this.musicOn) want = 'none';
    if (want !== this.track) {
      this.track = want;
      if (want !== 'none') {
        let d = this.decks.get(want);
        if (!d) {
          d = new Audio(FILES[want]);
          d.loop = true;
          d.volume = 0;
          this.decks.set(want, d);
        }
        this.retry = 0;
        void d.play().catch(() => undefined);
      }
    }
    for (const [k, d] of this.decks) {
      const goal = k === want ? LEVEL[k as keyof typeof LEVEL] * duck * this.volume : 0;
      const v = d.volume + clamp(goal - d.volume, -dt * 0.5, dt * 0.35);
      d.volume = clamp(v, 0, 1);
      if (goal === 0 && d.volume < 0.005 && !d.paused) d.pause();
      else if (goal > 0 && d.paused && (this.retry -= dt) <= 0) {
        this.retry = 0.4;
        void d.play().catch(() => undefined);
      }
    }
  }

  nitro() {
    this.hiss(0.9, 0.34, 900, 'bandpass', 3600);
    this.tone(70, 0.5, 'sawtooth', 0.12, 190);
  }
  /** Knuckles. */
  smack(heavy = false) {
    this.hiss(heavy ? 0.16 : 0.09, heavy ? 0.5 : 0.36, 1900, 'bandpass', 420);
    this.tone(heavy ? 92 : 128, heavy ? 0.2 : 0.12, 'sine', heavy ? 0.6 : 0.42, 46);
  }
  swish() {
    this.hiss(0.16, 0.14, 700, 'bandpass', 2300);
  }
  coinFlip() {
    [0, 0.09, 0.18, 0.27, 0.36].forEach((t, i) => this.tone(2350 - i * 90, 0.12, 'sine', 0.09 - i * 0.012, undefined, t));
    this.tone(1720, 0.7, 'sine', 0.1, 1690, 0.95);
  }
  siren1() {
    this.tone(700, 0.3, 'triangle', 0.08, 1100);
  }
}

export const sound = new Sound();
