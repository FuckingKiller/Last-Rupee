import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type RGB = [number, number, number];

const cache = new Map<string, RGB>();
/** Hex to linear RGB, for baking into vertex colours. */
export function rgb(hex: string | RGB): RGB {
  if (typeof hex !== 'string') return hex;
  let c = cache.get(hex);
  if (!c) {
    const k = new THREE.Color(hex);
    c = [k.r, k.g, k.b];
    cache.set(hex, c);
  }
  return c;
}
export const shade = (c: string | RGB, k: number): RGB => {
  const r = rgb(c);
  return [r[0] * k, r[1] * k, r[2] * k];
};

/** Facade styles understood by the city shader. */
export const S = { plain: 0, home: 1, ribbon: 2, glass: 3, shop: 4, shed: 5, deco: 6, neon: 7 } as const;

/** Accumulates static, axis-aligned city geometry with per-face facade data. */
export class Geo {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  u: number[] = [];
  f: number[] = [];
  i: number[] = [];

  quad(
    a: number[],
    b: number[],
    c: number[],
    d: number[],
    nx: number,
    ny: number,
    nz: number,
    col: RGB,
    u0 = 0,
    v0 = 0,
    u1 = 1,
    v1 = 1,
    style = 0,
    seed = 0,
  ) {
    const k = this.p.length / 3;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let q = 0; q < 4; q++) {
      this.n.push(nx, ny, nz);
      this.c.push(col[0], col[1], col[2]);
      this.f.push(style, seed);
    }
    this.u.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  /** Box walls plus roof. cw/ch are the nominal window cell size in metres. */
  box(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    color: string | RGB,
    style = 0,
    seed = 0,
    cw = 3.2,
    ch = 3.3,
    roof?: string | RGB,
  ) {
    const col = rgb(color);
    const nx = Math.max(1, Math.round((x1 - x0) / cw));
    const nz = Math.max(1, Math.round((z1 - z0) / cw));
    const ny = Math.max(1, Math.round((y1 - y0) / ch));
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, col, 0, 0, nx, ny, style, seed);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, col, 0, 0, nx, ny, style, seed + 0.31);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, col, 0, 0, nz, ny, style, seed + 0.57);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, col, 0, 0, nz, ny, style, seed + 0.83);
    const rc = roof ? rgb(roof) : style === 0 || style === 7 ? col : rgb('#8d8a84');
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, rc, 0, 0, 1, 1, style === 7 ? 7 : 0, 0);
  }

  /** Box centred on x,z with an underside, for things you can see from below. */
  slab(x: number, y: number, z: number, w: number, h: number, d: number, color: string | RGB, style = 0) {
    this.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, color, style);
    const c = shade(color, 0.8);
    const [x0, x1, z0, z1] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], 0, -1, 0, c, 0, 0, 1, 1, style);
  }

  flat(x0: number, z0: number, x1: number, z1: number, y: number, color: string | RGB, uvScale = 1) {
    const s = uvScale;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 0, 1, 0, rgb(color), x0 * s, -z1 * s, x1 * s, -z0 * s);
  }

  cyl(x: number, z: number, y0: number, y1: number, r0: number, r1: number, color: string | RGB, seg = 8, style = 0) {
    const col = rgb(color);
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      const b = ((k + 1) / seg) * Math.PI * 2;
      const m = (a + b) / 2;
      const P = (t: number, r: number, y: number) => [x + Math.sin(t) * r, y, z + Math.cos(t) * r];
      this.quad(P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), P(a, r1, y1), Math.sin(m), 0, Math.cos(m), col, 0, 0, 1, 1, style);
      if (r1 > 0.01) this.quad([x, y1, z], P(a, r1, y1), P(b, r1, y1), [x, y1, z], 0, 1, 0, col, 0, 0, 1, 1, style);
    }
  }

  /** Four-sided pitched roof. */
  hip(x0: number, z0: number, x1: number, z1: number, y: number, h: number, color: string | RGB) {
    const col = rgb(color);
    const w = x1 - x0;
    const d = z1 - z0;
    const m = Math.min(w, d) / 2;
    const wide = w >= d;
    const A = wide ? [x0 + m, y + h, (z0 + z1) / 2] : [(x0 + x1) / 2, y + h, z0 + m];
    const B = wide ? [x1 - m, y + h, (z0 + z1) / 2] : [(x0 + x1) / 2, y + h, z1 - m];
    const s = Math.SQRT1_2;
    const c2 = shade(col, 0.86);
    if (wide) {
      this.quad([x0, y, z1], [x1, y, z1], B, A, 0, s, s, col);
      this.quad([x1, y, z0], [x0, y, z0], A, B, 0, s, -s, col);
      this.quad([x1, y, z1], [x1, y, z0], B, B, s, s, 0, c2);
      this.quad([x0, y, z0], [x0, y, z1], A, A, -s, s, 0, c2);
    } else {
      this.quad([x0, y, z1], [x1, y, z1], B, B, 0, s, s, c2);
      this.quad([x1, y, z0], [x0, y, z0], A, A, 0, s, -s, c2);
      this.quad([x1, y, z1], [x1, y, z0], A, B, s, s, 0, col);
      this.quad([x0, y, z0], [x0, y, z1], B, A, -s, s, 0, col);
    }
  }

  get empty() {
    return this.i.length === 0;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aFac', new THREE.Float32BufferAttribute(this.f, 2));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

export interface Finish {
  /** emission code or strength, see the model shaders */
  e?: number;
  /** roughness, 0 is a mirror */
  g?: number;
  /** 1 lets the instance colour tint this part */
  p?: number;
  /** second colour blended in towards the top of the part */
  top?: string;
}

export interface Place3 {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  s?: number | [number, number, number];
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

/** Builds one merged, vertex-coloured mesh out of primitive parts. */
export class Model {
  private list: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: string | RGB, f: Finish = {}, t: Place3 = {}, crease?: number): this {
    const s = t.s ?? 1;
    _m.compose(
      _v.set(t.x ?? 0, t.y ?? 0, t.z ?? 0),
      _q.setFromEuler(_e.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0)),
      typeof s === 'number' ? _s.set(s, s, s) : _s.set(s[0], s[1], s[2]),
    );
    let g = geo;
    g.applyMatrix4(_m);
    if (crease !== undefined) g = toCreasedNormals(g, crease);
    else if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const mat = new Float32Array(n * 3);
    const c = rgb(color);
    const c2 = f.top ? rgb(f.top) : null;
    let lo = 0;
    let hi = 1;
    if (c2) {
      g.computeBoundingBox();
      lo = g.boundingBox!.min.y;
      hi = g.boundingBox!.max.y;
    }
    for (let i = 0; i < n; i++) {
      const k = c2 ? (g.attributes.position.getY(i) - lo) / Math.max(1e-4, hi - lo) : 0;
      for (let q = 0; q < 3; q++) col[i * 3 + q] = c2 ? c[q] + (c2[q] - c[q]) * k : c[q];
      mat[i * 3] = f.e ?? 0;
      mat[i * 3 + 1] = f.g ?? 0.75;
      mat[i * 3 + 2] = f.p ?? 0;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aMat', new THREE.BufferAttribute(mat, 3));
    this.list.push(g);
    return this;
  }

  box(w: number, h: number, d: number, color: string | RGB, x = 0, y = 0, z = 0, f: Finish = {}, r: Place3 = {}): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, f, { ...r, x, y, z });
  }

  cyl(r0: number, r1: number, h: number, color: string | RGB, x = 0, y = 0, z = 0, f: Finish = {}, r: Place3 = {}, seg = 8): this {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), color, f, { ...r, x, y, z });
  }

  ball(r: number, color: string | RGB, x = 0, y = 0, z = 0, f: Finish = {}, s: [number, number, number] = [1, 1, 1], seg = 10): this {
    return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)), color, f, { x, y, z, s });
  }

  /** Raw triangles, flat shaded. */
  tris(pos: number[], color: string | RGB, f: Finish = {}): this {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return this.add(g, color, f);
  }

  /** Quad given as four corners, counter-clockwise from outside. */
  quad(a: number[], b: number[], c: number[], d: number[], color: string | RGB, f: Finish = {}): this {
    return this.tris([...a, ...b, ...c, ...a, ...c, ...d], color, f);
  }

  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.list, false)!;
    this.list = [];
    g.computeBoundingSphere();
    return g;
  }
}
