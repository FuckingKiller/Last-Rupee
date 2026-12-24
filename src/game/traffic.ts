import * as THREE from 'three';
import { Car, type CarId } from './cars';
import type { City, Spot } from './city';
import { DX, DZ, districtAt, laneOffsets, nearestStreet, edges, type GEdge, type GNode } from './layout';
import { clamp, damp, dist, pick, wrapAngle } from './util';

const PAINT = ['#e9e5da', '#24272c', '#8d949a', '#b3262e', '#2f5f93', '#d9b98a', '#3f7a5a', '#c9ced2', '#e07a3b', '#5a3340', '#f0c23c', '#6fa0b5'];

const GREEN = 8;
const AMBER = 1.6;
const CYCLE = (GREEN + AMBER) * 2;

/** 0 green, 1 amber, 2 red */
export function signalState(n: GNode, axis: 0 | 1, t: number): 0 | 1 | 2 {
  const p = (t + ((n.i * 3 + n.j * 5) % 4) * 4.8) % CYCLE;
  const q = axis === 0 ? p : (p + GREEN + AMBER) % CYCLE;
  return q < GREEN ? 0 : q < GREEN + AMBER ? 1 : 2;
}

interface Turn {
  ax: number;
  az: number;
  cx: number;
  cz: number;
  bx: number;
  bz: number;
  len: number;
  s: number;
}

class Auto {
  lane: number;
  next: GEdge | null = null;
  nl = 0;
  turn: Turn | null = null;
  v = 8;
  mood = 0.85 + Math.random() * 0.35;
  wait = 0;
  ghost = 0;
  loose = 0;
  // offset from the rail, blended away after a shunt
  ox = 0;
  oz = 0;
  oh = 0;
  honk = 0;
  constructor(
    public car: Car,
    public e: GEdge,
    lane: number,
    public s: number,
  ) {
    this.lane = lane;
  }
}

function lanePt(e: GEdge, lane: number, s: number) {
  const l = laneOffsets(e.w);
  const o = l[Math.min(lane, l.length - 1)];
  return { x: e.a.x + DX[e.dir] * s + DZ[e.dir] * o, z: e.a.z + DZ[e.dir] * s - DX[e.dir] * o };
}

export interface Around {
  px: number;
  pz: number;
  /** camera forward on the ground */
  fx: number;
  fz: number;
  /** every car that is not on rails */
  others: Car[];
  /** people who might be in the road */
  walkers: { x: number; z: number }[];
  player: Car | null;
  time: number;
  night: number;
}

function pickType(x: number, z: number): CarId {
  const d = districtAt(x, z);
  const r = Math.random();
  if (d === 'Koli Docks') return r < 0.4 ? 'van' : r < 0.6 ? 'suv' : r < 0.8 ? 'hatch' : 'sedan';
  if (d === 'Malabar Heights') return r < 0.3 ? 'sport' : r < 0.55 ? 'suv' : r < 0.65 ? 'super' : r < 0.85 ? 'sedan' : 'muscle';
  if (d === 'Girgaon Lanes' || d === 'Crawford Bazaar') return r < 0.4 ? 'auto' : r < 0.6 ? 'hatch' : r < 0.74 ? 'sedan' : r < 0.82 ? 'van' : r < 0.92 ? 'suv' : 'taxi';
  return r < 0.24 ? 'taxi' : r < 0.38 ? 'auto' : r < 0.52 ? 'sedan' : r < 0.66 ? 'suv' : r < 0.8 ? 'hatch' : r < 0.88 ? 'sport' : r < 0.95 ? 'muscle' : 'van';
}

function make(id: CarId): Car {
  const c = new Car(id, id === 'taxi' ? '#1b1c20' : id === 'auto' ? '#e8b21f' : id === 'bus' ? pick(['#2f7d5b', '#2b6ca3', '#d2553c'], Math.random()) : id === 'van' ? pick(['#eceae2', '#d9d4c6', '#2b6ca3', '#c98a2b'], Math.random()) : pick(PAINT, Math.random()));
  return c;
}

