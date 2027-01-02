import { photoAt } from './portraits'
import { tender, affinity } from './wedding'
import { cityTraffic } from './traffic'
import { keepInside, fieldStart, fieldAct, fieldNext, fieldStatus } from './field'
import { reliefBus } from './relief'
import { enterBout, throwPunch, spar } from './fight'
import { trunkSet, deckRails, constrainBody, safeExit } from './roadside'
import { resolveLead, aftermath } from './night'
import { Car } from '../game/cars'
import { input } from '../game/input'
import { sound } from '../game/audio'
import { levelFor, keepBest, difficulty } from '../game/score'
import { dampAngle, clamp, wrapAngle, cash } from '../game/util'
import {
  dryLand,
  places as P,
  all,
  dir,
  shift,
  gap,
  mix,
  route,
  road,
  nearby,
  closest,
  nearest,
  lengthOf,
  race,
} from './world'
import { story, people, contacts, venues, date, gig, nameOf } from './campaign'
const rested = Symbol('rested')
const saveKey = 'mumbai-overdrive-night-service-'
export function load(slot = 'auto') {
  try {
    return JSON.parse(localStorage.getItem(saveKey + slot))
  } catch {
    return null
  }
}
function save(slot, obj) {
  try {
    localStorage.setItem(saveKey + slot, JSON.stringify(obj))
    return true
  } catch {
    return false
  }
}
export const settings = {
  volume: 0.68,
  music: true,
  voices: true,
  touch: 'auto',
  look: true,
  quality: 'Auto',
  sensitivity: 1,
  ...load('settings'),
}
if (settings.quality === 'Lite') settings.quality = 'Auto'
export const settingsWrite = () => {
  save('settings', settings)
  input.freeLook = settings.look
  sound.setVolume(settings.volume)
  sound.musicOn = settings.music
}
export const vehicleNames = {
  rani: 'Basanti',
  sport: 'Nitro',
  sedan: 'Regal',
  super: 'Falcon',
  suv: 'Monsoon',
  auto: 'City auto',
  taxi: 'Taxi',
  hatch: 'Compact',
  van: 'Van',
  bus: 'City bus',
  muscle: 'V8',
}
export function fresh() {
  return {
    cash: 1,
    score: 0,
    rep: 0,
    hp: 100,
    condition: {},
    day: 1,
    hour: 2.1,
    done: [],
    met: [],
    flags: [],
    xp: {},
    styles: {},
    dates: {},
    partner: null,
    owned: ['home'],
    car: 'rani',
    cars: ['rani'],
    gear: [],
    outfit: 'worn',
    closet: ['worn'],
    distance: 0,
    gigs: 0,
    fines: 0,
    record: 0,
    visits: ['sea'],
    earnings: 0,
  }
}
const clone = (o) => JSON.parse(JSON.stringify(o))
const pos = (p) => ({ x: p.x, z: p.z, h: p.h })
export class Engine {
  constructor() {
    this.s = fresh()
    this.panel = 'title'
    this.time = 0
    this.touch = false
    this.listeners = new Set()
    this.man = { x: 0, z: 0, h: 0, speed: 0 }
    this.car = new Car('rani', '#ffb116')
    this.path = []
    this.traffic = []
    this.cops = []
    this.walkers = []
    this.cones = []
    this.peers = []
    this.reset()
    this.view = ''
    this.toast = ''
    this.zoom = 1
  }
  reset() {
    this.conferenceConfirmed = false
    this.portrait = null
    this.retryPoint = null
    this.checkpoint = null
    this.borrowed = false
    this.populationTime = this.contactUntil = 0
    this.zoom = 1
    this.camD = null
    this.pedSerial = 0
    this.punchAt = 0
    this.flash = this.savedFor = this.damageWait = 0
    this.saveLabel = ''
    this.practice = false
    this.bus = null
    this.task = null
    this.pin = null
    this.dialog = null
    this.fight = null
    this.field = null
    this.traffic = []
    this.cops = []
    this.walkers = []
    this.heat = 0
    this.pending = 0
    this.cool = 0
    this.arrest = 0
    this.guest = null
    this.companion = null
    this.board = 0
    this.stun = 0
    this.cruise = false
    this.boost = 1
    this.timer = 0
    this.combo = 0
    this.chain = 0
    this.splash = 0
    this.peek = 0
    this.tickGps = 0
    this.gps = null
    this.net = null
    this.peers = []
    this.multi = null
    this.selected = null
    this.strike = 0
    this.cones = []
    this.jumping = 0
    this.toasting = 0
    this.lastAuto = 0
    this.introTip = 0
  }
  get p() {
    return this.inCar ? this.car : this.man
  }
  get lvl() {
    return levelFor(this.s.score)
  }
  get diff() {
    return difficulty(this.lvl)
  }
  get canBoost() {
    return (
      this.car.id === 'sport' ||
      this.car.id === 'super' ||
      (this.car.id === 'rani' && this.s.gear.includes('nitro'))
    )
  }
  get step() {
    return this.task?.steps[this.index]
  }
  get target() {
    if (this.field) return this.field.at
    return this.multi && !this.multi.roam
      ? P[race[this.multi.idx]]
      : this.pin || (this.step ? P[this.step.p] : null)
  }
  get available() {
    return story.filter(
      (m) =>
        !this.s.done.includes(m.id) &&
        this.s.rep >= (m.respect || 0) &&
        m.need.every((k) => this.s.done.includes(k)),
    )
  }
  get near() {
    const n = closest(this.p)
    return gap(n, this.p) < 14 ? n : null
  }
  get here() {
    if (this.field) return fieldStatus(this).ready
    return (
      this.target &&
      gap(this.p, this.target) <
        (this.task?.race || this.multi ? 18 : !this.inCar && this.step?.walk ? 17 : 14)
    )
  }
  get touched() {
    return settings.touch === 'on' || (settings.touch === 'auto' && this.touch)
  }
  get playing() {
    return this.panel === 'play'
  }
  get selectedMission() {
    return this.available.find((m) => m.from === this.near?.id)
  }
  notify() {
    for (const f of this.listeners) f()
  }
  msg(s, t = 3) {
    this.toast = s
    this.toasting = t
    this.notify()
  }
  show(panel) {
    this.panel = panel
    input.reset()
    input.drain()
    input.live = this.playing
    if (!input.live) {
      document.exitPointerLock?.()
      sound.quiet()
    }
    this.notify()
  }
  back() {
    if (this.panel === 'title') return
    if (this.panel === 'fail' || this.panel === 'decision') return
    if (this.panel === 'dialog') return this.next()
    this.show('play')
  }
  begin(slot, free = false) {
    this.reset()
    const old = slot && load(slot)
    this.s = old?.s || fresh()
    for (const state of [this.s, old?.checkpoint?.s]) {
      if (!state) continue
      state.hp ??= 100
      state.condition ??= {}
    }
    if (old && old.roads !== 4) {
      // A previous release used different junctions. Preserve progression
      // and move any orphaned positions onto a driveable street.
      if (old.p && !old.field) old.p = { ...pos(road(old.p).pt), h: old.p.h }
      if (old.parked && !old.field) old.parked = { ...pos(road(old.parked).pt), h: old.parked.h }
      if (old.custom) old.custom = pos(road(old.custom).pt)
      if (old.checkpoint && old.task && P[old.task.from]) old.checkpoint.p = pos(P[old.task.from])
    }
    this.s.met ??= contacts.filter((k) => this.s.xp[k] > 0 || this.s.dates[k] > 0 || old?.task?.who === k)
    if (old?.checkpoint?.s) old.checkpoint.s.met ??= [...this.s.met]
    this.search = null
    if (!old && !free) {
      this.carAt(P[story[0].from], 'rani', P[story[0].steps[0].p])
      this.introTip = 12
      this.start(story[0], true)
      return
    }
    const p = old?.p || P.sea
    if (old?.task && !old.task.job && !old.task.date) {
      const updated = story.find((m) => m.id === old.task.id)
      if (updated && updated.steps.length === old.task.steps.length) old.task = resolveLead(updated, this.s)
    }
    this.carAt(
      old?.parked || p,
      old?.vehicle?.id || (old?.task?.loan ? 'sport' : old?.task?.auto ? 'rani' : this.s.car),
      P.span,
    )
    if (old?.vehicle) {
      this.borrowed = old.vehicle.borrowed
      this.car.color.set(old.vehicle.paint)
      this.retryPoint = old.retryPoint || null
    }
    if (old?.p?.h != null) this.yaw = this.car.h = old.p.h
    if (old?.parked) {
      this.inCar = false
      this.car.h = old.parked.h
      this.man = { ...old.p, speed: 0 }
    }
    if (old?.task) {
      this.task = old.task
      this.index = old.index
      this.checkpoint = old.checkpoint
      this.startStep(old)
      if (old.field) {
        this.field = old.field
        fieldNext(this)
      }
      if (!this.retryPoint) this.recordStep()
    } else {
      this.pin = old?.pin ? P[old.pin] : old?.custom ? { ...old.custom, name: 'Dropped pin' } : null
      this.selected = old?.selected || null
      this.guest = this.companion = old?.companion || null
      this.repath()
    }
    this.show('play')
    this.msg(free ? 'Free roam   ·   Open the map to pick a mission.' : 'Welcome back to Mumbai.')
  }
  carAt(p, id, to) {
    this.borrowed = false
    this.populationTime = this.contactUntil = 0
    this.camD = null
    const r = route(p, to || P.tea)
    this.yaw = r.length > 1 ? dir(p, r[gap(p, r[0]) < 3 ? 1 : 0]) : dir(p, nearest(p).links[0].v)
    this.road = road(p)
    this.pitch = 0
    this.car = new Car(
      id,
      id === 'rani' ? '#fab11f' : id === 'sport' ? '#e53528' : id === 'super' ? '#32b6c6' : '#346179',
    ).put(p.x, p.z, this.yaw)
    this.car.role = 'player'
    this.inCar = true
    this.traffic = []
    this.walkers = []
    this.cruise = false
    this.boost = 1
    this.cones = []
    this.splash = 0
    this.car.tune.acc = this.s.gear.includes('engine') ? 1.28 : 1
    this.car.tune.top = this.s.gear.includes('engine') ? 1.19 : 1
    this.car.tune.grip = this.s.gear.includes('tires') ? 1.28 : 1
  }
  save(slot = 'auto', source) {
    if (slot !== 'auto' && source !== rested) return false
    if (this.practice || this.multi || this.net || this.panel === 'title') return false
    if (
      slot !== 'auto' &&
      (!this.near ||
        !this.s.owned.includes(this.near.id) ||
        this.near.kind !== 'Home' ||
        this.task ||
        this.heat)
    )
      return false
    const ok = save(slot, {
      roads: 4,
      vehicle: this.vehicleInfo(),
      retryPoint: this.task ? this.retryPoint : null,
      s: this.s,
      p: pos(this.p),
      parked: !this.inCar && !this.fight ? pos(this.car) : null,
      writtenAt: Date.now(),
      field: this.field,
      task: this.task,
      index: this.index,
      checkpoint: this.checkpoint,
      pin: this.pin?.id,
      custom: this.pin && !this.pin.id ? pos(this.pin) : null,
      selected: this.selected,
      companion: this.companion,
      guest: this.guest,
      timer: this.timer,
      heat: this.heat,
      stunt: this.stunt,
      shield: this.shield,
      label: this.task?.title || closest(this.p).name,
    })
    if (ok) {
      this.saveLabel = slot === 'auto' ? 'Autosaved' : 'Slot ' + slot + ' saved'
      this.savedFor = 3.4
      this.lastAuto = 0
    } else this.saveLabel = ''
    if (!ok) this.msg('Storage is unavailable. Keep this tab open.')
    return ok
  }
  sleep(slot) {
    if (!['1', '2', '3'].includes(slot) || this.practice || this.multi || this.net) return
    if (
      !this.near ||
      !this.s.owned.includes(this.near.id) ||
      this.near.kind !== 'Home' ||
      this.task ||
      this.heat
    )
      return this.msg('Finish your run and lose any wanted stars first.')
    this.pass(6)
    this.s.hp = 100
    this.s.condition[this.car.id] = Math.min(100, this.condition + 20)
    this.show('play')
    this.save('auto')
    if (this.save(slot, rested)) this.msg('Rested • Full health • Slot ' + slot)
  }
  pass(hours) {
    this.s.hour += hours
    while (this.s.hour >= 24) {
      this.s.day++
      this.s.hour -= 24
      const rent = this.s.owned.reduce((a, k) => a + (Number(venues[k]?.[2]) || 0), 0)
      if (rent) {
        this.s.cash += rent
        this.s.earnings += rent
        this.msg('Business income   +' + cash(rent))
      }
    }
  }
  add(n) {
    if (this.multi) return
    const l = this.lvl
    this.s.score += Math.round(n)
    keepBest(this.s.score)
    if (l < this.lvl) {
      sound.level()
      this.msg('Level ' + this.lvl + '   ·   Faster rivals, higher pay')
    }
  }
  navigate(p) {
    if (this.field) {
      this.show('play')
      return this.msg('Finish the work on foot first.')
    }
    if (!p || this.selected?.from !== p.id) this.selected = null
    this.pin = p
    this.cruise = false
    this.repath()
    this.show('play')
    if (p)
      this.msg(
        this.selected?.auto
          ? 'Basanti required · supplied at the start'
          : this.selected?.loan
            ? 'Roxy will lend you Nitro'
            : 'GPS   ·   ' + (p.name || 'Custom pin'),
      )
  }
  repath() {
    this.gps = this.target
    this.path = this.field ? [this.gps] : this.gps ? route(this.p, this.gps) : []
    this.tickGps = 0.19
    this.routeD = this.path.length ? gap(this.p, this.path[0]) + lengthOf(this.path) : 0
  }
  say(who, text, after, caption = '', other) {
    if ((contacts.includes(who) || who === 'sunita') && !this.s.met.includes(who)) this.s.met.push(who)
    this.dialog = { who, text, after, caption, other }
    this.show('dialog')
  }
  conversation(m, after) {
    const script = m.scene ? [...m.scene, ...(m.exchange || [])] : [[m.who, m.pitch]]
    let index = 0
    const speak = () => {
      if (index === script.length) return after()
      const [who, text] = script[index++]
      this.say(who, text, speak, m.title)
      Object.assign(this.dialog, {
        set: m.set,
        partner: m.who,
        remaining: script.length - index,
        sequence: index,
        count: script.length,
        chapter: m.chapter,
      })
    }
    speak()
  }
  skipScene() {
    if (this.panel !== 'dialog') return
    for (let n = 0; n < 20 && this.dialog; n++) this.next()
  }
  next() {
    const d = this.dialog
    this.dialog = null
    this.show('play')
    d?.after?.()
  }
  start(m, here = false) {
    if (this.task || this.heat || this.multi) return this.msg('Finish your active run first.')
    if (this.s.rep < (m.respect || 0)) return this.msg('Earn ' + m.respect + ' rep to start this mission.')
    if (!here && gap(P[m.from], this.p) > 15) {
      this.selected = m
      this.navigate(P[m.from])
      return
    }
    if (this.s.done.includes(m.id)) return
    if (m.date && m.date !== (this.s.dates[m.who] || 0) + 1) return this.msg('Open Crew for the next outing.')
    if (m.date && affinity(this.s, m.who)) return this.msg(affinity(this.s, m.who), 5)
    if (m.id === 'invitation' && !here && !this.conferenceConfirmed) {
      this.selected = m
      this.show('conference')
      return
    }
    this.conferenceConfirmed = false
    this.selected = null
    this.task = resolveLead(m, this.s)
    if (m.job) this.task = { ...this.task, night: this.nightShift }
    this.pin = null
    this.index = 0
    this.guest = null
    this.companion = null
    this.board = 0
    this.cruise = false
    this.stunt = 0
    this.shield = 0
    this.checkpoint = { p: pos(P[m.from]), s: clone(this.s) }
    this.launch()
  }
  confirmInvitation() {
    if (this.panel !== 'conference' || this.selected?.id !== 'invitation') return
    this.conferenceConfirmed = true
    this.start(this.selected)
  }
  launch() {
    const m = this.task
    if (m.id === 'invitation' && this.s.day <= 30)
      this.pass(Math.max(0, (30 - this.s.day) * 24 + 18 - this.s.hour))
    this.carAt(this.checkpoint.p, m.loan ? 'sport' : m.auto ? 'rani' : this.s.car, P[this.step.p])
    this.show('play')
    const next = () => {
      this.startStep()
      this.save()
    }
    if (m.id === 'rain' || this.retrying) {
      this.retrying = false
      next()
    } else this.conversation(m, next)
  }
  startStep(old) {
    const st = this.step
    if (this.task.id === 'rain' && !this.bus) {
      this.bus = reliefBus()
      this.bus.update(this.car)
    }
    this.pin = null
    this.repath()
    this.fight = null
    this.field = null
    this.traffic = this.traffic.filter((t) => !t.rival)
    this.timer =
      old?.timer ??
      (st.race
        ? Math.max(25, 14 + this.routeD / (this.task.loan ? 12 : 9)) * this.diff.clock
        : st.stunts
          ? 80 * this.diff.clock
          : 0)
    if (st.stunts) {
      this.stunt = old?.stunt || 0
      this.stuntGoal = Math.round((this.s.dates.ananya >= 3 ? 500 : 600) * this.diff.stunts)
      this.cones = nearby(this.p, 175, 'edges')
        .filter((e) => e.d > 13)
        .map((e) => ({ ...shift(e.mid, e.h, 0, 1.6), on: true }))
    }
    if (old ? old.heat : st.heat) this.wanted(old?.heat || st.heat)
    if (st.board || old?.guest) {
      this.guest = old?.guest || this.task.who
      this.board = old?.guest ? 0 : 2.4
      if (this.board) {
        this.car.put(this.p.x, this.p.z, this.car.h)
        this.inCar = true
        this.cruise = false
      }
    }
    if (st.race && this.path.length > 1) {
      const path = [pos(this.p), ...this.path],
        op = new Car('muscle', '#a947c5').put(this.p.x, this.p.z, this.car.h)
      Object.assign(op, shift(this.p, this.car.h, 0, 3.1))
      this.traffic.push({ rival: true, path, car: op, pace: this.routeD / Math.max(1, this.timer - 1), n: 1 })
    }
    this.show('play')
    if (!old) this.recordStep()
    if (st.choices && !st.walk && this.here && !this.board) this.msg('Stop here · choose what to do next', 3)
  }
  vehicleInfo() {
    return { id: this.car.id, paint: '#' + this.car.color.getHexString(), borrowed: this.borrowed }
  }
  // Immutable step snapshots stay separate from periodic and safehouse saves.
  recordStep() {
    if (!this.task || this.multi) return
    this.retryPoint = clone({
      s: this.s,
      index: this.index,
      vehicle: this.vehicleInfo(),
      p: pos(this.p),
      parked: this.inCar ? null : pos(this.car),
      guest: this.guest,
      field: this.field,
      timer: this.timer,
      shield: this.shield,
      heat: this.heat,
      stunt: this.stunt,
    })
  }
  retry() {
    const cp = this.retryPoint
    if (!this.task || !cp) return this.quitRun(true)
    const task = this.task
    this.clearRun()
    this.retryPoint = cp
    this.task = task
    this.s = clone(cp.s)
    // Avoid repeating a failure loop if the last stop was reached on fumes.
    this.s.hp = Math.max(60, this.s.hp)
    this.s.condition[cp.vehicle.id] = Math.max(55, this.s.condition[cp.vehicle.id] ?? 100)
    this.index = cp.index
    this.stun = this.damageWait = this.pending = this.strike = this.jumping = 0
    this.carAt(cp.parked || cp.p, cp.vehicle.id, P[this.step.p])
    this.car.color.set(cp.vehicle.paint)
    this.borrowed = cp.vehicle.borrowed
    if (cp.parked) {
      this.car.h = cp.parked.h
      this.inCar = false
      this.man = { ...cp.p, speed: 0 }
      this.yaw = this.man.h
    }
    this.guest = cp.guest
    this.shield = cp.shield
    this.startStep(cp)
    if (cp.field) {
      this.field = clone(cp.field)
      fieldNext(this)
    }
    this.save()
    this.msg('Checkpoint ' + (this.index + 1) + ' / ' + task.steps.length + '   ·   ' + this.step.t, 4)
  }
  get repairRate() {
    return this.s.flags.includes('fairpay') ? 4 : 6
  }
  fileBid() {
    if (this.multi || this.task || this.practice || !tender(this.s).can) return
    this.s.fleetDay = this.s.day
    this.s.cash -= 15000
    this.save()
    sound.cash()
    this.msg('Bid lodged · Salvi Motors · ₹15,000 deposit', 3)
    this.notify()
  }
  get nightShift() {
    return this.s.hour >= 22 || this.s.hour < 6
  }
  advance() {
    const t = this.task
    this.pin = null
    if (!t) return
    if (++this.index < t.steps.length) {
      this.startStep()
      this.save()
      sound.gate()
      if (this.step.p === t.steps[this.index - 1].p) this.msg('Next   ·   ' + this.step.t)
      else this.msg('Checkpoint   ·   ' + P[this.step.p].name)
    } else this.win()
  }
  choose(i) {
    if (!this.step?.choices) return
    const flag = this.step.choices[i]?.[1]
    if (!flag) return
    const s = this.s
    if (!s.flags.includes(flag)) {
      s.flags.push(flag)
      const who = flag === 'forgive' ? 'kiara' : this.task.who
      if (flag.startsWith('close-') || flag === 'forgive') s.xp[who] = Math.min(100, (s.xp[who] || 0) + 12)
      else if (flag === 'distance') s.cash += 2000
      else if (flag === 'settle') s.cash += 6000
      else if (flag === 'fairpay') s.rep += 8
      else if (flag === 'expose') s.rep += 15
      else if (flag.startsWith('stage-')) s.rep += 7
      else s.rep += i === 0 ? 3 : 1
    }
    this.advance()
  }
  payout(t) {
    return Math.round(
      t.pay *
        this.diff.pay *
        (t.job && this.s.flags.includes('commission') ? 1.1 : 1) *
        (t.job && this.s.done.includes('invitation') && this.s.fleetDay ? 1.3 : 1) *
        (t.job && (t.night ?? this.nightShift) ? 1.25 : 1) *
        (t.job && this.s.dates.tanya >= 3 ? 1.12 : 1),
    )
  }
  win() {
    const t = this.task,
      s = this.s
    if (!t) return
    if (t.nitro && !s.gear.includes('nitro')) s.gear.push('nitro')
    if (t.loan && !s.cars.includes('sport')) s.cars.push('sport')
    if (t.loan || t.auto) s.car = this.car.id
    if (t.look) {
      const v = (s.styles[t.look] ??= {})
      v.outfit = Math.max(v.outfit || 0, 2)
      v.hair = 1
      if (['meher', 'gauri', 'ananya'].includes(t.look)) v.makeup = Math.max(v.makeup || 0, 1)
    }
    if (t.date) {
      s.dates[t.who] = t.date
      const v = (s.styles[t.who] ??= {}),
        p = t.steps[0].p
      if (p === 'ink') v[t.who === 'meher' ? 'ink' : 'pierce'] = 1
      if (p === 'mall') v.outfit = Math.max(v.outfit || 0, t.who === 'gauri' ? 2 : 1)
      if (p === 'salon') v.hair = Math.max(v.hair || 0, 1)
      if (p === 'beach') v.swim = 1
      if (['meher', 'gauri', 'ananya'].includes(t.who) && t.date >= 2) v.makeup = t.date - 1
      if (t.date === 3) {
        v.outfit = 3
        delete v.kit
      }
    }
    const earned = this.payout(t)
    s.cash += earned
    if (!t.job && !t.date) s.done.push(t.id)
    if (t.job && t.id !== 'visit') s.gigs++
    s.rep += t.job ? 2 : t.date ? 3 : 5
    s.xp[t.who] = Math.min(100, (s.xp[t.who] || 0) + (t.date ? 23 : t.job ? 3 : 12))
    // Only completed work banks points. Respect opens leads, and protecting
    // passengers or completing several legs increases the contract grade.
    const loyalty = Math.min(5, Math.floor(s.rep / 30))
    const safe = t.steps.some((st) => st.board) && this.condition >= 85
    const bonus = t.job ? 0 : (safe ? 150 : 0) + 50 * loyalty + Math.max(0, t.steps.length - 3) * 75
    const pts = (t.job ? 500 : t.date ? 650 : this.s.dates.meher >= 3 ? 1400 : 1200) + bonus
    if (safe) s.rep++
    this.add(pts)
    this.clearRun()
    if (t.date || t.id === 'visit') this.companion = this.guest = t.who
    this.pass(t.job ? 0.55 : t.date ? 2.5 : s.done.length <= 4 || t.id === 'invitation' || t.final ? 0.55 : 6)
    if (t.id === 'invitation' && s.fleetDay) {
      s.cash += 15000
    }
    if (t.final) this.pass((6.45 - this.s.hour + 24) % 24)
    this.save()
    this.result = { t, earned, pts, bonus, safe, gain: s.rep - (this.checkpoint?.s.rep ?? 0) }
    const scene = t.date ? { who: t.who, title: t.title, scene: [[t.who, t.closing]] } : aftermath(t, s)
    if (scene) this.conversation(scene, () => this.show('result'))
    else this.show('result')
  }
  clearRun() {
    this.retryPoint = null
    this.bus = null
    this.task = null
    this.pin = null
    this.selected = null
    this.guest = null
    this.companion = null
    this.board = 0
    this.fight = null
    this.field = null
    this.traffic = this.traffic.filter((t) => !t.rival)
    this.stunt = 0
    this.timer = 0
    this.pin = null
    this.cones = []
    this.cruise = false
    this.heat = 0
    this.cops = []
    this.cool = 0
    this.arrest = 0
    this.repath()
  }
  quitRun(restart) {
    const m = this.task
    if (!m) return
    const cp = this.checkpoint
    this.clearRun()
    this.s = clone(cp.s)
    this.carAt(cp.p, this.s.car, P[m.from])
    this.show('play')
    if (restart) {
      this.retrying = true
      this.start(m, true)
    } else {
      this.save()
      this.msg('Returned to ' + P[m.from].name)
    }
  }
  fail(reason) {
    if (this.multi) return
    this.reason = reason
    this.cruise = false
    sound.lose()
    this.show('fail')
  }
  interact() {
    if (this.fight || this.board || this.multi) return
    if (this.field) return fieldAct(this)
    if (this.task && this.pin?.id === 'garage' && this.here) {
      this.pin = null
      this.repath()
      return this.show('venue')
    }
    if (this.pin && this.here) {
      if (this.selected && this.pin?.id === this.selected.from) return this.start(this.selected)
      const custom = !this.pin.id
      this.pin = null
      this.repath()
      if (custom) return this.msg('Waypoint cleared')
    }
    if (this.task && this.here) {
      const st = this.step
      if (st.stunts) return this.msg('Drive, drift, clip cones and pass traffic.')
      if (st.heat && this.heat) return this.msg('Break away from the police, then come back.')
      if (st.walk && this.inCar) return this.msg('Stop and get out to inspect the marker.')
      if (this.task.auto && ((!this.inCar && !st.walk && !st.choices) || this.car.id !== 'rani'))
        return this.msg('Get back in Basanti first.')
      if (st.buy && !this.s.closet.includes(st.buy)) return this.show('shop')
      if (st.choices) return this.show('decision')
      if (st.test === 'Box') return enterBout(this, st)
      if (st.test) return fieldStart(this, st)
      this.advance()
      return
    }
    if (photoAt(this, this.companion) && !this.pin && !this.selected) return this.show('venue')
    if (!this.task && !this.heat && this.near) {
      const jobs = this.available.filter((m) => m.from === this.near.id)
      if (jobs.length === 1 && !venues[this.near.id] && this.near.id !== 'garage') return this.start(jobs[0])
    }
    if (this.near) return this.show('venue')
    if (this.target) return this.msg('Follow the gold route to ' + this.target.name)
    this.show('phone')
  }
  get lockedRide() {
    return this.task?.auto
      ? 'Basanti'
      : this.task?.loan
        ? 'Nitro'
        : this.task?.race || this.guest
          ? 'Assigned ride'
          : ''
  }
  get nearbyRide() {
    if (this.inCar || this.multi || this.field || this.fight) return
    let nearest,
      dist = Math.min(4.6, gap(this.man, this.car))
    for (const t of this.traffic) {
      if (t.rival || t.car.speed > 3.2) continue
      const d = gap(this.man, t.car)
      if (d < dist) {
        dist = d
        nearest = t
      }
    }
    return nearest
  }
  vehicle() {
    if (this.field) return this.msg(fieldStatus(this).hint, 1.5)
    if (this.fight) return
    if ((this.multi && !this.multi.roam) || this.board || this.task?.race) return
    if (this.inCar) {
      if (this.car.speed > 3) return this.msg('Brake before stepping out.')
      this.cruise = false
      const outside = safeExit(this.car)
      if (!outside) return this.msg('Park with a little room to step out.')
      this.man = { ...outside, h: this.car.h, speed: 0 }
      this.car.put(this.car.x, this.car.z, this.car.h)
      this.inCar = false
      if (!this.task && !this.multi)
        this.msg('Walk to a stopped car and tap Drive. Call yours from Phone.', 4)
    } else {
      const t = this.nearbyRide
      if (t && !this.lockedRide) {
        const previous = this.car
        this.car = t.car
        this.traffic = this.traffic.filter((other) => other !== t)
        previous.role = 'parked'
        this.traffic.push({ car: previous, parked: true, pace: 0, personal: !this.borrowed })
        this.borrowed = !t.personal
        this.car.role = 'player'
        this.car.put(this.car.x, this.car.z, this.car.h)
        this.msg(
          vehicleNames[this.car.id] +
            (this.borrowed ? ' · Phone to recall ' + vehicleNames[this.s.car] : ' · Personal vehicle'),
        )
      } else if (gap(this.man, this.car) > 5)
        return this.msg(
          this.lockedRide
            ? this.lockedRide + ' needed for this ride · call from Phone'
            : 'Walk up to a parked or stopped car, or call yours.',
        )

      this.inCar = true
      this.yaw = this.car.h
      this.pitch = 0
    }
    this.camD = null
    this.punchAt = 0
    sound.door()
    this.repath()
  }
  invite(id, destination) {
    if (this.task || this.heat || this.multi) return this.msg('Finish your active run first.')
    this.selected = null
    if (this.companion !== id) {
      this.guest = this.companion = id
      if (this.inCar) {
        this.car.put(this.p.x, this.p.z, this.car.h)
        this.board = 2.4
      }
    }
    this.navigate(destination)
    this.save()
  }
  call() {
    if (this.field) return this.msg(fieldStatus(this).hint, 1.5)
    if ((this.multi && !this.multi.roam) || this.heat || this.task?.race || this.step?.stunts) return
    const p = road(this.p).pt
    this.carAt(p, this.borrowed ? this.s.car : this.car.id, this.target)
    this.repath()
    this.show('play')
    this.msg(vehicleNames[this.car.id] + ' ready')
  }
  unstick() {
    if (this.multi || !this.inCar || this.board || this.car.speed > 3) return
    const { pt, e } = road(this.car)
    const angle = this.target
      ? dir(pt, route(pt, this.target).find((q) => gap(q, pt) > 3) || this.target)
      : this.car.h
    const h = e.h + (Math.cos(e.h - angle) < 0 ? Math.PI : 0)
    this.car.put(pt.x, pt.z, h)
    this.camD = null
    this.yaw = h
    this.cruise = false
    this.repath()
    this.msg('Back on the road')
  }
  assist() {
    if (this.field) return this.msg(fieldStatus(this).hint, 1.5)
    if (this.fight) return
    if (this.here && !this.board) return this.interact()
    if (
      !this.inCar ||
      !this.target ||
      this.task?.race ||
      this.multi ||
      this.heat ||
      this.step?.stunts ||
      this.board
    )
      return this.msg('Cruise needs a route, a vehicle and no chase or race.')
    this.cruise = !this.cruise
    this.repath()
    this.msg(this.cruise ? 'Cruise on   ·   Steer or brake to take over' : 'Manual driving')
  }
  shop(label, price, fn) {
    if (this.s.cash < price) return this.msg('Need ' + cash(price - this.s.cash) + ' more.')
    this.s.cash -= price
    fn()
    sound.cash()
    this.save()
    this.msg(label)
  }
  wanted(n) {
    this.heat = Math.min(5, Math.max(this.heat, n))
    this.search = { ...pos(this.p), r: this.searchRadius }
    this.cool = 0
    this.arrest = 0
    this.cruise = false
  }
  get condition() {
    return this.s.condition?.[this.car?.id] ?? 100
  }
  damage(speed) {
    if (this.multi || this.practice || this.damageWait > 0 || speed < 7) return
    this.damageWait = 1.8
    const hit = Math.min(15, Math.round((speed - 6) * 0.54))
    this.s.condition[this.car.id] = Math.max(0, this.condition - hit)
    if (speed > 14) this.s.hp = Math.max(0, this.s.hp - Math.ceil((speed - 14) * 0.47))
    if (this.condition > 0 && this.s.hp > 0) {
      if (this.condition <= 40 && this.condition + hit > 40)
        this.msg('Engine smoking · Phone → Roadside repair or visit Roxy’s garage.', 5)
      return
    }
    if (this.task)
      return this.fail(
        !this.s.hp
          ? 'Veer was injured. Recover and retry the last checkpoint.'
          : 'The engine stalled. Call Roxy for a roadside patch or retry this checkpoint.',
      )
    const injured = !this.s.hp
    this.s.condition[this.car.id] = 55
    this.s.hp = Math.max(70, this.s.hp)
    this.heat = this.pending = 0
    this.cops = []
    this.pass(2)
    this.carAt(injured ? P.home : P.garage, this.car.id, this.target)
    this.repath()
    this.save()
    this.msg(injured ? 'Recovered at home · two hours later' : 'Free tow to Roxy’s · vehicle patched up')
  }
  repair() {
    if (this.multi || this.fight || this.field || this.s.hp <= 0 || this.condition >= 100) return
    const broken = this.condition === 0
    if (this.panel === 'fail' && !broken) return
    const price = broken ? 0 : (100 - this.condition) * 8
    if (price > this.s.cash) return this.msg('Need ' + cash(price - this.s.cash) + ' more.')
    this.s.cash -= price
    this.s.condition[this.car.id] = broken ? 60 : 100
    this.damageWait = 2
    this.car.put(this.car.x, this.car.z, this.car.h)
    this.pass(0.25)
    this.show('play')
    this.save()
    sound.cash()
    this.msg(
      broken ? 'Roxy patched the engine · 60% · stay on route' : 'Roadside service · 100% · 15 minutes',
    )
  }
  trick(n, label, crime = false) {
    if (this.multi || this.stun > 0) return
    if (!crime && !this.step?.stunts) return
    this.stun = 0.55
    if (this.step?.stunts) {
      this.combo = Math.min(5, this.combo + 1)
      this.chain = 4
      const pts = Math.round(n * (1 + 0.22 * (this.combo - 1)))
      this.msg(label + '   +' + pts + ' reel', 1.15)
      sound.combo(this.combo)
      this.stunt += pts
    }
    if (crime) {
      this.pending += this.step?.stunts ? 0.12 : 0.22
      this.s.record += 0.06
      if (this.pending >= 1) {
        this.pending = 0
        this.wanted(this.heat + 1)
      }
    }
  }
  tick(dt) {
    this.time += dt
    this.savedFor -= dt
    this.damageWait -= dt
    this.toasting -= dt
    this.strike -= dt
    this.flash -= dt
    if (!this.playing) return
    input.poll(dt)
    for (const a of input.drain()) {
      if (this.fight && !['pause', 'jump', 'punch'].includes(a)) continue
      if (a === 'interact') this.interact()
      else if (a === 'vehicle') this.vehicle()
      else if (
        a === 'pause' ||
        (this.multi?.roam && a === 'map') ||
        (!this.multi && (a === 'map' || a === 'phone'))
      )
        this.show(a)
      else if (a === 'camera') {
        this.yaw = this.p.h
        this.pitch = 0
        this.zoom = this.zoom === 1 ? 1.45 : 1
      } else if (a === 'radio' && !this.multi) {
        settings.music = !settings.music
        settingsWrite()
        this.msg(settings.music ? 'Radio on' : 'Radio off')
      } else if (a === 'jump' && !this.inCar && this.jumping <= 0) {
        this.jumping = 0.65
        sound.jump()
      } else if (a === 'punch' && !this.inCar) {
        throwPunch(this)
      }
      if (!this.playing) return
    }
    this.guarding = !this.inCar && input.block()
    if (this.fight) return spar(this, dt)
    this.stun -= dt
    if (!this.heat) this.pending = Math.max(0, this.pending - dt * 0.016)
    this.jumping -= dt
    this.chain -= dt
    this.introTip -= dt
    if (this.chain <= 0) this.combo = 0
    this.tickGps -= dt
    this.lastAuto += dt
    const c = this.car
    if (this.board > 0) {
      this.board = Math.max(0, this.board - dt)
      if (!this.board) sound.door()
    }
    const wait = this.board > 0 || (this.multi && (Date.now() < this.multi.start || this.multi.finish))
    if (!this.field?.room || this.field.aim) this.yaw -= input.lookX * 0.0036 * settings.sensitivity
    this.pitch = clamp(this.pitch + input.lookY * 0.002, -0.18, 0.58)
    if (!this.inCar || !this.touched) this.zoom = clamp(this.zoom * input.pinch, 0.9, 1.65)
    input.lookX = input.lookY = 0
    input.pinch = 1
    const prev = pos(this.p)
    if (!wait) {
      if (this.inCar) {
        this.drive(dt)
        if (!this.playing) return
      } else {
        const v = input.move(),
          len = Math.hypot(v.x, v.y)
        if (this.field?.aim) {
          this.yaw -= v.x * dt * 1.82
          v.x = 0
        }
        this.man.speed = (v.run ? 7 : 3.7) * len
        if (this.field?.aim) this.man.speed = 3.7 * Math.abs(v.y)
        if (this.man.speed > 0.03) {
          const h = this.yaw - Math.atan2(v.x, v.y)
          this.man.h = dampAngle(this.man.h, h, 17, dt)
          Object.assign(this.man, shift(this.man, h, this.man.speed * dt))
        }
      }
    }
    if (this.inCar && input.idleLook > 0.98) {
      this.yaw = dampAngle(this.yaw, c.h, this.cruise ? 7 : 4, dt)
      this.pitch *= Math.exp(-dt * 2)
    }
    const p = this.p
    this.road = road(p)
    if (this.field?.throwAt) this.field.elapsed += dt
    if (this.field?.room) keepInside(this)
    else if (!this.cruise) {
      // At an exit the merged road can extend beyond either branch. Never
      // pull the player sideways just because its nearest edge changed.
      const deck = this.road.e.w + 1.65
      const maxD =
        this.road.d <= deck || this.road.e.bridge
          ? deck
          : dryLand(p)
            ? Infinity
            : Math.max(deck, road(prev).d)

      if (this.road.d > maxD) {
        const normal = 1 / this.road.d
        const x = (p.x - this.road.pt.x) * normal,
          z = (p.z - this.road.pt.z) * normal
        p.x = this.road.pt.x + x * maxD
        p.z = this.road.pt.z + z * maxD
        if (this.inCar) {
          const away = Math.max(0, p.vx * x + p.vz * z)
          p.vx -= away * x
          p.vz -= away * z
        }
      }
      if (!this.inCar) constrainBody(p, false, nearby(p, 22, 'blocks'))
    }
    this.s.distance += gap(prev, p)
    if (this.bus) this.bus.update(this.car, dt)
    if (!this.field) this.updateTraffic(dt)
    if (!this.playing) return
    if (this.inCar)
      constrainBody(
        c,
        true,
        nearby(c, 26, 'blocks').filter(
          (b) => Math.abs(b.x - c.x) < b.w / 2 + 5 && Math.abs(b.z - c.z) < b.d / 2 + 5,
        ),
      )
    if (this.heat) this.patrol(dt)
    if (!this.playing) return
    if (this.inCar && !this.cruise && input.drive().thr > 0.35 && this.car.speed < 0.65 && !wait) {
      this.wedged = (this.wedged || 0) + dt
      if (this.wedged > 2.4) {
        this.wedged = -6
        this.msg('Stuck? Reverse or choose Pause → Return to road.', 3.6)
      }
    } else this.wedged = 0
    if ((this.tickGps <= 0 && !this.cruise) || this.gps !== this.target) this.repath()
    if (this.target && !this.field) {
      while (this.path.length > 1 && gap(p, this.path[0]) < (this.cruise ? 1 : 6)) this.path.shift()
      if (this.here && this.board <= 0) {
        this.cruise = false
        if (this.multi) {
          this.multistep()
          return
        }
        if (!this.s.visits.includes(this.target.id) && this.target.id) this.s.visits.push(this.target.id)
        if (
          !this.pin &&
          this.task &&
          !this.step.stunts &&
          (this.step.race ||
            (!this.step.walk &&
              !this.step.heat &&
              !this.step.choices &&
              !this.step.test &&
              !this.step.buy &&
              this.inCar))
        ) {
          this.advance()
          return
        }
      }
    }
    if (this.step?.stunts && this.stunt >= this.stuntGoal) {
      this.heat = 0
      this.cops = []
      this.advance()
      return
    }
    if (this.timer > 0 && !wait && (this.timer -= dt) <= 0) {
      this.fail('Time ran out. Retry this leg with the clock reset.')
      return
    }
    if (!this.multi) {
      this.pass(dt / 45)
      if (this.lastAuto >= 35 && !this.heat && !this.task?.race) {
        this.save()
        this.lastAuto = 0
      }
    }
    sound.drive({
      on: this.inCar,
      speed: c.speed,
      top: c.spec.top,
      load: c.thr,
      skid: c.skid,
      pitch: c.id === 'rani' ? 1.15 : 0.82,
      siren: this.heat ? 1 : 0,
      horn: input.drive().horn,
      sea: this.road.e.bridge,
      t: this.time,
    })
  }
  drive(dt) {
    const c = this.car,
      v = input.drive()
    if (v.thr || v.brk || v.hand || Math.abs(v.str) > 0.1) this.cruise = false
    if (this.cruise && this.path.length) {
      const to = this.path[0],
        d = gap(c, to),
        h = dir(c, to),
        spd = Math.min(25, Math.max(4, (this.routeD || 30) * 1.2))
      const pt = mix(c, to, Math.min(1, (dt * spd) / Math.max(d, 0.001)))
      c.h = dampAngle(c.h, h, 14, dt)
      Object.assign(c, pt)
      c.spin += (spd * dt) / 0.3
      c.vx = Math.sin(h) * spd
      c.vz = Math.cos(h) * spd
      if (d < 1.5 && this.path.length > 1) this.path.shift()
      this.routeD = lengthOf(this.path) + gap(c, this.path[0])
      if (this.here) {
        c.put(c.x, c.z, c.h)
        this.cruise = false
      }
      return
    }
    c.thr = v.thr
    c.brk = v.brk
    c.hand = v.hand
    c.str = v.str
    c.boost = v.boost && this.canBoost && this.boost > 0.035
    this.boost = clamp(this.boost + dt * (c.boost ? -0.29 : this.s.dates.roxy >= 3 ? 0.12 : 0.075), 0, 1)
    const solids = nearby(c, 32, 'blocks').filter(
      (b) => Math.abs(b.x - c.x) < b.w / 2 + 10 && Math.abs(b.z - c.z) < b.d / 2 + 10,
    )
    let impact = 0
    const trunks = trunkSet(c)
    for (let t = 0; t < dt; t += 1 / 90) {
      c.step(Math.min(dt - t, 1 / 90))
      impact = Math.max(impact, constrainBody(c, true, solids, deckRails(c), trunks, this.propHit))
    }
    if (impact > 6) {
      this.damage(impact)
      if (!this.playing) return
      sound.crash(0.38)
      this.trick(35, 'Barrier slide', true)
    }
    if (this.step?.stunts) {
      for (const cone of this.cones)
        if (cone.on && gap(cone, c) < 2.6 && c.speed > 3) {
          cone.on = false
          this.trick(95, 'Cone smash', true)
          sound.prop()
        }
    }
    if (c.skid > 0.27 && c.speed > 6) this.trick(90, 'Drift')
    else if (c.speed > 22 && this.chain < 2.1) this.trick(50, 'Speed run')
  }
  updateTraffic(dt) {
    cityTraffic(this, dt)
  }
  get searchRadius() {
    return (52 + Math.min(24, this.s.record * 4) + Math.max(0, this.heat - 1) * 6) * this.diff.search
  }
  patrol(dt) {
    const d = this.diff,
      p = this.p
    if (this.cops.length < this.heat + d.units) {
      const off = shift(p, p.h, -48 - this.cops.length * 16)
      const q = nearest(off),
        c = new Car('cop', '#e6e7df').put(q.x, q.z, dir(q, p))
      c.role = 'cop'
      c.siren = true
      c.lights = 1
      this.cops.push(c)
    }
    let best = Infinity
    for (const cop of this.cops) {
      let n = gap(cop, p)
      best = Math.min(best, n)
      if (n < 120) {
        const a = dir(cop, p)
        cop.h = dampAngle(cop.h, a, 4, dt)
        Object.assign(
          cop,
          shift(cop, cop.h, Math.min(Math.max(0, n - 2.5), dt * (11 + this.heat * 1.3) * (1 + d.police))),
        )
        if (road(cop).d > 9) Object.assign(cop, road(cop).pt)
      }
    }
    this.arrest = best < 5 && (!this.inCar || this.car.speed < 3) ? this.arrest + dt : 0
    if (!this.search || best < 29) this.search = { ...pos(p), r: this.searchRadius }
    this.cool = gap(p, this.search) > this.search.r && best > 29 ? this.cool + dt : 0
    if (this.arrest > 5) {
      if (this.task)
        return this.fail('The police boxed you in. Keep moving until you clear the search radius.')
      this.s.cash = Math.max(0, this.s.cash - 250)
      this.heat = 0
      this.cops = []
      this.carAt(P.home, this.s.car, P.tea)
      this.msg('Busted   ·   Police fine up to ₹250')
      this.save()
    }
    if (this.cool >= (this.s.dates.kiara >= 3 ? 4 : 6)) {
      // Surviving a pursuit is an objective, never an infinite XP source.
      this.cops = []
      this.heat = 0
      this.cool = 0
      this.pending = 0
      this.msg('Patrol lost   ·   Return to the gold marker')
    }
  }
  resetGate() {
    if (!this.multi || this.multi.roam || Date.now() < this.multi.start || this.multi.finish) return
    const col = this.car.color.clone()
    this.carAt(P[race[this.multi.idx - 1]], 'sport', this.target)
    this.car.color.copy(col)
    this.repath()
  }
  multistep() {
    if (this.multi.roam) {
      if (this.multi.mode === 'City nights' && this.pin) {
        this.pin = null
        this.repath()
        this.msg('Meeting spot reached')
      }
      return
    }
    if (this.multi.finish || Date.now() < this.multi.start) return
    if (++this.multi.idx >= race.length) {
      this.multi.finish = Date.now() - this.multi.start
      this.multi.idx = race.length - 1
      this.show('podium')
      sound.win()
    } else {
      this.repath()
      sound.gate()
    }
  }
}
export const game = new Engine()
