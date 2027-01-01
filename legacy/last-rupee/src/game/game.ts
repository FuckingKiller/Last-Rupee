import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { PORTRAIT } from '../assets/portraits';
import { Law, type Driver, type Quarry } from './ai';
import { STATIONS, sound, type Track } from './audio';
import { Car, CarPool, collideCars, collideStatic, type CarId } from './cars';
import { City, LUCKY } from './city';
import { Crowd } from './crowd';
import { Fx, type Mark } from './fx';
import { Fighter } from './fight';
import { Human, LOOKS, isPerson, starLook, veerLook, type Look, type Pose } from './humans';
import { input, type Action } from './input';
import { BEACH_Z, DX, DZ, PLACES, RAMPS, SOUTH, WATER_Y, districtAt, groundY, nearestStreet, onRoad, parkOffset, randomCurb, rampY, route, solids, streetAt, type Place, type PlaceId, type Solid } from './layout';
import { SHOP_BLIPS, type Blip, type MapView } from './map';
import { Missions } from './missions';
import { loadPeople } from './people';
import type { Prop } from './props';
import { U } from './shared';
import { COMBO_MAX, COMBO_SECS, POINTS, difficulty, keepBest, levelFor, levelNews, startOf } from './score';
import { Sky } from './sky';
import { big, freshSave, loadSave, toast, ui, uiNow, writeSave, writeSettings, useUI, type GoalLine, type Prompt, type Quality, type Save, type ShopId, type Slot, SLOTS } from './store';
import {
  BIZ, CAST, CHAPTERS, CARS, CUTS, DEBUT, ENDINGS, GLOW_SAYS, HIDEOUTS, LAST_WORDS, LEVELS, LOCALS, OUTFITS, PEOPLE, PEOPLE_IDS, PROLOGUE, ROOF, SMALLTALK, STARS, STREET, UPGRADES,
  carName, clock, dateOf, isStar, levelAt, rankOf, trustWord,
  type Beat, type BizId, type Chapter, type Choice, type Flags, type GigId, type GlowItem, type Goal, type Mood, type PersonId, type SpeakerId, type StarId, type StoryId, type UpId,
} from './story';
import { grainTexture } from './textures';
import { Traffic, type Around } from './traffic';
import { cash, clamp, damp, dampAngle, dist, lerp, smooth, wrapAngle, type Pt } from './util';
import { hush, loadVoices, loudness, prepare, speak } from './voice';

interface Npc {
  id: SpeakerId;
  human: Human | null;
  at: PlaceId;
  /** metres along the pavement from the marker */
  off: number;
  x: number;
  y: number;
  z: number;
  h: number;
  pose: Pose;
  hidden: boolean;
}

interface Dialogue {
  beats: Beat[];
  i: number;
  who: SpeakerId;
  /** waiting for a pick */
  choosing: Choice[] | null;
  opts: TalkOpts;
}
interface TalkOpts {
  with?: SpeakerId;
  /** others standing here too */
  cast?: SpeakerId[];
  at?: PlaceId;
  /** play it on the spot prepared by stage() */
  here?: boolean;
  onEnd?: () => void;
  onAct?: (act: string) => void;
  /** keep the current camera */
  still?: boolean;
  /** one person at the wheel or on the line; nobody walks anywhere */
  far?: boolean;
}

/** Game hours that pass per real second. A day lasts a little under fifteen minutes. */
const PACE = 1 / 36;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const FLY: [THREE.Vector3, THREE.Vector3][] = [
  [V(-330, 46, 560), V(40, 46, 0)],
  [V(-190, 18, 462), V(-20, 26, 150)],
  [V(-60, 24, 350), V(-50, 40, 0)],
  [V(-60, 30, 130), V(80, 60, -40)],
  [V(-60, 62, -130), V(120, 60, 0)],
  [V(150, 176, -240), V(90, 60, 60)],
  [V(420, 74, 60), V(430, 6, 330)],
  [V(380, 52, 500), V(200, 14, 250)],
  [V(60, 34, 600), V(-110, 24, 540)],
  [V(-190, 40, 660), V(-110, 24, 470)],
];

const tmp = new THREE.Vector3();
const buf: Solid[] = [];
const pbuf: Prop[] = [];

/** Runs the city. React only draws what this puts in the store. */
export class Game {
  renderer!: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(62, 1, 0.25, 2800);
  sky!: Sky;
  city!: City;
  pool!: CarPool;
  crowd!: Crowd;
  traffic!: Traffic;
  fx!: Fx;
  readonly law = new Law();
  readonly missions = new Missions(this);
  save: Save = freshSave();

  time = 0;
  lock = false;
  at: Pt = { x: 0, z: 0 };
  vel: Pt = { x: 0, z: 0 };
  fwd: Pt = { x: 0, z: 1 };
  speed = 0;
  car: Car | null = null;
  own: Car | null = null;
  extras: Driver[] = [];
  stuntSum = 0;
  /** city level, worked out from the score */
  heat = 1;
  hard = difficulty(1);
  private combo = 0;
  private comboT = 0;
  /** levels reached but not announced yet */
  private heatNews = 0;
  waypoint: Pt | null = null;
  path: Pt[] | null = null;

  private hero!: Human;
  fighters: Fighter[] = [];
  private swingCd = 0;
  private swings = 0;
  /** a training partner counts punches here */
  onPunch: (() => void) | null = null;
  private body: 'ok' | 'doll' | 'rise' = 'ok';
  private bodyT = 0;
  private autoT = 0;
  private real = 0.016;
  private shots = 0;
  private lineMood: Mood = 'calm';
  private barkT = 6;
  private saveT = 0;
  private mugs = new Map<string, string>();
  private p = { x: 0, y: 0.16, z: 0, h: 0, vx: 0, vy: 0, vz: 0, ground: true, stun: 0, tip: 0 };
  private jumpQ = false;
  private stepT = 0;
  private npcs: Npc[] = [];
  private fare: Human | null = null;
  private dlg: Dialogue | null = null;

  // camera
  private yaw = 0;
  private pitch = 0.16;
  private lookYaw = 0;
  private lookPitch = 0;
  private zoom = 1;
  private shot: { pos: THREE.Vector3; look: THREE.Vector3; fov: number; orbit?: { r: number; y: number; a: number }; push?: number } | null = null;
  private shake = 0;
  private flyT = 0;
  private flyP!: THREE.CatmullRomCurve3;
  private flyL!: THREE.CatmullRomCurve3;
  private camPos = new THREE.Vector3();

  // driving
  nitro = 1;
  private nitroDry = false;
  private hornT = 0;
  private sinceHit = 9;
  private sinceCop = 9;
  private trickT = 0;
  private boosting = false;
  private armed = true;
  private set: { x: number; z: number; h: number } | null = null;
  private onStage = new Set<SpeakerId>();
  /** follows the lens in cut scenes so faces are never lost in shade */
  private key = new THREE.PointLight('#ffe6c8', 0, 7, 1.6);
  private speakT = 0;
  private chat: { who: SpeakerId; name: string; text: string; fem?: boolean }[] = [];
  private chatT = 0;
  private inGame = false;
  dirty = false;
  private drift = 0;
  private driftOff = 0;
  private near = new Map<Car, number>();
  private lastRamp = { i: -1, t: -9 };
  private exhaust = 0;
  private jets: { x: number; z: number; t: number }[] = [];
  private dying = 0;

  // timers
  private hudT = 0;
  private propT = 0;
  private propAt = V(1e6, 0, 0);
  private routeT = 0;
  private slow = 0;
  private doneT = 0;
  private areaName = '';
  private tips = new Set<string>();
  private last = 0;
  private fps = 60;
  private fpsT = 0;
  private dpr = 1;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private propScale = 1;
  private preview: Car | null = null;
  private look = '';
  private stacks: { x: number; z: number; on: boolean; t: number }[] = [];
  private coins: { x: number; z: number; on: boolean }[] = [];
  private rails: Car[] = [];
  private ambientFirst = true;

  /* ---------- setting up ---------- */

