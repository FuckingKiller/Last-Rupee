import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Model, type Finish } from './geo';
import { solids, groundY, type Solid } from './layout';
import { carMat, propMat } from './shared';
import { beamTexture, shadowTexture } from './textures';
import { TAU, clamp, damp, lerp, smooth, wrapAngle } from './util';

export type CarId = 'rani' | 'auto' | 'hatch' | 'sedan' | 'muscle' | 'sport' | 'super' | 'suv' | 'van' | 'taxi' | 'cop' | 'bus';

interface Cab {
  /** z of: rear glass base, roof rear, roof front, windscreen base */
  a: number;
  b: number;
  c: number;
  d: number;
  top: number;
  tw: number;
}

interface Shape {
  W: number;
  yb: number;
  /** rear to front: z, width factor, deck height */
  deck: [number, number, number][];
  cab?: Cab;
  /** axle z */
  ax: [number, number];
  wr: number;
}

export interface CarSpec extends Shape {
  id: CarId;
  L: number;
  acc: number;
  top: number;
  grip: number;
  mass: number;
  hp: number;
}

const HATCH: Shape = {
  W: 1.7,
  yb: 0.2,
  deck: [[-1.88, 0.86, 0.8], [-1.8, 0.95, 0.94], [-1.2, 1, 0.96], [0, 1, 0.97], [0.62, 1, 0.96], [1.25, 0.985, 0.88], [1.65, 0.94, 0.81], [1.84, 0.86, 0.68]],
  cab: { a: -1.82, b: -1.42, c: 0.08, d: 0.74, top: 1.46, tw: 0.72 },
  ax: [-1.17, 1.17],
  wr: 0.3,
};
const AUTO: Shape = {
  W: 1.34,
  yb: 0.24,
  deck: [[-1.32, 0.94, 0.8], [-1.2, 1, 0.86], [0.2, 1, 0.86], [0.7, 0.86, 0.84], [1.25, 0.46, 0.78], [1.42, 0.3, 0.6]],
  ax: [-0.86, 1.08],
  wr: 0.24,
};
const SEDAN: Shape = {
  W: 1.82,
  yb: 0.2,
  deck: [[-2.25, 0.84, 0.74], [-2.17, 0.94, 0.92], [-1.5, 0.985, 0.97], [-0.6, 1, 0.97], [0.75, 1, 0.95], [1.5, 0.985, 0.86], [2, 0.94, 0.79], [2.23, 0.85, 0.64]],
  cab: { a: -1.66, b: -0.98, c: 0.12, d: 0.92, top: 1.45, tw: 0.7 },
  ax: [-1.36, 1.38],
  wr: 0.33,
};

const spec = (id: CarId, s: Shape, acc: number, top: number, grip: number, mass: number, hp: number): CarSpec => ({
  ...s,
  id,
  L: s.deck[s.deck.length - 1][0] - s.deck[0][0],
  acc,
  top,
  grip,
  mass,
  hp,
});

export const SPECS: Record<CarId, CarSpec> = {
  rani: spec('rani', AUTO, 10.5, 27, 23, 0.85, 110),
  auto: spec('auto', AUTO, 8, 22, 20, 0.8, 80),
  hatch: spec('hatch', HATCH, 9, 30, 22, 1, 100),
  sedan: spec('sedan', SEDAN, 11, 34, 23, 1.15, 130),
  taxi: spec('taxi', SEDAN, 11, 34, 23, 1.15, 130),
  cop: spec('cop', SEDAN, 15, 44, 25, 1.25, 170),
  muscle: spec(
    'muscle',
    {
      W: 1.94,
      yb: 0.2,
      deck: [[-2.38, 0.88, 0.78], [-2.3, 0.95, 0.98], [-1.5, 1, 1], [-0.5, 1, 0.97], [0.45, 1, 0.96], [1.6, 0.99, 0.92], [2.2, 0.95, 0.86], [2.36, 0.9, 0.66]],
      cab: { a: -1.78, b: -0.74, c: -0.12, d: 0.6, top: 1.37, tw: 0.68 },
      ax: [-1.42, 1.46],
      wr: 0.35,
    },
    14,
    40,
    22,
    1.25,
    150,
  ),
  sport: spec(
    'sport',
    {
      W: 1.9,
      yb: 0.16,
      deck: [[-2.17, 0.86, 0.78], [-2.08, 0.95, 0.94], [-1.3, 1, 0.93], [-0.3, 1, 0.86], [0.7, 1, 0.82], [1.4, 0.98, 0.74], [1.9, 0.93, 0.62], [2.14, 0.82, 0.48]],
      cab: { a: -1.72, b: -0.52, c: 0.04, d: 0.96, top: 1.24, tw: 0.66 },
      ax: [-1.28, 1.32],
      wr: 0.34,
    },
    17,
    48,
    28,
    1.1,
    150,
  ),
  super: spec(
    'super',
    {
      W: 2.02,
      yb: 0.13,
      deck: [[-2.22, 0.9, 0.82], [-2.14, 0.98, 0.93], [-1.3, 1, 0.92], [-0.4, 0.975, 0.8], [0.7, 0.98, 0.74], [1.4, 1, 0.66], [1.95, 0.95, 0.53], [2.2, 0.84, 0.4]],
      cab: { a: -1.52, b: -0.34, c: 0.14, d: 1.16, top: 1.14, tw: 0.62 },
      ax: [-1.32, 1.36],
      wr: 0.35,
    },
    22,
    58,
    33,
    1.15,
    170,
  ),
  suv: spec(
    'suv',
    {
      W: 1.98,
      yb: 0.28,
      deck: [[-2.4, 0.88, 0.94], [-2.32, 0.96, 1.1], [-1.4, 1, 1.13], [0, 1, 1.13], [0.9, 1, 1.1], [1.7, 0.985, 1.02], [2.2, 0.95, 0.95], [2.38, 0.88, 0.78]],
      cab: { a: -2.28, b: -1.94, c: 0.2, d: 0.98, top: 1.82, tw: 0.75 },
      ax: [-1.44, 1.46],
      wr: 0.4,
    },
    11,
    36,
    21,
    1.6,
    210,
  ),
  van: spec(
    'van',
    {
      W: 2.06,
      yb: 0.28,
      deck: [[-2.7, 0.94, 2.08], [-2.62, 0.98, 2.24], [0.9, 0.98, 2.24], [1.3, 0.97, 2.1], [1.98, 0.96, 1.24], [2.5, 0.93, 1.06], [2.7, 0.86, 0.78]],
      ax: [-1.62, 1.82],
      wr: 0.37,
    },
    8,
    28,
    18,
    1.9,
    210,
  ),
  bus: spec(
    'bus',
    {
      W: 2.5,
      yb: 0.34,
      deck: [[-5.2, 0.95, 2.76], [-5.08, 1, 2.92], [4.98, 1, 2.92], [5.12, 0.99, 2.7], [5.2, 0.96, 1.4]],
      ax: [-3, 3.3],
      wr: 0.5,
    },
    6,
    22,
    15,
    4,
    400,
  ),
};

