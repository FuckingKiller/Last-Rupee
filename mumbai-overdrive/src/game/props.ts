import * as THREE from 'three';
import { Model, rgb, type RGB } from './geo';
import { CURB, groundY } from './layout';
import { leafMat, propMat } from './shared';
import { Hash, TAU, mulberry } from './util';

/* ---------- geometry ---------- */

const IRON = '#2c3638';
const WOOD = '#8a6242';

function frond(m: Model, ang: number, len: number, lift: number, x0: number, y0: number, dark: string, light: string) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const n = 9;
  const at = (t: number, side: number) => {
    const d = len * (t - 0.14 * t * t);
    const w = (0.46 + 0.08*Math.cos(25*t)) * Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)) + 0.02;
    const y = y0 + lift * Math.sin(t * 2.1) - t * t * len * 0.46 - Math.abs(side) * w * 0.5;
    return [x0 + ca * d - sa * side * w, y, sa * d + ca * side * w];
  };
  const pos: number[] = [];
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    for (const s of [-1, 1]) pos.push(...at(t0, 0), ...at(t1, 0), ...at(t1, s), ...at(t0, 0), ...at(t1, s), ...at(t0, s));
  }
  m.tris(pos, dark, { top: light });
}

function palm(seed: number) {
  const r = mulberry(seed);
  const m = new Model();
  const H = 7.6;
  const n = 6;
  const bend = 1.1;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    m.cyl(0.25 - i * 0.02, 0.23 - i * 0.02, (H / n) * 1.06, i % 2 ? '#8d7355' : '#9c8262', bend * t * t, H * t, 0, {}, { rz: (-bend * 2 * t) / H }, 7);
  }
  m.ball(0.34, '#7a6a3c', bend, H, 0, {}, [1, 0.8, 1], 7);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + r() * 0.3;
    frond(m, a, 2.9 + r() * 0.8, i % 2 ? 1.5 : 0.75, bend, H + 0.1, '#3d6b2c', i % 3 ? '#7fae4a' : '#93b454');
  }
  for (let i = 0; i < 4; i++) m.ball(0.14, '#8b5a2b', bend + Math.cos(i * 1.6) * 0.3, H - 0.24, Math.sin(i * 1.6) * 0.3, {}, [1, 1, 1], 6);
  return m.build();
}

function blob(r: number, seed: number) {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 0.86 + 0.28 * Math.abs(Math.sin(x * 7.1 + seed) * Math.cos(z * 6.3 - seed) + Math.sin(y * 5.7 + seed * 2) * 0.4);
    p.setXYZ(i, x * k, y * k * 0.86, z * k);
  }
  return g;
}

function tree(seed: number, dark: string, light: string) {
  const r = mulberry(seed);
  const m = new Model();
  m.cyl(0.2, 0.13, 3.1, '#6b4a35', 0, 1.55, 0, {}, {}, 6);
  m.cyl(0.09, 0.06, 1.6, '#6b4a35', 0.45, 3, 0.1, {}, { rz: -0.7 }, 5);
  for(let branch=0;branch<6;branch++){
    const a=branch*TAU/6;
    m.cyl(.087,.043,1.23,'#725335',.43*Math.cos(a),2.88,.43*Math.sin(a),{},{rz:-.82,ry:-a},7)
  }
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r();
    const d = i === 0 ? 0 : 1.24;
    m.add(blob(i === 0 ? 1.7 : 1.02 + r() * 0.39, seed + i), i%2 ? dark : '#386034', { top: light }, { x: Math.cos(a) * d, y: i === 0 ? 4.7 : 3.7 + r() * 0.8, z: Math.sin(a) * d }, 1.1);
  }
  return m.build();
}

function lamp() {
  const m = new Model();
  m.cyl(0.17, 0.12, 0.6, IRON, 0, 0.3, 0);
  m.cyl(0.085, 0.06, 6.2, IRON, 0, 3.4, 0);
  m.box(0.07, 0.07, 1.9, IRON, 0, 6.45, 0.85);
  m.box(0.28, 0.13, 0.78, IRON, 0, 6.42, 1.8);
  m.box(0.21, 0.05, 0.62, '#ffd49a', 0, 6.34, 1.8, { e: 1 });
  return m.build();
}

