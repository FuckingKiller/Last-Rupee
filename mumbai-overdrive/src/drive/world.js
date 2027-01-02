import data from './streets.json'
import shore from './shore.json'
import blocks from './buildings.json'
import { clamp, mulberry, wrapAngle } from '../game/util'
export { shore }
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const dir = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)
export const shift = (p, a, d, l = 0) => ({
  x: p.x + Math.sin(a) * d - Math.cos(a) * l,
  z: p.z + Math.cos(a) * d + Math.sin(a) * l,
})
export const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
export const mumbai = (lat, lng) => ({ x: (lng - 72.835) * 21000, z: (19.015 - lat) * 22200 })
const s = 80,
  key = (x, z) => Math.floor(x / s) * 1000 + Math.floor(z / s)
const grid = new Map()
function cell(p) {
  const k = key(p.x, p.z)
  if (!grid.has(k)) grid.set(k, { nodes: [], edges: [], blocks: [], trees: [] })
  return grid.get(k)
}
export function nearby(p, r, type) {
  const a = []
  for (let i = Math.floor((p.x - r) / s); i <= Math.floor((p.x + r) / s); i++)
    for (let j = Math.floor((p.z - r) / s); j <= Math.floor((p.z + r) / s); j++) {
      const c = grid.get(i * 1000 + j)
      if (c) a.push(...c[type])
    }
  return a
}
export const nodes = data.n.map(([x, z], i) => {
  const n = { x, z, i, links: [] }
  cell(n).nodes.push(n)
  return n
})
export const edges = data.e.map(([i, j, w, t, bridge], id) => {
  const a = nodes[i],
    b = nodes[j],
    d = gap(a, b),
    name = data.t[t],
    e = { a, b, d, w, id, h: dir(a, b), name, bridge, mid: mix(a, b, 0.5) }
  a.links.push({ v: b, e })
  b.links.push({ v: a, e })
  cell(e.mid).edges.push(e)
  return e
})
export const buildings = blocks.map(([x, z, w, d, h, k]) => {
  const b = { x, z, w, d, h, k }
  cell(b).blocks.push(b)
  return b
})
export function nearest(p) {
  const l = nearby(p, 60, 'nodes')
  let best = Infinity,
    out
  for (const n of l.length ? l : nodes) {
    const d = gap(p, n)
    if (d < best) {
      best = d
      out = n
    }
  }
  return out
}
export function road(p) {
  let best = Infinity,
    edge,
    pt
  for (const e of nearby(p, 55, 'edges')) {
    const { a, b, d } = e,
      q = mix(a, b, clamp(((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (d * d), 0, 1))
    const m = gap(p, q)
    if (m < best) {
      best = m
      edge = e
      pt = q
    }
  }
  if (!pt) {
    const n = nearest(p)
    return { pt: n, d: gap(p, n), e: n.links[0].e }
  }
  return { pt, d: best, e: edge }
}
// A* on the same connected street graph used by traffic, maps and navigation.
export function route(p, q) {
  const start = road(p),
    end = road(q)
  const fixed = (r, v) => (gap(r.e.a, v) < 0.1 ? r.e.a : gap(r.e.b, v) < 0.1 ? r.e.b : null)
  const from = fixed(start, p),
    dest = fixed(end, q)
  if (start.e === end.e && (!from || !dest)) return from ? [from, end.pt] : [end.pt]
  const open = new Set(from ? [from] : [start.e.a, start.e.b])
  const goals = new Set(dest ? [dest] : [end.e.a, end.e.b])
  const prev = new Map(),
    cost = new Map(),
    f = new Map()
  for (const n of open) {
    cost.set(n, gap(n, p))
    f.set(n, cost.get(n) + gap(n, end.pt))
  }
  let tail
  while (open.size) {
    let head,
      score = Infinity
    for (const n of open)
      if (f.get(n) < score) {
        score = f.get(n)
        head = n
      }
    if (goals.has(head)) {
      tail = head
      break
    }
    open.delete(head)
    const last = prev.get(head)
    const incoming = last ? dir(last, head) : gap(head, p) > 4 ? dir(p, head) : null
    for (const { v, e } of head.links) {
      const bend = incoming === null ? 0 : Math.abs(wrapAngle(e.h + (e.a === head ? 0 : Math.PI) - incoming))
      const d = cost.get(head) + e.d + Math.max(0, bend - 0.36) * 3.4
      if (d < (cost.get(v) ?? Infinity)) {
        prev.set(v, head)
        cost.set(v, d)
        f.set(v, d + gap(v, end.pt))
        open.add(v)
      }
    }
  }
  const out = dest || gap(tail, end.pt) < 0.1 ? [] : [end.pt]
  for (let n = tail; n; n = prev.get(n)) out.push(n)
  return out.reverse()
}
export const lengthOf = (a) => a.reduce((v, n, i) => (i ? v + gap(a[i - 1], n) : 0), 0)
const rng = mulberry(2948)
// The land mesh and walkable land use the same coastal polygons. A verge
// inside the city is not a wall. Only stop the player at the water.
export function dryLand(p) {
  for (const ring of shore) {
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i],
        b = ring[j]
      if (a[1] > p.z !== b[1] > p.z && p.x < ((b[0] - a[0]) * (p.z - a[1])) / (b[1] - a[1]) + a[0])
        inside = !inside
    }
    if (inside) return true
  }
  return false
}
export const trees = []
for (const e of edges) {
  if (e.d < 14 || e.bridge) continue
  for (let side of [-1, 1]) {
    const p = shift(e.a, e.h, e.d * (0.3 + rng() * 0.4), side * (e.w + 1.65))
    const curb = road(p)
    if (
      curb.d < curb.e.w + 1.24 ||
      nearby(p, 22, 'edges').some((l) => {
        const t = clamp(
          ((p.x - l.a.x) * (l.b.x - l.a.x) + (p.z - l.a.z) * (l.b.z - l.a.z)) / (l.d * l.d),
          0,
          1,
        )
        return gap(mix(l.a, l.b, t), p) < l.w + 1.12
      })
    )
      continue
    // Leave the turning fan clear at junctions. This includes the road-side
    // tree at the Mahim checkpoint which used to snag sharp right turns.
    if (nearby(p, 19, 'nodes').some((n) => n.links.length > 2 && gap(p, n) < 17.5)) continue
    if (nearby(p, 5, 'trees').some((t) => gap(t, p) < 5.8)) continue
    const t = { ...p, k: rng(), size: 0.74 + rng() * 0.65, h: e.h - side * 1.57 }
    t.radius = (t.k > 0.69 ? 0.18 : t.k > 0.48 ? 0.29 : 0.26) * t.size
    cell(t).trees.push(t)
    trees.push(t)
  }
}
export function nextStreet(a, b, heading) {
  const best = b.links
    .filter((l) => l.v !== a)
    .sort((i, j) => Math.abs(wrapAngle(dir(b, i.v) - heading)) - Math.abs(wrapAngle(dir(b, j.v) - heading)))
  return best.length ? best[Math.random() < 0.82 ? 0 : Math.floor(Math.random() * best.length)].v : a
}
export const districtList = [
  ['Andheri', 19.118, 72.846],
  ['Juhu', 19.099, 72.827],
  ['Santacruz', 19.08, 72.844],
  ['Bandra', 19.055, 72.832],
  ['BKC', 19.065, 72.867],
  ['Dharavi', 19.043, 72.857],
  ['Mahim', 19.033, 72.841],
  ['Dadar', 19.016, 72.843],
  ['Worli', 19.006, 72.817],
  ['Lower Parel', 18.997, 72.832],
  ['Byculla', 18.977, 72.834],
  ['Mazgaon', 18.97, 72.847],
  ['Malabar Hill', 18.955, 72.798],
  ['Girgaon', 18.955, 72.818],
  ['Fort', 18.934, 72.834],
  ['Marine Drive', 18.937, 72.823],
  ['Colaba', 18.914, 72.826],
  ['Wadala', 19.017, 72.871],
].map(([name, x, z]) => ({ ...mumbai(x, z), name }))
export function district(p) {
  return districtList.reduce((a, b) => (gap(p, a) < gap(p, b) ? a : b)).name
}
const list = [
  ['home', 'Salvi Chawl', 'Home', 19.0553, 72.8325, 'H'],
  ['tea', 'Bunty’s Tapri', 'Café', 19.0581, 72.8373, 'B'],
  ['station', 'Bandra Station', 'Fares', 19.0556, 72.8407, '₹'],
  ['rang', 'Rangrez Tailors', 'Clothes', 19.0607, 72.8313, 'M'],
  ['garage', 'Roxy’s Garage', 'Garage', 19.077, 72.838, 'R'],
  ['club', 'Club Saffron', 'Nightclub', 19.0634, 72.862, 'T'],
  ['mall', 'Phoenix Market', 'Mall', 18.995, 72.8251, 'P'],
  ['ink', 'Needle & Thread', 'Tattoo studio', 19.107, 72.837, 'I'],
  ['beach', 'Juhu Beach', 'Swim shop', 19.0982, 72.8262, 'J'],
  ['radio', 'Radio Dhadkan', 'Studio', 19.1235, 72.833, 'A'],
  ['gym', 'Shivaji Park Akhara', 'Gym', 19.026, 72.839, 'G'],
  ['sea', 'Bandra Sea Link', 'Race', 19.0428, 72.8233, 'S'],
  ['span', 'Sea Link towers', 'Race', 19.032, 72.817, 'S'],
  ['worli', 'Worli Sea Face', 'Promenade', 19.011, 72.814, 'W'],
  ['dadar', 'Dadar Market', 'Business', 19.0178, 72.843, 'D'],
  ['dock', 'Sewri Docks', 'Docks', 18.998, 72.8614, 'D'],
  ['mill', 'Shakti Mills', 'Mills', 18.986, 72.8247, 'V'],
  ['salon', 'Mirror Salon', 'Salon', 19.084, 72.8369, 'L'],
  ['press', 'Mumbai Herald', 'Press', 18.938, 72.836, 'N'],
  ['drive', 'Marine Drive', 'Promenade', 18.941, 72.824, 'C'],
  ['hotel', 'Hotel Samudra', 'Hotel', 18.928, 72.824, 'K'],
  ['jetty', 'Apollo Bunder', 'Jetty', 18.922, 72.834, 'K'],
  ['flowers', 'Dadar Flower Market', 'Flowers', 19.017, 72.8401, 'F'],
  ['bar', 'Blue Door', 'Bar', 18.917, 72.8296, 'Y'],
  ['flat', 'Worli Apartment', 'Home', 19.002, 72.8177, 'H'],
  ['studio', 'Andheri Loft', 'Home', 19.127, 72.848, 'H'],
  ['office', 'Khurana Tower', 'Office', 19.0666, 72.872, 'X'],
  ['depot', 'Kurla Depot', 'Garage', 19.066, 72.881, 'V'],
  ['courts', 'Bombay High Court', 'Courts', 18.932, 72.83, 'C'],
  ['bazaar', 'Crawford Market', 'Market', 18.947, 72.834, '₹'],
  ['bungalow', 'Pali Hill', 'Villa', 19.0677, 72.824, 'P'],
  ['marina', 'Haji Ali', 'Waterfront', 18.98, 72.813, 'H'],
  ['stand', 'Mahim Auto Stand', 'Fares', 19.037, 72.843, '₹'],
  ['cinema', 'Regal Cinema', 'Cinema', 18.925, 72.832, 'F'],
  ['khau', 'Khau Galli', 'Food street', 18.948, 72.825, 'B'],
  ['terminal', 'CSMT', 'Terminus', 18.9401, 72.8346, '₹'],
  ['room', 'Monsoon Room', 'Cabaret · 21+', 18.9714, 72.8197, 'S'],
  ['beach2', 'Girgaon Chowpatty', 'Beach', 18.954, 72.8133, 'J'],
]
export const places = Object.fromEntries(
  list.map(([id, name, kind, lat, lng, icon]) => {
    const { x, z, i } = nearest(mumbai(lat, lng))
    return [id, { x, z, i, id, name, kind, icon }]
  }),
)
export const all = Object.values(places)
export const closest = (p) => all.reduce((a, b) => (gap(p, a) < gap(p, b) ? a : b))
export const seaLink = edges
  .filter((e) => e.name.includes('Sea Link') && e.mid.z > places.sea.z)
  .sort((a, b) => a.mid.z - b.mid.z)
