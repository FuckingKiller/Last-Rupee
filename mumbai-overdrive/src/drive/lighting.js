import * as T from 'three'
import { gap, shift, nearby } from './world'
import { bridgeLights } from './scenery'
import { U } from '../game/shared'

// Project pools of light onto the deck without allocating a shadow map or a
// dynamic light for every street pole. Instance matrices carry world scale.
export function streetLighting(city) {
  const temp = new T.Object3D()
  const make = (geometry, material, capacity) => {
    const m = new T.InstancedMesh(geometry, material, capacity)
    m.frustumCulled = false
    m.count = 0
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.userData.gpuOnly = true
    city.add(m)
    return m
  }
  const stamp = (mesh, q, y, h, w, d, t = 1) => {
    if (mesh.count >= mesh.instanceMatrix.count) return
    temp.position.set(q.x, y, q.z)
    temp.rotation.y = h
    temp.scale.set(w, t, d)
    temp.updateMatrix()
    mesh.setMatrixAt(mesh.count++, temp.matrix)
  }
  const shade = (warm) =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: { night: U.uNight },
      blending: warm ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv*2.0-1.0;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
      }`,
      fragmentShader: `
      varying vec2 coord;
      uniform float night;
      void main(){
        float r=dot(coord,coord);
        ${warm ? 'float a=pow(max(0.0,1.0-r),2.7); gl_FragColor=vec4(1.0,0.67,0.35,night*a*0.225);' : 'float b=dot(coord*coord,coord*coord); gl_FragColor=vec4(0.018,0.013,0.036,(1.0-smoothstep(0.17,1.0,b))*.58);'}
      }`,
    })
  const ground = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const light = make(ground, shade(true), 140)
  const contact = make(ground, shade(false), 60)
  const bulb = make(
    new T.SphereGeometry(1, 8, 5),
    new T.MeshBasicMaterial({ color: '#fff1c6', toneMapped: false }),
    140,
  )
  light.renderOrder = 1
  contact.renderOrder = 2
  const key = new T.PointLight('#ffc788', 0, 15, 1.8)
  city.add(key)
  return (p, night, cars, cast) => {
    let closest = Infinity
    bulb.count = light.count = contact.count = 0
    key.intensity = 0
    if (night > 0.05) {
      const lamp = (q, h, y) => {
        const d = gap(q, p)
        if (d > 245) return
        stamp(bulb, q, y, h, 0.158, 0.29, 0.08)
        if (d > 115) return
        const ctr = shift(q, h, 2.15)
        stamp(light, ctr, 0.014, h, 15.8, 10.6)
        if (d < closest) {
          closest = d
          key.position.set(q.x, y - 0.32, q.z)
          key.intensity = night * Math.max(0, 1 - d / 13) * 56
        }
      }
      for (const l of bridgeLights) lamp(l, l.h, 7.35)
      for (const l of nearby(p, 155, 'trees'))
        if (l.k > 0.69 && (!l.type || l.type === 'lamp') && !l.mesh?.state)
          lamp(shift(l, l.h, 1.8 * l.size), l.h, 6.33 * l.size)
    }
    for (const c of cars)
      if (c?.spec && gap(c, p) < 80) stamp(contact, c, 0.019, c.h, c.spec.W * 1.42, c.spec.L * 1.3)
    for (const a of cast.values()) {
      const root = a.body.root
      if (root.visible && root.position.y < 0.25)
        stamp(contact, root.position, 0.021, root.rotation.y, 1.32, 0.94)
    }
    for (const mesh of [light, contact, bulb]) mesh.instanceMatrix.needsUpdate = true
  }
}