function signal() {
  const m = new Model();
  m.cyl(0.13, 0.09, 5.6, IRON, 0, 2.8, 0);
  m.box(2.7, 0.09, 0.09, IRON, 1.35, 5.45, 0);
  m.box(0.36, 1.05, 0.24, '#17191b', 2.5, 5.2, 0);
  for (const [i, c] of ['#4a1512', '#4a3a12', '#123f22'].entries()) m.cyl(0.115, 0.115, 0.04, c, 2.5, 5.52 - i * 0.32, 0.13, {}, { rx: Math.PI / 2 }, 10);
  m.box(0.3, 0.4, 0.14, '#17191b', 0, 2.5, 0.14);
  return m.build();
}

function bench() {
  const m = new Model();
  for (let i = 0; i < 3; i++) m.box(1.8, 0.05, 0.13, WOOD, 0, 0.46, -0.16 + i * 0.16);
  for (let i = 0; i < 2; i++) m.box(1.8, 0.12, 0.04, WOOD, 0, 0.66 + i * 0.17, -0.28, {}, { rx: -0.15 });
  for (const x of [-0.75, 0.75]) m.box(0.07, 0.46, 0.44, IRON, x, 0.23, 0);
  return m.build();
}

function hydrant() {
  const m = new Model();
  m.cyl(0.16, 0.13, 0.55, '#c23b22', 0, 0.28, 0, { g: 0.5 }, {}, 8);
  m.ball(0.15, '#c23b22', 0, 0.58, 0, {}, [1, 0.8, 1], 8);
  m.cyl(0.07, 0.07, 0.44, '#e7d9b8', 0, 0.4, 0, {}, { rz: Math.PI / 2 }, 6);
  m.cyl(0.2, 0.2, 0.06, '#8e2a18', 0, 0.04, 0);
  return m.build();
}

function container() {
  const m = new Model();
  m.box(2.44, 2.5, 6.06, '#ffffff', 0, 1.27, 0, { p: 1 });
  for (let i = 0; i < 13; i++) {
    const z = -2.8 + i * 0.467;
    m.box(2.5, 2.2, 0.16, '#dedede', 0, 1.27, z, { p: 1 });
  }
  for (const s of [-1, 1]) m.box(0.06, 2.3, 0.08, '#bbbbbb', s * 0.35, 1.27, 3.06, { p: 1 });
  m.box(2.5, 0.12, 6.12, '#9a9a9a', 0, 0.08, 0, { p: 1 });
  m.box(2.5, 0.1, 6.12, '#c4c4c4', 0, 2.5, 0, { p: 1 });
  return m.build();
}

function umbrella() {
  const m = new Model();
  m.cyl(0.035, 0.03, 2.3, '#efe7d8', 0, 1.15, 0, {}, {}, 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const b = ((i + 1) / 8) * TAU;
    const R = 1.35;
    m.tris([0, 2.45, 0, Math.sin(a) * R, 1.98, Math.cos(a) * R, Math.sin(b) * R, 1.98, Math.cos(b) * R], '#ffffff', { p: i % 2 });
  }
  return m.build();
}

function boat() {
  const m = new Model();
  const hull = new THREE.CylinderGeometry(1.1, 0.6, 1.1, 10, 1);
  m.add(hull, '#f5f2ea', {}, { y: 0.35, s: [1, 1, 3.3] });
  m.box(1.3, 0.4, 2.2, '#c9a06a', 0, 1, -0.4);
  m.cyl(0.06, 0.05, 8, '#dddddd', 0, 4.8, 0.4, {}, {}, 5);
  m.tris([0, 8.6, 0.3, 0, 1.5, 0.3, 0, 1.5, -3.2], '#ffffff', { p: 1 });
  m.tris([0, 8, 0.5, 0, 1.5, 3.4, 0, 1.5, 0.5], '#ffffff');
  return m.build();
}