  async boot(canvas: HTMLCanvasElement, progress: (t: number) => void) {
    const breathe = () => new Promise<void>((r) => setTimeout(r, 16));
    const patience = (p: Promise<unknown>, ms: number) => Promise.race([p.catch(() => undefined), new Promise((r) => setTimeout(r, ms))]);
    progress(0.08);
    await patience(Promise.all(['64px Shrikhand', '800 64px "Archivo Variable"', '16px "Martian Mono"'].map((f) => document.fonts.load(f))), 1800);
    const images: Record<string, HTMLImageElement> = {};
    await patience(
      Promise.all(
        Object.entries(PORTRAIT).map(
          ([id, src]) =>
            new Promise<void>((done) => {
              const i = new Image();
              i.onload = i.onerror = () => done();
              i.src = src;
              images[id] = i;
            }),
        ),
      ),
      2500,
    );
    progress(0.2);
    await breathe();

    const q = uiNow().settings.quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q !== 'low', powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    U.uGrain.value = grainTexture();
    await Promise.all([loadPeople(this.renderer, (t) => progress(0.2 + t * 0.15)), loadVoices()]);
    this.sky = new Sky(this.scene, { shadow: 1024, range: 60, fog: 0.0012 });
    progress(0.4);
    await breathe();
    this.city = new City(images, true);
    this.scene.add(this.city.group);
    progress(0.7);
    await breathe();
    this.pool = new CarPool(true);
    this.crowd = new Crowd(q === 'high' ? 34 : q === 'medium' ? 22 : 13, true);
    this.fx = new Fx(this.city.props.lamps);
    this.scene.add(this.pool.group, this.crowd.group, this.fx.group, this.key);
    this.traffic = new Traffic(this.city, (x, z) => sound.honk(1 - dist(x, z, this.at.x, this.at.z) / 60));
    progress(0.85);
    await breathe();

    const homes: [SpeakerId, PlaceId, number, Pose][] = [
      ['bunty', 'taco', 0, 'move'],
      ['dada', 'bo', 0, 'cross'],
      ['meher', 'threads', 0, 'shy'],
      ['gauri', 'arcade', 0, 'cross'],
      ['ananya', 'radio', 0, 'shy'],
      ['roxy', 'garage', 0, 'hip'],
      ['tanya', 'tower', 0, 'phone'],
      ['kiara', 'teatro', 0, 'move'],
      ['rohan', 'hotel', 2.2, 'cross'],
      ...LOCALS.map((l): [SpeakerId, PlaceId, number, Pose] => [l.id, l.at, l.off, l.id === 'koli' ? 'rail' : l.id === 'guard' ? 'cross' : 'move']),
    ];
    for (const [id, at, off, pose] of homes) {
      const n: Npc = { id, human: null, at, off, x: 0, y: 0, z: 0, h: 0, pose, hidden: false };
      this.sendHome(n);
      this.npcs.push(n);
    }
    this.dress('worn', 'messy');
    this.flyP = new THREE.CatmullRomCurve3(FLY.map((f) => f[0]), true, 'centripetal');
    this.flyL = new THREE.CatmullRomCurve3(FLY.map((f) => f[1]), true, 'centripetal');
    this.stacks = Array.from({ length: 60 }, () => ({ ...randomCurb(Math.random, { x: 0, z: 0 }, 0, 9999), on: true, t: 0 }));
    this.coins = LUCKY.map(([x, z]) => ({ x, z, on: true }));

    this.quality(q);
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      sound.suspend(document.hidden);
      if (document.hidden && uiNow().screen === 'play') this.open('pause');
      this.last = performance.now();
    });
    window.addEventListener('beforeunload', (e) => {
      if (this.inGame && this.missions.active) e.preventDefault();
    });
    input.attach(canvas);
    this.last = performance.now();
    progress(1);
    // draw once before saying we are ready, so Play never opens on a black screen
    this.frame(performance.now() + 16);
    ui({ ready: true });
    requestAnimationFrame(this.loop);
  }

  quality(q: Quality) {
    const o = { high: [2, 2048, 80, 1, 0.0011], medium: [1.4, 1024, 56, 0.8, 0.0014], low: [1, 0, 40, 0.5, 0.0021] }[q];
    this.dpr = Math.min(window.devicePixelRatio || 1, o[0]);
    this.sky.setQuality(o[1], o[2], o[4]);
    this.city.props.shadowRange = o[2] * 1.1;
    this.propScale = o[3];
    this.propAt.set(1e6, 0, 0);
    this.traffic.target = q === 'high' ? 20 : q === 'medium' ? 14 : 9;
    this.traffic.parkMax = q === 'high' ? 24 : q === 'medium' ? 15 : 9;
    this.traffic.parkRange = q === 'high' ? 140 : q === 'medium' ? 105 : 80;
    if (q === 'high') {
      if (!this.composer) {
        const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
        this.composer = new EffectComposer(this.renderer, rt);
        this.composer.addPass(new RenderPass(this.scene, this.cam));
        this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.55, 0.92);
        this.composer.addPass(this.bloom);
        this.composer.addPass(new OutputPass());
      }
    } else {
      this.composer?.dispose();
      this.composer = null;
      this.bloom = null;
    }
    this.resize();
  }

  private resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h);
    this.composer?.setPixelRatio(this.dpr);
    this.composer?.setSize(w, h);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  settings(o: Partial<ReturnType<typeof uiNow>['settings']>) {
    const s = { ...uiNow().settings, ...o };
    if (o.voices === false) hush();
    ui({ settings: s });
    writeSettings(s);
    sound.setVolume(s.volume);
    sound.musicOn = s.music;
    if (o.quality) this.quality(o.quality);
  }

  /* ---------- starting and stopping ---------- */

  /** Starts a new game with the night on the steps, or picks up a saved one. */
  begin(cont: boolean, slot: Slot = 'auto') {
    const s = uiNow().settings;
    try {
      sound.start();
      sound.wake();
      sound.setVolume(s.volume);
      sound.musicOn = s.music;
    } catch {
      /* no audio device: play in silence */
    }
    if (this.missions.active) this.missions.quit();
    this.law.clear();
    this.law.units = [];
    this.traffic.clear();
    const old = cont ? (loadSave(slot) ?? SLOTS.map((q) => loadSave(q)).find(Boolean) ?? null) : null;
    this.save = old ?? freshSave();
    this.car = null;
    this.own = null;
    this.clearFight();
    this.combo = this.heatNews = 0;
    this.setHeat(levelFor(this.save.score));
    this.stuntSum = 0;
    this.tips.clear();
    this.waypoint = null;
    this.areaName = '';
    this.dying = 0;
    this.shot = null;
    this.set = null;
    this.dlg = null;
    this.armed = true;
    this.nitro = 1;
    this.body = 'ok';
    this.saveT = 0;
    this.hushChatter();
    for (const n of this.npcs) this.forget(n);
    this.everyoneHome();
    this.coins.forEach((c, i) => (c.on = !this.save.lucky.includes(i)));
    this.dress(this.save.outfit, this.save.cut);
    const home = PLACES.motel;
    if (old && (old.x || old.z)) this.stand(old.x, old.z, 0);
    else this.stand(home.sx - 12, home.sz + 0.6, -1.35);
    if (this.save.cars.length) this.parkOwnNear(this.at.x, this.at.z);
    this.ambientFirst = true;
    this.inGame = true;
    this.dirty = false;
    this.sync(true);
    ui({ screen: 'play', levelTitle: levelAt(this.save.level).title, ticket: null, receipt: null, talk: null, shop: null, task: null, trick: null, fight: null });
    this.reroute();
    if (old) {
      const l = levelAt(this.save.level);
      big(l.title, `${dateOf(this.save.day).text}, ${clock(this.save.hour)}`, 3400);
    } else this.prologue();
  }

  /** Hotel Samudra, the night before everything. */
  private prologue() {
    const p = PLACES.hotel;
    this.save.hour = 21.2;
    this.lock = true;
    ui({ fade: true });
    this.stand(p.sx, p.sz + 2, 0);
    this.ambientFirst = true;
    window.setTimeout(() => {
      this.set = { x: p.sx, z: p.sz, h: Math.atan2(DX[p.side], DZ[p.side]) };
      this.lock = false;
      this.talk(PROLOGUE, {
        with: 'kiara',
        cast: ['rohan', 'guard'],
        here: true,
        onEnd: () => {
          sound.coinFlip();
          ui({ fade: true });
          window.setTimeout(() => {
            this.save.hour = 7;
            this.save.day = 1;
            const h = PLACES.motel;
            this.stand(h.sx - 12, h.sz + 0.6, -1.35);
            this.ambientFirst = true;
            this.armed = true;
            this.sync(true);
            this.reroute();
            ui({ fade: false });
            big('One rupee', 'By morning, eleven million people had seen it', 4600);
            this.autosave('Day one');
          }, 900);
        },
      });
      ui({ fade: false });
    }, 700);
  }

  /** Quietly keeps your place after anything that matters. */
  autosave(label: string) {
    if (!this.inGame) return;
    this.saveT = 0;
    this.write(label);
    ui((s) => ({ saved: s.saved + 1 }));
  }
  /** One of three slots you control, from the pause menu. No time passes. */
  saveTo(slot: Slot) {
    this.save.x = this.at.x;
    this.save.z = this.at.z;
    this.save.label = `${levelAt(this.save.level).title}. ${dateOf(this.save.day).text}, ${clock(this.save.hour)}`;
    const ok = writeSave(this.save, slot);
    if (ok) this.dirty = false;
    ui({ hasSave: true });
    return ok;
  }

  /** Leaves without saving; the quit screen has already warned about that. */
  toTitle() {
    if (this.missions.active) this.missions.quit();
    this.hushChatter();
    this.inGame = false;
    sound.quiet();
    this.clearFight();
    ui({ screen: 'title', hasSave: SLOTS.some((q) => !!loadSave(q)) });
  }

  open(screen: 'phone' | 'map' | 'pause') {
    if (uiNow().screen !== 'play') return;
    input.reset();
    sound.quiet();
    sound.tap();
    this.sync(true);
    ui({ screen });
  }

  resume() {
    input.reset();
    this.shot = null;
    this.talkAt = null;
    this.preview = null;
    if (uiNow().screen === 'shop') this.onStage.clear();
    if (this.glowKey) {
      const who = this.glowKey.slice(0, this.glowKey.indexOf('{')) as PersonId;
      this.glowKey = '';
      this.refresh(who);
    }
    sound.wake();
    if (this.car) this.car.hidden = false;
    if (this.own) this.own.hidden = false;
    if (this.look !== this.save.outfit + this.save.cut) this.dress(this.save.outfit, this.save.cut);
    this.last = performance.now();
    ui({ screen: 'play', shop: null });
    this.sync(true);
  }

  private write(label: string) {
    this.save.x = this.at.x;
    this.save.z = this.at.z;
    this.save.label = label;
    if (!writeSave(this.save)) return toast('This browser is blocking saves', 'bad');
    this.dirty = false;
    ui({ hasSave: true });
  }

  /* ---------- frame ---------- */

  private loop = (now: number) => {
    requestAnimationFrame(this.loop);
    this.frame(now);
  };

  private frame(now: number) {
    const raw = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    const dt = Math.min(0.05, raw || 0.016);
    // voices run in real time, so scenes do too, however slowly this machine draws
    this.real = Math.min(1, raw || 0.016);
    const scr = uiNow().screen;
    input.live = scr === 'play';
    input.poll(dt);
    const acts = input.drain();
    this.govern(raw);

    if (scr === 'title' || scr === 'graphics') this.flyover(dt);
    else if (scr === 'play') this.play(dt, acts);
    else if (scr === 'talk' || scr === 'ending') this.ambient(dt);
    else this.idle(dt);

    this.dressScene(dt, scr);
  }

  /** Trades resolution for speed on slow machines. */
  private govern(raw: number) {
    if (raw <= 0 || raw > 1.5) return;
    this.fps = lerp(this.fps, 1 / raw, 0.05);
    this.fpsT += raw;
    if (this.fpsT < 5) return;
    this.fpsT = 0;
    if (this.fps >= 27) return;
    if (this.dpr > 0.62) {
      this.dpr = Math.max(0.6, this.dpr * 0.84);
      if (this.composer) {
        this.composer.dispose();
        this.composer = null;
        this.bloom = null;
      }
      this.resize();
    } else {
      // sharpness is already down; thin the crowd out, then drop shadows
      if (this.crowd.limit > 8) this.crowd.limit = Math.max(8, Math.floor(this.crowd.limit * 0.7));
      else if (this.renderer.shadowMap.enabled && this.fps < 22) {
        this.renderer.shadowMap.enabled = false;
        this.sky.setQuality(0, 40, 0.0021);
      }
    }
  }

  private flyover(dt: number) {
    this.time += dt;
    this.flyT = (this.flyT + dt / 150) % 1;
    this.flyP.getPoint(this.flyT, this.cam.position);
    this.flyL.getPoint(this.flyT, tmp);
    this.cam.lookAt(tmp);
    if (this.cam.fov !== 55) {
      this.cam.fov = 55;
      this.cam.updateProjectionMatrix();
    }
    const f = this.cam.getWorldDirection(tmp);
    const reach = 90;
    this.around(dt, this.cam.position.x + f.x * reach, this.cam.position.z + f.z * reach, f.x, f.z);
  }

  private around(dt: number, x: number, z: number, fx: number, fz: number, free: Car[] = []) {
    const walkers = this.crowd.peds.filter((p) => p.st !== 'down');
    if (!this.car && uiNow().screen === 'play') walkers.push({ x: this.p.x, z: this.p.z } as (typeof walkers)[number]);
    const w: Around = { px: x, pz: z, fx, fz, others: free, walkers, player: this.car, time: this.time, night: this.sky.night };
    this.traffic.update(dt, w, this.ambientFirst);
    const danger = free.filter((c) => c.speed > 3);
    const { hits } = this.crowd.update(dt, x, z, fx, fz, danger, this.ambientFirst);
    this.ambientFirst = false;
    return hits;
  }

  private idle(dt: number) {
    // menus: hold the world still, let the shop camera turn
    if (this.shot?.orbit) this.shot.orbit.a += dt * 0.35;
    this.camera(dt);
  }

  private ambient(dt: number) {
    this.time += dt;
    const free = this.free();
    if (this.car) {
      this.car.thr = this.car.str = 0;
      this.car.brk = this.car.f > 0.3 ? 0.9 : 0;
      this.car.hand = true;
      this.car.step(dt);
    }
    this.around(dt, this.at.x, this.at.z, this.fwd.x, this.fwd.z, free);
    if (this.shot?.orbit) this.shot.orbit.a += dt * 0.045;
    if (uiNow().screen === 'talk') this.runScene();
    this.camera(dt);
  }

  private free(): Car[] {
    const f: Car[] = [];
    if (this.car) f.push(this.car);
    if (this.own && this.own !== this.car) f.push(this.own);
    for (const u of this.law.units) f.push(u.car);
    for (const e of this.extras) f.push(e.car);
    return f;
  }

  private play(dt: number, acts: Action[]) {
    this.time += dt;
    const S = this.save;
    if (!this.missions.active || S.hour < 23.5) this.pass(dt * PACE);
    this.dirty = true;
    if (S.health < 100 && this.sinceHit > 6) S.health = Math.min(100, S.health + dt * 2);
    S.stats.minutes += dt / 60;
    this.sinceHit += dt;
    this.sinceCop += dt;
    this.hornT -= dt;
    this.swingCd -= dt;
    if ((this.saveT += dt) > 45 && !this.missions.active && !this.law.stars && !this.dying && this.body === 'ok' && !this.fighters.length) this.autosave(`${levelAt(S.level).title}. ${dateOf(S.day).text}, ${clock(S.hour)}`);

    this.prompts = this.scan();
    for (const a of acts) this.action(a);
    if (uiNow().screen !== 'play') return this.camera(dt);

    const c = this.car;
    if (c) {
      // keep out of trouble and a battered car limps back to 60%
      if (this.sinceHit > 5 && !c.dead && c.hp < c.spec.hp * 0.6) c.hp += dt * 3;
      const i = input.drive();
      const off = this.lock || c.dead;
      c.thr = off ? 0 : i.thr;
      c.brk = off ? 0 : i.brk;
      c.str = off ? 0 : i.str;
      c.hand = off || i.hand;
      // nitro: only once a kit is fitted; a tank lasts a few seconds and drifting refills it
      const kit = this.kit();
      if (this.nitro <= 0) this.nitroDry = true;
      if (!i.boost && this.nitro > 0.08) this.nitroDry = false;
      c.boost = !off && kit > 0 && i.boost && !this.nitroDry;
      if (c.boost) c.thr = 1;
      if (c.boost && !this.boosting) {
        sound.nitro();
        this.shake = Math.max(this.shake, 0.3);
      }
      this.boosting = c.boost;
      this.nitro = clamp(this.nitro + (c.boost ? -dt / (2.4 + 1.1 * kit) : dt / 16), 0, 1);
      if (i.horn && this.hornT <= 0) {
        this.hornT = 0.5;
        this.crowd.scare(c.x + Math.sin(c.h) * 9, c.z + Math.cos(c.h) * 9, 8);
      }
      c.lights = this.sky.night > 0.2 ? 1 : 0;
    }

    this.rails = [...this.traffic.cars()];
    const n = Math.max(1, Math.ceil(dt * 75));
    for (let k = 0; k < n; k++) this.sim(dt / n);

    if (c) {
      this.at.x = c.x;
      this.at.z = c.z;
      this.vel.x = c.vx;
      this.vel.z = c.vz;
      this.speed = c.speed;
      this.p.x = c.x;
      this.p.z = c.z;
      this.p.y = c.y;
      S.stats.km += (c.speed * dt) / 1000;
      S.stats.best = Math.max(S.stats.best, c.speed * 3.6);
    } else {
      this.at.x = this.p.x;
      this.at.z = this.p.z;
      this.vel.x = this.p.vx;
      this.vel.z = this.p.vz;
      this.speed = Math.hypot(this.p.vx, this.p.vz);
    }

    const free = this.free();
    const hits = this.around(dt, this.at.x, this.at.z, this.fwd.x, this.fwd.z, free);
    for (const h of hits)
      if (h === c) {
        sound.thud();
        this.addRespect(-3, true);
        this.law.raise(0.6);
        this.shake = Math.max(this.shake, 0.25);
        toast('You hit someone. Reputation −3', 'bad');
      }

    this.fights(dt);
    if (uiNow().screen !== 'play') return;
    this.street(dt);
    this.police(dt, free);
    if (uiNow().screen !== 'play') return;
    if (c) this.tricks(dt, c);
    this.runProps(free);
    this.pickups(dt);
    if (this.combo && !this.drift && (this.comboT -= dt) <= 0) this.combo = 0;
    this.trickT -= dt;
    if (this.trickT <= 0 && uiNow().trick) ui({ trick: null });
    this.chatting();
    this.missions.update(dt);
    if (uiNow().screen !== 'play') return;
    this.driveFx(dt, free);
    this.world(dt);
    this.camera(dt);
  }

  /* ---------- physics ---------- */

  private sim(h: number) {
    const me = this.car;
    if (me) {
      const bump = me.step(h);
      if (bump > 3) this.hit(bump, null);
      const w = collideStatic(me);
      if (w > 1.5) this.hit(w, null);
      if (me.landed > 0) this.landed(me);
    } else this.walk(h);
    if (this.own && this.own !== me) {
      const o = this.own;
      if (o.speed > 0.05 || !o.grounded) {
        o.thr = o.str = 0;
        o.brk = 0;
        o.hand = true;
        o.step(h);
        collideStatic(o);
      }
    }
    for (const d of [...this.law.units, ...this.extras]) {
      d.car.step(h);
      const w = collideStatic(d.car);
      if (w > 7) d.car.hurt((w - 6) * (d.car.role === 'thug' ? 1.3 : 0.6));
    }
    const free = this.free();
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) this.crash(free[i], free[j], collideCars(free[i], free[j]));
      for (const b of this.rails) {
        if (Math.abs(b.x - free[i].x) > 9 || Math.abs(b.z - free[i].z) > 9) continue;
        this.crash(free[i], b, collideCars(free[i], b));
      }
    }
    for (const b of this.rails) if (!b.rail && b.speed > 0.6) collideStatic(b);
  }

  private crash(a: Car, b: Car, power: number) {
    if (power < 0.9) return;
    const me = this.car;
    for (const q of [a, b]) {
      if (q.role === 'traffic') this.traffic.shunt(q, power);
      if (q === me) continue;
      const was = q.dead;
      if (power > 4.5) q.hurt((power - 4) * (q.role === 'thug' ? 2.5 : q.role === 'cop' ? 1.3 : 0.9));
      if (q.dead && !was && (q.role === 'thug' || q.role === 'cop')) {
        toast(q.role === 'thug' ? 'One down' : 'Police jeep out', 'good');
      }
    }
    if (a === me || b === me) this.hit(power, a === me ? b : a);
    else if (power > 4) {
      const d = dist(a.x, a.z, this.at.x, this.at.z);
      if (d < 70) {
        this.fx.sparks((a.x + b.x) / 2, a.y + 0.6, (a.z + b.z) / 2, 8);
        sound.crash(power * (1 - d / 80));
      }
    }
  }

  /** The player's car hit something hard. */
  private hit(power: number, o: Car | null) {
    const c = this.car!;
    if (power < 2) return;
    if (this.sinceHit > 0.12) {
      sound.crash(power);
      const s = Math.sin(c.h);
      const k = Math.cos(c.h);
      this.fx.sparks(o ? (c.x + o.x) / 2 : c.x + s * c.spec.L * 0.5, c.y + 0.55, o ? (c.z + o.z) / 2 : c.z + k * c.spec.L * 0.5, Math.min(26, 5 + power));
      if (power > 6 && this.sinceHit > 0.6) {
        this.save.stats.crashes++;
        this.combo = 0;
      }
    }
    this.sinceHit = 0;
    this.shake = Math.max(this.shake, Math.min(1, power / 20));
    this.missions.bump(power);
    this.near.clear();
    if (o?.role === 'cop' && power > 4 && this.sinceCop > 3) {
      this.sinceCop = 0;
      this.law.raise(1);
    } else if (o?.role === 'traffic' && power > 8) this.law.raise(0.16);
    if (power > 11) this.harm((power - 11) * 1.1);
    const was = c.dead;
    c.hurt(Math.max(0, power - 6.5) * (o?.role === 'thug' || o?.role === 'cop' ? 0.45 : 0.7));
    if (c.dead && !was) {
      this.dying = 1.6;
      sound.lose();
    }
  }

  private landed(c: Car) {
    const v = c.landed;
    if (c.air > 0.35) {
      sound.thud();
      this.shake = Math.max(this.shake, Math.min(0.7, v / 18));
      this.fx.dust(c.x, c.y, c.z, 8, onRoad(c.x, c.z) ? '#a5a19a' : '#cdb58c', 2);
      if (this.missions.comfort !== null) this.missions.bump(5);
    }
    if (v > 13) c.hurt((v - 13) * 1.4);
    if (c.air > 0.55) {
      this.stunt('Air', c.air * 130);
      const r = this.lastRamp;
      if (r.i >= 0 && this.time - r.t < c.air + 0.8) {
        r.t = -9;
        if (!this.save.jumps.includes(r.i)) {
          this.save.jumps.push(r.i);
          const n = this.save.jumps.length;
          this.earn(400 * n);
          this.addRespect(5);
          this.scored(POINTS.jump);
          big(`Jump ${n} of ${RAMPS.length}`, 'New stunt jump', 2200);
        }
      }
    }
  }

  /** Hurts Veer, not the car. */
  private harm(n: number) {
    this.sinceHit = 0;
    if (this.perk('gauri')) n *= 0.7;
    this.save.health = Math.max(0, this.save.health - n);
    if (this.save.health <= 0) {
      if (this.car) this.ticket('hurt');
      else if (this.body !== 'doll') this.knock(0, 0, 1.5);
    }
  }

  private walk(dt: number) {
    const p = this.p;
    if (this.body !== 'ok') return this.fallen(dt);
    const m = input.move();
    const l = Math.hypot(m.x, m.y);
    const guard = input.block() || this.hero.punching >= 0;
    const want = l > 0.08 ? (guard ? 1.5 : m.run ? 6.7 : 3.7) * Math.min(1, l) : 0;
    const a = this.yaw + Math.atan2(-m.x, m.y);
    const k = p.ground ? 11 : 2.5;
    p.vx = damp(p.vx, Math.sin(a) * want, k, dt);
    p.vz = damp(p.vz, Math.cos(a) * want, k, dt);
    if (want > 0.3 && !guard) p.h = dampAngle(p.h, a, 12, dt);
    if (this.jumpQ && p.ground) {
      p.vy = 5.4;
      p.ground = false;
      sound.jump();
    }
    this.jumpQ = false;
    const ox = p.x;
    const oz = p.z;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if (groundY(p.x, p.z) - p.y > 0.75) {
      p.x = ox;
      p.z = oz;
      p.vx = p.vz = 0;
    }
    const g = groundY(p.x, p.z);
    if (p.ground) {
      if (g < p.y - 0.45) {
        p.ground = false;
        p.vy = 0;
      } else p.y = damp(p.y, g, 22, dt);
    } else {
      p.vy -= 16 * dt;
      p.y += p.vy * dt;
      if (p.y <= g) {
        p.y = g;
        p.ground = true;
        if (p.vy < -6) sound.thud();
        p.vy = 0;
      }
    }

    const R = 0.36;
    this.shove(p, R);
    for (const q of this.city.props.hash.near(p.x, p.z, 1, pbuf)) if (q.state === 0 && (q.k.weight ?? 0) > 0.1) this.push(p, q.x, q.z, (q.k.hit ?? 0) + R);
    for (const n of this.npcs) if (!n.hidden && this.shown(n)) this.push(p, n.x, n.z, 0.62);
    for (const f of this.fighters) if (!f.out) this.push(p, f.x, f.z, 0.72);
    for (const c of [...this.rails, ...this.free()]) {
      if (c.hidden || Math.abs(c.x - p.x) > 7 || Math.abs(c.z - p.z) > 7 || Math.abs(c.y - p.y) > 1.5) continue;
      const s = Math.sin(c.h);
      const q2 = Math.cos(c.h);
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const al = dx * s + dz * q2;
      const la = dx * q2 - dz * s;
      const L = c.spec.L / 2 + R;
      const W = c.spec.W / 2 + R;
      if (Math.abs(al) > L || Math.abs(la) > W) continue;
      if (c.speed > 4.5) {
        this.knock(c.vx * 0.8 + q2 * Math.sign(la) * 1.2, c.vz * 0.8 - s * Math.sign(la) * 1.2, 1.6 + Math.min(3, c.speed * 0.12));
        this.harm(c.speed * 2.2);
        sound.thud();
        return;
      }
      if (L - Math.abs(al) < W - Math.abs(la)) {
        const q = (L - Math.abs(al)) * Math.sign(al);
        p.x += s * q;
        p.z += q2 * q;
      } else {
        const q = (W - Math.abs(la)) * Math.sign(la);
        p.x += q2 * q;
        p.z -= s * q;
      }
    }
    const v = Math.hypot(p.vx, p.vz);
    if (p.ground && v > 1) {
      this.stepT -= dt * v;
      if (this.stepT <= 0) {
        this.stepT = v > 5.5 ? 1.7 : v > 2.5 ? 1.15 : 0.75;
        sound.foot(v > 5.5);
      }
    }
  }

  private push(p: { x: number; z: number }, x: number, z: number, r: number) {
    const dx = p.x - x;
    const dz = p.z - z;
    const d = Math.hypot(dx, dz) || 1e-3;
    if (d >= r) return;
    p.x += (dx / d) * (r - d);
    p.z += (dz / d) * (r - d);
  }
  /** Keeps anything on foot out of walls. */
  private shove(p: { x: number; y?: number; z: number }, R: number) {
    const y = p.y ?? groundY(p.x, p.z);
    for (const b of solids.near(p.x, p.z, 1, buf)) {
      if (y > b.h - 0.15 || y + 1.7 < b.b) continue;
      if (b.round) {
        this.push(p, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.round + R);
        continue;
      }
      const qx = clamp(p.x, b.x0, b.x1);
      const qz = clamp(p.z, b.z0, b.z1);
      if (qx === p.x && qz === p.z) {
        const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z];
        const m2 = Math.min(...e);
        if (m2 === e[0]) p.x = b.x0 - R;
        else if (m2 === e[1]) p.x = b.x1 + R;
        else if (m2 === e[2]) p.z = b.z0 - R;
        else p.z = b.z1 + R;
      } else this.push(p, qx, qz, R);
    }
  }

  /** Off your feet, for real: the body falls the way it was hit. */
  private knock(vx: number, vz: number, vy: number) {
    if (this.body === 'doll') return;
    this.body = 'doll';
    this.bodyT = 0;
    this.shake = 0.5;
    this.hero.mood = 'shock';
    const r = this.hero.root;
    r.position.set(this.p.x, this.p.y, this.p.z);
    r.rotation.set(0, this.p.h, 0);
    this.hero.fall(V(vx, vy, vz), 0.45);
  }
  private fallen(dt: number) {
    const p = this.p;
    const h = this.hero;
    this.bodyT += dt;
    p.vx = p.vz = p.vy = 0;
    if (this.body === 'doll') {
      const m = h.tumble(dt, groundY, (q) => this.shove(q, 0.08));
      p.x = m.x;
      p.z = m.z;
      p.y = groundY(p.x, p.z);
      if ((h.doll!.still > 0.35 && this.bodyT > 1) || this.bodyT > 3.2) {
        if (this.save.health <= 0) {
          this.body = 'ok';
          h.doll = null;
          return this.ticket('hurt');
        }
        p.h = h.getUp();
        this.body = 'rise';
        this.bodyT = 0;
      }
    } else if (h.up || this.bodyT > 3) {
      this.body = 'ok';
      h.mood = 'calm';
    }
  }

  /** Swings at whoever is in front. The third one is the big one. */
  private punch() {
    if (this.car || this.body !== 'ok' || this.swingCd > 0 || !this.p.ground) return;
    this.swingCd = 0.4;
    const heavy = ++this.swings % 3 === 0;
    const p = this.p;
    const live = this.fighters.filter((f) => !f.out).sort((a, b) => dist(a.x, a.z, p.x, p.z) - dist(b.x, b.z, p.x, p.z))[0];
    const near = live && dist(live.x, live.z, p.x, p.z) < 2.6 ? live : null;
    if (near) p.h = Math.atan2(near.x - p.x, near.z - p.z);
    this.hero.punch(this.swings);
    sound.swish();
    window.setTimeout(() => {
      if (this.car || this.body !== 'ok') return;
      const [s, c] = [Math.sin(p.h), Math.cos(p.h)];
      if (near && !near.out && dist(near.x, near.z, p.x, p.z) < 1.95) {
        const dmg = (heavy ? 26 : 14) * (this.perk('gauri') ? 1.3 : 1);
        sound.smack(heavy);
        this.shake = Math.max(this.shake, heavy ? 0.4 : 0.18);
        this.fx.puff({ x: near.x - s * 0.3, y: near.y + 1.45, z: near.z - c * 0.3, vy: 0.6, life: 0.25, size: 0.18, grow: 1.6, color: '#fff2d8', a: 0.7 });
        if (near.take(dmg, s, c, heavy)) {
          sound.thud();
          this.scored(POINTS.cash * 3);
          this.say1('goon', 'He’s stronger than he looks!', 0.5);
        }
        return;
      }
      if (this.onPunch) return this.onPunch();
      const q = this.crowd.nearest(p.x + s * 0.8, p.z + c * 0.8, 1);
      if (q) {
        sound.smack(true);
        this.crowd.floor(q, V(s * 3, 2, c * 3));
        this.crowd.scare(p.x, p.z, 9);
        this.addRespect(-4, true);
        this.law.raise(0.6);
        toast('That was just a person. Reputation −4', 'bad');
      }
    }, 130);
  }

  /** Brings people who want to hurt you. */
  brawl(n: number, hp: number, looks?: Look[]) {
    this.clearFight();
    for (let i = 0; i < n; i++) {
      const a = this.yaw + (i - (n - 1) / 2) * 0.7 + Math.PI * (i % 2 ? 0.12 : -0.08);
      const q = { x: this.p.x + Math.sin(a) * (6 + (i % 3)), z: this.p.z + Math.cos(a) * (6 + (i % 3)) };
      this.shove(q, 0.5);
      this.fighters.push(new Fighter(this.scene, q.x, q.z, hp, looks?.[i]));
    }
    if (!looks && this.missions.active?.kind === 'story') this.say1('goon', 'Dada says hello.', 1);
  }
  clearFight() {
    for (const f of this.fighters) f.dispose();
    this.fighters = [];
  }
  private fights(dt: number) {
    if (!this.fighters.length) return;
    if (this.fighters.every((f) => f.out && f.t > 9)) return this.clearFight();
    const live = this.fighters.filter((f) => !f.out);
    const order = [...live].sort((a, b) => dist(a.x, a.z, this.p.x, this.p.z) - dist(b.x, b.z, this.p.x, this.p.z));
    for (const f of this.fighters) {
      const hit = f.update(dt, this.p.x, this.p.z, order.indexOf(f) < 2 && this.body === 'ok' && !this.car, this.fighters, groundY, (q) => this.shove(q, q instanceof THREE.Vector3 ? 0.08 : 0.34), this.time);
      if (hit && this.body === 'ok' && !this.car) {
        const block = input.block();
        sound.smack(!block);
        this.shake = Math.max(this.shake, block ? 0.12 : 0.34);
        this.harm(hit * (block ? 0.2 : 1) * (1 - this.missions.mercy * 0.6));
      }
      if (this.car && !f.out && this.speed > 5 && dist(f.x, f.z, this.car.x, this.car.z) < 1.7) f.take(999, this.vel.x / this.speed, this.vel.z / this.speed, true);
    }
  }

  /** Strangers have opinions, and the opinions change. */
  private street(dt: number) {
    if ((this.barkT -= dt) > 0) return;
    this.barkT = 2;
    if (this.car || this.missions.active || this.chat.length || uiNow().caption || this.fighters.length || this.law.stars) return;
    const q = this.crowd.nearest(this.p.x, this.p.z, 4.5);
    if (!q || q.st !== 'walk') return;
    const set = STREET.find((t) => this.save.respect >= t.min && this.save.respect < t.max)!;
    const lines = q.v ? set.f : set.m;
    this.barkT = 24 + Math.random() * 26;
    this.chatter([[q.v ? 'manf' : 'manm', lines[Math.floor(Math.random() * lines.length)]]], 'Passer-by');
  }
  private say1(who: SpeakerId, text: string, chance: number) {
    if (this.chat.length || uiNow().caption || Math.random() > chance) return;
    this.chatter([[who, text]]);
  }
  /** Nitro only works in a car of yours with a kit in it. */
  kit() {
    return this.car && this.car === this.own ? this.up('nitro') : 0;
  }

  /* ---------- the city reacting ---------- */

  private police(dt: number, free: Car[]) {
    const c = this.car;
    const q: Quarry = { x: this.at.x, z: this.at.z, vx: this.vel.x, vz: this.vel.z, speed: this.speed, inCar: !!c, top: this.topSpeed, fx: this.fwd.x, fz: this.fwd.z };
    this.law.skill = 0.86 + Math.min(0.14, this.save.level * 0.014) - this.missions.mercy * 0.16 + this.hard.police;
    this.law.extra = this.hard.units;
    this.law.backup = this.hard.backup;
    this.law.patience = (1 - this.missions.mercy * 0.5) * this.hard.search;
    const was = this.law.stars;
    const r = this.law.update(dt, q, [...free, ...this.rails]);
    if (this.law.stars > was) {
      sound.star();
      if (!was) toast('Police! Get out of the red circle, or hide', 'bad');
    }
    if (r === 'lost') {
      this.save.stats.escapes++;
      this.scored(POINTS.escape * Math.max(1, was));
      this.addRespect(3, true);
      toast('You lost them', 'good');
      sound.win();
    } else if (r === 'busted') this.ticket('busted');
  }

  private runProps(free: Car[]) {
    const props = this.city.props;
    for (const c of free) {
      if (c.speed < 2.5) continue;
      const s = Math.sin(c.h);
      const k = Math.cos(c.h);
      for (const q of props.hash.near(c.x, c.z, 3.4, pbuf)) {
        if (q.state !== 0 || c.y > q.y + 1.4) continue;
        const dx = q.x - c.x;
        const dz = q.z - c.z;
        const r = q.k.hit!;
        if (Math.abs(dx * s + dz * k) > c.spec.L / 2 + r || Math.abs(dx * k - dz * s) > c.spec.W / 2 + r) continue;
        const v = c.speed;
        props.knock(q, c.vx, c.vz);
        const w = q.k.weight ?? 0;
        const f = 1 - w * clamp(14 / v, 0.4, 1.3);
        c.vx *= Math.max(0.2, f);
        c.vz *= Math.max(0.2, f);
        if (q.id === 'hydrant') this.jets.push({ x: q.x, z: q.z, t: 7 });
        if (c === this.car) {
          if (w > 0.1) {
            this.hit(Math.min(7, 3 + w * v * 0.45), null);
            this.fx.sparks(q.x, 0.8, q.z, 10);
          } else sound.prop();
          this.shake = Math.max(this.shake, w);
        }
      }
    }
    if (this.time % 1 < 0.03) this.fx.checkLamps();
  }

  private tricks(dt: number, c: Car) {
    // drifts
    if (c.grounded && c.skid > 0.4 && Math.abs(c.lat) > 2.6 && c.speed > 8) {
      this.drift += dt * (c.speed * 1.7 + Math.abs(c.lat) * 3.4);
      this.driftOff = 0;
      this.nitro = Math.min(1, this.nitro + dt * 0.24);
    } else if (this.drift > 0) {
      this.driftOff += dt;
      if (this.driftOff > 0.32) {
        if (this.drift > 28) this.stunt(this.drift > 170 ? 'Huge drift' : 'Drift', this.drift);
        this.drift = 0;
      }
    }
    // squeezing past traffic
    if (c.speed > 12 && c.grounded)
      for (const o of this.rails) {
        if (o.role !== 'traffic' || !o.rail) continue;
        const dx = o.x - c.x;
        const dz = o.z - c.z;
        if (dx * dx + dz * dz > 34) continue;
        const s = Math.sin(c.h);
        const k = Math.cos(c.h);
        const gap = Math.abs(dx * k - dz * s) - (c.spec.W + o.spec.W) / 2;
        const rel = Math.hypot(c.vx - o.vx, c.vz - o.vz);
        if (gap > -0.1 && gap < 1.15 && rel > 10 && Math.abs(dx * s + dz * k) < 3.4 && !this.near.has(o)) this.near.set(o, 0);
      }
    for (const [o, t] of this.near) {
      this.near.set(o, t + dt);
      if (t < 0.4 && t + dt >= 0.4 && this.sinceHit > 0.45) this.stunt('Close call', 70);
      if (t > 3) this.near.delete(o);
    }
    // remember which ramp we left from
    if (c.grounded && c.speed > 7) {
      const i = RAMPS.findIndex((r) => Math.abs(c.x - r.x) < 8 && Math.abs(c.z - r.z) < 8);
      if (i >= 0 && rampY(c.x, c.z) > -90) this.lastRamp = { i, t: this.time };
    }
    if (c.y < WATER_Y - 0.35) {
      this.fx.splash(c.x, WATER_Y, c.z);
      sound.splash();
      this.ticket('soaked');
    }
    if (this.dying > 0) {
      this.dying -= dt;
      if (this.dying <= 0) {
        if (c === this.own) this.ticket('wrecked');
        else {
          toast(`That ${carName(c.id).toLowerCase()} is finished`, 'bad');
          this.leave(true);
        }
      }
    }
  }

  /** Tricks top up the nitro and score with a combo; a crew counts them on top while filming. */
  stunt(name: string, pts: number) {
    this.nitro = Math.min(1, this.nitro + 0.12);
    this.combo = Math.min(COMBO_MAX, this.combo + 1);
    this.comboT = COMBO_SECS;
    const won = Math.round(Math.min(POINTS.trick, pts)) * this.combo;
    this.scored(won);
    pts = Math.round(pts);
    if (this.missions.filming) this.stuntSum += pts;
    else pts = won;
    this.trickT = 1.8;
    sound.combo(Math.min(6, pts / 40));
    ui({ trick: { text: name, pts } });
  }

  private pickups(dt: number) {
    const { x, z } = this.at;
    const r = this.car ? 2.6 : 1.5;
    for (const s of this.stacks) {
      if (!s.on) {
        s.t -= dt;
        if (s.t <= 0 && dist(s.x, s.z, x, z) > 120) {
          Object.assign(s, randomCurb(Math.random, this.at, 60, 420));
          s.on = true;
        }
      } else if (Math.abs(s.x - x) < r && Math.abs(s.z - z) < r && Math.abs(this.p.y - groundY(s.x, s.z)) < 2) {
        s.on = false;
        s.t = 25;
        const v = Math.round((3 + Math.random() * 8) * (1 + this.save.level * 0.3)) * 10;
        this.earn(v, true);
        this.scored(POINTS.cash);
        toast(`+${cash(v)}`, 'cash');
        sound.coin();
      }
    }
    this.coins.forEach((c, i) => {
      if (!c.on || Math.abs(c.x - x) > r || Math.abs(c.z - z) > r) return;
      c.on = false;
      this.save.lucky.push(i);
      const n = this.save.lucky.length;
      this.earn(200 + n * 100, true);
      this.addRespect(3, true);
      this.scored(POINTS.rupee);
      sound.gate();
      big(`Old silver rupee ${n} of ${LUCKY.length}`, `A collector pays ${cash(200 + n * 100)}`, 2200);
    });
  }

  /* ---------- slow housekeeping ---------- */

  private world(dt: number) {
    this.routeT -= dt;
    if (this.routeT <= 0) this.reroute();
    if (this.waypoint && dist(this.waypoint.x, this.waypoint.z, this.at.x, this.at.z) < 9) {
      this.waypoint = null;
      this.reroute();
    }
    this.slow -= dt;
    if (this.slow <= 0) {
      this.slow = 0.5;
      const d = districtAt(this.at.x, this.at.z);
      if (d !== this.areaName) {
        this.areaName = d;
        ui((s) => ({ area: { name: d, street: streetAt(this.at.x, this.at.z), key: (s.area?.key ?? 0) + 1 } }));
      }
      const calm = !this.missions.active && !this.law.stars && this.speed < 14 && !this.dying;
      if (calm && this.goalLines().every((g) => g.done)) {
        this.doneT += 0.5;
        if (this.doneT > 1.4) this.levelUp();
      } else this.doneT = 0;
      this.tip();
      // wait for payouts and chapter names to clear the screen first
      if (this.heatNews && !uiNow().big) {
        big(`Level ${this.heatNews}`, levelNews(this.heatNews), 3200);
        sound.level();
        this.heatNews = 0;
      }
    }
    if (this.p.y < WATER_Y - 0.6 && !this.car) {
      this.fx.splash(this.p.x, WATER_Y, this.p.z);
      sound.splash();
      this.ticket('soaked');
    }
  }

  private tip() {
    const t = uiNow().touch;
    const S = this.save;
    const g = levelAt(S.level).goals.find((q) => !this.goalDone(q).done);
    let s: string | null = null;
    if (this.fighters.some((f) => !f.out) && !this.car) s = t ? 'Tap PUNCH. Every third one is the big one. Hold BLOCK to cover up.' : 'J, X or click to punch; every third one is the big one. Hold K to block.';
    else if (!S.done.includes('coin') && !this.missions.active) s = t ? 'Left stick to walk. Drag the view to look. Follow the red line to Bunty.' : 'WASD to walk, Shift to run, drag to look. Follow the red line to Bunty.';
    else if (this.missions.active && !this.car && S.level === 1) s = t ? 'Walk up to the auto and tap Drive.' : 'Walk up to the auto and press F.';
    else if (this.car && S.level === 1 && this.missions.active && S.stats.km < 0.5) s = t ? 'Steer on the left. GO and BRAKE on the right.' : 'W go, S brake and reverse, A and D steer, Space drifts. Scroll to zoom.';
    else if (this.law.stars) s = 'Get outside the red circle on the map, or reach a hideout (green H) unseen.';
    else if (this.kit() && !this.tips.has('nitro')) {
      s = t ? 'Hold NITRO to launch. Drifting refills it.' : 'Hold Shift or N for nitro. Drifting refills it.';
      if (this.boosting) this.tips.add('nitro');
    } else if (!this.missions.active && g?.kind === 'respect') s = t ? 'Jobs build your name. Tap the phone.' : 'Jobs build your name. Press Q for your phone.';
    else if (!this.missions.active && g?.kind === 'glow') s = 'Talk to Meher, Gauri or Ananya and ask what she’d change. It’s her call; it’s your money.';
    else if (!this.missions.active && g?.kind === 'trust') s = 'Spend time with one of them: talk, take her out, bring her something.';
    else if (!this.missions.active && g?.kind === 'cash') s = 'Fares, races, bouts and shoots all pay. Businesses pay every night.';
    if (uiNow().tip !== s) ui({ tip: s });
  }

  /* ---------- levels and goals ---------- */

  private goalDone(g: Goal): { done: boolean; n?: number } {
    const S = this.save;
    const k = S.goals[g.id] ?? 0;
    switch (g.kind) {
      case 'story':
        return { done: S.done.includes(g.ref!) };
      case 'respect':
        return { done: S.respect >= g.n!, n: S.respect };
      case 'cash':
        return { done: S.cash >= g.n!, n: S.cash };
      case 'outfit':
        return { done: g.n === 3 ? S.outfits.includes('ivory') : g.n === 2 ? S.outfits.some((o) => OUTFITS.find((q) => q.id === o)?.suit) : S.outfits.length > 1 };
      case 'glow':
        return { done: (S.flags.glows ?? 0) >= g.n!, n: S.flags.glows ?? 0 };
      case 'trust': {
        const b = Math.floor(Math.max(...STARS.map((q) => S.people[q].p)));
        return { done: b >= g.n!, n: b };
      }
      default:
        return { done: k >= (g.n ?? 1), n: k };
    }
  }

  goalLines(): GoalLine[] {
    return levelAt(this.save.level).goals.map((g) => {
      const d = this.goalDone(g);
      const many = d.n !== undefined && (g.n ?? 1) > 1;
      const money = g.kind === 'cash';
      let count = d.done || !many ? undefined : money ? `${cash(d.n!)} / ${cash(g.n!)}` : `${d.n}/${g.n}`;
      if (!d.done && g.kind === 'story' && !this.blocked(g)) {
        const id = g.ref as StoryId;
        const c = CHAPTERS[id];
        if (!this.ready(id)) count = `${dateOf(c.day).short.slice(4)}, ${clock(c.hour)}`;
      }
      return { id: g.id, text: g.text, done: d.done, count };
    });
  }

  /** Goals open one after another. */
  private blocked(g: Goal) {
    const all = levelAt(this.save.level).goals;
    return all.slice(0, all.indexOf(g)).some((q) => !this.goalDone(q).done) && this.save.level <= LEVELS.length;
  }

  private pending(): StoryId | null {
    for (const g of levelAt(this.save.level).goals) if (g.kind === 'story' && !this.save.done.includes(g.ref!) && !this.blocked(g)) return g.ref as StoryId;
    return null;
  }
  ready(id: StoryId) {
    const c = CHAPTERS[id];
    return this.save.day > c.day || (this.save.day === c.day && this.save.hour >= c.hour);
  }
  /** The debut belongs to whoever you have been closest to. */
  star(): StarId {
    return [...STARS].sort((a, b) => this.save.people[b].p + this.save.people[b].s * 0.3 - this.save.people[a].p - this.save.people[a].s * 0.3)[0];
  }
  chap(id: StoryId): Chapter {
    if (id !== 'debut') return CHAPTERS[id];
    const s = this.star();
    return { ...CHAPTERS.debut, who: s, at: PEOPLE[s].at, intro: DEBUT[s].intro, outro: DEBUT[s].outro };
  }
  /** Everything the script can ask about: past choices, plus how much each person trusts you. */
  flags(): Flags {
    const f: Flags = { ...this.save.flags };
    for (const p of PEOPLE_IDS) f[p] = this.save.people[p].p;
    return f;
  }

  private goalPoint(): Pt | null {
    for (const g of levelAt(this.save.level).goals) if (!this.goalDone(g).done && !this.blocked(g)) return g.kind === 'story' ? PLACES[this.chap(g.ref as StoryId).at] : g.kind === 'glow' || g.kind === 'trust' ? PLACES[PEOPLE[this.star()].at] : g.at ? PLACES[g.at] : null;
    return null;
  }

  /* ---------- the calendar ---------- */

  /** Moves the clock on, turning over days as it goes. */
  pass(hours: number) {
    const S = this.save;
    S.hour += hours;
    while (S.hour >= 24) {
      S.hour -= 24;
      S.day++;
      this.morning();
    }
  }

  private morning() {
    const S = this.save;
    const sum = Math.round(S.biz.reduce((a, b) => a + BIZ[b].per, 0) * (this.perk('tanya') ? 1.33 : 1));
    if (sum) {
      this.earn(sum, true);
      toast(`${dateOf(S.day).dow}: your businesses paid ${cash(sum)}`, 'cash');
    }
    // two promises are hard to keep in one city
    const with2 = PEOPLE_IDS.filter((p) => S.people[p].steady);
    if (with2.length > 1 && Math.random() < 0.22) {
      const hurt = with2[Math.floor(Math.random() * with2.length)];
      const other = with2.find((p) => p !== hurt)!;
      S.people[hurt].steady = false;
      this.rapport(hurt, -18, `Found out about ${CAST[other].name.split(' ')[0]}. From somebody else.`);
      toast(`${CAST[hurt].name.split(' ')[0]} found out about ${CAST[other].name.split(' ')[0]}`, 'bad');
    }
  }

  /** Skips ahead to a story appointment. */
  private waitFor(id: StoryId) {
    const c = this.chap(id);
    ui({ fade: true });
    window.setTimeout(() => {
      const S = this.save;
      const h = (c.day - S.day) * 24 + c.hour - S.hour;
      if (h > 0) this.pass(h + 0.01);
      this.armed = true;
      ui({ fade: false });
      this.sync(true);
      big(dateOf(S.day).text, clock(S.hour), 1800);
    }, 520);
  }

  count(kind: 'gigs' | 'gig', ref?: string) {
    for (const g of levelAt(this.save.level).goals) if (g.kind === kind && (kind !== 'gig' || g.ref === ref)) this.save.goals[g.id] = (this.save.goals[g.id] ?? 0) + 1;
  }

  private levelUp() {
    const S = this.save;
    this.doneT = 0;
    const L = S.level;
    const m = S.mark;
    const next = levelAt(L + 1);
    const lines: [string, string][] = [
      ['Date', dateOf(S.day).text],
      ['Days used', String(S.day - m.day + 1)],
      ['Money earned', cash(S.stats.earned - m.earned)],
      ['Jobs done', String(S.stats.gigs - m.gigs)],
      ['Reputation', `+${S.respect - m.respect}`],
      ['Known as', rankOf(S.respect).name],
      ['Score', S.score.toLocaleString('en-IN')],
      ['City level', String(this.heat)],
      ['Dents', String(S.stats.crashes - m.crashes)],
    ];
    ui({ screen: L === LEVELS.length ? 'ending' : 'receipt', receipt: { level: L, title: levelAt(L).title, lines, next: { level: L + 1, title: next.title, note: next.note } } });
    sound.quiet();
    sound.level();
    S.level++;
    S.goals = {};
    S.mark = { earned: S.stats.earned, minutes: S.stats.minutes, gigs: S.stats.gigs, crashes: S.stats.crashes, respect: S.respect, day: S.day };
    this.armed = true;
    this.sync(true);
    this.autosave(`Chapter ${S.level}: ${next.title}`);
  }

  nextLevel() {
    const l = levelAt(this.save.level);
    this.shot = null;
    this.resume();
    ui({ receipt: null, levelTitle: l.title });
    big(l.title, `${dateOf(this.save.day).text}, ${clock(this.save.hour)}`, 3000);
    this.reroute();
  }

  /* ---------- money, score, people ---------- */

  /** Points only ever go up. Crossing a line makes the whole city harder at once. */
  scored(n: number) {
    const S = this.save;
    S.score += Math.round(n);
    keepBest(S.score);
    const l = levelFor(S.score);
    if (l > this.heat) {
      this.setHeat(l);
      this.heatNews = l;
    }
    this.sync();
  }
  private setHeat(l: number) {
    this.heat = l;
    this.hard = difficulty(l);
    this.traffic.busy = this.hard.traffic;
  }

  earn(n: number, small = false) {
    n = Math.round(n);
    if (n <= 0) return;
    this.save.cash += n;
    this.save.stats.earned += n;
    if (!small) {
      sound.cash();
      this.fx.cash(this.at.x, this.p.y + 1.4, this.at.z, 22);
    }
    this.sync();
  }
  private pay(n: number) {
    if (this.save.cash < n) {
      sound.lose();
      return false;
    }
    this.save.cash -= n;
    this.save.stats.spent += n;
    sound.cash();
    this.sync(true);
    return true;
  }
  addRespect(n: number, small = false) {
    if (!n) return;
    if (n > 0 && this.perk('ananya')) n = Math.round(n * 1.25);
    const was = rankOf(this.save.respect);
    this.save.respect = Math.max(0, this.save.respect + n);
    if (!small && n > 0) toast(`Reputation +${n}`, 'good');
    const now = rankOf(this.save.respect);
    if (now.i > was.i) window.setTimeout(() => (big(now.name, this.opens(now.i), 3200), sound.level()), 2700);
  }
  private opens(i: number) {
    return ['', 'Roxy might hear you out now', 'Street races and better cars', 'Tanya and Kiara will look at you, in a suit', 'Sports cars and night runs', 'The Aurum, and a second look from everyone', 'Nothing left to prove'][i];
  }
  perk(id: PersonId) {
    return this.save.people[id].p >= 50;
  }
  meet(id: PersonId) {
    this.save.people[id].met = true;
  }
  rapport(id: PersonId, n: number, note?: string, spark = 0) {
    const r = this.save.people[id];
    const was = trustWord(r.p);
    const had = this.perk(id);
    r.met = true;
    r.p = clamp(r.p + n, 0, 100);
    r.s = clamp(r.s + spark, 0, 100);
    if (note) r.notes = [{ day: this.save.day, text: note, up: n >= 0 }, ...r.notes].slice(0, 12);
    const name = CAST[id].name.split(' ')[0];
    if (Math.abs(n) >= 3) toast(`${name} ${n > 0 ? 'trusts you more' : 'trusts you less'}`, n > 0 ? 'good' : 'bad');
    else if (spark >= 5) toast(`${name} is looking at you differently`, 'good');
    if (trustWord(r.p) !== was && n > 0) window.setTimeout(() => toast(`${name}: ${trustWord(r.p).toLowerCase()}`, 'good'), 700);
    if (!had && this.perk(id)) window.setTimeout(() => toast(`${name}: ${PEOPLE[id].perk}`, 'good'), 1400);
    this.sync(true);
  }
  /** What a woman with options sees when you walk up. Empty means she will talk. */
  wants(id: PersonId): string[] {
    const P = PEOPLE[id];
    const S = this.save;
    if (S.people[id].p >= 25) return [];
    const out: string[] = [];
    if (S.respect < P.rep) out.push(`${P.rep} reputation`);
    if (S.cash + S.stats.spent * 0.5 < P.worth) out.push(`${cash(P.worth)} to your name`);
    if (P.suit && !OUTFITS.find((o) => o.id === S.outfit)?.suit) out.push('a suit');
    return out;
  }

  get topSpeed() {
    return this.car ? this.car.spec.top * (this.car === this.own ? this.car.tune.top : 1) : 28;
  }
  get accel() {
    return this.car ? this.car.spec.acc * this.car.tune.acc : 10;
  }
  private up(u: UpId) {
    return this.save.ups[this.save.car]?.[u] ?? 0;
  }

  /* ---------- cars ---------- */

  private tuned(id: CarId) {
    const c = new Car(id, this.save.paint[id] ?? { rani: '#e8b21f', sedan: '#e9e5da', suv: '#2f5f93', muscle: '#c22f2a', sport: '#f2b81f', super: '#f1efe8' }[id as string] ?? '#cccccc');
    const u = this.save.ups[id] ?? {};
    c.tune = { acc: 1 + 0.1 * (u.engine ?? 0), top: 1 + 0.06 * (u.engine ?? 0), grip: 1 + 0.08 * (u.tyres ?? 0), armor: 0.17 * (u.armor ?? 0) };
    c.role = 'player';
    return c;
  }

  private setOwn(x: number, z: number, h: number, inside = false) {
    const old = this.own;
    const hp = old && old.id === this.save.car && !old.dead ? old.hp / old.spec.hp : 1;
    const c = this.tuned(this.save.car).put(x, z, h);
    c.hp = c.spec.hp * hp;
    this.own = c;
    if (inside || (old && old === this.car)) this.car = c;
    this.traffic.clearNear(x, z, 4.5);
    return c;
  }

  private parkOwnNear(x: number, z: number) {
    const s = nearestStreet(x, z);
    const e = s.e;
    const t = clamp(s.t * e.len, e.ha + 9, e.len - e.hb - 9);
    const cx = e.a.x + DX[e.dir] * t;
    const cz = e.a.z + DZ[e.dir] * t;
    // whichever kerb is closer
    const side = (x - cx) * -DZ[e.dir] + (z - cz) * DX[e.dir] >= 0 ? 1 : -1;
    const off = parkOffset(e.w) * side;
    this.setOwn(cx - DZ[e.dir] * off, cz + DX[e.dir] * off, Math.atan2(-DX[e.dir] * side, -DZ[e.dir] * side));
  }

  giveRani() {
    if (!this.save.cars.includes('rani')) this.save.cars.push('rani');
    if (this.own) return;
    this.save.car = 'rani';
    this.setOwn(PLACES.bo.x - 6, PLACES.bo.z + 0.4, -Math.PI / 2);
  }
  /** A kit goes into Basanti and into whatever else you are driving. */
  fitNitro() {
    for (const id of new Set<CarId>(['rani', this.save.car])) (this.save.ups[id] ??= {}).nitro = Math.max(1, this.save.ups[id]?.nitro ?? 0);
    this.nitro = 1;
    this.nitroDry = false;
    this.fixCar();
    this.sync(true);
  }

  callCar(): string {
    if (!this.save.cars.length) return "You don't have a car yet";
    if (this.car) return "You're in a car";
    this.parkOwnNear(this.at.x, this.at.z);
    this.own!.hp = Math.max(this.own!.hp, this.own!.spec.hp * 0.35);
    this.own!.dead = false;
    return `${carName(this.save.car)} is waiting at the kerb`;
  }

  fixCar() {
    if (!this.own) return;
    this.own.hp = this.own.spec.hp;
    this.own.dead = false;
    const t = this.tuned(this.save.car);
    this.own.tune = t.tune;
  }

  private nearCar(): Car | null {
    let best: Car | null = null;
    let bd = 3.5;
    for (const c of [...this.rails, ...(this.own ? [this.own] : [])]) {
      if (c.speed > 3.5 || c.dead) continue;
      const s = Math.sin(c.h);
      const k = Math.cos(c.h);
      const dx = this.p.x - c.x;
      const dz = this.p.z - c.z;
      const al = Math.max(0, Math.abs(dx * s + dz * k) - c.spec.L / 2);
      const la = Math.max(0, Math.abs(dx * k - dz * s) - c.spec.W / 2);
      const d = Math.hypot(al, la) - (c === this.own ? 0.8 : 0);
      if (d < bd && d < 2.6) (bd = d), (best = c);
    }
    return best;
  }

  private enter(c: Car) {
    if (c !== this.own) {
      const driven = c.role === 'traffic';
      this.traffic.take(c);
      if (driven) {
        this.law.raise(1);
        this.crowd.scare(c.x, c.z, 9);
        toast("That isn’t yours. Someone is calling the police", 'bad');
      } else this.law.raise(0.55);
    }
    c.role = 'player';
    c.hand = false;
    this.car = c;
    this.yaw = c.h;
    this.lookYaw = 0;
    sound.door();
    input.reset();
    sound.wake();
    ui({ inCar: true, carName: carName(c.id), station: sound.station < 3 ? STATIONS[sound.station] : null });
    window.setTimeout(() => ui({ station: null }), 2200);
  }

  private leave(force = false) {
    const c = this.car;
    if (!c || (!force && c.speed > 7)) return;
    const k = Math.cos(c.h);
    const s = Math.sin(c.h);
    let side = 1;
    const o = c.spec.W / 2 + 0.75;
    const blockedAt = (q: number) => solids.near(c.x + k * o * q, c.z - s * o * q, 0.6, buf).some((b) => c.x + k * o * q > b.x0 - 0.4 && c.x + k * o * q < b.x1 + 0.4 && c.z - s * o * q > b.z0 - 0.4 && c.z - s * o * q < b.z1 + 0.4 && b.h > 1);
    if (blockedAt(1) && !blockedAt(-1)) side = -1;
    this.stand(c.x + k * o * side, c.z - s * o * side, c.h, c.y);
    c.thr = c.brk = c.str = 0;
    c.boost = false;
    if (c !== this.own) {
      c.role = 'parked';
      this.traffic.strays.push(c);
    }
    this.car = null;
    this.dying = 0;
    sound.door();
    input.reset();
    ui({ inCar: false });
  }

  private stand(x: number, z: number, h: number, y?: number) {
    Object.assign(this.p, { x, z, h, y: y ?? groundY(x, z), vx: 0, vy: 0, vz: 0, ground: true, stun: 0, tip: 0 });
    this.body = 'ok';
    if (this.hero) this.hero.doll = null;
    this.at.x = x;
    this.at.z = z;
    this.yaw = h;
    this.lookYaw = this.lookPitch = 0;
    this.camPos.set(0, -999, 0);
  }

  snapCamera(h: number) {
    this.yaw = h;
    this.lookYaw = 0;
    this.camPos.set(0, -999, 0);
  }

  dropExtras() {
    for (const e of this.extras) {
      if (e.car.role === 'racer' && dist(e.car.x, e.car.z, this.at.x, this.at.z) < 70) {
        e.car.role = 'parked';
        this.traffic.strays.push(e.car);
      } else if (e.car.dead) this.traffic.strays.push(e.car);
    }
    this.extras = [];
  }

  /* ---------- people ---------- */

  private dress(id: string, cut: string) {
    this.look = id + cut;
    this.hero?.dispose();
    this.hero = new Human(veerLook(id, cut, !!this.save.flags.veer_ink));
    this.scene.add(this.hero.root);
  }
  lookOf(id: SpeakerId): Look {
    return isStar(id) ? starLook(id, this.save.people[id].glow) : LOOKS[id];
  }
  /** Bodies are built when you get close, and let go when you leave. */
  private wake(n: Npc) {
    if (!n.human) {
      n.human = new Human(this.lookOf(n.id));
      this.scene.add(n.human.root);
    }
    return n.human;
  }
  private forget(n: Npc) {
    n.human?.dispose();
    n.human = null;
  }
  /** She changed something; the whole city sees it. */
  refresh(id: PersonId) {
    const n = this.npcs.find((q) => q.id === id)!;
    this.forget(n);
    this.wake(n);
    this.mugs.delete(id);
  }

  hidePerson(id: PersonId, hide: boolean) {
    const n = this.npcs.find((q) => q.id === id)!;
    n.hidden = hide;
    if (!hide) this.sendHome(n);
  }
  private sendHome(n: Npc) {
    const pl = PLACES[n.at];
    n.x = pl.sx + (DX[pl.side] ? 0 : n.off);
    n.z = pl.sz + (DX[pl.side] ? n.off : 0);
    n.y = groundY(n.x, n.z);
    n.h = Math.atan2(DX[pl.side], DZ[pl.side]);
  }

  /** Jobs can end badly half way; whoever was in the car goes back to work. */
  everyoneHome() {
    for (const n of this.npcs) {
      n.hidden = false;
      this.sendHome(n);
    }
    this.onStage.clear();
  }

  passenger(at: Pt | null, fem = Math.random() < 0.5) {
    this.fare?.dispose();
    this.fare = null;
    if (!at) return;
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    this.fare = new Human(fem ? { ...LOOKS.riderf, shape: pick(['f1', 'f2', 'f3']), hair: pick(['long', 'bun', 'bob', 'straight']) } : { ...LOOKS.riderm, shape: pick(['m1', 'm2', 'koli']), hair: pick(['short', 'crop', 'swept']) });
    const s = nearestStreet(at.x, at.z);
    const d = Math.max(0.1, s.d);
    const x = at.x + ((at.x - s.x) / d) * 3;
    const z = at.z + ((at.z - s.z) / d) * 3;
    this.fare.root.position.set(x, groundY(x, z), z);
    this.fare.root.rotation.y = Math.atan2(at.x - x, at.z - z);
    this.scene.add(this.fare.root);
  }

  /* ---------- prompts and actions ---------- */

  private prompts: (Prompt & { run: () => void })[] = [];

  private scan() {
    const out: (Prompt & { run: () => void })[] = [];
    const { x, z } = this.at;
    const M = this.missions;
    let main: (Prompt & { run: () => void }) | null = null;
    const near = (id: PlaceId, a = 6, b = 3.4) => dist(PLACES[id].x, PLACES[id].z, x, z) < a || dist(PLACES[id].sx, PLACES[id].sz, x, z) < b;
    const it = (text: string, run: () => void) => (main = { act: 'interact', text, run });

    if (this.law.stars) {
      // hideouts work once nobody is looking
      const h = HIDEOUTS.find((q) => near(q, 8, 5));
      if (h && this.speed < 6 && (this.law.hidden || this.law.nearest(x, z) > 45)) it(`Hide in ${PLACES[h].name}`, () => this.hideAway());
    } else if (this.speed < 5 && !M.active && !this.fighters.some((f) => !f.out) && this.body === 'ok') {
      const id = this.pending();
      if (id) {
        const c = this.chap(id);
        const pl = PLACES[c.at];
        const d = Math.min(dist(pl.x, pl.z, x, z), dist(pl.sx, pl.sz, x, z));
        if (d > 9) this.armed = true;
        if (d < 6.5) {
          if (!this.ready(id)) it(`Wait until ${dateOf(c.day).text}, ${clock(c.hour)}`, () => this.waitFor(id));
          else {
            const go = () => {
              this.armed = false;
              M.story(id);
            };
            it(id === 'roof' ? 'Go up to the roof' : id === 'gala' ? 'Walk up the steps' : `Talk to ${this.first(c.who)}`, go);
            // walking into the light is enough; nobody should have to hunt for a button
            if (this.armed && d < (this.car ? 4.4 : 3.2) && this.speed < 5) {
              this.armed = false;
              window.setTimeout(() => uiNow().screen === 'play' && !M.active && go(), 60);
            }
          }
        }
      }
      if (!main)
        for (const n of this.npcs) {
          if (n.hidden || !this.shown(n) || dist(n.x, n.z, x, z) > (this.car ? 7.5 : 2.6)) continue;
          if (this.car && (n.id === 'roxy' || !(n.id in PEOPLE))) continue;
          it(`Talk to ${this.first(n.id)}`, () => this.talkTo(n.id));
        }
      if (!main) {
        if (near('garage') && this.save.cars.length) it('Garage: repair and tune', () => this.shop('garage'));
        else if (near('threads')) it('Rangrez Tailors', () => this.shop('threads'));
        else if (near('dealer')) it('Apex Motors', () => this.shop('dealer'));
        else if (near('motel')) it('Go home: rest and save', () => this.shop('home'));
        else for (const b of Object.keys(BIZ) as BizId[]) if (near(BIZ[b].at)) it(BIZ[b].name, () => this.shop('biz', b));
      }
    }
    if (!main && M.retry && !M.active)
      it('Try again', () => {
        const r = M.retry!;
        M.retry = null;
        r();
      });
    if (main) out.push(main);
    if (this.car) {
      if (this.speed < 7 && !this.lock) out.push({ act: 'vehicle', text: 'Get out', run: () => this.leave() });
    } else if (this.body === 'ok') {
      const c = this.nearCar();
      if (c) out.push({ act: 'vehicle', text: c === this.own ? `Drive ${carName(c.id)}` : c.role === 'traffic' ? 'Steal this car' : 'Take this car', run: () => this.enter(c) });
    }
    return out;
  }

  private hideAway() {
    ui({ fade: true });
    window.setTimeout(() => {
      this.law.clear();
      this.law.units = [];
      this.pass(1);
      this.save.stats.escapes++;
      this.scored(POINTS.escape);
      this.addRespect(3, true);
      ui({ fade: false });
      toast('An hour later, the street is quiet', 'good');
    }, 520);
  }

  /** Some people are only around once the story has brought them in. */
  private shown(n: Npc) {
    if (this.onStage.has(n.id)) return true;
    const p = this.pending();
    const mine = !!p && this.chap(p).who === n.id;
    if (n.id === 'rohan') return false;
    if (n.id === 'tanya') return mine || this.save.people.tanya.met || this.save.respect >= 40;
    if (n.id === 'kiara') return this.save.people.kiara.met || (this.save.respect >= 60 && !mine);
    if (n.id === 'dada') return !this.save.done.includes('notice') || mine;
    return true;
  }
  private first(id: SpeakerId) {
    return id === 'guard' ? 'the doorman' : id === 'koli' ? 'Koli Anna' : id === 'dada' ? 'Dada Shinde' : CAST[id].name.split(' ')[0];
  }

  private action(a: Action) {
    switch (a) {
      case 'interact':
      case 'vehicle': {
        const p = this.prompts.find((q) => q.act === a) ?? (a === 'interact' && this.prompts.length === 1 && !this.car ? this.prompts[0] : undefined);
        p?.run();
        break;
      }
      case 'jump':
        if (!this.car) this.jumpQ = true;
        break;
      case 'punch':
        this.punch();
        break;
      case 'radio':
        if (this.car) {
          sound.tune((sound.station + 1) % 4);
          const name = STATIONS[sound.station];
          ui({ station: name === 'Off' ? 'Radio off' : name });
          window.setTimeout(() => ui((s) => (s.station === (name === 'Off' ? 'Radio off' : name) ? { station: null } : {})), 2000);
        }
        break;
      case 'camera':
        this.zoom = this.zoom === 1 ? 1.45 : this.zoom === 1.45 ? 0.72 : 1;
        break;
      case 'phone':
      case 'map':
      case 'pause':
        this.open(a);
        break;
    }
  }

  /** From the garage counter: step out and say hello. */
  greet(id: PersonId) {
    this.resume();
    this.talkTo(id);
  }

  /** What stands between you and the next evening with someone. */
  nextEpisode(id: PersonId): { ok: boolean; title: string; why: string } | null {
    const r = this.save.people[id];
    const e = PEOPLE[id].eps[r.ep];
    if (!e) return null;
    const why = r.p < e.need ? 'Earn more trust first' : this.save.day < e.day ? `From ${dateOf(e.day).text}` : this.save.day <= r.last ? 'Tomorrow' : '';
    return { ok: !why, title: e.title, why };
  }

  private talkTo(id: SpeakerId) {
    const S = this.save;
    const line = (who: SpeakerId, text: string, mood?: Mood) => this.talk([{ who, text, mood }], { with: id });
    if (isPerson(id)) return this.hub(id);
    if (id === 'bunty') {
      return this.talk([{ who: 'bunty', text: SMALLTALK.bunty![S.done.includes('ledger') ? 1 : 0], mood: 'smile' }, { pick: [{ text: 'What work have you got?', act: 'jobs' }, { text: 'One cutting chai.', act: 'chai' }, { text: 'Later, brother.', act: 'bye' }] }], {
        with: 'bunty',
        onAct: (a) => {
          this.resume();
          if (a === 'jobs') this.open('phone');
          if (a === 'chai') {
            S.health = 100;
            toast('Health restored', 'good');
          }
        },
      });
    }
    if (id === 'dada') return line('dada', SMALLTALK.dada![S.done.includes('ledger') ? 1 : 0], 'smile');
    const l = LOCALS.find((q) => q.id === id);
    if (!l) return;
    const text = l.lines.find(([r]) => S.respect >= r)![1];
    if (l.favour && (S.favours[id] ?? -9) < S.day && S.cars.length)
      return this.talk([{ who: id, text: l.favour.ask, mood: 'calm' }, { pick: [{ text: 'I’ll go.', act: 'yes' }, { text: 'Not today, sorry.', act: 'no' }] }], {
        with: id,
        onAct: (a) => {
          this.resume();
          if (a === 'yes') this.missions.favour(id as 'aaji' | 'koli');
        },
      });
    line(id, text, S.respect >= 100 ? 'smile' : 'calm');
  }

  /** Everything you can do with somebody, depending on what you are to each other. */
  private hub(id: PersonId) {
    const P = PEOPLE[id];
    const S = this.save;
    const r = S.people[id];
    const need = this.wants(id);
    if (!r.met || need.length)
      return this.talk([{ who: id, text: P.shut, mood: P.tier > 1 ? 'cold' : 'calm' }], {
        with: id,
        onEnd: () => {
          if (need.length) toast(`${this.first(id)} notices what you lack: ${need.join(', ')}`, 'info');
        },
      });
    const o: Choice[] = [];
    const e = this.nextEpisode(id);
    if (e?.ok) o.push({ text: P.eps[r.ep].ride ? 'Do you want to get out of here for a while?' : 'Have you got a minute?', act: 'ep' });
    // no story evening today, but there is always dinner
    if (!e?.ok && r.last < S.day && r.p >= 6) o.push({ text: `Let me take you out tonight (${cash(this.datePrice(id))})`, act: 'date' });
    if (r.wink < S.day) o.push({ text: 'Say something she’ll remember', act: 'flirt' });
    if (isStar(id) && r.p >= 10) o.push({ text: 'What would you change, if you could?', act: 'glow' });
    if (r.wink < S.day || !r.have.includes('gift')) if (!r.have.includes('gift') && r.p >= 12) o.push({ text: `I brought you something (${cash(this.giftPrice(id))})`, act: 'gift' });
    if (!r.steady && r.p >= 45 && r.s >= 18) o.push({ text: 'There’s something I want to ask you', act: 'ask' });
    if (r.steady) o.push({ text: 'I think we should stop seeing each other', act: 'end' });
    if (id === 'roxy' && S.cars.length) o.push({ text: 'Can you look at the car?', act: 'shop' });
    if (id === 'meher') o.push({ text: 'I need something to wear', act: 'threads' });
    const text = P.idle[r.p < 25 ? 0 : r.p < 50 ? 1 : 2];
    o.push({ text: 'Just passing. Take care.', act: 'bye' });
    this.talk([{ who: id, text, mood: r.p < 25 ? 'calm' : r.s > 30 ? 'flirt' : 'smile' }, { pick: o.slice(0, 5).concat(o.length > 5 ? [o[o.length - 1]] : []) }], { with: id, onAct: (a) => this.hubAct(id, a) });
  }
  datePrice(id: PersonId) {
    return [0, 900, 2500, 6000][PEOPLE[id].tier];
  }
  giftPrice(id: PersonId) {
    return [0, 400, 1500, 4000][PEOPLE[id].tier];
  }

  private hubAct(id: PersonId, act: string) {
    const P = PEOPLE[id];
    const r = this.save.people[id];
    const line = (text: string, mood: Mood = 'calm', then?: () => void) => this.talk([{ who: id, text, mood }], { with: id, onEnd: then });
    if (act === 'ep') {
      this.resume();
      this.missions.outing(id, r.ep);
    } else if (act === 'flirt') {
      this.talk([{ who: id, text: P.idle[r.p < 25 ? 0 : r.p < 50 ? 1 : 2], mood: 'smile' }, { pick: P.flirts.map((f) => ({ text: f.text, reply: f.reply, mood: f.mood, r: f.r, s: f.s, note: f.r < 0 ? 'Tried a line. It was a bad one.' : undefined })) }], { with: id, onEnd: () => ((r.wink = this.save.day), this.autosave(`With ${this.first(id)}`)) });
      this.nextBeat();
    } else if (act === 'date') {
      if (!this.pay(this.datePrice(id))) return line(P.idle[0], 'calm', () => toast('You can’t afford it today', 'bad'));
      this.resume();
      this.lock = true;
      ui({ fade: true });
      window.setTimeout(() => {
        this.pass(3);
        r.last = this.save.day;
        if (isStar(id)) r.conf = Math.min(100, r.conf + 4);
        this.rapport(id, 6, 'Took me out. Listened more than he talked.', 7);
        this.lock = false;
        ui({ fade: false });
        big('A night out', `with ${this.first(id)}`, 2400);
        this.autosave(`A night out with ${this.first(id)}`);
      }, 700);
    } else if (act === 'gift') {
      if (!this.pay(this.giftPrice(id))) return line(P.idle[0], 'calm', () => toast('You can’t afford it today', 'bad'));
      r.have.push('gift');
      this.rapport(id, 8, 'Brought me something nobody else would have thought of.', 8);
      line(P.gift, 'smile');
    } else if (act === 'glow') this.shop('glow', undefined, id);
    else if (act === 'threads') this.shop('threads');
    else if (act === 'ask') {
      this.talk([...P.ask, { pick: [{ text: 'Be with me. Properly.', act: 'yes' }, { text: 'Nothing. It’ll keep.', act: 'bye' }] }], {
        with: id,
        onAct: (a) => {
          if (a !== 'yes') return this.resume();
          const other = PEOPLE_IDS.find((p) => p !== id && this.save.people[p].steady);
          // Roxy and Tanya do not need to be the only one; the others do
          if (other && !(P.tier > 1 && id !== 'kiara' && r.s >= 45)) {
            this.rapport(id, -6, `Asked me out while he was with ${this.first(other)}.`);
            line(P.taken, 'sad');
          } else if (r.p < 48 || r.s < 24) line(P.no, 'smile');
          else {
            r.steady = true;
            this.rapport(id, 8, 'Asked me to be with him. I said yes.', 10);
            line(P.yes, 'laugh', () => this.autosave(`With ${this.first(id)}`));
          }
        },
      });
    } else if (act === 'end') {
      r.steady = false;
      this.rapport(id, -20, 'Ended it. At least he said it in person.', -20);
      line(P.goodbye, 'sad');
    } else if (act === 'shop') this.shop('garage');
    else this.resume();
  }

  /* ---------- her look, her decision ---------- */

  glowPrice(it: GlowItem) {
    const off = it.cat === 'ink' || it.cat === 'pierce' ? this.perk('roxy') : this.perk('meher');
    return Math.round((it.price * (off ? 0.67 : 1)) / 10) * 10;
  }
  /** Shows a change on her before anybody pays for it. */
  tryGlow(id: StarId, it: GlowItem | null) {
    const n = this.npcs.find((q) => q.id === id)!;
    const g = { ...this.save.people[id].glow };
    if (it) g[it.cat] = it.n;
    const key = JSON.stringify(g);
    if (n.human && this.glowKey === id + key) return;
    this.glowKey = id + key;
    this.forget(n);
    n.human = new Human(starLook(id, g));
    n.human.mood = 'smile';
    this.scene.add(n.human.root);
  }
  private glowKey = '';
  buyGlow(id: StarId, it: GlowItem): 'on' | 'poor' | 'ask' {
    const r = this.save.people[id];
    const mine = it.n === 0 || r.have.includes(it.id);
    if (!mine && this.save.cash < this.glowPrice(it)) {
      sound.lose();
      return 'poor';
    }
    if (!mine && r.conf < it.bold) {
      const G = GLOW_SAYS[id];
      this.tryGlow(id, null);
      this.talk(
        [
          { who: id, text: G.unsure, mood: 'shock' },
          {
            pick: [
              { text: 'It’s your call. I’ll wait.', reply: G.wait, mood: 'smile', r: 6, conf: 12, note: 'Offered, and then waited for me.' },
              { text: 'Do it for me.', reply: G.push, mood: 'sad', r: -7, s: 3, ego: 1, flag: 'pushed_' + id, note: 'Pushed me into a look I wasn’t ready for.', act: undefined },
            ],
          },
        ],
        {
          with: id,
          onEnd: () => {
            if (this.save.flags['pushed_' + id]) {
              delete this.save.flags['pushed_' + id];
              this.save.flags.pushed = (this.save.flags.pushed ?? 0) + 1;
              this.wearGlow(id, it, false);
            }
            this.shop('glow', undefined, id);
          },
        },
      );
      return 'ask';
    }
    this.wearGlow(id, it, true);
    return 'on';
  }
  private wearGlow(id: StarId, it: GlowItem, glad: boolean) {
    const r = this.save.people[id];
    if (it.n && !r.have.includes(it.id)) {
      if (!this.pay(this.glowPrice(it))) return;
      r.have.push(it.id);
      this.save.flags.glows = (this.save.flags.glows ?? 0) + 1;
      if (glad) {
        r.conf = Math.min(100, r.conf + 6);
        this.rapport(id, 3, `${it.name}. I chose it. He paid, and grinned.`, 4);
        const a = GLOW_SAYS[id].after;
        speak(a[this.save.flags.glows % a.length], id);
      }
      this.addRespect(3 + it.n * 2);
    }
    r.glow[it.cat] = it.n;
    this.glowKey = '';
    this.refresh(id);
    this.sync(true);
    this.autosave(`Shopping with ${this.first(id)}`);
  }

  /** An evening together has happened; it will not happen again. */
  lived(id: PersonId, ep: number) {
    const r = this.save.people[id];
    r.ep = Math.max(r.ep, ep + 1);
    r.last = this.save.day;
    this.pass(1.5);
    this.rapport(id, 3, undefined, 3);
    this.autosave(PEOPLE[id].eps[ep].title);
    big(PEOPLE[id].eps[ep].title, `with ${CAST[id].name.split(' ')[0]}`, 2200);
  }

  /* ---------- talk while driving ---------- */

  chatter(lines: [SpeakerId, string][], name?: string, fem?: boolean) {
    this.chat = lines.map(([who, text]) => ({ who, text, name: who.startsWith('rider') || who.startsWith('man') ? (name ?? 'Passenger') : who === 'goon' ? CAST.goon.name : CAST[who].name.split(' ')[0], fem }));
    this.chatT = 0.5;
  }
  hushChatter() {
    this.chat = [];
    this.chatT = 0;
    hush();
    if (uiNow().caption) ui({ caption: null });
  }
  private chatting() {
    if (this.chatT <= 0) return;
    this.chatT -= this.real;
    if (this.chatT > 0) return;
    const c = this.chat.shift();
    if (!c) return ui({ caption: null });
    ui((s) => ({ caption: { who: c.name, text: c.text, key: (s.caption?.key ?? 0) + 1 } }));
    // the next line waits for this one to finish
    this.chatT = (speak(c.text, c.who) || 1.2 + c.text.length * 0.06) + 0.45;
  }

  /* ---------- dialogue and cut scenes ---------- */

  /** Fades to a clear patch of pavement so a scene can be played there. */
  stage(at: Pt | undefined, evening: boolean, then: () => void) {
    this.hushChatter();
    this.lock = true;
    ui({ fade: true });
    window.setTimeout(() => {
      // whoever is lying in the road goes before the scene starts
      this.clearFight();
      const pl = at && 'sx' in at ? (at as Place) : null;
      if (pl) this.set = { x: pl.sx, z: pl.sz, h: Math.atan2(DX[pl.side], DZ[pl.side]) };
      else {
        const s = nearestStreet(this.at.x, this.at.z);
        const e = s.e;
        const q = (this.at.x - s.x) * -DZ[e.dir] + (this.at.z - s.z) * DX[e.dir] >= 0 ? 1 : -1;
        const t = clamp(s.t * e.len, e.ha + 7, e.len - e.hb - 7);
        const o = (e.w / 2 + 2.1) * q;
        this.set = { x: e.a.x + DX[e.dir] * t - DZ[e.dir] * o, z: e.a.z + DZ[e.dir] * t + DX[e.dir] * o, h: Math.atan2(DZ[e.dir] * q, -DX[e.dir] * q) };
      }
      if (evening && this.save.hour < 17) this.setHour(18.3);
      if (this.car) {
        this.car.vx = this.car.vz = 0;
        this.car.hidden = dist(this.car.x, this.car.z, this.set.x, this.set.z) < 5.5;
      }
      this.lock = false;
      then();
      ui({ fade: false });
    }, 480);
  }

  talk(beats: Beat[], opts: TalkOpts = {}) {
    if (!beats.length) return opts.onEnd?.();
    input.reset();
    sound.quiet();
    this.hushChatter();
    const first = beats.find((b): b is { who: SpeakerId; text: string } => 'who' in b);
    this.dlg = { beats, i: -1, who: opts.with ?? first?.who ?? 'bunty', choosing: null, opts };
    this.shots = 0;
    this.hero.doll = null;
    this.body = 'ok';
    this.onStage.clear();
    if (!opts.still) this.block(opts);
    ui({ screen: 'talk', prompts: [], tip: null, trick: null });
    this.nextBeat();
  }

  /** Puts everybody on their marks: a loose circle, facing each other. */
  private block(o: TalkOpts) {
    const who = o.with;
    const main = this.npcs.find((n) => n.id === who);
    const others = (o.cast ?? []).map((id) => this.npcs.find((n) => n.id === id)!).filter(Boolean);
    if (o.here && this.set) {
      const { x, z, h } = this.set;
      if (main) Object.assign(main, { x, z, h, y: groundY(x, z), hidden: false });
    } else if (main && main.hidden) main.hidden = false;
    const at = main && (o.here || dist(main.x, main.z, this.at.x, this.at.z) < 16) ? main : null;
    const b = at ?? this.set ?? { x: this.at.x, z: this.at.z, h: 0 };
    const s = Math.sin(b.h);
    const k = Math.cos(b.h);
    if (at) this.onStage.add(at.id);
    const [px, pz] = [b.x + s * 1.25, b.z + k * 1.25];
    others.forEach((n, i) => {
      const q = i % 2 ? -1 : 1;
      const d = 0.95 + Math.floor(i / 2) * 0.75;
      const x = b.x + k * d * q + s * 0.12;
      const z = b.z - s * d * q + k * 0.12;
      Object.assign(n, { x, z, h: Math.atan2(px - x, pz - z), hidden: false, y: groundY(x, z) });
      this.onStage.add(n.id);
    });
    for (const id of this.onStage) this.wake(this.npcs.find((n) => n.id === id)!);
    if (!this.car) this.stand(px, pz, b.h + Math.PI);
    this.talkAt = { x: px, z: pz, h: b.h + Math.PI };
    // stand them there now, so the first shot already has people in it
    for (const id of this.onStage) {
      const n = this.npcs.find((q) => q.id === id)!;
      n.human!.root.position.set(n.x, n.y, n.z);
      n.human!.root.rotation.set(0, n.h, 0);
      n.human!.pose(0.4, 'move', 0, this.time);
    }
    this.hero.root.position.set(px, this.p.y > 5 ? this.p.y : groundY(px, pz), pz);
    this.hero.root.rotation.set(0, b.h + Math.PI, 0);
    this.hero.pose(0.4, 'move', 0, this.time);
  }

  /** Where a head is, for the lens and for everyone's eyes. */
  private headOf(who: SpeakerId): THREE.Vector3 | null {
    if (who === 'veer') return this.hero.headAt();
    const n = this.npcs.find((q) => q.id === who);
    return n?.human && this.onStage.has(who) ? n.human.headAt() : null;
  }
  private clear(p: THREE.Vector3) {
    return !solids.near(p.x, p.z, 0.3, buf).some((b) => b.h > p.y && b.b < p.y && (b.round ? Math.hypot(p.x - (b.x0 + b.x1) / 2, p.z - (b.z0 + b.z1) / 2) < b.round + 0.2 : p.x > b.x0 - 0.2 && p.x < b.x1 + 0.2 && p.z > b.z0 - 0.2 && p.z < b.z1 + 0.2));
  }
  /** One set-up per line: open wide, then cut between faces and over shoulders. */
  private frameUp(who: SpeakerId, wide: boolean) {
    const t = this.talkAt;
    if (!t || this.dlg?.opts.still) return;
    const k = this.shots++;
    const S = this.headOf(who) ?? this.hero.headAt();
    const other = who === 'veer' ? (this.dlg?.who ?? 'bunty') : 'veer';
    const L = this.headOf(other) ?? S.clone().add(V(Math.sin(t.h), 0, Math.cos(t.h)));
    const d = L.clone().sub(S).setY(0);
    if (d.length() < 0.2) d.set(Math.sin(t.h), 0, Math.cos(t.h));
    d.normalize();
    const side = V(d.z, 0, -d.x);
    const make = (kind: number, q: number) => {
      if (kind === 0) {
        const m = S.clone().lerp(L, 0.5);
        return { pos: m.clone().addScaledVector(side, q * 3).addScaledVector(d, -0.9).add(V(0, 0.12, 0)), look: m.add(V(0, -0.22, 0)), fov: 36, push: 0.1 };
      }
      if (kind === 1) return { pos: S.clone().addScaledVector(d, 0.98).addScaledVector(side, q * 0.4).add(V(0, 0.0, 0)), look: S.clone().add(V(0, -0.035, 0)), fov: 27, push: 0.07 };
      if (kind === 2) return { pos: L.clone().addScaledVector(d, 0.62).addScaledVector(side, q * 0.42).add(V(0, 0.07, 0)), look: S.clone().add(V(0, -0.05, 0)), fov: 30, push: 0.05 };
      return { pos: S.clone().addScaledVector(d, 1.75).addScaledVector(side, q * 0.75).add(V(0, -0.12, 0)), look: S.clone().add(V(0, -0.27, 0)), fov: 32, push: 0.08 };
    };
    const kind = wide ? 0 : [3, 1, 2, 1, 1, 2][k % 6];
    const s0 = who === 'veer' ? -1 : 1;
    const tries = [make(kind, s0), make(kind, -s0), make(1, s0), make(1, -s0)];
    this.shot = tries.find((q) => this.clear(q.pos)) ?? tries[2];
  }

  /** Runs the scene at the speed of the voices. */
  private runScene() {
    const d = this.dlg;
    if (!d) return;
    this.autoT -= this.real;
    if (this.autoT <= 0 && !uiNow().talk?.choices) this.nextBeat();
  }
  skipScene() {
    let guard = 0;
    while (this.dlg && !this.dlg.choosing && guard++ < 60) this.nextBeat();
  }

  private talkAt: { x: number; z: number; h: number } | null = null;

  /** On to the next line; called when a voice finishes, or when the player taps. */
  nextBeat(): void {
    const d = this.dlg;
    if (!d || d.choosing) return;
    d.i++;
    const b = d.beats[d.i];
    if (!b) return this.endTalk();
    if ('pick' in b) {
      d.choosing = b.pick;
      ui((s) => ({ talk: s.talk ? { ...s.talk, choices: b.pick, key: s.talk.key + 1 } : { who: d.who, text: '', choices: b.pick, far: false, key: 1 } }));
      return;
    }
    if (b.when && !b.when(this.flags())) return this.nextBeat();
    if (b.who !== 'veer') d.who = b.who;
    const next = d.beats[d.i + 1];
    if (next && !('pick' in next)) prepare(next.text, next.who);
    if (next && 'pick' in next) for (const c of next.pick) c.reply && prepare(c.reply, c.by ?? d.who);
    this.line(b.who, b.text, b.mood, d.i === 0);
  }

  private line(who: SpeakerId, text: string, mood: Mood = 'calm', wide = false) {
    this.frameUp(who, wide);
    this.lineMood = mood;
    const far = who !== 'veer' && !this.onStage.has(who) && !this.dlg?.opts.still;
    const secs = speak(text, who, far) || 1 + text.length * 0.058;
    this.speakT = secs;
    this.autoT = secs + 0.4;
    ui((s) => ({ talk: { who, text, choices: null, far, key: (s.talk?.key ?? 0) + 1 } }));
  }


  choose(k: number) {
    const d = this.dlg;
    const c = d?.choosing?.[k];
    if (!d || !c) return;
    d.choosing = null;
    sound.tap();
    const who = d.opts.with;
    const to = who && isPerson(who) ? who : isPerson(d.who) ? d.who : null;
    if (c.flag) this.save.flags[c.flag] = 1;
    if (c.flag === 'veer_ink') this.look = '';
    if (c.ego) this.save.flags.ego = (this.save.flags.ego ?? 0) + c.ego;
    if (to && c.conf) this.save.people[to].conf = clamp(this.save.people[to].conf + c.conf, 0, 100);
    if (to && (c.r || c.note || c.s)) this.rapport(to, c.r ?? 0, c.note, c.s ?? 0);
    if (c.rep) this.addRespect(c.rep);
    if (c.cash) {
      if (c.cash > 0) this.earn(c.cash);
      else this.save.cash = Math.max(1, this.save.cash + c.cash);
    }
    if (c.act) {
      this.dlg = null;
      ui({ talk: null });
      d.opts.onAct?.(c.act);
      if (!this.dlg && uiNow().screen === 'talk') this.resume();
      return;
    }
    // you hear yourself say it, then you hear what it did
    const rest: Beat[] = [];
    if (!c.text.startsWith('(')) rest.push({ who: 'veer', text: c.text, mood: c.mood === 'cold' || c.mood === 'sad' ? 'calm' : 'smile' });
    if (c.reply) rest.push({ who: c.by ?? d.who, text: c.reply, mood: c.mood });
    d.beats = [...d.beats.slice(0, d.i + 1), ...rest, ...d.beats.slice(d.i + 1)];
    this.nextBeat();
  }

  private endTalk() {
    const d = this.dlg;
    this.dlg = null;
    this.talkAt = null;
    hush();
    ui({ talk: null });
    if (this.set || d?.opts.cast) {
      this.set = null;
      this.everyoneHome();
    }
    this.onStage.clear();
    this.resume();
    d?.opts.onEnd?.();
  }

  /** The last scene: plastic chairs, fairy lights, and whoever chose to come. */
  roof() {
    const S = this.save;
    const t = PLACES.motel;
    const [cx, cz, y] = [t.x, t.z - 10.4, 7.32];
    ui({ fade: true });
    window.setTimeout(() => {
      if (this.car) this.leave(true);
      const here = PEOPLE_IDS.filter((p) => S.people[p].met);
      const guests = this.npcs.filter((n) => n.id === 'bunty' || n.id === 'aaji' || (here as string[]).includes(n.id));
      this.onStage.clear();
      guests.forEach((n, i) => {
        const a = (i - (guests.length - 1) / 2) * 0.34;
        Object.assign(n, { x: cx + Math.sin(a) * 3.3, z: cz - Math.cos(a) * 2 + 1.4, y, h: -a * 0.5, hidden: false });
        this.onStage.add(n.id);
        this.wake(n);
      });
      this.stand(cx + 0.3, cz + 1.7, Math.PI, y);
      this.talkAt = { x: cx + 0.3, z: cz + 1.7, h: Math.PI - 0.3 };
      this.shot = { pos: V(0, 0, 0), look: V(cx, y + 1.15, cz + 0.2), fov: 40, orbit: { r: 6, y: 1, a: -0.4 } };
      const love = PEOPLE_IDS.filter((p) => S.people[p].steady);
      const order = [...here].sort((a, b) => Number(love.includes(a)) - Number(love.includes(b)));
      const beats: Beat[] = [...ROOF, ...order.map((p): Beat => ({ who: p, text: LAST_WORDS[p][S.people[p].p >= 45 ? 'close' : 'far'], mood: S.people[p].p >= 45 ? (S.people[p].steady ? 'flirt' : 'smile') : 'calm' }))];
      this.talk(beats, {
        still: true,
        onEnd: () => {
          this.everyoneHome();
          this.stand(t.sx, t.sz, 0);
          this.parkOwnNear(t.x + 10, t.z);
          S.done.push('roof');
          const ego = (S.flags.ego ?? 0) + (S.flags.pushed ?? 0) * 2;
          S.flags.ending = ego >= 5 ? 2 : ego <= -3 ? 1 : 0;
          this.levelUp();
        },
      });
      for (const n of guests) this.onStage.add(n.id);
      ui({ fade: false });
    }, 520);
  }
  endingText() {
    return [ENDINGS.both, ENDINGS.man, ENDINGS.king][this.save.flags.ending ?? 0];
  }

  /* ---------- shops ---------- */

  shop(id: ShopId, biz?: BizId, who?: PersonId) {
    input.reset();
    sound.quiet();
    this.dlg = null;
    ui({ screen: 'shop', shop: { id, biz, who }, prompts: [], talk: null, tip: null });
    this.sync(true);
    if (id === 'glow' && who) {
      const n = this.npcs.find((q) => q.id === who)!;
      this.sendHome(n);
      this.onStage.add(who);
      this.wake(n);
      this.shot = { pos: V(0, 0, 0), look: V(n.x, n.y + 0.95, n.z), fov: 36, orbit: { r: 3.5, y: 0.3, a: n.h } };
      this.talkAt = null;
      this.stand(n.x + Math.sin(n.h) * 5, n.z + Math.cos(n.h) * 5, n.h + Math.PI);
      if (this.car) this.car.hidden = true;
    } else if (id === 'threads') {
      const p = PLACES.threads;
      const h = Math.atan2(DX[p.side], DZ[p.side]);
      this.shot = { pos: V(0, 0, 0), look: V(p.sx, groundY(p.sx, p.sz) + 0.98, p.sz), fov: 36, orbit: { r: 3.5, y: 0.3, a: h } };
      this.talkAt = { x: p.sx, z: p.sz, h };
      if (this.car) this.car.hidden = true;
    } else if ((id === 'dealer' || id === 'garage') && this.save.cars.length) {
      const p = PLACES[id === 'dealer' ? 'dealer' : 'garage'];
      const y = groundY(p.x, p.z);
      this.shot = { pos: V(0, 0, 0), look: V(p.x, y + 0.65, p.z), fov: 42, orbit: { r: 6.6, y: 1.35, a: Math.atan2(DX[p.side], DZ[p.side]) + 0.6 } };
      this.showCar(this.save.car);
    }
  }

  /** Puts a car on the turntable. */
  showCar(id: CarId, paint?: string) {
    const s = uiNow().shop?.id;
    const p = PLACES[s === 'dealer' ? 'dealer' : 'garage'];
    if (this.car) this.car.hidden = true;
    if (this.own && dist(this.own.x, this.own.z, p.x, p.z) < 9) this.own.hidden = true;
    const c = this.tuned(id);
    if (paint) c.color.set(paint);
    c.role = 'show';
    c.put(p.x, p.z, Math.atan2(DX[p.side], DZ[p.side]) + 0.5);
    this.preview = c;
  }

  tryOn(outfit: string, cut: string) {
    if (this.look !== outfit + cut) this.dress(outfit, cut);
  }

  price(n: number, kind: 'garage' | 'other' = 'other') {
    return kind === 'garage' && this.perk('roxy') ? Math.round(n * 0.67) : n;
  }

  wearPrice(n: number) {
    return this.perk('meher') ? Math.round((n * 0.67) / 10) * 10 : n;
  }
  buyOutfit(id: string) {
    const o = OUTFITS.find((q) => q.id === id)!;
    if (!this.save.outfits.includes(id)) {
      if (!this.pay(this.wearPrice(o.price))) return false;
      this.save.outfits.push(id);
      this.addRespect(o.respect);
    }
    this.save.outfit = id;
    this.dress(id, this.save.cut);
    this.sync(true);
    return true;
  }
  buyCut(id: string) {
    const o = CUTS.find((q) => q.id === id)!;
    if (!this.save.cuts.includes(id)) {
      if (!this.pay(o.price)) return false;
      this.save.cuts.push(id);
      this.addRespect(o.respect);
    }
    this.save.cut = id;
    this.dress(this.save.outfit, id);
    this.sync(true);
    return true;
  }

  buyCar(id: CarId) {
    const d = CARS.find((q) => q.id === id)!;
    if (!this.save.cars.includes(id)) {
      if (this.save.respect < d.rep || !this.pay(d.price)) return false;
      this.save.cars.push(id);
      this.addRespect(Math.round(8 + d.price / 9000));
    }
    this.save.car = id;
    const p = PLACES.dealer;
    const inside = !!this.car && this.car === this.own;
    this.own = null;
    this.setOwn(p.x + (inside ? 0 : 6), p.z, Math.PI / 2, inside);
    if (inside) ui({ carName: carName(id) });
    this.showCar(id);
    this.sync(true);
    return true;
  }

  upgradePrice(u: UpId) {
    const n = this.up(u);
    const f = { rani: 0.7, sedan: 1.1, suv: 1.5, muscle: 1.8, sport: 3.4, super: 6 }[this.save.car as string] ?? 1;
    return this.price(Math.round((UPGRADES[u].price * (n + 1) * f) / 10) * 10, 'garage');
  }
  upgrade(u: UpId) {
    const n = this.up(u);
    if (n >= 3 || !this.pay(this.upgradePrice(u))) return false;
    (this.save.ups[this.save.car] ??= {})[u] = n + 1;
    if (this.own) this.own.tune = this.tuned(this.save.car).tune;
    this.sync(true);
    return true;
  }
  repairPrice() {
    if (!this.own) return 0;
    const lost = 1 - this.own.hp / this.own.spec.hp;
    return this.price(Math.ceil((lost * (500 + 150 * this.save.level)) / 10) * 10, 'garage');
  }
  repair() {
    if (!this.pay(this.repairPrice())) return false;
    this.fixCar();
    this.law.clear();
    this.sync(true);
    return true;
  }
  repaint(c: string) {
    if (!this.pay(this.price(700, 'garage'))) return false;
    this.save.paint[this.save.car] = c;
    this.own?.color.set(c);
    this.showCar(this.save.car);
    this.law.clear();
    this.sync(true);
    return true;
  }
  buyBiz(b: BizId) {
    if (this.save.biz.includes(b) || !this.pay(BIZ[b].price)) return false;
    this.save.biz.push(b);
    this.addRespect(18);
    this.sync(true);
    return true;
  }
  /** Rest: time passes, wounds close, the car gets seen to. */
  sleep(hours = 6) {
    ui({ fade: true });
    window.setTimeout(() => {
      this.pass(hours);
      this.save.health = 100;
      this.fixCar();
      this.resume();
      this.armed = true;
      ui({ fade: false });
      big(clock(this.save.hour), dateOf(this.save.day).text, 2200);
      this.autosave(`${dateOf(this.save.day).text}, ${clock(this.save.hour)}, at home`);
    }, 650);
  }
  setHour(h: number) {
    if (h < this.save.hour - 0.01) this.pass(24 - this.save.hour + h);
    else this.save.hour = h;
  }

  startGig(id: GigId) {
    this.resume();
    if (this.missions.active) return toast('Finish what you are doing first', 'bad');
    if (this.law.stars) return toast('Lose the police first', 'bad');
    ui({ lastGig: id });
    this.missions.gig(id);
    sound.gate();
  }

  setWaypoint(p: Pt | null) {
    this.waypoint = p;
    this.reroute();
  }

  /* ---------- setbacks ---------- */

  private ticket(kind: 'busted' | 'wrecked' | 'soaked' | 'hurt') {
    if (uiNow().screen !== 'play') return;
    const S = this.save;
    const L = S.level;
    const lost = kind !== 'soaked' && this.missions.active ? this.missions.active.title : null;
    const raw = kind === 'busted' ? S.cash * 0.06 + 250 * this.law.stars : kind === 'wrecked' ? 180 * L : kind === 'hurt' ? 220 * L : 90 * L;
    const off = kind === 'wrecked' && this.perk('roxy') ? 0.67 : 1;
    this.clearFight();
    this.body = 'ok';
    const fine = Math.min(S.cash, Math.round((raw * off) / 10) * 10);
    if (kind === 'busted') {
      S.stats.busts++;
      this.addRespect(-4, true);
    }
    S.cash -= fine;
    this.combo = 0;
    if (kind !== 'soaked') {
      const again = this.missions.active?.again;
      this.missions.stumble();
      if (this.missions.active) this.missions.quit();
      if (again) {
        this.missions.retry = again;
        this.missions.retryFor = 30;
      }
    }
    this.law.clear();
    this.law.units = [];
    this.dying = 0;
    sound.quiet();
    sound.lose();
    ui({ screen: 'ticket', ticket: { kind, fine, lost }, big: null });
    this.sync(true);
    this.ticketKind = kind;
  }
  private ticketKind: 'busted' | 'wrecked' | 'soaked' | 'hurt' = 'busted';

  closeTicket() {
    const k = this.ticketKind;
    const at = k === 'busted' ? PLACES.precinct : k === 'wrecked' ? PLACES.garage : k === 'hurt' ? PLACES.studio : null;
    this.save.health = Math.max(60, this.save.health);
    if (at) {
      this.pass(2);
      this.car = null;
      this.stand(at.sx, at.sz, Math.atan2(DX[at.side], DZ[at.side]));
      if (this.save.cars.length) {
        this.fixCar();
        this.own = null;
        this.parkOwnNear(at.x + 9, at.z + 9);
      }
      ui({ inCar: false });
    } else {
      const s = nearestStreet(this.at.x, this.at.z);
      if (this.car && this.car === this.own) {
        const h = Math.atan2(DX[s.e.dir], DZ[s.e.dir]);
        this.car.put(s.x - DZ[s.e.dir] * 2.4, s.z + DX[s.e.dir] * 2.4, h);
        this.traffic.clearNear(s.x, s.z, 9);
        this.snapCamera(h);
      } else {
        this.car = null;
        ui({ inCar: false });
        this.stand(s.x - DZ[s.e.dir] * (s.e.w / 2 + 1.5), s.z + DX[s.e.dir] * (s.e.w / 2 + 1.5), 0);
      }
    }
    ui({ ticket: null });
    this.resume();
  }

  /* ---------- guidance ---------- */

  target(): Pt | null {
    const s = this.missions.step;
    if (s) return s.to?.() ?? null;
    return this.waypoint ?? this.goalPoint();
  }

  reroute() {
    this.routeT = 0.7;
    const t = this.target();
    this.path = t ? route(this.at.x, this.at.z, t.x, t.z) : null;
  }

  mapView(full: boolean): MapView {
    const blips: Blip[] = [];
    const S = this.save;
    const t = this.target();
    for (const [id, label] of SHOP_BLIPS) blips.push({ x: PLACES[id].x, z: PLACES[id].z, color: '#fbfaf5', icon: 'shop', id, label, r: 0.85 });
    for (const b of Object.keys(BIZ) as BizId[]) blips.push({ x: PLACES[BIZ[b].at].x, z: PLACES[BIZ[b].at].z, color: S.biz.includes(b) ? '#1d7a50' : '#b9b3a2', icon: 'home', id: b, label: BIZ[b].name, r: 0.85 });
    for (const n of this.npcs) {
      if (n.hidden || !(n.id in PEOPLE) || !S.people[n.id as PersonId].met || !this.shown(n)) continue;
      blips.push({ x: n.x, z: n.z, color: CAST[n.id].color, icon: 'heart', id: n.id, label: CAST[n.id].name.split(' ')[0], r: 0.95 });
    }
    if (this.law.stars) for (const h of HIDEOUTS) blips.push({ x: PLACES[h].x, z: PLACES[h].z, color: '#2f9e5b', icon: 'hide', id: 'h' + h, label: 'Hideout', r: 1.1 });
    if (full) for (const id of ['pier', 'lake', 'taco', 'lookout', 'docks', 'tower', 'law', 'precinct', 'bo'] as PlaceId[]) blips.push({ x: PLACES[id].x, z: PLACES[id].z, color: '#8c98a3', icon: 'dot', id, label: PLACES[id].name });
    if (this.own && !this.car) blips.push({ x: this.own.x, z: this.own.z, color: '#6fa8dc', icon: 'car', pin: true, id: 'own', label: 'Your car' });
    for (const e of this.extras) if (!e.car.dead) blips.push({ x: e.car.x, z: e.car.z, color: e.car.role === 'thug' ? '#d92b2b' : '#f0641e', icon: 'rival', r: 0.9, pin: true });
    for (const u of this.law.units) if (!u.car.dead && this.law.stars) blips.push({ x: u.car.x, z: u.car.z, color: '#2a6bff', icon: 'cop' });
    if (t) blips.push({ x: t.x, z: t.z, color: '#ffd21f', icon: 'goal', pin: true, r: 1.05 });
    return { x: this.at.x, z: this.at.z, h: this.car ? this.car.h : this.p.h, path: this.path, blips, t: this.time, zone: this.law.stars ? { ...this.law.zone, hot: !this.law.hidden } : null };
  }
  get camYaw() {
    return Math.atan2(this.fwd.x, this.fwd.z);
  }
  get zoomOut() {
    return clamp(1.25 - this.speed * 0.013, 0.72, 1.25);
  }

  /* ---------- telling the interface ---------- */

  /** Slow-changing numbers; `all` also refreshes goals and panels. */
  sync(all = false) {
    const S = this.save;
    ui((s) => ({
      cash: S.cash,
      respect: S.respect,
      level: S.level,
      score: S.score,
      heat: this.heat,
      heatT: (S.score - startOf(this.heat)) / (startOf(this.heat + 1) - startOf(this.heat)),
      combo: this.combo,
      day: S.day,
      hour: S.hour,
      health: S.health / 100,
      ...(all ? { goals: this.goalLines(), rev: s.rev + 1, inCar: !!this.car, levelTitle: levelAt(S.level).title } : {}),
    }));
  }

  private hud(dt: number) {
    this.hudT -= dt;
    if (this.hudT > 0) return;
    this.hudT = 0.08;
    const c = this.car;
    const m = this.missions;
    const st = m.step;
    const t = st?.to?.();
    const S = this.save;
    const prev = uiNow();
    const prompts = this.prompts.map(({ act, text }) => ({ act, text }));
    const same = prompts.length === prev.prompts.length && prompts.every((p, i) => p.text === prev.prompts[i].text);
    ui({
      cash: S.cash,
      respect: S.respect,
      combo: this.combo,
      goals: this.goalLines(),
      speed: Math.round(this.speed * 3.6),
      nitro: this.nitro,
      kit: this.kit(),
      fight: this.fighters.some((f) => !f.out) ? { left: this.fighters.filter((f) => !f.out).length, hp: Math.max(...this.fighters.filter((f) => !f.out).map((f) => f.hp / f.max)) } : null,
      boosting: this.boosting && !!c,
      health: S.health / 100,
      body: c ? c.hp / c.spec.hp : 1,
      day: S.day,
      stars: this.law.stars,
      hiding: this.law.hidden && this.law.stars ? clamp(this.law.cool / this.law.coolMax, 0, 1) : 0,
      bust: this.law.bust,
      hour: S.hour,
      task:
        m.active && st
          ? {
              title: m.active.title,
              text: !c && !st.foot && m.active.kind !== 'story' && this.own ? 'Get in a car' : typeof st.text === 'function' ? st.text() : st.text,
              count: st.count?.(),
              time: m.clock ?? undefined,
              meter: st.meter ? (st.meter() ?? undefined) : m.comfort !== null ? { label: m.comfortName, v: m.comfort / 100 } : undefined,
              place: t ? `${Math.round(dist(t.x, t.z, this.at.x, this.at.z))} m` : undefined,
            }
          : null,
      ...(same ? {} : { prompts }),
    });
  }

  /* ---------- camera ---------- */

  private camera(dt: number) {
    const cam = this.cam;
    const sh = this.shot;
    if (input.pinch !== 1) {
      this.zoom = clamp(this.zoom * input.pinch, 0.55, 2.2);
      input.pinch = 1;
    }
    if (sh) {
      if (sh.orbit) cam.position.set(sh.look.x + Math.sin(sh.orbit.a) * sh.orbit.r, sh.look.y + sh.orbit.y, sh.look.z + Math.cos(sh.orbit.a) * sh.orbit.r);
      else {
        if (sh.push) sh.pos.lerp(tmp.copy(sh.look), Math.min(0.02, sh.push * dt * 0.35));
        cam.position.copy(sh.pos);
      }
      // the dialogue panel covers the bottom, so sit the subject a little high
      tmp.copy(sh.look);
      if (uiNow().screen === 'talk') tmp.y -= (cam.aspect < 1 ? 0.14 : 0.035) * Math.min(3, sh.pos.distanceTo(sh.look) || 1);
      cam.lookAt(tmp);
      // the price list covers the right-hand side, so slide the view over
      if (uiNow().screen === 'shop' && cam.aspect > 1.1) cam.translateX((sh.orbit?.r ?? 3) * Math.tan((sh.fov * Math.PI) / 360) * cam.aspect * 0.36);
      // on phones the panel covers the lower half, so lift the subject
      const portrait = cam.aspect < 1;
      const f = sh.fov * (portrait ? 1.35 : 1);
      if (Math.abs(cam.fov - f) > 0.01) {
        cam.fov = f;
        cam.updateProjectionMatrix();
      }
      return;
    }
    const c = this.car;
    const k = 0.0042;
    let fov = 62;
    if (c) {
      this.lookYaw = clamp(this.lookYaw - input.lookX * k, -Math.PI, Math.PI);
      this.lookPitch = clamp(this.lookPitch + input.lookY * k * 0.7, -0.35, 0.9);
      if (input.idleLook > 1.1) {
        this.lookYaw = damp(this.lookYaw, 0, 3.4, dt);
        this.lookPitch = damp(this.lookPitch, 0, 3, dt);
      }
      const slide = c.speed > 6 && c.f > 0 ? wrapAngle(Math.atan2(c.vx, c.vz) - c.h) * 0.45 : 0;
      this.yaw = dampAngle(this.yaw, c.h + slide, 5.2, dt);
      const big3 = c.spec.L > 7;
      const d = (Math.max(3.4, c.spec.L) * 0.72 + 3.2 + c.speed * 0.028) * this.zoom + (big3 ? 4 : 0);
      const y = this.yaw + this.lookYaw;
      const pt = 0.2 + this.lookPitch;
      const h = c.spec.id === 'bus' || c.spec.id === 'van' ? 2.2 : c.spec.W < 1.4 ? 1.35 : 1.05;
      tmp.set(c.x, c.y + h, c.z);
      this.place3(tmp, y, pt, d, dt, 16);
      cam.lookAt(c.x + Math.sin(y) * 3, c.y + h + 0.35, c.z + Math.cos(y) * 3);
      fov = 60 + Math.min(20, c.speed * 0.34) + (c.boost ? 19 : 0);
    } else {
      const p = this.p;
      this.yaw -= input.lookX * k;
      this.pitch = clamp(this.pitch + input.lookY * k * 0.8, -0.35, 1.1);
      const v = Math.hypot(p.vx, p.vz);
      if (input.idleLook > 1.2 && v > 1) {
        const off = wrapAngle(p.h - this.yaw);
        if (Math.abs(off) < 2.3) this.yaw += off * (1 - Math.exp(-1.3 * dt));
      }
      tmp.set(p.x, p.y + 1.5, p.z);
      this.place3(tmp, this.yaw, this.pitch, 4.2 * this.zoom, dt, 20);
      cam.lookAt(tmp.x + Math.sin(this.yaw) * 0.4, tmp.y + 0.08, tmp.z + Math.cos(this.yaw) * 0.4);
    }
    input.lookX = input.lookY = 0;
    if (cam.aspect < 1) fov += 12;
    if (this.shake > 0.002) {
      this.shake *= Math.exp(-5.5 * dt);
      if (uiNow().settings.shake) {
        const a = this.shake * 0.32;
        cam.position.x += (Math.random() - 0.5) * a;
        cam.position.y += (Math.random() - 0.5) * a;
        cam.rotation.z += (Math.random() - 0.5) * a * 0.12;
      }
    }
    const f = damp(cam.fov, fov, 5, dt);
    if (Math.abs(f - cam.fov) > 0.01) {
      cam.fov = f;
      cam.updateProjectionMatrix();
    }
    cam.getWorldDirection(tmp);
    const l = Math.hypot(tmp.x, tmp.z) || 1;
    this.fwd.x = tmp.x / l;
    this.fwd.z = tmp.z / l;
  }

  /** Swings the camera behind a point and pulls it in when a wall is in the way. */
  private place3(at: THREE.Vector3, yaw: number, pitch: number, d: number, dt: number, stiff: number) {
    const cp = Math.cos(pitch);
    const dx = -Math.sin(yaw) * cp;
    const dz = -Math.cos(yaw) * cp;
    const dy = Math.sin(pitch);
    let ok = d;
    for (let i = 1; i <= 7; i++) {
      const t = (i / 7) * d;
      const x = at.x + dx * t;
      const z = at.z + dz * t;
      const y = at.y + dy * t;
      if (solids.near(x, z, 0.4, buf).some((b) => !b.round && b.h > y && b.b < y && x > b.x0 - 0.35 && x < b.x1 + 0.35 && z > b.z0 - 0.35 && z < b.z1 + 0.35)) {
        ok = Math.max(1.3, t - d / 7);
        break;
      }
    }
    const gy = groundY(at.x + dx * ok, at.z + dz * ok);
    const want = V(at.x + dx * ok, Math.max(at.y + dy * ok, Math.max(gy, WATER_Y) + 0.5), at.z + dz * ok);
    if (this.camPos.y < -900) this.camPos.copy(want);
    else {
      const m = 1 - Math.exp(-stiff * dt);
      this.camPos.lerp(want, m);
    }
    this.cam.position.copy(this.camPos);
  }

  /* ---------- drawing ---------- */

  private driveFx(dt: number, free: Car[]) {
    const fx = this.fx;
    this.exhaust -= dt;
    const tick = this.exhaust <= 0;
    if (tick) this.exhaust = 0.045;
    for (const c of free) {
      if (dist(c.x, c.z, this.at.x, this.at.z) > 90) continue;
      const s = Math.sin(c.h);
      const k = Math.cos(c.h);
      const q = c.spec;
      const id = free.indexOf(c);
      const road = onRoad(c.x, c.z);
      const sandy = c.z > BEACH_Z;
      for (const [w, side] of [[0, -1], [1, 1]] as const) {
        const x = c.x + s * q.ax[0] + k * side * q.W * 0.42;
        const z = c.z + k * q.ax[0] - s * side * q.W * 0.42;
        const key = `${id}${w}`;
        if (c.grounded && c.skid > 0.35 && (road || c.z < SOUTH)) fx.skid(key, x, c.y + 0.03, z, c.h, 0.12, Math.min(0.62, c.skid * 0.7));
        else fx.liftSkid(key);
        if (tick && c.grounded && c.skid > 0.45) fx.puff({ x, y: c.y + 0.2, z, vx: c.vx * 0.2 + (Math.random() - 0.5), vz: c.vz * 0.2 + (Math.random() - 0.5), vy: 0.7, life: 0.85, size: 0.55, grow: 2.8, color: sandy ? '#d8c08e' : '#d9d7d4', a: 0.16 + c.skid * 0.16 });
        else if (tick && c.grounded && !road && c.speed > 7 && c.z > BEACH_Z) fx.puff({ x, y: c.y + 0.15, z, vy: 0.8, life: 0.6, size: 0.4, grow: 1.8, color: '#dcc596', a: 0.2 });
        if (c.boost) fx.puff({ x: c.x - s * q.L * 0.52 + k * side * 0.42, y: c.y + 0.32, z: c.z - k * q.L * 0.52 - s * side * 0.42, vx: c.vx * 0.72, vz: c.vz * 0.72, life: 0.16, size: 0.42, grow: -1.4, color: Math.random() < 0.5 ? '#5ac8ff' : '#ffb45a', a: 0.9, add: true });
      }
      const hurt = c.hp / q.hp;
      if (tick && hurt < 0.42 && Math.random() < 1.1 - hurt * 1.6) fx.puff({ x: c.x + s * q.L * 0.34, y: c.y + 0.95, z: c.z + k * q.L * 0.34, vx: c.vx * 0.3, vz: c.vz * 0.3, vy: 1.5, life: 1.3, size: 0.45, grow: 1.7, color: hurt < 0.18 ? '#26262a' : '#a9a9ad', a: 0.4 });
    }
    for (let i = this.jets.length - 1; i >= 0; i--) {
      const j = this.jets[i];
      j.t -= dt;
      if (j.t <= 0) this.jets.splice(i, 1);
      else if (tick) for (let n = 0; n < 3; n++) fx.puff({ x: j.x, y: 0.4, z: j.z, vx: (Math.random() - 0.5) * 2.2, vz: (Math.random() - 0.5) * 2.2, vy: 8 + Math.random() * 3, life: 1.2, size: 0.3, grow: 0.7, color: '#dff3f8', a: 0.5, grav: 13 });
    }
  }

  private marks(): Mark[] {
    const out: Mark[] = [];
    const m = this.missions;
    const s = m.step;
    if (s) {
      if (s.marks) out.push(...s.marks());
      else {
        const t = s.to?.();
        if (t) out.push({ x: t.x, z: t.z, r: s.r ?? 5.5, color: m.active?.color ?? '#ffd21f', beam: true });
      }
      return out;
    }
    const near = (p: Pt) => dist(p.x, p.z, this.at.x, this.at.z) < 170;
    for (const [id] of SHOP_BLIPS) if (near(PLACES[id])) out.push({ x: PLACES[id].x, z: PLACES[id].z, r: 3, color: '#4fd68a', h: 1.1 });
    if (this.law.stars) for (const h of HIDEOUTS) if (near(PLACES[h])) out.push({ x: PLACES[h].x, z: PLACES[h].z, r: 4, color: '#3fd07a', beam: true });
    for (const b of Object.keys(BIZ) as BizId[]) if (near(PLACES[BIZ[b].at])) out.push({ x: PLACES[BIZ[b].at].x, z: PLACES[BIZ[b].at].z, r: 3, color: this.save.biz.includes(b) ? '#4fd68a' : '#e9e4d2', h: 1.1 });
    const g = this.waypoint ?? this.goalPoint();
    if (g) out.push({ x: g.x, z: g.z, r: 3.6, color: '#ffd21f', beam: true });
    return out;
  }

  /** How somebody holds themselves, given who they are and what is being said. */
  private stance(n: Npc, on: boolean, me: boolean, glow: boolean): Pose {
    const bold = isPerson(n.id) && (PEOPLE[n.id].tier > 1 || this.save.people[n.id].conf > 38 || this.save.people[n.id].glow.outfit > 1);
    if (glow) return bold ? 'hip' : 'move';
    if (!on) return n.pose === 'shy' && bold ? 'hip' : n.pose;
    if (me) {
      const m = this.lineMood;
      if (m === 'flirt' && CAST[n.id].fem) return 'hip';
      if (m === 'proud') return 'proud';
      if (m === 'cold') return 'cross';
      if (m === 'sad' && CAST[n.id].fem) return 'shy';
      return 'talk';
    }
    if (n.y > 5) return n.id === 'bunty' ? 'bhangra' : 'move';
    return n.pose === 'phone' || n.pose === 'rail' ? 'move' : n.pose === 'shy' && bold ? 'hip' : n.pose;
  }
  npcAt(id: SpeakerId) {
    return this.npcs.find((n) => n.id === id)!;
  }

  /** A small portrait taken from the real model, so it always shows what they look like today. */
  mug(id: SpeakerId): string {
    const key = id === 'veer' ? `veer${this.save.outfit}${this.save.cut}` : id;
    const hit = this.mugs.get(key);
    if (hit) return hit;
    const [w, h] = [208, 248];
    try {
      return this.sit(id, key, w, h);
    } catch {
      // some phones cannot read pictures back; a plain card still works
      return PORTRAIT[id] ?? PORTRAIT.veer;
    }
  }
  private sit(id: SpeakerId, key: string, w: number, h: number): string {
    const man = new Human(id === 'veer' ? veerLook(this.save.outfit, this.save.cut, false) : this.lookOf(id));
    const sc = new THREE.Scene();
    sc.background = new THREE.Color(CAST[id].color).multiplyScalar(0.5);
    const sun = new THREE.DirectionalLight('#fff0dc', 2.6);
    sun.position.set(1.4, 1.6, 2.4);
    const rim = new THREE.DirectionalLight(CAST[id].color, 3);
    rim.position.set(-2, 1.4, -1.6);
    sc.add(sun, rim, new THREE.HemisphereLight('#ffffff', '#8a7a6a', 1.3), man.root);
    man.mood = 'smile';
    man.root.rotation.y = 0.28;
    const cam = new THREE.PerspectiveCamera(17, w / h, 0.05, 20);
    cam.position.set(0, 1.5, 2);
    man.gaze = cam.position;
    for (let i = 0; i < 26; i++) (man.pose(0.05, 'move', 0, i * 0.05), man.face(0.05, false));
    const e = man.headAt();
    cam.position.set(0.05, e.y + 0.02, e.z + 1.62);
    cam.lookAt(e.x, e.y - 0.055, e.z);
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    this.renderer.setRenderTarget(rt);
    this.renderer.render(sc, cam);
    const px = new Uint16Array(w * h * 4);
    this.renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
    this.renderer.setRenderTarget(null);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const im = g.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        for (let k = 0; k < 4; k++) {
          const v = THREE.DataUtils.fromHalfFloat(px[((h - 1 - y) * w + x) * 4 + k]) * 0.75;
          im.data[(y * w + x) * 4 + k] = k === 3 ? 255 : 255 * Math.pow(clamp((v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14), 0, 1), 1 / 2.2);
        }
    g.putImageData(im, 0, 0);
    man.dispose();
    rt.dispose();
    const url = c.toDataURL('image/jpeg', 0.88);
    this.mugs.set(key, url);
    return url;
  }

  private dressScene(dt: number, scr: string) {
    const S = this.save;
    const title = scr === 'title' || scr === 'graphics';
    const x = title ? this.cam.position.x : this.at.x;
    const z = title ? this.cam.position.z : this.at.z;
    const hour = title ? 17.55 : this.save.hour;
    const cam = this.cam.position;
    U.uTime.value = this.time;
    const focus = title ? this.cam.getWorldDirection(tmp).multiplyScalar(70).add(cam) : tmp.set(x, 0, z);
    this.sky.update(hour, focus.x, focus.z, !this.composer, this.renderer.toneMappingExposure);
    this.city.setNight(this.sky.night);
    this.city.spinWheel(this.time);
    this.city.props.update(dt);
    this.propT -= dt;
    if (this.propT <= 0 || this.propAt.distanceToSquared(cam) > 400) {
      this.propT = 1;
      this.propAt.copy(cam);
      this.city.props.refresh(cam.x, cam.z, this.propScale);
    }

    // people
    this.crowd.far = scr === 'talk' || scr === 'shop' ? 36 : 105;
    const shopId = scr === 'shop' ? uiNow().shop?.id : null;
    const talking = scr === 'talk' || shopId === 'threads' || scr === 'ending';
    const H = this.hero;
    const r = H.root;
    const riding = !!this.car && this.car === this.own && this.car.id === 'rani' && !this.car.hidden && !(talking && this.talkAt);
    r.visible = !title && shopId !== 'glow' && (!this.car || riding || (talking && !!this.talkAt));
    if (this.speakT > 0) this.speakT -= this.real;
    const amp = loudness();
    const says = scr === 'talk' && this.speakT > 0 ? (uiNow().talk?.who ?? null) : null;
    H.amp = says === 'veer' ? amp : 0;
    if (scr === 'talk') H.mood = says === 'veer' ? this.lineMood : 'calm';
    else if (shopId === 'threads') H.mood = 'smile';
    else if (this.body === 'ok' && H.mood !== 'calm') H.mood = 'calm';
    if (this.body === 'doll') H.gaze = null;
    else if (riding) {
      const c = this.car!;
      r.rotation.set(c.gp + c.bp, c.h, c.br, 'YXZ');
      r.position.set(c.x, c.y, c.z).add(tmp.set(0, 0.56 - H.rig.H, 0.02).applyEuler(r.rotation));
      H.gaze = null;
      H.pose(dt, 'sit', 0, this.time, -c.steer * 0.8);
    } else if (r.visible) {
      const t = talking ? this.talkAt : null;
      const p = this.p;
      if (t) {
        r.position.set(t.x, p.y > 5 ? p.y : groundY(t.x, t.z), t.z);
        r.rotation.set(0, t.h, 0);
        H.gaze = shopId ? this.cam.position : scr === 'talk' ? this.headOf(says && says !== 'veer' ? says : (this.dlg?.who ?? 'bunty')) : null;
        H.pose(dt, scr === 'talk' && uiNow().talk?.far ? 'phone' : says === 'veer' ? 'talk' : 'move', 0, this.time);
      } else {
        r.position.set(p.x, p.y, p.z);
        r.rotation.set(0, p.h, 0);
        H.gaze = null;
        const foe = this.fighters.some((f) => !f.out && dist(f.x, f.z, p.x, p.z) < 6);
        const v = Math.hypot(p.vx, p.vz);
        H.pose(dt, this.body === 'rise' ? 'getup' : !p.ground ? 'air' : input.block() || (foe && v < 4.5) ? 'guard' : 'move', v, this.time);
      }
    }
    H.face(dt, says === 'veer');
    const lit = scr === 'talk' || shopId === 'threads' || shopId === 'glow';
    this.key.intensity = damp(this.key.intensity, lit ? 0.75 + this.sky.night * 1.5 : 0, 6, dt);
    this.key.position.copy(this.cam.position).add(tmp.set(0, 0.35, 0));
    const heads: { x: number; y: number; z: number; color: string }[] = [];
    const eyes = this.car ? null : H.headAt();
    let built = false;
    for (const n of this.npcs) {
      const d = dist(n.x, n.z, x, z);
      const on = this.onStage.has(n.id);
      const show = !n.hidden && d < 90 && !title && this.shown(n) && (scr !== 'talk' || on || d > 7) && !(shopId === 'threads' && n.id === 'meher');
      if (!show) {
        if (n.human) {
          n.human.root.visible = false;
          if (d > 170 && !on) this.forget(n);
        }
        continue;
      }
      if (!n.human) {
        if (built) continue; // one body per frame keeps the ride smooth
        built = true;
        this.wake(n);
      }
      const h = n.human!;
      h.root.visible = true;
      h.root.position.set(n.x, n.y, n.z);
      h.root.rotation.y = n.h;
      const me = says === n.id;
      h.amp = me ? amp : 0;
      const pal = isPerson(n.id) ? S.people[n.id] : null;
      h.mood = shopId === 'glow' ? 'smile' : scr === 'talk' ? (me ? this.lineMood : pal && pal.p > 30 ? 'smile' : 'calm') : pal && pal.p > 30 && d < 7 ? 'smile' : 'calm';
      h.gaze = shopId === 'glow' ? this.cam.position : scr === 'talk' && on ? (me ? this.headOf('veer') : this.headOf(says ?? 'veer')) : d < 6 ? eyes : null;
      if (d < 45 || Math.floor(this.time * 60) % 2) h.pose(dt, this.stance(n, scr === 'talk' && on, me, shopId === 'glow'), 0, this.time);
      if (d < 30) h.face(dt, me);
      const pend = this.pending();
      if (!talking && !this.missions.active) {
        if (pend && this.chap(pend).who === n.id && this.chap(pend).at === n.at) heads.push({ x: n.x, y: n.y + 2.05, z: n.z, color: '#ffd21f' });
        else if (isPerson(n.id) && S.people[n.id].met && this.nextEpisode(n.id)?.ok) heads.push({ x: n.x, y: n.y + 2.05, z: n.z, color: CAST[n.id].color });
      }
    }
    this.fare?.face(dt, false);
    this.fare?.pose(dt, 'wave', 0, this.time);

    // cars
    const all = [...this.free(), ...this.traffic.cars()];
    if (this.preview) all.push(this.preview);
    this.pool.sync(all, this.sky.night);

    // effects
    const play = scr === 'play' || scr === 'talk';
    const s = this.renderer.domElement.height / (2 * Math.tan((this.cam.fov * Math.PI) / 360));
    this.fx.setMarks(play && !talking ? this.marks() : []);
    this.fx.setHeads(heads, this.time);
    this.fx.setRoute(play && !talking && this.car && !this.lock ? this.path : null, x, z, this.time);
    this.fx.setPickups(title ? [] : this.stacks, title ? [] : this.coins, this.time, x, z);
    this.fx.update(scr === 'play' || scr === 'talk' || title ? dt : 0, this.time, this.sky.night, s);

    if (scr === 'play') {
      this.hud(dt);
      this.audio();
    }
    const onRadio = this.car && !this.law.stars;
    const track: Track = title ? 'night' : this.law.stars ? 'chase' : onRadio ? (sound.station < 3 ? (`radio${sound.station + 1}` as Track) : 'none') : this.sky.night > 0.45 ? 'night' : 'walk';
    sound.play(track, scr === 'talk' || uiNow().caption ? 0.3 : scr === 'play' || title ? 1 : 0.5, dt);
    if (this.bloom && this.composer) {
      this.bloom.strength = 0.14 + this.sky.night * 0.42;
      this.bloom.threshold = lerp(1.05, 0.8, this.sky.night);
      this.composer.render(dt);
    } else this.renderer.render(this.scene, this.cam);
  }

  private audio() {
    const c = this.car;
    const i = input.drive();
    let siren = 0;
    for (const u of this.law.units) if (u.car.siren) siren = Math.max(siren, 1 - dist(u.car.x, u.car.z, this.at.x, this.at.z) / 85);
    sound.drive({
      on: !!c && !c.dead,
      speed: this.speed,
      top: this.topSpeed,
      load: c ? Math.max(c.thr, c.boost ? 1 : 0) : 0,
      skid: c?.skid ?? 0,
      pitch: c ? ({ muscle: 0.78, sport: 1.12, super: 1.28, van: 0.72, bus: 0.6, suv: 0.86, rani: 1.35, auto: 1.35 }[c.id as string] ?? 1) : 1,
      siren: Math.max(0, siren),
      horn: !!c && i.horn,
      sea: smooth(300, 440, this.at.z),
      t: this.time,
    });
  }
}

/** One game per page; React may mount twice but the city is only built once. */
export const game = new Game();
if (import.meta.env.DEV) (window as unknown as { __lr: unknown }).__lr = { game, useUI, input, PLACES };
if (import.meta.env.DEV) (window as unknown as { __snd: unknown }).__snd = sound;
