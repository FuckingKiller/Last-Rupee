import { walkSite } from './field-bot.mjs'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
const storage = new Map()
globalThis.localStorage = { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) }
globalThis.document = { exitPointerLock() {} }
await mkdir('.playtest', { recursive: true })
await build({
  stdin: {
    contents:
      "export * from './src/drive/side';export * from './src/drive/engine';export * from './src/drive/campaign';export * from './src/drive/world';export * from './src/game/input';export * from './src/game/score';export * from './src/drive/roadside';export * from './src/game/cars'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: '.playtest/test.mjs',
  loader: { '.mp3': 'empty' },
})
const {
  lastRide,
  Engine,
  load,
  input,
  story,
  all,
  places: P,
  route,
  dir,
  gap,
  lengthOf,
  contacts,
  date,
  gig,
  jobs,
  race,
  levelFor,
  difficulty,
} = await import('../.playtest/test.mjs')
const g = new Engine()
assert.equal(new Set(all.map((n) => n.i)).size, all.length)
let paths = 0,
  mileage = 0
for (const a of all)
  for (const b of all)
    if (a !== b) {
      const r = route(a, b)
      assert(r.length >= 2 && gap(r.at(-1), b) < 1, a.id + ' -> ' + b.id)
      paths++
    }
console.log(paths, 'connected directed pairs')
g.begin()
assert(g.bus && gap(g.car, g.bus.car) > 15)
assert.equal(g.car.id, 'rani')
assert(!g.canBoost)
assert(!g.save('1'))
function tick(t) {
  for (let i = 0; i < t; i++) g.tick(1 / 30)
}
input.keys.add('KeyW')
tick(60)
input.keys.clear()
assert(g.car.speed > 5)
console.log('Throttle distance', g.s.distance)
for (let i = 0; i < 2; i++) {
  g.assist()
  assert(g.cruise)
  let num = 0
  while (g.cruise && num++ < 2200) g.tick(0.033)
  assert(!g.cruise, 'first drive not progressing')
}
assert(!g.bus)
assert.equal(g.dialog?.set, 'shelter')
while (g.dialog) g.next()
assert.equal(g.panel, 'result')
assert.equal(g.s.cash, 851)
assert.equal(g.s.rep, 5)
assert.equal(g.lvl, 2)
g.show('play')
g.carAt(P.home, 'rani', P.tea)
g.s.hour = 22
g.sleep('1')
assert.equal(load('1').s.hour, 4)
assert.equal(load('1').s.day, 2)
g.s.cash += 20
g.save()
assert.notEqual(load('1').s.cash, load().s.cash)
g.begin('1')
assert.equal(g.s.cash, 851)
g.start(story[1])
g.save()
g.begin('auto')
assert.equal(g.selected?.id, story[1].id)
assert.equal(g.pin.id, story[1].from)
g.navigate(null)
assert(!g.selected)
g.s.car = 'sedan'
g.start(story[1], true)
const first = []
while (g.dialog) {
  first.push(g.dialog.text)
  g.next()
}
assert.equal(new Set(first).size, 7)
assert.deepEqual(g.s.met, ['meher'])
g.begin('auto')
assert.equal(g.car.id, 'rani')
assert.equal(g.guest, 'meher')
g.quitRun(false)
g.begin('1')
g.invite('meher', P.mall)
tick(76)
assert(!g.board)
g.save()
g.begin('auto')
assert.equal(g.companion, 'meher')
g.begin('1')
assert(!g.companion)
function simulate(m) {
  g.carAt(P[m.from], g.s.car, P.tea)
  g.start(m)
  if (g.panel === 'conference') g.confirmInvitation()
  assert(g.task?.id === m.id, 'Failed start ' + m.title)
  while (g.dialog) g.next()
  if (m.race) {
    const vehicle = g.car.id
    const home = { x: g.p.x, z: g.p.z }
    g.car.x += 72
    g.timer = 0.01
    g.tick(0.033)
    assert.equal(g.panel, 'fail')
    g.quitRun(true)
    assert.equal(g.car.id, vehicle)
    assert(gap(g.p, home) < 0.01)
    if (m.loan) {
      assert.equal(g.car.id, 'sport')
      assert(g.canBoost)
    }
  }
  let safety = 0
  while (g.task && safety++ < 18) {
    assert.notEqual(g.panel, 'fail', m.id)
    const s = g.step,
      p = P[s.p]
    mileage += lengthOf(route(g.p, p))
    if (g.board > 0) tick(74)
    if (s.stunts) {
      for (let i = 0; i < 10; i++) {
        g.stun = 0
        g.trick(100, 'test', false)
      }
      g.tick(0.033)
      continue
    }
    if (g.heat) {
      g.cops.forEach((o) => {
        o.x = g.p.x + 500
      })
      g.heat = 0
      g.cops = []
    }
    g.car.put(p.x, p.z, g.car.h)
    if (s.race) {
      g.tick(0.033)
      continue
    }
    if (s.walk && g.inCar) g.vehicle()
    g.interact()
    if (g.fight) {
      for (let j = 0; j < 2200 && g.fight; j++) {
        input.touch.block = !!g.fight.wind
        if (!input.touch.block && j % 9 === 0) input.press('punch')
        g.tick(1 / 60)
      }
      assert(!g.fight && g.panel !== 'fail', '3D fight ' + m.id)
    }
    if (s.walk && !g.inCar) g.vehicle()
    if (g.panel === 'shop') {
      assert.equal(s.buy, 'clean')
      g.s.closet.push('clean')
      g.s.cash -= 400
      g.advance()
    } else if (g.panel === 'decision') g.choose(0)
    else if (g.field) {
      walkSite(g, input, dir, () => g.tick(1 / 30))
      if (!g.inCar && g.playing) g.call()
    }
  }
  while (g.dialog) g.next()
  assert(
    !g.task,
    m.title +
      JSON.stringify([g.index, g.here, g.field, g.panel, g.inCar, g.board, g.toast, g.step, g.p.x, g.p.z]),
  )
  assert.equal(g.panel, 'result', m.id)
  g.show('play')
}
while (g.available.length) {
  const m = g.available[0]
  simulate(m)
  if (m.id === 'axle') assert(!g.s.gear.includes('nitro'))
  if (m.id === 'pressure') assert(g.canBoost)
}
assert.equal(g.s.done.length, story.length)
console.log(
  'Campaign',
  g.s.done.length,
  'missions,',
  mileage.toFixed(0),
  'metres in legs,',
  g.s.cash,
  'rupees',
)
for (const id of contacts) for (let i = 0; i < 3; i++) simulate(date(id, i))
for (const j of jobs) simulate(gig(j[0], 1, 'radio'))
assert.equal(g.s.gigs, 10)
assert(difficulty(10).clock < difficulty(1).clock)
console.log('Outings', g.s.dates, 'jobs', g.s.gigs, 'score', g.s.score, 'level', levelFor(g.s.score))
g.begin('auto')
assert.equal(g.s.gigs, 10)
assert(g.s.done.includes('encore') && g.s.styles.sunita.outfit >= 2)
simulate(lastRide)
assert.equal(g.s.gigs, 11)
console.log('Last ride home complete. Sunita’s final appearance and the additional two-stop job verified.')
g.s.hour = 20
g.s.owned.push('tea')
g.pass(6)
assert.equal(g.s.earnings, 350)
g.carAt(P.sea, 'sport', P.span)
g.multi = { idx: 1, start: Date.now() - 5000, finish: 0 }
g.repath()
for (const k of race.slice(1)) {
  g.car.put(P[k].x, P[k].z, 0)
  g.tick(0.03)
}
assert(g.multi.finish >= 5000 && g.panel === 'podium')
console.log('Race finish verified. Save slots verified.')