const small = (f: (m: Model) => void) => {
  const m = new Model();
  f(m);
  return m.build();
};

export type PropId =
  | 'lamp'
  | 'palm'
  | 'palm2'
  | 'tree'
  | 'tree2'
  | 'bush'
  | 'signal'
  | 'bench'
  | 'bin'
  | 'hydrant'
  | 'meter'
  | 'cone'
  | 'crate'
  | 'container'
  | 'umbrella'
  | 'lounger'
  | 'dumpster'
  | 'table'
  | 'pot'
  | 'boat'
  | 'tyres'
  | 'barrier'
  | 'news'
  | 'mast'
  | 'string';

interface Kind {
  make: () => THREE.BufferGeometry;
  /** metres at which it stops being drawn */
  view: number;
  leaf?: boolean;
  /** collision radius; absent means cars pass through */
  hit?: number;
  /** how much of the car's speed it eats, 0..1; light things fly, heavy ones topple */
  weight?: number;
  shadow?: boolean;
}

const KINDS: Record<PropId, Kind> = {
  lamp: { make: lamp, view: 330, hit: 0.22, weight: 0.14, shadow: true },
  palm: { make: () => palm(3), view: 480, leaf: true, hit: 0.32, weight: 0.3, shadow: true },
  palm2: { make: () => palm(8), view: 480, leaf: true, hit: 0.32, weight: 0.3, shadow: true },
  tree: { make: () => tree(4, '#2f5a2c', '#7da84a'), view: 420, leaf: true, hit: 0.3, weight: 0.34, shadow: true },
  tree2: { make: () => tree(9, '#4b6a2a', '#b3b04c'), view: 420, leaf: true, hit: 0.3, weight: 0.34, shadow: true },
  bush: {
    make: () =>
      small((m) => {
        m.add(blob(0.6, 2), '#33592b', { top: '#7fa04a' }, { y: 0.4 }, 1.1);
        m.add(blob(0.45, 5), '#33592b', { top: '#8aa850' }, { x: 0.5, y: 0.3, z: 0.2 }, 1.1);
      }),
    view: 170,
    leaf: true,
  },
  signal: { make: signal, view: 260, hit: 0.24, weight: 0.16, shadow: true },
  bench: { make: bench, view: 120, hit: 0.6, weight: 0.08, shadow: true },
  bin: {
    make: () =>
      small((m) => {
        m.cyl(0.24, 0.27, 0.8, '#2f5b46', 0, 0.4, 0, {}, {}, 10);
        m.cyl(0.29, 0.22, 0.12, '#1f3d30', 0, 0.86, 0, {}, {}, 10);
      }),
    view: 110,
    hit: 0.32,
    weight: 0.03,
    shadow: true,
  },
  hydrant: { make: hydrant, view: 110, hit: 0.26, weight: 0.05, shadow: true },
  meter: {
    make: () =>
      small((m) => {
        m.cyl(0.035, 0.035, 1.1, '#6d7577', 0, 0.55, 0, {}, {}, 6);
        m.box(0.17, 0.27, 0.13, '#39474c', 0, 1.22, 0);
        m.box(0.11, 0.08, 0.02, '#c9d6b0', 0, 1.27, 0.07);
      }),
    view: 90,
    hit: 0.16,
    weight: 0.02,
  },
  cone: {
    make: () =>
      small((m) => {
        m.cyl(0.17, 0.03, 0.62, '#f0641e', 0, 0.34, 0, {}, {}, 10);
        m.cyl(0.125, 0.09, 0.14, '#f4f0e6', 0, 0.38, 0, {}, {}, 10);
        m.box(0.42, 0.05, 0.42, '#d9540f', 0, 0.03, 0);
      }),
    view: 110,
    hit: 0.24,
    weight: 0.01,
    shadow: true,
  },
  crate: {
    make: () =>
      small((m) => {
        m.box(1, 1, 1, '#a9793f', 0, 0.5, 0);
        for (const s of [-1, 1]) {
          m.box(1.04, 0.12, 0.12, '#7d572b', 0, 0.06, s * 0.47);
          m.box(1.04, 0.12, 0.12, '#7d572b', 0, 0.94, s * 0.47);
          m.box(0.12, 1.02, 1.04, '#8c6231', s * 0.47, 0.5, 0);
        }
      }),
    view: 150,
    hit: 0.6,
    weight: 0.06,
    shadow: true,
  },
  container: { make: container, view: 420, shadow: true },
  umbrella: { make: umbrella, view: 230, leaf: true, hit: 0.3, weight: 0.03, shadow: true },
  lounger: {
    make: () =>
      small((m) => {
        m.box(0.62, 0.07, 1.25, '#f3efe4', 0, 0.32, 0.2);
        m.box(0.62, 0.07, 0.75, '#f3efe4', 0, 0.52, -0.66, {}, { rx: 0.6 });
        for (const x of [-0.26, 0.26]) for (const z of [-0.35, 0.7]) m.box(0.05, 0.3, 0.05, '#b98a57', x, 0.15, z);
      }),
    view: 130,
    hit: 0.55,
    weight: 0.03,
  },
  dumpster: {
    make: () =>
      small((m) => {
        m.box(1.9, 1.1, 1.1, '#2f6b52', 0, 0.68, 0);
        m.box(1.96, 0.08, 1.16, '#1c4031', 0, 1.26, 0);
        for (const x of [-0.6, 0, 0.6]) m.box(0.08, 1, 1.16, '#28594a', x, 0.68, 0);
      }),
    view: 130,
    hit: 0.9,
    weight: 0.2,
    shadow: true,
  },
  table: {
    make: () =>
      small((m) => {
        m.cyl(0.45, 0.45, 0.05, '#f2ead8', 0, 0.74, 0, {}, {}, 12);
        m.cyl(0.04, 0.04, 0.74, IRON, 0, 0.37, 0, {}, {}, 6);
        for (const a of [0.4, 2.5, 4.6]) {
          m.cyl(0.17, 0.17, 0.05, '#c5303a', Math.cos(a) * 0.8, 0.46, Math.sin(a) * 0.8, {}, {}, 8);
          m.cyl(0.03, 0.03, 0.46, IRON, Math.cos(a) * 0.8, 0.23, Math.sin(a) * 0.8, {}, {}, 5);
        }
      }),
    view: 120,
    hit: 0.7,
    weight: 0.04,
    shadow: true,
  },
  pot: {
    make: () =>
      small((m) => {
        m.box(1.5, 0.55, 0.7, '#b9b2a2', 0, 0.28, 0);
        m.add(blob(0.48, 3), '#3a6130', { top: '#86a552' }, { x: -0.3, y: 0.72 }, 1.1);
        m.add(blob(0.42, 7), '#3a6130', { top: '#b0665a' }, { x: 0.36, y: 0.68 }, 1.1);
      }),
    view: 140,
    hit: 0.6,
    weight: 0.22,
    leaf: true,
    shadow: true,
  },
  boat: { make: boat, view: 700, leaf: true },
  tyres: {
    make: () =>
      small((m) => {
        for (let i = 0; i < 4; i++) m.add(new THREE.TorusGeometry(0.27, 0.11, 6, 12), '#1d1e20', {}, { y: 0.12 + i * 0.21, x: (i % 2) * 0.05, rx: Math.PI / 2 });
      }),
    view: 120,
    hit: 0.42,
    weight: 0.05,
    shadow: true,
  },
  barrier: {
    make: () =>
      small((m) => {
        m.box(2, 0.28, 0.06, '#f4efe4', 0, 0.86, 0);
        for (let i = 0; i < 4; i++) m.box(0.24, 0.28, 0.07, '#e4572e', -0.75 + i * 0.5, 0.86, 0, {}, { rz: 0.5 });
        for (const x of [-0.8, 0.8]) m.box(0.07, 1, 0.5, '#d8a24a', x, 0.5, 0);
      }),
    view: 140,
    hit: 0.8,
    weight: 0.03,
    shadow: true,
  },
  news: {
    make: () =>
      small((m) => {
        m.box(0.5, 0.95, 0.42, '#ffffff', 0, 0.62, 0, { p: 1 });
        m.box(0.38, 0.4, 0.02, '#20282c', 0, 0.82, 0.22);
        m.box(0.3, 0.14, 0.3, IRON, 0, 0.08, 0);
      }),
    view: 100,
    hit: 0.32,
    weight: 0.03,
    shadow: true,
  },
  mast: {
    make: () =>
      small((m) => {
        m.cyl(0.24, 0.13, 15, '#59646a', 0, 7.5, 0, {}, {}, 7);
        m.box(2.4, 0.5, 0.3, '#3b4448', 0, 15, 0);
        for (const x of [-0.8, 0, 0.8]) m.box(0.62, 0.4, 0.06, '#ffe7bd', x, 15, 0.19, { e: 1 });
      }),
    view: 420,
    hit: 0.4,
    weight: 0.5,
    shadow: true,
  },
  string: {
    make: () =>
      small((m) => {
        m.cyl(0.05, 0.05, 4.2, IRON, 0, 2.1, 0, {}, {}, 5);
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          m.ball(0.075, ['#ffd27a', '#ff9d6b', '#fff0c4'][i % 3], 0, 4.15 - Math.sin(t * Math.PI) * 0.7, t * 7, { e: 1 }, [1, 1, 1], 5);
        }
      }),
    view: 260,
  },
};

