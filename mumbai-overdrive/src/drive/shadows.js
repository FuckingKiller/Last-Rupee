// Shadow silhouettes in world space for systems with no WebGL shadow sampler.
// A projected edge sweeps out one quadrilateral. The rasterizer clips it
// against rendered objects and limits the amount of darkening per pixel.
import { nearby, gap } from './world'
export function groundShadows(p, cars, cast, daylight = true) {
  const quads = []
  const edge = (x, z, a, b, dx, dz) => quads.push([x, z, a, b, a + dx, b + dz, x + dx, z + dz])
  function patch(x, z, h, w, d) {
    const dx = Math.cos(h) * w,
      dz = -Math.sin(h) * w
    const nx = Math.sin(h) * d,
      nz = Math.cos(h) * d
    edge(x - dx - nx, z - dz - nz, x + dx - nx, z + dz - nz, nx * 2, nz * 2)
  }
  function disc(x, z, w, d) {
    let a = x + w,
      b = z
    for (let i = 1; i <= 12; i++) {
      const c = x + w * Math.cos((i * Math.PI) / 6),
        e = z + d * Math.sin((i * Math.PI) / 6)
      quads.push([a, b, c, e, x, z, x, z])
      a = c
      b = e
    }
  }
  if (daylight) {
    for (const b of nearby(p, 84, 'blocks')) {
      if (gap(p, b) > 82) continue
      const x = b.x + b.w * 0.5,
        z = b.z - b.d * 0.5,
        h = Math.min(b.h, 48)
      edge(x, z, x, z + b.d, h * 0.53, -h * 0.19)
      edge(x, z, x - b.w, z, h * 0.53, -h * 0.19)
    }
    for (const t of nearby(p, 40, 'trees')) {
      if (gap(p, t) > 40 || t.mesh?.state) continue
      edge(t.x, t.z - 0.1, t.x, t.z + 0.1, 3.2 * t.size, -1.15 * t.size)
      if (t.k < 0.69) disc(t.x + 3.1 * t.size, t.z - 1.1 * t.size, 1.4 * t.size, 1.18 * t.size)
    }
  }
  for (const c of cars)
    if (gap(c, p) < 48) {
      const auto = c.id === 'rani' || c.id === 'auto'
      patch(
        c.x + (daylight ? 0.32 : 0),
        c.z - (daylight ? 0.14 : 0),
        c.h,
        auto ? 0.92 : 1.18,
        auto ? 1.51 : c.id === 'bus' ? 4.4 : 2.26,
      )
    }
  for (const a of cast.values())
    if (a.body.root.visible) {
      const { x, z } = a.body.root.position
      disc(x + 0.15, z, 0.44, 0.27)
      if (daylight) disc(x + 0.68, z - 0.16, 0.48, 0.21)
    }
  return quads
}
