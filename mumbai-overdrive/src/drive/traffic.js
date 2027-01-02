import { Car, collideCars } from '../game/cars'
import { sound } from '../game/audio'
import { clamp, dampAngle } from '../game/util'
import { gap, dir, shift, mix, nextStreet, nearby, road } from './world'
import { constrainBody, deckRails } from './roadside'

const kinds = ['auto', 'hatch', 'sedan', 'bus', 'taxi', 'suv', 'van']
const paint = ['#318291', '#d3d7d5', '#687484', '#b33939', '#4370b0', '#c4774a']
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const newCar = (id, p, h) =>
  new Car(id, id === 'auto' || id === 'taxi' ? '#f8ba26' : id === 'bus' ? '#dc3431' : pick(paint)).put(
    p.x,
    p.z,
    h,
  )
function room(g, pos) {
  return (
    gap(g.p, pos) > 5 &&
    gap(g.car, pos) > 5 &&
    (!g.bus || gap(g.bus.car, pos) > 10) &&
    !g.traffic.some((t) => gap(t.car, pos) < 10)
  )
}
function populate(g) {
  const p = g.p
  const edges = nearby(p, 118, 'edges')
  if (!edges.length) return
  if (!g.multi) {
    const rush = (g.s.hour >= 8 && g.s.hour < 11) || (g.s.hour >= 17 && g.s.hour < 20)
    const cars = (rush ? 15 : g.nightShift ? 9 : 12) * g.diff.traffic
    for (let i = 0; i < 3 && g.traffic.length < cars + 2; i++) {
      const e = pick(edges)
      if (gap(e.mid, p) < 34 || gap(e.mid, p) > 139 || e.d < 8) continue
      const [a, b] = Math.random() < 0.5 ? [e.a, e.b] : [e.b, e.a]
      const h = dir(a, b),
        q = shift(e.mid, h, 0, -2.66)
      if (!room(g, q)) continue
      const car = newCar(pick(kinds), q, h)
      car.role = 'traffic'
      g.traffic.push({ car, a, b, pace: 6 + Math.random() * 6, passed: false })
    }
    // Park on the shoulder of an actual edge, never on a bridge or junction.
    if (g.traffic.filter((t) => t.parked).length < 3) {
      const nearest = edges
        .filter((e) => !e.bridge && e.d > 17 && gap(p, e.mid) < 72 && e.w >= 4.5)
        .sort((a, b) => gap(a.mid, p) - gap(b.mid, p))
      for (const e of nearest) {
        const q = shift(e.mid, e.h, 0, e.w - 0.45)
        if (gap(p, q) < 7 || !room(g, q) || road(q).e !== e) continue
        const car = newCar(pick(['hatch', 'taxi', 'suv', 'sedan', 'van']), q, e.h)
        g.traffic.push({ car, parked: true, pace: 0 })
        break
      }
    }
  }
  if (g.walkers.length < 10) {
    const e = pick(edges)
    if (e.bridge || e.d < 14) return
    const side = Math.random() < 0.5 ? 1 : -1,
      a = side < 0 ? e.a : e.b,
      b = a === e.a ? e.b : e.a
    const h = dir(a, b),
      q = shift(mix(a, b, Math.random()), h, 0, -e.w - 1.1)
    if (gap(q, p) < 7 || g.walkers.some((w) => gap(q, w) < 2)) return
    const id = ++g.pedSerial
    g.walkers.push({
      ...q,
      h,
      id,
      a,
      b,
      e,
      look: ['manf', 'manm', 'riderf', 'riderm', 'koli', 'aaji', 'manf', 'guard', 'goon'][id % 9],
      pace: 1 + Math.random() * 0.65,
    })
  }
}
function hitPerson(g, w, h, speed, blame) {
  if (w.down > 0 || w.immune > 0) return
  w.down = 2.7
  w.immune = 6
  w.vx = Math.sin(h) * speed
  w.vz = Math.cos(h) * speed
  w.h = h + Math.PI
  if (!blame) return
  const loss = Math.min(3, g.s.rep)
  g.s.rep -= loss
  g.s.record += 0.35
  g.pending += 0.55
  if (g.pending >= 1) {
    g.pending = 0
    g.wanted(g.heat + 1)
  }
  sound.thud()
  g.msg(loss ? 'Pedestrian hurt   −' + loss + ' rep' : 'Pedestrian hurt · witnesses alerted', 2)
}
// Distance to the finite centre line of the body, including longer buses.
function separatePed(c, p, r = 0.34) {
  const s = Math.sin(c.h),
    k = Math.cos(c.h),
    extent = (c.spec.L - c.spec.W) * 0.5
  const l = clamp((p.x - c.x) * s + (p.z - c.z) * k, -extent, extent)
  const x = p.x - c.x - l * s,
    z = p.z - c.z - l * k,
    d = Math.hypot(x, z),
    need = r + c.spec.W * 0.5
  if (d >= need) return false
  p.x += (d ? x / d : k) * (need - d)
  p.z += (d ? z / d : -s) * (need - d)
  return true
}
function people(g, dt, cars) {
  let victim = null,
    best = 2.35
  const swing = !g.inCar && g.punchAt && g.time >= g.punchAt
  g.walkers = g.walkers.filter((w) => {
    if (gap(g.p, w) > 155) return false
    w.immune = Math.max(0, (w.immune || 0) - dt)
    if (w.down > 0) {
      w.down = Math.max(0, w.down - dt)
      w.x += w.vx * dt
      w.z += w.vz * dt
      w.vx *= Math.exp(-3 * dt)
      w.vz *= Math.exp(-3 * dt)
      constrainBody(w, false, nearby(w, 12, 'blocks'))
      return true
    }
    let goal = shift(w.b, dir(w.a, w.b), 0, -w.e.w - 1.1)
    if (gap(w, goal) < 0.6) {
      const links = w.b.links.filter((l) => !l.e.bridge && l.v !== w.a)
      const next = links.length ? pick(links) : { v: w.a, e: w.e }
      w.a = w.b
      w.b = next.v
      w.e = next.e
      goal = shift(w.b, dir(w.a, w.b), 0, -w.e.w - 1.1)
    }
    const h = dir(w, goal)
    w.h = dampAngle(w.h, h, 6, dt)
    Object.assign(w, shift(w, h, w.pace * dt))
    for (const c of cars) {
      if (Math.abs(w.x - c.x) > 7 || Math.abs(w.z - c.z) > 7) continue
      if (separatePed(c, w) && c.speed > 3) {
        hitPerson(g, w, dir(c, w), Math.min(12, 3 + c.speed * 0.42), c === g.car && g.inCar)
        break
      }
    }
    if (swing && !w.immune) {
      const d = gap(w, g.man)
      if (d < best && (d < 1 || Math.cos(dir(g.man, w) - g.man.h) > 0.12)) {
        victim = w
        best = d
      }
    }
    return true
  })
  if (swing) g.punchAt = 0
  if (victim) {
    g.man.h = dir(g.man, victim)
    hitPerson(g, victim, g.man.h, 5.8, true)
  }
  if (g.inCar) return
  for (const c of cars)
    if (gap(c, g.man) < 7 && separatePed(c, g.man, 0.28) && c.speed > 5 && g.damageWait <= 0) {
      sound.thud()
      g.s.hp = Math.max(1, g.s.hp - 4)
      g.damageWait = 1.8
    }
}