/* ---------- streaming ---------- */

export interface Prop {
  id: PropId;
  k: Kind;
  x: number;
  y: number;
  z: number;
  rot: number;
  s: number;
  tint: RGB | null;
  slot: number;
  /** 0 standing, 1 moving, 2 lying down */
  state: 0 | 1 | 2;
  t: number;
  vx: number;
  vy: number;
  vz: number;
  ox: number;
  oy: number;
  oz: number;
  tip: number;
  m: THREE.Matrix4;
}

const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _a = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();

export class Props {
  group = new THREE.Group();
  hash = new Hash<Prop>(12);
  lamps: { x: number; z: number; y: number; p: Prop }[] = [];
  private lists = new Map<PropId, Prop[]>();
  private meshes = new Map<PropId, THREE.InstancedMesh>();
  private live: Prop[] = [];
  /** how many of each mesh sit inside the shadow box; the shadow pass draws only those */
  private close = new Map<THREE.InstancedMesh, number>();
  shadowRange = 90;

  put(id: PropId, x: number, z: number, o: { rot?: number; s?: number; y?: number; tint?: string; ghost?: boolean } = {}) {
    const k = KINDS[id];
    const p: Prop = {
      id,
      k,
      x,
      y: o.y ?? CURB,
      z,
      rot: o.rot ?? 0,
      s: o.s ?? 1,
      tint: o.tint ? rgb(o.tint) : null,
      slot: -1,
      state: 0,
      t: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      ox: 0,
      oy: 0,
      oz: 0,
      tip: 0,
      m: new THREE.Matrix4(),
    };
    this.pose(p);
    let l = this.lists.get(id);
    if (!l) this.lists.set(id, (l = []));
    l.push(p);
    if (k.hit && !o.ghost) this.hash.add(x - k.hit, z - k.hit, x + k.hit, z + k.hit, p);
    if (id === 'lamp') this.lamps.push({ x: x + Math.sin(p.rot) * 1.8 * p.s, z: z + Math.cos(p.rot) * 1.8 * p.s, y: p.y + 6.3 * p.s, p });
    return p;
  }

