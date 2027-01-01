import * as THREE from 'three';
import { B, ARMS, Doll, Rig, UPPER } from './motion';
import { MORPHS, buildBody, type Body, type Look, type Morph, type Wear } from './people';
import type { GlowCat, Mood, PersonId, SpeakerId, StarId } from './story';
import { clamp, damp, wrapAngle } from './util';

export type { Look } from './people';
export type Pose = 'move' | 'air' | 'talk' | 'wave' | 'cross' | 'dance' | 'bhangra' | 'phone' | 'rail' | 'sit' | 'guard' | 'hip' | 'proud' | 'shy' | 'hold' | 'getup';

/* ---------- who wears what ---------- */

const jeans = (c: string, top: string): Wear => ({ id: 'jeansF', color: top, color2: c });
export const LOOKS: Record<SpeakerId, Look> = {
  veer: { shape: 'veer', iris: '#3b2214', hair: 'short', hairColor: '#15100e', wear: [{ id: 'shirtM', color: '#8ba39a', color2: '#c9ccd6' }, { id: 'sneak', color: '#cfcac0' }] },
  bunty: { shape: 'bunty', iris: '#4a2b17', hair: 'curl', hairColor: '#17110f', wear: [{ id: 'teeM', color: '#f0b429', color2: '#d8dbe6' }, { id: 'sneak', color: '#d9d2c4' }] },
  dada: { shape: 'dada', iris: '#33200f', hair: 'swept', hairColor: '#8d8b88', wear: [{ id: 'suitM', color: '#b99a78' }, { id: 'derby' }] },
  rohan: { shape: 'rohan', iris: '#4b3420', hair: 'swept', hairColor: '#120d0c', wear: [{ id: 'suitM', color: '#c9d3ea' }, { id: 'derby' }] },
  meher: { shape: 'meher', iris: '#5b3218', hair: 'braid', hairColor: '#1b1310', wear: [{ id: 'sweater', color: '#2f9c97', rough: 0.92, puff: 1 }, { id: 'kurta', color: '#2f9c97', rough: 0.92, puff: 15 }, { id: 'harem', color: '#efe3c8', rough: 0.9, puff: 1 }, { id: 'flats', color: '#a8743f' }], bangles: '#d9a441' },
  gauri: { shape: 'gauri', iris: '#3a2213', hair: 'pony', hairColor: '#120e0d', wear: [{ id: 'sweater', color: '#8e9299', rough: 0.95, puff: 11 }, { id: 'wool', color: '#4b5563', rough: 0.95, puff: 0 }, { id: 'sneak', color: '#e9e6df' }] },
  ananya: { shape: 'ananya', iris: '#3d2415', hair: 'bun', hairColor: '#1a1311', wear: [{ id: 'sweater', color: '#d9a53a', rough: 0.95, puff: 10 }, { id: 'longskirt', color: '#7d5aa8', rough: 0.9, puff: 1 }, { id: 'flats', color: '#5b3a2a' }] },
  roxy: { shape: 'roxy', iris: '#8a6a34', hair: 'straight', hairColor: '#4a1420', ink: 2, pin: true, wear: [{ id: 'halter', color: '#26262c', rough: 0.55 }, { id: 'shorts' }, { id: 'overknee', color: '#2a2a2e', rough: 0.5 }, { id: 'hoops', color: '#e8e8ee' }, { id: 'choker' }] },
  tanya: { shape: 'tanya', iris: '#3a2413', hair: 'bob', hairColor: '#17100e', wear: [{ id: 'midi', color: '#1fae84', rough: 0.52 }, { id: 'stiletto', color: '#d8b56a', rough: 0.3 }, { id: 'pearls', color: '#fff6ea' }, { id: 'drops', color: '#fff6ea' }], bangles: '#f0c063' },
  kiara: { shape: 'kiara', iris: '#7a4d24', hair: 'long', hairColor: '#5a321d', wear: [{ id: 'knee', color: '#e8417f', rough: 0.55 }, { id: 'stiletto', color: '#e9c9a8', rough: 0.3 }, { id: 'hoops', color: '#f0c063' }] },
  aaji: { shape: 'aaji', iris: '#3a2618', hair: 'bun', hairColor: '#a9a6a4', tall: 0.94, wear: [{ id: 'robe', color: '#c76a92', rough: 0.9 }, { id: 'flats', color: '#6b4a35' }], bangles: '#c9483f' },
  guard: { shape: 'guard', iris: '#3a2618', hair: 'swept', hairColor: '#9c9a98', wear: [{ id: 'bowtie', color: '#e58a92' }, { id: 'derby' }] },
  koli: { shape: 'koli', iris: '#3a2618', hair: 'crop', hairColor: '#d0cdc8', wear: [{ id: 'teeM', color: '#e7ddc6', color2: '#7fa3b5' }, { id: 'sneak', color: '#6b5a48' }] },
  riderm: { shape: 'm1', hair: 'short', hairColor: '#17110f', wear: [{ id: 'shirtM', color: '#d9d2c0', color2: '#9aa0ad' }, { id: 'derby' }] },
  riderf: { shape: 'f3', hair: 'bun', hairColor: '#1c1310', wear: [{ id: 'office' }, { id: 'flats', color: '#2a2320' }] },
  manm: { shape: 'm2', hair: 'curl', hairColor: '#17110f', wear: [{ id: 'teeM', color: '#c94f3d' }, { id: 'sneak' }] },
  manf: { shape: 'f1', hair: 'long', hairColor: '#1c1310', wear: [jeans('#c9d3e8', '#e9e2d2'), { id: 'flats', color: '#7a3b2a' }] },
  goon: { shape: 'm1', hair: 'crop', hairColor: '#0f0c0b', tall: 1.03, wear: [{ id: 'jacketM', color: '#33343a', color2: '#6b7180' }, { id: 'derby' }] },
};

