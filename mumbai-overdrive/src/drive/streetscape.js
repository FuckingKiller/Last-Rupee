import * as T from 'three'
import { Geo } from '../game/geo'
import { nearby, road, gap } from './world'
// Stream street-facing detail independently of the skyline. Real projecting ledges,
// railings, support piers, window recesses, storefronts and rain canopies.
export function streetscape(scene, label, low) {
  const active = new Map()
  const stone = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  function make(b) {
    const { x, z, w, d, h, k } = b,
      n = road(b),
      g = new Geo(),
      group = new T.Group()
    const across = Math.abs(n.pt.x - x) > Math.abs(n.pt.z - z)
    const sign = across ? Math.sign(n.pt.x - x) : Math.sign(n.pt.z - z)
    const width = across ? d : w,
      depth = across ? w : d
    group.position.set(x, 0, z)
    group.rotation.y = across ? (sign * Math.PI) / 2 : sign < 0 ? Math.PI : 0
    const place = (u, y, v, l, t, a, c) => g.slab(u, y, depth * 0.5 + v, l, t, a, c)
    const glass = b.kind === 'tower',
      chawl = b.kind === 'chawl',
      heritage = b.kind === 'heritage',
      deco = b.kind === 'deco',
      shed = b.kind === 'shed'
    const trim = glass ? '#81adb6' : chawl ? '#c4b8a5' : '#f1d7ac'
    const blue = glass ? '#34566f' : chawl ? '#224a4c' : '#385465'
    const paint = deco
      ? ['#235253', '#3a6c69', '#cb8855'][b.seed % 3]
      : heritage
        ? '#493527'
        : glass
          ? '#172738'
          : ['#a23827', '#085764', '#d58625', '#335478', '#a54730', '#377868'][b.seed % 6]
    const bays = Math.max(2, Math.floor(width / 3.2)),
      a = width / bays
    const levels = Math.max(1, Math.round(((shed ? Math.min(7.5, h - 1) : h) - 3.4) / 3.3)),
      dy = ((shed ? Math.min(7.5, h - 1) : h) - 3.4) / levels
    place(0, 0.05, 0.03, width, 2.91, 0.19, '#242d2e')
    for (let i = 0; i < bays; i++) {
      const u = (i + 0.5) * a - width / 2
      place(u - a / 2, 0.06, 0.15, 0.25, 3.2, 0.43, trim)
      place(
        u,
        0.08,
        0.17,
        a - 0.3,
        2.46,
        0.06,
        glass ? '#2c5066' : heritage ? '#603e29' : shed ? '#623432' : i % 2 ? '#354544' : '#796859',
      )
      place(u, 1.41, 0.22, a - 0.3, 0.07, 0.06, trim)
      place(u, 0.28, 0.21, 0.12, 2.1, 0.13, '#272e30')
      if (heritage) {
        for (let j = 0; j < 9; j++) {
          const arc = Math.sin((j * Math.PI) / 8)
          place(u - a * 0.42 + j * a * 0.105, 1.75 + arc * 0.71, 0.33, a * 0.122, 0.24, 0.35, trim)
        }
      }
      if (glass) place(u, 0.07, 0.23, a - 0.15, 2.88, 0.06, '#406778')
      if ((shed || chawl) && (k + i) % 2 === 0)
        for (let j = 0; j < 7; j++) place(u, 0.28 + j * 0.29, 0.3, a - 0.31, 0.034, 0.12, '#455051')
      for (let j = 0; j < Math.min(low ? 6 : 10, levels); j++) {
        const y = 3.4 + j * dy
        const balcony = chawl || deco || (!glass && !heritage && !shed && (k + i + j) % 4 === 2)
        place(
          u,
          y + 0.24,
          0.11,
          a * (glass ? 0.97 : 0.76),
          dy * 0.74,
          0.16,
          (k * 3 + i + j * 2) % 11 === 0 ? '#d89854' : blue,
        )
        place(u, y + 0.24, 0.21, 0.09, dy * 0.74, 0.12, trim)
        place(u, y + dy * 0.79, 0.29, a * 0.89, 0.12, 0.72, trim)
        if (balcony) {
          place(u, y + 0.17, 0.55, a, 0.16, 1.11, trim)
          place(u, y + 1.15, 1.02, a, 0.09, 0.078, blue)
          place(u, y + 0.76, 1.02, a, 0.05, 0.07, blue)
          for (let q = 0; q < 4; q++) place(u + a * (q / 4 - 0.48), y + 0.26, 1.02, 0.06, 0.93, 0.07, blue)
          if (!deco && (i + j) % 3 === 1) {
            place(u, y + 1.38, 0.9, a, 0.03, 0.03, '#372d28')
            place(u + 0.17, y + 0.77, 0.94, 1, 0.67, 0.03, paint)
            place(u - 0.7, y + 0.93, 0.94, 0.56, 0.49, 0.04, trim)
          }
        } else if (!glass && (j + i + k) % 3 === 1) {
          place(u + 0.75, y + 0.36, 0.34, 0.83, 0.51, 0.43, '#dad2b9')
          place(u + 0.81, y + 0.42, 0.57, 0.52, 0.36, 0.04, '#757877')
        }
      }
    }
    if (b.sign || chawl || shed) {
      place(0, 2.58, 0.66, width, 0.16, 1.51, paint)
      if (!shed && !glass)
        for (let i = 0; i < width; i++) place(i + 0.3 - width / 2, 2.5, 1.28, 0.4, 0.21, 0.27, trim)
      place(0, 2.77, 0.3, width, 0.83, 0.14, paint)
    } else if (deco) {
      for (const dx of [-0.27, 0, 0.27]) place(dx, 0.01, 0.4, 0.16, h + 0.2, 0.54, paint)
    } else if (heritage || glass) {
      for (let i = 0; i < bays; i++) place((i + 0.5) * a - width * 0.5, 2.97, 0.4, a - 0.1, 0.13, 0.83, trim)
    }
    place(0, 0.01, 0.51, width, 0.14, 1.28, '#9d9587')
    const shell = new T.Mesh(g.build(), stone)
    shell.castShadow = shell.receiveShadow = true
    group.add(shell)
    if (b.sign) {
      const board = label(b.sign, paint, '#fff7d6', Math.min(width - 1, 4.8))
      board.position.set(0, 3.21, depth * 0.5 + 0.58)
      group.add(board)
    }
    scene.add(group)
    return group
  }
  return (p) => {
    const range = low ? 70 : 115
    for (const [b, m] of active)
      if (gap(b, p) > range + 22) {
        scene.remove(m)
        m.children[0].geometry.dispose()
        const sign = m.children[1]
        if (sign) {
          sign.geometry.dispose()
          sign.material.map?.dispose()
          sign.material.dispose()
        }
        active.delete(b)
      }
    for (const b of nearby(p, range, 'blocks'))
      if (!b.site && !active.has(b) && gap(b, p) < range) active.set(b, make(b))
  }
}