  private pose(p: Prop) {
    _q.setFromAxisAngle(UP, p.rot);
    if (p.tip) {
      _a.set(p.vz, 0, -p.vx);
      if (_a.lengthSq() < 1e-6) _a.set(1, 0, 0);
      _q.premultiply(_r.setFromAxisAngle(_a.normalize(), p.tip));
    }
    p.m.compose(_p.set(p.x + p.ox, p.y + p.oy, p.z + p.oz), _q, _s.setScalar(p.s));
  }

  finish(shadows: boolean) {
    for (const [id, list] of this.lists) {
      const k = KINDS[id];
      const mesh = new THREE.InstancedMesh(k.make(), k.leaf ? leafMat : propMat, list.length);
      mesh.frustumCulled = false;
      mesh.castShadow = shadows && !!k.shadow;
      mesh.receiveShadow = shadows && !k.leaf;
      mesh.count = 0;
      if (list.some((p) => p.tint)) mesh.setColorAt(0, _c.set('#fff'));
      if (mesh.castShadow) {
        let full = 0;
        mesh.onBeforeShadow = () => {
          full = mesh.count;
          mesh.count = this.close.get(mesh) ?? 0;
        };
        mesh.onAfterShadow = () => {
          mesh.count = full;
        };
      }
      this.meshes.set(id, mesh);
      this.group.add(mesh);
    }
  }

