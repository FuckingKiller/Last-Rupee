import { Driver, lineOfSight, spawnSpot } from './ai';
import { sound } from './audio';
import { Car, type CarId } from './cars';
import type { Mark } from './fx';
import type { Game } from './game';
import { LOOKS, isPerson, type Look } from './humans';
import { PLACES, curb, nodeAt, pathLength, randomCurb, route } from './layout';
import { POINTS } from './score';
import { big, toast } from './store';
import { CAST, CHATTER, DEBUT, GIGS, LOCALS, PEOPLE, RIDERS, type Beat, type GigId, type PersonId, type SpeakerId, type StoryId } from './story';
import { cash, clamp, dist, pick, wrapAngle, type Pt } from './util';

export interface Step {
  text: string | (() => string);
  /** done on foot */
  foot?: boolean;
  to?: () => Pt | null;
  r?: number;
  marks?: () => Mark[];
  enter?: () => void;
  /** running out of time ends the job; otherwise it only costs money */
  strict?: boolean;
  /** return true when finished */
  tick: (dt: number) => boolean | void;
  leave?: () => void;
  count?: () => string;
  /** replaces the comfort meter */
  meter?: () => { label: string; v: number } | null;
}

export interface Mission {
  id: string;
  title: string;
  kind: 'story' | 'gig' | 'date' | 'favour';
  gig?: GigId;
  who?: PersonId;
  color?: string;
  steps: Step[];
  pay: number;
  respect: number;
  rapport?: number;
  /** comfort left scales the pay */
  tip?: boolean;
  fem?: boolean;
  good?: string;
  bad?: string;
  win?: () => void;
  again?: () => void;
}

const nth = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const GOLD = '#ffd21f';

const LOOPS: [number, number][][] = [
  [[5, 9], [9, 9], [9, 7], [6, 7], [5, 7], [5, 9]],
  [[3, 4], [5, 4], [8, 4], [8, 7], [5, 7], [3, 7], [3, 4]],
  [[9, 4], [9, 1], [6, 1], [6, 4], [9, 4]],
  [[1, 4], [1, 9], [5, 9], [5, 4], [1, 4]],
  [[9, 5], [11, 5], [11, 9], [9, 9], [7, 9], [7, 5], [9, 5]],
];

export class Missions {
  active: Mission | null = null;
  i = 0;
  clock: number | null = null;
  /** went over the clock: the job still counts, for less money */
  late = false;
  comfort: number | null = null;
  comfortName = 'Comfort';
  retry: (() => void) | null = null;
  retryFor = 0;
  /** true while a film crew is counting tricks */
  filming = false;
  private sinceBump = 9;
  /** failed attempts per job; each one makes the next try a little kinder */
  private fails: Record<string, number> = {};

  constructor(private g: Game) {}

  get step(): Step | null {
    return this.active?.steps[this.i] ?? null;
  }

  /* ---------- running ---------- */

  start(m: Mission) {
    if (this.active) this.clean();
    this.active = m;
    this.i = 0;
    this.clock = null;
    this.comfort = null;
    this.late = false;
    this.retry = null;
    const first = m.steps.find((s) => s.text && s.text !== 'Get in a car')?.text;
    if (first && m.kind !== 'date') big(m.title, m.gig ? GIGS[m.gig].note : typeof first === 'function' ? first() : first, 2600);
    this.enter();
  }

  private enter() {
    const s = this.step;
    if (!s) return this.win();
    s.enter?.();
    this.g.reroute();
  }

  update(dt: number) {
    this.retryFor -= dt;
    this.sinceBump += dt;
    if (this.retryFor <= 0) this.retry = null;
    const s = this.step;
    if (!s) return;
    if (this.clock !== null && !this.g.lock) {
      const was = this.clock;
      this.clock -= dt;
      if (this.clock < 10 && Math.ceil(was) !== Math.ceil(this.clock)) sound.beep(false);
      if (this.clock <= 0) {
        if (s.strict || (this.active?.kind === 'gig' && this.g.save.level > 7)) return this.fail('Out of time');
        this.clock = null;
        if (!this.late) toast('Running late. Finish anyway for 60% pay', 'bad');
        this.late = true;
      }
    }
    if (this.comfort !== null) {
      const c = this.g.car;
      if (c && c.skid > 0.45) this.comfort -= 8 * dt;
      if (this.comfort <= 0) {
        // early fares put up with a rough ride, they just do not tip
        if (this.active?.gig !== 'taxi' || this.g.save.level > 6) return this.fail(this.active?.kind === 'date' ? 'She asked you to stop the car' : 'Your passenger got out');
        this.comfort = 0;
      }
    }
    if (s.tick(dt)) {
      if (this.step !== s) return;
      s.leave?.();
      this.i++;
      this.enter();
    }
  }

  /** The player's car hit something. */
  bump(power: number) {
    if (this.comfort === null || this.sinceBump < 0.4 || power < 2.5) return;
    this.sinceBump = 0;
    this.comfort -= (power - 1.5) * 2 * (1 - this.mercy);
    if (power > 6) toast(pick(['Arre! Easy!', 'I had chai in my hand.', 'Was that a kerb?', 'Slow down, bhai.'], Math.random()), 'bad');
  }