/* ---------- bodies ---------- */

type P2 = [number, number];

/** Rounds the corners of a cross-section without letting it grow. */
const round = (p: P2[], times: number): P2[] => {
  for (let k = 0; k < times; k++) {
    const o: P2[] = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i], p[i + 1]];
      if (i) o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      if (i < p.length - 2) o.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    o.push(p[p.length - 1]);
    p = o;
  }
  return p;
};
/** Extra ribs along the length, on a curve that never overshoots, so panels bend instead of folding. */
function ribs(sec: { z: number; pts: P2[] }[], n: number) {
  const m = (v: number[], z: number[]) => {
    const d = v.slice(1).map((x, i) => (x - v[i]) / (z[i + 1] - z[i]));
    return v.map((_, i) => (i === 0 ? d[0] : i === v.length - 1 ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  };
  const z = sec.map((s) => s.z);
  const T = sec[0].pts.map((_, k) => [0, 1].map((c) => m(sec.map((s) => s.pts[k][c]), z)));
  const out: { z: number; pts: P2[] }[] = [];
  for (let i = 0; i < sec.length - 1; i++) {
    const h = z[i + 1] - z[i];
    for (let q = 0; q < n; q++) {
      const t = q / n;
      const [a, b, c, d] = [2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, -2 * t ** 3 + 3 * t * t, t ** 3 - t * t];
      out.push({ z: z[i] + h * t, pts: sec[i].pts.map((p, k) => [0, 1].map((e) => a * p[e] + b * h * T[k][e][i] + c * sec[i + 1].pts[k][e] + d * h * T[k][e][i + 1]) as P2) });
    }
  }
  out.push(sec[sec.length - 1]);
  return out;
}

function loft(sec: { z: number; pts: P2[] }[], cap = true) {
  sec = sec.map((s) => ({ z: s.z, pts: round(s.pts, 2) }));
  if (cap) sec = ribs(sec, 4);
  const pos: number[] = [];
  const n = sec[0].pts.length;
  const V = (s: number, k: number) => [sec[s].pts[k][0], sec[s].pts[k][1], sec[s].z];
  for (let s = 0; s < sec.length - 1; s++)
    for (let k = 0; k < n - 1; k++) pos.push(...V(s, k), ...V(s + 1, k), ...V(s + 1, k + 1), ...V(s, k), ...V(s + 1, k + 1), ...V(s, k + 1));
  if (cap) {
    const e = sec.length - 1;
    for (let k = 0; k < n - 1; k++) {
      pos.push(0, sec[0].pts[0][1], sec[0].z, ...V(0, k), ...V(0, k + 1));
      pos.push(0, sec[e].pts[0][1], sec[e].z, ...V(e, k + 1), ...V(e, k));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return toCreasedNormals(g, 0.62);
}

const mirror = (p: P2[]): P2[] => [...p, ...p.slice(0, -1).reverse().map(([x, y]) => [-x, y] as P2)];

export function deckAt(s: Shape, z: number): [number, number] {
  const d = s.deck;
  let i = 0;
  while (i < d.length - 2 && z > d[i + 1][0]) i++;
  const t = clamp((z - d[i][0]) / (d[i + 1][0] - d[i][0]), 0, 1);
  return [(s.W / 2) * lerp(d[i][1], d[i + 1][1], t), lerp(d[i][2], d[i + 1][2], t)];
}

const GLASS = '#0b1117';
const DARK = '#15171a';
const CHROME = '#c9cdd0';

/** The three-wheeler. The canopy takes the paint; the body stays black. */
function buildAuto(rani: boolean): THREE.BufferGeometry {
  const m = new Model();
  const body: Finish = { g: 0.4 };
  const paint: Finish = { p: 1, g: 0.4 };
  const K = '#1a1c1f';
  const sec = (z: number, w: number, y0: number, y1: number) => ({ z, pts: mirror([[-w * 0.86, y0], [-w, y0 + 0.08], [-w, y1 - 0.07], [-w * 0.9, y1], [0, y1 + 0.01]]) });
  // tub, nose cone and canopy
  m.add(loft([sec(-1.32, 0.62, 0.26, 0.86), sec(-1.24, 0.67, 0.24, 0.9), sec(-0.34, 0.67, 0.24, 0.9)]), K, body);
  m.add(loft([sec(-0.34, 0.66, 0.24, 0.36), sec(0.62, 0.63, 0.24, 0.36)]), K, body);
  m.add(loft([sec(0.6, 0.6, 0.24, 0.98), sec(0.95, 0.47, 0.24, 0.98), sec(1.28, 0.25, 0.3, 0.9), sec(1.4, 0.14, 0.38, 0.72)]), K, body);
  m.box(1.3, 0.05, 0.04, '#ffffff', 0, 0.9, -1.335, paint);
  m.add(loft([sec(-1.34, 0.6, 1.36, 1.62), sec(-1.22, 0.69, 1.42, 1.74), sec(0.3, 0.69, 1.5, 1.79), sec(0.74, 0.6, 1.5, 1.72), sec(0.84, 0.54, 1.5, 1.6)]), '#ffffff', paint);
  m.box(1.24, 0.52, 0.035, '#ffffff', 0, 1.14, -1.3, paint);
  m.box(0.6, 0.24, 0.02, GLASS, 0, 1.24, -1.325, { g: 0.1 });
  for (const q of [-1, 1]) {
    m.box(0.035, 0.68, 0.05, K, q * 0.64, 1.2, -0.42);
    m.box(0.03, 0.62, 0.04, K, q * 0.545, 1.25, 0.72, {}, { rx: -0.16 });
    // rolled side curtain
    m.cyl(0.035, 0.035, 0.85, '#ffffff', q * 0.66, 1.47, -0.84, paint, { rx: Math.PI / 2 }, 8);
    m.box(0.012, 0.09, 0.92, '#e8d9b0', q * 0.676, 0.72, -0.79);
    m.box(0.09, 0.07, 0.03, K, q * 0.52, 1.13, 0.98);
    m.box(0.1, 0.14, 0.03, '#d3202a', q * 0.52, 0.66, -1.345, { e: 2, g: 0.3 });
  }
  // windscreen
  m.quad([-0.5, 0.99, 0.86], [0.5, 0.99, 0.86], [0.49, 1.53, 0.77], [-0.49, 1.53, 0.77], '#9fb6bd', { g: 0.1 });
  m.box(1.02, 0.03, 0.03, K, 0, 1.0, 0.86);
  // seats, bars, meter
  m.box(1.16, 0.13, 0.5, '#7a2430', 0, 0.62, -0.92);
  m.box(1.16, 0.46, 0.1, '#7a2430', 0, 0.9, -1.2, {}, { rx: -0.1 });
  m.box(0.6, 0.1, 0.36, '#7a2430', 0, 0.58, 0.16);
  m.box(1.06, 0.04, 0.04, CHROME, 0, 1.0, -0.36);
  m.cyl(0.02, 0.02, 0.5, K, 0, 0.8, 0.66, {}, { rx: -0.25 }, 6);
  m.box(0.56, 0.035, 0.035, K, 0, 1.03, 0.6);
  m.box(0.1, 0.12, 0.1, '#c9cdd0', 0.42, 1.08, 0.64);
  // lamps, bumper, plate
  m.cyl(0.09, 0.09, 0.08, '#fff2d2', 0, 0.74, 1.4, { e: 1 }, { rx: Math.PI / 2 }, 14);
  m.add(new THREE.TorusGeometry(0.095, 0.014, 6, 16), CHROME, { g: 0.2 }, { y: 0.74, z: 1.44 });
  m.box(0.34, 0.04, 0.05, CHROME, 0, 0.36, 1.42, { g: 0.3 });
  m.box(0.36, 0.1, 0.02, '#f2d24a', 0, 0.42, -1.345);
  // mudguard
  m.add(new THREE.TorusGeometry(0.29, 0.05, 6, 12, Math.PI), K, body, { y: 0.24, z: 1.08, ry: Math.PI / 2 });
  if (rani) {
    // Chrome edging, canopy fasteners, rear garland, reflectors and luggage rails.
    m.box(.66,.283,.024,'#35292a',0,1.235,-1.334)
    m.box(.615,.239,.014,'#527283',0,1.235,-1.355,{g:.1})
    m.box(.596,.165,.009,'#182229',0,1.207,-1.369,{g:.11})
    for(const q of [-1,1]){
      m.box(.046,.51,.038,CHROME,q*.602,1.145,-1.337,{g:.14})
      m.box(.22,.034,.024,'#ab2026',q*.461,1.015,-1.345)
      m.box(.21,.016,.02,'#fee697',q*.461,1.045,-1.35)
      for(let i=0;i<6;i++)m.ball(.016,'#caa56d',q*.552,.95+i*.083,-1.34,{g:.1},[1,1,.6],6)
      m.box(.051,.028,1.27,CHROME,q*.48,1.8,-.3,{g:.25})
      m.box(.041,.115,.041,K,q*.48,1.744,-.92)
      m.box(.041,.115,.041,K,q*.48,1.744,.33)
      m.box(.13,.19,.04,'#2a2020',q*.52,.67,-1.327)
      m.box(.16,.026,.031,'#e6bd4f',q*.455,.428,-1.337)
      m.cyl(.015,.033,.127,'#ae1e28',q*.6,1.088,-1.393,{},{},6)
    }
    for(let i=0;i<3;i++)m.box(1.02,.024,.035,CHROME,0,1.819,-.89+i*.53,{g:.24})
    for(let i=0;i<17;i++){
      const q=i/16
      m.ball(.027,i%3===0?'#e84519':'#ffd765',q*1.18-.59,1.455-.06*Math.sin(q*Math.PI),-1.376,{e:1},[1,1,1],6)
    }
    for (let i=0;i<5;i++) m.box(.59,.022,.024,'#51555a',0,.55+.056*i,-1.357,{g:.2});
    m.box(1.29,.045,.045,CHROME,0,.3,-1.35,{g:.18});
    for(const side of [-1,1]){
      m.box(.12,.04,.036,'#fd9824',side*.52,.77,-1.35,{e:1});
      m.box(.04,.095,.06,CHROME,side*.5,.31,-1.37,{g:.2});
      m.cyl(.012,.012,.43,CHROME,side*.62,1.19,.9,{}, {rz:side*.44},6);
      m.box(.12,.17,.052,'#252526',side*.72,1.38,.9);
    }
    // what a son inherits: flowers, tassels, a hand-painted band, fairy lights
    m.box(1.38, 0.05, 1.5, '#b3202a', 0, 1.51, -0.46);
    for (let i = 0; i < 9; i++) m.ball(0.035, i % 2 ? '#f08a1a' : '#ffd21f', -0.4 + i * 0.1, 0.99 - Math.sin((i / 8) * Math.PI) * 0.07, 0.9 - Math.abs(i - 4) * 0.01, {}, [1, 1, 1], 7);
    for (const q of [-1, 1]) {
      for (let i = 0; i < 5; i++) m.ball(0.028, ['#17797b', '#ffd21f', '#d9408a'][i % 3], q * 0.682, 0.56, -1.12 + i * 0.16, {}, [0.4, 1, 1], 7);
      m.cyl(0.012, 0.028, 0.16, '#d9408a', q * 0.56, 1.36, 0.7, {}, {}, 6);
      for (let i = 0; i < 9; i++) m.ball(0.018, i % 2 ? '#ffb347' : '#ff6a8a', q * 0.692, 1.5, -1.15 + i * 0.17, { e: 1 }, [1, 1, 1], 5);
    }
    m.box(0.52, 0.12, 0.012, '#ffd21f', 0, 0.98, -1.325);
  } else {
    // somebody else's father at the bars
    m.add(new THREE.CapsuleGeometry(0.17, 0.32, 4, 10), '#a08b62', {}, { y: 0.98, z: 0.14, s: [1.15, 1, 0.8] });
    m.ball(0.105, '#8f5f3f', 0, 1.36, 0.18, {}, [0.95, 1.2, 1], 12);
    m.add(new THREE.SphereGeometry(0.112, 12, 8, 0, TAU, 0, 1.5), '#17110e', {}, { y: 1.38, z: 0.165, rx: -0.25 });
    for (const q of [-1, 1]) {
      m.add(new THREE.CapsuleGeometry(0.045, 0.4, 3, 7), '#a08b62', {}, { x: q * 0.23, y: 1.04, z: 0.38, rx: 1.35, rz: q * 0.12 });
      m.add(new THREE.CapsuleGeometry(0.07, 0.34, 3, 7), '#3a3d47', {}, { x: q * 0.13, y: 0.66, z: 0.34, rx: 1.5 });
    }
  }
  return m.build();
}

function buildCar(id: CarId): THREE.BufferGeometry {
  if (id === 'rani' || id === 'auto') return buildAuto(id === 'rani');
  const s = SPECS[id];
  const m = new Model();
  const paint: Finish = { p: 1, g: 0.24 };
  const glass: Finish = { g: 0.08 };
  const W2 = s.W / 2;
  const first = s.deck[0][0];
  const last = s.deck[s.deck.length - 1][0];
  const L = s.L;

  m.add(
    loft(
      s.deck.map(([z, w, y]) => {
        const h = W2 * w;
        return {
          z,
          pts: mirror([
            [-h * 0.9, s.yb],
            [-h * 0.985, s.yb + 0.1],
            [-h, s.yb + (y - s.yb) * 0.52],
            [-h * 0.965, y - Math.min(0.1, (y - s.yb) * 0.25)],
            [-h * 0.87, y - 0.012],
            [0, y + 0.02],
          ]),
        };
      }),
    ),
    '#ffffff',
    paint,
  );
  // underside and sills
  m.box(s.W * 0.86, 0.1, L * 0.94, DARK, 0, s.yb + 0.02, 0);

  // wheel arches
  for (const z of s.ax) {
    const [hw] = deckAt(s, z);
    const R = s.wr * 1.2;
    for (const q of [-1, 1]) {
      const x = q * (hw + 0.006);
      const c = new THREE.CircleGeometry(R, 24, 0, Math.PI);
      m.add(c, DARK, { g: 0.95 }, { x, y: s.wr, z, ry: (q * Math.PI) / 2 });
      if (s.wr > s.yb) m.box(0.004, s.wr - s.yb, R * 2, DARK, x, (s.wr + s.yb) / 2, z, { g: 0.95 });
      m.add(new THREE.TorusGeometry(R + 0.005, 0.05, 8, 22, Math.PI), '#ffffff', paint, { x: q * (hw - 0.03), y: s.wr, z, ry: (q * Math.PI) / 2 });
    }
  }

  const door = (z0: number, z1: number, y0: number, y1: number, color: string, f: Finish, sides = [-1, 1]) => {
    for (const q of sides) {
      const [h0] = deckAt(s, z0);
      const [h1] = deckAt(s, z1);
      const a = q * (h0 + 0.008);
      const b = q * (h1 + 0.008);
      if (q > 0) m.quad([b, y0, z1], [a, y0, z0], [a, y1, z0], [b, y1, z1], color, f);
      else m.quad([a, y0, z0], [b, y0, z1], [b, y1, z1], [a, y1, z0], color, f);
    }
  };

  const c = s.cab;
  if (c) {
    const [, ya] = deckAt(s, c.a);
    const [, yb] = deckAt(s, c.b);
    const [, yc] = deckAt(s, c.c);
    const [, yd] = deckAt(s, c.d);
    const bw = W2 * 0.865;
    const tw = W2 * c.tw;
    const low = (y: number, w = bw): P2[] => mirror([[-w, y - 0.03], [-w * 0.985, y], [-w * 0.92, y + 0.008], [0, y + 0.022]]);
    const roof = (y: number, t: number): P2[] => mirror([[-bw, y - 0.03], [-tw - 0.035, t - 0.1], [-tw + 0.07, t - 0.012], [0, t + 0.018]]);
    m.add(
      loft(
        [
          { z: c.a, pts: low(ya) },
          { z: c.b, pts: roof(yb, c.top - 0.03) },
          { z: (c.b + c.c) / 2, pts: roof((yb + yc) / 2, c.top) },
          { z: c.c, pts: roof(yc, c.top - 0.025) },
          { z: c.d, pts: low(yd, bw * 0.97) },
        ],
        false,
      ),
      '#ffffff',
      paint,
    );
    // screens
    const pane = (z0: number, y0: number, z1: number, y1: number, back: boolean) => {
      const at = (t: number, q: number) => {
        const w = lerp(bw * 0.93, tw - 0.02, t) * q;
        const nz = back ? -1 : 1;
        const dy = y1 - y0;
        const dz = Math.abs(z1 - z0);
        const l = Math.hypot(dy, dz);
        return [w, lerp(y0, y1, t) + (dz / l) * 0.016, lerp(z0, z1, t) + (nz * dy * 0.016) / l];
      };
      const e = back ? -1 : 1;
      m.quad(at(0.1, -e), at(0.1, e), at(0.9, e), at(0.9, -e), GLASS, glass);
    };
    pane(c.d, yd + 0.01, c.c, c.top - 0.025, false);
    pane(c.a, ya + 0.01, c.b, c.top - 0.03, true);
    // side glass
    const mid = lerp(c.b, c.c, 0.56);
    const y0 = Math.max(yb, yc) + 0.055;
    const y1 = c.top - 0.115;
    const xAt = (y: number) => lerp(bw, tw + 0.035, clamp((y - yc) / (c.top - 0.1 - yc), 0, 1)) + 0.012;
    const win = (b0: number, b1: number, t0: number, t1: number) => {
      const xb = xAt(y0);
      const xt = xAt(y1);
      m.quad([xb, y0, b1], [xb, y0, b0], [xt, y1, t0], [xt, y1, t1], GLASS, glass);
      m.quad([-xb, y0, b0], [-xb, y0, b1], [-xt, y1, t1], [-xt, y1, t0], GLASS, glass);
    };
    win(lerp(c.a, c.b, 0.42), mid - 0.05, c.b + 0.02, mid - 0.05);
    win(mid + 0.05, lerp(c.d, c.c, 0.2), mid + 0.05, c.c - 0.02);
    // seams, handles, mirrors
    for (const z of [mid, lerp(c.d, c.c, 0.12), lerp(c.a, c.b, 0.9)]) door(z - 0.008, z + 0.008, s.yb + 0.12, deckAt(s, z)[1] - 0.09, '#0c0d0f', { g: 0.9 });
    for (const q of [-1, 1]) {
      m.box(0.03, 0.035, 0.17, CHROME, q * (deckAt(s, mid)[0] + 0.012), yb - 0.17, mid + 0.17, { g: 0.3 });
      m.box(0.2, 0.13, 0.1, '#ffffff', q * (bw + 0.14), yd + 0.11, c.d - 0.2, paint);
    }
    door(s.ax[0] + s.wr * 1.3, s.ax[1] - s.wr * 1.3, s.yb + 0.03, s.yb + 0.12, DARK, { g: 0.8 });
  }

  // noses and tails
  const [fw, fy] = deckAt(s, last);
  const [rw, ry] = deckAt(s, first);
  const big = id === 'van' || id === 'bus';
  const ly = big ? (id === 'bus' ? 0.86 : 0.78) : fy - 0.09;
  const lw = big ? 0.3 : fw * 0.42;
  for (const q of [-1, 1]) {
    m.box(lw + 0.05, 0.17, 0.05, DARK, q * (fw - lw * 0.62), ly, last + 0.008, { g: 0.4 });
    m.box(lw, 0.12, 0.06, '#fff2d2', q * (fw - lw * 0.62), ly, last + 0.02, { e: 1, g: 0.2 });
    m.box(0.16, 0.05, 0.05, '#ff9a2e', q * (fw - 0.12), ly - 0.15, last + 0.01, { g: 0.3 });
    const ty = big ? 1.1 : ry - 0.1;
    m.box(rw * 0.42, big ? 0.3 : 0.13, 0.05, '#d3202a', q * (rw - rw * 0.25), ty, first - 0.02, { e: 2, g: 0.3 });
  }
  m.box(fw * 0.92, 0.13, 0.04, DARK, 0, ly - 0.02, last + 0.012, { g: 0.5 });
  m.box(fw * 2.02, 0.17, 0.16, '#ffffff', 0, s.yb + 0.13, last - 0.02, paint);
  m.box(fw * 1.3, 0.09, 0.05, DARK, 0, s.yb + 0.12, last + 0.07, { g: 0.8 });
  m.box(rw * 2.02, 0.17, 0.16, '#ffffff', 0, s.yb + 0.13, first + 0.02, paint);
  m.box(0.4, 0.13, 0.02, '#efe9d8', 0, s.yb + (big ? 0.34 : 0.3), first - 0.035);
  for (const q of id === 'muscle' || id === 'super' || id === 'sport' ? [-1, 1] : [1]) m.cyl(0.05, 0.05, 0.18, CHROME, q * rw * 0.62, s.yb + 0.04, first - 0.04, { g: 0.2 }, { rx: Math.PI / 2 }, 8);

  const stripe = (x0: number, x1: number, col: string) => {
    const run = (z0: number, z1: number, f: (z: number) => number) => {
      for (const q of [-1, 1]) {
        const [a, b] = q < 0 ? [-x1, -x0] : [x0, x1];
        m.quad([a, f(z1), z1], [b, f(z1), z1], [b, f(z0), z0], [a, f(z0), z0], col, { g: 0.3 });
      }
    };
    for (let i = 0; i < s.deck.length - 1; i++) {
      const [z0] = s.deck[i];
      const [z1] = s.deck[i + 1];
      const ys = (z: number) => deckAt(s, z)[1] + 0.024;
      const [lo, hi] = c ? [c.a, c.d] : [99, 99];
      if (z1 <= lo) run(z0, z1, ys);
      else if (z0 >= hi) run(z0, z1, ys);
      else {
        if (z0 < lo) run(z0, lo, ys);
        if (z1 > hi) run(hi, z1, ys);
      }
    }
    if (c) {
      run(c.b, (c.b + c.c) / 2, (z) => lerp(c.top - 0.03, c.top, (z - c.b) / ((c.c - c.b) / 2)) + 0.024);
      run((c.b + c.c) / 2, c.c, (z) => lerp(c.top - 0.025, c.top, (c.c - z) / ((c.c - c.b) / 2)) + 0.024);
    }
  };

  switch (id) {
    case 'taxi':
      m.box(1.2, 0.03, 1.08, '#f2b81f', 0, c!.top + 0.012, -0.44, { g: 0.3 });
      m.box(0.62, 0.2, 0.26, '#ffd36b', 0, c!.top + 0.12, -0.36, { e: 3 });
      for (let i = 0; i < 15; i++) for (const k of [0, 1]) if ((i + k) % 2) door(-0.95 + i * 0.13, -0.82 + i * 0.13, 0.62 + k * 0.08, 0.7 + k * 0.08, '#f2b81f', { g: 0.4 });
      break;
    case 'cop':
      door(-0.95, 0.86, s.yb + 0.14, 0.87, '#f1f3f4', { g: 0.28 });
      m.box(1.16, 0.09, 0.28, '#1a1c1f', 0, c!.top + 0.05, -0.36);
      m.box(0.46, 0.13, 0.24, '#ff2a2a', -0.33, c!.top + 0.13, -0.36, { e: 5 });
      m.box(0.46, 0.13, 0.24, '#2a6bff', 0.33, c!.top + 0.13, -0.36, { e: 6 });
      m.box(1.1, 0.3, 0.07, DARK, 0, 0.56, last + 0.1);
      break;
    case 'muscle':
      stripe(0.1, 0.34, '#f4efe2');
      m.box(0.52, 0.12, 0.7, '#ffffff', 0, 1.02, 1.25, paint);
      m.box(0.44, 0.07, 0.03, DARK, 0, 1.03, 1.61);
      m.box(1.62, 0.05, 0.26, '#ffffff', 0, 1.08, -2.16, paint);
      break;
    case 'sport':
      m.box(1.5, 0.045, 0.3, '#ffffff', 0, 1.12, -1.98, paint);
      for (const q of [-1, 1]) m.box(0.06, 0.2, 0.2, DARK, q * 0.62, 1.02, -1.98);
      door(-0.86, -0.42, 0.44, 0.68, DARK, { g: 0.7 });
      break;
    case 'super':
      m.box(1.78, 0.05, 0.36, DARK, 0, 1.24, -2.02, { g: 0.3 });
      for (const q of [-1, 1]) {
        m.box(0.05, 0.34, 0.26, DARK, q * 0.62, 1.07, -2.02);
        m.box(0.04, 0.24, 0.42, DARK, q * 0.88, 1.22, -2.02);
      }
      door(-0.95, -0.4, 0.38, 0.74, DARK, { g: 0.6 });
      m.box(1.5, 0.16, 0.2, DARK, 0, 0.22, first - 0.02, { g: 0.8 });
      m.box(1.9, 0.03, 0.34, DARK, 0, 0.13, last + 0.02, { g: 0.6 });
      stripe(0.02, 0.1, '#17181a');
      break;
    case 'suv':
      for (const q of [-1, 1]) m.box(0.05, 0.05, 1.7, DARK, q * 0.62, c!.top + 0.05, -0.9);
      break;
    case 'van': {
      const at = (t: number, q: number) => [q * 0.9, lerp(1.27, 2.06, t) + 0.012, lerp(1.98, 1.33, t) + 0.016];
      m.quad(at(0.06, -1), at(0.06, 1), at(0.94, 1), at(0.94, -1), GLASS, glass);
      door(0.62, 1.5, 1.28, 1.92, GLASS, glass);
      door(-2.4, 0.4, 1.0, 1.5, '#e8e2d4', { g: 0.5 });
      for (const q of [-1, 1]) m.box(0.16, 0.26, 0.1, DARK, q * 1.13, 1.52, 1.72);
      m.box(1.6, 0.6, 0.02, GLASS, 0, 1.7, first - 0.02, glass);
      break;
    }
    case 'bus': {
      for (let i = 0; i < 7; i++) door(-4.7 + i * 1.28, -3.56 + i * 1.28, 1.35, 2.35, GLASS, glass);
      m.quad([-1.12, 1.3, 5.2], [1.12, 1.3, 5.2], [1.14, 2.5, 5.16], [-1.14, 2.5, 5.16], GLASS, glass);
      m.box(1.7, 0.24, 0.05, '#ffb63d', 0, 2.72, 5.12, { e: 3 });
      door(-5, 4.9, 0.86, 1.06, '#f3ead6', { g: 0.4 });
      m.box(1.7, 0.7, 0.02, GLASS, 0, 1.9, first - 0.02, glass);
      break;
    }
  }
  return m.build();
}

function wheelGeo() {
  const m = new Model();
  const r = Math.PI / 2;
  m.add(new THREE.CylinderGeometry(1, 1, 0.72, 32), '#1a1b1d', {}, { rz: r });
  m.add(new THREE.CylinderGeometry(0.64, 0.64, 0.74, 28), '#b9bec2', {}, { rz: r });
  m.add(new THREE.CylinderGeometry(0.5, 0.5, 0.76, 28), '#43484c', {}, { rz: r });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    m.box(0.79, 0.62, 0.15, '#cdd2d5', 0, Math.cos(a) * 0.31, Math.sin(a) * 0.31, {}, { rx: a });
  }
  m.add(new THREE.CylinderGeometry(0.13, 0.13, 0.82, 8), '#e3e6e8', {}, { rz: r });
  return m.build();
}

/* ---------- physics ---------- */

export type Role = 'player' | 'traffic' | 'parked' | 'cop' | 'racer' | 'thug' | 'show';

export class Car {
  spec: CarSpec;
  color: THREE.Color;
  role: Role = 'parked';
  x = 0;
  y = 0;
  z = 0;
  h = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  /** yaw rate */
  r = 0;
  // controls
  thr = 0;
  brk = 0;
  str = 0;
  hand = false;
  boost = false;
  // state
  steer = 0;
  loose = 0;
  f = 0;
  lat = 0;
  skid = 0;
  grounded = true;
  air = 0;
  landed = 0;
  gp = 0;
  bp = 0;
  br = 0;
  private bpv = 0;
  private brv = 0;
  spin = 0;
  hp: number;
  dead = false;
  lights = 0;
  brakeLit = 0;
  siren = false;
  /** true while traffic moves it along a lane rather than physics */
  rail = false;
  tune = { acc: 1, top: 1, grip: 1, armor: 0 };
  hidden = false;

  constructor(
    public id: CarId,
    color: string,
  ) {
    this.spec = SPECS[id];
    this.color = new THREE.Color(color);
    this.hp = this.spec.hp;
  }

  get speed() {
    return Math.hypot(this.vx, this.vz);
  }

  put(x: number, z: number, h: number) {
    this.x = x;
    this.z = z;
    this.h = h;
    this.y = groundY(x, z);
    this.vx = this.vy = this.vz = this.r = this.f = this.lat = this.steer = this.loose = 0;
    this.thr = this.brk = this.str = 0;
    this.hand = this.boost = false;
    this.grounded = true;
    this.gp = this.bp = this.br = 0;
    return this;
  }

  /** Returns the size of a head-on bump against a ledge, if any. */
  step(dt: number): number {
    const q = this.spec;
    const s = Math.sin(this.h);
    const k = Math.cos(this.h);
    let f = this.vx * s + this.vz * k;
    let l = -this.vx * k + this.vz * s;
    const f0 = f;
    this.landed = 0;
    const top = q.top * this.tune.top * (this.boost ? 1.45 : 1);
    if (this.grounded) {
      const acc = q.acc * this.tune.acc * (this.boost ? 3 : 1);
      if (this.thr > 0) {
        if (f < -1) f += 22 * this.thr * dt;
        else f += acc * this.thr * clamp(1 - (Math.max(0, f) / top) ** 2, -0.4, 1) * dt;
      }
      if (this.brk > 0) {
        if (f > 0.6) f -= Math.min(f, 27 * this.brk * dt);
        else f -= 9 * this.brk * clamp(1 + f / 9, 0, 1) * dt;
      }
      if (this.thr === 0 && this.brk === 0) f -= Math.sign(f) * Math.min(Math.abs(f), (1.6 + Math.abs(f) * 0.08) * dt);
      if (this.hand) f -= Math.sign(f) * Math.min(Math.abs(f), 4 * dt);
      if (f > top) f = damp(f, top, 1.3, dt);

      const sp = Math.abs(f);
      const lock = lerp(0.6, 0.13, smooth(0, 40, sp));
      this.steer = damp(this.steer, this.str * lock, this.str === 0 ? 13 : 8.5, dt);
      const slip = Math.atan2(Math.abs(l), sp + 2);
      // the handbrake breaks the tail loose; power and steering keep it there
      if (this.hand && sp > 5) this.loose = 1;
      else {
        const hold = this.thr > 0.6 && slip > 0.22 && Math.abs(this.str) > 0.3 && sp > 8;
        this.loose = Math.max(0, this.loose - dt * (hold ? 0.3 : 1.9));
      }
      const g = q.grip * this.tune.grip;
      const wb = q.ax[1] - q.ax[0];
      let yaw = (f / wb) * Math.tan(this.steer);
      const lim = (g * lerp(1, 1.5, this.loose)) / Math.max(4, sp);
      yaw = clamp(yaw, -lim, lim) * lerp(1, 1.12, this.loose);
      // drift assist: past about 35 degrees the nose stops digging in, so a slide holds instead of spinning
      if (yaw * l < 0) yaw *= lerp(1, 0.06, smooth(0.42, 0.86, slip));
      this.r = damp(this.r, -yaw, lerp(10, 6, this.loose), dt);
      const mu = g * lerp(1.3, 0.56, this.loose) * dt;
      l += clamp(l * Math.exp(-lerp(9.5, 1.7, this.loose) * dt) - l, -mu, mu);
      this.skid = Math.max(
        smooth(0.2, 0.55, slip) * smooth(4, 9, sp),
        this.brk > 0.8 && f > 9 ? 0.55 : 0,
        this.hand && sp > 5 ? 0.6 : 0,
        this.thr > 0.9 && f > 0.5 && f < 7 && q.acc > 12 ? 0.5 : 0,
      );
    } else {
      this.skid = 0;
      this.r *= Math.exp(-0.5 * dt);
    }

    this.vx = f * s - l * k;
    this.vz = f * k + l * s;
    this.f = f;
    this.lat = l;
    this.h = wrapAngle(this.h + this.r * dt);

    const ox = this.x;
    const oz = this.z;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const hb = (q.ax[1] - q.ax[0]) / 2;
    let gf = groundY(this.x + s * hb, this.z + k * hb);
    let gr = groundY(this.x - s * hb, this.z - k * hb);
    let gy = groundY(this.x, this.z);
    let bump = 0;
    const ledge = 0.95;
    if (Math.max(gy, f > 0 ? gf : gr) - this.y > ledge) {
      bump = Math.abs(f);
      this.x = ox;
      this.z = oz;
      this.vx *= -0.25;
      this.vz *= -0.25;
      gf = groundY(ox + s * hb, oz + k * hb);
      gr = groundY(ox - s * hb, oz - k * hb);
      gy = groundY(ox, oz);
    }
    const base = Math.max(gy, (gf + gr) / 2);
    if (this.grounded) {
      if (base < this.y - 0.32) {
        this.grounded = false;
        this.air = 0;
        this.vy = clamp(this.vy, -2, 13);
      } else {
        const ny = damp(this.y, base, 20, dt);
        this.vy = damp(this.vy, (ny - this.y) / dt, 22, dt);
        this.y = ny;
        this.gp = damp(this.gp, -Math.atan2(gf - gr, hb * 2), 16, dt);
      }
    }
    if (!this.grounded) {
      this.air += dt;
      this.vy -= 20 * dt;
      this.y += this.vy * dt;
      this.gp = damp(this.gp, -Math.atan2(this.vy, Math.max(8, Math.abs(f))) * 0.55, 3, dt);
      if (this.y <= base) {
        this.y = base;
        this.grounded = true;
        this.landed = Math.max(0.01, -this.vy);
        this.bpv += this.vy * 0.05;
        this.vy = 0;
      }
    }

    const af = (f - f0) / Math.max(dt, 1e-4);
    this.bpv += ((clamp(-af * 0.0042, -0.06, 0.075) - this.bp) * 120 - this.bpv * 11) * dt;
    this.bp += this.bpv * dt;
    this.brv += ((clamp(f * this.r * 0.0042, -0.1, 0.1) - this.br) * 110 - this.brv * 10) * dt;
    this.br += this.brv * dt;
    this.spin = (this.spin + (f / q.wr) * dt) % TAU;
    this.brakeLit = damp(this.brakeLit, this.brk > 0.1 || this.hand ? 1 : 0, 18, dt);
    return bump;
  }

  hurt(n: number) {
    this.hp = Math.max(0, this.hp - n * (1 - this.tune.armor));
    if (this.hp <= 0) this.dead = true;
  }
}

const near: Solid[] = [];

/** Pushes a car out of buildings and posts. Returns the hardest normal impact speed. */
export function collideStatic(c: Car): number {
  const s = Math.sin(c.h);
  const k = Math.cos(c.h);
  const R = c.spec.W * 0.48;
  const off = c.spec.L / 2 - R;
  solids.near(c.x, c.z, c.spec.L / 2 + 1, near);
  if (!near.length) return 0;
  let worst = 0;
  const rings = c.spec.L > 7 ? [off, off / 2, 0, -off / 2, -off] : [off, 0, -off];
  for (const o of rings) {
    let px = c.x + s * o;
    let pz = c.z + k * o;
    for (const b of near) {
      if (c.y > b.h - 0.25 || c.y + 1.2 < b.b) continue;
      let nx: number;
      let nz: number;
      let d: number;
      if (b.round) {
        const dx = px - (b.x0 + b.x1) / 2;
        const dz = pz - (b.z0 + b.z1) / 2;
        const D = Math.hypot(dx, dz) || 1e-4;
        d = D - b.round;
        if (d >= R) continue;
        nx = dx / D;
        nz = dz / D;
      } else {
        const dx = px - clamp(px, b.x0, b.x1);
        const dz = pz - clamp(pz, b.z0, b.z1);
        const D = Math.hypot(dx, dz);
        if (D >= R) continue;
        if (D > 1e-4) {
          nx = dx / D;
          nz = dz / D;
          d = D;
        } else {
          const e = [px - b.x0, b.x1 - px, pz - b.z0, b.z1 - pz];
          const m = Math.min(...e);
          nx = m === e[0] ? -1 : m === e[1] ? 1 : 0;
          nz = nx ? 0 : m === e[2] ? -1 : 1;
          d = -m;
        }
      }
      const pen = R - d;
      c.x += nx * pen;
      c.z += nz * pen;
      px += nx * pen;
      pz += nz * pen;
      const vn = c.vx * nx + c.vz * nz;
      if (vn < 0) {
        c.vx -= nx * vn * 1.2;
        c.vz -= nz * vn * 1.2;
        const vt = c.vx * -nz + c.vz * nx;
        c.vx += nz * vt * 0.04;
        c.vz -= nx * vt * 0.04;
        c.r += (k * o * nx - s * o * nz) * -vn * 0.11;
        worst = Math.max(worst, -vn);
      }
    }
  }
  c.r = clamp(c.r, -4, 4);
  return worst;
}

/** Resolves an overlap between two cars. Returns closing speed. */
export function collideCars(a: Car, b: Car): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const reach = (a.spec.L + b.spec.L) / 2 + 0.2;
  if (dx * dx + dz * dz > reach * reach || Math.abs(a.y - b.y) > 1.5) return 0;
  const ra = a.spec.W * 0.49;
  const rb = b.spec.W * 0.49;
  const oa = a.spec.L / 2 - ra;
  const ob = b.spec.L / 2 - rb;
  const [as, ak, bs, bk] = [Math.sin(a.h), Math.cos(a.h), Math.sin(b.h), Math.cos(b.h)];
  let pen = 0;
  let nx = 0;
  let nz = 0;
  let ta = 0;
  let tb = 0;
  // Cover long buses with overlapping hull discs, including the side doors.
  const ar = Math.max(1, Math.ceil(oa / (ra * 1.3)));
  const br = Math.max(1, Math.ceil(ob / (rb * 1.3)));
  for (let ai = -ar; ai <= ar; ai++)
    for (let bi = -br; bi <= br; bi++) {
      const i = ai / ar, j = bi / br;
      const ex = b.x + bs * ob * j - (a.x + as * oa * i);
      const ez = b.z + bk * ob * j - (a.z + ak * oa * i);
      const d = Math.hypot(ex, ez) || 1e-3;
      const p = ra + rb - d;
      if (p > pen) {
        pen = p;
        nx = ex || ez ? ex / d : ak;
        nz = ex || ez ? ez / d : -as;
        ta = oa * i;
        tb = ob * j;
      }
    }
  if (pen <= 0) return 0;
  const ma = a.spec.mass;
  const mb = b.spec.mass;
  const t = ma + mb;
  a.x -= (nx * pen * mb) / t;
  a.z -= (nz * pen * mb) / t;
  b.x += (nx * pen * ma) / t;
  b.z += (nz * pen * ma) / t;
  const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  if (rv >= 0) return 0;
  const j = (-rv * 1.25) / (1 / ma + 1 / mb);
  a.vx -= (nx * j) / ma;
  a.vz -= (nz * j) / ma;
  b.vx += (nx * j) / mb;
  b.vz += (nz * j) / mb;
  a.r = clamp(a.r - ((ak * ta * nx - as * ta * nz) * j * 0.09) / ma, -4, 4);
  b.r = clamp(b.r + ((bk * tb * nx - bs * tb * nz) * j * 0.13) / mb, -4, 4);
  return -rv;
}

/* ---------- rendering ---------- */

const CAP = 46;
const _m = new THREE.Matrix4();
const _w = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const _s = new THREE.Vector3();

/** Draws every car in the world: one instanced mesh per body, one for all wheels, one for shadows, one for beams. */
export class CarPool {
  group = new THREE.Group();
  private kinds = new Map<CarId, { mesh: THREE.InstancedMesh; st: THREE.InstancedBufferAttribute; n: number }>();
  private wheels: THREE.InstancedMesh;
  private blobs: THREE.InstancedMesh;
  private beams: THREE.InstancedMesh;

  constructor(shadows: boolean) {
    for (const id of Object.keys(SPECS) as CarId[]) {
      const cap = id === 'rani' ? 10 : id === 'bus' ? 8 : CAP;
      const geo = buildCar(id);
      const st = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
      st.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aCar', st);
      const mesh = new THREE.InstancedMesh(geo, carMat, cap);
      mesh.frustumCulled = false;
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      mesh.setColorAt(0, new THREE.Color('#fff'));
      mesh.count = 0;
      this.kinds.set(id, { mesh, st, n: 0 });
      this.group.add(mesh);
    }
    this.wheels = new THREE.InstancedMesh(wheelGeo(), propMat, 480);
    this.wheels.frustumCulled = false;
    this.wheels.castShadow = shadows;
    this.wheels.count = 0;
    const flat = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.blobs = new THREE.InstancedMesh(
      flat(),
      new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      120,
    );
    this.beams = new THREE.InstancedMesh(
      flat().translate(0, 0, -0.5),
      new THREE.MeshBasicMaterial({ map: beamTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: false }),
      90,
    );
    this.blobs.frustumCulled = this.beams.frustumCulled = false;
    this.beams.renderOrder = 3;
    this.blobs.renderOrder = 2;
    this.group.add(this.wheels, this.blobs, this.beams);
  }

  sync(cars: Iterable<Car>, night: number) {
    for (const k of this.kinds.values()) k.n = 0;
    let wn = 0;
    let bn = 0;
    let ln = 0;
    for (const c of cars) {
      if (c.hidden) continue;
      const k = this.kinds.get(c.id)!;
      if (k.n >= k.mesh.instanceMatrix.count) continue;
      const q = c.spec;
      _p.set(c.x, c.y, c.z);
      _q.setFromEuler(_e.set(c.gp + c.bp, c.h, c.br, 'YXZ'));
      _m.compose(_p, _q, _one);
      k.mesh.setMatrixAt(k.n, _m);
      k.mesh.setColorAt(k.n, c.color);
      const on = c.siren ? 1 : c.role === 'parked' || c.dead ? 0 : c.role === 'show' ? 0.4 : c.lights;
      k.st.setXY(k.n, c.brakeLit * (c.dead ? 0 : 1), on);
      k.n++;

      if (wn + 4 <= 480) {
        _q.setFromEuler(_e.set(c.gp, c.h, 0, 'YXZ'));
        for (let i = 0; i < 4; i++) {
          const front = i > 1;
          const side = i % 2 ? 1 : -1;
          const z = q.ax[front ? 1 : 0];
          const hw = deckAt(q, z)[0];
          const trike = front && q.W < 1.4;
          if (trike && side < 0) continue;
          _p2.set(trike ? 0 : side * (hw - q.wr * 0.3), q.wr, z).applyQuaternion(_q).add(_p);
          _q2.setFromEuler(_e.set(side * c.spin, (front ? -c.steer : 0) + (side < 0 ? Math.PI : 0), 0, 'YXZ'));
          _q2.premultiply(_q);
          _w.compose(_p2, _q2, _s.set(q.wr, q.wr, q.wr));
          this.wheels.setMatrixAt(wn++, _w);
        }
      }
      if (bn < 120) {
        const gy = groundY(c.x, c.z);
        const up = Math.max(0, c.y - gy);
        _q.setFromEuler(_e.set(up > 0.4 ? 0 : c.gp, c.h, 0, 'YXZ'));
        _m.compose(_p2.set(c.x, (up > 0.4 ? gy : c.y) + 0.035, c.z), _q, _s.set(q.W * 1.5, 1, q.L * 1.2));
        this.blobs.setMatrixAt(bn++, _m);
      }
      if (night > 0.25 && on > 0.5 && !c.dead && ln < 90) {
        _q.setFromEuler(_e.set(c.gp, c.h + Math.PI, 0, 'YXZ'));
        _m.compose(_p2.set(c.x + Math.sin(c.h) * (q.L / 2 - 0.1), c.y + 0.05, c.z + Math.cos(c.h) * (q.L / 2 - 0.1)), _q, _s.set(9, 1, 17));
        this.beams.setMatrixAt(ln++, _m);
      }
    }
    for (const k of this.kinds.values()) {
      k.mesh.count = k.n;
      k.mesh.visible = k.n > 0;
      if (!k.n) continue;
      k.mesh.instanceMatrix.needsUpdate = true;
      k.mesh.instanceColor!.needsUpdate = true;
      k.st.needsUpdate = true;
    }
    this.wheels.count = wn;
    this.wheels.instanceMatrix.needsUpdate = true;
    this.blobs.count = bn;
    this.blobs.instanceMatrix.needsUpdate = true;
    this.beams.count = ln;
    this.beams.visible = ln > 0;
    this.beams.instanceMatrix.needsUpdate = true;
    (this.beams.material as THREE.MeshBasicMaterial).opacity = smooth(0.25, 1, night) * 0.5;
  }
}