export const race = ['sea', 'span', 'worli', 'marina', 'drive', 'hotel', 'jetty']
export const meters = (n) => (n >= 1000 ? (n / 1000).toFixed(1) + ' km' : Math.round(n) + ' m')
export const palette = [
  '#d7965f',
  '#edc49d',
  '#a8afa4',
  '#d7b098',
  '#ab8d7c',
  '#77949f',
  '#e9d1aa',
  '#b49185',
  '#78a6a8',
  '#a29b9a',
]
export const signs = [
  'सागर चहा',
  'IRANI CAFÉ',
  'ROYAL TYRES',
  'मुंबई बाजार',
  'PRINCE TAILORS',
  'AMAR STORES',
  'वडा पाव',
  'CROWN CINEMA',
  'NEW INDIA',
  'COLABA BOOKS',
  'श्री गणेश',
  'कोळीवाडा',
  'RAJ MOTORS',
  'THE BOMBAY CUT',
]

// A landmark can sit where three or four streets meet. Test the full width
// against all the approaches, then put its street furniture on one pavement.
// Keep the same colliders in the simulator and the rendered game.
export function curbClearance(q) {
  let clear = Infinity
  for (const e of nearby(q, 38, 'edges')) {
    const t = clamp(((q.x - e.a.x) * (e.b.x - e.a.x) + (q.z - e.a.z) * (e.b.z - e.a.z)) / (e.d * e.d), 0, 1)
    clear = Math.min(clear, gap(mix(e.a, e.b, t), q) - e.w)
  }
  return clear
}
const occupied = (q, r) =>
  nearby(q, 20, 'blocks').some(
    (b) => Math.abs(q.x - b.x) < b.w / 2 + r && Math.abs(q.z - b.z) < b.d / 2 + r,
  ) || nearby(q, 7, 'trees').some((t) => gap(q, t) < r + t.radius)