/** What Veer buys changes what he looks like, everywhere. */
export function veerLook(outfit: string, cut: string, ink: boolean): Look {
  const wear: Record<string, Wear[]> = {
    worn: LOOKS.veer.wear,
    clean: [{ id: 'shirtM', color: '#f7f5ee', color2: '#6d7690' }, { id: 'derby' }],
    leather: [{ id: 'jacketM', color: '#2c2a2d', color2: '#59617a', rough: 0.42 }, { id: 'derby' }],
    suit: [{ id: 'suitM', color: '#7f94cf' }, { id: 'derby' }],
    ivory: [{ id: 'dinner', color: '#fff3dc' }, { id: 'derby' }],
  };
  return { ...LOOKS.veer, wear: wear[outfit] ?? wear.worn, hair: { messy: 'short', fade: 'crop', slick: 'swept' }[cut] ?? 'short', ink: ink ? 1 : 0 };
}

export type Glow = Record<GlowCat, number>;
/** How each of them looks after the choices you and she have made. */
export function starLook(id: StarId, g: Glow): Look {
  const L = LOOKS[id];
  const wear: Record<StarId, [Wear[], Wear[], Wear[]]> = {
    meher: [
      [{ id: 'tuck', color: '#f4efe4' }, { id: 'jeansF', color2: '#b9c6e4', color: '#f4efe4' }, { id: 'ankle', color: '#8a5a3a' }],
      [{ id: 'halter', color: '#f0682f', rough: 0.6 }, { id: 'shorts' }, { id: 'ankle', color: '#c99a6a' }],
      [{ id: 'gown', color: '#c8152f', rough: 0.5 }, { id: 'stiletto', color: '#e8c070', rough: 0.3 }, { id: 'drops', color: '#f0c063' }],
    ],
    gauri: [
      [{ id: 'jeansF', color: '#e6483c', color2: '#8c97b5' }, { id: 'sneak', color: '#f2f0ea' }],
      [{ id: 'sport', color: '#f2f0ea' }, { id: 'shorts' }, { id: 'sneak', color: '#f2f0ea' }],
      [{ id: 'sport', color: '#d81f2f', rough: 0.4 }, { id: 'shorts', color: '#e35a5a' }, { id: 'overknee', color: '#b81a28', rough: 0.4 }],
    ],
    ananya: [
      [{ id: 'jeansF', color: '#7650b8', color2: '#c9d3e8' }, { id: 'flats', color: '#2a2024' }],
      [{ id: 'halter', color: '#7a2fd0', rough: 0.55 }, { id: 'shorts' }, { id: 'ankle', color: '#26222a' }],
      [{ id: 'bodycon', color: '#8d3ff0', rough: 0.45 }, { id: 'overknee', color: '#1f1c24', rough: 0.35 }, { id: 'hoops', color: '#e8e8ee' }],
    ],
  };
  const hair: Record<StarId, [string, string, string, string]> = { meher: ['long', '#1b1310', 'wavy', '#4a2314'], gauri: ['straight', '#120e0d', 'bob', '#171018'], ananya: ['long', '#1a1311', 'straight', '#4a1a45'] };
  const w = g.outfit ? [...wear[id][g.outfit - 1]] : [...L.wear];
  if (g.pierce > 0 && !w.some((q) => q.id === 'hoops' || q.id === 'drops')) w.push({ id: 'hoops', color: '#f0c063' });
  if (g.pierce > 1) w.push({ id: 'septum', color: '#f0d090' }, { id: 'choker' });
  return { ...L, wear: w, hair: g.hair ? hair[id][g.hair * 2 - 2] : L.hair, hairColor: g.hair ? hair[id][g.hair * 2 - 1] : L.hairColor, face: g.makeup ? `face_${id}_${g.makeup}` : undefined, ink: g.ink as 0 | 1 | 2, pin: g.pierce > 0 };
}
export const VOICELESS: SpeakerId[] = ['riderm', 'riderf'];

