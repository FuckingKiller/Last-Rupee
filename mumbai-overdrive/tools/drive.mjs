// Play using the game's real movement inputs. Only the start of an individual fixture is placed.
// No cruise, direct vehicle motion or forced checkpoint changes during any driven leg.
import assert from 'node:assert/strict'
globalThis.document = { exitPointerLock() {} }
globalThis.localStorage = {
  getItem() {
    return null
  },
  setItem() {},
}
const { Engine, input, story, places: P, route, dir, gap } = await import('../.playtest/test.mjs')
let seed = 6137
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (a, b, c) => Math.min(c, Math.max(b, a))
const g = new Engine()
let metres = 0,
  frames = 0,
  legs = 0
function driveTo(id) {
  const c = g.car,
    goal = P[id],
    path = route(c, goal),
    first = g.index
  input.reset()
  let last = 1e6,
    lag = 0
  for (let k = 0; k < 21000; k++) {
    if (g.panel === 'fail')
      throw Error('Failed ' + g.task?.id + '/' + id + ' ' + g.reason + ' left ' + Math.round(gap(c, goal)))
    if (!g.playing || first !== g.index || (!g.task && gap(c, goal) < 13.9)) break
    if (!g.task && gap(c, goal) < 14) break
    while (path.length > 1 && gap(c, path[0]) < Math.min(11, 4 + c.speed * 0.36)) path.shift()
    const target = path[0],
      d = gap(c, target),
      angle = wrap(dir(c, target) - c.h)
    if (d < last - 0.15) {
      lag = 0
      last = d
    } else if (d > last + 7) last = d
    else lag++
    const turn = path.length > 1 ? Math.abs(wrap(dir(target, path[1]) - dir(c, target))) : 0
    const desired = Math.min(
      26,
      Math.max(5, 24 - 18 * Math.abs(angle)),
      Math.sqrt(32 + (turn > 0.44 ? 13 : turn > 0.17 ? 32 : 150) * Math.max(0, d - 6)),
    )
    input.touch.x = clamp(-angle * 1.6 + c.r * 0.16, -1, 1)
    input.touch.gas = c.speed < desired ? 1 : 0
    input.touch.brake = c.speed > desired + 1 ? Math.min(1, (c.speed - desired) / 6) : 0
    input.touch.boost = c.speed < desired - 3 && Math.abs(angle) < 0.08 && desired > 18
    if (lag > 72 && lag < 110) {
      input.touch.gas = 0
      input.touch.brake = 1
      input.touch.x *= -1
    }
    if (lag > 112) lag = 0
    const prev = { x: c.x, z: c.z }
    g.tick(1 / 30)
    metres += gap(prev, c)
    frames++
    assert(!g.cruise)
    if (k === 20999)
      console.log(
        'stall',
        g.car === c,
        g.s.fines,
        g.p.x,
        g.p.z,
        c.x,
        c.z,
        c.speed,
        c.y,
        target.x,
        target.z,
        g.road.d,
        g.heat,
        g.panel,
      )
    if (k === 20999)
      throw Error(
        'Stalled ' +
          id +
          ' goal ' +
          Math.round(gap(c, goal)) +
          ' target ' +
          Math.round(d) +
          ' heading ' +
          angle.toFixed(2),
      )
  }
  input.reset()
  assert(g.panel !== 'fail' && gap(g.p, goal) < 21, 'Missed ' + id + ' at ' + gap(g.p, goal))
  legs++
}
for (const m of story.filter((a) => a.race || a.id === 'rain')) {
  g.begin(null, true)
  g.s.score = m.race ? 55000 : 0
  if (m.id !== 'axle' && m.id !== 'rain') g.s.gear = ['nitro', 'engine', 'tires']
  g.carAt(P[m.from], 'rani', P[m.steps[0].p])
  g.start(m, true)
  while (g.dialog) g.next()
  for (const step of m.steps) driveTo(step.p)
  while (g.dialog) g.next()
  assert.equal(g.panel, 'result')
  console.log('Drove', m.id, 'at LV', g.lvl, '·', Math.round(metres), 'm cumulative')
}
for (const m of story.filter((a) => !a.race && a.id !== 'rain')) {
  let from = m.from
  for (const step of m.steps) {
    if (step.p !== from) {
      g.begin(null, true)
      g.carAt(P[from], 'rani', P[step.p])
      g.navigate(P[step.p])
      driveTo(step.p)
    }
    from = step.p
  }
}
console.log(legs, 'legs ·', frames, 'frames ·', Math.round(metres), 'm with steering, throttle and brake')
g.begin(null, true)
g.wanted(1)
const start = { ...g.search }
for (let i = 0; i < 30; i++) g.tick(1 / 30)
assert(g.heat && g.cool === 0 && start.r > 20)
input.touch.gas = 1
for (let i = 0; i < 460 && g.heat; i++) g.tick(1 / 30)
input.reset()
assert(!g.heat && g.s.score >= 250, 'Police zone')
g.begin(null, true)
g.vehicle()
assert(!g.inCar)
const p = { ...g.man }
input.touch.y = 0.82
input.touch.run = true
input.press('jump')
g.tick(0.03)
assert(g.jumping > 0)
for (let n = 0; n < 20; n++) g.tick(0.03)
assert(gap(p, g.man) > 2)
input.reset()
assert(!input.touch.run)
g.vehicle()
assert(g.inCar)
console.log('Escape circle, touch stick, running, jumping, enter and exit verified')
g.begin(null, true)
{
  const [a, b] = route(P.sea, P.span),
    h = dir(a, b)
  const x = a.x + Math.cos(h) * 2.66,
    z = a.z - Math.sin(h) * 2.66
  const c = new g.car.constructor('taxi', '#ffaa33').put(x, z, h)
  const taxi = { a, b, car: c, t: 0, pace: 3 }
  g.traffic = [taxi]
  g.car.put(x - 2.6 * Math.sin(h), z - 2.6 * Math.cos(h), h)
  g.car.vx = 14 * Math.sin(h)
  g.car.vz = 14 * Math.cos(h)
  g.updateTraffic(0.01)
  assert(taxi.bounce > 0, 'no collision impulse')
  assert(g.traffic.some((t) => t.car === c))
  // Brake after the hit while the other driver steers back into traffic.
  g.car.vx = g.car.vz = 0
  for (let i = 0; i < 52; i++) g.updateTraffic(1 / 30)
  assert(g.traffic.some((t) => t.car === c) && taxi.bounce <= 0)
  console.log('Taxi remained in the scene and regained its lane after impact')
}
