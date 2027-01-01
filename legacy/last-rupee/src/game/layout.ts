import { Hash, dist, lerp, type Pt } from './util';

/**
 * The map of Navsagar. +x is east, +z is south, the ocean is to the south.
 * Roads follow an uneven grid; two superblocks (park, docks) swallow their inner streets.
 */
export interface Line {
  p: number;
  w: number;
  name: string;
}

export const VX: Line[] = [
  { p: -520, w: 14, name: 'Jetty Road' },
  { p: -430, w: 14, name: 'Chawl Lane' },
  { p: -342, w: 14, name: 'Tilak Road' },
  { p: -250, w: 14, name: 'Bazaar Road' },
  { p: -158, w: 14, name: 'Regal Road' },
  { p: -60, w: 22, name: 'Gandhi Marg' },
  { p: 45, w: 14, name: 'Mint Road' },
  { p: 138, w: 14, name: 'Nehru Road' },
  { p: 232, w: 14, name: 'Hospital Road' },
  { p: 330, w: 22, name: 'Hill Road' },
  { p: 424, w: 14, name: 'Mill Road' },
  { p: 520, w: 14, name: 'Dock Road' },
];

export const HZ: Line[] = [
  { p: -430, w: 14, name: 'Fort Road' },
  { p: -342, w: 14, name: 'Ridge Road' },
  { p: -254, w: 14, name: 'Rani Bagh Road' },
  { p: -166, w: 14, name: 'Gulmohar Road' },
  { p: -70, w: 22, name: 'Ambedkar Marg' },
  { p: 28, w: 14, name: 'Crawford Road' },
  { p: 118, w: 14, name: 'Sterling Lane' },
  { p: 208, w: 14, name: 'Tamarind Lane' },
  { p: 298, w: 14, name: 'Coral Lane' },
  { p: 392, w: 22, name: 'Marine Drive' },
];

export const COLS = VX.length - 1;
export const ROWS = HZ.length - 1;
export const SIDEWALK = 4.5;
export const CURB = 0.16;
export const WATER_Y = -1.4;
export const SOUTH = HZ[ROWS].p + HZ[ROWS].w / 2;
export const NORTH = HZ[0].p - HZ[0].w / 2;
export const WEST = VX[0].p - VX[0].w / 2;
export const EAST = VX[COLS].p + VX[COLS].w / 2;
export const BEACH_Z = SOUTH + 9;
export const DOCK_X = 320;
export const DOCK_Z = SOUTH + 30;
export const PIER = { x0: -124, x1: -96, z1: 516, X0: -136, X1: -84, Z1: 594, y: 0.35 };

/**
 * F flats, M market shops, R residential, O office, D downtown towers, H beach hotels,
 * V villas, W warehouses, C civic, L parking lot, X construction, P park, Y dock yard
 */
export type BlockKind = 'F' | 'M' | 'R' | 'O' | 'D' | 'H' | 'V' | 'W' | 'C' | 'L' | 'X' | 'P' | 'Y';

const MAP = [
  'FFFRRCOVVVV',
  'FFLRPPCOVVV',
  'FRFRPPOORVV',
  'FMMROODDORR',
  'RMMODDDDDOW',
  'MMRODDDDOXW',
  'RHMOODDOOWW',
  'HHHROOOLWYY',
  'HHHHHRHOWYY',
];

export interface Block {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  kind: BlockKind;
}

const SUPERS = [
  { c0: 4, r0: 1, c1: 5, r1: 2, kind: 'P' as BlockKind },
  { c0: 9, r0: 7, c1: 10, r1: 8, kind: 'Y' as BlockKind },
];

export function blockRect(c0: number, r0: number, c1 = c0, r1 = r0) {
  return {
    x0: VX[c0].p + VX[c0].w / 2,
    x1: VX[c1 + 1].p - VX[c1 + 1].w / 2,
    z0: HZ[r0].p + HZ[r0].w / 2,
    z1: HZ[r1 + 1].p - HZ[r1 + 1].w / 2,
  };
}

export const BLOCKS: Block[] = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    if (SUPERS.some((s) => c >= s.c0 && c <= s.c1 && r >= s.r0 && r <= s.r1)) continue;
    BLOCKS.push({ c0: c, c1: c, r0: r, r1: r, kind: MAP[r][c] as BlockKind, ...blockRect(c, r) });
  }
}
for (const s of SUPERS) BLOCKS.push({ ...s, ...blockRect(s.c0, s.r0, s.c1, s.r1) });

