import assert from 'node:assert/strict'
globalThis.localStorage = { getItem: () => null }
globalThis.document = { exitPointerLock() {} }
const {
  Car,
  road,
  rails,
  shift,
  dir,
  mix,
  gap,
  constrainBody,
  deckRails,
  pointOnRail,
  safeExit,
  edges,
  Engine,
  input,
  story,
} = await import('../.playtest/test.mjs')
let hits = 0,
  nearest = Infinity,
  walkable = 0,
  railChecks = 0,
  deflected = 0
for (const s of rails) {
  const aim = mix(s.a, s.b, 0.5)
  const source = road(aim).pt
  const h = dir(source, aim)
  for (const type of ['rani', 'sport']) {
    // 108 km/h towards the exposed perimeter from the road. Keep collision
    // integration separate from throttle so loss of speed is a measured result.
    const c = new Car(type, '#dcad01').put(source.x, source.z, h)
    const start = gap(c, aim)
    c.vx = Math.sin(h) * 30
    c.vz = Math.cos(h) * 30
    let worst = 0,
      progress = 0
    for (let i = 0; i < Math.ceil(3 * start) + 18; i++) {
      c.x += c.vx / 90
      c.z += c.vz / 90
      worst = Math.max(worst, constrainBody(c))
      progress = Math.max(progress, (c.x - source.x) * Math.sin(h) + (c.z - source.z) * Math.cos(h))
      assert(Number.isFinite(c.x + c.z + c.r + c.vz + c.vx))
      const bars = deckRails(c) || []
      // Test physical separation along the entire five-disc hull. A glancing
      // hit can pass the tangent to the target without ever crossing a rail.
      const radius = c.spec.W * 0.51 + 0.07,
        extent = c.spec.L * 0.5 - radius + 0.14
      for (let j = -2; j <= 2; j++) {
        const q = shift(c, c.h, j * 0.5 * extent)
        for (const e of bars) {
          const clearance = gap(q, pointOnRail(e, q.x, q.z)) - radius
          nearest = Math.min(nearest, clearance)
          assert(clearance >= 0.3, 'body touches a rail at ' + JSON.stringify(q))
          railChecks++
        }
      }
    }
    assert(worst > 0, 'no impact ' + JSON.stringify(aim))
    if (progress >= start) deflected++
    hits++
  }
}
for (const e of edges.filter((e) => e.bridge)) {
  const c = new Car('rani', '#ff9900').put(e.mid.x, e.mid.z, e.h)
  const p = safeExit(c)
  assert(p && gap(p, c) < 5)
  assert(!constrainBody(c))
  walkable++
}
console.log(
  hits,
  '108 km/h perimeter approaches across',
  rails.length,
  'rails,',
  walkable,
  'bridge midpoints pass entry, exit and centre tests. Minimum hull gap to rail axis',
  nearest.toFixed(3),
  'm.',
  railChecks,
  'local clearance checks and',
  deflected,
  'glancing deflections passed the aim point laterally.',
)
const g = new Engine()
g.begin(null, true)
input.touch.y = 1
assert(!input.drive().thr && !input.drive().brk, 'stick must leave pedals alone')
input.touch.gas = 1
assert.equal(input.drive().thr, 1)
input.reset()
g.start(
  story.find((m) => m.id === 'rings'),
  true,
)
g.skipScene()
g.interact()
assert(g.fight)
for (let i = 0; i < 950 && g.playing; i++) g.tick(1 / 30)
assert.equal(g.panel, 'fail')
const where = g.checkpoint.p
g.quitRun(true)
assert(gap(g.p, where) < 0.02 && g.inCar && !g.fight)
g.interact()
assert(g.fight && g.fight.hp === 100)
input.keys.add('KeyK')
for (let i = 0; i < 90; i++) g.tick(1 / 30)
assert(g.fight.hp === 100)
input.reset()
input.press('punch')
for (let i = 0; i < 10; i++) g.tick(1 / 30)
assert(g.fight.enemy < 100)
console.log('Guard, damage, loss, retry from original ring and full health restore passed.')
