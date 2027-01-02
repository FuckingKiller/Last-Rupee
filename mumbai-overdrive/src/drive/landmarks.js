// Original miniature architecture. All vaults, towers, clocks and roof profiles
// are solid scene geometry shared by the GPU and software renderers.
import * as T from 'three'
import { Geo, rgb, S } from '../game/geo'
import { monuments } from './blocks'
const cream = '#f0d5a6',
  brick = '#983d34',
  slate = '#334557',
  brass = '#dca34d',
  ivory = '#f6eee0',
  ink = '#162938',
  ocean = '#2b7776'
export function buildLandmarks(scene, label) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  for (const m of Object.values(monuments)) {
    const { id, h } = m,
      root = new T.Group(),
      g = new Geo()
    root.position.set(m.x, 0, m.z)
    root.rotation.y = h
    const rotated = Math.abs(Math.sin(h)) > 0.6
    const w = rotated ? m.d : m.w,
      d = rotated ? m.w : m.d,
      f = d / 2
    const slab = (x, y, z, a, b, c, col) => g.slab(x, y, z, a, b, c, col)
    const box = (y, t, col, width = w, depth = d) => slab(0, y, 0, width, t, depth, col)
    const cyl = (x, y, z, r, height, col, to = r, n = 12) => g.cyl(x, z, y, y + height, r, to, col, n)
    const bar = (a, b, x, y, z, width, c) => {
      const k = (width * 0.5) / Math.max(0.01, Math.hypot(x - a, y - b)),
        u = (y - b) * k,
        v = (a - x) * k
      g.quad([a + u, b + v, z], [x + u, y + v, z], [x - u, y - v, z], [a - u, b - v, z], 0, 0, 1, rgb(c))
    }
    const plaque = (name, y, size, color = ink, z = f + 0.33) => {
      const sign = label(name, color, ivory, size)
      sign.position.set(0, y, z)
      root.add(sign)
    }
    const dome = (x, y, z, r, c) => {
      cyl(x, y, z, r * 1.04, 0.24, cream, r * 1.04, 18)
      let last = 1,
        py = y + 0.24
      for (let a = 1; a <= 7; a++) {
        const r2 = Math.cos((a * Math.PI) / 14),
          top = y + 0.24 + Math.sin((a * Math.PI) / 14) * r * 1.12
        cyl(x, py, z, last * r, top - py, c, Math.max(0.015, r2 * r), 18)
        py = top
        last = r2
      }
      cyl(x, py, z, 0.1, r * 0.52, brass, 0.035)
      cyl(x, py + 0.25, z, 0.22, 0.23, brass, 0.13)
    }
    const arch = (x, y, z, r, s, c, accent = cream, point = false) => {
      slab(x, y, z, 2 * r, s, 0.07, c)
      for (let q = -1; q < 2; q += 2) slab(x + q * r, y, z + 0.03, 0.1, s, 0.15, accent)
      for (let i = 0; i < 10; i++) {
        const arc = (j) => {
          const a = (j * Math.PI) / 10
          return [x + Math.cos(a) * r, y + s + Math.sin(a) * r * (point ? 1.4 : 1), z + 0.04]
        }
        const a = arc(i),
          b = arc(i + 1)
        g.quad([x, y + s, z + 0.04], a, b, b, 0, 0, 1, rgb(c))
        bar(a[0], a[1], b[0], b[1], z + 0.065, 0.12, accent)
      }
    }
    const clock = (x, y, z, r) => {
      for (let i = 0; i < 24; i++) {
        const edge = (t) => [x + Math.cos((t * Math.PI) / 12) * r, y + Math.sin((t * Math.PI) / 12) * r, z]
        const a = edge(i),
          b = edge(i + 1)
        g.quad([x, y, z], a, b, b, 0, 0, 1, rgb('#fff2b7'))
        bar(a[0], a[1], b[0], b[1], z + 0.02, 0.11, ink)
        if (i % 2 === 0) bar(x + (a[0] - x) * 0.76, y + (a[1] - y) * 0.76, a[0], a[1], z + 0.04, 0.07, ink)
      }
      bar(x, y, x - 0.42 * r, y + 0.36 * r, z + 0.06, 0.11, ink)
      bar(x, y, x + 0.61 * r, y + 0.46 * r, z + 0.061, 0.07, ink)
    }
    const gallery = (y, n, narrow = false, trim = cream) => {
      const bay = (w - 0.8) / n
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * bay - (w - 0.8) / 2
        arch(x, y, f + 0.06, bay * 0.33, 1.53, ink, trim, narrow)
        slab(x, y, f + 0.16, 0.06, 1.68, 0.11, trim)
      }
      slab(0, y - 0.16, f + 0.1, w + 0.2, 0.15, 0.43, trim)
    }
    const spire = (x, z, y, r, col) => {
      cyl(x, y, z, r, 2.7, cream, r * 0.9, 8)
      cyl(x, y + 2.7, z, r * 1.14, 0.27, brass)
      cyl(x, y + 2.97, z, r * 1.16, 3.8, col, 0.08, 8)
      cyl(x, y + 6.76, z, 0.075, 0.8, brass)
    }
    const glazing = (y, count, c = slate) => {
      const bay = w / count
      for (let j = 0; j < count; j++) {
        const x = -w / 2 + (j + 0.5) * bay
        slab(x, y, f + 0.05, bay - 0.27, 1.95, 0.09, c)
        slab(x, y, f + 0.12, 0.07, 1.95, 0.11, ivory)
        slab(x, y + 1.56, f + 0.13, bay - 0.25, 0.07, 0.08, ivory)
      }
    }
    function gable(y, col) {
      g.hip(-w / 2 - 0.13, -f - 0.14, w / 2 + 0.13, f + 0.14, y, 2.6, col)
      for (const a of [-1, 1]) {
        bar(0, y + 3.43, a * w * 0.44, y, f + 0.26, 0.31, cream)
        g.quad(
          [0, y + 3.4, f + 0.21],
          [a * w * 0.44, y, f + 0.21],
          [0, y, f + 0.21],
          [0, y, f + 0.21],
          0,
          0,
          1,
          rgb(col),
        )
      }
    }
    if (id === 'terminal' || id === 'jetty') {
      const taj = id === 'jetty',
        stone = taj ? '#9a5146' : '#aa8265',
        roof = taj ? '#a32329' : '#586f74'
      box(-0.15, 12.55, stone)
      for (let i = 0; i < 4; i++) gallery(0.25 + i * 3.06, i ? 6 : 4, !taj, taj ? ivory : cream)
      for (let i = 0; i < 4; i++) box(2.93 + i * 3.06, 0.18, cream, w + 0.42, d + 0.42)
      for (let s of [-1, 1]) {
        const x = s * (w * 0.5 - 0.77)
        slab(x, 0.25, f - 0.36, 1.47, 12.2, 1.5, stone)
        for (let j = 0; j < 4; j++) arch(x, 0.46 + j * 3.06, f + 0.41, 0.39, 1.38, ink, cream, !taj)
        if (taj) {
          cyl(x, 12.3, f - 0.36, 1, 1.8, cream)
          dome(x, 14.1, f - 0.36, 1.07, roof)
        } else spire(x, f - 0.36, 12.35, 0.86, roof)
      }
      box(12.35, 1.13, roof, w - 0.94, d - 0.92)
      cyl(0, 13, 0, 3.3, 3, cream, 3.12, 16)
      for (let i = 0; i < 14; i++)
        cyl(Math.sin(i * 0.449) * 3.12, 13.62, Math.cos(i * 0.449) * 3.12, 0.22, 2, stone)
      cyl(0, 15.76, 0, 3.46, 0.35, brass)
      dome(0, 16, 0, 3.34, roof)
      if (!taj) {
        gable(12.44, stone)
        clock(0, 13.65, f + 0.31, 1.05)
      }
      plaque(taj ? 'TAJ   •   APOLLO BUNDER' : 'C S M T', 3.42, 5.05, taj ? brick : ink, f + 0.55)
    } else if (id === 'courts' || id === 'bazaar' || id === 'station') {
      const tower = id === 'courts',
        bandra = id === 'station',
        y = tower ? 23 : bandra ? 10.4 : 11
      box(-0.2, 6.6, tower ? '#917767' : bandra ? '#ecd8b9' : brick)
      gallery(0.3, 4, true)
      gallery(3.25, 5, true)
      gable(6.4, bandra ? brick : slate)
      const z = f - 1.63
      slab(0, 5, z, 3.7, y - 5, 3.65, tower ? '#a68664' : cream)
      for (let j = 6; j < y - 2; j += 3.45) {
        for (let k = -1; k <= 1; k++) arch(k, j + 0.15, z + 1.89, 0.32, 1.86, slate, cream, true)
        slab(0, j, z, 4, 0.19, 4, cream)
      }
      slab(0, y - 1.65, z, 4, 3.55, 4, tower ? '#98704e' : brick)
      clock(0, y, z + 2.08, 1.29)
      slab(0, y + 1.9, z, 4.35, 0.32, 4.35, cream)
      cyl(0, y + 2.22, z, 2.45, tower ? 6 : 3, slate, 0.12, 8)
      if (tower) for (let i of [-1, 1]) spire(i * 1.7, z + 1.7, y + 1.96, 0.34, slate)
      if (bandra) {
        for (let x = -4; x < 5; x += 2) {
          slab(x, 3.12, f + 0.1, 0.12, 3.1, 0.13, brick)
          if (x < 4) bar(x, 6.45, x + 1.84, 7.52, f + 0.4, 0.15, ivory)
        }
        for (let side of [-1, 1]) {
          slab(side * w * 0.33, 6.27, 0, w * 0.35, 0.28, d + 0.54, brick)
          bar(side * w * 0.46, 6.58, 0, 9.98, f + 0.39, 0.22, brick)
        }
        slab(0, 3.61, f + 0.25, w + 0.36, 0.16, 1.8, brick)
      }
      plaque(
        tower ? 'OVAL   •   FORT' : bandra ? 'BANDRA' : 'CRAWFORD MARKET',
        3.15,
        5.3,
        bandra ? ocean : brick,
      )
    } else if (id === 'marina') {
      box(-0.15, 1.1, '#948274')
      box(0.92, 4.36, '#fff1dc', w - 0.36, d - 0.36)
      for (let i = -2; i <= 2; i++) arch(i * 1.88, 1.1, f - 0.1, 0.68, 2.45, ocean, '#d6ac70', true)
      box(5.2, 0.4, cream)
      dome(0, 5.6, 0, 3.2, ivory)
      for (let s of [-1, 1]) {
        const x = s * (w / 2 - 1.1),
          y = s < 0 ? 14 : 8
        cyl(x, 0, 0, 0.95, y, ivory, 0.62)
        for (let j = 3; j <= y; j += 3) cyl(x, j, 0, 1, 0.36, cream)
        cyl(x, y, 0, 1.15, 0.32, ocean)
        dome(x, y + 0.32, 0, 0.85, ivory)
      }
    } else if (id === 'mill' || id === 'garage' || id === 'flowers') {
      const bloom = id === 'flowers',
        car = id === 'garage'
      box(-0.12, 5.34, bloom ? '#f6c770' : car ? slate : brick)
      gable(5.24, car ? brick : '#646271')
      if (!bloom) {
        for (let i = -1; i <= 1; i++) {
          slab(i * 3.32, 0.02, f + 0.04, 3.03, 3.37, 0.16, car ? brick : ink)
          for (let y = 0.2; y < 3.3; y += 0.36) slab(i * 3.32, y, f + 0.16, 3, 0.045, 0.09, '#888888')
        }
        if (car)
          for (let j = 0; j < 22; j++)
            slab(((j - 10.5) * w) / 22, 3.45, f + 0.18, w / 22, 0.4, 0.13, j % 2 ? ink : ivory)
        else {
          cyl(1.6, 3, -2, 1.8, 25, brick, 1.05)
          for (let y = 8; y < 29; y += 4) cyl(1.6, y, -2, 1.96 - 0.027 * y, 0.35, cream)
        }
      } else {
        for (let a = 0; a < 16; a++) {
          const x = ((a + 0.5) * w) / 16 - w / 2
          slab(x, 2.86, f + 0.32, w / 16, 0.25, 1.02, a % 2 ? cream : brick)
          for (let j = 0; j < 3; j++)
            cyl(
              x,
              j * 0.53,
              f + 0.29,
              0.32,
              0.51,
              ['#ffae1d', '#ec607d', '#f2d6a3', '#c54431'][(a + j) % 4],
              0.38,
              6,
            )
        }
      }
      plaque(
        bloom ? 'DADAR  /  PHOOL MARKET' : car ? 'ROXY   MOTOR WORKS' : 'SHAKTI MILLS',
        4.48,
        6.14,
        bloom ? '#356144' : ink,
      )
    } else if (id === 'dock') {
      for (let j = 0; j < 3; j++)
        for (let i = -1; i <= 1; i++) {
          const x = i * 4
          slab(x, j * 2.2, 0, 3.94, 2.12, d, [slate, brick, ocean, brass][(j + i + 2) % 4])
          for (let k = -4; k <= 4; k++) slab(x + k * 0.4, j * 2.2, f, 0.12, 2, 0.15, slate)
        }
      for (let x of [-4, 4]) for (let z of [-3, 3]) slab(x, 6, z, 0.64, 10, 0.7, brass)
      slab(0, 16, 0, 12, 0.75, 22, brass)
      slab(3, 17, 0, 2.1, 2, 3, ink)
      slab(-0.7, 10, 10, 0.085, 6, 0.085, ink)
      slab(0.7, 10, 10, 0.085, 6, 0.085, ink)
      slab(0, 9, 10, 2, 1, 0.7, brass)
    } else if (id === 'office' || id === 'worli') {
      const twin = id === 'worli'
      for (let i of twin ? [-1, 1] : [0]) {
        const x = i * w * 0.245,
          width = twin ? w * 0.44 : w
        for (let j = 0; j < 4; j++) {
          const height = (twin ? 16 : 12) + i * 1.5,
            a = width * (1 - j * 0.089)
          slab(x, j * height, 0, a, height, d - j, '#29485d', S.glass)
          for (let n = 0; n < 4; n++)
            slab(x, (j + n / 4) * height, 0, a + 0.16, 0.24, d - j + 0.18, twin ? cream : '#769fb1')
          for (let s of [-1, 1]) slab(x + s * a * 0.39, j * height, f - j * 0.5, 0.31, height, 0.35, brass)
        }
      }
      plaque(twin ? 'WORLI  /  SEA FACE' : 'KHURANA  GROUP', 3.46, 6.6)
    } else if (id === 'home' || id === 'rang') {
      box(-0.2, 10.5, id === 'rang' ? '#68a497' : '#ce9570')
      for (let j = 0; j < 3; j++) {
        glazing(0.36 + j * 3.35, 5, '#384036')
        slab(0, 3.15 * j + 0.08, f + 0.1, w, 0.13, 1.49, cream)
        if (j)
          for (let n = -5; n <= 5; n++) {
            slab(n * 0.93, 3.15 * j + 0.14, f + 0.74, 0.046, 1, 0.04, ink)
            if (n % 2)
              slab(
                n * 0.93,
                3.15 * j + 0.24,
                f + 0.85,
                0.7,
                0.78,
                0.05,
                [brick, ocean, brass, cream][(n + j + 6) % 4],
              )
          }
        slab(0, 3.15 * j + 1.13, f + 0.74, w, 0.07, 0.07, ink)
      }
      gable(10.26, brick)
      plaque(id === 'home' ? 'SALVI CHAWL' : 'R A N G R E Z', 2.75, 5.5, ocean, f + 0.8)
    } else {
      const cinema = id === 'cinema',
        top = id === 'hotel' ? 25 : cinema ? 10 : 16
      box(-0.14, top, cinema ? '#efcb99' : '#f5d8b6')
      for (let y = 0.36; y < top - 1.85; y += 3.15) {
        glazing(y, 5, ocean)
        if (!cinema)
          for (let k of [-1, 1]) {
            cyl(k * (w * 0.5 - 1.7), y, f - 1.16, 1.94, 0.24, ivory)
            cyl(k * (w * 0.5 - 1.7), y + 0.24, f - 1.16, 1.81, 0.74, ocean)
          }
        box(y + 2.35, 0.25, ivory, w + 0.41, d + 0.4)
      }
      for (let i = -1; i <= 1; i++)
        slab(i * 0.43, 3.8, f + 0.16, 0.23, top - 2.4 - Math.abs(i) * 0.76, 0.39, cinema ? brick : ocean)
      slab(0, 3.2, f + 0.23, w + 0.3, 0.46, 1.9, ink)
      for (let j = -6; j <= 6; j++) cyl(j * 0.74, 3.12, f + 1, 0.094, 0.1, brass)
      plaque(
        cinema ? 'R  E  G  A  L' : id === 'hotel' ? 'SAMUDRA' : 'SEA GREEN',
        5.1,
        cinema ? 7 : 6,
        cinema ? brick : ocean,
        f + 0.66,
      )
    }
    const shell = new T.Mesh(g.build(), mat)
    shell.castShadow = shell.receiveShadow = true
    root.add(shell)
    root.name = 'Mumbai · ' + m.name
    scene.add(root)
  }
}