  private clean() {
    this.step?.leave?.();
    this.g.lock = false;
    this.g.passenger(null);
    this.g.everyoneHome();
    this.g.hushChatter();
    this.filming = false;
    this.g.onPunch = null;
    this.g.dropExtras();
    this.clock = null;
    this.comfort = null;
    this.active = null;
    this.g.reroute();
  }

  fail(why: string) {
    const m = this.active;
    if (!m) return;
    this.stumble();
    this.clean();
    this.g.clearFight();
    sound.lose();
    big(why, m.kind === 'gig' ? 'No pay this time' : 'Next try is a bit easier', 2400);
    if (m.again) {
      this.retry = m.again;
      this.retryFor = 14;
    }
    this.g.sync(true);
  }

  /** Remember that this job went wrong. */
  stumble() {
    const id = this.active?.id;
    if (id) this.fails[id] = (this.fails[id] ?? 0) + 1;
  }

  quit() {
    if (!this.active) return;
    const t = this.active.title;
    this.clean();
    this.g.clearFight();
    toast(`Dropped: ${t}`);
    this.g.sync(true);
  }

  private win() {
    const m = this.active;
    if (!m) return;
    const g = this.g;
    const L = g.save.level;
    let pay = m.pay;
    if (m.tip && this.comfort !== null) pay *= 0.55 + (0.45 * this.comfort) / 100;
    if (this.clock !== null && m.kind === 'gig') pay += this.clock * (5 + 3 * (L - 1));
    if (m.gig === 'courier' || m.gig === 'taxi') pay *= 1;
    if (this.late) pay *= 0.6;
    pay = Math.round(pay / 10) * 10;
    const line = m.tip && this.comfort !== null ? (this.comfort > 45 ? m.good : m.bad) : undefined;
    delete this.fails[m.id];
    this.clean();
    m.win?.();
    if (m.who && m.rapport) g.rapport(m.who, m.rapport);
    g.addRespect(m.respect);
    if (pay) g.earn(pay);
    g.scored(m.kind === 'gig' ? POINTS.gig + m.respect * 15 : m.kind === 'story' ? POINTS.story : POINTS.outing);
    if (m.kind === 'gig') {
      g.save.stats.gigs++;
      g.count('gigs');
      g.count('gig', m.gig);
      if (m.gig === 'race') g.save.stats.races++;
    }
    if (m.kind === 'story' && !g.save.done.includes(m.id)) g.save.done.push(m.id);
    sound.win();
    if (pay) big(`+${cash(pay)}`, m.title, 2600);
    else if (m.kind !== 'date') big(m.title, 'Done', 2600);
    if (line) g.chatter([[m.fem ? 'riderf' : 'riderm', line]], m.title);
    g.sync(true);
    g.autosave(m.title);
  }

  /* ---------- building blocks ---------- */

  /** 0 on a first try, up to 0.6 after several failures at the same job. */
  get mercy() {
    return Math.min(0.6, (this.fails[this.active?.id ?? ''] ?? 0) * 0.13);
  }
  /** Clocks shrink as levels climb. */
  private squeeze() {
    return Math.max(1, 2.05 - 0.1 * (this.g.save.level - 1)) * (1 + this.mercy) * this.g.hard.clock;
  }
  private par(a: Pt, b: Pt, k = 1) {
    return (pathLength(route(a.x, a.z, b.x, b.z)) / 13 + 7) * this.squeeze() * k;
  }
  private rate() {
    return (1 + 0.38 * (this.g.save.level - 1)) * this.g.hard.pay;
  }

  go(text: string, at: Pt | (() => Pt), o: { r?: number; slow?: boolean; time?: number | 'par'; then?: () => void } = {}): Step {
    const p = () => (typeof at === 'function' ? at() : at);
    const r = o.r ?? 5.5;
    return {
      text,
      to: p,
      r,
      enter: () => {
        if (o.time !== undefined) this.clock = (this.clock ?? 0) + (o.time === 'par' ? this.par(this.g.at, p()) : o.time);
      },
      tick: () => {
        const q = p();
        if (dist(this.g.at.x, this.g.at.z, q.x, q.z) > r + 0.8 || (o.slow !== false && this.g.speed > 5)) return;
        o.then?.();
        sound.gate();
        return true;
      },
    };
  }

  act(fn: () => void): Step {
    return { text: '', tick: () => (fn(), true) };
  }

  getIn(text = 'Get in a car'): Step {
    return { text, to: () => (this.g.own && !this.g.car ? { x: this.g.own.x, z: this.g.own.z } : null), r: 2.6, tick: () => !!this.g.car };
  }

  drops(label: (i: number) => string, pts: Pt[], k = 1, each?: (i: number) => void): Step {
    let i = 0;
    return {
      text: () => label(i),
      to: () => pts[i] ?? null,
      count: () => `${i}/${pts.length}`,
      enter: () => {
        i = 0;
        this.clock = (this.clock ?? 0) + this.par(this.g.at, pts[0], k);
      },
      tick: () => {
        const p = pts[i];
        if (dist(this.g.at.x, this.g.at.z, p.x, p.z) > 6.4 || this.g.speed > 5.5) return;
        i++;
        each?.(i);
        sound.coin(i);
        this.g.fx.cash(p.x, 1.2, p.z, 8);
        if (i >= pts.length) return true;
        this.clock = (this.clock ?? 0) + this.par(p, pts[i], k);
        this.g.reroute();
      },
    };
  }