/* ---------- road graph ---------- */

export type Dir = 0 | 1 | 2 | 3; // N E S W
export const DX = [0, 1, 0, -1];
export const DZ = [-1, 0, 1, 0];

export interface GEdge {
  a: GNode;
  b: GNode;
  dir: Dir;
  w: number;
  len: number;
  name: string;
  /** distance from node centre to the edge of the crossing road, at each end */
  ha: number;
  hb: number;
}

export interface GNode {
  id: number;
  i: number;
  j: number;
  x: number;
  z: number;
  out: (GEdge | null)[];
  lit: boolean;
}

const vEdge: boolean[][] = VX.map(() => Array(ROWS).fill(true));
const hEdge: boolean[][] = HZ.map(() => Array(COLS).fill(true));
for (const s of SUPERS) {
  for (let i = s.c0 + 1; i <= s.c1; i++) for (let r = s.r0; r <= s.r1; r++) vEdge[i][r] = false;
  for (let j = s.r0 + 1; j <= s.r1; j++) for (let c = s.c0; c <= s.c1; c++) hEdge[j][c] = false;
}

export const nodes: GNode[] = [];
const nodeGrid: (GNode | null)[][] = VX.map(() => HZ.map(() => null));
for (let i = 0; i <= COLS; i++) {
  for (let j = 0; j <= ROWS; j++) {
    const deg =
      +(j > 0 && vEdge[i][j - 1]) + +(j < ROWS && vEdge[i][j]) + +(i > 0 && hEdge[j][i - 1]) + +(i < COLS && hEdge[j][i]);
    if (deg < 2) continue;
    const major = VX[i].w > 14 || HZ[j].w > 14 || (i >= 5 && i <= 8 && j >= 3 && j <= 7);
    const n: GNode = {
      id: nodes.length,
      i,
      j,
      x: VX[i].p,
      z: HZ[j].p,
      out: [null, null, null, null],
      lit: deg >= 3 && major,
    };
    nodes.push(n);
    nodeGrid[i][j] = n;
  }
}

export const nodeAt = (i: number, j: number) => nodeGrid[i]?.[j] ?? null;

export const edges: GEdge[] = [];
for (const n of nodes) {
  const link = (dir: Dir, ok: boolean, m: GNode | null) => {
    if (!ok || !m) return;
    const vertical = dir === 0 || dir === 2;
    const e: GEdge = {
      a: n,
      b: m,
      dir,
      w: vertical ? VX[n.i].w : HZ[n.j].w,
      name: vertical ? VX[n.i].name : HZ[n.j].name,
      len: Math.abs(m.x - n.x) + Math.abs(m.z - n.z),
      ha: vertical ? HZ[n.j].w / 2 : VX[n.i].w / 2,
      hb: vertical ? HZ[m.j].w / 2 : VX[m.i].w / 2,
    };
    n.out[dir] = e;
    edges.push(e);
  };
  link(0, n.j > 0 && vEdge[n.i][n.j - 1], nodeAt(n.i, n.j - 1));
  link(1, n.i < COLS && hEdge[n.j][n.i], nodeAt(n.i + 1, n.j));
  link(2, n.j < ROWS && vEdge[n.i][n.j], nodeAt(n.i, n.j + 1));
  link(3, n.i > 0 && hEdge[n.j][n.i - 1], nodeAt(n.i - 1, n.j));
}
export const streets = edges.filter((e) => e.dir === 1 || e.dir === 2);

export const laneOffsets = (w: number) => (w > 14 ? [2.4, 6] : [2.1]);
export const parkOffset = (w: number) => (w > 14 ? 9.5 : 5.75);

/* ---------- ground ---------- */

export interface Ramp {
  x: number;
  z: number;
  /** heading that goes uphill */
  a: number;
  w: number;
  l: number;
  h: number;
}

export const RAMPS: Ramp[] = [
  { x: 398, z: 300, a: Math.PI / 2, w: 5, l: 9, h: 2.4 },
  { x: 480, z: 246, a: -Math.PI / 2, w: 5, l: 9, h: 2.2 },
  { x: -330, z: 424, a: Math.PI / 2, w: 5.5, l: 9, h: 2.2 },
  { x: 96, z: 424, a: -Math.PI / 2, w: 5.5, l: 9, h: 2.2 },
  { x: -110, z: 586, a: 0, w: 6, l: 9, h: 2.4 },
  { x: -300, z: -298, a: Math.PI / 2, w: 5, l: 8, h: 1.9 },
  { x: 377, z: 74, a: 0, w: 5, l: 9, h: 2.4 },
  { x: -104, z: -290, a: Math.PI / 2, w: 5, l: 8, h: 2 },
];

