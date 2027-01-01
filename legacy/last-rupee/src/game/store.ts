import { create } from 'zustand';
import type { CarId } from './cars';
import type { BizId, Choice, Flags, GigId, GlowCat, PersonId, SpeakerId, UpId } from './story';

export interface Rapport {
  met: boolean;
  /** trust, 0 to 100 */
  p: number;
  /** episodes seen */
  ep: number;
  /** day of the last episode, so there is at most one a day */
  last: number;
  steady: boolean;
  /** spark, 0 to 100 */
  s: number;
  /** how brave she feels about being looked at */
  conf: number;
  /** last day you flirted */
  wink: number;
  glow: Record<GlowCat, number>;
  have: string[];
  /** what they remember about you, newest first */
  notes: { day: number; text: string; up: boolean }[];
}

export interface Stats {
  gigs: number;
  races: number;
  escapes: number;
  busts: number;
  crashes: number;
  earned: number;
  spent: number;
  km: number;
  best: number;
  minutes: number;
}

export interface Save {
  v: 4;
  cash: number;
  respect: number;
  /** never goes down; the city level is worked out from it */
  score: number;
  level: number;
  goals: Record<string, number>;
  done: string[];
  flags: Flags;
  people: Record<PersonId, Rapport>;
  cars: CarId[];
  car: CarId;
  paint: Record<string, string>;
  ups: Record<string, Partial<Record<UpId, number>>>;
  outfits: string[];
  outfit: string;
  cuts: string[];
  cut: string;
  biz: BizId[];
  lucky: number[];
  jumps: number[];
  favours: Record<string, number>;
  health: number;
  hour: number;
  day: number;
  x: number;
  z: number;
  /** when and where this was saved */
  label: string;
  stats: Stats;
  mark: { earned: number; minutes: number; gigs: number; crashes: number; respect: number; day: number };
}

export const freshSave = (): Save => {
  const r = (): Rapport => ({ met: false, p: 0, ep: 0, last: 0, steady: false, s: 0, conf: 0, wink: 0, glow: { outfit: 0, hair: 0, makeup: 0, ink: 0, pierce: 0 }, have: [], notes: [] });
  return {
    v: 4,
    cash: 1,
    respect: 0,
    score: 0,
    level: 1,
    goals: {},
    done: [],
    flags: {},
    people: { meher: r(), gauri: r(), ananya: r(), roxy: r(), tanya: r(), kiara: r() },
    cars: [],
    car: 'rani',
    paint: {},
    ups: {},
    outfits: ['worn'],
    outfit: 'worn',
    cuts: ['messy'],
    cut: 'messy',
    biz: [],
    lucky: [],
    jumps: [],
    favours: {},
    health: 100,
    hour: 8,
    day: 1,
    x: 0,
    z: 0,
    label: '',
    stats: { gigs: 0, races: 0, escapes: 0, busts: 0, crashes: 0, earned: 0, spent: 0, km: 0, best: 0, minutes: 0 },
    mark: { earned: 0, minutes: 0, gigs: 0, crashes: 0, respect: 0, day: 1 },
  };
};

