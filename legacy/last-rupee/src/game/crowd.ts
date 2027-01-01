import * as THREE from 'three';
import type { Car } from './cars';
import type { Look } from './humans';
import { BLOCKS, DOCK_X, HZ, SOUTH, VX, WEST, groundY, type Block } from './layout';
import { Doll, Rig } from './motion';
import { buildStranger, meta, type Stranger } from './people';
import { clamp, damp, dampAngle, dist, lerp } from './util';

const D = '#1c1310';
/** Fourteen kinds of stranger, all real bodies, each drawn in one go. */
const LOOKS: Look[] = [
  { shape: 'f1', hair: 'long', hairColor: D, wear: [{ id: 'kurta', color: '#d8506a', puff: 14 }, { id: 'harem', color: '#f0e6d0', puff: 1 }, { id: 'flats', color: '#6b3a2a' }] },
  { shape: 'm1', hair: 'short', hairColor: D, wear: [{ id: 'shirtM', color: '#cfd8e6', color2: '#8c93a6' }, { id: 'derby' }] },
  { shape: 'f2', hair: 'straight', hairColor: D, wear: [{ id: 'jeansF', color: '#f4efe4', color2: '#b9c6e4' }, { id: 'sneak', color: '#e9e6df' }] },
  { shape: 'm2', hair: 'curl', hairColor: D, wear: [{ id: 'teeM', color: '#3c8f7c' }, { id: 'sneak', color: '#d9d2c4' }] },
  { shape: 'f4', hair: 'wavy', hairColor: '#3a1d12', wear: [{ id: 'knee', color: '#e0a030' }, { id: 'stiletto', color: '#2a2024' }] },
  { shape: 'koli', hair: 'swept', hairColor: '#a9a6a4', wear: [{ id: 'shirtM', color: '#f0e9d8', color2: '#9b9384' }, { id: 'derby' }] },
  { shape: 'f5', hair: 'bob', hairColor: D, wear: [{ id: 'halter', color: '#2f2f36' }, { id: 'shorts' }, { id: 'sneak', color: '#d8d4cc' }] },
  { shape: 'm1', hair: 'crop', hairColor: D, wear: [{ id: 'jacketM', color: '#7a5a3c', color2: '#7d8498' }, { id: 'derby' }] },
  { shape: 'f1', hair: 'braid', hairColor: D, wear: [{ id: 'kurta', color: '#e0b13a', puff: 14 }, { id: 'wool', color: '#f3efe6', puff: 0 }, { id: 'flats', color: '#8a5a3a' }] },
  { shape: 'guard', hair: 'swept', hairColor: '#4a4644', wear: [{ id: 'suitM', color: '#b8c0cf' }, { id: 'derby' }] },
  { shape: 'f3', hair: 'bun', hairColor: D, wear: [{ id: 'office' }, { id: 'flats', color: '#2a2320' }] },
  { shape: 'bunty', hair: 'short', hairColor: D, wear: [{ id: 'teeM', color: '#d9702c' }, { id: 'sneak', color: '#6b5a48' }] },
  { shape: 'f2', hair: 'long', hairColor: '#4a2a18', wear: [{ id: 'sweater', color: '#c9483f', puff: 9 }, { id: 'longskirt', color: '#5a6f9c', puff: 1 }, { id: 'flats', color: '#2a2320' }] },
  { shape: 'aaji', hair: 'bun', hairColor: '#8f8c8a', wear: [{ id: 'robe', color: '#4f9a8b' }, { id: 'flats', color: '#5a3d2c' }] },
];

type State = 'walk' | 'idle' | 'dodge' | 'down' | 'flee';

interface Ped {
  v: 0 | 1;
  mesh: THREE.SkinnedMesh;
  rig: Rig;
  doll: Doll | null;
  rise: number;
  skip: number;
  owed: number;
  x: number;
  y: number;
  z: number;
  h: number;
  b: Block | null;
  /** next corner index, and which way round the block */
  k: number;
  dir: 1 | -1;
  tx: number;
  tz: number;
  sp: number;
  phase: number;
  amp: number;
  st: State;
  t: number;
  vx: number;
  vy: number;
  vz: number;
  tip: number;
}

