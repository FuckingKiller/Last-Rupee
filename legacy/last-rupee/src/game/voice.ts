import binUrl from '../assets/voice/voices.bin?url';
import index from '../assets/voice/voices.json';
import { sound } from './audio';
import { bytes } from './people';
import type { SpeakerId } from './story';
import { uiNow } from './store';

/** Every line was recorded ahead of time, with a different voice for each character. */
const IX = index as unknown as Record<string, [number, number, number]>;
let data: Uint8Array | null = null;
const ready = new Map<string, AudioBuffer>();

const id = (who: string, text: string) => {
  const s = who + '|' + text;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};
export async function loadVoices() {
  data = await bytes(binUrl);
}
export const hasVoices = () => true;

let node: AudioBufferSourceNode | null = null;
let meter: AnalyserNode | null = null;
let turn = 0;
const wave = new Uint8Array(512);
let level = 0;

async function load(k: string) {
  const hit = ready.get(k);
  if (hit) return hit;
  const at = IX[k];
  const c = sound.ctx;
  if (!at || !data || !c) return null;
  const cut = data.slice(at[0], at[0] + at[1]).buffer;
  const b = await new Promise<AudioBuffer | null>((ok) => {
    try {
      const p = c.decodeAudioData(cut, ok, () => ok(null));
      p?.catch?.(() => ok(null));
    } catch {
      ok(null);
    }
  });
  if (!b) return null;
  if (ready.size > 24) ready.delete(ready.keys().next().value!);
  ready.set(k, b);
  return b;
}
/** Gets a line ready so it starts the moment it is needed. */
export const prepare = (text: string, who: SpeakerId) => void load(id(who, text));

/** Speaks and returns how long the line lasts, or 0 when it has no recording. */
export function speak(text: string, who: SpeakerId, far = false): number {
  hush();
  const k = id(who, text);
  const at = IX[k];
  const c = sound.ctx;
  if (!at || !c || !uiNow().settings.voices || uiNow().settings.volume < 0.02) return 0;
  const me = ++turn;
  void load(k).then((b) => {
    if (!b || me !== turn) return;
    node = c.createBufferSource();
    node.buffer = b;
    meter ??= c.createAnalyser();
    meter.fftSize = 512;
    let out: AudioNode = node;
    if (far) {
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1500;
      f.Q.value = 0.7;
      out = node.connect(f);
    }
    out.connect(meter);
    meter.connect(sound.voiceBus!);
    node.start();
    node.onended = () => {
      if (me === turn) node = null;
    };
  });
  return at[2];
}
export function hush() {
  turn++;
  try {
    node?.stop();
  } catch {
    /* already over */
  }
  node = null;
  level = 0;
}
export const speaking = () => !!node;
/** How open the speaker's mouth should be right now. */
export function loudness() {
  if (!node || !meter) return (level *= 0.8);
  meter.getByteTimeDomainData(wave);
  let s = 0;
  for (let i = 0; i < wave.length; i += 2) s += (wave[i] - 128) ** 2;
  const v = Math.min(1, Math.sqrt(s / 256) / 26);
  level += (v - level) * 0.5;
  return level;
}