export function rampY(x: number, z: number): number {
  for (const r of RAMPS) {
    const dx = x - r.x;
    const dz = z - r.z;
    if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
    const s = Math.sin(r.a);
    const c = Math.cos(r.a);
    const along = dx * s + dz * c;
    const lat = dx * c - dz * s;
    if (Math.abs(lat) < r.w / 2 && Math.abs(along) < r.l / 2) return rampBase(r) + r.h * (along / r.l + 0.5);
  }
  return -99;
}

/** Height of the ground a ramp stands on. */
export const rampBase = (r: Ramp) => flatY(r.x, r.z);

export function onRoad(x: number, z: number): boolean {
  if (x < WEST || x > EAST || z < NORTH || z > SOUTH) return false;
  for (let i = 0; i <= COLS; i++) {
    if (Math.abs(x - VX[i].p) > VX[i].w / 2) continue;
    if (z < HZ[0].p || z > HZ[ROWS].p) return true;
    for (let r = 0; r < ROWS; r++) if (z >= HZ[r].p && z <= HZ[r + 1].p && vEdge[i][r]) return true;
    break;
  }
  for (let j = 0; j <= ROWS; j++) {
    if (Math.abs(z - HZ[j].p) > HZ[j].w / 2) continue;
    if (x < VX[0].p || x > VX[COLS].p) return true;
    for (let c = 0; c < COLS; c++) if (x >= VX[c].p && x <= VX[c + 1].p && hEdge[j][c]) return true;
    break;
  }
  return false;
}

const onPier = (x: number, z: number) =>
  z > SOUTH && ((x > PIER.x0 && x < PIER.x1 && z <= PIER.z1) || (x > PIER.X0 && x < PIER.X1 && z > PIER.z1 && z < PIER.Z1));

function flatY(x: number, z: number): number {
  if (z > SOUTH) {
    if (onPier(x, z)) return Math.min(PIER.y, (z - SOUTH) * 0.08);
    if (x < WEST - 10 || x > EAST + 14) return -8;
    if (x > DOCK_X) return z < DOCK_Z ? CURB : -8;
    if (z < BEACH_Z) return CURB;
    return Math.max(-8, 0.1 - (z - BEACH_Z) * 0.045);
  }
  if (x < WEST) return x > WEST - 10 ? CURB : -8;
  if (x > EAST) return x < EAST + 14 ? CURB : -8;
  if (z < NORTH) return CURB;
  return onRoad(x, z) ? 0 : CURB;
}

export const groundY = (x: number, z: number) => Math.max(flatY(x, z), rampY(x, z));

/* ---------- solids ---------- */

export interface Solid {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** top and bottom height */
  h: number;
  b: number;
  /** when set, treat as a circle of this radius at the box centre */
  round?: number;
}

export const solids = new Hash<Solid>(20);
/** building outlines, for the map */
export const footprints: [number, number, number, number][] = [];

export function addSolid(x0: number, z0: number, x1: number, z1: number, h: number, b = 0) {
  if (h > 2.4 && b < 3 && z0 > NORTH - 5) footprints.push([x0, z0, x1, z1]);
  solids.add(x0, z0, x1, z1, { x0, z0, x1, z1, h, b });
}

export function addPost(x: number, z: number, r: number, h: number) {
  solids.add(x - r, z - r, x + r, z + r, { x0: x - r, z0: z - r, x1: x + r, z1: z + r, h, b: 0, round: r });
}

/* ---------- places ---------- */

export type PlaceId =
  | 'bo'
  | 'garage'
  | 'motel'
  | 'taco'
  | 'threads'
  | 'laundry'
  | 'law'
  | 'precinct'
  | 'studio'
  | 'dealer'
  | 'tower'
  | 'teatro'
  | 'arcade'
  | 'radio'
  | 'hotel'
  | 'carwash'
  | 'diner'
  | 'pier'
  | 'lake'
  | 'docks'
  | 'lookout';