const INSET = 2.3;
const corner = (b: Block, k: number): [number, number] => {
  const j = ((k % 4) + 4) % 4;
  return [j === 0 || j === 3 ? b.x0 + INSET : b.x1 - INSET, j < 2 ? b.z0 + INSET : b.z1 - INSET];
};
const blockAt = (x: number, z: number) => BLOCKS.find((b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) ?? null;

const SPH = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.6);

/** Everyone without a name. */
export class Crowd {
  group = new THREE.Group();
  peds: Ped[] = [];
  /** how many are out today; slow machines get a quieter street */
  limit = 99;
  /** nobody needs drawing far behind a close-up */
  far = 105;
  private kinds: Stranger[] = [];
  private tick = 0;

  constructor(n: number, shadows: boolean) {
    this.limit = n;
    const at: Record<string, number> = {};
    meta().bones.forEach((b, i) => (at[b.n] = i));
    for (let i = 0; i < n; i++) {
      const k = i % LOOKS.length;
      const s = (this.kinds[k] ??= buildStranger(LOOKS[k]));
      const bones = meta().bones.map(() => new THREE.Bone());
      const mesh = new THREE.SkinnedMesh(s.geo, s.mat);
      meta().bones.forEach((b, q) => {
        if (b.p < 0) mesh.add(bones[q]);
        else bones[b.p].add(bones[q]);
        bones[q].position.copy(s.J[q]);
        if (b.p >= 0) bones[q].position.sub(s.J[b.p]);
      });
      mesh.updateMatrixWorld(true);
      mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
      mesh.boundingSphere = SPH;
      mesh.castShadow = shadows;
      mesh.scale.setScalar(0.97 + Math.random() * 0.06);
      this.group.add(mesh);
      this.peds.push({ v: s.fem ? 1 : 0, mesh, rig: new Rig(s.J, at, bones), doll: null, rise: 0, skip: i % 4, owed: 0, x: 1e5, y: 0, z: 1e5, h: 0, b: null, k: 0, dir: 1, tx: 0, tz: 0, sp: 1.3, phase: Math.random(), amp: 0, st: 'walk', t: 0, vx: 0, vy: 0, vz: 0, tip: 0 });
    }
  }

  /** Knocks one stranger flat. */
  floor(p: Ped, v: THREE.Vector3) {
    p.st = 'down';
    p.t = 3.4;
    p.mesh.updateMatrixWorld(true);
    p.doll = new Doll(p.rig.dollPoints().map((q) => q.applyMatrix4(p.mesh.matrixWorld)), v, 0.5);
  }
  nearest(x: number, z: number, r: number): Ped | null {
    let best: Ped | null = null;
    for (const p of this.peds) {
      const d = dist(p.x, p.z, x, z);
      if (p.st !== 'down' && d < r) (r = d), (best = p);
    }
    return best;
  }

  private spawn(p: Ped, px: number, pz: number, fx: number, fz: number, first: boolean) {
    const ok = (x: number, z: number) => {
      const d = dist(x, z, px, pz);
      if (d < (first ? 6 : 30) || d > 78) return false;
      return first || d > 50 || ((x - px) * fx + (z - pz) * fz) / d < 0.4;
    };
    p.st = 'walk';
    p.tip = p.t = 0;
    p.doll = null;
    p.sp = 1 + Math.random() * 0.8;
    if (pz > 330 && Math.random() < 0.5) {
      for (let k = 0; k < 8; k++) {
        const x = clamp(px + (Math.random() - 0.5) * 190, WEST, DOCK_X - 8);
        const z = SOUTH + 3.5 + Math.random() * 4;
        if (!ok(x, z)) continue;
        p.b = null;
        p.dir = Math.random() < 0.5 ? 1 : -1;
        p.x = x;
        p.z = p.tz = z;
        p.tx = p.dir > 0 ? DOCK_X - 8 : WEST;
        return;
      }
    }
    const near = BLOCKS.filter((b) => dist(clamp(px, b.x0, b.x1), clamp(pz, b.z0, b.z1), px, pz) < 60);
    for (let k = 0; k < 14 && near.length; k++) {
      const b = near[Math.floor(Math.random() * near.length)];
      const side = Math.floor(Math.random() * 4);
      const [ax, az] = corner(b, side);
      const [bx, bz] = corner(b, side + 1);
      const t = Math.random();
      const x = lerp(ax, bx, t);
      const z = lerp(az, bz, t);
      if (!ok(x, z)) continue;
      p.b = b;
      p.x = x;
      p.z = z;
      p.dir = Math.random() < 0.5 ? 1 : -1;
      p.k = p.dir > 0 ? side + 1 : side;
      [p.tx, p.tz] = corner(b, p.k);
      return;
    }
  }

