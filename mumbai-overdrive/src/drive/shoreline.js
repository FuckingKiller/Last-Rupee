// The short beach activity shares world coordinates with the access road,
// like the other walkable venues. Keep the water, foam and line in 3D.
import * as T from 'three'
import { shift, dir, mix } from './world'

export function shoreline(scene) {
  const beach = new T.Group()
  scene.add(beach)
  function add(geo, color, x, y, z, parent = beach) {
    const obj = new T.Mesh(geo, new T.MeshLambertMaterial({ color, side: T.DoubleSide }))
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  const sand = add(new T.PlaneGeometry(90, 190).rotateX(-Math.PI / 2), '#edc684', 45.13, -0.004, 0)
  sand.receiveShadow = true
  const water = add(new T.PlaneGeometry(100, 190, 52, 45).rotateX(-Math.PI / 2), '#188895', -49.6, -0.058, 0)
  const pos = water.geometry.attributes.position
  const foam = []
  for (let row = 0; row < 3; row++) {
    const wave = add(new T.PlaneGeometry(0.21, 31, 1, 52).rotateX(-Math.PI / 2), '#e4f3ee', 0, 0.03, 0)
    foam.push(wave)
  }
  for (const s of [-1, 1]) {
    const z = 4.3 * s
    add(new T.CylinderGeometry(0.046, 0.05, 3, 12), '#d6b672', 1.1, 1.5, z)
    add(new T.BoxGeometry(0.043, 0.38, 0.84), '#e44324', 1.1, 2.78, z + s * 0.42)
    for (let i = 0; i < 4; i++) {
      const red = i % 2 === 0
      add(new T.CylinderGeometry(0.19, 0.22, 0.31, 12), red ? '#fb6644' : '#fff9cc', -3 - i * 2, 0.08, z)
      const p = (7 + 2 * i) * s
      add(new T.CylinderGeometry(0.035, 0.035, 2.6, 10), '#c19665', 3, 1.27, p)
      for (let k = 0; k < 10; k++)
        add(
          new T.ConeGeometry(1.45, 0.62, 1, 1, true, Math.PI * 0.2 * k, Math.PI * 0.2),
          k % 2 ? '#fff3c8' : red ? '#e45b29' : '#4bb4b5',
          3,
          2.61,
          p,
        )
    }
  }
  const ring = new T.Group()
  scene.add(ring)
  for (let i = 0; i < 8; i++) {
    const q = add(
      new T.TorusGeometry(0.396, 0.079, 8, 9, Math.PI / 4),
      i % 2 ? '#f74f11' : '#fff6df',
      0,
      0,
      0,
      ring,
    )
    q.rotation.z = (i * Math.PI) / 4
  }
  ring.rotation.x = Math.PI / 2
  return (g, actor, dt) => {
    const f = g.field
    beach.visible = !!f?.shore && g.panel === 'play'
    ring.visible = false
    if (!beach.visible) return false
    const r = f.room,
      t = g.time
    beach.position.set(r.x, 0, r.z)
    beach.rotation.y = r.h
    for (let i = 0; i < pos.count; i++)
      pos.setY(
        i,
        0.046 * Math.sin(t * 2.7 + pos.getX(i) * 1.4) + 0.03 * Math.sin(t * 1.9 + pos.getZ(i) * 0.92),
      )
    pos.needsUpdate = true
    water.geometry.computeVertexNormals()
    foam.forEach((q, j) => {
      const a = q.geometry.attributes.position
      for (let i = 0; i < a.count; i++) {
        const z = a.getZ(i)
        a.setX(
          i,
          -j * 2.34 +
            0.35 * Math.sin(t * 1.88 + j + z * 0.53) +
            0.15 * Math.sin(z * 2.7 + t) +
            0.09 * (i % 2),
        )
      }
      a.needsUpdate = true
    })
    if (f.rescue) {
      const waterPoint = f.stops[1],
        elapsed = f.elapsed ?? 0
      const back = Math.min(1, Math.max(0, (elapsed - 0.97) / 2.4))
      const swimmer = mix(waterPoint, shift(r, r.h, 1.35, -0.76), back)
      const bob = 0.075 * Math.sin(t * 3.4)
      const y = (bob - 1.05) * (1 - back)
      actor(
        'swimmer',
        'riderf',
        swimmer,
        y,
        dir(swimmer, g.p),
        elapsed < 1 ? 'wave' : back < 1 ? 'hold' : 'move',
        back > 0 && back < 1 ? 1.5 : 0,
        dt,
      )
      if (f.throwAt) {
        const a = Math.min(1, elapsed / 0.97)
        const q = mix(f.throwAt, swimmer, a)
        ring.visible = true
        ring.position.set(q.x, 1.22 * (1 - a) + (0.14 + bob + back) * a + 4.6 * a * (1 - a), q.z)
      }
    }
    return true
  }
}