export class Traffic {
  autos: Auto[] = [];
  parked = new Map<Spot, Car>();
  /** cars someone left lying around */
  strays: Car[] = [];
  target = 18;
  /** busier streets at higher city levels */
  busy = 1;
  parkMax = 22;
  parkRange = 130;
  private tick = 0;
  private bulbTick = 0;
  private near: Spot[] = [];
  private used = new Set<Spot>();
  private m = new THREE.Matrix4();
  private col = new THREE.Color();

  constructor(
    private city: City,
    private onHonk: (x: number, z: number) => void,
  ) {}

  *cars(): Generator<Car> {
    for (const a of this.autos) yield a.car;
    yield* this.parked.values();
    yield* this.strays;
  }

  clear() {
    this.autos = [];
    this.parked.clear();
    this.strays = [];
  }

  /** Hands a car over to the player. */
  take(c: Car) {
    c.rail = false;
    this.autos = this.autos.filter((a) => a.car !== c);
    this.strays = this.strays.filter((q) => q !== c);
    for (const [s, q] of this.parked)
      if (q === c) {
        this.parked.delete(s);
        this.used.add(s);
      }
  }

  clearNear(x: number, z: number, r: number) {
    this.autos = this.autos.filter((a) => dist(a.car.x, a.car.z, x, z) > r);
    for (const [s, q] of this.parked)
      if (dist(q.x, q.z, x, z) < r) {
        this.parked.delete(s);
        this.used.add(s);
      }
  }

  /** Something hit this car; knock it off its rail. */
  shunt(c: Car, power: number) {
    const a = this.autos.find((q) => q.car === c);
    if (a && power > 1.2) {
      a.loose = Math.max(a.loose, 1.6 + Math.min(2, power * 0.12));
      c.rail = false;
    }
  }

  private choose(a: Auto) {
    const o = a.e.b.out.filter((x): x is GEdge => !!x && x.b !== a.e.a);
    if (!o.length) return void (a.next = a.e.b.out.find((x) => !!x) ?? null);
    const straight = o.find((x) => x.dir === a.e.dir);
    a.next = straight && Math.random() < (a.car.id === 'bus' ? 0.95 : 0.55) ? straight : pick(o, Math.random());
    a.nl = Math.min(a.lane, laneOffsets(a.next.w).length - 1);
  }

  private spawn(w: Around, first: boolean) {
    const near = edges.filter((e) => Math.abs((e.a.x + e.b.x) / 2 - w.px) < 230 && Math.abs((e.a.z + e.b.z) / 2 - w.pz) < 230);
    for (let k = 0; k < 10; k++) {
      const e = pick(near, Math.random());
      if (!e) return;
      const s = e.ha + 4 + Math.random() * (e.len - e.ha - e.hb - 12);
      const lane = Math.floor(Math.random() * laneOffsets(e.w).length);
      const p = lanePt(e, lane, s);
      const d = dist(p.x, p.z, w.px, w.pz);
      if (d < (first ? 28 : 80) || d > 210) continue;
      if (!first && d < 165 && ((p.x - w.px) * w.fx + (p.z - w.pz) * w.fz) / d > 0.5) continue;
      if (this.autos.some((a) => dist(a.car.x, a.car.z, p.x, p.z) < 12) || w.others.some((c) => dist(c.x, c.z, p.x, p.z) < 14)) continue;
      const c = make(e.w > 14 && Math.random() < 0.09 ? 'bus' : pickType(p.x, p.z));
      c.role = 'traffic';
      c.put(p.x, p.z, Math.atan2(DX[e.dir], DZ[e.dir]));
      this.autos.push(new Auto(c, e, lane, s));
      return;
    }
  }

