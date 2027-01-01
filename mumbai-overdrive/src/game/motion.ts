import * as THREE from 'three';
import { clipData, meta } from './people';

/** Bones that carry motion; fingers follow their hand. */
const BN = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
const PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20];
const NEXT: Record<number, number> = { 7: 8, 8: 9, 11: 12, 12: 13, 14: 15, 15: 16, 18: 19, 19: 20 };
export const B = { hips: 0, spine: 1, spine1: 2, chest: 3, neck: 4, head: 5, lsh: 6, la: 7, lf: 8, lh: 9, rsh: 10, ra: 11, rf: 12, rh: 13, lu: 14, ll: 15, lt: 16, ru: 18, rl: 19, rt: 20 } as const;
export const UPPER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
export const ARMS = [6, 7, 8, 9, 10, 11, 12, 13];

const Q = THREE.Quaternion;
const V3 = THREE.Vector3;
const a4 = new Q();
const b4 = new Q();
const c4 = new Q();
const v1 = new V3();
const v2 = new V3();
const v3 = new V3();
const v4 = new V3();

/** Poses are kept as world rotations from the resting stance, so one motion fits every body. */
export class Rig {
  q = Array.from({ length: 22 }, () => new Q());
  hip = new V3();
  /** joints in character space, after fk() */
  P = Array.from({ length: 22 }, () => new V3());
  H: number;
  private off: THREE.Vector3[];
  private dir: THREE.Vector3[];
  private len: number[];
  private fix = new Map<string, THREE.Quaternion[]>();
  private id: number[];
  private fingers: { bone: THREE.Bone; hand: 0 | 1; axis: THREE.Vector3; k: number }[] = [];
  private inv = Array.from({ length: 22 }, () => new Q());
  curl: [number, number] = [0.28, 0.28];

  constructor(
    J: THREE.Vector3[],
    at: Record<string, number>,
    private bones: THREE.Bone[] | null,
  ) {
    this.id = BN.map((n) => at[n]);
    const j = this.id.map((i) => J[i]);
    this.H = j[0].y;
    this.off = j.map((p, i) => (PAR[i] < 0 ? p.clone() : p.clone().sub(j[PAR[i]])));
    this.dir = j.map((p, i) => (NEXT[i] ? j[NEXT[i]].clone().sub(p).normalize() : new V3(0, 1, 0)));
    this.len = j.map((p, i) => (NEXT[i] ? j[NEXT[i]].distanceTo(p) : 0));
    if (!bones) return;
    for (const [h, side] of [[0, 'Left'], [1, 'Right']] as const) {
      const hand = J[at[side + 'Hand']];
      const palm = J[at[side + 'HandIndex1']].clone().sub(hand).cross(J[at[side + 'HandPinky1']].clone().sub(hand)).multiplyScalar(h ? 1 : -1).normalize();
      for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'])
        for (const n of [1, 2, 3]) {
          const b = at[`${side}Hand${f}${n}`];
          const next = at[`${side}Hand${f}${Math.min(3, n + 1)}`];
          const prev = at[`${side}Hand${f}${Math.max(1, n - 1)}`];
          const d = (n < 3 ? J[next].clone().sub(J[b]) : J[b].clone().sub(J[prev])).normalize();
          this.fingers.push({ bone: bones[b], hand: h, axis: d.cross(palm).normalize(), k: f === 'Thumb' ? 0.35 : { Index: 0.8, Middle: 0.95, Ring: 1.05, Pinky: 1.12 }[f]! });
        }
    }
  }

  private fixes(key: string) {
    let f = this.fix.get(key);
    if (f) return f;
    const src = meta().anim.rest[key];
    f = BN.map((n, i) => {
      if (!NEXT[i] || !src[n]) return new Q();
      return new Q().setFromUnitVectors(this.dir[i], new V3(...src[n]).normalize());
    });
    f[9] = f[8].clone();
    f[13] = f[12].clone();
    this.fix.set(key, f);
    return f;
  }

  private frame(name: string, phase: number) {
    const c = meta().anim.clips[name];
    const n = c.f;
    const x = c.loop ? (((phase % 1) + 1) % 1) * n : Math.max(0, Math.min(0.9999, phase)) * (n - 1);
    const i = Math.floor(x);
    return { c, i, j: c.loop ? (i + 1) % n : Math.min(n - 1, i + 1), t: x - i, fx: this.fixes(c.rest) };
  }
  static secs(name: string) {
    const c = meta().anim.clips[name];
    return (c.loop ? c.f : c.f - 1) / meta().anim.fps;
  }
  static pace(name: string) {
    return meta().anim.clips[name].speed;
  }

