// Practical set for the prologue. All camera moves are world-space moves.
import * as T from 'three'
import { Geo } from '../game/geo'
export function setForHotel(scene, label) {
  const set = new T.Group(),
    geo = new Geo(),
    gold = '#d8a55d',
    coal = '#171923',
    teal = '#113337',
    lamp = '#fff0b6',
    wine = '#722535'
  scene.add(set)
  const box = (x, y, z, w, h, d, c) => geo.slab(x, y, z, w, h, d, c)
  box(0, -0.33, 0, 28, 0.31, 20, '#423633')
  box(0, -0.01, 0.1, 6, 0.014, 10, wine)
  for (const dir of [-1, 1]) {
    box(2.81 * dir, 0.006, 0.1, 0.048, 0.009, 10, gold)
    for (let i = 0; i < 7; i++) {
      const z = 4 - i * 1.48
      geo.cyl(2.4 * dir, z, 0, 0.06, 0.17, 0.15, gold, 12)
      geo.cyl(2.4 * dir, z, 0, 0.96, 0.033, 0.036, gold, 12)
      geo.cyl(2.4 * dir, z, 0.91, 1.02, 0.078, 0.065, gold, 12)
      if (i < 6)
        for (let n = 0; n < 12; n++)
          box(
            2.4 * dir,
            0.93 - Math.sin((n / 12) * Math.PI) * 0.21,
            z - (1.48 * n) / 12,
            0.05,
            0.053,
            0.14,
            wine,
          )
    }
  }
  for (const side of [-1, 1]) {
    const z = side * 5.4
    box(0, -0.02, z, 28, 9, 0.24, side < 0 ? coal : teal)
    for (let n = -5; n <= 5; n++) {
      const x = n * 2.2
      box(x, 0.1, z - side * 0.2, 1.98, 4, 0.12, n % 2 ? '#392b2b' : '#12383f')
      box(x, 0.15, z - side * 0.31, 1.85, 3.93, 0.1, n % 2 ? '#713f30' : '#102432')
      for (let t = -2; t <= 2; t++) box(x + t * 0.43, 0.17, z - side * 0.38, 0.027, 3.9, 0.03, gold)
      for (let y = 0; y < 6; y++) box(x, y * 0.74 + 0.23, z - side * 0.38, 1.9, 0.02, 0.07, gold)
      box(x, 1.3, z - side * 0.48, 0.12, 1.5, 0.16, gold)
      box(x, 1.44, z - side * 0.59, 0.28, 1.2, 0.16, lamp)
      for (let j = 0; j < 6; j++) box(x, 1.4 + j * 0.24, z - side * 0.63, 0.36, 0.04, 0.22, gold)
    }
    for (const x of [-7, -3.4, 3.4, 7]) {
      geo.cyl(x, z - side * 1.12, 0, 5, 0.31, 0.33, '#665148', 18)
      for (const y of [0.1, 0.25, 0.35, 3.58, 3.73, 3.91, 4.1])
        geo.cyl(x, z - side * 1.12, y, y + 0.07, 0.39, 0.39, gold, 18)
    }
  }
  for (const s of [-1, 1]) box(s * 8, 0, 0, 0.2, 9, 14, coal)
  for (let j = 0; j < 6; j++) box(0, 4 + j * 0.13, 0, 23, 0.08, 11 - j * 0.28, j % 2 ? gold : coal)
  const mesh = new T.Mesh(geo.build(), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  mesh.receiveShadow = true
  set.add(mesh)
  const lobby = label('S A M U D R A', '#20191d', '#f5c883', 4.6)
  lobby.position.set(0, 3.15, -4.63)
  set.add(lobby)
  const light = new T.PointLight('#ffce93', 19, 11, 1.6)
  light.position.set(-1, 3, 2)
  set.add(light)
  const rim = new T.PointLight('#82aef3', 11, 9, 1.5)
  rim.position.set(2, 2.7, -1.7)
  set.add(rim)
  const coin = new T.Mesh(
    new T.CylinderGeometry(0.042, 0.042, 0.009, 32),
    new T.MeshStandardMaterial({ color: '#ffc759', metalness: 0.38, roughness: 0.29 }),
  )
  set.add(coin)
  return { set, coin }
}
export function direction(g, cam, hotel, actor, dt) {
  const line = g.shot,
    who = line.who,
    n = line.i,
    t = Math.min(1, g.progress || 0)
  const morning = n > 7
  const pos = {
    guard: [-0.43, 0.14, 0.37],
    veer: [0.11, 1.67, Math.PI + 0.15],
    kiara: [0.14, -0.12, 0.07],
    rohan: [0.9, -0.36, -0.26],
    bunty: [0.15, 0.1, 0.02],
  }
  const other = who === 'veer' ? (morning ? 'bunty' : n === 1 ? 'guard' : 'kiara') : 'veer'
  const focus = who === 'veer' ? other : who
  const pair = n === 4 || n === 6 || n === 2
  const player = pos[who]
  const onStage = morning ? ['veer', 'bunty'] : n <= 1 ? ['guard', 'veer'] : ['kiara', 'veer', 'rohan']
  for (const id of onStage) {
    const [x, z, h] = pos[id]
    const other = pos[id === 'veer' ? focus : 'veer']
    const a = actor(
      'scene-' + id,
      id,
      { x, z },
      0,
      h,
      id === who ? 'talk' : id === 'rohan' ? 'cross' : id === 'kiara' ? 'shy' : 'move',
      0,
      dt,
    )
    if (a) {
      a.mood = id === who ? line.mood || 'calm' : id === 'rohan' ? 'smile' : 'sad'
      a.gaze = new T.Vector3(other[0], 1.57, other[1])
    }
  }
  const a = player[0],
    z = player[1],
    sign = who === 'veer' ? -1 : 1
  const close = n === 5 || n === 3 || n === 11
  const side = who === 'veer' ? -0.39 : who === 'rohan' ? -0.42 : 0.42
  cam.position.set(
    a + side + (t - 0.5) * 0.095,
    1.57 + (1 - t) * 0.085,
    z + sign * ((n === 0 ? 2.85 : pair ? 1.96 : close ? 1.16 : 1.48) - t * 0.17),
  )
  cam.fov = (close ? 34 : pair ? 36 : n === 0 ? 38 : 33) + Math.max(0, 1 - cam.aspect) * 24
  cam.lookAt(
    a + (pair ? (who === 'rohan' ? -0.195 : 0.2) : 0),
    who === 'kiara' ? (close ? 1.54 : 1.46) : n === 0 ? 1.32 : close ? 1.61 : 1.56,
    z,
  )
  const coin = hotel.coin
  coin.visible = n === 7 && t > 0.54
  if (coin.visible) {
    const u = (t - 0.54) / 0.46
    coin.position.set(0.51 - 0.5 * u, Math.max(0.05, 1.18 + 0.88 * u - 2.2 * u * u), 0.18 + u * 0.88)
    coin.rotation.set(u * 15, 0, u * 5)
    if (u > 0.36) {
      cam.position.set(-0.34, 0.56, 1.68)
      cam.lookAt(coin.position)
      cam.fov = 31
    }
  }
  cam.updateProjectionMatrix()
}