  update(dt: number, w: Around, first = false) {
    // population
    for (let i = this.autos.length - 1; i >= 0; i--) {
      const a = this.autos[i];
      const d = dist(a.car.x, a.car.z, w.px, w.pz);
      const behind = ((a.car.x - w.px) * w.fx + (a.car.z - w.pz) * w.fz) / Math.max(1, d) < 0.3;
      if (d > 235 || a.car.y < -3 || ((a.wait > 14 || a.car.dead) && (d > 90 || (behind && d > 40)))) this.autos.splice(i, 1);
    }
    const full = Math.round(this.target * this.busy);
    if (first) for (let i = 0; i < full; i++) this.spawn(w, true);
    else if (this.autos.length < full) this.spawn(w, false);
    else if (this.autos.length > full + 4) this.autos.pop();

    this.tick -= dt;
    if (this.tick <= 0 || first) {
      this.tick = 0.4;
      this.parking(w);
    }

    const all: Car[] = [...w.others];
    for (const a of this.autos) all.push(a.car);
    for (const a of this.autos) this.drive(a, dt, w, all);

    for (const c of [...this.parked.values(), ...this.strays]) {
      if (c.speed > 0.05 || !c.grounded || Math.abs(c.r) > 0.02) {
        c.thr = 0;
        c.str = 0;
        c.brk = 0;
        c.hand = true;
        c.step(dt);
        c.loose = 1;
      }
    }

    this.bulbTick -= dt;
    if (this.bulbTick <= 0 || first) {
      this.bulbTick = 0.3;
      this.bulbs(w);
    }
  }

  private parking(w: Around) {
    this.city.spots.near(w.px, w.pz, this.parkRange, this.near);
    const want = this.near
      .filter((s) => !this.used.has(s))
      .map((s) => ({ s, d: dist(s.x, s.z, w.px, w.pz) }))
      .filter((q) => q.d < this.parkRange)
      .sort((a, b) => a.d - b.d)
      .slice(0, this.parkMax);
    const keep = new Set(want.map((q) => q.s));
    for (const [s, c] of this.parked) if (!keep.has(s) && dist(c.x, c.z, w.px, w.pz) > this.parkRange * 0.8) this.parked.delete(s);
    for (const { s } of want) {
      if (this.parked.has(s) || this.parked.size >= this.parkMax + 6) continue;
      if (w.others.some((c) => dist(c.x, c.z, s.x, s.z) < 5)) continue;
      const c = make(pickType(s.x, s.z));
      if (c.id === 'bus' || c.id === 'super') continue;
      c.color.set(c.id === 'auto' ? '#e8b21f' : c.id === 'taxi' ? '#1b1c20' : pick(PAINT, s.k));
      c.put(s.x, s.z, s.h);
      this.parked.set(s, c);
    }
    this.strays = this.strays.filter((c) => dist(c.x, c.z, w.px, w.pz) < 170);
    if (this.used.size > 60) this.used.clear();
  }