  private turn(p: Ped) {
    const b = p.b;
    if (!b) {
      p.dir = p.dir > 0 ? -1 : 1;
      p.tx = p.dir > 0 ? DOCK_X - 8 : WEST;
      return;
    }
    const j = ((p.k % 4) + 4) % 4;
    if (Math.random() < 0.38) {
      const vertical = Math.random() < 0.5;
      let x = p.x;
      let z = p.z;
      if (vertical) z = j < 2 ? b.z0 - HZ[b.r0].w - INSET : b.z1 + HZ[b.r1 + 1].w + INSET;
      else x = j === 0 || j === 3 ? b.x0 - VX[b.c0].w - INSET : b.x1 + VX[b.c1 + 1].w + INSET;
      const n = blockAt(x, z);
      if (n) {
        p.b = n;
        p.tx = x;
        p.tz = z;
        // from the far kerb, head for the nearest corner along our way round
        let best = 0;
        let bd = 1e9;
        for (let q = 0; q < 4; q++) {
          const [cx, cz] = corner(n, q);
          const d = dist(cx, cz, x, z);
          if (d < bd) (bd = d), (best = q);
        }
        p.k = best;
        return;
      }
    }
    if (Math.random() < 0.18) {
      p.st = 'idle';
      p.t = 2 + Math.random() * 6;
    }
    p.k += p.dir;
    [p.tx, p.tz] = corner(b, p.k);
  }

  /** People near a loud noise get out of the way. */
  scare(x: number, z: number, r: number) {
    for (const p of this.peds) {
      if (p.st === 'down' || dist(p.x, p.z, x, z) > r) continue;
      p.st = 'flee';
      p.t = 2 + Math.random() * 2;
      const a = Math.atan2(p.x - x, p.z - z);
      p.vx = Math.sin(a) * 4.6;
      p.vz = Math.cos(a) * 4.6;
    }
  }

