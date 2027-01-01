import { Car } from '../game/cars'
import { places as P, shift, route, mix, gap, dir, lengthOf } from './world'
import { dampAngle, clamp } from '../game/util'
import { constrainBody } from './roadside'

// The same bus seen in the opening leads the first rescue across both legs.
// Pace it by the driver's actual progress along this particular road, never
// by elapsed wall time. Reversing, opening the phone or stopping is safe.
export function reliefBus() {
  const points = [...route(P.sea, P.span), ...route(P.span, P.worli).slice(1)]
  const segments = []
  let d = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      len = gap(a, b)
    if (len <= 0.001) continue
    segments.push({ a, b, len, d, h: dir(a, b) })
    d += len
  }
  const total = lengthOf(points)
  const car = new Car('bus', '#ce3430')
  car.role = 'traffic'
  let cursor = 0
  function at(s) {
    const e = segments.find((e) => e.d + e.len >= s) || segments.at(-1)
    return mix(e.a, e.b, clamp((s - e.d) / e.len, 0, 1))
  }
  return {
    car,
    update(p, dt = 0) {
      let error = Infinity,
        along = 0
      for (const e of segments) {
        const t = clamp(
          ((p.x - e.a.x) * (e.b.x - e.a.x) + (p.z - e.a.z) * (e.b.z - e.a.z)) / (e.len * e.len),
          0,
          1,
        )
        const dist = gap(mix(e.a, e.b, t), p)
        if (dist < error) {
          error = dist
          along = e.d + e.len * t
        }
      }
      const destination = Math.min(total - 4, along + 24 + Math.min(11, p.speed * 0.54))
      const ds = clamp(destination - cursor, 0, dt * 32)
      cursor = dt ? cursor + ds : destination
      const h = dir(at(cursor - 3.4), at(cursor + 3.4))
      const heading = dt ? dampAngle(car.h, h, 8, dt) : h
      const q = shift(at(cursor), heading, 0, -3.05)
      car.put(q.x, q.z, heading)
      car.spin += ds / 0.46
      car.brakeLit = ds <= 0.005 ? 1 : 0
      car.lights = 1
      constrainBody(car)
    },
  }
}