  /** Lays a clip over the current pose. */
  play(name: string, phase: number, w = 1, which: number[] | null = null, sink = 1) {
    if (w < 0.002) return;
    const { c, i, j, t, fx } = this.frame(name, phase);
    const D = clipData();
    const o = c.o / 2;
    const read = (f: number, b: number, q: THREE.Quaternion) => {
      const k = o + (f * 22 + b) * 4;
      q.set(D[k], D[k + 1], D[k + 2], D[k + 3]).normalize();
    };
    for (let n = 0; n < (which ? which.length : 22); n++) {
      const b = which ? which[n] : n;
      read(i, b, a4);
      read(j, b, b4);
      a4.slerp(b4, t).multiply(fx[b]);
      if (w >= 0.998) this.q[b].copy(a4);
      else this.q[b].slerp(a4, w);
    }
    if (!which) {
      const p = o + c.f * 88;
      const y = ((D[p + i * 3 + 1] * (1 - t) + D[p + j * 3 + 1] * t) / 8192) * this.H * sink;
      this.hip.y += (y - this.hip.y) * w;
      this.hip.x += (((D[p + i * 3] * (1 - t) + D[p + j * 3] * t) / 8192) * this.H - this.hip.x) * w * (c.loop ? 0.6 : 1);
      if (!c.loop) this.hip.z += (((D[p + i * 3 + 2] * (1 - t) + D[p + j * 3 + 2] * t) / 8192) * this.H - this.hip.z) * w;
    }
  }
  /** Nods and shakes: only the movement of a clip, not its stance. */
  add(name: string, phase: number, w: number, which: number[]) {
    const { c, i } = this.frame(name, phase);
    const D = clipData();
    for (const b of which) {
      const k = c.o / 2 + (i * 22 + b) * 4;
      const z = c.o / 2 + b * 4;
      a4.set(D[k], D[k + 1], D[k + 2], D[k + 3]).normalize();
      b4.set(D[z], D[z + 1], D[z + 2], D[z + 3]).normalize().invert();
      a4.multiply(b4);
      c4.identity().slerp(a4, w);
      this.q[b].premultiply(c4);
    }
  }
  turn(b: number, x: number, y: number, z: number, down = false) {
    a4.setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
    this.q[b].premultiply(a4);
    if (down) for (let k = b + 1; k < 22; k++) if (this.under(k, b)) this.q[k].premultiply(a4);
  }
  private under(k: number, b: number) {
    for (let p = PAR[k]; p >= 0; p = PAR[p]) if (p === b) return true;
    return false;
  }

  fk() {
    for (let b = 0; b < 22; b++) {
      if (PAR[b] < 0) this.P[b].copy(this.off[b]).add(this.hip);
      else this.P[b].copy(this.off[b]).applyQuaternion(this.q[PAR[b]]).add(this.P[PAR[b]]);
    }
  }

  /** Two-bone reach. side 0 is the character's left. */
  reach(limb: 'la' | 'ra' | 'lu' | 'ru', target: THREE.Vector3, pole: THREE.Vector3, w = 1) {
    const up = B[limb];
    const lo = up + 1;
    const end = up + 2;
    const S = this.P[up];
    const [a, c] = [this.len[up], this.len[lo]];
    const n = v1.copy(target).sub(S);
    const d = Math.min(a + c - 0.004, Math.max(Math.abs(a - c) + 0.01, n.length()));
    n.normalize();
    const p = v2.copy(pole).addScaledVector(n, -pole.dot(n)).normalize();
    const cos = (a * a + d * d - c * c) / (2 * a * d);
    const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const e = v3.copy(n).multiplyScalar(cos).addScaledVector(p, sin);
    // upper
    v4.copy(this.dir[up]).applyQuaternion(this.q[up]);
    a4.setFromUnitVectors(v4, e);
    b4.copy(a4).multiply(this.q[up]);
    const elbow = e.clone().multiplyScalar(a).add(S);
    const f = n.multiplyScalar(d).add(S).sub(elbow).normalize();
    v4.copy(this.dir[lo]).applyQuaternion(this.q[lo]);
    a4.setFromUnitVectors(v4, f);
    c4.copy(a4).multiply(this.q[lo]);
    a4.multiply(this.q[end]);
    this.q[up].slerp(b4, w);
    this.q[lo].slerp(c4, w);
    this.q[end].slerp(a4, w);
  }

  flush() {
    if (!this.bones) return;
    for (let b = 0; b < 22; b++) {
      this.inv[b].copy(this.q[b]).invert();
      const o = this.bones[this.id[b]];
      if (PAR[b] < 0) {
        o.quaternion.copy(this.q[b]);
        o.position.copy(this.off[0]).add(this.hip);
      } else o.quaternion.copy(this.inv[PAR[b]]).multiply(this.q[b]);
    }
    for (const f of this.fingers) f.bone.quaternion.setFromAxisAngle(f.axis, this.curl[f.hand] * f.k);
  }
  copyFrom(o: THREE.Quaternion[], w: number) {
    for (let b = 0; b < 22; b++) this.q[b].slerp(o[b], w);
  }

