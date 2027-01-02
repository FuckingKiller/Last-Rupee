import { rails } from './roadside'
import { nearby, edges, shift, seaLink, gap, road, mix, places as P } from './world'
export const bridge = [],
  bridgeLights = []
const add = (a, b, ya, yb, w, c) => bridge.push({ a, b, ya, yb, w, c, mid: mix(a, b, 0.5) })
for (const { a, b, d, h } of rails) {
  add(a, b, 0.27, 0.27, 0.54, '#b3aaa2')
  add(a, b, 0.86, 0.86, 0.1, '#ded8c5')
  add(a, b, 0.63, 0.63, 0.06, '#7e8182')
  for (let i = 0; i < d; i += 4) {
    const p = shift(a, h, i)
    add(p, p, 0.29, 0.91, 0.11, '#4c5055')
  }
  if (d > 14) {
    const p = shift(a, h, d / 2)
    add(p, p, 0, 7, 0.115, '#3c4551')
    const arm = mix(p, road(p).pt, 0.2)
    add(p, arm, 6.9, 7.45, 0.115, '#39464e')
    add(arm, mix(arm, road(p).pt, 0.09), 7.45, 7.45, 0.23, '#ffd793')
    const tip = mix(arm, road(p).pt, 0.045)
    bridgeLights.push({ ...tip, h: Math.atan2(arm.x - p.x, arm.z - p.z) })
  }
}
// Only the long, straight, unobstructed section can have cable anchors.
const towers = seaLink.filter((e) => e.mid.z > -469 && e.mid.z < -137 && e.bridge)
for (const i of [2, Math.floor(towers.length * 0.5), towers.length - 3]) {
  const e = towers[i]
  if (!e) continue
  for (const side of [-1, 1]) {
    const foot = shift(e.mid, e.h, 0, side * 10.86),
      top = shift(e.mid, e.h, 0, side * 3)
    add(foot, top, -2, 42, 1.65, '#e4d0b8')
    add(shift(foot, e.h, 0, side * 0.53), shift(top, e.h, 0, side * 0.53), 0, 42, 0.24, '#b2917c')
    add(top, top, 42, 42.6, 0.38, '#f44b29')
    for (const d of [-1, 1])
      for (let k = 2; k <= 14; k++) {
        const end = shift(foot, e.h, d * k * 4.25)
        add(mix(foot, top, (25 + k * 1.17) / 42), end, 25 + k * 1.17, 0.54, 0.068, '#adb2b4')
      }
  }
  add(shift(e.mid, e.h, 0, -7.4), shift(e.mid, e.h, 0, 7.4), 15, 15, 1.15, '#d2c2aa')
}
export function camera(g) {
  const look = g.yaw + (g.board ? Math.sin((g.board / 2.4) * Math.PI) * 1.25 : 0)
  let d = (g.inCar ? (g.car.id === 'rani' ? 6.1 : Math.max(7.1, g.car.spec.L * 0.5 + 5)) : 4.35) * g.zoom
  // Sweep the boom outward from the player. Leave clearance for the near plane.
  const blocks = nearby(g.p, d + 20, 'blocks')
  for (let t = 0.55; t <= d + 0.22; t += 0.22) {
    const q = shift(g.p, look, -t)
    if (blocks.some((b) => Math.abs(q.x - b.x) < b.w / 2 + 0.48 && Math.abs(q.z - b.z) < b.d / 2 + 0.48)) {
      d = Math.max(g.inCar ? 1.6 : 0.72, t - 0.38)
      break
    }
  }
  // Shorten immediately to stay out of walls. Ease back out across gaps
  // instead of snapping to full length between neighbouring facades.
  const delta = Math.min(0.09, Math.max(0, g.time - (g.camAt ?? g.time)))
  g.camAt = g.time
  d = g.camD = Math.min(d, (g.camD ?? d) + delta * 4.8)
  const tilt = g.pitch
  const h = (g.inCar ? 2.88 : 1.94) + d * Math.max(-0.14, tilt * 0.9)
  const eye = shift(g.p, look, -d)
  return { eye, yaw: look, h, d, tilt, fov: 60 + Math.min(4, g.car.speed * 0.14) }
}
export const guidePoint = (g, n = 30) => g.path.find((p) => gap(g.p, p) > n) || g.target

