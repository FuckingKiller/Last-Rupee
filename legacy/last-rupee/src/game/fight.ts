import * as THREE from 'three';
import { Human, LOOKS, type Look } from './humans';
import { damp, dampAngle, dist } from './util';

type State = 'come' | 'wind' | 'swing' | 'hurt' | 'down';
type Ground = (x: number, z: number) => number;

/** Somebody on foot who wants to hit you. */
export class Fighter {
  human: Human;
  y = 0;
  h = 0;
  st: State = 'come';
  t = 0;
  cd = 0.8 + Math.random() * 1.2;
  max: number;
  private side = Math.random() < 0.5 ? 1 : -1;
  private k = 0;
  private v = 0;

  constructor(
    scene: THREE.Scene,
    public x: number,
    public z: number,
    public hp: number,
    look: Look = LOOKS.goon,
  ) {
    this.max = hp;
    this.human = new Human(look);
    this.human.mood = 'angry';
    scene.add(this.human.root);
  }
  get out() {
    return this.st === 'down';
  }

  /** Takes a hit. Returns true when that was the last one. */
  take(dmg: number, fx: number, fz: number, heavy: boolean) {
    if (this.out) return false;
    this.hp -= dmg;
    if (this.hp <= 0) {
      this.st = 'down';
      this.t = 0;
      this.human.mood = 'sad';
      this.human.fall(new THREE.Vector3(fx * 3.4, 2.4, fz * 3.4), heavy ? -0.7 : -0.4);
      return true;
    }
    this.st = 'hurt';
    this.t = heavy ? 0.55 : 0.34;
    this.x += fx * (heavy ? 0.5 : 0.22);
    this.z += fz * (heavy ? 0.5 : 0.22);
    return false;
  }

  /** `turn` says whether it is this one's go. Returns the damage that lands on the player this frame. */
  update(dt: number, px: number, pz: number, turn: boolean, others: Fighter[], ground: Ground, wall: (p: { x: number; z: number }) => void, time: number): number {
    const b = this.human;
    if (this.st === 'down') {
      this.t += dt;
      if (b.doll && this.t < 5) {
        const m = b.tumble(dt, ground, wall as (p: THREE.Vector3) => void);
        this.x = m.x;
        this.z = m.z;
      }
      b.face(dt, false);
      return 0;
    }
    const dx = px - this.x;
    const dz = pz - this.z;
    const d = Math.hypot(dx, dz) || 1;
    const [ux, uz] = [dx / d, dz / d];
    let hit = 0;
    let want = 0;
    let along = 1;
    this.cd -= dt;
    if (this.st === 'come') {
      const near = turn ? 1.15 : 2.5;
      if (d > near + 0.15) want = d > 6 ? 5 : d > 3 ? 3.2 : 1.7;
      else if (d < near - 0.3) (want = 1.4), (along = -1);
      if (turn && d < 1.45 && this.cd <= 0) {
        this.st = 'wind';
        this.t = 0.36;
      }
    } else if (this.st === 'wind') {
      if ((this.t -= dt) <= 0) {
        this.st = 'swing';
        this.t = 0.5;
        b.punch(this.k++);
      }
    } else if (this.st === 'swing') {
      const was = this.t;
      this.t -= dt;
      if (was > 0.32 && this.t <= 0.32 && d < 1.75) hit = 7 + Math.random() * 4;
      if (this.t <= 0) {
        this.st = 'come';
        this.cd = 1 + Math.random() * 1.3;
      }
    } else if ((this.t -= dt) <= 0) this.st = 'come';

    this.v = damp(this.v, want, 9, dt);
    const strafe = !turn && this.st === 'come' && d < 4 ? 0.8 * this.side : 0;
    this.x += (ux * this.v * along - uz * strafe) * dt;
    this.z += (uz * this.v * along + ux * strafe) * dt;
    for (const o of others) {
      if (o === this || o.out) continue;
      const q = dist(o.x, o.z, this.x, this.z);
      if (q < 0.85 && q > 0.01) {
        this.x += ((this.x - o.x) / q) * (0.85 - q) * 0.5;
        this.z += ((this.z - o.z) / q) * (0.85 - q) * 0.5;
      }
    }
    wall(this);
    this.h = dampAngle(this.h, Math.atan2(ux, uz), 10, dt);
    this.y = damp(this.y || ground(this.x, this.z), ground(this.x, this.z), 14, dt);
    b.root.position.set(this.x, this.y, this.z);
    b.root.rotation.set(this.st === 'hurt' ? -0.16 : 0, this.h, 0, 'YXZ');
    b.gaze = null;
    b.pose(dt, d < 5 ? 'guard' : 'move', Math.max(this.v, Math.abs(strafe)), time);
    b.face(dt, false);
    return hit;
  }
  dispose() {
    this.human.dispose();
  }
}
