import * as T from 'three'

// Reusable small stage properties. Geometry is built once for the session.
export function equipment(city) {
  const parts = new Map()
  for (const key of ['case', 'speaker', 'panel', 'switch', 'bench', 'proof', 'float', 'flask', 'lens']) {
    const g = new T.Group()
    parts.set(key, g)
    const part = (geo, color, x, y, z) => {
      let mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.64 }))
      mesh.position.set(x, y, z)
      mesh.castShadow = mesh.receiveShadow = true
      g.add(mesh)
      return mesh
    }
    const box = (w, h, d, ...a) => part(new T.BoxGeometry(w, h, d), ...a)
    const cyl = (r, h, ...a) => part(new T.CylinderGeometry(r, r, h, 18), ...a)
    const ink = '#15222e',
      metal = '#adad9e',
      amber = '#ffc757'
    if (key === 'lens') {
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          box(0.58, 0.045, 0.095, amber, 0.67 * x, 0.055, 0.83 * z)
          box(0.095, 0.045, 0.58, amber, 0.91 * x, 0.055, 0.6 * z)
        }
    } else if (key === 'float') {
      cyl(0.055, 1.5, metal, 0, 0.75, 0)
      part(new T.TorusGeometry(0.38, 0.098, 10, 26), '#f84419', 0, 1, 0.13)
      for (let side of [-1, 1]) box(0.2, 0.202, 0.22, '#fff1cb', 0.38 * side, 1, 0.13)
    } else if (key === 'case') {
      box(0.88, 0.38, 0.43, '#9b3920', 0, 0.23, 0)
      box(0.9, 0.075, 0.46, ink, 0, 0.35, 0)
      box(0.31, 0.085, 0.086, metal, 0, 0.455, 0)
      for (const x of [-0.28, 0.28]) box(0.083, 0.17, 0.49, amber, x, 0.3, 0)
    } else if (key === 'speaker') {
      box(0.83, 1.47, 0.58, ink, 0, 0.75, 0)
      for (const y of [0.48, 1.12]) {
        const r = y < 1 ? 0.314 : 0.195
        cyl(r, 0.62, metal, 0, y, 0).rotation.x = 1.571
        cyl(r - 0.035, 0.645, '#27252a', 0, y, 0).rotation.x = 1.571
        cyl(r * 0.3, 0.669, ink, 0, y, 0).rotation.x = 1.571
      }
    } else if (key === 'proof') {
      cyl(0.049, 1.7, metal, 0, 0.86, 0)
      box(1.24, 0.95, 0.14, ink, 0, 1.55, 0)
      for (const k of [-1, 1]) {
        box(1.08, 0.79, 0.02, '#f4deb4', 0, 1.55, 0.077 * k)
        for (let i = 0; i < 6; i++)
          box(i % 3 ? 0.72 : 0.48, 0.038, 0.02, i === 0 ? '#bb4c22' : ink, 0, 1.79 - i * 0.099, 0.092 * k)
        box(0.19, 0.14, 0.02, '#be3c19', 0.32, 1.29, 0.096 * k).rotation.z = -0.17
      }
    } else if (key === 'bench' || key === 'flask') {
      box(1.45, 0.087, 0.68, '#986742', 0, 0.87, 0)
      for (let x of [-0.6, 0.6]) for (let z of [-0.28, 0.28]) box(0.06, 0.87, 0.06, ink, x, 0.44, z)
      if (key === 'flask') {
        cyl(0.14, 0.47, metal, 0, 1.14, 0)
        cyl(0.1, 0.063, ink, 0, 1.4, 0)
        for (let x of [-0.45, 0.45]) cyl(0.063, 0.14, '#ad5933', x, 0.98, 0.12)
      } else {
        box(0.84, 0.042, 0.49, '#8f2935', 0, 0.941, 0)
        box(0.63, 0.025, 0.32, '#e6c58f', -0.18, 0.978, 0).rotation.y = 0.2
        cyl(0.06, 0.15, '#eb9031', 0.59, 0.99, 0)
      }
    } else {
      box(0.94, 1.32, 0.56, ink, 0, 0.68, 0)
      box(0.88, 0.91, 0.6, '#687979', 0, 0.83, 0)
      for (let j = 0; j < 3; j++) {
        box(0.54, 0.066, 0.63, j === 0 ? '#56ffb4' : amber, 0, 1.12 - j * 0.105, 0)
        cyl(0.079, 0.69, j === 2 ? '#cf4222' : ink, -0.23 + 0.23 * j, 0.58, 0).rotation.x = Math.PI / 2
      }
    }
    g.visible = false
    city.add(g)
  }
  return (stop) => {
    for (const [type, g] of parts) {
      g.visible = stop?.type === type
      if (g.visible) {
        g.position.set(stop.x, 0.029, stop.z)
        g.rotation.y = stop.h
      }
    }
  }
}