  collect(label: string, pts: Pt[], secs: number): Step {
    let left: Pt[] = [];
    const nearest = () => left.slice().sort((a, b) => dist(a.x, a.z, this.g.at.x, this.g.at.z) - dist(b.x, b.z, this.g.at.x, this.g.at.z))[0] ?? null;
    return {
      text: label,
      to: nearest,
      marks: () => left.map((p) => ({ x: p.x, z: p.z, r: 5.2, color: GOLD, beam: true })),
      count: () => `${pts.length - left.length}/${pts.length}`,
      enter: () => {
        left = pts.slice();
        this.clock = secs * this.squeeze();
      },
      tick: () => {
        const n = left.length;
        left = left.filter((p) => dist(p.x, p.z, this.g.at.x, this.g.at.z) > 6.4 || this.g.speed > 7);
        if (left.length < n) {
          sound.coin(pts.length - left.length);
          this.g.reroute();
        }
        return !left.length;
      },
    };
  }

  ride(text: string, to: Pt, o: { who: string; keep?: boolean; time?: boolean; lines?: [SpeakerId, string][]; name?: string; fem?: boolean; then?: () => void }): Step {
    return {
      ...this.go(text, to, { r: 6, then: o.then }),
      enter: () => {
        if (!o.keep || this.comfort === null) this.comfort = 100;
        this.comfortName = o.who;
        if (o.time) this.clock = this.par(this.g.at, to, 1.05);
        if (o.lines) this.g.chatter(o.lines, o.name, o.fem);
      },
    };
  }

  scene(beats: Beat[], who?: SpeakerId, cast?: SpeakerId[], at?: Pt, evening = false): Step {
    let done = false;
    return {
      text: '',
      enter: () => {
        done = false;
        this.clock = null;
        this.g.stage(at, evening, () => this.g.talk(beats, { with: who, cast, here: true, onEnd: () => (done = true) }));
      },
      tick: () => done,
    };
  }

  evade(stars: number, text = 'Lose the police'): Step {
    return {
      text,
      enter: () => {
        this.clock = null;
        this.g.law.set(Math.max(1, Math.round(stars * (1 - this.mercy * 0.8))));
      },
      tick: () => this.g.law.stars === 0,
    };
  }