  /** Re-pick what is close enough to draw. */
  refresh(x: number, z: number, scale: number) {
    for (const [id, list] of this.lists) {
      const mesh = this.meshes.get(id)!;
      const r = KINDS[id].view * scale;
      const r2 = r * r;
      const s2 = this.shadowRange * this.shadowRange;
      let n = 0;
      // near ones first, so the shadow pass can stop early
      for (const pass of [0, 1]) {
        for (const p of list) {
          const dx = p.x - x;
          const dz = p.z - z;
          const d2 = dx * dx + dz * dz;
          if (pass === 0) {
            if (p.state === 2 && d2 > 130 * 130) this.reset(p);
            p.slot = -1;
          }
          if (d2 > r2 || d2 < s2 !== (pass === 0)) continue;
          p.slot = n;
          mesh.setMatrixAt(n, p.m);
          if (mesh.instanceColor) mesh.setColorAt(n, p.tint ? _c.setRGB(p.tint[0], p.tint[1], p.tint[2]) : _c.set('#fff'));
          n++;
        }
        if (pass === 0) this.close.set(mesh, n);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private reset(p: Prop) {
    p.state = 0;
    p.tip = p.ox = p.oy = p.oz = p.t = 0;
    this.pose(p);
  }

  knock(p: Prop, vx: number, vz: number) {
    if (p.state) return;
    p.state = 1;
    p.t = 0;
    const heavy = (p.k.weight ?? 0) > 0.1;
    p.vx = vx * (heavy ? 0.12 : 0.8);
    p.vz = vz * (heavy ? 0.12 : 0.8);
    p.vy = heavy ? 0 : 2.4 + Math.hypot(vx, vz) * 0.1;
    this.live.push(p);
  }

  update(dt: number) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.t += dt;
      const heavy = (p.k.weight ?? 0) > 0.1;
      if (heavy) {
        p.tip = Math.min(Math.PI / 2 - 0.05, p.tip + dt * (0.6 + p.t * 5.5));
        p.ox += p.vx * dt * Math.max(0, 1 - p.t);
        p.oz += p.vz * dt * Math.max(0, 1 - p.t);
      } else {
        p.ox += p.vx * dt;
        p.oz += p.vz * dt;
        p.oy += p.vy * dt;
        p.vy -= 16 * dt;
        const g = groundY(p.x + p.ox, p.z + p.oz) - p.y;
        if (p.oy < g + 0.1) {
          p.oy = Math.max(p.oy, g + 0.1);
          if (p.vy < 0) p.vy *= -0.32;
          p.vx *= 0.9;
          p.vz *= 0.9;
        }
        const sp = Math.hypot(p.vx, p.vz);
        if (sp > 0.4) p.tip += dt * Math.min(9, sp * 1.4);
      }
      this.pose(p);
      const mesh = this.meshes.get(p.id)!;
      if (p.slot >= 0) {
        mesh.setMatrixAt(p.slot, p.m);
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (p.t > 4) {
        p.state = 2;
        this.live.splice(i, 1);
      }
    }
  }
}
