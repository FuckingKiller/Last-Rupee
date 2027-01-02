import * as T from 'three'
import { closest, dir, gap, road } from './world'

// Portable location sets. Local Z connects the actors. Camera stands on +X.
// Keep each location out of the street collision grid and only draw it during
// the corresponding cut or conversation.
import { sets as venues } from './locations'
export function locations(scene, label) {
  const cache = new Map()
  const make = (k) => {
    const [title, paint, glow] = venues[k],
      group = new T.Group()
    const part = (geo, c, x, y, z, lit = false) => {
      const a = new T.Mesh(
        geo,
        lit
          ? new T.MeshBasicMaterial({ color: c })
          : new T.MeshStandardMaterial({ color: c, roughness: 0.68 }),
      )
      a.position.set(x, y, z)
      a.receiveShadow = true
      group.add(a)
      return a
    }
    const box = (w, h, d, c, x, y, z, lit) => part(new T.BoxGeometry(w, h, d), c, x, y, z, lit)
    const rod = (r, h, c, x, y, z, lit) => part(new T.CylinderGeometry(r, r, h, 20), c, x, y, z, lit)
    const lamp = (x, y, z, c) => part(new T.SphereGeometry(0.06, 10, 7), c, x, y, z, true)
    const brown = '#693d28',
      cream = '#ffe1ac',
      gold = '#c77832',
      iron = '#16151d'
    box(8, 0.08, 14, brown, 0, -0.043, 0)
    box(0.24, 5.5, 14, paint, -3.35, 2.6, 0)
    box(8, 0.22, 14, iron, 0, 5.25, 0)
    for (let i = -13; i <= 13; i++) box(7.9, 0.009, 0.018, iron, 0, 0, i * 0.5)
    for (let side of [-1, 1]) {
      box(8, 5.5, 0.2, paint, 0, 2.6, 6.8 * side)
      box(7, 0.1, 0.04, glow, 0, 2.9, side * 6.64, true)
      for (let j = -2; j <= 2; j++) {
        rod(0.021, 2.06, iron, j, 4.15, side * 3.4)
        part(new T.CylinderGeometry(0.096, 0.25, 0.23, 16), gold, j, 3.13, side * 3.4)
        lamp(j, 2.98, side * 3.4, cream)
      }
    }
    for (let y of [0.21, 0.28, 3.8]) box(0.1, 0.028, 13.2, glow, -3.19, y, 0, true)
    if (['club', 'room', 'bar'].includes(k)) {
      for (let i = -21; i <= 21; i++) {
        const fold = i % 2 === 0
        rod(0.19, 5.1, fold ? paint : '#381533', -3.07 + (fold ? 0.07 : 0), 2.51, i * 0.305)
      }
      for (let side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          let torus = part(
            new T.TorusGeometry(1.34 + i * 0.14, 0.029, 6, 54),
            i === 1 ? gold : glow,
            -2.73,
            1.79,
            3.7 * side,
            i === 1,
          )
          torus.rotation.y = Math.PI / 2
        }
        for (let j = 0; j < 3; j++) {
          const z = (4 + j * 0.83) * side
          rod(0.085, 0.91, iron, 0.2, 0.47, z)
          rod(0.38, 0.09, brown, 0.2, 0.96, z)
          rod(0.05, 0.22, '#8e2747', 0.2, 1.09, z)
        }
        for (let j = 0; j < 12; j++) lamp(-2.44, 0.23 + 0.28 * j, side * 2.04, cream)
      }
      rod(0.024, 1.51, '#978b81', -0.47, 0.77, 1.54)
      rod(0.24, 0.058, iron, -0.47, 0.04, 1.54)
      rod(0.079, 0.19, '#ceb67a', -0.47, 1.55, 1.54).rotation.x = 0.6
      const light = new T.PointLight('#fd466e', 12, 7)
      light.position.set(-1.83, 2, 1.2)
      group.add(light)
    } else if (k === 'ink' || k === 'salon') {
      for (const s of [-1, 1]) {
        const z = 3.06 * s
        box(0.22, 2.7, 2.43, gold, -3, 1.89, z)
        box(0.23, 2.56, 2.3, k === 'salon' ? '#83a5b6' : '#e1c697', -2.96, 1.89, z)
        for (let a of [-1, 1]) for (let i = 0; i < 9; i++) lamp(-2.81, 0.79 + i * 0.275, z + a * 1.12, cream)
        if (k === 'ink') {
          for (let a of [-1, 1])
            for (let j = 0; j < 7; j++)
              part(
                new T.TorusGeometry(0.45, 0.017, 5, 22),
                paint,
                -2.81,
                1.84 + 0.31 * Math.sin(j * 0.9),
                z + 0.31 * Math.cos(j * 0.9),
                false,
              ).rotation.y = 1.571
        }
        box(0.82, 0.07, 3.18, brown, -2.74, 0.91, z)
        for (let i = 0; i < 7; i++)
          rod(0.065, 0.17 + i * 0.015, i % 2 ? glow : cream, -2.61, 1.05, z + 0.19 * i - 0.53)
        rod(0.4, 0.07, iron, -1.69, 0.075, z)
        rod(0.065, 0.56, gold, -1.69, 0.34, z)
        box(0.72, 0.18, 0.68, paint, -1.69, 0.67, z)
        box(0.18, 0.78, 0.7, paint, -1.36, 0.95, z).rotation.z = -0.14
        for (let a of [-1, 1]) box(0.61, 0.09, 0.08, gold, -1.69, 0.83, z + a * 0.39)
      }
    } else if (k === 'mall') {
      for (const s of [-1, 1]) {
        const z = 3.47 * s
        for (const q of [-1, 1]) rod(0.04, 2.34, gold, -2.55, 1.17, z + q * 1.82)
        rod(0.045, 3.71, gold, -2.55, 2.34, z).rotation.x = 1.57
        for (let i = 0; i < 15; i++) {
          const v = z - 1.56 + i * 0.22,
            col = ['#eac77c', '#ee644f', '#637186', '#279589', '#eee0c4'][Math.floor(i / 3)]
          rod(0.022, 0.22, iron, -2.55, 2.23, v)
          box(0.44, 1.06, 0.16, col, -2.55, 1.61, v)
          for (const side of [-1, 1])
            box(0.15, 0.46, 0.15, col, -2.55 + side * 0.25, 1.88, v).rotation.z = side * 0.29
        }
        box(1.22, 0.18, 4.04, brown, -2.5, 0.31, z)
        box(0.16, 2, 3.76, paint, -3.14, 1.25, z)
        box(0.07, 0.04, 3.7, glow, -2.97, 2.88, z, true)
      }
    } else if (k === 'rang') {
      const colors = ['#be2844', '#df9b37', '#328c7a', '#2b365f', '#ed8342', '#b63d66', '#83b484']
      for (let s of [-1, 1])
        for (let j = 0; j < 4; j++) {
          box(0.7, 0.09, 3.82, brown, -2.77, 0.48 + j * 0.57, 3.47 * s)
          for (let m = 0; m < 7; m++) {
            const z = s * (2.03 + 0.48 * m)
            const roll = rod(0.211, 0.68, colors[(m + 3 * j) % 7], -2.7, 0.76 + j * 0.57, z)
            roll.rotation.z = 1.571
            rod(0.044, 0.7, cream, -2.7, 0.76 + j * 0.57, z).rotation.z = 1.571
          }
        }
      box(1.24, 0.16, 2.63, brown, -2.18, 1, 0)
      for (let s of [-1, 1]) box(0.9, 1, 0.12, brown, -2.18, 0.54, s * 1.17)
      box(0.24, 0.4, 0.12, iron, -2.02, 1.24, 0.25)
      box(0.24, 0.16, 0.63, iron, -2.02, 1.45, 0)
      rod(0.01, 0.34, '#999999', -2.02, 1.33, -0.24)
    } else if (k === 'garage') {
      for (let s of [-1, 1]) {
        box(1, 0.98, 3, '#9c3527', -2.65, 0.52, s * 2.73)
        for (let j = 0; j < 4; j++) box(0.12, 0.05, 2.73, '#aba18a', -2.12, 0.24 + 0.19 * j, s * 2.73)
        for (let j = 0; j < 3; j++) {
          part(new T.TorusGeometry(0.36, 0.117, 10, 24), iron, -2.96, 1.84, s * (2 + j * 1.01)).rotation.y =
            1.57
          part(new T.TorusGeometry(0.245, 0.032, 8, 20), cream, -2.89, 1.84, s * (2 + j * 1.01)).rotation.y =
            1.57
        }
        for (let j = 0; j < 5; j++) rod(0.4, 0.22, iron, -1.55, 0.16 + j * 0.23, 4.61 * s)
      }
    } else if (k === 'gym') {
      for (let s of [-1, 1]) {
        rod(0.37, 1.52, '#a22e28', -1.9, 1.41, s * 3.84)
        rod(0.023, 3, iron, -1.9, 3.48, s * 3.84)
        for (let j = 0; j < 3; j++) rod(0.38, 0.043, cream, -1.9, 0.84 + j * 0.52, s * 3.84)
      }
      for (let j = 0; j < 4; j++)
        rod(0.03, 10, j % 2 ? cream : '#c43522', -2.65, 0.48 + j * 0.28, 0).rotation.x = 1.57
    } else {
      for (let i = -12; i <= 12; i++) box(0.35, 2.11, 0.24, i % 2 ? iron : '#3a3345', -3, 1.62, 0.46 * i)
      box(0.8, 0.12, 4, brown, -1.95, 0.96, 0)
      for (let s of [-1, 1]) {
        box(0.24, 0.79, 1.36, iron, -2.2, 1.52, s * 1.04)
        for (let j = 0; j < 13; j++)
          box(
            0.07,
            0.23 + 0.4 * Math.sin(j * 0.85) ** 2,
            0.044,
            '#50ddaf',
            -2.07,
            1.52,
            s * 1.04 + 0.08 * (j - 6),
            true,
          )
      }
    }
    const sign = label(title, iron, glow, 3.28)
    sign.position.set(-2.38, 2.69, 0)
    sign.rotation.y = Math.PI * 0.5
    group.add(sign)
    scene.add(group)
    return group
  }
  return (g) => {
    const p = g.panel === 'dialog' && !g.dialog?.set ? closest(g.p) : null
    const interior = g.panel === 'play' && g.field?.room
    const k = interior ? g.field.origin : p && gap(p, g.p) < 24 ? p.id : null
    for (const [id, o] of cache) o.visible = false
    if (!venues[k]) return false
    if (!cache.has(k)) cache.set(k, make(k))
    const node = cache.get(k),
      e = road(g.p)
    const base = interior || e.pt
    node.position.set(base.x, 0, base.z)
    node.rotation.y = interior ? base.h : dir(e.e.a, e.e.b)
    node.visible = true
    return true
  }
}