  /** Shadow a car without being noticed. */
  tail(pts: Pt[], text: string): Step {
    let d: Driver | null = null;
    let heat = 0;
    let far = 0;
    return {
      text: () => (heat > 0.5 ? 'Drop back, he’s noticing' : far > 0 ? 'You’re losing him' : text),
      to: () => (d ? { x: d.car.x, z: d.car.z } : null),
      marks: () => (d ? [{ x: d.car.x, z: d.car.z, r: 2.4, h: 0.7, color: '#ff8a3a' }] : []),
      meter: () => ({ label: 'His suspicion', v: heat }),
      count: () => (d ? `${Math.round(dist(d.car.x, d.car.z, this.g.at.x, this.g.at.z))} m behind` : ''),
      enter: () => {
        heat = far = 0;
        const c = new Car('sedan', '#0d0e11');
        const path: Pt[] = [];
        for (let i = 1; i < pts.length; i++) path.push(...route(pts[i - 1].x, pts[i - 1].z, pts[i].x, pts[i].z));
        const [a, b] = path;
        this.g.traffic.clearNear(a.x, a.z, 14);
        c.put(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
        c.role = 'racer';
        c.lights = 1;
        d = new Driver(c);
        d.path = path;
        d.i = 1;
        this.g.extras.push(d);
      },
      tick: (dt) => {
        const c = d!.car;
        const q = dist(c.x, c.z, this.g.at.x, this.g.at.z);
        // he waits at the lights if you fall behind
        c.tune.top = 0.5;
        d!.follow(q > 75 ? 6.5 : 11.5, dt);
        heat = clamp(heat + (q < 13 ? 0.3 : q < 20 ? 0.09 : -0.12) * dt * (1 - this.mercy), 0, 1);
        far = q > 125 ? far + dt : 0;
        if (heat >= 1) return this.fail('He spotted you');
        if (far > 9) return this.fail('You lost him');
        const e = d!.path[d!.path.length - 1];
        return dist(c.x, c.z, e.x, e.z) < 16;
      },
    };
  }

  /** Lose people who are following, by distance and corners rather than force. */
  shake(n: number, text: string, color = '#17191d'): Step {
    let gang: Driver[] = [];
    let clear = 0;
    let all = 0;
    return {
      text,
      count: () => `${Math.round(Math.min(999, ...gang.map((d) => dist(d.car.x, d.car.z, this.g.at.x, this.g.at.z))))} m clear`,
      meter: () => ({ label: 'Shaking them off', v: clear / 4 }),
      marks: () => gang.map((d) => ({ x: d.car.x, z: d.car.z, r: 2.4, h: 0.7, color: '#ff4a3a' })),
      enter: () => {
        clear = all = 0;
        gang = Array.from({ length: n }, () => this.spawnThug(9999));
        for (const d of gang) d.car.color.set(color);
      },
      tick: (dt) => {
        all += dt;
        // they tire: the longer it runs, the slower they get
        const top = this.g.topSpeed * Math.max(0.5, 0.86 + this.g.hard.rivals - all * 0.004 - this.mercy * 0.3);
        for (const d of gang) this.chaser(d, dt, top);
        const near = Math.min(...gang.map((d) => dist(d.car.x, d.car.z, this.g.at.x, this.g.at.z)));
        clear = near > 62 || gang.every((d) => !d.sees) ? clear + dt : Math.max(0, clear - dt * 2);
        return all > 6 && clear >= 4;
      },
    };
  }

  stunts(full: number, secs: number): Step {
    let from = 0;
    let goal = full;
    return {
      text: 'Drift, jump, squeeze past traffic',
      strict: true,
      count: () => `${Math.min(goal, Math.round(this.g.stuntSum - from)).toLocaleString('en-US')}/${goal.toLocaleString('en-US')}`,
      enter: () => {
        goal = Math.round((full * this.g.hard.stunts * (1 - this.mercy)) / 10) * 10;
        from = this.g.stuntSum;
        this.filming = true;
        this.clock = secs;
      },
      tick: () => this.g.stuntSum - from >= goal,
      leave: () => {
        this.filming = false;
      },
    };
  }

  private chaser(d: Driver, dt: number, top: number) {
    const g = this.g;
    const c = d.car;
    if (c.dead) {
      c.thr = c.str = 0;
      c.brk = 0.5;
      return;
    }
    const q = dist(c.x, c.z, g.at.x, g.at.z);
    d.replan -= dt;
    if (d.replan <= 0) {
      d.replan = 0.5;
      d.sees = q < 80 && lineOfSight(c.x, c.z, g.at.x, g.at.z);
      if (!d.sees) {
        d.path = route(c.x, c.z, g.at.x, g.at.z);
        d.i = Math.min(1, d.path.length - 1);
      }
    }
    c.tune.top = top / c.spec.top;
    if (d.sees) d.steer(g.at.x + g.vel.x * clamp(q / 30, 0, 0.6), g.at.z + g.vel.z * clamp(q / 30, 0, 0.6), Math.min(top, g.speed + 9), dt);
    else d.follow(top, dt);
  }

  private spawnThug(hp: number) {
    const g = this.g;
    const s = spawnSpot(g.at.x, g.at.z, g.fwd.x, g.fwd.z, 45, 120, g.extras.map((e: Driver) => e.car)) ?? { x: g.at.x, z: g.at.z + 40, h: 0 };
    const c = new Car('suv', '#0d0e11');
    c.put(s.x, s.z, s.h);
    c.role = 'thug';
    c.lights = 1;
    c.hp = hp;
    const d = new Driver(c);
    g.extras.push(d);
    return d;
  }

  takedown(n: number): Step {
    let gang: Driver[] = [];
    let base = 90;
    return {
      text: () => `Ram Rohan’s men off the road`,
      count: () => `${gang.filter((d) => d.car.dead).length}/${n}`,
      meter: () => {
        const live = gang.filter((d) => !d.car.dead).sort((a, b) => dist(a.car.x, a.car.z, this.g.at.x, this.g.at.z) - dist(b.car.x, b.car.z, this.g.at.x, this.g.at.z))[0];
        return live ? { label: 'Nearest SUV', v: live.car.hp / base } : null;
      },
      marks: () => gang.filter((d) => !d.car.dead).map((d) => ({ x: d.car.x, z: d.car.z, r: 2.6, h: 0.8, color: '#ff4a3a' })),
      enter: () => {
        base = (62 + this.g.save.level * 5) * (1 - this.mercy * 0.7);
        gang = Array.from({ length: n }, () => this.spawnThug(base));
      },
      tick: (dt) => {
        const top = Math.max(25, this.g.topSpeed * 0.97);
        for (const d of gang) {
          this.chaser(d, dt, top);
          if (!d.car.dead && (dist(d.car.x, d.car.z, this.g.at.x, this.g.at.z) > 240 || d.car.y < -3)) {
            const s = spawnSpot(this.g.at.x, this.g.at.z, this.g.fwd.x, this.g.fwd.z, 60, 140, []);
            if (s) d.car.put(s.x, s.z, s.h);
          }
        }
        return gang.every((d) => d.car.dead);
      },
    };
  }

  race(stops: [number, number][], rivals: { id: CarId; color: string; mean?: boolean }[], o: { thugs?: number; end?: Pt; edge?: number } = {}): Step {
    const g = this.g;
    const cps: Pt[] = stops.map(([i, j]) => ({ x: nodeAt(i, j)!.x, z: nodeAt(i, j)!.z }));
    if (o.end) cps[cps.length - 1] = o.end;
    let cp = 1;
    let count = 4;
    let gang: Driver[] = [];
    let thugs: Driver[] = [];
    let home = 0;
    let late = 0;
    const prog = (k: number, x: number, z: number) => k * 2000 - (cps[k] ? dist(x, z, cps[k].x, cps[k].z) : 0);
    const place = () => {
      const me = prog(cp, g.at.x, g.at.z);
      return 1 + gang.filter((d) => d.finished || prog(d.cp, d.car.x, d.car.z) > me).length;
    };
    return {
      text: () => (count > 0 ? 'Get ready' : 'Hit every gate'),
      to: () => (count > 0 ? null : (cps[cp] ?? null)),
      r: 9,
      marks: () => cps.slice(cp, cp + 2).map((p, i) => ({ x: p.x, z: p.z, r: i ? 6 : 10, h: i ? 2 : 6, color: i ? '#ffffff' : GOLD, beam: !i })),
      count: () => `${nth(place())} of ${rivals.length + 1}`,
      enter: () => {
        const [a, b] = cps;
        const h = Math.atan2(b.x - a.x, b.z - a.z);
        const f = { x: Math.sin(h), z: Math.cos(h) };
        g.law.clear();
        g.traffic.clearNear(a.x, a.z, 48);
        const spot = (n: number) => {
          const back = 13 - Math.floor(n / 2) * 7.5;
          const side = n % 2 ? 2.4 : -2.4;
          return { x: a.x + f.x * back + f.z * side, z: a.z + f.z * back - f.x * side };
        };
        const mine = Math.min(2, rivals.length);
        const p = spot(mine);
        g.car!.put(p.x, p.z, h);
        g.snapCamera(h);
        const pts: Pt[] = [];
        for (let i = 1; i < cps.length; i++)
          for (const q of route(cps[i - 1].x, cps[i - 1].z, cps[i].x, cps[i].z)) {
            const l = pts[pts.length - 1];
            if (!l || dist(l.x, l.z, q.x, q.z) > 3) pts.push(q);
          }
        gang = rivals.map((r, i) => {
          const s = spot(i >= mine ? i + 1 : i);
          const c = new Car(r.id, r.color);
          c.put(s.x, s.z, h);
          c.role = 'racer';
          c.lights = 1;
          const d = new Driver(c);
          d.path = pts;
          d.i = 1;
          d.cp = 1;
          d.nerve = 1 + g.save.level * 0.02 + Math.random() * 0.12;
          return d;
        });
        g.extras.push(...gang);
        thugs = Array.from({ length: o.thugs ?? 0 }, () => this.spawnThug(9999));
        g.lock = true;
      },
      tick: (dt) => {
        if (count > 0) {
          const was = Math.ceil(count);
          count -= dt;
          const now = Math.ceil(count);
          if (now !== was && now > 0 && now < 4) {
            big(String(now), undefined, 800);
            sound.beep();
          }
          if (count <= 0) {
            big('Go', undefined, 800);
            sound.beep(true);
            g.lock = false;
            g.reroute();
          }
          for (const d of gang) d.car.thr = 0;
          return;
        }
        const me = prog(cp, g.at.x, g.at.z);
        const pace = g.topSpeed * (0.73 + 0.0145 * Math.min(12, g.save.level) + (o.edge ?? 0) + g.hard.rivals) * (1 - this.mercy * 0.5);
        gang.forEach((d, i) => {
          const c = d.car;
          const gap = prog(d.cp, c.x, c.z) - me;
          const band = gap > 0 ? Math.max(0.72, 1 - gap / 520) : Math.min(1.07, 1 - gap / 1900);
          const top = pace * band * (1 - i * 0.012);
          c.tune.top = top / c.spec.top;
          c.tune.acc = clamp((g.accel * (0.95 + 0.01 * g.save.level)) / c.spec.acc, 0.7, 1.7);
          const q = dist(c.x, c.z, g.at.x, g.at.z);
          if (d.finished) d.steer(c.x + Math.sin(c.h) * 20, c.z + Math.cos(c.h) * 20, 0, dt);
          else if (rivals[i].mean && q < 13 && Math.abs(gap) < 60) {
            const a = Math.atan2(g.at.x - c.x, g.at.z - c.z);
            if (Math.abs(wrapAngle(a - c.h)) < 1.2) d.steer(g.at.x, g.at.z, top, dt);
            else d.follow(top, dt);
          } else d.follow(top, dt, ((i % 3) - 1) * 2.2);
          const t = cps[d.cp];
          if (t && dist(c.x, c.z, t.x, t.z) < 19) {
            d.cp++;
            if (d.cp >= cps.length) d.finished = ++home;
          }
          if (c.y < -3) c.put(cps[Math.max(0, d.cp - 1)].x, cps[Math.max(0, d.cp - 1)].z, c.h);
        });
        for (const d of thugs) this.chaser(d, dt, g.topSpeed * 0.9);
        const p = cps[cp];
        if (dist(g.at.x, g.at.z, p.x, p.z) < (cp === cps.length - 1 && o.end ? 11 : 15)) {
          cp++;
          sound.gate();
          g.reroute();
          if (cp >= cps.length) {
            const pl = home + 1;
            if (pl === 1) return true;
            const tip = Math.round((this.active?.pay ?? 0) * 0.2);
            if (this.active?.kind === 'gig') g.earn(tip);
            this.fail(o.end ? 'He got there first' : `${nth(pl)} place`);
            return;
          }
        }
        if (home >= rivals.length) {
          late += dt;
          if (late > 25) this.fail(o.end ? 'He got there first' : 'They all went home');
        }
      },
      leave: () => {
        g.lock = false;
      },
    };
  }

  /* ---------- gigs ---------- */

  gig(id: GigId) {
    const g = this.g;
    const L = g.save.level;
    const R = Math.random;
    const color = GIGS[id].color;
    const base = { kind: 'gig' as const, gig: id, id, color, title: GIGS[id].name, again: () => this.gig(id) };
    if (id === 'courier') {
      const from = randomCurb(R, g.at, 50, 190);
      const n = 2 + Math.min(3, Math.floor(L / 3));
      const pts: Pt[] = [];
      let at = from;
      let total = 0;
      for (let i = 0; i < n; i++) {
        const p = randomCurb(R, at, 130, 360 + L * 12);
        total += dist(p.x, p.z, at.x, at.z);
        pts.push(p);
        at = p;
      }
      this.start({
        ...base,
        steps: [this.go('Collect the dabbas', from), this.drops((i) => `Deliver dabba ${i + 1}, still hot`, pts)],
        pay: (420 + total * 1.05) * this.rate(),
        respect: 4 + Math.floor(L / 2),
      });
    } else if (id === 'taxi') {
      const from = randomCurb(R, g.at, 50, 170);
      const who = RIDERS[Math.floor(R() * RIDERS.length)];
      const to = randomCurb(R, from, 280, 560 + L * 15);
      this.start({
        ...base,
        steps: [
          { ...this.go(`Pick up: ${who.name}`, from), enter: () => g.passenger(from, who.fem) },
          this.act(() => g.passenger(null)),
          this.ride('Drop them off, gently', to, { who: 'Ride comfort', time: true, name: who.name, fem: who.fem, lines: who.lines.map((l): [SpeakerId, string] => [who.fem ? 'riderf' : 'riderm', l]) }),
        ],
        pay: (460 + dist(from.x, from.z, to.x, to.z) * 1.25) * this.rate(),
        fem: who.fem,
        good: who.good,
        bad: who.bad,
        tip: true,
        respect: 4 + Math.floor(L / 2),
      });
    } else if (id === 'stunt') {
      this.start({ ...base, steps: [this.getIn(), this.stunts(230 + L * 50, Math.max(55, 82 - L * 1.4))], pay: 1300 * this.rate() * (g.perk('kiara') ? 1.33 : 1), respect: 7 + Math.floor(L / 2) });
    } else if (id === 'fight') {
      this.start({ ...base, steps: [this.go('Get to the Akhada', PLACES.arcade), this.brawl(2 + Math.min(3, Math.floor(L / 3)), 42 + L * 3, 'Win the bout')], pay: 1100 * this.rate(), respect: 8 + Math.floor(L / 2) });
    } else if (id === 'race') {
      const loop = LOOPS[(L + g.save.stats.races) % LOOPS.length];
      const a = nodeAt(...loop[0])!;
      const ids: CarId[] = L < 6 ? ['hatch', 'sedan', 'muscle'] : L < 9 ? ['muscle', 'sport', 'muscle', 'sport'] : ['sport', 'super', 'sport', 'super'];
      const cols = ['#c22f2a', '#1f4fa8', '#f2b81f', '#2f7a4c'];
      this.start({
        ...base,
        steps: [this.getIn(), this.go('Drive to the start line', { x: a.x, z: a.z }, { r: 9 }), this.race(loop, ids.map((c, i) => ({ id: c, color: cols[i] })))],
        pay: 2100 * this.rate(),
        respect: 12 + L,
      });
    } else {
      const from = randomCurb(R, g.at, 90, 230);
      const to = randomCurb(R, from, 380, 700);
      const st = Math.min(4, 1 + Math.floor(L / 3));
      this.start({
        ...base,
        steps: [
          this.go('Pick up a bag. Ask nothing', from),
          this.evade(st),
          this.go('Drop the bag', to, { time: 'par' }),
        ],
        pay: (1500 + dist(from.x, from.z, to.x, to.z) * 2) * this.rate(),
        respect: 12 + L,
      });
    }
  }

  /* ---------- on foot ---------- */

  brawl(n: number, hp: number, text = 'Put them all down', looks?: Look[]): Step {
    let on = false;
    return {
      foot: true,
      text: () => (this.g.car ? 'Get out and fight' : text),
      count: () => `${on ? this.g.fighters.filter((f) => f.out).length : 0}/${n}`,
      enter: () => {
        on = false;
        this.clock = null;
      },
      tick: () => {
        const g = this.g;
        if (g.car) return;
        const left = g.fighters.filter((f) => !f.out);
        if (!on || (left.length && left.every((f) => dist(f.x, f.z, g.at.x, g.at.z) > 45))) {
          g.brawl(on ? left.length : n, hp * (1 - this.mercy * 0.6), looks);
          on = true;
          return;
        }
        return g.fighters.length > 0 && !left.length;
      },
    };
  }

  /** Pad work: she calls it, you hit it. */
  train(n: number, who: PersonId): Step {
    let k = 0;
    const at = () => this.g.npcAt(who);
    return {
      foot: true,
      text: () => (this.g.car ? 'Get out. Fists, not wheels' : 'Hit her pads. J, X or click'),
      to: () => at(),
      r: 1.4,
      count: () => `${k}/${n}`,
      enter: () => {
        k = 0;
        this.g.onPunch = () => {
          if (dist(at().x, at().z, this.g.at.x, this.g.at.z) > 2.6) return;
          k++;
          sound.smack(k % 3 === 0);
        };
      },
      tick: () => k >= n,
      leave: () => {
        this.g.onPunch = null;
      },
    };
  }

  /** Gates against the clock, taken at any speed. */
  gates(pts: Pt[], secs: number, text: string): Step {
    let i = 0;
    return {
      text,
      strict: true,
      to: () => pts[i] ?? null,
      r: 9,
      marks: () => pts.slice(i, i + 2).map((p, k) => ({ x: p.x, z: p.z, r: k ? 6 : 10, h: k ? 2 : 6, color: k ? '#ffffff' : GOLD, beam: !k })),
      count: () => `${i}/${pts.length}`,
      enter: () => {
        i = 0;
        this.clock = secs * (1 + this.mercy);
      },
      tick: () => {
        if (dist(this.g.at.x, this.g.at.z, pts[i].x, pts[i].z) > 14) return;
        i++;
        sound.gate();
        this.g.reroute();
        return i >= pts.length;
      },
    };
  }

  /** One car running, you behind it. Hit it until it stops. */
  hunt(text: string): Step {
    let d: Driver | null = null;
    let far = 0;
    let full = 100;
    const on = () => {
      const c = d!.car;
      const k = Math.floor(Math.random() * LOOPS.length);
      const [i, j] = LOOPS[k][Math.floor(Math.random() * LOOPS[k].length)];
      const n = nodeAt(i, j)!;
      d!.path = route(c.x, c.z, n.x, n.z);
      d!.i = Math.min(1, d!.path.length - 1);
    };
    return {
      text: () => (far > 0 ? 'You’re losing him' : text),
      to: () => (d ? { x: d.car.x, z: d.car.z } : null),
      marks: () => (d ? [{ x: d.car.x, z: d.car.z, r: 2.8, h: 0.8, color: '#ff4a3a' }] : []),
      meter: () => (d ? { label: 'His car', v: d.car.hp / full } : null),
      count: () => (d ? `${Math.round(dist(d.car.x, d.car.z, this.g.at.x, this.g.at.z))} m` : ''),
      enter: () => {
        far = 0;
        full = 95 * (1 - this.mercy * 0.7);
        d = this.spawnThug(full);
        d.car.color.set('#f1efe8');
        on();
      },
      tick: (dt) => {
        const c = d!.car;
        if (c.dead) return true;
        const q = dist(c.x, c.z, this.g.at.x, this.g.at.z);
        c.tune.top = (this.g.topSpeed * (q > 90 ? 0.55 : 0.8 - this.mercy * 0.35)) / c.spec.top;
        if (d!.i >= d!.path.length - 1 && dist(c.x, c.z, d!.path[d!.path.length - 1].x, d!.path[d!.path.length - 1].z) < 22) on();
        d!.follow(c.spec.top * c.tune.top, dt);
        far = q > 210 ? far + dt : 0;
        if (far > 11 || c.y < -3) return this.fail('He got away');
      },
    };
  }

  /* ---------- story ---------- */

  story(id: StoryId) {
    const ch = this.g.chap(id);
    this.g.talk(ch.intro, { with: ch.who, cast: ch.cast, at: ch.at, onEnd: () => (id === 'roof' ? this.g.roof() : this.chapter(id)) });
  }

  /** The playable half of a chapter; also where a retry starts. */
  chapter(id: StoryId) {
    const g = this.g;
    const ch = g.chap(id);
    const who = isPerson(ch.who) ? ch.who : undefined;
    const M = (steps: Step[], pay: number, respect: number, win?: () => void) => this.start({ id, title: ch.title, kind: 'story', again: () => this.chapter(id), steps, pay, respect, who, rapport: who ? 6 : 0, win });
    /** Closing scene, played where you are, with these people present. */
    const end = (w: SpeakerId, at?: Pt | null, cast?: SpeakerId[]): Step => this.scene(ch.outro, w, cast, at ?? undefined);
    const talk = (k: string, name?: string) => this.act(() => g.chatter(CHATTER[k], name));
    const N = (i: number, j: number) => ({ x: nodeAt(i, j)!.x, z: nodeAt(i, j)!.z });
    const P = PLACES;
    switch (id) {
      case 'coin':
        g.giveRani();
        return M([this.getIn('Get in the auto'), this.drops((i) => `Breakfast ${i + 1}, still warm`, [curb(2, 3, 0, 0.5), curb(3, 6, 0, 0.5), curb(1, 5, 1, 0.5)], 1.5), this.go('Back to Bunty', P.taco), end('bunty', P.taco)], 300, 8);
      case 'gown':
        return M([this.getIn('Get in. Meher rides with you'), this.act(() => g.hidePerson('meher', true)), this.ride('Take the gown to Hotel Samudra. Gently', P.hotel, { who: 'The gown', lines: CHATTER.gown }), end('meher', P.hotel, ['guard'])], 300, 10, () => g.meet('meher'));
      case 'knuckles':
        return M([this.brawl(2, 34, 'Stay on your feet'), this.scene(ch.mid!, 'gauri'), this.go('Follow Gauri to the Akhada', P.arcade), this.train(9, 'gauri'), end('gauri', P.arcade)], 200, 14, () => g.meet('gauri'));
      case 'tape':
        return M([this.getIn(), talk('tape'), this.tail([{ x: N(2, 9).x + 20, z: N(2, 9).z }, N(5, 9), N(5, 7), N(9, 7), P.docks], 'Follow the black car. Stay well back'), this.brawl(2, 44, 'Take the tape back'), end('ananya', P.docks)], 1800, 16, () => g.meet('ananya'));
      case 'boost':
        return M([this.act(() => g.fitNitro()), this.getIn('Get in. The bottle is fitted'), talk('boost'), this.gates([N(1, 4), N(1, 6), N(3, 6), N(3, 4), N(1, 4)], 62, 'Hold NITRO between the gates'), this.go('Back to Roxy', P.garage), end('roxy', P.garage)], 1500, 12);
      case 'race':
        return M(
          [this.getIn(), this.go('Drive to the start line on Ambedkar Marg', N(1, 4), { r: 9 }), this.race([[1, 4], [3, 4], [5, 4], [5, 7], [3, 7], [3, 9], [1, 9], [1, 4]], [{ id: 'hatch', color: '#1f4fb8' }, { id: 'sedan', color: '#f2b81f' }, { id: 'muscle', color: '#b3202a' }], { edge: -0.06 }), end('roxy')],
          12000,
          26,
          () => g.meet('roxy'),
        );
      case 'list':
        return M([this.getIn(), this.act(() => g.hidePerson('tanya', true)), talk('list'), this.shake(2, 'Lose her brother’s men'), this.go('Drive up to the lookout', P.lookout), end('tanya', P.lookout)], 9000, 26, () => g.meet('tanya'));
      case 'ledger':
        return M([this.getIn(), talk('ledger'), this.tail([{ x: N(2, 4).x + 20, z: N(2, 4).z }, N(5, 4), N(5, 7), N(9, 7), P.docks], 'Follow Shinde’s collector. Stay back'), this.brawl(4, 48, 'Take the ledger off them'), this.evade(2), this.go('Back to Bunty', P.taco), end('bunty', P.taco)], 4000, 26);
      case 'call':
        return M([this.getIn('Get her in the car'), this.act(() => g.hidePerson('kiara', true)), talk('call'), this.takedown(2), this.go('Get her somewhere with people: the Regal', P.teatro), end('kiara', P.teatro)], 5000, 26, () => g.meet('kiara'));
      case 'notice':
        return M([talk('notice'), this.brawl(5, 50, 'Get them off your stairs'), this.getIn(), this.drops((i) => `Get signature ${i + 1} of 5`, [curb(6, 2, 3, 0.4), curb(3, 1, 1, 0.5), curb(3, 3, 0, 0.4), curb(2, 5, 0, 0.4), curb(4, 4, 3, 0.6)], 1.15), this.go('Get it stamped at the High Court', P.law), this.go('Take it home to Aaji', P.motel), end('aaji', P.motel, ['gauri'])], 6000, 32);
      case 'debut': {
        const s = g.star();
        const first = CAST[s].name.split(' ')[0];
        return M([this.getIn(), this.act(() => g.hidePerson(s, true)), this.ride(`Drive ${first} to ${DEBUT[s].place}`, P.teatro, { who: `${first}’s nerves`, lines: CHATTER[s] }), end(s, P.teatro)], 12000, 42);
      }
      case 'gala': {
        const at = () => ({ x: g.at.x, z: g.at.z });
        return M(
          [
            this.act(() => void (g.car || g.callCar())),
            this.getIn('He’s running. Get in!'),
            talk('gala'),
            this.hunt('Stop Rohan’s car'),
            this.brawl(3, 62, 'Finish it', [LOOKS.rohan, LOOKS.goon, LOOKS.goon]),
            this.scene(ch.mid!, 'rohan', undefined, undefined),
            this.scene(ch.outro, 'tanya', ['kiara'], at()),
          ],
          25000,
          70,
        );
      }
      case 'roof':
        return g.roof();
    }
  }

  /** Time with one person, on their terms. */
  outing(id: PersonId, ep: number) {
    const g = this.g;
    const e = PEOPLE[id].eps[ep];
    const first = CAST[id].name.split(' ')[0];
    const spot = e.ride ? PLACES[e.ride] : null;
    if (!spot) return g.talk(e.beats, { with: id, onEnd: () => g.lived(id, ep) });
    this.start({
      id: `ep-${id}-${ep}`,
      title: e.title,
      kind: 'date',
      who: id,
      color: CAST[id].color,
      steps: [
        this.getIn(),
        this.act(() => g.hidePerson(id, true)),
        this.ride(`Drive ${first} to ${spot.name}`, { x: spot.x, z: spot.z }, { who: `${first}’s mood`, lines: e.lines }),
        this.scene(e.beats, id, undefined, spot, true),
      ],
      pay: 0,
      respect: 3,
      rapport: 4,
      win: () => g.lived(id, ep),
    });
  }

  favour(id: 'aaji' | 'koli') {
    const g = this.g;
    const l = LOCALS.find((q) => q.id === id)!;
    const f = l.favour!;
    let at: Pt = g.at;
    const pts = Array.from({ length: f.stops }, () => (at = randomCurb(Math.random, at, 110, 290)));
    this.start({
      id: 'favour-' + id,
      title: f.title,
      kind: 'favour',
      steps: [this.drops((i) => `Stop ${i + 1}`, pts, 1.1)],
      pay: f.pay * (1 + 0.15 * (g.save.level - 1)),
      respect: 8,
      win: () => {
        g.save.favours[id] = g.save.day;
        g.chatter([[id, f.done]]);
      },
      again: () => this.favour(id),
    });
  }
}
