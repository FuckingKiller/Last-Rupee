import { input } from '../game/input'
import { sound } from '../game/audio'
import { dir, gap, road, shift } from './world'

// Never switch to a separate fight screen. Keep the player rig, the live
// location and the parked mission vehicle. Only the surrounding traffic pauses.
export function enterBout(g, step) {
  const { pt, e } = road(g.p),
    h = dir(e.a, e.b)
  const foe = { ...shift(pt, h, 1.05), h: h + Math.PI }
  const id = step.p === 'gym' ? (step.n === 3 ? 'gauri' : g.index % 2 ? 'riderm' : 'manm') : 'riderm'
  g.fight = {
    origin: pt,
    h,
    foe,
    id,
    hp: g.s.hp,
    enemy: 100,
    // Gauri asks for three clean counters. Against tougher opponents, bait the guard and step back in.
    damage: 100 / (10 + step.n * 1.75),
    counters: 0,
    guarded: 0,
    combo: 0,
    away: 0,
    danger: Math.min(1, (step.n - 2) * 0.15 + g.lvl * 0.025),
    wind: 0,
    wait: 0.85,
    swing: 0,
    counter: 0,
    impact: 0,
    guard: false,
    blocking: 0,
    turn: 0,
    hit: 0,
    stagger: 0,
    feedback: '',
    linger: 0,
    ending: 0,
  }
  const park = shift(pt, h, -6.8)
  g.car.put(park.x, park.z, h)
  g.inCar = false
  g.cruise = false
  g.man = { ...shift(pt, h, -1.05), speed: 0, h }
  g.yaw = h + Math.PI / 2
  g.strike = g.jumping = 0
  g.traffic = []
  g.walkers = []
  input.reset()
  g.notify()
}
function fence(q, center) {
  if (gap(q, center) > 3.05) Object.assign(q, shift(center, dir(center, q), 3.05))
}
export function throwPunch(g) {
  const f = g.fight
  if (g.strike > 0 || (f && (f.ending || f.hit > 0 || input.block()))) return
  g.strike = 0.635
  sound.swish()
  if (f) f.impact = 0.207
  else if (!g.field && !g.multi) g.punchAt = g.time + 0.19
}
export function spar(g, dt) {
  const f = g.fight,
    m = g.man,
    o = f.foe
  const note = (text) => {
    f.feedback = text
    f.linger = 0.64
  }
  if (f.ending) {
    f.ending -= dt
    if (f.ending <= 0) {
      g.fight = null
      if (f.hp <= 0)
        return g.fail('Caught in the open. Hold Block as the opponent winds up, then step in and punch.')
      input.reset()
      g.inCar = true
      g.yaw = g.car.h
      g.strike = 0
      g.advance()
    }
    return
  }
  for (const k of ['counter', 'wait', 'hit', 'stagger', 'linger', 'swing']) f[k] = Math.max(0, f[k] - dt)
  g.jumping = Math.max(0, g.jumping - dt)
  f.guard = input.block() && g.strike <= 0.32 && g.jumping <= 0
  f.blocking = f.guard ? f.blocking + dt : 0
  const v = input.move()
  m.speed = Math.hypot(v.x, v.y) * (f.guard ? 1.65 : 3.6)
  if (m.speed > 0.02 && !f.hit) Object.assign(m, shift(m, g.yaw - Math.atan2(v.x, v.y), m.speed * dt))
  if (f.impact > 0 && gap(m, o) > 0.93) Object.assign(m, shift(m, dir(m, o), dt * 3.35))
  if (!f.stagger && !f.wind && gap(m, o) > 1.02) Object.assign(o, shift(o, dir(o, m), (1.6 + f.danger) * dt))
  for (const p of [m, o]) fence(p, f.origin)
  m.h = dir(m, o)
  o.h = dir(o, m)
  const d = gap(m, o)
  if (d < 0.78) {
    for (const p of [m, o]) Object.assign(p, shift(p, p.h, (d - 0.78) * 0.5))
  }
  if (f.impact > 0 && (f.impact -= dt) <= 0) {
    if (d <= 1.46 && !g.jumping && !f.counter && f.combo >= 2) {
      f.combo = 0
      f.guarded++
      Object.assign(o, shift(o, o.h, -0.44))
      f.wait = 0
      note('Blocked · guard, then counter')
    } else if (d <= 1.46 && !g.jumping) {
      if (f.counter) {
        f.counters++
        f.combo = 0
      } else f.combo++
      f.enemy = Math.max(0, f.enemy - f.damage * (f.counter ? 2.2 : 1))
      if (f.id === 'gauri' && f.counters < 3) f.enemy = Math.max(f.enemy, 1)
      f.stagger = 0.17
      Object.assign(o, shift(o, o.h, -0.24))
      note(f.counter ? 'Counter!' : 'Hit')
      if (f.id === 'gauri' && f.counters < 3 && f.enemy <= 15) note('Counter her next punch')
      f.counter = 0
      sound.thud()
    } else note('Step closer')
  }
  if (f.enemy <= 0) {
    note('Bout won')
    f.ending = 0.95
    return
  }
  if (f.wind > 0) {
    f.wind = Math.max(0, f.wind - dt)
    if (f.wind < 0.2 && !f.swing) {
      f.swing = 0.62
      sound.swish()
    }
    if (!f.wind) {
      f.turn++
      f.combo = 0
      f.wait = 1.12 - f.danger * 0.32 + (f.turn % 3) * 0.12
      if (d > 1.62 || g.jumping > 0.27) {
        note('Dodged')
        f.counter = 0.59
      } else if (f.guard) {
        note('Guarded · counter now')
        f.counter = 0.83
        f.wait += 0.29
        sound.thud()
      } else {
        f.hp = g.s.hp = Math.max(0, f.hp - 13 - f.danger * 13)
        f.hit = 0.22
        Object.assign(m, shift(m, m.h, -0.36))
        note('Hit taken')
        sound.thud()
        if (!f.hp) f.ending = 0.85
      }
    }
  } else if (!f.wait && !f.stagger && d < 1.4) f.wind = 0.79 - f.danger * 0.32
}