  private drive(a: Auto, dt: number, w: Around, all: Car[]) {
    const c = a.car;
    c.lights = w.night > 0.2 ? 1 : 0;
    c.rail = a.loose <= 0;
    if (a.loose > 0) {
      a.loose -= dt;
      c.thr = 0;
      c.str = 0;
      c.brk = c.speed > 2 ? 0.35 : 0.8;
      c.step(dt);
      if (a.loose <= 0) {
        if (c.dead) a.loose = 5;
        else if (c.speed > 1.5 || !c.grounded) a.loose = 0.3;
        else this.rejoin(a);
      }
      return;
    }

    const e = a.e;
    const end = e.len - e.hb;
    let want = (e.w > 14 ? 15 : 12) * a.mood;
    if (!a.next) this.choose(a);
    const half = c.spec.L / 2;
    if (!a.turn) {
      const left = end - 5.7 - a.s - half;
      if (a.next && a.next.dir !== e.dir) want = Math.min(want, Math.sqrt(38 + 9 * Math.max(0, end - a.s)));
      if (e.b.lit) {
        const st = signalState(e.b, e.dir % 2 === 0 ? 0 : 1, w.time);
        if (st && left > -1.2 && (st === 2 || left > (a.v * a.v) / 13)) want = Math.min(want, left < 0.3 ? 0 : Math.sqrt(9 * left));
      } else if (left < 9 && left > -1 && a.wait < 3.5) {
        const r = Math.max(e.ha, e.hb) + 4;
        if (all.some((o) => o !== c && dist(o.x, o.z, e.b.x, e.b.z) < r && Math.abs(wrapAngle(o.h - c.h)) > 0.6 && Math.abs(wrapAngle(o.h - c.h)) < 2.6)) want = Math.min(want, left < 0.6 ? 0 : 3.5);
        else want = Math.min(want, 8);
      }
    }

    // look down the lane for anything solid
    const s = Math.sin(c.h);
    const k = Math.cos(c.h);
    const look = 5 + a.v * 1.15 + half;
    let blockedBy: Car | null = null;
    a.ghost = Math.max(0, a.ghost - dt);
    for (const o of all) {
      if (o === c) continue;
      if (a.ghost > 0 && o.role === 'traffic') continue;
      const dx = o.x - c.x;
      const dz = o.z - c.z;
      const al = dx * s + dz * k;
      if (al < 0 || al > look + o.spec.L / 2) continue;
      const lat = Math.abs(dx * k - dz * s);
      const cross = Math.abs(Math.sin(o.h - c.h));
      const wid = c.spec.W / 2 + (o.spec.W / 2) * (1 - cross) + (o.spec.L / 2) * cross + 0.1;
      if (lat > wid) continue;
      const gap = al - half - (o.spec.L / 2) * (1 - cross) - (o.spec.W / 2) * cross;
      const v = gap < 1.6 ? 0 : Math.sqrt(9 * (gap - 1.6));
      if (v < want) {
        want = v;
        blockedBy = o;
      }
    }
    for (const q of w.walkers) {
      const dx = q.x - c.x;
      const dz = q.z - c.z;
      const al = dx * s + dz * k;
      if (al < 0 || al > look || Math.abs(dx * k - dz * s) > c.spec.W / 2 + 0.5) continue;
      const gap = al - half;
      want = Math.min(want, gap < 1.8 ? 0 : Math.sqrt(9 * (gap - 1.8)));
    }

    const v0 = a.v;
    a.v = Math.max(0, a.v + clamp(want - a.v, -13 * dt, 4.2 * dt));
    if (a.v < 0.3 && want < 0.5) {
      a.wait += dt;
      a.honk -= dt;
      if (blockedBy && blockedBy === w.player && a.wait > 2.4 && a.honk <= 0) {
        a.honk = 2.5 + Math.random() * 3;
        this.onHonk(c.x, c.z);
      }
      if (a.wait > 6 && blockedBy?.role === 'traffic') a.ghost = 2.4;
    } else a.wait = Math.max(0, a.wait - dt * 3);

    // advance along the rail
    let step = a.v * dt;
    let x: number;
    let z: number;
    let h: number;
    if (!a.turn) {
      a.s += step;
      if (a.s >= end && a.next) {
        step = a.s - end;
        const A = lanePt(e, a.lane, end);
        const B = lanePt(a.next, a.nl, a.next.ha);
        const same = a.next.dir === e.dir;
        const vert = e.dir % 2 === 0;
        const cx = same ? (A.x + B.x) / 2 : vert ? A.x : B.x;
        const cz = same ? (A.z + B.z) / 2 : vert ? B.z : A.z;
        const len = (dist(A.x, A.z, cx, cz) + dist(cx, cz, B.x, B.z) + dist(A.x, A.z, B.x, B.z)) / 2;
        a.turn = { ax: A.x, az: A.z, bx: B.x, bz: B.z, cx, cz, len: Math.max(1, len), s: step };
      }
    } else a.turn.s += step;
    if (a.turn) {
      const t = a.turn;
      if (t.s >= t.len) {
        a.e = a.next!;
        a.lane = a.nl;
        a.s = a.e.ha + (t.s - t.len);
        a.next = null;
        a.turn = null;
      }
    }
    if (a.turn) {
      const t = a.turn;
      const u = t.s / t.len;
      const i = 1 - u;
      x = i * i * t.ax + 2 * i * u * t.cx + u * u * t.bx;
      z = i * i * t.az + 2 * i * u * t.cz + u * u * t.bz;
      h = Math.atan2(i * (t.cx - t.ax) + u * (t.bx - t.cx), i * (t.cz - t.az) + u * (t.bz - t.cz));
    } else {
      const p = lanePt(a.e, a.lane, a.s);
      x = p.x;
      z = p.z;
      h = Math.atan2(DX[a.e.dir], DZ[a.e.dir]);
    }
    const f = Math.exp(-2.6 * dt);
    a.ox *= f;
    a.oz *= f;
    a.oh *= f;
    const nh = wrapAngle(h + a.oh);
    c.steer = damp(c.steer, clamp(-wrapAngle(nh - c.h) / Math.max(dt, 1e-3) / Math.max(4, a.v) * 2.2, -0.6, 0.6), 8, dt);
    c.x = x + a.ox;
    c.z = z + a.oz;
    c.h = nh;
    c.y = damp(c.y, 0, 12, dt);
    c.vx = Math.sin(c.h) * a.v;
    c.vz = Math.cos(c.h) * a.v;
    c.f = a.v;
    c.r = 0;
    c.gp = 0;
    c.bp = damp(c.bp, clamp((v0 - a.v) / Math.max(dt, 1e-3) * 0.004, -0.03, 0.05), 6, dt);
    c.spin = (c.spin + (a.v / c.spec.wr) * dt) % 6.2832;
    c.brakeLit = damp(c.brakeLit, want < a.v - 0.6 || a.v < 0.4 ? 1 : 0, 10, dt);
  }

