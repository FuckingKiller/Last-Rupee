import { Car, type CarId } from './cars';
import { DX, DZ, edges, route, solids, type Solid } from './layout';
import { clamp, dist, lerp, pick, wrapAngle, type Pt } from './util';

/** A car with a brain: police, racers and Kane's people all drive with this. */
export class Driver {
  path: Pt[] = [];
  i = 0;
  private stuck = 0;
  private back = 0;
  private backDir = 1;
  replan = Math.random() * 0.8;
  sees = false;
  /** how close to the limit they corner */
  nerve = 1;
  finished = 0;
  cp = 0;
  gone = 0;

  constructor(public car: Car) {}

  steer(x: number, z: number, want: number, dt: number) {
    const c = this.car;
    const da = wrapAngle(Math.atan2(x - c.x, z - c.z) - c.h);
    const ad = Math.abs(da);
    c.hand = false;
    c.boost = false;
    if (this.back > 0) {
      this.back -= dt;
      c.thr = 0;
      c.brk = 0.9;
      c.str = this.backDir;
      return;
    }
    c.str = clamp(-da * 2.4, -1, 1);
    let v = want;
    if (ad > 0.55) v = Math.min(v, lerp(15, 6.5, clamp((ad - 0.55) / 1.1, 0, 1)) * this.nerve);
    const f = c.f;
    if (f < v - 0.5) {
      c.thr = clamp((v - f) * 0.4, 0.3, 1);
      c.brk = 0;
    } else if (f > v + 1.5) {
      c.thr = 0;
      c.brk = clamp((f - v) * 0.11, 0.05, 1);
    } else {
      c.thr = 0.35;
      c.brk = 0;
    }
    if (ad > 1.3 && f > 11) c.hand = true;
    if (c.thr > 0.2 && Math.abs(f) < 1.1 && want > 2) this.stuck += dt;
    else this.stuck = Math.max(0, this.stuck - dt * 2);
    if (this.stuck > 0.9) {
      this.stuck = 0;
      this.back = 0.9 + Math.random() * 0.5;
      this.backDir = da > 0 ? 1 : -1;
    }
  }

  follow(max: number, dt: number, wobble = 0) {
    const c = this.car;
    const p = this.path;
    if (!p.length) return this.steer(c.x + Math.sin(c.h) * 10, c.z + Math.cos(c.h) * 10, 0, dt);
    const look = 6.5 + Math.abs(c.f) * 0.36;
    while (this.i < p.length - 1 && dist(c.x, c.z, p[this.i].x, p[this.i].z) < look) this.i++;
    const t = p[this.i];
    let v = max;
    const d = dist(c.x, c.z, t.x, t.z);
    if (this.i < p.length - 1) {
      const n = p[this.i + 1];
      const a = Math.abs(wrapAngle(Math.atan2(n.x - t.x, n.z - t.z) - Math.atan2(t.x - c.x, t.z - c.z)));
      if (a > 0.35) {
        const vc = lerp(19, 11.5, clamp(a / 1.6, 0, 1)) * this.nerve;
        v = Math.min(v, Math.sqrt(vc * vc + 26 * Math.max(0, d - look)));
      }
    }
    // a little sideways offset keeps a pack from stacking up
    const h = Math.atan2(t.x - c.x, t.z - c.z);
    this.steer(t.x + Math.cos(h) * wobble, t.z - Math.sin(h) * wobble, v, dt);
  }
}