function steer(t, cars, g, dt) {
  const c = t.car
  if (t.parked) {
    c.vx *= Math.exp(-5 * dt)
    c.vz *= Math.exp(-5 * dt)
    c.r *= Math.exp(-5 * dt)
  } else if (t.bounce > 0) {
    t.bounce -= dt
    c.vx *= Math.exp(-2.6 * dt)
    c.vz *= Math.exp(-2.6 * dt)
    c.r *= Math.exp(-4 * dt)
  } else {
    let target
    if (t.rival) {
      target = t.path[t.n]
      if (target && gap(c, target) < 4) target = t.path[++t.n]
      if (!target) {
        t.parked = true
        return
      }
    } else {
      let h = dir(t.a, t.b)
      let remaining = (t.b.x - c.x) * Math.sin(h) + (t.b.z - c.z) * Math.cos(h)
      if (remaining < 2.4) {
        const next = nextStreet(t.a, t.b, h)
        t.a = t.b
        t.b = next
        h = dir(t.a, t.b)
        remaining = gap(t.a, t.b)
      }
      // Follow a short look-ahead point. A crash changes actual position
      // and steering recovers over time instead of following a hidden timer.
      target = shift(t.b, h, -Math.max(0, remaining - 7), -2.66)
    }
    const ahead = dir(c, target)
    let pace = t.pace
    const s = Math.sin(c.h),
      k = Math.cos(c.h)
    for (const other of cars) {
      if (c === other) continue
      const dx = other.x - c.x,
        dz = other.z - c.z
      const forward = dx * s + dz * k
      if (forward <= 0 || forward > 20 || Math.abs(dx * k - dz * s) > (c.spec.W + other.spec.W) * 0.49 + 0.2)
        continue
      const space = forward - (c.spec.L + other.spec.L) * 0.5
      const aligned = Math.cos(c.h - other.h)
      if (aligned > 0.45 || other.role === 'parked' || other === g.car)
        pace = Math.min(
          pace,
          Math.max(0, (space - 1) * 1.25 + Math.max(0, other.vx * s + other.vz * k) * 0.9),
        )
    }
    if (!g.inCar && gap(g.man, c) < 6) pace = 0
    c.brakeLit = pace + 1 < c.speed ? 1 : 0
    c.h = dampAngle(c.h, ahead, 5.5, dt)
    const k1 = 1 - Math.exp(-dt * (pace < c.speed ? 6 : 3.6))
    c.vx += (Math.sin(c.h) * pace - c.vx) * k1
    c.vz += (Math.cos(c.h) * pace - c.vz) * k1
    c.r *= Math.exp(-5 * dt)
  }
  c.x += dt * c.vx
  c.z += dt * c.vz
  c.h += dt * c.r
  c.spin += (dt * c.speed) / 0.32
  c.lights = t.parked ? 0 : 1
  if (deckRails(c)) constrainBody(c)
}
export function cityTraffic(g, dt) {
  if ((g.populationTime = (g.populationTime || 0) - dt) <= 0) {
    populate(g)
    g.populationTime = 0.16
  }
  g.traffic = g.traffic.filter((t) => t.rival || gap(t.car, g.p) < 180)
  const fleet = g.traffic.map((t) => t.car)
  if (g.bus) fleet.push(g.bus.car)
  fleet.push(...g.cops)
  const cars = [g.car, ...fleet]
  for (const t of g.traffic) steer(t, cars, g, dt)
  // Re-solve contacts in packs. Cooldowns only debounce damage, never geometry.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i]
      for (let j = i + 1; j < cars.length; j++) {
        const b = cars[j]
        if (Math.abs(a.x - b.x) > 12 || Math.abs(a.z - b.z) > 12) continue
        const speed = a.speed,
          impact = collideCars(a, b)
        if (impact <= 1.4) continue
        const other = g.traffic[j - 1]
        if (other) {
          other.bounce = 0.52
          other.passed = true
        }
        if (i > 0) {
          if (g.traffic[i - 1]) g.traffic[i - 1].bounce = 0.45
          continue
        }
        a.r *= 0.4
        if (!g.inCar || g.time < (g.contactUntil || 0)) continue
        g.contactUntil = g.time + 0.52
        sound.crash(Math.min(0.95, impact / 18))
        if (speed > 4 && !g.cruise) {
          g.damage(impact * 0.64)
          if (!g.playing) return
          g.trick(115, 'Traffic hit', impact > 8)
        }
      }
    }
  }
  for (const t of g.traffic) {
    if (g.step?.stunts && !t.passed && g.inCar && g.car.speed > 8 && gap(g.car, t.car) < 5.1) {
      g.trick(80, 'Close call')
      t.passed = true
    }
  }
  people(g, dt, cars)
}