/* ---------- living bodies ---------- */

const FACE: Record<Mood, Partial<Record<Morph, number>>> = {
  calm: { smile: 0.06 },
  smile: { smile: 0.55, squint: 0.18 },
  laugh: { smile: 0.85, open: 0.28, squint: 0.42, browUp: 0.2 },
  flirt: { smile: 0.42, squint: 0.3, browUp: 0.22 },
  sad: { sad: 0.42, innerUp: 0.75, squint: 0.1 },
  angry: { browDown: 0.8, squint: 0.3, press: 0.3 },
  cold: { browDown: 0.28, squint: 0.24, sad: 0.12 },
  shock: { browUp: 0.95, open: 0.16 },
  proud: { smile: 0.34, browUp: 0.2 },
};
const T = new THREE.Vector3();
const T2 = new THREE.Vector3();
const E = new THREE.Euler();
const K = new THREE.Quaternion();
const up = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export class Human {
  root: THREE.Group;
  body: Body;
  rig: Rig;
  /** world point the eyes are on */
  gaze: THREE.Vector3 | null = null;
  mood: Mood = 'calm';
  /** loudness of the voice coming out of this mouth, 0 to 1 */
  amp = 0;
  doll: Doll | null = null;
  private inf = new Float32Array(MORPHS.length);
  private was = Array.from({ length: 22 }, () => new THREE.Quaternion());
  private wasHip = new THREE.Vector3();
  private mix = 1;
  private mode: Pose = 'move';
  private stride = Math.random();
  private seed = Math.random() * 100;
  private blink = 1 + Math.random() * 3;
  private run = 0;
  private walk = 0;
  private hy = 0;
  private hx = 0;
  private lookY = 0;
  private lookX = 0;
  private swing: { name: 'punchL' | 'punchR'; t: number } | null = null;
  private rise = 0;
  private gesture = Math.random();

  constructor(public look: Look) {
    this.body = buildBody(look);
    this.root = this.body.root;
    this.rig = new Rig(this.body.J, this.body.at, this.body.bones);
    this.pose(0.016, 'move', 0, 0);
  }

  punch(k: number) {
    this.swing = { name: k % 2 ? 'punchR' : 'punchL', t: 0 };
  }
  get punching() {
    return this.swing ? this.swing.t / 0.62 : -1;
  }

  /** Lets go of the body. Velocity is in world space. */
  fall(vel: THREE.Vector3, spin = 0.5) {
    this.root.updateMatrixWorld(true);
    const pts = this.rig.dollPoints().map((p) => p.applyMatrix4(this.root.matrixWorld));
    this.doll = new Doll(pts, vel, spin);
  }
  /** Follows the loose body; returns where its hips are. */
  tumble(dt: number, ground: (x: number, z: number) => number, wall?: (p: THREE.Vector3) => void) {
    const d = this.doll!;
    d.step(dt, ground, wall);
    const m = d.mid;
    this.root.rotation.set(0, 0, 0);
    this.root.position.set(m.x, m.y - this.rig.H, m.z);
    this.rig.hip.set(0, 0, 0);
    this.rig.fromDoll(d);
    this.rig.curl = [0.35, 0.35];
    this.rig.flush();
    return m;
  }
  /** Starts getting up. Returns the heading the root should take. */
  getUp() {
    const d = this.doll;
    let h = this.root.rotation.y;
    if (d) {
      const f = d.p[0].clone().sub(d.mid);
      const hip = this.rig.hip.clone();
      const keep = this.rig.q.map((q) => q.clone());
      this.rig.hip.set(0, 0, 0);
      this.rig.play('getup', 0);
      this.rig.fk();
      const c = this.rig.P[B.head].clone().sub(this.rig.P[B.hips]);
      h = Math.atan2(f.x, f.z) - Math.atan2(c.x, c.z);
      // carry the lying pose across so the blend starts from what is on screen
      K.setFromAxisAngle(up(0, 1, 0), -h);
      keep.forEach((q, i) => this.was[i].copy(q).premultiply(K));
      this.wasHip.copy(hip).setY(d.mid.y - this.rig.H - 0.02);
      this.mix = 0;
      this.mode = 'getup';
      this.doll = null;
    }
    this.rise = 0;
    return h;
  }
  get up() {
    return this.rise >= 1;
  }

  pose(dt: number, mode: Pose, speed: number, t: number, look = 0) {
    const r = this.rig;
    const fem = this.body.fem;
    if (mode !== this.mode) {
      r.q.forEach((q, i) => this.was[i].copy(q));
      this.wasHip.copy(r.hip);
      this.mix = 0;
      this.mode = mode;
      if (mode === 'getup') this.rise = 0;
    }
    this.mix = Math.min(1, this.mix + dt / 0.3);
    const s = this.seed;
    r.hip.set(0, 0, 0);

    /* legs first: idle, walk and run share one stride */
    this.run = damp(this.run, THREE.MathUtils.smoothstep(speed, 2.3, 3.4), 9, dt);
    this.walk = damp(this.walk, THREE.MathUtils.smoothstep(speed, 0.12, 0.9), 11, dt);
    const natural = r.H * (Rig.pace('walk') * (1 - this.run) + Rig.pace('run') * this.run) * (this.root.scale.x || 1);
    const secs = Rig.secs('walk') * (1 - this.run) + Rig.secs('run') * this.run;
    this.stride += (dt / secs) * Math.pow(Math.max(0.25, speed / natural), speed > natural * 1.4 ? 0.72 : 1) * (speed > 0.1 ? 1 : 0);
    r.play('idle', (t + s) / Rig.secs('idle'));
    if (this.walk > 0.002) {
      r.play('walk', this.stride, this.walk);
      if (this.run > 0.002) r.play('run', this.stride + 0.02, this.walk * this.run);
      if (fem && this.run < 0.9) {
        // weight rolls through the hips
        const q = Math.sin(this.stride * Math.PI * 2 + 0.6) * this.walk * (1 - this.run);
        r.turn(B.hips, 0, q * 0.05, q * 0.085);
        r.turn(B.spine1, 0, -q * 0.04, -q * 0.05);
      }
    }
    if (fem && mode !== 'sit' && this.walk < 0.4) {
      const k = 1 - this.walk;
      r.turn(B.hips, 0, 0, 0.055 * k);
      r.turn(B.chest, 0, 0, -0.035 * k);
    }
    if (mode !== 'sit' && mode !== 'getup' && mode !== 'dance') {
      // bring the borrowed stance in: feet under the hips, arms by the sides
      const k = (1 - this.walk) * (fem ? 0.15 : 0.09);
      r.turn(B.lu, 0, 0, -k, true);
      r.turn(B.ru, 0, 0, k, true);
      const q = (1 - this.run) * 0.05;
      r.turn(B.la, 0, 0, -q, true);
      r.turn(B.ra, 0, 0, q, true);
    }
    const breath = Math.sin(t * 1.7 + s) * 0.012;
    r.turn(B.chest, -breath, 0, 0);
    let curl: [number, number] = [0.3, 0.3];

    const g = (this.gesture + (t * 0.94) / Rig.secs('talk1')) % 1;
    if (mode === 'talk') {
      const c = Math.floor(s) % 2 ? 'talk1' : 'talk2';
      r.play(c, g, 0.2, UPPER);
      r.play(c, g, 0.78, ARMS);
    }
    if (mode === 'dance') r.play('dance', (t + s * 0.1) / Rig.secs('dance'));
    if (mode === 'bhangra') r.play('bhangra', (t + s * 0.1) / Rig.secs('bhangra'));
    if (mode === 'getup') {
      this.rise = Math.min(1, this.rise + dt / (Rig.secs('getup') / 1.25));
      r.play('getup', this.rise);
    }
    if (mode === 'air') {
      r.turn(B.lu, -0.7, 0, 0, true);
      r.turn(B.ll, 1.1, 0, 0, true);
      r.turn(B.ru, -0.2, 0, 0, true);
      r.turn(B.rl, 0.8, 0, 0, true);
      r.turn(B.la, 0, 0, 0.5, true);
      r.turn(B.ra, 0, 0, -0.5, true);
    }
    if (mode === 'sit') {
      r.play('idle', 0);
      r.turn(B.lu, -1.38, 0.13, 0, true);
      r.turn(B.ru, -1.38, -0.13, 0, true);
      r.turn(B.ll, 1.25, 0, 0, true);
      r.turn(B.rl, 1.25, 0, 0, true);
      r.turn(B.spine, 0.06, 0, 0, true);
    }
    if (mode === 'rail') r.turn(B.spine, 0.24, 0, 0, true);
    if (mode === 'guard' || this.swing) {
      r.turn(B.spine, 0.1, -0.35, 0, true);
      r.turn(B.head, -0.05, 0.35, 0);
      r.turn(B.lu, -0.32, 0, 0, true);
      r.turn(B.ll, 0.5, 0, 0, true);
      r.turn(B.ru, 0.12, 0, 0, true);
      r.turn(B.rl, 0.28, 0, 0, true);
      r.hip.y -= 0.045 + Math.abs(Math.sin(t * 5 + s)) * 0.012;
      curl = [1.35, 1.35];
    }

    /* hands go to real places */
    r.fk();
    const P = r.P;
    const k = r.H / 0.95;
    const at = (b: number, x: number, y: number, z: number) => T.set(x * k, y * k, z * k).add(P[b]);
    if (mode === 'cross') {
      r.reach('la', at(B.chest, -0.1, -0.13, 0.17), up(0.9, -0.5, -0.1));
      r.reach('ra', at(B.chest, 0.11, -0.095, 0.205), up(-0.9, -0.5, -0.1));
      curl = [0.6, 0.6];
    } else if (mode === 'phone') {
      r.reach('ra', at(B.head, -0.1, 0.05, 0.055), up(-0.6, -0.7, 0.25));
      curl = [0.3, 0.9];
    } else if (mode === 'hip' || mode === 'proud') {
      r.reach('ra', at(B.hips, -0.17, 0.085, 0.035), up(-1, 0.05, -0.35));
      if (mode === 'proud') r.reach('la', at(B.hips, 0.17, 0.085, 0.035), up(1, 0.05, -0.35));
      else r.turn(B.hips, 0, 0, 0.05);
      curl = [mode === 'proud' ? 0.5 : 0.3, 0.5];
    } else if (mode === 'shy') {
      r.reach('la', at(B.hips, -0.035, 0.1, 0.17), up(0.7, -0.3, -0.4));
      r.reach('ra', at(B.hips, 0.035, 0.08, 0.185), up(-0.7, -0.3, -0.4));
      r.turn(B.head, 0.1, 0, 0);
      curl = [0.7, 0.7];
    } else if (mode === 'wave') {
      r.reach('ra', at(B.head, -0.3 + Math.sin(t * 7) * 0.07, 0.16, 0.14), up(-0.8, -0.7, 0));
      curl = [0.3, 0.1];
    } else if (mode === 'rail') {
      r.reach('la', at(B.hips, 0.24, 0.12, 0.46), up(0.8, -0.4, -0.3));
      r.reach('ra', at(B.hips, -0.24, 0.12, 0.46), up(-0.8, -0.4, -0.3));
      curl = [0.9, 0.9];
    } else if (mode === 'sit') {
      const q = look * 0.09;
      r.reach('la', at(B.hips, 0.25, 0.3 , 0.46 + q), up(0.8, -0.7, 0));
      r.reach('ra', at(B.hips, -0.25, 0.3, 0.46 - q), up(-0.8, -0.7, 0));
      curl = [1.2, 1.2];
    } else if (mode === 'guard') {
      r.reach('la', at(B.head, 0.09, -0.06, 0.3), up(0.5, -0.8, 0));
      r.reach('ra', at(B.head, -0.11, -0.05, 0.19), up(-0.5, -0.8, 0));
    } else if (mode === 'hold') {
      r.reach('ra', at(B.chest, -0.27, -0.1, 0.17), up(-0.6, -0.7, -0.2));
      curl = [0.3, 0.6];
    }
    if (this.swing) {
      const w = this.swing;
      w.t += dt;
      const q = w.t / 0.62;
      if (q >= 1) this.swing = null;
      else {
        const out = q < 0.32 ? THREE.MathUtils.smoothstep(q, 0.06, 0.32) : 1 - THREE.MathUtils.smoothstep(q, 0.42, 0.95);
        r.play(w.name, 0.12 + q * 0.7, Math.min(1, out * 1.3) * 0.6, UPPER);
        r.turn(B.spine1, 0, (w.name === 'punchR' ? 0.55 : -0.3) * out, 0, true);
        r.fk();
        const R = w.name === 'punchR';
        r.reach(R ? 'ra' : 'la', at(B.chest, R ? 0.03 : -0.02, 0.2, 0.2 + out * 0.46), up(R ? -0.6 : 0.6, -0.5, 0), 0.9);
        r.reach(R ? 'la' : 'ra', at(B.head, R ? 0.1 : -0.1, -0.06, 0.2), up(R ? 0.5 : -0.5, -0.8, 0), 0.9);
      }
    }

    /* the head finds what it is looking at */
    let ty = look;
    let tx = 0;
    if (mode === 'sit') ty = 0;
    if (this.gaze) {
      this.root.updateMatrixWorld();
      T2.copy(this.gaze);
      this.root.worldToLocal(T2).sub(P[B.head]).add(up(0, -0.07, 0));
      ty = clamp(Math.atan2(T2.x, T2.z), -1.15, 1.15);
      tx = clamp(-Math.atan2(T2.y, Math.hypot(T2.x, T2.z)), -0.5, 0.5);
    }
    this.lookY = damp(this.lookY, ty, 6, dt);
    this.lookX = damp(this.lookX, tx, 6, dt);
    if (mode !== 'getup') {
      const sway = Math.sin(t * 0.63 + s) * 0.04 + Math.sin(t * 1.37 + s * 2) * 0.022;
      r.turn(B.neck, this.lookX * 0.3, this.lookY * 0.35, 0);
      r.turn(B.head, this.lookX * 0.75 + Math.sin(t * 0.9 + s) * 0.018 + this.amp * 0.05, this.lookY * 0.78 + sway, Math.sin(t * 0.51 + s) * 0.03 + (this.mood === 'flirt' ? 0.09 : this.mood === 'sad' ? -0.05 : 0));
      if (this.mood === 'sad') r.turn(B.head, 0.1, 0, 0);
      if (this.mood === 'laugh') r.turn(B.head, -0.09 + Math.sin(t * 11) * 0.02, 0, 0);
    }
    if (this.mix < 1) {
      const m = 1 - THREE.MathUtils.smoothstep(this.mix, 0, 1);
      r.copyFrom(this.was, m);
      r.hip.lerp(this.wasHip, m);
    }
    r.curl[0] = damp(r.curl[0], curl[0], 12, dt);
    r.curl[1] = damp(r.curl[1], curl[1], 12, dt);
    r.flush();
  }

  /** Eyes, brows and mouth. */
  face(dt: number, speaking: boolean, t = this.seed) {
    const want: Partial<Record<Morph, number>> = { ...FACE[this.mood] };
    this.seed += dt * 0.0001;
    this.blink -= dt;
    let lid = 0;
    if (this.blink < 0.16) lid = Math.sin(Math.max(0, Math.min(1, (0.16 - this.blink) / 0.16)) * Math.PI);
    if (this.blink <= 0) this.blink = Math.random() < 0.15 ? 0.28 : 1.6 + Math.random() * 4;
    const a = speaking ? this.amp : 0;
    const w = performance.now() * 0.001 + t;
    if (a > 0.02) {
      const v = Math.sin(w * 13.1) * 0.5 + Math.sin(w * 7.7 + 1) * 0.5;
      want.open = (want.open ?? 0) * 0.4 + a * 0.62;
      want.wide = Math.max(0, v) * a * 0.55;
      want.pucker = Math.max(0, -v) * a * 0.7;
      want.browUp = (want.browUp ?? 0) + Math.max(0, Math.sin(w * 2.1)) * a * 0.35;
      want.smile = (want.smile ?? 0) * 0.75;
    }
    MORPHS.forEach((m, i) => {
      const x = m === 'blink' ? lid : (want[m] ?? 0);
      this.inf[i] = m === 'blink' ? x : damp(this.inf[i], x, m === 'open' || m === 'wide' || m === 'pucker' ? 24 : 7, dt);
    });
    const open = this.inf[1] > 0.03 || this.inf[5] > 0.05;
    for (const f of this.body.faces) {
      if (f.name === 'mouth') f.visible = open; // teeth behind closed lips cost as much as a leg
      for (let i = 0; i < this.inf.length; i++) f.morphTargetInfluences![i] = this.inf[i];
    }
    /* eyes lead, the head follows */
    let y = 0;
    let x = 0;
    if (this.gaze) {
      const h = this.body.bones[this.body.at.Head];
      h.updateWorldMatrix(true, false);
      T.copy(this.gaze);
      h.worldToLocal(T).sub(T2.set(0, 0.07, 0.08));
      y = clamp(Math.atan2(T.x, T.z), -0.55, 0.55);
      x = clamp(-Math.atan2(T.y, Math.hypot(T.x, T.z)), -0.35, 0.35);
    }
    const j = Math.floor(w * 1.6);
    this.hy = damp(this.hy, y + Math.sin(j * 12.9) * 0.028, 22, dt);
    this.hx = damp(this.hx, x + Math.sin(j * 7.3) * 0.018, 22, dt);
    for (const e of this.body.eyes) e.rotation.copy(E.set(this.hx, this.hy, 0, 'YXZ'));
  }

  headAt(out = new THREE.Vector3()) {
    const h = this.body.bones[this.body.at.Head];
    h.updateWorldMatrix(true, false);
    return out.set(0, 0.075, 0.07).applyMatrix4(h.matrixWorld);
  }
  facing(x: number, z: number) {
    return wrapAngle(Math.atan2(x - this.root.position.x, z - this.root.position.z) - this.root.rotation.y);
  }
  dispose() {
    this.root.removeFromParent();
    this.body.dispose();
  }
}
export const isPerson = (id: string): id is PersonId => ['meher', 'gauri', 'ananya', 'roxy', 'tanya', 'kiara'].includes(id);
export { ARMS };
