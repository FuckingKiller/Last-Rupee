// End-to-end campaign walk-through. Import the test bundle built by verify.mjs.
// Only public game actions and controller inputs here, including retries.
// No actor placement, checkpoint writes, forced scores or clock manipulation.
import assert from 'node:assert/strict'
const memory = new Map()
globalThis.document = { exitPointerLock() {} }
globalThis.localStorage = { getItem: (k) => memory.get(k), setItem: (k, v) => memory.set(k, v) }
const { Engine, input, story, dir, gap, route, places: P, load } = await import('../.playtest/test.mjs')
const clamp = (a, b, c) => Math.min(c, Math.max(a, b))
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x))
const g = new Engine()
const choice = Number(process.argv[2]) || 0
let seed = 6137 + choice
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
let frames = 0,
  inspections = 0,
  bouts = 0,
  decisions = 0,
  checks = 0,
  retries = 0,
  lines = 0,
  objectives = 0,
  escapes = 0
const tick = () => {
  g.tick(1 / 30)
  frames++
  assert(Number.isFinite(g.p.x + g.p.z))
}
const context = () =>
  [
    g.task?.id,
    g.index,
    g.step?.p,
    g.panel,
    g.heat,
    g.inCar,
    g.board,
    g.car.speed.toFixed(1),
    g.here,
    Math.round(g.routeD),
    g.toast,
    g.reason,
  ].join(' / ')
const drive = (goal, race = false, escape = false, stunt = false) => {
  input.reset()
  const c = g.car,
    path = route(c, goal),
    step = g.step
  let lag = 0,
    last = 1e6
  for (let k = 0; k < 18000; k++) {
    if (!g.playing || g.step !== step || (escape && !g.heat)) break
    if (gap(c, goal) < 13 && !race && !stunt && !escape) break
    while (path.length > 1 && gap(c, path[0]) < Math.min(11, 4 + c.speed * 0.36)) path.shift()
    const to = path[0],
      d = gap(c, to),
      angle = wrap(dir(c, to) - c.h)
    if (d < last - 0.15) {
      lag = 0
      last = d
    } else if (d > last + 7) last = d
    else lag++
    const turn = path.length > 1 ? Math.abs(wrap(dir(to, path[1]) - dir(c, to))) : 0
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
    if (k === 17999) throw Error('manual stall ' + context())
    tick()
  }
  input.reset()
}
function travel() {
  if (!g.inCar) {
    g.vehicle()
    if (!g.inCar) g.call()
  }
  while (g.board > 0 && g.playing) tick()
  if (!g.playing) return
  if (g.heat) {
    assert(g.inCar, context())
    const destination = gap(g.car, g.target) > 650 ? g.target : gap(g.car, P.home) > 850 ? P.home : P.terminal
    drive(destination, false, true)
    if (!g.heat) escapes++
    return
  }
  if (g.step?.race) return drive(g.target, true)
  if (g.step?.stunts) return drive(gap(g.car, P.terminal) > 650 ? P.terminal : P.home, false, false, true)
  if (!g.here) {
    if (!g.cruise) g.assist()
    assert(g.cruise, context())
    for (let j = 0; j < 21000 && g.cruise && g.playing; j++) {
      tick()
      if (j === 20999) throw Error('cruise stalled ' + context())
    }
  }
}
function fight() {
  bouts++
  for (let i = 0; i < 1600 && g.fight && g.playing; i++) {
    input.touch.block = !!g.fight.wind
    if (!input.touch.block && i % 5 === 0) input.press('punch')
    tick()
  }
  assert(!g.fight, context())
}
function play() {
  while (g.dialog) {
    g.next()
    lines++
  }
  if (g.panel === 'result') return
  if (g.panel === 'fail') {
    console.log('Retry', context())
    if (++retries > 8) throw Error(context())
    g.quitRun(true)
    return
  }
  if (g.panel === 'shop') {
    g.shop('White cotton shirt', g.s.cash >= 400 ? 400 : 0, () => {
      g.s.outfit = 'clean'
      g.s.closet.push('clean')
      g.advance()
    })
    return
  }
  if (g.panel === 'decision') {
    decisions++
    g.choose(choice)
    return
  }
  if (g.panel === 'test') {
    checks++
    for (let k = 0; k < 1200 && g.panel === 'test'; k++) {
      tick()
      if (Math.abs(g.challenge.needle - g.challenge.zone) < 0.035) g.strikeNow(g.challenge.side)
    }
    assert(g.panel !== 'test', context())
    return
  }
  assert.equal(g.panel, 'play', context())
  if (g.fight) return fight()
  if (!g.target) throw Error('no target ' + context())
  if (g.board || g.heat || !g.here || g.step?.stunts || g.step?.race) return travel()
  if (g.step?.walk && g.inCar) {
    for (let i = 0; g.car.speed > 2.8 && i < 600; i++) {
      input.touch.brake = 1
      tick()
    }
    input.reset()
    g.vehicle()
    if (!g.inCar) inspections++
    return
  }
  if (!g.inCar && !g.step?.walk && g.task?.auto) {
    g.vehicle()
    return
  }
  input.press('interact')
  tick()
}
g.begin()
for (let n = 0; n < story.length; n++) {
  const mission = g.task || g.available[choice ? g.available.length - 1 : 0]
  assert(mission)
  if (!g.task) g.start(mission)
  for (let j = 0; j < 140 && g.panel !== 'result'; j++) play()
  assert.equal(g.panel, 'result', context())
  assert(g.s.done.includes(mission.id), context())
  assert(load('auto').s.done.includes(mission.id))
  objectives += mission.steps.length
  console.log(n + 1, mission.title, '·', Math.floor(g.s.distance), 'm · LV', g.lvl)
  g.show('play')
}
const restored = new Engine()
restored.begin('auto')
assert.equal(restored.s.done.length, story.length)
console.log('Complete. Saved and reloaded', restored.s.done.length, 'missions.')
console.log({
  choice,
  objectives,
  frames,
  inspections,
  bouts,
  checks,
  escapes,
  lines,
  decisions,
  retries,
  score: g.s.score,
  flags: g.s.flags,
})
