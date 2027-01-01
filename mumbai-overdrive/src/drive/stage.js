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
  group.add(service, light, blue, rain)
  const o = new T.Object3D()
  return {
    group,
    bus,
    auto,
    show(origin, h, time, position, dry = false) {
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
export function direction(g, cam, set, actor, dt) {
  const { who, i, mood } = g.shot
  const t = Math.min(1, Math.max(0, g.progress || 0))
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
      setCamera(cam, shift(center, h, 5.5 + t * (seq === 1 ? -2 : 1.3), 1.04), 2.06 + t * 0.2, center, 1.32, 47)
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
