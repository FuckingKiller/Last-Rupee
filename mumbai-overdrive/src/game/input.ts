import { clamp } from './util';

export type Action = 'interact' | 'vehicle' | 'horn' | 'radio' | 'camera' | 'phone' | 'map' | 'pause' | 'jump' | 'punch';

const KEY: Record<string, Action> = {
  KeyE: 'interact',
  Enter: 'interact',
  KeyF: 'vehicle',
  KeyH: 'horn',
  KeyR: 'radio',
  KeyC: 'camera',
  KeyQ: 'phone',
  Tab: 'phone',
  KeyM: 'map',
  KeyP: 'pause',
  Escape: 'pause',
  Space: 'jump',
  KeyJ: 'punch',
  KeyX: 'punch',
};

const PAD: [number, Action][] = [
  [0, 'jump'],
  [1, 'punch'],
  [2, 'interact'],
  [3, 'vehicle'],
  [4, 'horn'],
  [8, 'phone'],
  [9, 'pause'],
  [12, 'radio'],
  [11, 'camera'],
];

/** One place for keyboard, touch, mouse look and gamepad. */
class Input {
  keys = new Set<string>();
  /** written by the on-screen controls */
  touch = { x: 0, y: 0, gas: 0, brake: 0, hand: false, boost: false, run: false, horn: false, block: false };
  lookX = 0;
  lookY = 0;
  /** seconds since the player last moved the camera */
  idleLook = 9;
  /** scroll wheel and two-finger pinch: multiplies the camera distance */
  pinch = 1;
  /** game is listening; menus set this false */
  live = false;
  freeLook = true;
  private queue: Action[] = [];
  private pad: Gamepad | null = null;
  private padWas: boolean[] = [];
  private drag = new Map<number, [number, number]>();
  private attached = false;

  attach(el: HTMLElement) {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener('keydown', (e) => {
      if (!this.live) return;
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      const a = KEY[e.code];
      if (a) this.queue.push(a);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.reset());
    let downAt: [number, number, number] | null = null;
    el.addEventListener('pointerdown', (e) => {
      downAt = e.pointerType === 'mouse' && e.button === 0 ? [e.clientX, e.clientY, performance.now()] : null;
      this.drag.set(e.pointerId, [e.clientX, e.clientY]);
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointers cannot be captured */
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (this.live && e.pointerType === 'mouse' && (this.freeLook || document.pointerLockElement === el)) {
        this.lookX += clamp(e.movementX || 0, -100, 100);
        this.lookY += clamp(e.movementY || 0, -100, 100);
        this.idleLook = 0;
        return;
      }
      const p = this.drag.get(e.pointerId);
      if (!p) return;
      const two = [...this.drag].find(([id]) => id !== e.pointerId)?.[1];
      if (two) {
        const was = Math.hypot(p[0] - two[0], p[1] - two[1]);
        const now = Math.hypot(e.clientX - two[0], e.clientY - two[1]);
        if (was > 24 && now > 24) this.pinch *= was / now;
      } else {
        const k = e.pointerType === 'touch' ? 1.5 : 1;
        this.lookX += (e.clientX - p[0]) * k;
        this.lookY += (e.clientY - p[1]) * k;
      }
      p[0] = e.clientX;
      p[1] = e.clientY;
      this.idleLook = 0;
    });
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.pinch *= Math.exp(clamp(e.deltaY, -120, 120) * 0.0012);
      },
      { passive: false },
    );
    const up = (e: PointerEvent) => {
      this.drag.delete(e.pointerId);
      if (e.type === 'pointerup' && downAt && this.live && performance.now() - downAt[2] < 220 && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 6) void el.requestPointerLock?.()?.catch?.(() => undefined);
      downAt = null;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  reset() {
    this.keys.clear();
    this.lookX = this.lookY = 0;
    this.queue.length = 0;
    this.drag.clear();
    Object.assign(this.touch, { x: 0, y: 0, gas: 0, brake: 0, hand: false, boost: false, run:false, horn: false, block: false });
  }

  press(a: Action) {
    this.queue.push(a);
  }

  poll(dt: number) {
    // hold the view for as long as a finger or button is down
    this.idleLook = this.drag.size ? 0 : this.idleLook + dt;
    try {
      this.pad = navigator.getGamepads?.().find((g) => g && g.connected) ?? null;
    } catch {
      // some embeds forbid gamepad access; carry on without it
      this.pad = null;
    }
    if (!this.pad) return;
    PAD.forEach(([b, a]) => {
      const on = !!this.pad!.buttons[b]?.pressed;
      if (on && !this.padWas[b] && this.live) this.queue.push(a);
      this.padWas[b] = on;
    });
    const rx = this.pad.axes[2] ?? 0;
    const ry = this.pad.axes[3] ?? 0;
    if (Math.hypot(rx, ry) > 0.2) {
      this.lookX += rx * 620 * dt;
      this.lookY += ry * 380 * dt;
      this.idleLook = 0;
    }
  }

  drain(): Action[] {
    const q = this.queue;
    this.queue = [];
    return q;
  }

  private on(...k: string[]) {
    return k.some((c) => this.keys.has(c));
  }
  private axis(i: number) {
    const v = this.pad?.axes[i] ?? 0;
    return Math.abs(v) > 0.18 ? v : 0;
  }
  private btn(i: number) {
    return this.pad?.buttons[i]?.value ?? 0;
  }

  /** Walking: x right, y forward. */
  move() {
    const x = +this.on('KeyD', 'ArrowRight') - +this.on('KeyA', 'ArrowLeft') + this.touch.x + this.axis(0);
    const y = +this.on('KeyW', 'ArrowUp') - +this.on('KeyS', 'ArrowDown') + this.touch.y - this.axis(1);
    const l = Math.hypot(x, y);
    const k = l > 1 ? 1 / l : 1;
    return { x: x * k, y: y * k, run: this.on('ShiftLeft', 'ShiftRight') || this.touch.run || Math.hypot(this.touch.x, this.touch.y) > 0.92 || this.btn(5) > 0.5 };
  }

  block() {
    return this.on('KeyK') || this.touch.block || this.btn(6) > 0.5;
  }

  drive() {
    const t = this.touch;
    return {
      thr: clamp(+this.on('KeyW', 'ArrowUp') + Math.max(t.gas,t.brake?0:Math.max(0,(t.y-.08)/.92)) + this.btn(7), 0, 1),
      brk: clamp(+this.on('KeyS', 'ArrowDown') + Math.max(t.brake,t.gas?0:Math.max(0,(-t.y-.13)/.87)) + this.btn(6), 0, 1),
      str: clamp(+this.on('KeyD', 'ArrowRight') - +this.on('KeyA', 'ArrowLeft') + t.x + this.axis(0), -1, 1),
      hand: this.on('Space') || t.hand || this.btn(0) > 0.5,
      boost: this.on('ShiftLeft', 'ShiftRight', 'KeyN') || t.boost || this.btn(5) > 0.5,
      horn: this.on('KeyH') || t.horn || this.btn(4) > 0.5,
    };
  }
}

export const input = new Input();