  private rejoin(a: Auto) {
    const c = a.car;
    const near = nearestStreet(c.x, c.z);
    let e = near.e;
    let s = near.t * e.len;
    if (Math.cos(c.h) * DZ[e.dir] + Math.sin(c.h) * DX[e.dir] < 0) {
      const rev = e.b.out.find((q) => q && q.b === e.a);
      if (rev) {
        s = e.len - s;
        e = rev;
      }
    }
    a.e = e;
    a.s = clamp(s, e.ha, e.len - e.hb - 1);
    a.lane = Math.min(a.lane, laneOffsets(e.w).length - 1);
    a.next = null;
    a.turn = null;
    a.v = 0;
    a.loose = 0;
    const p = lanePt(e, a.lane, a.s);
    a.ox = c.x - p.x;
    a.oz = c.z - p.z;
    a.oh = wrapAngle(c.h - Math.atan2(DX[e.dir], DZ[e.dir]));
  }

  private bulbs(w: Around) {
    const b = this.city.bulbs;
    const C = ['#2dff6a', '#ffc02e', '#ff3224'];
    this.city.signals.forEach((s, i) => {
      const st = signalState(s.node, s.axis, w.time);
      const far = Math.abs(s.x - w.px) > 270 || Math.abs(s.z - w.pz) > 270;
      this.m.makeScale(far ? 0 : 1, far ? 0 : 1, far ? 0 : 1).setPosition(s.x, s.y - (2 - st) * 0.32, s.z);
      b.setMatrixAt(i, this.m);
      b.setColorAt(i, this.col.set(C[st]));
    });
    b.instanceMatrix.needsUpdate = true;
    b.instanceColor!.needsUpdate = true;
  }

  /** For the minimap and for keeping spawns clear. */
  get count() {
    return this.autos.length + this.parked.size;
  }
}