export interface Place {
  id: PlaceId;
  name: string;
  /** marker, reachable by car */
  x: number;
  z: number;
  /** where a person stands */
  sx: number;
  sz: number;
  /** side of the block the building faces */
  side: Dir;
  block: [number, number];
  /** building frontage and depth */
  w: number;
  d: number;
}

export const PLACES = {} as Record<PlaceId, Place>;

function front(id: PlaceId, name: string, c: number, r: number, side: Dir, t: number, w: number, d: number) {
  const b = blockRect(c, r);
  const x = side === 1 ? b.x1 : side === 3 ? b.x0 : lerp(b.x0, b.x1, t);
  const z = side === 2 ? b.z1 : side === 0 ? b.z0 : lerp(b.z0, b.z1, t);
  PLACES[id] = {
    id,
    name,
    side,
    block: [c, r],
    w,
    d,
    x: x + DX[side] * 2.8,
    z: z + DZ[side] * 2.8,
    sx: x - DX[side] * 2,
    sz: z - DZ[side] * 2,
  };
}

function spot(id: PlaceId, name: string, x: number, z: number, sx: number, sz: number, side: Dir) {
  PLACES[id] = { id, name, side, block: [-1, -1], w: 0, d: 0, x, z, sx, sz };
}

front('bo', 'Shinde Finance', 1, 2, 0, 0.72, 13, 12);
front('garage', 'D’Souza Motors', 0, 3, 1, 0.45, 24, 17);
front('motel', 'Sitaram Chawl', 2, 2, 2, 0.45, 36, 11);
front('taco', 'Bunty’s Chai', 1, 4, 0, 0.5, 20, 14);
front('threads', 'Rangrez Tailors', 2, 4, 0, 0.6, 18, 18);
front('laundry', 'Dhobi Express', 3, 3, 2, 0.4, 15, 14);
front('law', 'High Court', 5, 0, 2, 0.42, 44, 26);
front('precinct', 'Central Police Station', 6, 1, 3, 0.5, 32, 18);
front('studio', 'Sanjeevani Hospital', 8, 2, 0, 0.5, 24, 17);
front('dealer', 'Apex Motors', 8, 4, 0, 0.5, 40, 22);
front('tower', 'Khurana Tower', 6, 4, 0, 0.5, 40, 38);
front('teatro', 'Regal Cinema', 3, 5, 1, 0.5, 28, 26);
front('arcade', 'The Akhada', 1, 5, 0, 0.5, 18, 16);
front('radio', 'Radio Dhadkan', 2, 7, 2, 0.5, 18, 15);
front('hotel', 'Hotel Samudra', 4, 8, 2, 0.45, 34, 20);
front('carwash', 'Lehar Car Wash', 3, 6, 1, 0.5, 24, 16);
front('diner', 'Irani Café', 7, 7, 2, 0.5, 24, 12);
spot('pier', 'Navsagar Jetty', -110, 524, -101, 530, 0);
spot('lake', 'Rani Bagh Lake', -56, -212, -56, -220, 2);
spot('docks', 'Koli Docks', 362, 300, 356, 306, 3);
spot('lookout', 'Hill Road Lookout', 330, -440.5, 336, -442, 2);

/* ---------- naming ---------- */

export function districtAt(x: number, z: number): string {
  if (z > SOUTH) return x > DOCK_X ? 'Koli Docks' : x > PIER.X0 && x < PIER.X1 ? 'The Jetty' : 'Chowpatty';
  let c = 0;
  while (c < COLS - 1 && x > VX[c + 1].p) c++;
  let r = 0;
  while (r < ROWS - 1 && z > HZ[r + 1].p) r++;
  if (c >= 4 && c <= 5 && r >= 1 && r <= 2) return 'Rani Bagh';
  if (c <= 2 && r <= 3) return 'Girgaon Lanes';
  if (c <= 3 && r <= 6) return 'Crawford Bazaar';
  if (r >= 7 && c <= 6) return 'Marine Drive';
  if (c >= 7 && r <= 2) return 'Malabar Heights';
  if (c >= 8 && r >= 5) return 'Koli Docks';
  if (r <= 2) return 'Fort';
  return 'Mint District';
}

