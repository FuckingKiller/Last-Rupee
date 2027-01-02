import assert from 'node:assert/strict'
const storage = new Map()
globalThis.localStorage = { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) }
globalThis.document = { exitPointerLock() {} }
const { Car, Engine, places: P, shift, dir, gap, route, input, road } = await import('../.playtest/test.mjs')
const g = new Engine()
g.begin(null, true)
const [a, b] = route(P.sea, P.span),
  h = dir(a, b)
const place = (d, l = 0) => shift(a, h, d, l)
const car = (id, d, l = 0) => new Car(id, '#ffbb55').put(place(d, l).x, place(d, l).z, h)
const row = (c, pace = 0) => ({ a, b, car: c, pace, parked: !pace })
g.populationTime = 30
g.vehicle()
const taxi = car('taxi', 10, 1.5)
g.traffic = [row(taxi)]
Object.assign(g.man, place(10, 3.2))
const own = g.car
assert.equal(g.nearbyRide.car, taxi)
g.vehicle()
assert(g.borrowed && g.car === taxi && g.traffic.some((t) => t.car === own))
input.keys.add('KeyW')
for (let i = 0; i < 25; i++) g.tick(1 / 30)
input.reset()
assert(g.car.speed > 2.5)
g.save()
g.begin('auto')
assert(g.borrowed && g.car.id === 'taxi')
g.call()
assert(!g.borrowed && g.car.id === 'rani')
g.begin()
g.vehicle()
g.traffic = [row(car('sedan', 9))]
Object.assign(g.man, place(9, 1.8))
g.vehicle()
assert(!g.inCar && g.lockedRide === 'Basanti')
g.begin(null, true)
g.populationTime = 100
const left = car('bus', 14),
  right = car('hatch', 14, 1)
g.traffic = [row(left), row(right)]
g.updateTraffic(0.016)
assert(gap(left, right) > 1.8)
g.car = car('rani', 14 - (left.spec.L + g.car.spec.L) / 2 + 0.4)
Object.assign(left, place(14))
Object.assign(right, place(14, 4))
g.car.vx = 16 * Math.sin(h)
g.car.vz = 16 * Math.cos(h)
g.cruise = true
g.updateTraffic(0.016)
assert(gap(left, g.car) > 4 && g.traffic[0].bounce > 0)
g.traffic = []
g.cruise = false
g.carAt(a, 'rani', b)
g.vehicle()
g.man = { ...place(2, 3), h, speed: 0 }
g.s.rep = 16
const w = { ...place(3.1, 3), id: 99, look: 'riderf', a, b, e: road(a).e, h, pace: 0 }
g.walkers = [w]
g.populationTime = 30
input.press('punch')
for (let i = 0; i < 12; i++) g.tick(0.025)
assert(w.down > 0 && g.s.rep === 13)
for (let i = 0; i < 250; i++) g.tick(0.025)
assert(!w.down && w.id === 99 && g.s.rep === 13)
g.inCar = true
Object.assign(w, place(1))
g.car.vx = 15 * Math.sin(h)
g.car.vz = 15 * Math.cos(h)
g.updateTraffic(0.016)
assert(w.down > 0 && g.s.rep === 10)
console.log(
  'Street car transfer, driving, save, recall, story lock, traffic pair separation, cruise collision, pedestrian strikes and recovery passed.',
)
