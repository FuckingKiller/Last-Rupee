import * as THREE from 'three';
import { Geo, Model, S, rgb, shade, type RGB } from './geo';
import {
  BEACH_Z,
  BLOCKS,
  CURB,
  DOCK_X,
  DOCK_Z,
  DX,
  DZ,
  EAST,
  HZ,
  NORTH,
  PIER,
  PLACES,
  RAMPS,
  SIDEWALK,
  SOUTH,
  VX,
  WATER_Y,
  WEST,
  addPost,
  addSolid,
  nodes,
  parkOffset,
  rampBase,
  streets,
  type Block,
  type Dir,
  type GNode,
  type Place,
} from './layout';
import { Props } from './props';
import { facadeMat, groundMat, propMat } from './shared';
import { waterMat } from './sky';
import {
  ADS,
  adAtlas,
  crossingTexture,
  hillLetters,
  pavingTexture,
  plainAsphalt,
  planks,
  roadTexture,
  signAtlas,
  wavePaving,
  type UV4,
} from './textures';
import { Hash, TAU, dist, lerp, mulberry, pick } from './util';

const WHITE: RGB = [1, 1, 1];
const FLATS = ['#d6ad87', '#c78a6d', '#a4b29a', '#dccba6', '#b99f97', '#cda64f', '#8ba7ab', '#cf9a86'];
const SHOPS = ['#e07a4b', '#e9b44c', '#3f8f8b', '#d65a5a', '#f0d9a8', '#5b84b1', '#e8a5a0', '#86b07a', '#f3ead6'];
const BRICK = ['#a8553c', '#94473a', '#c49a78', '#d9cdb8', '#8a5c4b', '#b08a6a', '#b9674c'];
const STONE = ['#c3c4c0', '#a9b0b4', '#d6ccba', '#8e989f', '#b8a894', '#dcd6ca'];
const GLASS = ['#3f6a86', '#357078', '#4d6484', '#6e6254', '#40566a', '#7f949c', '#5b7a70'];
const DECO = ['#f6d3c8', '#f8e6ba', '#c1e5da', '#f3b8a9', '#cfe2f2', '#fcebe2', '#f5c9b0'];
const TRIM = ['#e86f5b', '#2f9e97', '#f2b632', '#3b6fb5', '#d4537e'];
const VILLA = ['#f4ede1', '#e8dac5', '#fff9f0', '#e2e7e4', '#f3dfd0'];
const SHED = ['#7f9095', '#a8654a', '#8f927c', '#617a86', '#b5a78f', '#8b6f5a'];
const AWN = ['#c5303a', '#1f7a5c', '#26547c', '#e0912f', '#3a3a3a'];
const MARKET = Array.from({ length: 20 }, (_, i) => `m${i + 1}`);

interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface Spot {
  x: number;
  z: number;
  h: number;
  k: number;
}

export interface Signal {
  node: GNode;
  /** 0 north-south traffic, 1 east-west */
  axis: 0 | 1;
  x: number;
  y: number;
  z: number;
}

/** Hidden silver dollars; most sit in alleys and corners nobody drives past. */
export const LUCKY: [number, number][] = [
  [-128, 588], [-500, 428], [290, 426], [524, 424], [505, 372], [312, -441.5], [-128, -322], [22, -186],
  [408, 100], [-264, -270], [-386, -210], [-475, -25], [-204, 163], [92, 73], [185, -118], [279, -300],
  [-296, 73], [-10, 253], [377, -210], [185, 163], [472, -385], [-475, 253], [92, 345], [-534, -180],
];

export class City {
  readonly group = new THREE.Group();
  readonly props = new Props();
  readonly spots = new Hash<Spot>(24);
  readonly signals: Signal[] = [];
  readonly bulbs: THREE.InstancedMesh;
  readonly wheel = new THREE.Group();
  readonly cabins: THREE.InstancedMesh;
  private chunks = new Map<number, Geo>();
  private sg = new Geo();
  private ag = new Geo();
  private walk = new Geo();
  private r = mulberry(88123);
  private uv: Record<string, UV4>;
  private adUv: UV4[];
  private signMat: THREE.MeshLambertMaterial;
  private adMat: THREE.MeshLambertMaterial;
  private beacons: number[][] = [];

