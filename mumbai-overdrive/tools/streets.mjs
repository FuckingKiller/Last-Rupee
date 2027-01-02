// Requires tools/verify.mjs to build the same runtime bundle used by the bots.
import assert from 'node:assert/strict'
const storage = new Map()
globalThis.localStorage = { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) }
globalThis.document = { exitPointerLock() {} }
const {
  frontages,
  fixtures,
  curbClearance,
  Engine,
  trees,
  Car,
  shift,
  dir,
  gap,
  road,
  constrainBody,
  places: P,
  nodes,
  story,
  load,
  input,
} = await import('../.playtest/test.mjs')
assert(nodes.every((n) => n.links.length >= 2))
assert(trees.length > 250)
console.log(frontages.length, 'surveyed frontage signs,', fixtures.length, 'street and beach props')
for (const f of frontages)
  for (let x = -3.3; x <= 3.3; x += 0.3) assert(curbClearance(shift(f, f.h, x)) >= 1.12)
for (const t of fixtures) assert(curbClearance(t) > t.radius)
let knocks = 0
for (const t of trees) {
  const r = road(t)
  assert(r.d > r.e.w + 1.1)
  const h = dir(r.pt, t),
    o = shift(t, h, -0.15)
  const man = { ...o, h }
  constrainBody(man, false, [], [], [t])
  assert(gap(man, t) >= 0.39 + t.radius - 0.001)
  const c = new Car('rani', '#ffaa00').put(r.pt.x, r.pt.z, h)
  c.vx = Math.sin(h) * 22
  c.vz = Math.cos(h) * 22
  let impact = 0,
    fallen = false
  for (let i = 0; i < 90 && !fallen; i++) {
    c.x += c.vx / 90
    c.z += c.vz / 90
    impact = Math.max(
      impact,
      constrainBody(c, true, [], [], [t], (object) => {
        assert.equal(object, t)
        fallen = true
      }),
    )
  }
  assert(impact > 14 && fallen)
  knocks++
}
console.log(
  nodes.length,
  'road nodes, no dead ends.',
  knocks,
  'tree clearances and on-foot and vehicle impacts passed.',
)
const g = new Engine()
g.begin(null, true)
for (const label of ['Speed run', 'Close call', 'Drift', 'Traffic hit']) {
  g.trick(150, label, label === 'Traffic hit')
  assert.equal(g.s.score, 0)
  assert.equal(g.s.rep, 0)
}
g.damage(21)
const condition = g.condition,
  hp = g.s.hp
assert(hp < 100 && condition < 100)
g.damage(24)
assert.equal(g.condition, condition)
assert.equal(g.s.hp, hp)
g.carAt(P.home, 'rani', P.tea)
g.s.hour = 21.25
assert(!g.save('1'))
g.heat = 1
g.sleep('1')
assert.equal(load('1'), null)
assert.equal(g.s.hour, 21.25)
g.heat = 0
g.sleep('1')
assert.equal(g.s.hp, 100)
assert.equal(g.condition, Math.min(condition + 20, 100))
assert.equal(g.s.day, 2)
assert.equal(g.s.hour, 3.25)
assert.equal(g.saveLabel, 'Slot 1 saved')
assert(g.savedFor > 0)
const cash = g.s.cash
g.damageWait = 0
g.s.condition.rani = 1
g.damage(23)
assert(gap(g.p, P.garage) < 1 && g.condition === 55)
assert.equal(g.s.hour, 5.25)
assert.equal(g.s.cash, cash)
assert.equal(g.saveLabel, 'Autosaved')
assert.equal(load('1').s.hour, 3.25)
assert.equal(load().s.hour, 5.25)
const old = load('1')
delete old.s.condition
delete old.s.hp
delete old.roads
old.s.rep = 53
old.s.cash = 7348
old.p = { x: P.tea.x + 15, z: P.tea.z + 13, h: 0.29 }
storage.set('mumbai-overdrive-night-service-auto', JSON.stringify(old))
g.begin('auto')
assert(road(g.p).d < 0.01 && g.s.hp === 100 && g.condition === 100)
assert.equal(g.s.cash, 7348)
assert.equal(g.s.rep, 53)
console.log(
  'No free-roam points, impact cooldown, sleep restrictions, overnight recovery, tow, independent saves, status and 0.3 migration passed.',
)
const mission = story.find((m) => m.steps.some((st) => st.test === 'Focus'))
g.s.rep = 200
g.start(mission, true)
g.skipScene()
g.index = g.task.steps.findIndex((s) => s.test === 'Focus')
g.carAt(P[g.step.p], 'rani', P.home)
g.startStep()
g.board = 0
if (g.step.walk) g.vehicle()
g.interact()
assert(g.field && !g.inCar)
for (let i = 0; i < 300 && !g.here; i++) {
  const a = dir(g.p, g.target) - g.yaw
  input.touch.x = -Math.sin(a)
  input.touch.y = Math.cos(a)
  g.tick(1 / 30)
}
input.reset()
g.interact()
assert.equal(g.field.i, 1)
const where = { ...g.p },
  parked = { ...g.car }
g.begin('auto')
assert(!g.inCar && g.field.aim && g.field.i === 1 && gap(g.p, where) < 0.01 && gap(g.car, parked) < 0.01)
assert.equal(g.task.id, mission.id)
console.log(
  'On-foot investigation resumed at the camera position, with its parked vehicle and aim task intact.',
)
// A field stop and a timed leg both survive a newer periodic autosave.
g.man.x += 3
g.save()
g.begin('auto')
g.fail('test')
g.retry()
assert(g.field.aim && g.field.i === 1 && gap(g.p, where) < 0.01)
g.begin()
g.carAt(P.span, 'rani', P.worli)
g.advance()
assert.equal(g.index, 1)
const start = g.s.cash
g.car.x += 12
g.s.condition.rani = 1
g.damage(24)
assert.equal(g.panel, 'fail')
g.repair()
assert(g.playing && g.index === 1 && g.condition === 60 && g.s.cash === start)
g.begin('auto')
g.fail('test')
g.retry()
assert.equal(g.index, 1)
assert(gap(g.car, P.span) < 0.1 && g.s.cash === start && g.condition === 100 && g.bus)
assert.strictEqual(g.step.p, 'worli')
g.s.hour = 22
assert.equal(g.payout({ job: true, pay: 100 }), 125)
g.s.hour = 7
assert.equal(g.payout({ job: true, pay: 100 }), 100)
console.log('Field and bus checkpoints survive reload, roadside patch keeps the leg, night bonus verified.')