export const fixtures = []
function prop(type, q, h, radius) {
  const t = { ...q, h, radius, type, k: 1, size: 1 }
  cell(t).trees.push(t)
  fixtures.push(t)
  return t
}
export const frontages = []
for (const p of all) {
  // The viaduct has its own guard rails. No bus benches on the carriageway.
  if (p.id === 'sea' || p.id === 'span') continue
  let first
  for (const e of nearby(p, 38, 'edges')) {
    if (e.bridge || gap(p, e.mid) > 42) continue
    for (const s of [-1, 1])
      for (let d = 3.4; d < e.d - 3.2; d += 1.7) {
        const q = shift(e.a, e.h, d, s * (e.w + 1.86)),
          dist = gap(q, p)
        if (dist > 30 || dist >= (first?.dist ?? Infinity)) continue
        const checked = [-3.3, -2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4, 3.3].map((a) => shift(q, e.h, a))
        if (checked.some((u) => curbClearance(u) < 1.5 || occupied(u, 0.73))) continue
        first = { q, dist, h: e.h, rot: e.h + (s * Math.PI) / 2 }
      }
  }
  if (!first) continue
  const { q, h, rot } = first
  const pole = prop('lamp', q, rot, 0.21)
  prop('bench', shift(q, h, 1.75), rot, 0.76)
  frontages.push({ ...q, h, rot, name: p.name, ref: p.id, pole })
}
export const sands = []
for (const p of [places.beach, places.beach2]) {
  const center = { x: p.x - 18, z: p.z }
  sands.push(center)
  for (let i = 0; i < 8; i++) {
    let ok = false
    for (let d = 12; d <= 33 && !ok; d += 2) {
      const q = { x: p.x - d - (i % 2) * 2, z: p.z + (i - 4) * 5.6 }
      if (occupied(q, 2.5) || curbClearance(q) < 3.2) continue
      const lounger = shift(q, 0, 0, 1.72)
      prop('umbrella', q, i, 0.16)
      prop('lounger', lounger, 0, 0.65)
      ok = true
    }
  }
}