// A scaled basalt triumphal arch at Apollo Bunder. Pillars, arches and parapets
// share the same beam list as the bridge in both renderers.
{
  const origin = shift(P.jetty, 0.66, 0, -23)
  const at = (x, d = 0) => shift(origin, 0.66, x, d)
  const stone = '#be9564',
    trim = '#ecc383',
    dark = '#846344'
  const beam = (x, y, u, v, width, color, d = 0) => add(at(x, d), at(u, d), y, v, width, color)
  const arch = (x, y, r, z, width) => {
    for (let n = 0; n < 24; n++) {
      const a = (n * Math.PI) / 24,
        b = ((n + 1) * Math.PI) / 24
      beam(
        x + r * Math.cos(a),
        y + r * Math.sin(a),
        x + r * Math.cos(b),
        y + r * Math.sin(b),
        width,
        n % 2 ? stone : trim,
        z,
      )
    }
  }
  for (const z of [-2.3, 2.3]) {
    for (const s of [-1, 1]) {
      for (const x of [s * 5.9, s * 11.4]) {
        const h = Math.abs(x) < 8 ? 17 : 14
        beam(x, 0, x, h, 2.6, stone, z)
        for (const y of [0.8, 7, h - 1, h]) beam(x - 1.56, y, x + 1.56, y, 0.42, trim, z)
        for (const t of [-1, 1]) beam(x + t * 0.82, h, x + t * 0.82, h + 1.7, 0.28, stone, z)
        beam(x - 1.32, h + 1.7, x + 1.32, h + 1.7, 0.52, dark, z)
        for (let i = 0; i < 6; i++)
          beam(x - 1.33 + i * 0.18, h + 2 + i * 0.22, x + 1.33 - i * 0.18, h + 2 + i * 0.22, 0.4, stone, z)
        beam(x, h + 3, x, h + 4.1, 0.16, dark, z)
      }
      arch(s * 8.65, 7, 1.89, z, 0.74)
      beam(s * 6.7, 10.6, s * 10.65, 10.6, 2.75, stone, z)
      for (const y of [12.15, 12.68]) beam(s * 6.7, y, s * 11, y, 0.36, trim, z)
    }
    arch(0, 7, 5.06, z, 1.55)
    beam(-5, 13.8, 5, 13.8, 2.82, stone, z)
    for (const y of [14.8, 15.4, 16.45]) beam(-5, y, 5, y, 0.39, y === 15.4 ? dark : trim, z)
    for (let x = -4.5; x <= 4.5; x += 0.6) beam(x, 15.4, x, 16.3, 0.33, stone, z)
  }
  for (const x of [-11.4, -5.9, 5.9, 11.4]) add(at(x, -2.4), at(x, 2.4), 12, 12, 2.55, stone)
  add(at(-14), at(14), -0.65, -0.65, 2.3, dark)
}
// The promenade runs on the water side of the road.
for (const e of edges)
  if (e.name === 'Marine Drive' && gap(P.drive, e.mid) < 360) {
    const s = Math.cos(e.h) > 0 ? 1 : -1
    const path = (i) => shift(e.a, e.h, i, s * (e.w + 2.25))
    add(path(-0.3), path(e.d + 0.3), 0.32, 0.32, 0.65, '#988b7f')
    add(path(0), path(e.d), 0.75, 0.75, 0.15, '#ffd59e')
    for (let n = 0; n < e.d; n += 11) {
      const p = path(n)
      add(p, p, 0.3, 3.2, 0.14, '#152c38')
      add(p, p, 3.22, 3.65, 0.37, '#ffdd8b')
    }
  }