  constructor(images: Record<string, HTMLImageElement>, shadows: boolean) {
    const atlas = signAtlas();
    this.uv = atlas.uv;
    const ads = adAtlas(images);
    this.adUv = ads.uv;
    const lit = (t: THREE.Texture) => new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: 0 });
    this.signMat = lit(atlas.tex);
    this.adMat = lit(ads.tex);

    this.roads();
    for (const b of BLOCKS) this.block(b);
    for (const p of Object.values(PLACES)) this.place(p);
    this.outskirts(shadows);
    this.pier();
    this.furniture();
    this.parkingSpots();

    const add = (g: Geo, m: THREE.Material, recv = true) => {
      if (g.empty) return;
      const mesh = new THREE.Mesh(g.build(), m);
      mesh.receiveShadow = shadows && recv;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      return mesh;
    };
    for (const g of this.chunks.values()) {
      const m = add(g, facadeMat);
      if (m) m.castShadow = shadows;
    }
    add(this.walk, groundMat(pavingTexture(), 0.75));
    add(this.sg, this.signMat, false);
    add(this.ag, this.adMat, false);

    this.props.finish(shadows);
    this.group.add(this.props.group);

    this.bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.15, 0), new THREE.MeshBasicMaterial(), Math.max(1, this.signals.length));
    this.bulbs.frustumCulled = false;
    this.bulbs.setColorAt(0, new THREE.Color('#fff'));
    this.group.add(this.bulbs);

    this.cabins = this.ferris();
    this.beaconLights();
  }

  setNight(n: number) {
    this.signMat.emissiveIntensity = n * 0.95;
    this.adMat.emissiveIntensity = n * 0.7;
  }

  /* ---------- helpers ---------- */

  private g(x: number, z: number): Geo {
    const k = Math.floor((x + 1200) / 175) * 100 + Math.floor((z + 1200) / 175);
    let g = this.chunks.get(k);
    if (!g) this.chunks.set(k, (g = new Geo()));
    return g;
  }

  private seed = () => Math.floor(this.r() * 997) / 7;

  private wall(x: number, y: number, z: number, w: number, h: number, dir: Dir, uv: UV4, geo: Geo, vert = false) {
    const nx = DX[dir];
    const nz = DZ[dir];
    const rx = nz;
    const rz = -nx;
    const p = (s: number, t: number) => [x + (rx * s * w) / 2, y + (t * h) / 2, z + (rz * s * w) / 2];
    const k = geo.p.length / 3;
    geo.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), nx, 0, nz, WHITE, uv[0], uv[1], uv[2], uv[3]);
    if (vert) {
      const u = geo.u;
      const o = k * 2;
      [uv[2], uv[1], uv[2], uv[3], uv[0], uv[3], uv[0], uv[1]].forEach((v, i) => (u[o + i] = v));
    }
  }

  private sign(id: string, x: number, y: number, z: number, w: number, dir: Dir, vert = false) {
    const h = w / 4;
    const g = this.g(x, z);
    const t = 0.18;
    const c = '#22262a';
    const [a, b] = vert ? [h, w] : [w, h];
    const hw = DX[dir] ? t : a / 2 + 0.08;
    const hd = DX[dir] ? a / 2 + 0.08 : t;
    g.box(x - hw, y - b / 2 - 0.08, z - hd, x + hw, y + b / 2 + 0.08, z + hd, c);
    const off = t + 0.015;
    this.wall(x + DX[dir] * off, y, z + DZ[dir] * off, a, b, dir, this.uv[id], this.sg, vert);
    if (vert) this.wall(x - DX[dir] * off, y, z - DZ[dir] * off, a, b, ((dir + 2) % 4) as Dir, this.uv[id], this.sg, vert);
  }

  private billboard(x: number, y: number, z: number, dir: Dir, k: number, w = 13, legs = 3) {
    const h = w / 2;
    const g = this.g(x, z);
    const c = '#33393c';
    const hw = DX[dir] ? 0.2 : w / 2 + 0.2;
    const hd = DX[dir] ? w / 2 + 0.2 : 0.2;
    g.box(x - hw, y + legs - 0.2, z - hd, x + hw, y + legs + h + 0.2, z + hd, c);
    for (const s of [-0.32, 0.32]) {
      const px = x + (DX[dir] ? 0 : s * w);
      const pz = z + (DX[dir] ? s * w : 0);
      g.box(px - 0.18, y, pz - 0.18, px + 0.18, y + legs, pz + 0.18, c);
    }
    const uv = this.adUv[k % ADS.length];
    this.wall(x + DX[dir] * 0.22, y + legs + h / 2, z + DZ[dir] * 0.22, w, h, dir, uv, this.ag);
    this.wall(x - DX[dir] * 0.22, y + legs + h / 2, z - DZ[dir] * 0.22, w, h, ((dir + 2) % 4) as Dir, this.adUv[(k + 3) % ADS.length], this.ag);
  }

  private awning(x: number, z: number, y: number, w: number, dir: Dir, color: string, depth = 1.5) {
    const g = this.g(x, z);
    const n = Math.max(3, Math.round(w / 1.1));
    const nx = DX[dir];
    const nz = DZ[dir];
    const rx = nz;
    const rz = -nx;
    for (let i = 0; i < n; i++) {
      const s0 = (i / n - 0.5) * w;
      const s1 = ((i + 1) / n - 0.5) * w;
      const c = i % 2 ? rgb('#f7f0e2') : rgb(color);
      const P = (s: number, d: number, yy: number) => [x + rx * s + nx * d, yy, z + rz * s + nz * d];
      const [a, b, cc, d] = [P(s0, depth, y), P(s1, depth, y), P(s1, 0, y + 0.8), P(s0, 0, y + 0.8)];
      g.quad(a, b, cc, d, nx * 0.4, 0.9, nz * 0.4, c);
      g.quad(d, cc, b, a, -nx * 0.4, -0.9, -nz * 0.4, shade(c, 0.6));
      g.quad(P(s0, depth, y - 0.25), P(s1, depth, y - 0.25), b, a, nx, 0, nz, c);
    }
  }

  private roofStuff(x0: number, z0: number, x1: number, z1: number, y: number, tank = 0.25) {
    const r = this.r;
    const g = this.g((x0 + x1) / 2, (z0 + z1) / 2);
    const w = x1 - x0;
    const d = z1 - z0;
    if (w < 6 || d < 6) return;
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const x = lerp(x0 + 2, x1 - 2, r());
      const z = lerp(z0 + 2, z1 - 2, r());
      const s = 0.8 + r() * 0.7;
      g.box(x - s, y, z - s * 0.8, x + s, y + 1 + r() * 0.6, z + s * 0.8, '#aeb2b0', 0, 0, 1, 1, '#6d7271');
    }
    const sx = lerp(x0 + 2.4, x1 - 2.4, r());
    const sz = lerp(z0 + 2.4, z1 - 2.4, r());
    if (r() < tank) {
      for (const [a, b] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) g.box(sx + a - 0.08, y, sz + b - 0.08, sx + a + 0.08, y + 1.8, sz + b + 0.08, '#4b4640');
      g.cyl(sx, sz, y + 1.8, y + 4.3, 1.35, 1.35, '#8a6a4c', 9);
      g.cyl(sx, sz, y + 4.3, y + 5.3, 1.5, 0.02, '#5d5148', 9);
    } else g.box(sx - 1.3, y, sz - 1.3, sx + 1.3, y + 2.5, sz + 1.3, '#b9b0a2');
  }

  private parapet(x0: number, z0: number, x1: number, z1: number, y: number, color: string | RGB, h = 0.7, t = 0.3) {
    const g = this.g((x0 + x1) / 2, (z0 + z1) / 2);
    g.box(x0, y, z0, x1, y + h, z0 + t, color);
    g.box(x0, y, z1 - t, x1, y + h, z1, color);
    g.box(x0, y, z0 + t, x0 + t, y + h, z1 - t, color);
    g.box(x1 - t, y, z0 + t, x1, y + h, z1 - t, color);
  }

  private pad(b: Rect, color: string, inset = SIDEWALK) {
    this.g((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2).flat(b.x0 + inset, b.z0 + inset, b.x1 - inset, b.z1 - inset, CURB + 0.03, color);
  }

  /* ---------- roads ---------- */

  private roads() {
    const main = [new Geo(), new Geo()];
    const cross = [new Geo(), new Geo()];
    const inter = new Geo();
    const CW = 5;
    for (const e of streets) {
      const k = e.w > 14 ? 1 : 0;
      const half = e.w / 2;
      const dx = DX[e.dir];
      const dz = DZ[e.dir];
      const P = (s: number, u: number) => [e.a.x + dx * s - dz * u, 0, e.a.z + dz * s + dx * u];
      const a = e.ha + CW;
      const b = e.len - e.hb - CW;
      main[k].quad(P(a, -half), P(a, half), P(b, half), P(b, -half), 0, 1, 0, WHITE, 0, 0, 1, (b - a) / e.w);
      cross[k].quad(P(e.ha, -half), P(e.ha, half), P(a, half), P(a, -half), 0, 1, 0, WHITE, 1, 0, 0, 1);
      const z = e.len - e.hb;
      cross[k].quad(P(z, half), P(z, -half), P(b, -half), P(b, half), 0, 1, 0, WHITE, 1, 0, 0, 1);
      if (k) {
        const g = this.g(...(P((a + b) / 2, 0).filter((_, i) => i !== 1) as [number, number]));
        const [p, q] = [P(a + 1.5, -0.55), P(b - 1.5, 0.55)];
        const [x0, x1, z0, z1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[2], q[2]), Math.max(p[2], q[2])];
        g.box(x0, 0, z0, x1, 0.17, z1, '#c9c2b4', 0, 0, 1, 1, '#6d8a4a');
        for (let s = a + 7; s < b - 5; s += 13) {
          const [x, , zz] = P(s, 0);
          this.props.put(this.r() < 0.5 ? 'palm' : 'palm2', x, zz, { y: 0.15, rot: this.r() * TAU, s: 0.9 + this.r() * 0.35 });
        }
      }
    }
    for (const n of nodes) {
      const hw = VX[n.i].w / 2;
      const hh = HZ[n.j].w / 2;
      inter.flat(n.x - hw, n.z - hh, n.x + hw, n.z + hh, 0, WHITE, 1 / 9);
    }
    const put = (g: Geo, m: THREE.Material) => {
      const mesh = new THREE.Mesh(g.build(), m);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    };
    put(main[0], groundMat(roadTexture(false), 0.9));
    put(main[1], groundMat(roadTexture(true), 0.9));
    put(cross[0], groundMat(crossingTexture(false), 0.9));
    put(cross[1], groundMat(crossingTexture(true), 0.9));
    put(inter, groundMat(plainAsphalt(), 0.9));

    for (const n of nodes) {
      if (!n.lit) continue;
      for (let d = 0; d < 4; d++) {
        // traffic arriving at this node travels in direction d, so there must be a leg behind it
        if (!n.out[(d + 2) % 4]) continue;
        const v = d % 2 === 0;
        const road = (v ? VX[n.i].w : HZ[n.j].w) / 2;
        const far = (v ? HZ[n.j].w : VX[n.i].w) / 2;
        const rx = -DZ[d];
        const rz = DX[d];
        const x = n.x + DX[d] * (far + 1.3) - rx * (road + 1.1);
        const z = n.z + DZ[d] * (far + 1.3) - rz * (road + 1.1);
        this.props.put('signal', x, z, { rot: Math.atan2(-DX[d], -DZ[d]), s: 1.0001 });
        this.signals.push({
          node: n,
          axis: v ? 0 : 1,
          x: x + rx * 2.5 - DX[d] * 0.17,
          y: CURB + 5.52,
          z: z + rz * 2.5 - DZ[d] * 0.17,
        });
      }
    }
  }

  /* ---------- blocks ---------- */

  private placeRect(p: Place): Rect | null {
    if (!p.w) return null;
    const [c, r] = p.block;
    const x0 = VX[c].p + VX[c].w / 2 + SIDEWALK;
    const x1 = VX[c + 1].p - VX[c + 1].w / 2 - SIDEWALK;
    const z0 = HZ[r].p + HZ[r].w / 2 + SIDEWALK;
    const z1 = HZ[r + 1].p - HZ[r + 1].w / 2 - SIDEWALK;
    if (p.side === 0) return { x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0, z1: z0 + p.d };
    if (p.side === 2) return { x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: z1 - p.d, z1 };
    if (p.side === 1) return { x0: x1 - p.d, x1, z0: p.z - p.w / 2, z1: p.z + p.w / 2 };
    return { x0, x1: x0 + p.d, z0: p.z - p.w / 2, z1: p.z + p.w / 2 };
  }

  private taken: Rect[] = [];

  private trim(l: Rect): Rect | null {
    let q: Rect | null = { ...l };
    for (const t of this.taken) {
      if (!q) return null;
      if (q.x1 <= t.x0 || q.x0 >= t.x1 || q.z1 <= t.z0 || q.z0 >= t.z1) continue;
      const opts: Rect[] = [
        { ...q, x1: t.x0 },
        { ...q, x0: t.x1 },
        { ...q, z1: t.z0 },
        { ...q, z0: t.z1 },
      ].filter((o) => o.x1 - o.x0 > 8 && o.z1 - o.z0 > 8);
      opts.sort((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0));
      q = opts[0] ?? null;
    }
    return q;
  }

  /** Two rows of lots, one facing each long street, with an alley between. */
  private lots(b: Block, wmin: number, wmax: number, gap: number, fn: (l: Rect, dir: Dir) => void) {
    const r = this.r;
    const [x0, x1, z0, z1] = [b.x0 + SIDEWALK, b.x1 - SIDEWALK, b.z0 + SIDEWALK, b.z1 - SIDEWALK];
    const mid = (z0 + z1) / 2;
    for (const row of [0, 1]) {
      let x = x0;
      while (x < x1 - 4) {
        let w = lerp(wmin, wmax, r());
        if (x1 - (x + w) < wmin) w = x1 - x;
        const l = this.trim(row ? { x0: x, x1: x + w, z0: mid + gap / 2, z1 } : { x0: x, x1: x + w, z0, z1: mid - gap / 2 });
        if (l) fn(l, row ? 2 : 0);
        x += w;
      }
    }
  }

  private block(b: Block) {
    const tint: Record<string, string> = { H: '#f3d9c6', F: '#cfc6b6', M: '#e6d3b4', D: '#c9ced2', O: '#cfd1cf', V: '#efe6d6', W: '#b7b6b0', C: '#dcd8cd', P: '#e2d8c2', Y: '#aeb0ac' };
    this.walk.flat(b.x0, b.z0, b.x1, b.z1, CURB, tint[b.kind] ?? '#d3cfc6', 0.25);
    const g = this.g((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    const c = rgb('#bdb7ab');
    g.quad([b.x0, 0, b.z1], [b.x1, 0, b.z1], [b.x1, CURB, b.z1], [b.x0, CURB, b.z1], 0, 0, 1, c);
    g.quad([b.x1, 0, b.z0], [b.x0, 0, b.z0], [b.x0, CURB, b.z0], [b.x1, CURB, b.z0], 0, 0, -1, c);
    g.quad([b.x1, 0, b.z1], [b.x1, 0, b.z0], [b.x1, CURB, b.z0], [b.x1, CURB, b.z1], 1, 0, 0, c);
    g.quad([b.x0, 0, b.z0], [b.x0, 0, b.z1], [b.x0, CURB, b.z1], [b.x0, CURB, b.z0], -1, 0, 0, c);

    this.taken = [];
    for (const p of Object.values(PLACES)) {
      if (p.block[0] !== b.c0 || p.block[1] !== b.r0) continue;
      const q = this.placeRect(p);
      if (q) this.taken.push({ x0: q.x0 - 1.5, z0: q.z0 - 6, x1: q.x1 + 1.5, z1: q.z1 + 6 });
    }

    switch (b.kind) {
      case 'F':
        this.pad(b, '#8d9a5e');
        this.lots(b, 15, 22, 26, (l, d) => this.flat(l, d));
        this.yardTrees(b, 5, 'tree2');
        break;
      case 'M':
        this.pad(b, '#a89c88');
        this.lots(b, 11, 17, 3.4, (l, d) => this.shopHouse(l, d));
        break;
      case 'R':
        this.pad(b, '#9a9484');
        this.lots(b, 18, 27, 4, (l, d) => this.apartments(l, d));
        break;
      case 'O':
        this.pad(b, '#a5a49d');
        this.lots(b, 27, 44, 4.5, (l, d) => this.office(l, d));
        break;
      case 'D':
        this.pad(b, '#a9acad');
        this.lots(b, 38, 50, 5, (l, d) => (Math.min(l.x1 - l.x0, l.z1 - l.z0) < 24 ? this.office(l, d) : this.tower(l)));
        break;
      case 'H':
        this.pad(b, '#d9c5a7');
        this.lots(b, 21, 32, 8, (l, d) => this.hotel(l, d));
        break;
      case 'V':
        this.pad(b, '#6f9a4a');
        this.lots(b, 32, 42, 2, (l, d) => this.villa(l, d));
        break;
      case 'W':
        this.pad(b, '#8f8e88');
        this.lots(b, 30, 45, 8, (l, d) => this.shed(l, d));
        break;
      case 'C':
        this.pad(b, '#b9b39f');
        this.lots(b, 34, 48, 10, (l, d) => this.civic(l, d));
        break;
      case 'L':
        this.lot(b);
        break;
      case 'X':
        this.site(b);
        break;
      case 'P':
        this.park(b);
        break;
      case 'Y':
        this.yard(b);
        break;
    }
  }

  private yardTrees(b: Block, n: number, id: 'tree' | 'tree2') {
    for (let i = 0; i < n; i++) {
      const x = lerp(b.x0 + 14, b.x1 - 14, this.r());
      const z = (b.z0 + b.z1) / 2 + (this.r() - 0.5) * 16;
      if (this.taken.some((t) => x > t.x0 && x < t.x1 && z > t.z0 && z < t.z1)) continue;
      this.props.put(id, x, z, { rot: this.r() * TAU, s: 0.8 + this.r() * 0.5 });
    }
  }

  private flat(l: Rect, dir: Dir) {
    const r = this.r;
    const x0 = l.x0 + 1 + r();
    const x1 = l.x1 - 1 - r();
    const [z0, z1] = [l.z0, l.z1];
    const g = this.g((x0 + x1) / 2, (z0 + z1) / 2);
    const col = pick(FLATS, r());
    const seed = this.seed();
    const store = r() < 0.28;
    const fl = 1 + Math.floor(r() * 2.6);
    let y = CURB;
    const cx = (x0 + x1) / 2;
    const fz = dir === 2 ? z1 : z0;
    if (store) {
      g.box(x0, y, z0, x1, y + 3.9, z1, shade(pick(SHOPS, r()), 0.85), S.shop, seed, 4, 3.9);
      this.awning(cx, fz, 2.9, (x1 - x0) * 0.8, dir, pick(AWN, r()));
      this.sign(pick(MARKET, r()), cx, 4.75, fz + DZ[dir] * 0.2, Math.min(7.5, (x1 - x0) * 0.6), dir);
      y += 3.9;
    }
    const h = y + fl * 3.1;
    g.box(x0, y, z0, x1, h, z1, col, S.home, seed, 3, 3.1);
    if (r() < 0.45 && !store) g.hip(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, h, 2.6, pick(['#8f4a35', '#6f5a4e', '#7b7f7c'], r()));
    else {
      this.parapet(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, h, shade(col, 0.82), 0.6);
      this.roofStuff(x0, z0, x1, z1, h, 0.12);
    }
    if (!store) {
      const dx = cx + (r() - 0.5) * 4;
      g.box(dx - 0.6, CURB, fz - 0.12, dx + 0.6, 2.5, fz + 0.12, pick(TRIM, r()));
      g.box(dx - 1, CURB, fz + DZ[dir] * 0.6 - 0.6, dx + 1, 0.4, fz + DZ[dir] * 0.6 + 0.6, '#b3aca0');
      g.slab(dx, 2.75, fz + DZ[dir] * 0.55, 2.2, 0.12, 1.1, shade(col, 0.7));
    }
    // window units
    for (let i = 0; i < 3; i++) {
      const x = lerp(x0 + 1.5, x1 - 1.5, r());
      const yy = (store ? 4.6 : 1.2) + Math.floor(r() * fl) * 3.1;
      g.box(x - 0.4, yy, fz - 0.3, x + 0.4, yy + 0.5, fz + 0.3, '#c9c9c2');
    }
    addSolid(x0, z0, x1, z1, h + 0.6);
  }

  private shopHouse(l: Rect, dir: Dir) {
    const r = this.r;
    const { x0, z0, x1, z1 } = l;
    const g = this.g((x0 + x1) / 2, (z0 + z1) / 2);
    const col = pick(SHOPS, r());
    const seed = this.seed();
    const y1 = 4.2;
    const H = y1 + (1 + Math.floor(r() * 3)) * 3.3;
    g.box(x0, CURB, z0, x1, y1, z1, shade(pick(SHOPS, r()), 0.7), S.shop, seed, 4.2, 4.2);
    g.box(x0 - 0.18, y1 - 0.12, z0 - 0.18, x1 + 0.18, y1 + 0.22, z1 + 0.18, '#f0e7d6');
    g.box(x0, y1, z0, x1, H, z1, col, S.home, seed, 2.8, 3.3);
    g.box(x0 - 0.25, H, z0 - 0.25, x1 + 0.25, H + 0.55, z1 + 0.25, shade(col, 0.72), 0, 0, 1, 1, '#a49c8e');
    this.roofStuff(x0, z0, x1, z1, H + 0.55, 0.2);
    const cx = (x0 + x1) / 2;
    const fz = dir === 2 ? z1 : z0;
    this.awning(cx, fz, 2.9, (x1 - x0) * 0.84, dir, pick(AWN, r()));
    this.sign(pick(MARKET, r()), cx, y1 + 1.05, fz + DZ[dir] * 0.24, Math.min(8, (x1 - x0) * 0.62), dir);
    // balconies
    if (r() < 0.6)
      for (let y = y1 + 3.3; y < H - 1; y += 3.3) {
        g.slab(cx, y, fz + DZ[dir] * 0.55, (x1 - x0) * 0.5, 0.14, 1.1, '#e9dfcc');
        g.box(cx - (x1 - x0) * 0.25, y + 0.14, fz + DZ[dir] * 1.08 - 0.03, cx + (x1 - x0) * 0.25, y + 0.95, fz + DZ[dir] * 1.08 + 0.03, '#2d3739');
      }
    addSolid(x0, z0, x1, z1, H);
  }

  private apartments(l: Rect, dir: Dir) {
    const r = this.r;
    const [x0, z0, x1, z1] = [l.x0 + 0.6, l.z0, l.x1 - 0.6, l.z1];
    const g = this.g((x0 + x1) / 2, (z0 + z1) / 2);
    const col = pick(BRICK, r());
    const seed = this.seed();
    const store = r() < 0.5;
    const cx = (x0 + x1) / 2;
    const fz = dir === 2 ? z1 : z0;
    const y1 = store ? 4.4 : CURB + 1;
    const H = y1 + (3 + Math.floor(r() * 5)) * 3.2;
    g.box(x0 - 0.08, CURB, z0 - 0.08, x1 + 0.08, y1, z1 + 0.08, shade(col, 0.62), store ? S.shop : 0, seed, 4.4, 4.4);
    g.box(x0, y1, z0, x1, H, z1, col, S.home, seed, 2.9, 3.2);
    g.box(x0 - 0.35, H, z0 - 0.35, x1 + 0.35, H + 0.4, z1 + 0.35, '#e6dcc8', 0, 0, 1, 1, '#8b857a');
    this.parapet(x0, z0, x1, z1, H + 0.4, shade(col, 0.85), 0.8, 0.4);
    this.roofStuff(x0, z0, x1, z1, H + 0.4, 0.6);
    if (store) {
      this.awning(cx, fz, 3, (x1 - x0) * 0.7, dir, pick(AWN, r()));
      this.sign(pick(MARKET, r()), cx, 5.1, fz + DZ[dir] * 0.24, 6.5, dir);
    } else {
      g.box(cx - 1, CURB, fz - 0.2, cx + 1, 3.2, fz + 0.2, '#3a2c26');
      g.slab(cx, 3.2, fz + DZ[dir] * 0.8, 3, 0.18, 1.7, pick(AWN, r()));
    }
    // fire escape
    if (r() < 0.55) {
      const fx = lerp(x0 + 3, x1 - 3, r());
      for (let y = y1 + 3.2; y < H - 1; y += 3.2) {
        g.slab(fx, y, fz + DZ[dir] * 0.55, 3, 0.08, 1.1, '#23292b');
        g.box(fx - 1.5, y + 0.08, fz + DZ[dir] * 1.08 - 0.02, fx + 1.5, y + 0.9, fz + DZ[dir] * 1.08 + 0.02, '#2b3234');
      }
    }
    addSolid(x0, z0, x1, z1, H);
  }

  private office(l: Rect, dir: Dir) {
    const r = this.r;
    const [x0, z0, x1, z1] = [l.x0 + 1, l.z0 + 0.5, l.x1 - 1, l.z1 - 0.5];
    const g = this.g((x0 + x1) / 2, (z0 + z1) / 2);
    const seed = this.seed();
    const glass = r() < 0.4;
    const col = glass ? pick(GLASS, r()) : pick(STONE, r());
    const H = 5 + (5 + Math.floor(r() * 7)) * 3.6;
    g.box(x0 + 0.6, CURB, z0 + 0.6, x1 - 0.6, 5, z1 - 0.6, shade(col, 0.6), S.shop, seed, 4.6, 5);
    g.box(x0, 5, z0, x1, H, z1, col, glass ? S.glass : S.ribbon, seed, glass ? 2 : 3.4, 3.6);
    if (!glass) for (const x of [x0, x1]) for (const z of [z0, z1]) g.box(x - 0.5, CURB, z - 0.5, x + 0.5, H + 0.6, z + 0.5, shade(col, 0.9));
    this.parapet(x0, z0, x1, z1, H, shade(col, 0.8), 1, 0.4);
    if (x1 - x0 > 14 && z1 - z0 > 14) g.box(x0 + 5, H, z0 + 5, x1 - 5, H + 3.4, z1 - 5, '#8f9493', S.shed, seed, 5, 9);
    this.roofStuff(x0, z0, x1, z1, H, 0.1);
    const fz = dir === 2 ? z1 : z0;
    if (r() < 0.6) this.sign(pick(['o1', 'o2', 'o3', 'm14', 'm13'], r()), (x0 + x1) / 2, H - 2, fz + DZ[dir] * 0.25, Math.min(11, (x1 - x0) * 0.8), dir);
    if (r() < 0.22) this.billboard((x0 + x1) / 2, H, (z0 + z1) / 2, dir, Math.floor(r() * 8), 15, 4);
    addSolid(x0, z0, x1, z1, H);
  }

  private tower(l: Rect) {
    const r = this.r;
    const [x0, z0, x1, z1] = [l.x0 + 1, l.z0 + 1, l.x1 - 1, l.z1 - 1];
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const g = this.g(cx, cz);
    const seed = this.seed();
    const near = Math.max(0, 1 - dist(cx, cz, 95, 5) / 260);
    const style = r() < 0.68 ? S.glass : S.ribbon;
    const col = style === S.glass ? pick(GLASS, r()) : pick(STONE, r());
    const pod = 5 + (1 + Math.floor(r() * 3)) * 4;
    g.box(x0, CURB, z0, x1, 5, z1, shade(col, 0.55), S.shop, seed, 4.8, 5);
    g.box(x0, 5, z0, x1, pod, z1, pick(STONE, r()), S.ribbon, seed + 3, 3.4, 4);
    this.parapet(x0, z0, x1, z1, pod, '#c8c4b8', 1, 0.3);
    const floors = Math.round(9 + near * 18 + r() * 9);
    const i1 = 3 + r() * 3;
    const H1 = pod + floors * 3.8;
    const a = { x0: x0 + i1, z0: z0 + i1, x1: x1 - i1, z1: z1 - i1 };
    g.box(a.x0, pod, a.z0, a.x1, H1, a.z1, col, style, seed, style === S.glass ? 2 : 3.2, 3.8);
    if (style === S.ribbon || r() < 0.5) {
      const c = style === S.glass ? shade(col, 1.5) : shade(col, 1.08);
      for (const x of [a.x0, a.x1]) for (const z of [a.z0, a.z1]) g.box(x - 0.45, pod, z - 0.45, x + 0.45, H1 + 1.2, z + 0.45, c);
    }
    let top = H1;
    if (r() < 0.55) {
      const i2 = 2.5 + r() * 3;
      top = H1 + (4 + Math.floor(r() * 7)) * 3.8;
      g.box(a.x0 + i2, H1, a.z0 + i2, a.x1 - i2, top, a.z1 - i2, col, style, seed + 9, style === S.glass ? 2 : 3.2, 3.8);
      a.x0 += i2;
      a.z0 += i2;
      a.x1 -= i2;
      a.z1 -= i2;
    }
    g.box(a.x0 + 2.5, top, a.z0 + 2.5, a.x1 - 2.5, top + 3.6, a.z1 - 2.5, '#6a7174', S.shed, seed, 6, 9);
    if (r() < 0.4) g.box(a.x0 - 0.1, top - 0.7, a.z0 - 0.1, a.x1 + 0.1, top, a.z1 + 0.1, pick(['#ffd9a0', '#9fe8ff', '#ffb0a0'], r()), S.neon);
    if (r() < 0.6) {
      const mh = 8 + r() * 16;
      g.cyl(cx, cz, top + 3.6, top + 3.6 + mh, 0.35, 0.08, '#7c8488', 5);
      this.beacons.push([cx, top + 3.8 + mh, cz]);
    } else this.beacons.push([a.x0 + 3, top + 4, a.z0 + 3]);
    addSolid(x0, z0, x1, z1, pod);
    addSolid(x0 + i1, z0 + i1, x1 - i1, z1 - i1, H1, pod);
  }

  private hotel(l: Rect, dir: Dir) {
    const r = this.r;
    const [x0, z0, x1, z1] = [l.x0 + 1.4, l.z0, l.x1 - 1.4, l.z1];
    const g = this.g((x0 + x1) / 2, (z0 + z1) / 2);
    const col = pick(DECO, r());
    const trim = pick(TRIM, r());
    const seed = this.seed();
    const fl = 3 + Math.floor(r() * 5);
    const H = 4.4 + fl * 3.4;
    const cx = (x0 + x1) / 2;
    const fz = dir === 2 ? z1 : z0;
    const s = DZ[dir];
    g.box(x0, CURB, z0, x1, 4.4, z1, shade(col, 0.9), S.shop, seed, 4.4, 4.4);
    g.box(x0, 4.4, z0, x1, H, z1, col, S.deco, seed, 3.4, 3.4);
    // eyebrow ledges and neon lines
    for (const y of [4.3, H - 0.2]) g.box(x0 - 0.3, y, z0 - 0.3, x1 + 0.3, y + 0.35, z1 + 0.3, trim);
    g.box(x0 - 0.34, 4.05, z0 - 0.34, x1 + 0.34, 4.17, z1 + 0.34, pick(['#ff7a6b', '#5ff0e0', '#ffc24a', '#ff8fd0'], r()), S.neon);
    // stepped centre tower
    const w = (x1 - x0) * 0.16;
    g.box(cx - w, 4.4, fz - 0.6, cx + w, H + 2.6, fz + 0.6, shade(col, 1.04));
    g.box(cx - w * 0.55, 4.4, fz - 0.85, cx + w * 0.55, H + 4.2, fz + 0.85, trim);
    g.box(cx - 0.09, 5, fz + s * 0.86 - 0.05, cx + 0.09, H + 3.6, fz + s * 0.86 + 0.05, '#fff1c9', S.neon);
    this.parapet(x0, z0, x1, z1, H + 0.15, col, 0.8, 0.3);
    this.roofStuff(x0, z0, x1, z1, H, 0.1);
    this.awning(cx, fz, 3, 5, dir, trim, 2.4);
    if (r() < 0.7) this.sign(pick(['h1', 'h2', 'h3', 'h4'], r()), x0 + (x1 - x0) * 0.24, 5.4, fz + s * 0.3, 6.6, dir);
    addSolid(x0, z0, x1, z1, H);
  }

  private villa(l: Rect, dir: Dir) {
    const r = this.r;
    const g = this.g((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2);
    const col = pick(VILLA, r());
    const seed = this.seed();
    const s = DZ[dir];
    const w = l.x1 - l.x0;
    const cx = (l.x0 + l.x1) / 2 + (r() - 0.5) * 4;
    const front = dir === 2 ? l.z1 : l.z0;
    const hw = Math.min(11, w / 2 - 5);
    const zf = front - s * 8;
    const zb = zf - s * 12;
    const [z0, z1] = [Math.min(zf, zb), Math.max(zf, zb)];
    const roof = pick(['#b5573a', '#a34a34', '#c06a48'], r());
    g.box(cx - hw, CURB, z0, cx + hw, 6.6, z1, col, S.deco, seed, 3.6, 3.3);
    g.hip(cx - hw - 0.8, z0 - 0.8, cx + hw + 0.8, z1 + 0.8, 6.6, 2.7, roof);
    // garage wing
    const gx = cx + hw;
    g.box(gx, CURB, z0 + 2, gx + 4.6, 3.6, z1 - 1, shade(col, 0.94));
    g.hip(gx - 0.2, z0 + 1.6, gx + 5.1, z1 - 0.6, 3.6, 1.3, roof);
    g.box(gx + 0.7, CURB, front - s * (dir === 2 ? 9 : 10) - 0.1, gx + 3.9, 2.8, front - s * (dir === 2 ? 9 : 10) + 0.1, '#7d6a58');
    // porch
    for (const x of [-3, 3]) g.cyl(cx + x, zf + s * 2, CURB, 3.1, 0.22, 0.2, '#fff8ec', 8);
    g.slab(cx, 3.1, zf + s * 1.2, 7.4, 0.3, 2.8, shade(roof, 0.9));
    // drive, path, pool
    g.flat(gx + 0.4, Math.min(front, zf), gx + 4.4, Math.max(front, zf) + (dir === 2 ? 0 : 0), CURB + 0.05, '#c7b9a2');
    g.flat(cx - 1, Math.min(front, zf), cx + 1, Math.max(front, zf), CURB + 0.05, '#d9cdb8');
    const pz = zb - s * 6;
    if (Math.abs(pz - front) < Math.abs(l.z1 - l.z0) - 2) {
      g.box(cx - 5.6, CURB, pz - 3, cx + 5.6, CURB + 0.14, pz + 3, '#efe6d6');
      g.flat(cx - 5, pz - 2.4, cx + 5, pz + 2.4, CURB + 0.16, '#36b3c4');
      this.props.put('umbrella', cx + 6.6, pz, { tint: pick(TRIM, r()) });
      this.props.put('lounger', cx + 7.4, pz + 1.4, { rot: 1.2 });
    }
    // hedges
    for (let x = l.x0 + 1; x < l.x1 - 1; x += 1.7) if (Math.abs(x - cx) > 2 && Math.abs(x - gx - 2.4) > 3.4) this.props.put('bush', x, front - s * 0.7, { rot: r() * 6, s: 0.9 });
    this.props.put(r() < 0.5 ? 'palm' : 'tree', l.x0 + 3.5, front - s * 4.5, { rot: r() * 6, s: 0.9 + r() * 0.3 });
    this.props.put('tree', l.x1 - 3, zb - s * 5, { rot: r() * 6, s: 1 + r() * 0.3 });
    addSolid(cx - hw, z0, cx + hw, z1, 7);
    addSolid(gx, z0 + 2, gx + 4.6, z1 - 1, 4);
  }

  private shed(l: Rect, dir: Dir) {
    const r = this.r;
    const [x0, z0, x1, z1] = [l.x0 + 1.5, l.z0 + 2, l.x1 - 1.5, l.z1 - 2];
    const g = this.g((x0 + x1) / 2, (z0 + z1) / 2);
    const col = pick(SHED, r());
    const seed = this.seed();
    const H = 7.5 + r() * 4;
    g.box(x0, CURB, z0, x1, H, z1, col, S.shed, seed, 5, 99);
    // saw-tooth or flat roof
    if (r() < 0.5) {
      const n = 4;
      for (let i = 0; i < n; i++) {
        const a = lerp(x0, x1, i / n);
        const b = lerp(x0, x1, (i + 1) / n);
        g.quad([a, H, z1], [b, H, z1], [b, H, z1], [a, H + 2.4, z1], 0, 0, 1, shade(col, 0.9));
        g.quad([b, H, z0], [a, H, z0], [a, H + 2.4, z0], [b, H, z0], 0, 0, -1, shade(col, 0.9));
        g.quad([a, H, z0], [a, H, z1], [a, H + 2.4, z1], [a, H + 2.4, z0], -1, 0, 0, rgb('#5d7680'));
        g.quad([a, H + 2.4, z1], [b, H, z1], [b, H, z0], [a, H + 2.4, z0], 0.35, 0.93, 0, shade(col, 0.75));
      }
    } else {
      this.parapet(x0, z0, x1, z1, H, shade(col, 0.8), 0.8);
      this.roofStuff(x0, z0, x1, z1, H, 0.3);
    }
    const s = DZ[dir];
    const fz = dir === 2 ? z1 : z0;
    const n = Math.floor((x1 - x0) / 8);
    for (let i = 0; i < n; i++) {
      const x = lerp(x0, x1, (i + 0.5) / n);
      g.box(x - 2, CURB, fz - 0.1, x + 2, 4.4, fz + 0.1, i % 2 ? '#d8d4c8' : '#c0a24a');
      for (let y = 0.8; y < 4.2; y += 0.55) g.box(x - 2, y, fz - 0.13, x + 2, y + 0.07, fz + 0.13, '#8d8a80');
      g.box(x - 2.4, CURB, fz + s * 1 - 0.9, x + 2.4, 1.1, fz + s * 1 + 0.9, '#77766f');
    }
    this.sign(pick(['w1', 'w2', 'w3'], r()), (x0 + x1) / 2, H - 1.3, fz + s * 0.25, 9, dir);
    addSolid(x0, z0, x1, z1, H);
    for (let i = 0; i < 4; i++) this.props.put('crate', lerp(x0, x1, r()), fz + s * 0.2 + s * 2.9, { rot: r(), s: 0.9 + r() * 0.3 });
  }

  private civic(l: Rect, dir: Dir) {
    const [x0, z0, x1, z1] = [l.x0 + 3, l.z0 + 3, l.x1 - 3, l.z1 - 3];
    this.temple({ x0, z0, x1, z1 }, dir, 10 + this.r() * 5, pick(['#ddd3bd', '#cfc8ba', '#e6ddcb'], this.r()));
  }

  /** Columns, steps, pediment. */
  private temple(q: Rect, dir: Dir, H: number, col: string) {
    const { x0, z0, x1, z1 } = q;
    const g = this.g((x0 + x1) / 2, (z0 + z1) / 2);
    const s = DZ[dir] || 1;
    const fz = s > 0 ? z1 : z0;
    const seed = this.seed();
    const back = 3.4;
    const [a, b] = s > 0 ? [z0, z1 - back] : [z0 + back, z1];
    g.box(x0, CURB, a, x1, H, b, col, S.deco, seed, 4, 5);
    g.box(x0 - 0.5, H, z0 - 0.5, x1 + 0.5, H + 1.2, z1 + 0.5, shade(col, 0.94), 0, 0, 1, 1, '#9a958a');
    const n = Math.max(4, Math.round((x1 - x0) / 4.4));
    for (let i = 0; i <= n; i++) g.cyl(lerp(x0 + 1.2, x1 - 1.2, i / n), fz - s * 0.9, 1.1, H, 0.55, 0.46, '#efe8d8', 10);
    for (let i = 0; i < 4; i++) {
      const d = 2.6 - i * 0.55;
      const [p, t] = s > 0 ? [fz - 3, fz + d] : [fz - d, fz + 3];
      g.box(x0, CURB + i * 0.24, p, x1, CURB + (i + 1) * 0.24, t, shade(col, 1.04));
    }
    // pediment
    const cx = (x0 + x1) / 2;
    const y = H + 1.2;
    const F = fz + s * 0.5;
    const B = s > 0 ? a : b;
    const t = rgb(col);
    if (s > 0) {
      g.quad([x0, y, F], [x1, y, F], [cx, y + 3.6, F], [cx, y + 3.6, F], 0, 0, 1, t);
      g.quad([x0, y, B], [x0, y, F], [cx, y + 3.6, F], [cx, y + 3.6, B], -0.5, 0.86, 0, shade(col, 0.7));
      g.quad([x1, y, F], [x1, y, B], [cx, y + 3.6, B], [cx, y + 3.6, F], 0.5, 0.86, 0, shade(col, 0.7));
    } else {
      g.quad([x1, y, F], [x0, y, F], [cx, y + 3.6, F], [cx, y + 3.6, F], 0, 0, -1, t);
      g.quad([x0, y, F], [x0, y, B], [cx, y + 3.6, B], [cx, y + 3.6, F], -0.5, 0.86, 0, shade(col, 0.7));
      g.quad([x1, y, B], [x1, y, F], [cx, y + 3.6, F], [cx, y + 3.6, B], 0.5, 0.86, 0, shade(col, 0.7));
    }
    addSolid(x0, a, x1, b, H);
  }

  private lot(b: Block) {
    this.pad(b, '#5d5d61');
    const g = this.g((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    const row = (z: number, h: number) => {
      for (let x = b.x0 + 9; x < b.x1 - 9; x += 3.1) {
        if (this.taken.some((t) => x > t.x0 - 2 && x < t.x1 + 2 && z > t.z0 - 2 && z < t.z1 + 2)) continue;
        g.flat(x - 0.06, z - 2.4, x + 0.06, z + 2.4, CURB + 0.05, '#e9e6dc');
        if (this.r() < 0.45) this.addSpot({ x: x + 1.55, z, h: h + (this.r() < 0.2 ? Math.PI : 0), k: this.r() });
      }
    };
    row(b.z0 + 10, 0);
    if (b.c0 !== 7) row(b.z1 - 10, Math.PI);
    row((b.z0 + b.z1) / 2 - 18, 0);
    for (let i = 0; i < 5; i++) this.props.put('cone', lerp(b.x0 + 14, b.x1 - 14, this.r()), lerp(b.z0 + 24, b.z1 - 16, this.r()));
    this.billboard(b.x0 + 9, CURB, (b.z0 + b.z1) / 2 + 6, 3, b.c0 + 1, 13, 5);
    addPost(b.x0 + 9, (b.z0 + b.z1) / 2 + 6 - 4.2, 0.4, 5);
    addPost(b.x0 + 9, (b.z0 + b.z1) / 2 + 6 + 4.2, 0.4, 5);
  }

  private site(b: Block) {
    this.pad(b, '#a98758');
    const g = this.g((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    const [x0, x1, z0, z1] = [b.x0 + 7, b.x0 + 29, b.z0 + 8, b.z1 - 12];
    const con = '#b9b4a8';
    for (let f = 0; f < 6; f++) {
      const y = CURB + f * 3.7;
      const e = f > 3 ? 10 : 0;
      for (let i = 0; i <= 3; i++)
        for (let j = 0; j <= 5; j++) {
          const x = lerp(x0, x1 - e, i / 3);
          const z = lerp(z0, z1 - e * 2, j / 5);
          g.box(x - 0.3, y, z - 0.3, x + 0.3, y + 3.5, z + 0.3, con);
        }
      if (f < 5) g.slab((x0 + x1 - e) / 2, y + 3.5, (z0 + z1 - e * 2) / 2, x1 - x0 - e + 1.4, 0.35, z1 - z0 - e * 2 + 1.4, '#cbc6ba');
    }
    addSolid(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, 20);
    // tower crane
    const [cx, cz] = [b.x1 - 17, b.z0 + 22];
    const yel = '#e8a91e';
    for (const [a, c] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) g.box(cx + a - 0.12, CURB, cz + c - 0.12, cx + a + 0.12, 50, cz + c + 0.12, yel);
    for (let y = 2; y < 50; y += 2.4) g.box(cx - 0.9, y, cz - 0.9, cx + 0.9, y + 0.16, cz + 0.9, yel);
    g.box(cx - 0.7, 50, cz - 14, cx + 0.7, 51.2, cz + 42, yel);
    g.box(cx - 1.3, 48.4, cz - 13.5, cx + 1.3, 51, cz - 9.5, '#8c8c86');
    g.box(cx - 1.2, 47.6, cz + 1, cx + 1.2, 50, cz + 3.4, '#f1ead8', S.shop, 1, 3, 3);
    g.box(cx - 0.05, 26, cz + 30, cx + 0.05, 50, cz + 30.1, '#333333');
    g.box(cx - 1.2, 25, cz + 28.8, cx + 1.2, 26, cz + 31.2, '#b0552f');
    this.beacons.push([cx, 52, cz + 41]);
    addSolid(cx - 1.4, cz - 1.4, cx + 1.4, cz + 1.4, 50);
    for (let i = 0; i < 9; i++) this.props.put('barrier', b.x0 + 8 + i * 7.6, b.z0 + 5.4, { rot: 0 });
    for (let i = 0; i < 6; i++) this.props.put('cone', b.x0 + 34 + this.r() * 20, b.z0 + 16 + this.r() * 40);
    for (let i = 0; i < 6; i++) this.props.put('crate', b.x1 - 8 - this.r() * 9, b.z1 - 10 - this.r() * 20, { rot: this.r() });
  }

  private park(b: Block) {
    this.pad(b, '#6fa04a', 3);
    const cx = -56;
    const cz = -254;
    const g = this.g(cx, cz);
    const r = this.r;
    const sand = '#d9c79c';
    g.flat(cx - 2.4, b.z0 + 3, cx + 2.4, cz - 26, CURB + 0.06, sand);
    g.flat(cx - 2.4, cz + 26, cx + 2.4, b.z1 - 3, CURB + 0.06, sand);
    g.flat(b.x0 + 3, cz - 2, cx - 34, cz + 2, CURB + 0.06, sand);
    g.flat(cx + 34, cz - 2, b.x1 - 3, cz + 2, CURB + 0.06, sand);
    const N = 40;
    const ring = (a: number, rx: number, rz: number) => [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz];
    const water = new THREE.BufferGeometry();
    const wp: number[] = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      const c = ((i + 1) / N) * TAU;
      const q = (t: number, x: number, z: number, y: number) => {
        const p = ring(t, x, z);
        return [p[0], y, p[1]];
      };
      const y = CURB + 0.06;
      g.quad(q(a, 36, 28, y), q(a, 31, 23, y), q(c, 31, 23, y), q(c, 36, 28, y), 0, 1, 0, rgb(sand));
      g.quad(q(a, 31, 23, 0.55), q(a, 30, 22, 0.55), q(c, 30, 22, 0.55), q(c, 31, 23, 0.55), 0, 1, 0, rgb('#b8b2a4'));
      g.quad(q(c, 31, 23, 0.1), q(a, 31, 23, 0.1), q(a, 31, 23, 0.55), q(c, 31, 23, 0.55), Math.cos(a), 0, Math.sin(a), rgb('#a29c8e'));
      wp.push(cx, 0.3, cz, ...q(c, 30, 22, 0.3), ...q(a, 30, 22, 0.3));
    }
    water.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    const wm = waterMat.clone();
    wm.uniforms = { ...waterMat.uniforms, uShore: { value: 0 } };
    this.group.add(new THREE.Mesh(water, wm));
    addPost(cx - 9, cz, 22.5, 0.6);
    addPost(cx + 9, cz, 22.5, 0.6);
    // bandstand
    const bx = 8;
    const bz = -212;
    g.cyl(bx, bz, CURB, 0.8, 5, 5, '#d8cfbb', 12);
    for (let i = 0; i < 8; i++) g.cyl(bx + Math.sin((i / 8) * TAU) * 4.3, bz + Math.cos((i / 8) * TAU) * 4.3, 0.8, 4, 0.14, 0.14, '#fff6e6', 6);
    g.cyl(bx, bz, 4, 6.6, 5.6, 0.2, '#2f8f86', 12);
    addPost(bx, bz, 5, 1.2);
    for (let i = 0; i < 105; i++) {
      const x = lerp(b.x0 + 8, b.x1 - 8, r());
      const z = lerp(b.z0 + 8, b.z1 - 8, r());
      if (Math.hypot((x - cx) / 40, (z - cz) / 32) < 1 || Math.abs(x - cx) < 6 || Math.abs(z - cz) < 5 || dist(x, z, bx, bz) < 9) continue;
      if (RAMPS.some((q) => dist(x, z, q.x + Math.sin(q.a) * 8, q.z + Math.cos(q.a) * 8) < 16)) continue;
      if (LUCKY.some(([a, c]) => dist(a, c, x, z) < 4)) continue;
      const t = r();
      this.props.put(t < 0.5 ? 'tree' : t < 0.8 ? 'tree2' : 'bush', x, z, { rot: r() * TAU, s: 0.9 + r() * 0.7 });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.13;
      const [x, z] = ring(a, 37.2, 29.2);
      if (dist(x, z, PLACES.lake.x, PLACES.lake.z) < 8) continue;
      this.props.put('bench', x, z, { rot: Math.atan2(cx - x, cz - z) });
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const [x, z] = ring(a, 39, 31);
      this.props.put('lamp', x, z, { rot: Math.atan2(cx - x, cz - z), s: 0.62 });
    }
    for (const [x, z] of [[-70, -209], [-74, -206], [-42, -208]]) this.props.put('table', x, z);
  }

  private yard(b: Block) {
    this.pad(b, '#8b8c89', 2);
    const g = this.g((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    const tints = ['#b5432e', '#2c5f8a', '#c98a2b', '#3f7a5a', '#8b8f92', '#7a3550', '#d9d4c6'];
    const stack = (x: number, z: number, n: number) => {
      for (let k = 0; k < n; k++) this.props.put('container', x, z, { rot: Math.PI / 2, y: CURB + k * 2.6, tint: pick(tints, this.r()) });
      addSolid(x - 3.05, z - 1.25, x + 3.05, z + 1.25, 2.6 * n);
    };
    const rows = [
      [222, 356, 508],
      [225, 356, 500],
      [270, 404, 508],
      [273, 410, 500],
      [276, 404, 508],
      [328, 372, 508],
      [331, 372, 480],
      [362, 356, 470],
      [365, 362, 500],
    ];
    for (const [z, a, c] of rows) for (let x = a; x <= c; x += 6.6) if (this.r() < 0.84) stack(x, z, 1 + Math.floor(this.r() * 3.2));
    for (const [x, z] of [[350, 230], [350, 350], [508, 300], [430, 312]]) this.props.put('mast', x, z, { rot: Math.atan2(430 - x, 290 - z) });
    for (let i = 0; i < 14; i++) {
      const x = lerp(b.x0 + 8, b.x1 - 8, i / 13);
      g.flat(x - 1.6, 286.4, x + 1.6, 286.7, CURB + 0.05, '#e6c14a');
      g.flat(x - 1.6, 315, x + 1.6, 315.3, CURB + 0.05, '#e6c14a');
    }
    for (let i = 0; i < 10; i++) this.props.put('crate', lerp(350, 500, this.r()), 320 + this.r() * 3, { rot: this.r(), s: 1 + this.r() * 0.3 });
  }

  /* ---------- landmarks ---------- */

  private place(p: Place) {
    const q = this.placeRect(p);
    if (!q) return this.spotDress(p);
    const { x0, z0, x1, z1 } = q;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const g = this.g(cx, cz);
    const d = p.side;
    const seed = this.seed();
    // centre of the facade
    const fx = cx + (DX[d] * (x1 - x0)) / 2;
    const fz = cz + (DZ[d] * (z1 - z0)) / 2;
    const out = (n: number): [number, number] => [fx + DX[d] * n, fz + DZ[d] * n];
    const rx = DZ[d];
    const rz = -DX[d];
    const along = (s: number, n = 0): [number, number] => [fx + rx * s + DX[d] * n, fz + rz * s + DZ[d] * n];
    const box = (col: string | RGB, y0: number, y1: number, st = 0, cw = 3.4, ch = 3.4, i = 0) => g.box(x0 + i, y0, z0 + i, x1 - i, y1, z1 - i, col, st, seed, cw, ch);
    const piece = (s: number, n: number, w: number, y0: number, y1: number, dep: number, col: string | RGB, st = 0) => {
      const [x, z] = along(s, n);
      const hw = DX[d] ? dep / 2 : w / 2;
      const hd = DX[d] ? w / 2 : dep / 2;
      g.box(x - hw, y0, z - hd, x + hw, y1, z + hd, col, st, seed, 3, Math.max(2, y1 - y0));
    };
    let H = 6;
    switch (p.id) {
      case 'bo': {
        box('#8a4a38', CURB, 4.2, S.shop, 4, 4.2);
        box('#a35a42', 4.2, (H = 8), S.home, 3, 3.6);
        this.parapet(x0, z0, x1, z1, 8, '#6d3527');
        this.sign('bo', ...out3(out(0.3), 5), 9, d);
        this.awning(fx, fz, 2.9, 10, d, '#7a2a22');
        for (const [s, y] of [[-0.45, 6.7], [0.45, 6.7], [0, 6]] as const) {
          const [x, z] = along(s + 5.6, 0.9);
          g.cyl(x, z, y - 0.3, y + 0.3, 0.34, 0.34, '#f0b429', 10, S.neon);
        }
        piece(5.6, 0.5, 0.1, 7.1, 7.2, 1, '#2a2a2a');
        break;
      }
      case 'garage': {
        H = 7.4;
        box('#d9d3c6', CURB, H, S.plain);
        g.box(x0 - 0.15, 5.6, z0 - 0.15, x1 + 0.15, 7.6, z1 + 0.15, '#e2703a', 0, 0, 1, 1, '#8a8780');
        for (const s of [-6.6, 0.6]) {
          piece(s, 0, 6, CURB, 4.6, 0.3, '#20242a');
          for (let y = 0.6; y < 4.5; y += 0.62) piece(s, 0.17, 6, y, y + 0.07, 0.05, '#4b535c');
          piece(s, 0.05, 6.5, 4.6, 4.9, 0.4, '#1b1a1a');
        }
        piece(8.2, 0, 4.6, CURB, 3.6, 0.3, '#3a4a55', S.shop);
        this.sign('garage', ...out3(out(0.4), 6.6), 9, d);
        for (const s of [-10.6, -3, 11]) {
          const [x, z] = along(s, 1.3);
          this.props.put('tyres', x, z);
        }
        this.roofStuff(x0, z0, x1, z1, 7.6, 0);
        break;
      }
      case 'motel': {
        H = 7;
        box('#f1c9a5', CURB, H, S.plain);
        for (let i = 0; i < 9; i++) {
          const s = -14.6 + i * 3.65;
          for (const y of [CURB, 3.7]) {
            piece(s, 0, 1.05, y, y + 2.2, 0.16, ['#2f9e97', '#e86f5b', '#f2b632'][i % 3]);
            piece(s + 1.5, 0, 1.25, y + 0.8, y + 2.1, 0.12, '#26323a', S.shop);
          }
        }
        piece(0, 1, 36, 3.45, 3.62, 2, '#e8dcc8');
        piece(0, 1.95, 36, 3.62, 4.5, 0.06, '#c0563f');
        for (let i = 0; i <= 6; i++) piece(-17.6 + i * 5.87, 1.9, 0.18, CURB, 7, 0.18, '#fff3df');
        g.slab(...slabAt(along(0, 0.6), 7), DX[d] ? 13 : 37.4, 0.3, DX[d] ? 37.4 : 13, '#d2694a');
        const [sx, sz] = along(15.5, 3.2);
        g.box(sx - 0.2, CURB, sz - 0.2, sx + 0.2, 11, sz + 0.2, '#30383a');
        this.sign('motel', sx, 9.6, sz, 8, ((d + 1) % 4) as Dir);
        g.box(sx - 0.12, 11, sz - 1.6, sx + 0.12, 11.3, sz + 1.6, '#ff8a5c', S.neon);
        addPost(sx, sz, 0.35, 9);
        break;
      }
      case 'taco': {
        // food truck on a little plaza
        H = 3.4;
        g.flat(x0 - 1, z0 - 1, x1 + 1, z1, CURB + 0.05, '#d9b98a');
        const [tx, tz] = along(-3, -3.2);
        const L = 6.6;
        const hx = DX[d] ? 1.25 : L / 2;
        const hz = DX[d] ? L / 2 : 1.25;
        g.box(tx - hx, 0.7, tz - hz, tx + hx, 3.4, tz + hz, '#d8432f', 0, 0, 1, 1, '#f3e7d0');
        g.box(tx - hx - 0.03, 0.7, tz - hz - 0.03, tx + hx + 0.03, 1.35, tz + hz + 0.03, '#f3e7d0');
        g.box(tx + hx, 0.7, tz - 1.15, tx + hx + 1.5, 2.5, tz + 1.15, '#d8432f', S.shop, seed, 2, 3);
        for (const k of [-2.2, 2.4]) g.cyl(tx + k, tz, CURB, 0.85, 0.5, 0.5, '#222222', 10);
        const [wx, wz] = along(-3.4, -1.9);
        g.box(wx - 1.7, 1.6, wz - 0.06, wx + 1.7, 2.9, wz + 0.06, '#ffdf9e', S.neon);
        g.slab(wx, 1.45, wz + DZ[d] * 0.3, 3.8, 0.1, 0.7, '#e9dfcc');
        this.awning(wx, wz, 2.9, 4.2, d, '#d8432f', 1.6);
        this.sign('taco', tx, 4.3, tz, 6, d);
        for (const [s, n] of [[5, -2], [8, -4.6], [3.5, -6.2], [7, -8]]) {
          const [x, z] = along(s, n);
          this.props.put('table', x, z, { rot: s });
          this.props.put('umbrella', x + 0.1, z, { tint: s > 6 ? '#e9b44c' : '#d8432f', ghost: true });
        }
        for (const s of [-8, 1, 9.5]) {
          const [x, z] = along(s, -0.6);
          this.props.put('string', x, z, { rot: Math.atan2(-DX[d], -DZ[d]) });
        }
        addSolid(tx - hx, tz - hz, tx + hx + 1.5, tz + hz, 3.4);
        return;
      }
      case 'threads': {
        H = 9.5;
        box('#efece4', CURB, H, S.glass, 3, 4.6);
        g.box(x0 - 0.2, 4.7, z0 - 0.2, x1 + 0.2, 6.9, z1 + 0.2, '#f6f3ec');
        g.box(x0 - 0.2, H, z0 - 0.2, x1 + 0.2, H + 0.5, z1 + 0.2, '#17181a', 0, 0, 1, 1, '#8c8a84');
        this.sign('threads', ...out3(out(0.4), 5.8), 7.6, d);
        break;
      }
      case 'laundry': {
        H = 7.8;
        box('#2b7fb8', CURB, 4.2, S.shop, 3.4, 4.2);
        box('#e8eef0', 4.2, H, S.home, 3, 3.6);
        this.parapet(x0, z0, x1, z1, H, '#2b7fb8');
        this.sign('laundry', ...out3(out(0.35), 5), 8, d);
        this.awning(fx, fz, 2.9, 12, d, '#2b7fb8');
        break;
      }
      case 'law': {
        this.temple(q, d, 14, '#e2d8c2');
        this.sign('law', ...out3(out(0.75), 14.7), 15, d);
        return;
      }
      case 'precinct': {
        H = 11;
        box('#6f8396', CURB, 4.4, S.shop, 4.4, 4.4);
        box('#c9ced0', 4.4, H, S.ribbon, 3.2, 3.3);
        this.parapet(x0, z0, x1, z1, H, '#1d3a63', 1);
        piece(0, 1.4, 9, 4, 4.4, 3, '#1d3a63');
        this.sign('precinct', ...out3(out(0.4), 5.6), 9, d);
        for (const s of [-5, 5]) piece(s, 2.4, 0.5, 2.6, 3.4, 0.5, '#5aa9ff', S.neon);
        break;
      }
      case 'studio': {
        H = 7.4;
        box('#9db6bd', CURB, H, S.glass, 3, 7.2);
        g.slab(cx, H, cz, x1 - x0 + 5, 0.5, z1 - z0 + 5, '#f2ece0');
        g.slab(cx + 3, H + 0.5, cz, (x1 - x0) * 0.5, 2.6, (z1 - z0) * 0.6, '#b98552');
        piece(9, -4, 4, CURB, H, 7, '#b98552');
        this.sign('studio', ...out3(out(2.6), 8.3), 8, d);
        for (const s of [-10, 7]) {
          const [x, z] = along(s, 1.4);
          this.props.put('pot', x, z, { rot: DX[d] ? Math.PI / 2 : 0 });
        }
        break;
      }
      case 'dealer': {
        H = 8.4;
        box('#cfd6d8', CURB, 6.4, S.glass, 4.4, 6.2);
        g.box(x0 - 0.8, 6.4, z0 - 0.8, x1 + 0.8, H, z1 + 0.8, '#111214', 0, 0, 1, 1, '#5b5d60');
        g.box(x0 - 0.85, 6.3, z0 - 0.85, x1 + 0.85, 6.45, z1 + 0.85, '#ffd21f', S.neon);
        this.sign('dealer', ...out3(out(1), 7.4), 12, d);
        break;
      }
      case 'tower': {
        const c = '#23272e';
        g.box(x0, CURB, z0, x1, 9, z1, '#1a1c20', S.shop, seed, 5, 9);
        g.box(x0 + 3, 9, z0 + 3, x1 - 3, 118, z1 - 3, c, S.glass, seed, 2.2, 3.8);
        g.box(x0 + 7, 118, z0 + 7, x1 - 7, 152, z1 - 7, c, S.glass, seed + 4, 2.2, 3.8);
        g.box(x0 + 11, 152, z0 + 11, x1 - 11, 160, z1 - 11, '#caa253');
        for (let i = 0; i <= 6; i++) {
          const x = lerp(x0 + 3, x1 - 3, i / 6);
          const z = lerp(z0 + 3, z1 - 3, i / 6);
          for (const zz of [z0 + 2.9, z1 - 2.9]) g.box(x - 0.25, 9, zz - 0.25, x + 0.25, 121, zz + 0.25, '#b8924a');
          for (const xx of [x0 + 2.9, x1 - 2.9]) g.box(xx - 0.25, 9, z - 0.25, xx + 0.25, 121, z + 0.25, '#b8924a');
        }
        g.box(x0 + 6.8, 117.6, z0 + 6.8, x1 - 6.8, 118.4, z1 - 6.8, '#ffcf7a', S.neon);
        g.cyl(cx, cz, 160, 186, 0.9, 0.12, '#caa253', 6);
        this.beacons.push([cx, 187, cz]);
        for (const dir of [0, 1, 2, 3] as Dir[]) this.sign('tower', cx + DX[dir] * ((x1 - x0) / 2 - 6.6), 144, cz + DZ[dir] * ((z1 - z0) / 2 - 6.6), 18, dir);
        this.sign('tower', ...out3(out(0.5), 7.4), 9, d);
        piece(0, 2, 10, 5, 5.4, 4.4, '#caa253');
        addSolid(x0, z0, x1, z1, 118);
        return;
      }
      case 'teatro': {
        H = 14;
        box('#7a1533', CURB, 4.6, S.shop, 4.6, 4.6);
        box('#a9344f', 4.6, H, S.plain);
        for (let i = 0; i < 5; i++) piece(-9 + i * 4.5, 0.15, 1.4, 6.8, H - 1, 0.4, '#f0cf9a');
        this.parapet(x0, z0, x1, z1, H, '#f0cf9a', 1);
        piece(0, 1.5, 15, 4.6, 6.2, 3, '#f6e7c8');
        piece(0, 3.03, 15.2, 4.45, 4.6, 0.12, '#ffc861', S.neon);
        piece(0, 3.03, 15.2, 6.2, 6.35, 0.12, '#ffc861', S.neon);
        this.sign('teatro', ...out3(out(3.1), 5.4), 10, d);
        const [vx, vz] = along(-11.6, 1.6);
        this.sign('teatro', vx, 10.4, vz, 9.6, ((d + 1) % 4) as Dir, true);
        break;
      }
      case 'arcade': {
        H = 8.4;
        box('#141a3c', CURB, 4.4, S.shop, 3.6, 4.4);
        box('#232b5e', 4.4, H, S.plain);
        for (const [y, c] of [[4.5, '#59f0d8'], [6.9, '#ff5fa2'], [8.2, '#ffd21f']] as const) g.box(x0 - 0.12, y, z0 - 0.12, x1 + 0.12, y + 0.14, z1 + 0.12, c, S.neon);
        this.sign('arcade', ...out3(out(0.4), 5.8), 9, d);
        for (let i = 0; i < 5; i++) piece(-6 + i * 3, 0.3, 1.2, 8.4 + (i % 2) * 1.2, 9.6 + (i % 2) * 1.2, 0.5, ['#ff5fa2', '#59f0d8', '#ffd21f'][i % 3], S.neon);
        break;
      }
      case 'radio': {
        H = 13;
        box('#1f8f8a', CURB, 4.4, S.shop, 4.4, 4.4);
        box('#d7efe6', 4.4, H, S.deco, 3.2, 3.4);
        this.parapet(x0, z0, x1, z1, H, '#1f8f8a');
        this.sign('radio', ...out3(out(0.4), 5.4), 9, d);
        for (const k of [0, 1, 2]) {
          const a = (k / 3) * TAU;
          for (let y = 0; y < 9; y++) {
            const t = 1.6 * (1 - y / 9.6);
            const [ax, az] = [cx + Math.sin(a) * t, cz + Math.cos(a) * t];
            g.box(ax - 0.12, H + y * 3, az - 0.12, ax + 0.12, H + (y + 1) * 3, az + 0.12, y % 2 ? '#f4efe4' : '#d8432f');
          }
        }
        for (let y = 1; y < 9; y++) g.cyl(cx, cz, H + y * 3 - 0.08, H + y * 3 + 0.08, 1.7 * (1 - y / 9.6), 1.7 * (1 - y / 9.6), '#f4efe4', 3);
        this.beacons.push([cx, H + 28, cz]);
        break;
      }
      case 'hotel': {
        H = 22;
        box('#f7c4bb', CURB, 4.8, S.shop, 4.4, 4.8);
        box('#fbe0d3', 4.8, H, S.deco, 3.6, 3.44);
        for (const y of [4.7, 11.6, 18.4, H]) g.box(x0 - 0.5, y, z0 - 0.5, x1 + 0.5, y + 0.35, z1 + 0.5, '#f3a7a0');
        g.box(x0 - 0.55, 4.45, z0 - 0.55, x1 + 0.55, 4.58, z1 + 0.55, '#ff86b0', S.neon);
        piece(0, 0.4, 7, CURB, H + 5, 1.4, '#f3a7a0');
        piece(0, 1.14, 0.3, 6, H + 4.4, 0.12, '#fff0c9', S.neon);
        this.sign('hotel', ...out3(out(1.25), 6), 11, d);
        this.awning(fx + DX[d] * 0.8, fz + DZ[d] * 0.8, 3.1, 7, d, '#5b1f3a', 2.6);
        for (const s of [-12, -7, 7, 12]) {
          const [x, z] = along(s, 1.2);
          this.props.put('pot', x, z);
        }
        break;
      }
      case 'carwash': {
        H = 6;
        box('#dfeef2', CURB, H, S.plain);
        piece(-4, 0, 7, CURB, 4.4, 0.3, '#14303f');
        piece(6.5, 0, 6, CURB, 3.6, 0.3, '#7fd0e0', S.shop);
        g.box(x0 - 0.3, 4.9, z0 - 0.3, x1 + 0.3, 6.3, z1 + 0.3, '#1a6fa3', 0, 0, 1, 1, '#9aa3a5');
        g.box(x0 - 0.34, 4.75, z0 - 0.34, x1 + 0.34, 4.9, z1 + 0.34, '#59e6ff', S.neon);
        this.sign('carwash', ...out3(out(0.5), 7.3), 10, d);
        break;
      }
      case 'diner': {
        H = 4.8;
        box('#d9dee0', CURB, H, S.shop, 2.6, 4.6);
        for (const [y, c] of [[0.5, '#c5303a'], [1, '#e9eef0'], [4.4, '#c5303a']] as const) g.box(x0 - 0.12, y, z0 - 0.12, x1 + 0.12, y + 0.3, z1 + 0.12, c);
        g.box(x0 - 0.4, H, z0 - 0.4, x1 + 0.4, H + 0.5, z1 + 0.4, '#eef2f3', 0, 0, 1, 1, '#a4a9ab');
        g.box(x0 - 0.45, H + 0.1, z0 - 0.45, x1 + 0.45, H + 0.26, z1 + 0.45, '#ff5a62', S.neon);
        this.sign('diner', ...out3(out(0.2), 6.6), 9, d);
        break;
      }
    }
    addSolid(x0, z0, x1, z1, H);
  }

  private spotDress(p: Place) {
    if (p.id !== 'lookout') return;
    const g = this.g(p.x, p.z);
    g.flat(p.x - 26, NORTH - 9, p.x + 26, NORTH, CURB + 0.05, '#d9c7a6');
    for (let x = p.x - 26; x <= p.x + 26; x += 2) g.box(x - 0.06, CURB, NORTH - 8.6, x + 0.06, 1.2, NORTH - 8.48, '#e9e2d2');
    g.box(p.x - 26, 1.1, NORTH - 8.66, p.x + 26, 1.24, NORTH - 8.42, '#e9e2d2');
    for (const x of [-14, 14]) this.props.put('bench', p.x + x, NORTH - 6.8, { rot: 0 });
    for (const x of [-22, 22]) this.props.put('lamp', p.x + x, NORTH - 7, { rot: 0 });
  }

  /* ---------- edges of the world ---------- */

  private outskirts(shadows: boolean) {
    const walk = this.walk;
    walk.flat(WEST - 10, NORTH - 9, WEST, SOUTH, CURB, '#e5d8c4', 0.25);
    walk.flat(EAST, NORTH - 9, EAST + 14, SOUTH, CURB, '#b9bab5', 0.25);
    walk.flat(WEST, NORTH - 9, EAST, NORTH, CURB, '#cfc9bc', 0.25);
    walk.flat(DOCK_X, SOUTH, EAST + 14, DOCK_Z, CURB, '#a8a9a5', 0.25);
    const wave = new Geo();
    wave.flat(WEST - 10, SOUTH, DOCK_X, BEACH_Z, CURB, WHITE, 1 / 6);
    const wm = new THREE.Mesh(wave.build(), groundMat(wavePaving(), 0.5));
    wm.receiveShadow = shadows;
    this.group.add(wm);

    // sea walls
    const stone = rgb('#9c968a');
    const wallX = (x: number, z0: number, z1: number, nx: number) => {
      for (let z = z0; z < z1; z += 60) {
        const e = Math.min(z1, z + 60);
        const g = this.g(x, (z + e) / 2);
        if (nx < 0) g.quad([x, -5, z], [x, -5, e], [x, CURB, e], [x, CURB, z], -1, 0, 0, stone);
        else g.quad([x, -5, e], [x, -5, z], [x, CURB, z], [x, CURB, e], 1, 0, 0, stone);
      }
    };
    wallX(WEST - 10, NORTH - 9, BEACH_Z, -1);
    wallX(EAST + 14, NORTH - 9, DOCK_Z, 1);
    wallX(DOCK_X, BEACH_Z, DOCK_Z, -1);
    // low walls, so nobody rolls into the bay by accident
    const kerb = (x0: number, z0: number, x1: number, z1: number) => {
      const along = x1 - x0 > z1 - z0;
      const end = along ? x1 : z1;
      for (let a = along ? x0 : z0; a < end; a += 60) {
        const b = Math.min(end, a + 60);
        const [p, q, r, s] = along ? [a, z0, b, z1] : [x0, a, x1, b];
        this.g((p + r) / 2, (q + s) / 2).box(p, CURB, q, r, 1.05, s, '#efe6d4');
      }
      addSolid(x0, z0, x1, z1, 1.05);
    };
    kerb(WEST - 10, NORTH - 9, WEST - 9.5, BEACH_Z);
    kerb(EAST + 13.5, NORTH - 9, EAST + 14, DOCK_Z);
    kerb(DOCK_X, DOCK_Z - 0.5, EAST + 14, DOCK_Z);
    kerb(DOCK_X, BEACH_Z, DOCK_X + 0.5, DOCK_Z);
    for (let x = DOCK_X; x < EAST + 14; x += 60) {
      const e = Math.min(EAST + 14, x + 60);
      this.g((x + e) / 2, DOCK_Z).quad([x, -5, DOCK_Z], [e, -5, DOCK_Z], [e, CURB, DOCK_Z], [x, CURB, DOCK_Z], 0, 0, 1, stone);
    }
    for (let z = NORTH; z < SOUTH; z += 26) this.props.put('lamp', WEST - 8.6, z, { rot: Math.PI / 2 });
    for (let z = NORTH + 13; z < SOUTH; z += 26) this.props.put('palm', WEST - 7.5, z, { rot: this.r() * 6 });

    // sand
    const sand = new Geo();
    const xs: number[] = [];
    for (let x = WEST - 10; x < DOCK_X; x += 42) xs.push(x);
    xs.push(DOCK_X);
    const zs = [BEACH_Z, BEACH_Z + 10, BEACH_Z + 24, BEACH_Z + 32, BEACH_Z + 38, BEACH_Z + 90];
    const cols = ['#efd9a8', '#f2dcab', '#ecd3a0', '#c9ab7c', '#b09468', '#7c8a78'].map(rgb);
    const yAt = (z: number) => 0.1 - (z - BEACH_Z) * 0.045;
    for (let i = 0; i < xs.length - 1; i++)
      for (let j = 0; j < zs.length - 1; j++) {
        const k = sand.p.length / 3;
        sand.quad([xs[i], yAt(zs[j + 1]), zs[j + 1]], [xs[i + 1], yAt(zs[j + 1]), zs[j + 1]], [xs[i + 1], yAt(zs[j]), zs[j]], [xs[i], yAt(zs[j]), zs[j]], 0, 1, 0, cols[j]);
        for (const [o, c] of [[0, j + 1], [1, j + 1]] as const) for (let q = 0; q < 3; q++) sand.c[(k + o) * 3 + q] = cols[c][q];
      }
    const sm = new THREE.Mesh(sand.build(), groundMat(null, 0.55));
    sm.receiveShadow = shadows;
    this.group.add(sm);
    const r = this.r;
    for (let i = 0; i < 120; i++) {
      const x = lerp(WEST + 4, DOCK_X - 20, r());
      const z = BEACH_Z + 7 + r() * 19;
      if ((x > PIER.x0 - 7 && x < PIER.x1 + 7) || RAMPS.some((q) => Math.abs(z - q.z) < 6 && Math.abs(x - q.x) < 34)) continue;
      if (LUCKY.some(([a, c]) => dist(a, c, x, z) < 4)) continue;
      const y = yAt(z);
      this.props.put('umbrella', x, z, { y, tint: pick(TRIM, r()), rot: r() * 6 });
      this.props.put('lounger', x + 1.1, z + 0.5, { y, rot: r() * 0.4 });
      if (r() < 0.5) this.props.put('lounger', x - 1.2, z + 0.4, { y, rot: -r() * 0.4 });
    }
    // lifeguard towers
    for (const [x, c] of [[-420, '#f2b632'], [-210, '#e86f5b'], [20, '#2f9e97'], [210, '#f2b632']] as const) {
      const g = this.g(x, 432);
      const y = yAt(432);
      for (const [a, b] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) g.box(x + a - 0.1, y, 432 + b - 0.1, x + a + 0.1, y + 2.4, 432 + b + 0.1, '#f6efe0');
      g.slab(x, y + 2.4, 432, 4, 0.2, 4.4, '#f6efe0');
      g.box(x - 1.4, y + 2.6, 430.4, x + 1.4, y + 4.8, 433, c, S.shop, 2, 3, 3);
      g.hip(x - 2, 429.8, x + 2, 433.8, y + 4.8, 1, '#fff6e6');
      addPost(x, 432, 1.6, 2.4);
    }
    for (let x = WEST; x < DOCK_X - 6; x += 13) {
      if (Math.abs(x + 110) < 17) continue;
      this.props.put(r() < 0.5 ? 'palm' : 'palm2', x, SOUTH + 1.8, { rot: r() * 6, s: 1 + r() * 0.35 });
      if (Math.round((x - WEST) / 13) % 2) this.props.put('lamp', x + 6.5, SOUTH + 1.2, { rot: Math.PI });
      else this.props.put('bench', x + 6.5, SOUTH + 7.4, { rot: 0 });
    }

    // quay cranes and a freighter
    for (const [x, c] of [[372, '#e0a526'], [440, '#3a6ea5'], [505, '#e0a526']] as const) {
      const g = this.g(x, DOCK_Z - 8);
      for (const a of [-7, 7]) for (const b of [-7, 5]) {
        g.box(x + a - 0.6, CURB, DOCK_Z - 8 + b - 0.6, x + a + 0.6, 26, DOCK_Z - 8 + b + 0.6, c);
        addPost(x + a, DOCK_Z - 8 + b, 0.8, 26);
      }
      g.box(x - 8, 24, DOCK_Z - 16, x + 8, 26, DOCK_Z - 2, c);
      g.box(x - 1.2, 30, DOCK_Z - 32, x + 1.2, 32, DOCK_Z + 34, c);
      g.box(x - 1, 26, DOCK_Z - 9, x + 1, 42, DOCK_Z - 7, c);
      g.box(x - 2, 26, DOCK_Z - 30, x + 2, 30, DOCK_Z - 24, '#f1ece0', S.shop, 3, 3, 4);
      this.beacons.push([x, 43, DOCK_Z - 8]);
    }
    const sh = this.g(430, 470);
    const hull = '#7d2f28';
    sh.box(364, WATER_Y - 1, 452, 500, 6, 474, hull, 0, 0, 1, 1, '#8c8f8a');
    sh.box(364, 6, 452, 500, 7, 452.4, '#e8e2d4');
    sh.box(364, 6, 473.6, 500, 7, 474, '#e8e2d4');
    sh.box(368, 6, 455, 382, 21, 471, '#f1ece0', S.ribbon, 4, 3, 3);
    sh.box(371, 21, 459, 377, 27, 466, '#d8432f');
    for (let x = 390; x < 494; x += 6.8) for (const z of [456, 459, 462, 465, 468]) if (r() < 0.85) for (let k = 0; k < 1 + r() * 3; k++) sh.box(x, 6 + k * 2.6, z, x + 6.1, 8.55 + k * 2.6, z + 2.5, pick(['#b5432e', '#2c5f8a', '#c98a2b', '#3f7a5a', '#8b8f92'], r()));

    for (let i = 0; i < 16; i++) this.props.put('boat', lerp(-900, 300, r()), 640 + r() * 420, { y: WATER_Y, rot: r() * 6, s: 1 + r() * 0.5, tint: pick(['#ffffff', '#f2b632', '#e86f5b'], r()) });

    this.hills();
    this.bridge();
  }

  private hills() {
    const nx = 60;
    const nz = 16;
    const p: number[] = [];
    const c: number[] = [];
    const idx: number[] = [];
    const f = (x: number, z: number) => {
      const t = Math.max(0, (-z - 452) / 520);
      const n = Math.sin(x * 0.006 + 1.3) * 0.5 + Math.sin(x * 0.014 + z * 0.01) * 0.28 + Math.sin(x * 0.031 - z * 0.021) * 0.14 + 0.62;
      const edge = Math.max(0, 1 - Math.pow(Math.abs(x) / 1050, 4));
      return -0.4 + Math.pow(t, 0.75) * 190 * Math.max(0.12, n) * edge - (Math.abs(x) > 560 ? (Math.abs(x) - 560) * 0.02 : 0);
    };
    const lo = rgb('#7f9a50');
    const hi = rgb('#5f7f4c');
    const dry = rgb('#b59f68');
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = lerp(-1050, 1050, i / nx);
        const z = -452 - Math.pow(j / nz, 1.3) * 760;
        const y = f(x, z);
        p.push(x, y, z);
        const k = Math.min(1, y / 130);
        const d = 0.35 + 0.35 * Math.sin(x * 0.05 + z * 0.07);
        for (let q = 0; q < 3; q++) c.push(lerp(lerp(lo[q], hi[q], k), dry[q], d * 0.6));
        if (i < nx && j < nz) {
          const a = j * (nx + 1) + i;
          idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.group.add(new THREE.Mesh(g, groundMat(null, 0.6)));
    const t = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 27),
      new THREE.MeshLambertMaterial({ map: hillLetters(), alphaTest: 0.5, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.12 }),
    );
    let crest = 0;
    for (let x = -140; x <= 60; x += 10) crest = Math.max(crest, f(x, -600), f(x, -580));
    t.position.set(-40, crest + 12, -596);
    this.group.add(t);
    for (let i = 0; i < 90; i++) {
      const x = lerp(-560, 560, this.r());
      const z = -462 - this.r() * 70;
      this.props.put(this.r() < 0.5 ? 'tree' : 'tree2', x, z, { y: f(x, z) - 0.2, rot: this.r() * 6, s: 1.3 + this.r(), ghost: true });
    }
  }

  private bridge() {
    const z = -70;
    const red = '#c4563a';
    const x0 = WEST - 10;
    const x1 = -1240;
    for (let x = x0; x > x1; x -= 120) {
      const g = this.g(x - 60, z);
      g.box(x - 120, 5, z - 10, x, 7, z + 10, '#8c8880', 0, 0, 1, 1, '#55565a');
      for (const s of [-10, 9.4]) g.box(x - 120, 7, z + s, x, 8.4, z + s + 0.6, red);
    }
    const g0 = this.g(x0, z);
    g0.quad([x0, CURB, z + 10], [x0, CURB, z - 10], [x0 - 34, 7, z - 10], [x0 - 34, 7, z + 10], 0.2, 0.98, 0, rgb('#6a6a6e'));
    const m = new Model();
    for (const tx of [-720, -1040]) {
      for (const s of [-10.5, 10.5]) m.box(4.4, 96, 3.4, red, tx, 40, z + s);
      for (const y of [26, 52, 76, 87]) m.box(3.4, 4, 21, red, tx, y, z);
    }
    const cable = (xa: number, ya: number, xb: number, yb: number, sag: number) => {
      const n = 16;
      for (const s of [-10.5, 10.5])
        for (let i = 0; i < n; i++) {
          const at = (t: number) => [lerp(xa, xb, t), lerp(ya, yb, t) - Math.sin(t * Math.PI) * sag];
          const [ax, ay] = at(i / n);
          const [bx, by] = at((i + 1) / n);
          m.box(Math.hypot(bx - ax, by - ay) + 0.4, 0.9, 0.9, red, (ax + bx) / 2, (ay + by) / 2, z + s, {}, { rz: Math.atan2(by - ay, bx - ax) });
          if (ay > 10) m.box(0.22, ay - 7, 0.22, red, ax, (ay + 7) / 2, z + s);
        }
    };
    cable(-560, 9, -720, 86, 14);
    cable(-720, 86, -1040, 86, 70);
    cable(-1040, 86, -1240, 9, 16);
    this.group.add(new THREE.Mesh(m.build(), propMat));
    for (let k = 0; k < 7; k++) this.props.put('barrier', x0 + 3, z - 8 + k * 2.7, { rot: Math.PI / 2 });
    addSolid(x0 - 6, z - 11, x0 - 0.5, z + 11, 9);
  }

  private pier() {
    const deck = new Geo();
    const y = PIER.y;
    deck.quad([PIER.x0, CURB, SOUTH + 4], [PIER.x1, CURB, SOUTH + 4], [PIER.x1, CURB, SOUTH], [PIER.x0, CURB, SOUTH], 0, 1, 0, WHITE, 0, 0, 7, 1);
    deck.quad([PIER.x0, y, SOUTH + 6], [PIER.x1, y, SOUTH + 6], [PIER.x1, CURB, SOUTH + 4], [PIER.x0, CURB, SOUTH + 4], 0, 1, 0, WHITE, 0, 0, 7, 0.5);
    deck.flat(PIER.x0, SOUTH + 6, PIER.x1, PIER.z1, y, WHITE, 0.25);
    deck.flat(PIER.X0, PIER.z1, PIER.X1, PIER.Z1, y, WHITE, 0.25);
    const m = new THREE.Mesh(deck.build(), groundMat(planks(), 0.7));
    m.receiveShadow = true;
    this.group.add(m);
    const edge = '#6b4c34';
    const rail = (ax: number, az: number, bx: number, bz: number) => {
      const g = this.g((ax + bx) / 2, (az + bz) / 2);
      const n = Math.max(1, Math.round(dist(ax, az, bx, bz) / 3));
      const [x0, x1, z0, z1] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz)];
      g.box(x0 - 0.15, y - 0.8, z0 - 0.15, x1 + 0.15, y + 0.02, z1 + 0.15, edge);
      for (const h of [0.55, 1.05]) g.box(x0 - 0.05, y + h, z0 - 0.05, x1 + 0.05, y + h + 0.09, z1 + 0.05, '#f7f1e3');
      for (let i = 0; i <= n; i++) {
        const x = lerp(ax, bx, i / n);
        const z = lerp(az, bz, i / n);
        g.box(x - 0.07, y, z - 0.07, x + 0.07, y + 1.15, z + 0.07, '#f7f1e3');
      }
      addSolid(x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, y + 1.2, -2);
    };
    rail(PIER.x0, BEACH_Z + 4, PIER.x0, PIER.z1);
    rail(PIER.x1, BEACH_Z + 4, PIER.x1, PIER.z1);
    rail(PIER.X0, PIER.z1, PIER.x0, PIER.z1);
    rail(PIER.x1, PIER.z1, PIER.X1, PIER.z1);
    rail(PIER.X0, PIER.z1, PIER.X0, PIER.Z1);
    rail(PIER.X1, PIER.z1, PIER.X1, PIER.Z1);
    rail(PIER.X0, PIER.Z1, -114, PIER.Z1);
    rail(-106, PIER.Z1, PIER.X1, PIER.Z1);
    for (let z = BEACH_Z + 20; z < PIER.Z1; z += 12)
      for (const x of z < PIER.z1 ? [PIER.x0 + 1, -110, PIER.x1 - 1] : [PIER.X0 + 1, -118, -102, PIER.X1 - 1]) this.g(x, z).cyl(x, z, -7, y - 0.1, 0.4, 0.4, '#54402f', 7);

    // booths
    const booth = (x: number, z: number, c: string, sign: string, dir: Dir) => {
      const g = this.g(x, z);
      g.box(x - 2.2, y, z - 2.6, x + 2.2, y + 3.2, z + 2.6, c, S.shop, x, 2.6, 3.2);
      g.hip(x - 2.6, z - 3, x + 2.6, z + 3, y + 3.2, 1.5, '#f7f1e3');
      this.awning(x + DX[dir] * 2.2, z, y + 2.4, 5, dir, c, 1.2);
      this.sign(sign, x + DX[dir] * 2.4, y + 3.7, z, 4.4, dir);
      addSolid(x - 2.2, z - 2.6, x + 2.2, z + 2.6, y + 3.2);
    };
    const B = [
      [PIER.x0 + 2.6, 440, '#e86f5b', 'm10', 1],
      [PIER.x1 - 2.6, 452, '#2f9e97', 'm17', 3],
      [PIER.x0 + 2.6, 468, '#f2b632', 'm16', 1],
      [PIER.x1 - 2.6, 482, '#d4537e', 'm12', 3],
      [PIER.x0 + 2.6, 498, '#3b6fb5', 'arcade', 1],
    ] as const;
    for (const [x, z, c, s, d] of B) booth(x, z, c, s, d as Dir);
    for (let z = 420; z < 512; z += 7) for (const x of [PIER.x0 + 6, PIER.x1 - 6]) if (Math.round(z / 7) % 2) this.props.put('string', x, z, { y, ghost: true });
    for (const [x, z] of [[-128, 526], [-122, 531], [-91, 540], [-92, 575], [-130, 566]]) this.props.put('table', x, z, { y });
    for (const [x, z, a] of [[-134, 545, 1.57], [-86, 552, -1.57], [-134, 580, 1.57]]) this.props.put('bench', x, z, { y, rot: a + Math.PI });
    // archway at the street
    const g = this.g(-110, SOUTH + 5);
    for (const x of [-119, -101]) {
      g.box(x - 0.7, CURB, SOUTH + 4.3, x + 0.7, 8, SOUTH + 5.7, '#f7f1e3');
      g.box(x - 0.95, 8, SOUTH + 4, x + 0.95, 9, SOUTH + 6, '#e86f5b');
      addSolid(x - 0.7, SOUTH + 4.3, x + 0.7, SOUTH + 5.7, 8);
    }
    g.box(-119, 6.7, SOUTH + 4.7, -101, 7.9, SOUTH + 5.3, '#e86f5b');
    g.box(-119, 6.45, SOUTH + 4.65, -101, 6.6, SOUTH + 5.35, '#ffd27a', S.neon);
    // stunt ramps everywhere
    for (const q of RAMPS) {
      const mm = new Model();
      const [w, l, h] = [q.w / 2, q.l / 2, q.h];
      mm.quad([-w, 0.02, -l], [-w, h, l], [w, h, l], [w, 0.02, -l], '#c9803a');
      mm.quad([w, 0, l], [w, h, l], [-w, h, l], [-w, 0, l], '#8d5a2c');
      mm.tris([w, 0, -l, w, h, l, w, 0, l, -w, 0, -l, -w, 0, l, -w, h, l], '#a86a32');
      for (let i = 0; i < 4; i++) {
        const t = -l + (i + 0.4) * (q.l / 4);
        const yy = (z: number) => h * (z / q.l + 0.5) + 0.03;
        mm.tris([-w * 0.7, yy(t), t, 0, yy(t + 1.1), t + 1.1, 0, yy(t + 0.6), t + 0.6, w * 0.7, yy(t), t, 0, yy(t + 0.6), t + 0.6, 0, yy(t + 1.1), t + 1.1], '#fff3d6');
      }
      const mesh = new THREE.Mesh(mm.build(), propMat);
      mesh.position.set(q.x, rampBase(q), q.z);
      mesh.rotation.y = q.a;
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  private ferris(): THREE.InstancedMesh {
    const R = 17;
    const m = new Model();
    for (const z of [-1.5, 1.5]) {
      m.add(new THREE.TorusGeometry(R, 0.2, 6, 56), '#ffe3b4', { e: 0.35 }, { z });
      m.add(new THREE.TorusGeometry(R * 0.62, 0.14, 5, 40), '#ff7a5c', { e: 0.8 }, { z });
      for (let i = 0; i < 14; i++) m.box(0.14, R, 0.14, '#f7f1e3', (Math.cos((i / 14) * TAU) * R) / 2, (Math.sin((i / 14) * TAU) * R) / 2, z, {}, { rz: (i / 14) * TAU - Math.PI / 2 });
      for (let i = 0; i < 56; i++) m.ball(0.3, ['#ffd27a', '#ff8f6b', '#7fe8dc'][i % 3], Math.cos((i / 56) * TAU) * (R + 0.2), Math.sin((i / 56) * TAU) * (R + 0.2), z * 1.12, { e: 1 }, [1, 1, 1], 5);
    }
    m.add(new THREE.CylinderGeometry(1.2, 1.2, 4, 14), '#e86f5b', {}, { rx: Math.PI / 2 });
    this.wheel.add(new THREE.Mesh(m.build(), propMat));
    this.wheel.position.set(-110, 21, 560);
    this.group.add(this.wheel);
    const legs = new Model();
    for (const z of [-3, 3]) for (const s of [-1, 1]) legs.box(0.7, 22.4, 0.7, '#2f9e97', s * 4.6, 10.6, z, {}, { rz: s * 0.42 });
    legs.box(13, 0.8, 9, '#d9cfba', 0, 0.75, 0);
    const lm = new THREE.Mesh(legs.build(), propMat);
    lm.position.set(-110, 0, 560);
    this.group.add(lm);
    addSolid(-116.5, 555.5, -103.5, 564.5, 1.5);
    const cab = new Model();
    cab.box(1.9, 1, 1.9, '#ffffff', 0, -1.4, 0, { p: 1 });
    cab.box(2, 0.16, 2, '#fff6e2', 0, 0.35, 0);
    for (const [a, b] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) cab.box(0.1, 1.4, 0.1, '#f7f1e3', a, -0.4, b);
    cab.ball(0.16, '#fff0bd', 0, 0.2, 0, { e: 1 }, [1, 1, 1], 6);
    const im = new THREE.InstancedMesh(cab.build(), propMat, 14);
    im.frustumCulled = false;
    const col = new THREE.Color();
    for (let i = 0; i < 14; i++) im.setColorAt(i, col.set(TRIM[i % TRIM.length]));
    this.group.add(im);
    return im;
  }

  private _m = new THREE.Matrix4();
  spinWheel(t: number) {
    const a = t * 0.09;
    this.wheel.rotation.z = a;
    for (let i = 0; i < 14; i++) {
      const b = a + (i / 14) * TAU;
      this.cabins.setMatrixAt(i, this._m.makeTranslation(-110 + Math.cos(b) * 17, 21 + Math.sin(b) * 17, 560));
    }
    this.cabins.instanceMatrix.needsUpdate = true;
  }

  private beaconLights() {
    const m = new Model();
    for (const [x, y, z] of this.beacons) m.ball(0.7, '#ff3b2e', x, y, z, { e: 1 }, [1, 1, 1], 6);
    this.group.add(new THREE.Mesh(m.build(), propMat));
  }

  /* ---------- street dressing ---------- */

  private furniture() {
    const r = this.r;
    const clear = (x: number, z: number, d: number) => !Object.values(PLACES).some((p) => dist(x, z, p.sx, p.sz) < d || dist(x, z, p.x, p.z) < d);
    for (const b of BLOCKS) {
      const green = 'RVCOPD'.includes(b.kind);
      const beach = b.kind === 'H' || (b.kind === 'M' && b.r0 > 4);
      for (let side = 0; side < 4; side++) {
        const horiz = side % 2 === 0;
        const len = horiz ? b.x1 - b.x0 : b.z1 - b.z0;
        const rot = Math.atan2(DX[side], DZ[side]);
        let i = 0;
        for (let s = 9; s < len - 8; s += 7, i++) {
          const at = (k: number, o: number): [number, number] => [
            side === 1 ? b.x1 - o : side === 3 ? b.x0 + o : b.x0 + k,
            side === 2 ? b.z1 - o : side === 0 ? b.z0 + o : b.z0 + k,
          ];
          const [x, z] = at(s, 0.95);
          if (!clear(x, z, 8)) continue;
          if (i % 4 === 0) this.props.put('lamp', x, z, { rot, s: b.kind === 'D' ? 1.15 : 1 });
          else if (i % 4 === 2 && (green || beach || r() < 0.35)) this.props.put(beach ? (r() < 0.5 ? 'palm' : 'palm2') : r() < 0.7 ? 'tree' : 'tree2', x, z, { rot: r() * 6, s: 0.8 + r() * 0.35 });
          else {
            const t = r();
            if (b.kind === 'W' || b.kind === 'Y') {
              if (t < 0.2) this.props.put('crate', ...at(s, 1.4), { rot: r() });
              else if (t < 0.32) this.props.put('dumpster', ...at(s, 3.2), { rot });
              else if (t < 0.4) this.props.put('hydrant', x, z);
            } else if (t < 0.14) this.props.put('bench', ...at(s, 1.3), { rot: rot + Math.PI });
            else if (t < 0.3) this.props.put('bin', x, z);
            else if (t < 0.38) this.props.put('hydrant', x, z);
            else if (t < 0.6 && b.kind !== 'V' && b.kind !== 'F') this.props.put('meter', x, z, { rot });
            else if (t < 0.68) this.props.put('news', x, z, { rot: rot + Math.PI, tint: pick(TRIM, r()) });
            else if (t < 0.76 && (b.kind === 'D' || b.kind === 'O' || b.kind === 'H')) this.props.put('pot', ...at(s, 1.4), { rot });
          }
        }
      }
      // alley clutter
      if ('MRO'.includes(b.kind)) {
        const mz = (b.z0 + b.z1) / 2;
        for (const x of [b.x0 + 7.5, b.x1 - 7.5]) if (r() < 0.6) this.props.put('dumpster', x, mz + 0.4, { rot: Math.PI / 2, s: 0.85 });
      }
    }
    for (const [x, z, d, k] of [
      [-439.4, -50, 1, 0], [-351.4, -50, 1, 2], [60, 402, 0, 1], [-260, 402, 0, 5], [534, 60, 3, 4], [534, -190, 3, 6], [-533, 150, 1, 7], [316.6, 8, 1, 3], [200, 404, 0, 2],
    ] as [number, number, Dir, number][]) {
      this.billboard(x, CURB, z + (z > SOUTH - 2 && z < SOUTH + 3 ? 4 : 0), d, k, 12, 5.5);
      const o = 0.32 * 12;
      const zz = z + (z > SOUTH - 2 && z < SOUTH + 3 ? 4 : 0);
      for (const s of [-o, o]) addPost(x + (DX[d] ? 0 : s), zz + (DX[d] ? s : 0), 0.3, 5);
    }
  }

  private addSpot(s: Spot) {
    this.spots.add(s.x - 2, s.z - 2, s.x + 2, s.z + 2, s);
  }

  private parkingSpots() {
    const r = this.r;
    for (const e of streets) {
      const off = parkOffset(e.w);
      for (const side of [1, -1]) {
        for (let s = e.ha + 13; s < e.len - e.hb - 13; s += 6.8) {
          if (r() > (e.w > 14 ? 0.3 : 0.46)) continue;
          const x = e.a.x + DX[e.dir] * s - DZ[e.dir] * off * side;
          const z = e.a.z + DZ[e.dir] * s + DX[e.dir] * off * side;
          if (Object.values(PLACES).some((p) => dist(x, z, p.x, p.z) < 11)) continue;
          this.addSpot({ x, z, h: Math.atan2(-DX[e.dir] * side, -DZ[e.dir] * side), k: r() });
        }
      }
    }
  }
}

const out3 = (p: [number, number], y: number): [number, number, number] => [p[0], y, p[1]];
const slabAt = (p: [number, number], y: number): [number, number, number] => [p[0], y, p[1]];
