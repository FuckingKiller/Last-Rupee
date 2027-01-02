import * as T from 'three'
import { Car } from '../game/cars'
import { places as P, shift, dir, mix, road } from './world'

// Cast call. The actors, cab and passing bus use the playable road and vehicle meshes.
export function nightSet(scene, label) {
  const group = new T.Group()
  scene.add(group)
  const light = new T.PointLight('#f7b765', 19, 9, 1.5)
  const blue = new T.PointLight('#88bbff', 12, 9, 1.6)
  const service = label('27  /  WORLI', '#101d25', '#fce580', 2.12)
  const bus = new Car('bus', '#c72c30'),
    auto = new Car('rani', '#ffb116')
  const rain = new T.InstancedMesh(
    new T.BoxGeometry(0.009, 0.185, 0.009),
    new T.MeshBasicMaterial({ color: '#95aaba' }),
    410,
  )
  rain.frustumCulled = false
  const keepsake = new T.Group()
  const gold = new T.MeshBasicMaterial({ color: '#ffda6b' })
  const box = new T.Mesh(
    new T.BoxGeometry(0.114, 0.056, 0.1),
    new T.MeshStandardMaterial({ color: '#841429' }),
  )
  const lid = new T.Mesh(new T.BoxGeometry(0.114, 0.1, 0.021), box.material)
  lid.position.set(0, 0.07, -0.056)
  lid.rotation.x = -0.19
  const band = new T.Mesh(new T.TorusGeometry(0.02, 0.0036, 8, 36), gold)
  band.position.y = 0.043
  const stone = new T.Mesh(new T.OctahedronGeometry(0.008), new T.MeshBasicMaterial({ color: '#fffaff' }))
  stone.position.y = 0.068
  keepsake.add(box, lid, band, stone)
  const coin = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.004, 32), gold)
  const hotel = new T.Group()
  const marquee = label('SAMUDRA   /   COLABA', '#251926', '#ffe1a8', 4)
  marquee.position.set(0, 3.22, -2.7)
  hotel.add(marquee)
  for (const x of [-3, -1.85, 1.85, 3]) {
    const column = new T.Mesh(
      new T.CylinderGeometry(0.13, 0.16, 3.9, 14),
      new T.MeshStandardMaterial({ color: '#b18449' }),
    )
    column.position.set(x, 1.91, -2.7)
    hotel.add(column)
  }
  for (let j = 0; j < 3; j++) {
    const step = new T.Mesh(
      new T.BoxGeometry(8, 0.1, 2.2 - j * 0.45),
      new T.MeshStandardMaterial({ color: j % 2 ? '#503d4a' : '#ead9bb' }),
    )
    step.position.set(0, 0.11 + j * 0.095, -3.15 - j * 0.22)
    hotel.add(step)
  }
  const facade = new T.Mesh(new T.BoxGeometry(8, 4, 0.25), new T.MeshStandardMaterial({ color: '#271c32' }))
  facade.position.set(0, 2, -3.8)
  hotel.add(facade)
  const panes = new T.MeshBasicMaterial({ color: '#efaa53' })
  for (let i = -13; i <= 13; i++) {
    const slat = new T.Mesh(new T.BoxGeometry(i % 4 === 0 ? 0.15 : 0.018, 2.45, 0.04), panes)
    slat.position.set(i * 0.283, 1.56, -3.65)
    hotel.add(slat)
  }
  group.add(service, light, blue, rain, keepsake, coin, hotel)
  const o = new T.Object3D()
  return {
    group,
    bus,
    auto,
    keepsake,
    coin,
    hotel,
    show(origin, h, time, position, dry = false) {
      hotel.visible = keepsake.visible = coin.visible = false
      rain.visible = !dry
      service.visible = !dry
      const b = shift(origin, h, position, -3.8),
        cab = shift(origin, h, -1, 2.7)
      bus.put(b.x, b.z, h)
      bus.lights = 1
      auto.put(cab.x, cab.z, h - 0.19)
      auto.lights = 1
      const sign = shift(bus, h, bus.spec.L / 2 + 0.065)
      service.position.set(sign.x, 2.65, sign.z)
      service.rotation.y = h
      const p = shift(origin, h, 1.3, -1)
      light.position.set(p.x, 3.4, p.z)
      blue.position.set(cab.x, 2.6, cab.z)
      for (let i = 0; i < rain.count; i++) {
        const t = time * (0.87 + 0.13 * (i % 7))
        o.position.set(
          origin.x + ((i * 3.731 + t * 0.82) % 15) - 7.5,
          9 - ((i * 0.983 + t * 8) % 9),
          origin.z + ((i * 2.317) % 16) - 8,
        )
        o.rotation.z = 0.12
        o.updateMatrix()
        rain.setMatrixAt(i, o.matrix)
      }
      rain.instanceMatrix.needsUpdate = true
    },
  }
}
function setCamera(cam, eye, y, target, level, fov) {
  cam.position.set(eye.x, y, eye.z)
  cam.lookAt(target.x, level, target.z)
  cam.fov = fov + Math.max(0, 1 - cam.aspect) * 21
  cam.updateProjectionMatrix()
}
function castPair(actor, who, id, p, q, dt, kind, mood) {
  const man = actor('scene-' + id, id, p, 0, dir(p, q), who === id ? 'talk' : kind, 0, dt)
  man.gaze = new T.Vector3(q.x, 1.58, q.z)
  man.mood = who === id ? mood : 'calm'
  return man
}
function memory(g, cam, set, actor, dt, t, i) {
  const atHotel = i <= -3
  const origin = atHotel ? P.hotel : P.sea
  const h = atHotel ? road(origin).e.h : dir(origin, P.span)
  const at = (f, l) => shift(origin, h, f, l)
  set.show(origin, h, g.time, i === -1 ? -21 + t * 23 : -65, atHotel)
  if (atHotel) {
    set.hotel.visible = true
    set.hotel.position.set(origin.x, 0, origin.z)
    set.hotel.rotation.y = h + Math.PI / 2
    // All narration is internal. The previous game’s engagement is seen in
    // fragments, then the same auto and radio carry into the playable night.
    const a = at(-0.93, 0),
      b = at(0.78, 0.42),
      r = at(0.73, -0.59)
    const veer = castPair(actor, '', 'veer', a, b, dt, 'hold', 'sad')
    veer.mood = i === -5 ? 'smile' : 'sad'
    const kiara = castPair(actor, '', 'kiara', b, a, dt, 'shy', 'sad')
    kiara.mood = 'sad'
    const rohan = castPair(actor, '', 'rohan', r, a, dt, i === -3 ? 'hold' : 'cross', 'proud')
    rohan.mood = 'proud'
    const hand = (body) => {
      const bone = body.body.bones[body.body.at.RightHand]
      return bone.getWorldPosition(new T.Vector3())
    }
    const to = hand(veer)
    if (i === -6) {
      const focus = mix(b, r, 0.5)
      setCamera(cam, at(-1.5 + t * 0.5, -0.8 + 0.7 * t), 1.95 - t * 0.28, focus, 1.47, 47)
    } else if (i === -7) {
      setCamera(cam, at(0.2 + 0.28 * t, 0.6 - 0.47 * t), 1.63, a, veer.headAt().y - 0.09, 37 - 6 * t)
    } else if (i === -5) {
      set.keepsake.visible = true
      set.keepsake.position.copy(to)
      set.keepsake.position.y += 0.07
      set.keepsake.position.x += Math.sin(h) * 0.115
      set.keepsake.position.z += Math.cos(h) * 0.115
      set.keepsake.rotation.y = h
      if (t < 0.4) {
        const pt = set.keepsake.position
        setCamera(cam, shift(pt, h, 0.39 + t * 0.22, -0.13), pt.y + 0.21, pt, pt.y + 0.02, 30)
      } else setCamera(cam, at(0.29, -1.15 + 0.4 * t), 1.57, a, veer.headAt().y - 0.13, 43)
    } else if (i === -4) {
      const focus = t < 0.55 ? b : mix(b, r, 0.53)
      setCamera(
        cam,
        at(-0.54 - (t < 0.55 ? 0 : 0.38), 0.33 - 0.71 * t),
        1.61,
        focus,
        kiara.headAt().y - 0.1,
        t < 0.55 ? 38 : cam.aspect < 0.84 ? 68 : 47,
      )
    } else {
      const fall = Math.min(1, t * 3.9)
      set.coin.visible = true
      set.coin.position.copy(hand(rohan)).lerp(to, fall)
      set.coin.position.y += 0.045 + Math.sin(fall * Math.PI) * 0.26
      set.coin.rotation.x = fall * Math.PI * 4
      if (t < 0.35) setCamera(cam, at(-0.44, -1.58), 1.54, set.coin.position, set.coin.position.y + 0.04, 32)
      else if (t < 0.72) setCamera(cam, at(-0.36, -0.74), 1.6, r, rohan.headAt().y - 0.12, 38)
      else setCamera(cam, at(0.25, -0.55), 1.55, a, veer.headAt().y - 0.1, 32)
    }
  } else {
    const a = at(-0.85, 0.59),
      b = at(1.5, 0.36)
    const v = castPair(actor, '', 'veer', a, b, dt, 'hold', 'sad')
    v.mood = 'sad'
    if (i === -2) {
      setCamera(
        cam,
        at(-6.4 + t * 2.8, 1.5 - t * 2),
        2.8 - t * 1.2,
        at(-1, 1.66),
        1.03,
        cam.aspect < 0.8 ? 63 : 45,
      )
    } else {
      castPair(actor, '', 'asha', b, a, dt, 'phone', 'shock')
      setCamera(cam, at(7 - t * 2, 2.2 - 3 * t), 4.12 - t * 2.26, at(-0.35, -1.6), 1.29, 49)
    }
  }
  return origin
}
export function direction(g, cam, set, actor, dt) {
  const { who, i, mood } = g.shot
  const t = Math.min(1, Math.max(0, g.progress || 0))
  if (i < 0) return memory(g, cam, set, actor, dt, t, i)
  const distress = i === 8,
    origin = distress ? P.worli : P.sea,
    h = dir(origin, distress ? P.mill : P.span)
  const at = (f, l) => shift(origin, h, f, l)
  set.show(origin, h, g.time, distress ? -0.8 : i === 0 ? -15 + t * 20 : i === 1 ? 5 + t * 17 : 28)
  const a = at(-0.85, 0),
    b = at(0.88, 0.18)
  if (distress) {
    const driver = castPair(actor, who, 'meena', at(0.2, -1.82), at(0.6, 0), dt, 'phone', 'shock')
    const level = driver.headAt().y
    setCamera(cam, at(1.42, 0.05 + t * 0.3), 1.48, at(0.2, -1.82), level - 0.13, 38)
  } else {
    const man = castPair(actor, who, 'veer', a, b, dt, 'hold', mood)
    const lead = castPair(actor, who, 'asha', b, a, dt, 'phone', mood)
    if (i === 0) {
      setCamera(cam, at(10 - t * 3, 1.1 - t * 1.4), 3.35 - t * 1.45, at(0, -0.33), 1.2, 46)
    } else if (i === 4 || i === 10) {
      setCamera(cam, at(0.06 + t * 0.27, -3.55 + t * 0.45), 1.61, origin, 1.35, cam.aspect < 0.86 ? 69 : 42)
    } else {
      const v = who === 'veer',
        f = v ? 1 : -1
      const eye = at(f * (0.63 - 0.25 * t), -0.96 + t * 0.12)
      const y = (v ? man : lead).headAt().y
      setCamera(cam, eye, 1.63 + t * 0.03, v ? a : b, y - 0.11, i === 7 ? 31 : 39)
    }
  }
  return origin
}
// All mission scenes have a listener and a reverse angle on the speaker.
export function exchange(g, cam, actor, dt, set) {
  const line = g.dialog,
    partner = line.partner || (line.who === 'veer' ? 'bunty' : line.who)
  const p = g.p,
    edge = road(p),
    h = dir(edge.e.a, edge.e.b)
  const center = edge.pt
  const a = shift(center, h, -0.91),
    b = shift(center, h, 0.91)
  const v = line.who === 'veer',
    seq = line.sequence || 1
  const veer = castPair(actor, line.who, 'veer', a, b, dt, 'move', line.mood || 'calm')
  const other =
    partner === 'veer' ? veer : castPair(actor, line.who, partner, b, a, dt, 'hip', line.mood || 'calm')
  const t = Math.min(1, (g.time - (line.at ??= g.time)) / 5)
  if (line.set) {
    set.group.visible = true
    set.show(center, h, g.time, line.set === 'morning' && seq === 1 ? -4 + 4 * t : 0, line.set === 'morning')
    if (seq === 1 || seq === line.count) {
      setCamera(
        cam,
        shift(center, h, 5.5 + t * (seq === 1 ? -2 : 1.3), 1.04),
        2.06 + t * 0.2,
        center,
        1.32,
        47,
      )
    } else {
      setCamera(
        cam,
        shift(center, h, (v ? 1 : -1) * (0.5 - t * 0.14), -0.91),
        1.63,
        v ? a : b,
        (v ? veer : other).headAt().y - 0.11,
        41,
      )
    }
  } else if (seq === 1 && cam.aspect > 1.25 && partner !== 'veer') {
    setCamera(cam, shift(center, h, 0.08, -2.8 + t * 0.26), 1.65, center, 1.39, 40)
  } else {
    const eye = shift(center, h, (v ? 1 : -1) * (0.71 - t * 0.22), -1.02)
    setCamera(cam, eye, 1.64, v ? a : b, (v ? veer : other).headAt().y - 0.13, seq % 3 === 0 ? 34 : 40)
  }
  return center
}