  /** Reads a tumbling body back into the skeleton. Root must have no rotation. */
  fromDoll(d: Doll) {
    const p = d.p;
    const up = v1.copy(p[1]).add(p[2]).sub(p[7]).sub(p[8]).normalize();
    const x = v2.copy(p[1]).sub(p[2]).normalize().add(v3.copy(p[7]).sub(p[8]).normalize());
    x.addScaledVector(up, -x.dot(up)).normalize();
    const z = v3.crossVectors(x, up);
    const T = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z));
    for (let b = 0; b < 22; b++) this.q[b].copy(T);
    const hd = p[0].clone().sub(p[1].clone().add(p[2]).multiplyScalar(0.5)).normalize();
    a4.setFromUnitVectors(new V3(0, 1, 0).applyQuaternion(T), hd);
    b4.identity().slerp(a4, 0.7);
    this.q[4].premultiply(b4);
    this.q[5].premultiply(b4);
    for (const [bone, i, j] of [[7, 1, 3], [8, 3, 5], [11, 2, 4], [12, 4, 6], [14, 7, 9], [15, 9, 11], [18, 8, 10], [19, 10, 12]]) {
      const dir = p[j].clone().sub(p[i]).normalize();
      a4.setFromUnitVectors(v4.copy(this.dir[bone]).applyQuaternion(T), dir);
      this.q[bone].copy(a4).multiply(T);
      const e = bone + 1;
      if (e === 9 || e === 13 || e === 16 || e === 20) this.q[e].copy(this.q[bone]);
      if (e === 16 || e === 20) this.q[e + 1].copy(this.q[bone]);
    }
  }
  /** Rest joints a tumbling body starts from. */
  dollPoints() {
    this.fk();
    const P = this.P;
    return [P[5].clone().add(new V3(0, 0.12, 0).applyQuaternion(this.q[5])), P[7], P[11], P[8], P[12], P[9], P[13], P[14], P[18], P[15], P[19], P[16], P[20]].map((v) => v.clone());
  }
}

/** A body with nobody steering it: 13 points, held apart by bones, pulled down by gravity. */
export class Doll {
  p: THREE.Vector3[];
  private o: THREE.Vector3[];
  private links: [number, number, number, number][] = [];
  still = 0;
  constructor(pts: THREE.Vector3[], vel: THREE.Vector3, spin: number, dt = 1 / 60) {
    this.p = pts;
    const mid = pts[7].clone().add(pts[8]).multiplyScalar(0.5);
    this.o = pts.map((p) => {
      const lift = p.y - mid.y;
      return p.clone().sub(vel.clone().multiplyScalar(dt * (0.85 + lift * spin + Math.random() * 0.12)));
    });
    const L = (a: number, b: number, k = 1, min = 0) => this.links.push([a, b, pts[a].distanceTo(pts[b]) * (min || 1), min ? -k : k]);
    L(1, 2), L(7, 8), L(1, 7), L(2, 8), L(1, 8), L(2, 7), L(0, 1), L(0, 2), L(0, 7, 0.25), L(0, 8, 0.25);
    L(1, 3), L(3, 5), L(2, 4), L(4, 6), L(7, 9), L(9, 11), L(8, 10), L(10, 12);
    // limbs cannot fold flat, legs cannot cross through each other
    for (const [a, b, m] of [[1, 5, 0.42], [2, 6, 0.42], [7, 11, 0.5], [8, 12, 0.5], [9, 10, 0.75], [11, 12, 0.6], [0, 7, 0.86], [0, 8, 0.86]]) L(a, b, 1, m);
  }
  step(dt: number, ground: (x: number, z: number) => number, wall?: (p: THREE.Vector3) => void) {
    const n = Math.max(1, Math.round(dt * 120));
    const h = dt / n;
    let moved = 0;
    for (let s = 0; s < n; s++) {
      for (let i = 0; i < this.p.length; i++) {
        const p = this.p[i];
        const o = this.o[i];
        const vx = (p.x - o.x) * 0.996;
        const vy = (p.y - o.y) * 0.996;
        const vz = (p.z - o.z) * 0.996;
        o.copy(p);
        p.x += vx;
        p.y += vy - 11.5 * h * h;
        p.z += vz;
        moved += Math.abs(vx) + Math.abs(vy) + Math.abs(vz);
      }
      for (let k = 0; k < 7; k++) {
        for (const [a, b, l, w] of this.links) {
          const A = this.p[a];
          const C = this.p[b];
          v1.copy(C).sub(A);
          const d = v1.length() || 1e-5;
          if (w < 0 && d > l) continue;
          v1.multiplyScalar(((d - l) / d) * 0.5 * Math.abs(w));
          A.add(v1);
          C.sub(v1);
        }
        for (let i = 0; i < this.p.length; i++) {
          const p = this.p[i];
          const g = ground(p.x, p.z) + (i === 0 ? 0.1 : i < 3 || i === 7 || i === 8 ? 0.11 : 0.055);
          if (p.y < g) {
            p.y = g;
            const o = this.o[i];
            o.x += (p.x - o.x) * 0.09;
            o.z += (p.z - o.z) * 0.09;
          }
          wall?.(p);
        }
      }
    }
    this.still = moved / n / this.p.length < 0.0012 ? this.still + dt : 0;
  }
  get mid() {
    return this.p[7].clone().add(this.p[8]).multiplyScalar(0.5);
  }
}