const buf: Solid[] = [];
export function lineOfSight(ax: number, az: number, bx: number, bz: number) {
  const d = dist(ax, az, bx, bz);
  const n = Math.ceil(d / 5);
  for (let i = 1; i < n; i++) {
    const x = lerp(ax, bx, i / n);
    const z = lerp(az, bz, i / n);
    for (const s of solids.near(x, z, 0.5, buf)) if (s.h > 2.2 && s.b < 1 && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return false;
  }
  return true;
}

export function spawnSpot(px: number, pz: number, fx: number, fz: number, min: number, max: number, taken: Car[]) {
  for (let k = 0; k < 40; k++) {
    const e = pick(edges, Math.random());
    const s = e.ha + 6 + Math.random() * (e.len - e.ha - e.hb - 12);
    const x = e.a.x + DX[e.dir] * s + DZ[e.dir] * 2.6;
    const z = e.a.z + DZ[e.dir] * s - DX[e.dir] * 2.6;
    const d = dist(x, z, px, pz);
    if (d < min || d > max) continue;
    if (k < 28 && ((x - px) * fx + (z - pz) * fz) / d > 0.45 && d < 150) continue;
    if (taken.some((c) => dist(c.x, c.z, x, z) < 9)) continue;
    const toward = (px - x) * DX[e.dir] + (pz - z) * DZ[e.dir] > 0;
    return { x, z, h: Math.atan2(DX[e.dir], DZ[e.dir]) + (toward ? 0 : Math.PI) };
  }
  return null;
}

export interface Quarry {
  x: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
  inCar: boolean;
  top: number;
  fx: number;
  fz: number;
}

/**
 * Wanted level. Officers only know the last place they saw you: they search a circle around it,
 * and once you are outside that circle, or simply unseen for long enough, they go home.
 */
export class Law {
  stars = 0;
  cool = 0;
  coolMax = 10;
  hidden = false;
  bust = 0;
  units: Driver[] = [];
  skill = 0.9;
  patience = 1;
  /** set by the city level */
  extra = 0;
  backup = 3;
  chase = 0;
  /** where they last saw you, and how far they will look */
  zone = { x: 0, z: 0, r: 0 };
  outside = false;
  private reinforce = 0;
  private crime = 0;
  /** cars left to send; every chase runs dry in the end */
  private budget = 0;

  raise(n: number, max = 5) {
    const before = Math.floor(this.crime);
    this.crime = Math.min(max, Math.max(this.stars, this.crime) + n);
    const now = Math.floor(this.crime + 1e-6);
    if (now > this.stars) {
      this.budget += (now - this.stars) * 2;
      this.stars = now;
      this.cool = this.coolMax = (6 + this.stars * 1.5) * this.patience;
      this.reinforce = 0;
      this.zone.r = 0;
    }
    return now > before;
  }

  set(n: number) {
    if (n > this.stars) this.raise(n - Math.max(this.stars, this.crime));
  }

  clear() {
    this.stars = this.crime = this.budget = 0;
    this.cool = this.bust = this.chase = 0;
    this.hidden = this.outside = false;
    this.zone.r = 0;
    for (const u of this.units) u.car.siren = false;
  }

  /** Metres to the nearest officer who is still driving. */
  nearest(x: number, z: number) {
    return this.units.reduce((m, u) => (u.car.dead ? m : Math.min(m, dist(u.car.x, u.car.z, x, z))), 1e9);
  }

  update(dt: number, q: Quarry, taken: Car[]): 'busted' | 'lost' | null {
    this.crime = Math.max(this.stars, this.crime - dt * 0.03);
    if (this.stars && !this.zone.r) this.zone = { x: q.x, z: q.z, r: (70 + this.stars * 22) * this.patience };
    const alive = this.units.filter((u) => !u.car.dead).length;
    this.reinforce -= dt;
    // back-up only answers while somebody can actually see you
    if (this.stars && this.budget > 0 && alive < Math.min(5, this.stars) + this.extra && this.reinforce <= 0 && (!this.hidden || this.chase < 3)) {
      const s = spawnSpot(q.x, q.z, q.fx, q.fz, 80, 160, taken);
      if (s) {
        const id: CarId = this.stars >= 4 && Math.random() < 0.35 ? 'suv' : 'cop';
        const c = new Car(id, id === 'cop' ? '#e9ebee' : '#101318');
        c.put(s.x, s.z, s.h);
        c.role = 'cop';
        c.siren = true;
        c.lights = 1;
        this.units.push(new Driver(c));
        this.budget--;
      }
      this.reinforce = this.backup;
    }

    let seen = false;
    let close = 1e9;
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      const c = u.car;
      const d = dist(c.x, c.z, q.x, q.z);
      const away = ((c.x - q.x) * q.fx + (c.z - q.z) * q.fz) / Math.max(1, d) < 0.35;
      if (d > 240 || c.y < -3 || (!this.stars && (d > 90 || (away && d > 32))) || (c.dead && (u.gone += dt) > 5 && away)) {
        this.units.splice(i, 1);
        continue;
      }
      if (c.dead) {
        c.thr = c.str = 0;
        c.brk = 0.4;
        c.siren = false;
        continue;
      }
      u.replan -= dt;
      if (u.replan <= 0) {
        u.replan = 0.45 + Math.random() * 0.3;
        u.sees = !!this.stars && d < 78 && lineOfSight(c.x, c.z, q.x, q.z);
        if (this.stars && !this.hidden) {
          u.path = route(c.x, c.z, q.x, q.z);
          u.i = Math.min(1, u.path.length - 1);
        } else if (u.i >= u.path.length - 1 || (this.stars && this.chase > 0 && u.path.length < 2)) {
          // sweep streets around the last sighting, not around you
          const [ox, oz, r] = this.stars ? [this.zone.x, this.zone.z, this.zone.r * 1.3] : [c.x, c.z, 500];
          u.path = route(c.x, c.z, ox + (Math.random() - 0.5) * r, oz + (Math.random() - 0.5) * r);
          u.i = Math.min(1, u.path.length - 1);
        }
      }
      if (!this.stars) {
        c.siren = false;
        u.follow(11, dt);
        continue;
      }
      c.siren = !this.hidden;
      if (u.sees) seen = true;
      if (u.sees) close = Math.min(close, d);
      const top = Math.min(c.spec.top, Math.max(19, q.top * (this.skill + this.stars * 0.02)));
      c.tune.top = top / c.spec.top;
      u.nerve = 0.95 + this.skill * 0.3;
      if (d < 42 && u.sees) {
        const lead = clamp(d / 26, 0, 1) * 0.55;
        const v = q.speed < 3 && d < 11 ? 0 : Math.min(top, q.speed + 4 + d * 0.2);
        u.steer(q.x + q.vx * lead, q.z + q.vz * lead, v, dt);
        if (v === 0) {
          c.thr = 0;
          c.brk = c.f > 0.5 ? 1 : 0;
          c.hand = true;
        }
      } else u.follow(this.hidden ? Math.min(top, 17) : top, dt, ((i % 3) - 1) * 1.6);
    }

    if (!this.stars) return null;
    this.chase += dt;
    this.hidden = !seen;
    this.outside = dist(q.x, q.z, this.zone.x, this.zone.z) > this.zone.r;
    if (seen) {
      this.cool = Math.min(this.coolMax, this.cool + dt * 3);
      this.zone.x = q.x;
      this.zone.z = q.z;
    } else {
      this.cool -= dt * (this.outside ? 2.6 : 1);
      if (this.cool <= 0) {
        this.clear();
        return 'lost';
      }
    }
    // nobody left and nobody coming
    if (!this.budget && !alive && this.chase > 4) {
      this.clear();
      return 'lost';
    }
    const grab = q.inCar ? close < 7.6 && q.speed < 1.8 : close < 5;
    this.bust = clamp(this.bust + (grab ? dt / (q.inCar ? 3.2 : 2) : -dt * 0.8), 0, 1);
    return this.bust >= 1 ? 'busted' : null;
  }
}
