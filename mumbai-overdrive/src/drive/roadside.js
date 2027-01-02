// Geometry and collision share the exact same exposed deck perimeter.
import surfaces from './surfaces.json'
import { nearby, road, shift, gap, dir } from './world'
import { clamp } from '../game/util'
export { surfaces }

const buckets = new Map()
const cell = (x, z) => Math.floor(x / 24) * 1000 + Math.floor(z / 24)
export const rails = surfaces.rails.map(([x, z, u, v]) => {
  const a = { x, z },
    b = { x: u, z: v },
    d = gap(a, b)
  const s = { a, b, d, h: dir(a, b), dx: (u - x) / d, dz: (v - z) / d }
  // Store the rail in every cell intersecting an extended vehicle body.
  for (let i = Math.floor((Math.min(x, u) - 9) / 24); i <= Math.floor((Math.max(x, u) + 9) / 24); i++)
    for (let j = Math.floor((Math.min(z, v) - 9) / 24); j <= Math.floor((Math.max(z, v) + 9) / 24); j++) {
      const id = i * 1000 + j
      if (!buckets.has(id)) buckets.set(id, [])
      buckets.get(id).push(s)
    }
  return s
})
export function deckRails(p) {
  return buckets.get(cell(p.x, p.z))
}
export function pointOnRail(s, x, z) {
  const t = clamp((x - s.a.x) * s.dx + (z - s.a.z) * s.dz, 0, s.d)
  return { x: s.a.x + s.dx * t, z: s.a.z + s.dz * t }
}
export function safeExit(car) {
  const variants = [-1, 1].map((side) => shift(car, car.h, 0, side * (car.spec.W / 2 + 1.08)))
  for (const q of variants) {
    const r = road(q)
    if (r.d > r.e.w + (r.e.bridge ? -1.1 : 3.5)) continue
    if (deckRails(q)?.some((s) => gap(q, pointOnRail(s, q.x, q.z)) < 0.95)) continue
    if (
      nearby(q, 18, 'blocks').some(
        (b) => Math.abs(q.x - b.x) < b.w / 2 + 0.7 && Math.abs(q.z - b.z) < b.d / 2 + 0.7,
      )
    )
      continue
    if (nearby(q, 4, 'trees').some((t) => gap(t, q) < t.radius + 0.69)) continue
    return q
  }
  return null
}
// Five overlapping circles keep the nose, side panels and tail clear through
// turns. Resolve the normal component only, so a glancing hit keeps momentum.
export function trunkSet(body) {
  return nearby(body, 9, 'trees').filter(
    (o) => Math.abs(o.x - body.x) < 8 && Math.abs(o.z - body.z) < 8 && !o.mesh?.state,
  )
}
export function constrainBody(
  body,
  vehicle = true,
  solids = [],
  bars = deckRails(body),
  trunks = trunkSet(body),
  hitProp,
) {
  if (!bars?.length && !solids.length && !trunks.length) return 0
  const radius = vehicle ? body.spec.W * 0.51 + 0.07 : 0.39
  const extent = vehicle ? Math.max(0, body.spec.L * 0.5 - radius + 0.14) : 0
  const ax = Math.sin(body.h),
    az = Math.cos(body.h)
  let worst = 0
  const push = (dx, dz, need, along) => {
    const d = Math.hypot(dx, dz)
    if (d >= need - 1e-6 || d < 1e-8) return false
    const nx = dx / d,
      nz = dz / d,
      pen = need - d
    body.x += nx * pen
    body.z += nz * pen
    if (vehicle) {
      const vn = Math.min(0, body.vx * nx + body.vz * nz)
      if (vn < 0) {
        body.vx -= nx * vn * 1.014
        body.vz -= nz * vn * 1.014
        const steer = az * nx - ax * nz
        body.r = clamp(body.r * 0.72 + steer * along * -vn * 0.036, -1.55, 1.55)
        worst = Math.max(worst, -vn)
      }
    }
    return true
  }
  for (let pass = 0; pass < 8; pass++) {
    let hit = false
    for (let j = vehicle ? -2 : 0; j <= (vehicle ? 2 : 0); j++) {
      const k = j * 0.5 * extent
      const x = body.x + k * ax,
        z = body.z + k * az
      if (bars) {
        // Adjacent segments can overlap at the merge. Prioritise the deepest
        // penetration so a tiny contact cannot starve the rest of the joint.
        let best = Infinity,
          px = 0,
          pz = 0
        for (const s of bars) {
          const a = pointOnRail(s, x, z),
            dx = x - a.x,
            dz = z - a.z
          const d2 = dx * dx + dz * dz
          if (d2 < best) {
            best = d2
            px = dx
            pz = dz
          }
        }
        if (push(px, pz, radius + 0.34, k)) hit = true
      }
      for (const t of trunks) {
        if (t.mesh?.state) continue
        const xdist = x - t.x,
          zdist = z - t.z
        const r = radius + t.radius
        if (xdist * xdist + zdist * zdist >= r * r) continue
        const vx = body.vx,
          vz = body.vz
        if (push(xdist || 0.00001, zdist, r, k)) {
          hit = true
          if (vehicle && hitProp && Math.hypot(vx - body.vx, vz - body.vz) > (t.k > 0.69 ? 9 : 14))
            hitProp(t, vx, vz)
        }
      }
      for (const b of solids) {
        const dx = x - b.x,
          dz = z - b.z
        if (Math.abs(dx) > b.w / 2 + radius + 0.7 || Math.abs(dz) > b.d / 2 + radius + 0.7) continue
        let ex = dx - clamp(dx, -b.w / 2, b.w / 2),
          ez = dz - clamp(dz, -b.d / 2, b.d / 2)
        if (ex === 0 && ez === 0) {
          if (b.w / 2 - Math.abs(dx) < b.d / 2 - Math.abs(dz)) ex = Math.sign(dx || 1) * 0.001
          else ez = Math.sign(dz || 1) * 0.001
        }
        if (push(ex, ez, radius + 0.42, k)) hit = true
      }
    }
    if (!hit) break
  }
  return worst
}