const KEY = 'last-rupee-2';
export type Slot = 'auto' | '1' | '2' | '3';
export const SLOTS: Slot[] = ['auto', '1', '2', '3'];
export function loadSave(slot: Slot = 'auto'): Save | null {
  try {
    const s = JSON.parse(localStorage.getItem(`${KEY}-${slot}`) ?? 'null') as Save | null;
    return s && s.v === 4 ? { ...freshSave(), ...s } : null;
  } catch {
    return null;
  }
}
export function writeSave(s: Save, slot: Slot = 'auto') {
  try {
    localStorage.setItem(`${KEY}-${slot}`, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export type Quality = 'low' | 'medium' | 'high';
export interface Settings {
  volume: number;
  music: boolean;
  voices: boolean;
  /** false until the player has picked */
  chosen: boolean;
  quality: Quality;
  shake: boolean;
}
export function loadSettings(): Settings {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const base: Settings = {
    volume: 0.8,
    music: true,
    voices: true,
    chosen: false,
    quality: coarse ? (mem <= 4 ? 'low' : 'medium') : 'high',
    shake: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(KEY + '-settings') ?? '{}') };
  } catch {
    return base;
  }
}
export function writeSettings(s: Settings) {
  try {
    localStorage.setItem(KEY + '-settings', JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export type Screen = 'title' | 'graphics' | 'play' | 'talk' | 'shop' | 'phone' | 'map' | 'pause' | 'quit' | 'receipt' | 'ticket' | 'ending';
export type ShopId = 'threads' | 'garage' | 'dealer' | 'home' | 'biz' | 'glow';

export interface Toast {
  id: number;
  kind: 'cash' | 'good' | 'bad' | 'info';
  text: string;
}
export interface Prompt {
  act: 'interact' | 'vehicle';
  text: string;
}
export interface Task {
  title: string;
  text: string;
  count?: string;
  time?: number;
  meter?: { label: string; v: number };
  place?: string;
}
export interface GoalLine {
  id: string;
  text: string;
  done: boolean;
  count?: string;
}
export interface TalkState {
  who: SpeakerId;
  text: string;
  choices: Choice[] | null;
  /** speaking down the phone, not standing here */
  far: boolean;
  key: number;
}
export interface ReceiptState {
  level: number;
  title: string;
  lines: [string, string][];
  next: { level: number; title: string; note: string };
}
export interface TicketState {
  kind: 'busted' | 'wrecked' | 'soaked' | 'hurt';
  fine: number;
  lost: string | null;
}

export interface UI {
  screen: Screen;
  ready: boolean;
  touch: boolean;
  hasSave: boolean;
  settings: Settings;

  cash: number;
  respect: number;
  level: number;
  levelTitle: string;
  score: number;
  /** city level, from the score */
  heat: number;
  /** progress to the next city level, 0 to 1 */
  heatT: number;
  combo: number;
  goals: GoalLine[];

  inCar: boolean;
  carName: string;
  speed: number;
  nitro: number;
  /** 0 when no kit is fitted */
  kit: number;
  boosting: boolean;
  health: number;
  body: number;
  day: number;
  stars: number;
  hiding: number;
  bust: number;
  trick: { text: string; pts: number } | null;
  caption: { who: string; text: string; key: number } | null;
  task: Task | null;
  prompts: Prompt[];
  toasts: Toast[];
  big: { text: string; sub?: string; key: number } | null;
  area: { name: string; street: string; key: number } | null;
  station: string | null;
  tip: string | null;
  fade: boolean;
  hour: number;

  talk: TalkState | null;
  shop: { id: ShopId; biz?: BizId; who?: PersonId } | null;
  /** fists are up */
  fight: { left: number; hp: number } | null;
  receipt: ReceiptState | null;
  ticket: TicketState | null;
  lastGig: GigId | null;
  /** bumps on every autosave */
  saved: number;
  /** bumps whenever the save changes so panels re-read it */
  rev: number;
}

export const useUI = create<UI>(() => ({
  screen: 'title',
  ready: false,
  touch: matchMedia('(pointer: coarse)').matches,
  hasSave: SLOTS.some((q) => !!loadSave(q)),
  settings: loadSettings(),
  cash: 1,
  respect: 0,
  level: 1,
  levelTitle: '',
  score: 0,
  heat: 1,
  heatT: 0,
  combo: 0,
  goals: [],
  inCar: false,
  carName: '',
  speed: 0,
  nitro: 1,
  kit: 0,
  boosting: false,
  health: 1,
  body: 1,
  day: 1,
  stars: 0,
  hiding: 0,
  bust: 0,
  trick: null,
  caption: null,
  task: null,
  prompts: [],
  toasts: [],
  big: null,
  area: null,
  station: null,
  tip: null,
  fade: false,
  hour: 17,
  talk: null,
  shop: null,
  fight: null,
  receipt: null,
  ticket: null,
  lastGig: null,
  saved: 0,
  rev: 0,
}));

export const ui = useUI.setState;
export const uiNow = useUI.getState;

let tid = 0;
export function toast(text: string, kind: Toast['kind'] = 'info') {
  const id = ++tid;
  ui((s) => ({ toasts: [...s.toasts.slice(-3), { id, kind, text }] }));
  window.setTimeout(() => ui((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3200);
}
let bid = 0;
export function big(text: string, sub?: string, ms = 1900) {
  const key = ++bid;
  ui({ big: { text, sub, key } });
  window.setTimeout(() => ui((s) => (s.big?.key === key ? { big: null } : {})), ms);
}