  /** Returns the number of people knocked over this frame by the given cars. */
  update(dt: number, px: number, pz: number, fx: number, fz: number, danger: Car[], first = false): { hits: Car[] } {
    const hits: Car[] = [];
    let out = 0;
    for (const p of this.peds) {
      if (++out > this.limit) {
        p.mesh.visible = false;
        p.x = p.z = 1e5;
        continue;
      }
      if (dist(p.x, p.z, px, pz) > 90) this.spawn(p, px, pz, fx, fz, first);
      if (p.st !== 'down') {
        for (const c of danger) {
          const v = c.speed;
          if (v < 3) continue;
          const dx = p.x - c.x;
          const dz = p.z - c.z;
          const d = Math.hypot(dx, dz);
          if (d > 13 || Math.abs(c.y - p.y) > 1.6) continue;
          const s = Math.sin(c.h);
          const k = Math.cos(c.h);
          const along = dx * s + dz * k;
          const lat = dx * k - dz * s;
          if (Math.abs(along) < c.spec.L / 2 + 0.3 && Math.abs(lat) < c.spec.W / 2 + 0.25) {
            p.vx = c.vx * 0.72 + k * Math.sign(lat) * 1.6;
            p.vz = c.vz * 0.72 - s * Math.sign(lat) * 1.6;
            this.floor(p, new THREE.Vector3(p.vx, 1.6 + Math.min(3.4, v * 0.1), p.vz));
            hits.push(c);
            break;
          }
          const ahead = c.vx * dx + c.vz * dz > 0;
          if (ahead && v > 5 && Math.abs(lat) < 2.6 && along < 4 + v * 0.5 && p.st !== 'dodge') {
            const q = lat >= 0 ? 1 : -1;
            p.st = 'dodge';
            p.t = 0.75;
            p.vx = k * q * 5.6;
            p.vz = -s * q * 5.6;
          }
        }
      }
      let want = 0;
      switch (p.st) {
        case 'walk': {
          const dx = p.tx - p.x;
          const dz = p.tz - p.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.4) this.turn(p);
          else {
            p.x += (dx / d) * p.sp * dt;
            p.z += (dz / d) * p.sp * dt;
            p.h = dampAngle(p.h, Math.atan2(dx, dz), 7, dt);
            want = p.sp;
          }
          break;
        }
        case 'idle':
          if ((p.t -= dt) <= 0) p.st = 'walk';
          break;
        case 'dodge':
        case 'flee':
          p.x += p.vx * dt;
          p.z += p.vz * dt;
          p.h = dampAngle(p.h, Math.atan2(p.vx, p.vz), 12, dt);
          want = 5;
          if ((p.t -= dt) <= 0) p.st = 'walk';
          break;
        case 'down':
          p.t -= dt;
          if (p.doll) {
            p.doll.step(dt, groundY);
            const m = p.doll.mid;
            p.x = m.x;
            p.z = m.z;
            if (p.t <= 0) {
              // up again, dusting themselves down
              const f = p.doll.p[0].clone().sub(m);
              p.rig.play('getup', 0);
              p.rig.fk();
              const c = p.rig.P[5].clone().sub(p.rig.P[0]);
              p.h = Math.atan2(f.x, f.z) - Math.atan2(c.x, c.z);
              p.doll = null;
              p.rise = 0;
            }
          } else if ((p.rise += dt / 2.2) >= 1) {
            p.st = 'flee';
            p.t = 3;
            const a = p.h + 0.4;
            p.vx = Math.sin(a) * 3.6;
            p.vz = Math.cos(a) * 3.6;
          }
          break;
      }
      const g = groundY(p.x, p.z);
      p.y = p.st === 'down' ? g : damp(p.y, g, 14, dt);
      this.draw(p, dt, want, dist(p.x, p.z, px, pz), first);
    }
    return { hits };
  }

  private draw(p: Ped, dt: number, want: number, d: number, first: boolean) {
    const m = p.mesh;
    m.visible = d < this.far;
    if (!m.visible) return;
    if (p.doll) {
      const c = p.doll.mid;
      m.rotation.set(0, 0, 0);
      m.position.set(c.x, c.y - p.rig.H * m.scale.x, c.z);
      p.rig.hip.set(0, 0, 0);
      p.rig.fromDoll(p.doll);
      p.rig.flush();
      return;
    }
    m.position.set(p.x, p.y, p.z);
    m.rotation.set(0, p.h, 0);
    // far people move their limbs less often; nobody can tell
    p.owed += dt;
    p.skip = (p.skip + 1) % (d > 60 ? 5 : d > 30 ? 3 : d > 14 ? 2 : 1);
    if (p.skip && !first) return;
    const q = p.owed;
    p.owed = 0;
    this.tick += q;
    const r = p.rig;
    r.hip.set(0, 0, 0);
    p.amp = damp(p.amp, want, 9, q);
    if (p.st === 'down') {
      r.play('getup', p.rise);
      r.flush();
      return;
    }
    const run = clamp((p.amp - 2.2) / 1.2, 0, 1);
    const walk = clamp(p.amp / 0.8, 0, 1);
    const nat = r.H * lerp(Rig.pace('walk'), Rig.pace('run'), run);
    p.phase += (q / lerp(Rig.secs('walk'), Rig.secs('run'), run)) * (p.amp / nat);
    if (walk < 1) r.play('idle', p.phase * 0.2 + p.sp * 7 + performance.now() * 0.00035);
    if (walk > 0) r.play('walk', p.phase, walk);
    if (run > 0) r.play('run', p.phase, run);
    const k = (1 - run) * (p.v ? 0.1 : 0.07);
    r.turn(14, 0, 0, -k * (1 - walk * 0.5), true);
    r.turn(18, 0, 0, k * (1 - walk * 0.5), true);
    if (p.v && walk > 0) {
      const w = Math.sin(p.phase * 6.283 + 0.6) * walk * (1 - run);
      r.turn(0, 0, w * 0.05, w * 0.075);
    }
    r.flush();
  }
}