export function streetAt(x: number, z: number): string {
  let best = '';
  let bd = 16;
  for (const l of VX) {
    const d = Math.abs(x - l.p) - l.w / 2;
    if (d < bd) (bd = d), (best = l.name);
  }
  for (const l of HZ) {
    const d = Math.abs(z - l.p) - l.w / 2;
    if (d < bd - 0.01) (bd = d), (best = l.name);
  }
  return best;
}

/* ---------- routing ---------- */

interface Proj {
  e: GEdge;
  t: number;
  x: number;
  z: number;
  d: number;
}

export function nearestStreet(x: number, z: number): Proj {
  let best: Proj | null = null;
  for (const e of streets) {
    const dx = e.b.x - e.a.x;
    const dz = e.b.z - e.a.z;
    const t = Math.max(0, Math.min(1, ((x - e.a.x) * dx + (z - e.a.z) * dz) / (e.len * e.len)));
    const px = e.a.x + dx * t;
    const pz = e.a.z + dz * t;
    const d = dist(x, z, px, pz);
    if (!best || d < best.d) best = { e, t, x: px, z: pz, d };
  }
  return best!;
}

const gCost = new Float64Array(nodes.length);
const gPrev = new Int32Array(nodes.length);
const gDone = new Uint8Array(nodes.length);

/** Shortest drive between two points, as a polyline that starts and ends on the road. */
export function route(ax: number, az: number, bx: number, bz: number): Pt[] {
  const s = nearestStreet(ax, az);
  const t = nearestStreet(bx, bz);
  const end = { x: bx, z: bz };
  if (s.e === t.e) return [{ x: s.x, z: s.z }, { x: t.x, z: t.z }, end];
  gCost.fill(Infinity);
  gPrev.fill(-1);
  gDone.fill(0);
  gCost[s.e.a.id] = s.t * s.e.len;
  gCost[s.e.b.id] = (1 - s.t) * s.e.len;
  const goalA = t.e.a.id;
  const goalB = t.e.b.id;
  for (;;) {
    let u = -1;
    let c = Infinity;
    for (let i = 0; i < nodes.length; i++) if (!gDone[i] && gCost[i] < c) (c = gCost[i]), (u = i);
    if (u < 0) break;
    gDone[u] = 1;
    if (gDone[goalA] && gDone[goalB]) break;
    for (const e of nodes[u].out) {
      if (!e) continue;
      const nc = c + e.len;
      if (nc < gCost[e.b.id]) (gCost[e.b.id] = nc), (gPrev[e.b.id] = u);
    }
  }
  const ca = gCost[goalA] + t.t * t.e.len;
  const cb = gCost[goalB] + (1 - t.t) * t.e.len;
  let n = ca < cb ? goalA : goalB;
  const mid: Pt[] = [];
  while (n >= 0) {
    mid.push({ x: nodes[n].x, z: nodes[n].z });
    n = gPrev[n];
  }
  mid.reverse();
  return [{ x: s.x, z: s.z }, ...mid, { x: t.x, z: t.z }, end];
}

export function pathLength(p: Pt[]) {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += dist(p[i - 1].x, p[i - 1].z, p[i].x, p[i].z);
  return l;
}

/** A kerbside point on some street between min and max metres away. */
export function randomCurb(rand: () => number, near: Pt, min: number, max: number): Pt {
  let fallback: Pt = near;
  for (let k = 0; k < 80; k++) {
    const e = streets[Math.floor(rand() * streets.length)];
    const s = lerp(e.ha + 12, e.len - e.hb - 12, rand());
    const side = rand() < 0.5 ? 1 : -1;
    const off = (e.w / 2 - 3) * side;
    const x = e.a.x + DX[e.dir] * s - DZ[e.dir] * off;
    const z = e.a.z + DZ[e.dir] * s + DX[e.dir] * off;
    const d = dist(x, z, near.x, near.z);
    fallback = { x, z };
    if (d >= min && d <= max) return fallback;
  }
  return fallback;
}

/** Kerbside point on a given side of a given block. */
export function curb(c: number, r: number, side: Dir, t: number): Pt {
  const b = blockRect(c, r);
  return {
    x: (side === 1 ? b.x1 : side === 3 ? b.x0 : lerp(b.x0, b.x1, t)) + DX[side] * 2.8,
    z: (side === 2 ? b.z1 : side === 0 ? b.z0 : lerp(b.z0, b.z1, t)) + DZ[side] * 2.8,
  };
}

addSolid(WEST - 40, NORTH - 22, EAST + 40, NORTH - 9, 30);
