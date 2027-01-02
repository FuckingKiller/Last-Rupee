import { symbol } from './briefings'
import { shore, buildings, edges, places, all, districtList, dir, gap } from './world'
import { clamp } from '../game/util'
export const colors = {
  water: '#103b49',
  land: '#25313a',
  small: '#52616b',
  wide: '#849294',
  gold: '#ffcd47',
  blue: '#3ce4d0',
  pink: '#ff7658',
}
let mapTile = null
const left = -1380,
  top = -2940,
  k = 0.63
function base() {
  if (mapTile) return mapTile
  const c = (mapTile = document.createElement('canvas'))
  c.width = 2800 * k
  c.height = 5900 * k
  const g = c.getContext('2d')
  g.setTransform(k, 0, 0, k, -left * k, -top * k)
  g.fillStyle = colors.land
  for (const poly of shore) {
    g.beginPath()
    poly.forEach((p) => g.lineTo(...p))
    g.fill()
  }
  g.fillStyle = '#34444b'
  buildings.forEach((b) => g.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d))
  g.lineCap = 'round'
  g.lineJoin = 'round'
  for (const pass of [false, true]) {
    for (const e of edges) {
      g.strokeStyle = pass ? (e.w >= 8 ? colors.wide : colors.small) : '#182632'
      g.lineWidth = e.w * (pass ? 1.35 : 1.78)
      g.beginPath()
      g.moveTo(e.a.x, e.a.z)
      g.lineTo(e.b.x, e.b.z)
      g.stroke()
    }
  }
  return c
}
export function drawMap(canvas, game, full = false, opt = {}) {
  const g = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height
  const p = game.p,
    scale = full ? opt.scale : Math.min(w, h) / (game.inCar ? 255 : 170)
  const center = full ? opt.center : p,
    angle = full ? 0 : game.yaw - Math.PI
  const si = Math.sin(angle),
    co = Math.cos(angle)
  const xy = (q) => {
    const x = (q.x - center.x) * scale,
      y = (q.z - center.z) * scale
    return [w / 2 + x * co - y * si, h / 2 + y * co + x * si]
  }
  const dot = (q, r, col, text, pin = false, back = '#081624') => {
    let [x, y] = xy(q)
    if (pin && !full) {
      const a = Math.atan2(y - h / 2, x - w / 2),
        d = Math.min(Math.min(w, h) * 0.429, Math.hypot(y - h / 2, x - w / 2))
      x = w / 2 + Math.cos(a) * d
      y = h / 2 + Math.sin(a) * d
    }
    if (x < -r || x > w + r || y < -r || y > h + r) return
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fillStyle = col
    g.fill()
    g.strokeStyle = '#0c1926'
    g.lineWidth = 3
    g.stroke()
    if (text) {
      g.fillStyle = back
      g.textAlign = 'center'
      g.font = '900 ' + 1.25 * r + 'px "Archivo Variable",sans-serif'
      g.fillText(text, x, y + r * 0.4)
    }
  }
  g.fillStyle = colors.water
  g.fillRect(0, 0, w, h)
  g.save()
  g.translate(w / 2, h / 2)
  g.rotate(angle)
  g.scale(scale / k, scale / k)
  g.drawImage(base(), (left - center.x) * k, (top - center.z) * k)
  g.restore()
  if (full && scale <= 0.28) {
    // At city scale, draw the through routes and put district names beside
    // the narrow peninsula, clear of the lead and player markers.
    g.lineCap = 'round'
    g.strokeStyle = '#7896a2'
    g.lineWidth = 1.6
    g.beginPath()
    for (const e of edges) {
      g.moveTo(...xy(e.a))
      g.lineTo(...xy(e.b))
    }
    g.stroke()
    g.font = '700 20px "Barlow Condensed",sans-serif'
    const names = {
      Andheri: -1,
      Juhu: -1,
      Bandra: -1,
      Mahim: 1,
      Worli: -1,
      Byculla: 1,
      'Marine Drive': -1,
      Colaba: 1,
    }
    for (const d of districtList) {
      const side = names[d.name]
      if (!side) continue
      const [x, y] = xy(d)
      if (x < 0 || x > w || y < 10 || y > h - 9) continue
      const tx = side < 0 ? Math.max(109, x - 77) : Math.min(w - 100, x + 68)
      g.textAlign = side < 0 ? 'right' : 'left'
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(tx - side * 7, y)
      g.strokeStyle = '#cfe5e38c'
      g.lineWidth = 1.3
      g.stroke()
      g.strokeStyle = '#0b2332'
      g.lineWidth = 4
      g.strokeText(d.name, tx, y + 6)
      g.fillStyle = '#e1f2ef'
      g.fillText(d.name, tx, y + 6)
    }
  }
  if (full && scale > 0.28) {
    g.font = 'bold 22px "Barlow Condensed"'
    g.textAlign = 'center'
    g.fillStyle = '#b7cbd4'
    g.shadowBlur = 3
    g.shadowColor = 'black'
    for (const d of districtList) {
      const [x, y] = xy(d)
      g.fillText(d.name.toUpperCase(), x, y - 18)
    }
    g.shadowBlur = 0
  }
  if (game.heat && game.search) {
    const [x, y] = xy(game.search)
    g.beginPath()
    g.arc(x, y, game.search.r * scale, 0, Math.PI * 2)
    g.fillStyle = '#f8333154'
    g.fill()
    g.strokeStyle = '#ff554f'
    g.lineWidth = 4
    g.stroke()
  }
  if (game.path.length) {
    g.beginPath()
    g.moveTo(...xy(p))
    for (const n of game.path) g.lineTo(...xy(n))
    g.lineJoin = 'round'
    g.lineCap = 'round'
    g.strokeStyle = '#2b2d35'
    g.lineWidth = full ? 11 : 14
    g.stroke()
    g.strokeStyle = colors.gold
    g.lineWidth = full ? 6 : 8
    g.stroke()
  }
  const available = game.task ? [] : game.available
  if (!game.multi) {
    for (const a of all) {
      if (!full && gap(a, p) > 130) continue
      const job = available.find((m) => m.from === a.id),
        home = game.s.owned.includes(a.id) && a.kind === 'Home'
      if (!full && !home && !job && gap(a, p) > 95) continue
      const far = full && scale < 0.29
      if (job && (!full || opt.showMissions)) continue
      dot(
        a,
        far ? (job || home ? 13 : 4.5) : job ? 20 : full ? 14 : 13,
        job ? colors.gold : home ? colors.blue : a.kind === 'Race' ? '#df91fc' : '#d5e0e5',
        job ? symbol(job) : far && !home ? null : a.icon,
      )
      if (full && scale > 0.87) {
        const [x, y] = xy(a)
        g.font = 'bold 19px "Barlow Condensed",sans-serif'
        g.fillStyle = 'white'
        g.strokeStyle = '#0d1826'
        g.lineWidth = 5
        g.strokeText(a.name, x, y + 36)
        g.fillText(a.name, x, y + 36)
      }
    }
    if (!full && !game.target) {
      const used = []
      for (const m of available) {
        const a = places[m.from]
        const [px, py] = xy(a)
        const theta = Math.atan2(py - h / 2, px - w / 2)
        const rad = Math.min(Math.min(w, h) * 0.401, Math.hypot(py - h / 2, px - w / 2))
        if (rad < 30) continue
        let t = theta
        for (
          let i = 0;
          i < 12 && used.some((s) => Math.hypot(Math.cos(t) * rad - s.x, Math.sin(t) * rad - s.y) < 42);
          i++
        )
          t += 0.42
        const x = rad * Math.cos(t),
          y = rad * Math.sin(t)
        used.push({ x, y })
        dot(
          { x: center.x + (x * co + y * si) / scale, z: center.z + (y * co - x * si) / scale },
          21,
          colors.gold,
          symbol(m),
        )
      }
    }
    if (!game.inCar && !game.lockedRide) {
      for (const t of game.traffic)
        if (!t.rival && t.car.speed < 3.2 && gap(t.car, p) < 90) dot(t.car, full ? 11 : 13, '#71e3c7', 'V')
    }
    for (const c of game.cops) dot(c, 9, '#ff413c', null, true)
    if (!game.inCar) dot(game.car, 15, '#51badd', 'V', true)
  }
  if (game.multi?.roam) {
    for (const a of all) {
      const pickup =
        ['tea', 'home', 'garage', 'beach', 'mall', 'dadar', 'drive', 'jetty'].includes(a.id) &&
        !game.net.stops.includes(a.id)
      if (game.multi.mode === 'Last local' && !pickup) continue
      dot(a, full ? 13 : 11, game.multi.mode === 'Last local' ? colors.blue : '#bad5dc', a.icon)
    }
  }
  for (const car of game.peers) dot(car, 11, '#e882ff', null, true)
  if (game.target) dot(game.target, full ? 19 : 17, colors.gold, '◆', true)
  const [x, y] = xy(p)
  g.save()
  g.translate(x, y)
  g.rotate(angle + Math.PI - game.p.h)
  g.fillStyle = '#f9ffff'
  g.lineWidth = 4
  g.strokeStyle = '#102334'
  g.beginPath()
  g.moveTo(0, -22)
  g.lineTo(15, 15)
  g.lineTo(0, 9)
  g.lineTo(-15, 15)
  g.closePath()
  g.fill()
  g.stroke()
  g.restore()
  if (!full && (!available.length || game.target))
    dot({ x: p.x, z: p.z - 1000 }, 14, '#10202c', 'N', true, 'white')
}
