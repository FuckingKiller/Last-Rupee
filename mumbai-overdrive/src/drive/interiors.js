import * as T from 'three'
import { closest, dir, gap, road } from './world'

// Portable location sets. Local Z connects the actors. Camera stands on +X.
// Keep each location out of the street collision grid and only draw it during
// the corresponding cut or conversation.
const venues = {
  room: ['MONSOON ROOM', '#651632', '#f6b155'],
  club: ['SAFFRON', '#3d173e', '#ff7059'],
  rang: ['RANGREZ', '#16443e', '#efbb62'],
  garage: ['ROXY  /  MOTOR WORKS', '#183643', '#fba344'],
  gym: ['SHIVAJI PARK   ·   AKHARA', '#2b2834', '#f1a464'],
  radio: ['RADIO DHADKAN', '#221d34', '#ea7053'],
  bar: ['BLUE DOOR', '#152c48', '#f5c479'],
}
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
    const k = p && gap(p, g.p) < 24 ? p.id : null
    for (const [id, o] of cache) o.visible = false
    if (!venues[k]) return false
    if (!cache.has(k)) cache.set(k, make(k))
    const node = cache.get(k),
      e = road(g.p)
    node.position.set(e.pt.x, 0, e.pt.z)
    node.rotation.y = dir(e.e.a, e.e.b)
    node.visible = true
    return true
  }
}
