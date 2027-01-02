import { portraits } from './portraits'
import { buildLandmarks } from './landmarks'
import { monuments } from './blocks'
import { places as P } from './world'
import { shoreline } from './shoreline'
import { streetLighting } from './lighting'
import { locations } from './interiors'
import { equipment } from './equipment'
import { surfaces } from './roadside'
import { software } from './raster'
import { nightSet, direction, exchange } from './stage'
import { streetscape } from './streetscape'
import * as T from 'three'
import { Geo, rgb, S } from '../game/geo'
import { Props } from '../game/props'
import { Sky } from '../game/sky'
import { U, facadeMat, groundMat } from '../game/shared'
import { plainAsphalt, grainTexture } from '../game/textures'
import { groundShadows } from './shadows'
import { Car, CarPool } from '../game/cars'
import { Human, LOOKS, starLook, veerLook } from '../game/humans'
import { loadPeople } from '../game/people'
import { shift, all, mix, gap, dir, nearby, palette, edges, shore, buildings, trees } from './world'
import { frontages, fixtures, sands } from './world'
import { camera, bridge } from './scenery'
import { settings } from './engine'

const v = (p, y) => [p.x, y, p.z]
function ribbon(g, p, h, d, width, y, col, l = 0) {
  const a = shift(p, h, 0, l - width),
    b = shift(p, h, 0, l + width)
  g.quad(
    v(a, y),
    v(b, y),
    v(shift(b, h, d), y),
    v(shift(a, h, d), y),
    0,
    1,
    0,
    rgb(col),
    0,
    0,
    width / 4,
    d / 8,
  )
}
function chunks() {
  const cells = new Map()
  return {
    at(p) {
      const k = Math.floor(p.x / 154) * 100 + Math.floor(p.z / 154)
      if (!cells.has(k)) cells.set(k, new Geo())
      return cells.get(k)
    },
    install(scene, mat, shadow = false) {
      for (const [id, c] of cells) {
        cells.delete(id)
        const m = new T.Mesh(c.build(), mat)
        m.userData.street = !!mat.userData.asphalt
        m.castShadow = shadow
        m.receiveShadow = true
        m.updateMatrix()
        m.matrixAutoUpdate = false
        scene.add(m)
      }
      cells.clear()
    },
  }
}
function label(s, bg = '#125662', color = '#fff1cd', size = 4) {
  const c = document.createElement('canvas')
  const density = size <= 4.8 ? 0.5 : 1
  c.width = 768 * density
  c.height = 160 * density
  const g = c.getContext('2d')
  if (density < 1) g.scale?.(density, density)
  g.fillStyle = bg
  g.fillRect(0, 0, 768, 160)
  g.strokeStyle = color
  g.lineWidth = 5
  g.strokeRect(8, 8, 752, 144)
  g.textAlign = 'center'
  g.fillStyle = color
  g.font = 'bold 76px "Barlow Condensed",sans-serif'
  g.fillText(s, 384, 106, 710)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const m = new T.Mesh(
    new T.PlaneGeometry(size, size / 4.8),
    new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
  )
  return m
}
export function buildMumbai(scene) {
  for (const ring of shore) {
    const shape = new T.Shape(ring.map(([x, z]) => new T.Vector2(x, -z)))
    const mesh = new T.Mesh(
      new T.ShapeGeometry(shape).rotateX(-Math.PI / 2),
      new T.MeshLambertMaterial({ color: 0x8c8679, side: T.DoubleSide }),
    )
    mesh.position.y = -0.14
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  const asphalt = chunks(),
    line = chunks(),
    wall = chunks()
  // Build a connected triangle surface with city-space UVs. No two roads
  // share a patch of asphalt, including the multi-arm junctions at Worli.
  const pavement = ([points, ids], target, height, hex) => {
    const col = rgb(hex)
    for (let i = 0; i < ids.length; i += 3) {
      const [x, z] = points[ids[i]],
        g = target.at({ x, z })
      const idx = g.p.length / 3
      for (let j = 0; j < 3; j++) {
        const [u, v] = points[ids[i + j]]
        g.p.push(u, height, v)
        g.c.push(...col)
        g.n.push(0, 1, 0)
        g.u.push(u / 7, v / 7)
        g.f.push(0, 0)
      }
      g.i.push(idx, idx + 1, idx + 2)
    }
  }
  pavement(surfaces.paving, asphalt, -0.015, '#b2b2b2')
  pavement(surfaces.walk, line, -0.058, '#b0aba0')
  for (const [x, z, u, v] of surfaces.marks) {
    const a = { x, z },
      b = { x: u, z: v }
    ribbon(line.at(a), a, dir(a, b), gap(a, b) + 0.018, 0.075, 0.008, '#eee4d6')
  }
  for (const e of edges) {
    const g = line.at(e.mid),
      h = e.h
    const [start, end] = surfaces.trims[e.id]
    const stop = e.d - end
    if (stop - start < 1) continue
    for (const side of [-1, 1]) {
      ribbon(g, shift(e.a, h, start), h, stop - start, 0.052, 0.008, '#ffc953', side * 0.13)
      if (e.w > 6)
        for (let j = start + 1; j < stop; j += 8)
          ribbon(g, shift(e.a, h, j), h, Math.min(3.8, stop - j), 0.069, 0.008, '#f0ede3', side * e.w * 0.5)
    }
    if (start > 0 && !e.bridge && stop - start > 9)
      for (let j = 1 - e.w; j < e.w - 1; j += 1.4)
        ribbon(g, shift(e.a, h, start + 0.2), h, 1.9, 0.34, 0.012, '#ded5c6', j)
  }
  const asphaltMat = groundMat(plainAsphalt(), 0.52, { side: T.DoubleSide })
  asphaltMat.userData.asphalt = true
  asphalt.install(scene, asphaltMat)
  line.install(scene, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  for (const b of buildings) {
    if (b.site) continue
    const { x, z, w, d, h, k } = b,
      g = wall.at(b),
      n = k / 998
    const { kind, seed } = b
    const c =
      kind === 'tower'
        ? ['#6192ac', '#456977', '#73929d', '#659092'][seed % 4]
        : kind === 'deco'
          ? ['#e7bb8a', '#b8d7be', '#f9dba6', '#edac99', '#b3cfcd'][seed % 5]
          : kind === 'heritage'
            ? ['#a38767', '#9e7861', '#d1b58d', '#b59f85'][seed % 4]
            : kind === 'shed'
              ? ['#89493d', '#737777', '#985e43', '#695958'][seed % 4]
              : palette[k % palette.length]
    if (kind === 'shed') {
      const y = Math.min(h - 1, 7.5)
      g.box(x - w / 2, -0.18, z - d / 2, x + w / 2, y, z + d / 2, c, S.shed, n, 4, 5)
      g.hip(x - w / 2 - 0.15, z - d / 2 - 0.15, x + w / 2 + 0.15, z + d / 2 + 0.15, y, 1.9, '#69554e')
      if (seed % 7 === 0) g.cyl(x - 2, z - 2, y, y + 7, 1, 0.56, '#87392c')
      continue
    }
    if (kind === 'tower') {
      const rise = seed % 3 === 0
      g.box(x - w / 2, -0.2, z - d / 2, x + w / 2, h, z + d / 2, c, S.glass, n, 2.15, 3.28)
      for (let i of [-1, 1])
        g.slab(x + i * (w * 0.5 - 0.22), 0, z, 0.5, h + 0.41, d + 0.43, seed % 2 ? '#ddd7c4' : '#546372')
      if (rise) g.slab(x, h, z, w * 0.69, 3.3, d * 0.71, c, S.glass)
      for (let y = 4; y < h; y += 12) g.slab(x, y, z, w + 0.45, 0.28, d + 0.5, '#acc2bf')
      continue
    }
    g.box(x - w / 2, -0.2, z - d / 2, x + w / 2, 3.4, z + d / 2, '#847260', S.shop, n)
    g.box(
      x - w / 2,
      3.4,
      z - d / 2,
      x + w / 2,
      h,
      z + d / 2,
      c,
      kind === 'deco'
        ? S.deco
        : kind === 'chawl'
          ? S.home
          : kind === 'heritage'
            ? S.ribbon
            : [S.home, S.deco, S.home, S.ribbon][k % 4],
      n,
    )
    g.slab(x, 3.25, z, w + 0.85, 0.27, d + 0.85, k % 2 ? '#922e23' : '#d5c1a2')
    g.slab(x, h, z, w + 0.38, 0.26, d + 0.38, '#aba79a')
    if (kind === 'chawl' || kind === 'villa') {
      g.hip(
        x - w / 2 - 0.29,
        z - d / 2 - 0.29,
        x + w / 2 + 0.29,
        z + d / 2 + 0.29,
        h + 0.22,
        1.99,
        seed % 2 ? '#963f2a' : '#704338',
      )
    } else if (kind === 'deco') {
      for (let i of [-1, 1]) {
        g.slab(x + i * w * 0.19, h, z, 0.36, 1.06, d * 0.94, '#e8d2ab')
        for (let j = 4.4; j < h; j += 3.5)
          g.cyl(x + i * (w * 0.5 - 1.62), z, j, j + 0.25, 2.12, 2.12, '#f1e6cf', 8)
      }
    } else if (kind === 'heritage') {
      g.hip(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h, 2.91, '#714438')
      for (let i of [-1, 1]) g.slab(x + i * w * 0.42, 0, z, 0.53, h + 0.52, d + 0.43, '#e6c599')
    } else if (k % 2) g.cyl(x, z, h + 0.2, h + 2, 1.2, 1.16, '#293044', 10)
    else g.box(x - 2, h, z - 2, x + 2, h + 2, z + 2, c)
    if (k % 3 === 0) for (let j = 6.4; j < h; j += 3.45) g.slab(x, j, z, w + 1, 0.19, d + 0.42, '#dfc9af')
  }
  wall.install(scene, facadeMat, true)
  const mat = new T.MeshLambertMaterial()
  const beams = new T.InstancedMesh(new T.BoxGeometry(), mat, bridge.length)
  const o = new T.Object3D(),
    up = new T.Vector3(0, 1, 0)
  bridge.forEach(({ a, b, ya, yb, c, w }, i) => {
    const vec = new T.Vector3(b.x - a.x, yb - ya, b.z - a.z)
    o.position.set((a.x + b.x) * 0.5, (ya + yb) * 0.5, (a.z + b.z) * 0.5)
    o.scale.set(w, vec.length() + w * 0.26, w)
    o.quaternion.setFromUnitVectors(up, vec.normalize())
    o.updateMatrix()
    beams.setMatrixAt(i, o.matrix)
    beams.setColorAt(i, new T.Color(c))
  })
  beams.castShadow = true
  scene.add(beams)
  const props = new Props()
  for (const p of trees) {
    p.mesh = props.put(
      p.k > 0.69 ? 'lamp' : p.k > 0.48 ? (p.k > 0.59 ? 'tree2' : 'tree') : p.k > 0.25 ? 'palm2' : 'palm',
      p.x,
      p.z,
      {
        s: p.size,
        y: 0,
        rot: p.h,
      },
    )
  }
  for (const p of fixtures) p.mesh = props.put(p.type, p.x, p.z, { rot: p.h, y: 0 })
  for (const p of frontages) {
    const m = label(p.name, '#134952', '#fff5de', 6.6)
    m.rotation.y = p.rot
    const q = shift(p, p.rot, 0.17)
    m.position.set(q.x, 3.85, q.z)
    p.board = m
    scene.add(m)
  }
  for (const p of sands) {
    const land = new T.Mesh(
      new T.CircleGeometry(46, 48).rotateX(-Math.PI / 2),
      new T.MeshLambertMaterial({ color: 0xdcb687 }),
    )
    land.position.set(p.x, -0.08, p.z)
    scene.add(land)
  }
  buildLandmarks(scene, label)
  props.finish(true)
  scene.add(props.group)
  return props
}
export function model(id, s) {
  return { ...wardrobe(id, s), role: id }
}
function wardrobe(id, s) {
  const v = s.styles[id] || {}
  if (id === 'asha')
    return {
      shape: 'f2',
      tall: 1.02,
      hair: 'bob',
      hairColor: '#211913',
      iris: '#4f3629',
      wear: [
        { id: 'office', color: '#426c7d', color2: '#f3bf46' },
        { id: 'flats', color: '#1d2431' },
        { id: 'drops' },
      ],
    }
  if (id === 'sunita') {
    const host = v.outfit >= 2
    return {
      shape: 'f3',
      tall: 1.012,
      hair: host ? 'wavy' : 'bun',
      hairColor: host ? '#421e26' : '#191216',
      iris: '#58301e',
      bangles: host ? '#ffcd77' : '#cd9948',
      wear: host
        ? [
            { id: 'gown', color: '#991b42', rough: 0.35 },
            { id: 'stiletto', color: '#201620' },
            { id: 'hoops', color: '#e8ae59' },
            { id: 'pearls', color: '#fce3a4' },
          ]
        : [
            { id: 'sweater', color: '#316f79', rough: 0.82, puff: 1 },
            { id: 'kurta', color: '#316f79', puff: 15 },
            { id: 'harem', color: '#f8d9a2', puff: 1 },
            { id: 'flats', color: '#643525' },
          ],
    }
  }
  if (id === 'meena')
    return {
      shape: 'f4',
      tall: 0.99,
      hair: 'braid',
      hairColor: '#28191a',
      iris: '#593930',
      bangles: '#ceae7b',
      wear: [{ id: 'jeansF', color: '#c34634', color2: '#233440' }, { id: 'sneak' }],
    }
  if (id === 'damle')
    return {
      shape: 'koli',
      tall: 1.04,
      hair: 'swept',
      hairColor: '#808285',
      iris: '#251411',
      wear: [
        { id: 'suitM', color: '#354753', color2: '#a5783f' },
        { id: 'derby', color: '#35231b' },
      ],
    }
  if (id === 'veer')
    return veerLook(s.outfit, s.gear.includes('fade') ? 'fade' : 'messy', s.gear.includes('ink'))
  const look = ['ananya', 'meher', 'gauri'].includes(id)
    ? starLook(id, { ink: 0, makeup: 0, hair: 0, pierce: 0, outfit: 0, ...v })
    : { ...LOOKS[id] }
  if (!['ananya', 'meher', 'gauri'].includes(id) && v.outfit) {
    const color = { roxy: '#613651', kiara: '#e37843', tanya: '#285072' }[id] || '#279080'
    look.wear = [{ id: v.outfit === 3 ? 'gown' : 'midi', color }, { id: 'stiletto' }, { id: 'drops' }]
  }
  if (!v.outfit && !v.kit && id === 'gauri')
    look.wear = [{ id: 'sport', color: '#154749' }, { id: 'shorts', color: '#263443' }, { id: 'sneak' }]
  if (v.outfit && v.outfit >= 2 && id === 'roxy')
    look.wear = [
      { id: 'halter', color: '#88244f' },
      { id: 'shorts', color: '#2c2430' },
      { id: 'overknee' },
      { id: 'choker' },
    ]
  if (v.outfit && id === 'tanya')
    look.wear = [{ id: 'bodycon', color: '#174866' }, { id: 'pearls' }, { id: 'stiletto' }, { id: 'drops' }]
  if (v.outfit && id === 'kiara')
    look.wear = [{ id: 'gown', color: '#e69550' }, { id: 'stiletto' }, { id: 'hoops' }]
  const signature =
    {
      meher: '#c33438',
      ananya: '#6933a0',
      roxy: '#861e50',
      gauri: '#12687d',
      kiara: '#d87321',
      tanya: '#21927c',
    }[id] || '#a23832'
  if (v.kit === 'sports') look.wear = [{ id: 'sport', color: signature }, { id: 'shorts' }, { id: 'sneak' }]
  if (v.kit === 'swim')
    look.wear = [{ id: 'halter', color: signature }, { id: 'shorts', color: '#344766' }, { id: 'flats' }]
  if (v.kit === 'evening') look.wear = [{ id: 'gown', color: signature }, { id: 'drops' }, { id: 'stiletto' }]
  if (v.ink) look.ink = v.ink
  if (v.pierce) look.pin = true
  if (v.hair && !['ananya', 'meher', 'gauri'].includes(id)) {
    look.hair = 'wavy'
    if (v.hair === 2) look.hairColor = '#762e26'
  }
  return look
}
export async function webGL(canvas, gl, game) {
  const cpu = !gl
  const renderer = cpu
    ? software(canvas)
    : new T.WebGLRenderer({
        canvas,
        context: gl,
        antialias: true,
        powerPreference: 'high-performance',
      })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.03
  const shadows =
    !cpu &&
    (settings.quality === 'Ultra' ||
      settings.quality === 'High' ||
      (!game.touch && settings.quality === 'Auto'))
  renderer.shadowMap.enabled = shadows
  renderer.shadowMap.type = T.PCFShadowMap
  U.uGrain.value = grainTexture()
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(60, 1, 0.08, 1200)
  const sky = new Sky(scene, {
    range: 48,
    shadow: shadows ? (settings.quality === 'Ultra' ? 2048 : 1024) : 0,
    fog: 0.0033,
  })
  const city = new T.Group()
  scene.add(city)
  const props = buildMumbai(city),
    stream = streetscape(city, label, cpu)
  const lights = cpu ? null : streetLighting(city)
  const set = nightSet(scene, label)
  const displayKit = equipment(scene)
  const showLocation = locations(scene, label)
  const shoreActivity = shoreline(scene)
  game.propHit = (ob, x, z) => {
    if (ob.mesh) props.knock(ob.mesh, x, z)
  }
  const fill = new T.DirectionalLight('#ffe7ca', 0)
  scene.add(fill, fill.target)
  set.group.visible = false
  const pool = new CarPool(shadows)
  city.add(pool.group)
  let loaded = false
  game.models = false
  await loadPeople(cpu ? null : renderer, () => {}).then(() => {
    loaded = game.models = true
  })

  const ring = new T.Mesh(
    new T.CylinderGeometry(5, 5, 2.8, 40, 1, true),
    new T.MeshBasicMaterial({
      color: '#ffd02f',
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  const rim = new T.Mesh(
    new T.RingGeometry(4.7, 5, 40).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: '#ffd544', side: T.DoubleSide }),
  )
  ring.userData.gpuOnly = true
  scene.add(ring, rim)
  const lanes = new T.InstancedMesh(
    new T.BoxGeometry(0.32, 0.062, 2.12),
    new T.MeshBasicMaterial({ color: '#ffcc25' }),
    100,
  )
  const cones = new T.InstancedMesh(
    new T.ConeGeometry(0.38, 0.95, 10),
    new T.MeshLambertMaterial({ color: '#fe5c1c' }),
    400,
  )
  lanes.frustumCulled = cones.frustumCulled = false
  const marker = new T.Mesh(
    new T.OctahedronGeometry(0.95),
    new T.MeshBasicMaterial({ color: '#ffca23', toneMapped: false }),
  )
  const outline = new T.LineSegments(
    new T.EdgesGeometry(marker.geometry),
    new T.LineBasicMaterial({ color: '#633700' }),
  )
  marker.add(outline)
  marker.scale.set(0.86, 1.36, 0.86)
  city.add(lanes, cones)
  scene.add(marker)
  const mat = new T.Mesh(
    new T.RingGeometry(3.04, 3.105, 72),
    new T.MeshBasicMaterial({ color: '#ffe591', side: T.DoubleSide }),
  )
  mat.rotation.x = -Math.PI / 2
  city.add(mat)
  let previousShotLocation = null
  const wear = new T.Group()
  city.add(wear)
  const scars = []
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const mark = new T.Mesh(
        new T.BoxGeometry(0.022, 0.019, 0.24 + i * 0.087),
        new T.MeshBasicMaterial({ color: i % 2 ? 0x342f2f : 0xb8aca1 }),
      )
      mark.rotation.x = 0.12 + i * 0.048
      wear.add(mark)
      scars.push({ mark, side, i })
    }
  const smoke = Array.from({ length: 9 }, (_, i) => {
    const puff = new T.Mesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshBasicMaterial({ color: i % 2 ? 0x696a70 : 0x444344, transparent: true, depthWrite: false }),
    )
    wear.add(puff)
    return puff
  })
  function updateWear(g, c) {
    wear.visible = g.condition < 89 && !g.field?.room && g.panel !== 'dialog'
    if (!wear.visible) return
    wear.position.set(c.x, 0.03, c.z)
    wear.rotation.y = c.h
    for (const { mark, i, side } of scars) {
      mark.visible = g.condition < 89 - i * 14
      mark.position.set(side * c.spec.W * 0.497, 0.49 + 0.048 * i, -c.spec.L * 0.16 + 0.12 * i)
    }
    smoke.forEach((puff, i) => {
      puff.visible = g.condition <= 40
      if (!puff.visible) return
      const life = (i / 9 + g.time * 0.77) % 1
      puff.position.set(
        0.16 + Math.sin(i * 13 + life * 4) * life * 0.32,
        0.66 + life * 2.6,
        -c.spec.L * 0.42 - life * (0.44 + c.speed * 0.19),
      )
      puff.scale.setScalar(0.065 + life * (g.condition < 16 ? 0.59 : 0.36))
      puff.material.opacity = (1 - life) * 0.74
    })
  }
  const plate = label('BASANTI', '#ecab21', '#241912', 0.53)
  city.add(plate)
  const o = new T.Object3D(),
    cast = new Map()
  let tick = 0
  const characters = new Set()
  function actor(key, id, p, y, h, pose, speed, dt) {
    if (!loaded) return
    characters.add(key)
    let a = cast.get(key)
    const street = key.startsWith('ped')
    const snapshot = key === 'portrait' && game.portrait?.style && !game.portrait.today
    const actorState = snapshot ? { ...game.s, styles: { [id]: game.portrait.style } } : game.s
    const hash = street
      ? key + id
      : id + game.s.outfit + JSON.stringify(actorState.styles[id]) + game.s.gear.join()
    if (a?.hash !== hash) {
      a?.body.dispose()
      const outfit = model(id, actorState)
      if (street) {
        const j = Number(key.slice(3)) || 0
        const palette = [
          '#234457',
          '#bf5433',
          '#669a76',
          '#fcdfa6',
          '#5e356b',
          '#b47b4d',
          '#d2cce2',
          '#5e7fa5',
          '#374538',
          '#ca7c83',
          '#f3b555',
        ]
        outfit.tall = (outfit.tall || 1) * (0.943 + ((j * 17) % 11) * 0.011)
        outfit.wear = outfit.wear.map((piece, i) =>
          i ? piece : { ...piece, color: palette[(j * 7) % palette.length] },
        )
      }
      a = { hash, body: new Human(outfit) }
      cast.set(key, a)
      scene.add(a.body.root)
    }
    const man = a.body
    man.root.position.set(p.x, y - (pose === 'sit' ? man.body.hip * man.root.scale.y : 0), p.z)
    man.root.rotation.y = h
    man.root.rotation.x = 0
    const f = game.fight
    if (f && key === 'fighter') {
      if (f.swing > 0.46 && man.punching < 0) man.punch(f.turn)
      man.root.rotation.x = f.ending && !f.enemy ? -0.78 : f.stagger ? -0.13 : f.wind ? 0.12 : 0
    }
    if (f && key === 'me') man.root.rotation.x = f.hit ? -0.16 : f.guard ? 0.1 : 0
    man.root.visible = true
    if (key === 'me' && game.strike > 0.43 && man.punching < 0) man.punch(Math.floor(game.time * 3))
    const speaking =
      (key === 'talk' || key === 'scene-' + id) &&
      id === (game.panel === 'intro' ? game.shot?.who : game.dialog?.who)
    man.amp = speaking && !game.shot?.memory ? game.amp || 0 : 0
    man.pose(dt, pose, speed, game.time)
    man.face(dt, speaking, game.time)
    return man
  }
  function render(g, dt) {
    props.update(dt)
    for (const p of frontages)
      p.board.visible = !['lookout', 'portrait'].includes(g.panel) && !p.pole.mesh.state
    displayKit(g.playing ? g.field?.at : null)
    const intro = g.panel === 'intro',
      talking = g.panel === 'dialog'
    city.visible = !showLocation(g) && !g.field?.shore
    set.group.visible = intro
    fill.intensity = intro ? 2.35 : talking || g.fight ? 1.9 : 0
    if (['lookout', 'portrait'].includes(g.panel) && monuments[g.sight]) {
      const m = monuments[g.sight],
        q = P[g.sight]
      cam.aspect = canvas.width / canvas.height
      renderer.setViewport(0, 0, canvas.width, canvas.height)
      const distance = gap(m, q),
        size = Math.max(m.w, m.d)
      const height = m.focus * 2,
        y = Math.max(4, height * (height > 28 ? 0.5 : 0.36))
      const top = Math.atan2(height - y, Math.max(6, distance - size * 0.36))
      const bottom = Math.atan2(-y, Math.max(6, distance - size * 0.45))
      const fov = Math.min(
        height > 28 ? 121 : 106,
        Math.max(49, (top - bottom) * 78, Math.atan2(size * 0.75, distance * cam.aspect) * 122),
      )
      const angle =
        (top + bottom) * 0.5 - fov * (height > 28 ? 0.00012 : cam.aspect < 0.9 ? 0.00132 : 0.00065)
      cam.position.set(q.x, y, q.z)
      cam.lookAt(m.x, y + Math.tan(angle) * distance, m.z)
      cam.fov = fov
      cam.updateProjectionMatrix()
      sky.update(16.15, q.x, q.z, false, 1.05)
      scene.userData.sun = 0.4
      scene.userData.night = 0
      stream(q)
      props.refresh(q.x, q.z, cpu ? 0.32 : 0.6)
      pool.sync([], 0)
      for (const a of cast.values()) a.body.root.visible = false
      mat.visible =
        lanes.visible =
        plate.visible =
        cones.visible =
        ring.visible =
        rim.visible =
        marker.visible =
        wear.visible =
          false
      if (g.panel === 'portrait') {
        const shot = g.portrait,
          id = shot.id
        const aim = dir(q, m) + [0, -0.38, 0.38][shot.angle]
        const eye = shift(q, aim, shot.wide ? -3.25 : -1.94)
        const y = shot.wide ? 1.08 : 1.49
        cam.position.set(eye.x, y, eye.z)
        cam.lookAt(q.x, shot.wide ? 0.83 : 1.34, q.z)
        cam.fov = (shot.wide ? 43 : 36) + Math.max(0, 1 - cam.aspect) * 14
        cam.updateProjectionMatrix()
        fill.intensity = 2
        fill.position.set(eye.x, 2.14, eye.z)
        fill.target.position.set(q.x, 1.4, q.z)
        const star = actor('portrait', id, q, 0, dir(q, eye), portraits[id].pose, 0, 0.12)
        if (star) {
          star.gaze = new T.Vector3(eye.x, y, eye.z)
          star.mood = shot.choice === 'private' ? 'flirt' : 'smile'
          for (let pass = 0; pass < 5; pass++) {
            star.pose(0.09, portraits[id].pose, 0, 1.12)
            star.face(0.09, false, 1.12)
          }
          const head = star.headAt().y
          const vertical = cam.aspect < 0.95
          const center = shot.wide ? (vertical ? head * 0.42 : head * 0.55) : head - (vertical ? 0.25 : 0.34)
          cam.lookAt(q.x, center, q.z)
        }
      }
      if (cpu) scene.userData.shadows = []
      lights?.(q, 0, [], cast)
      tick = 0
      return renderer.render(scene, cam)
    }
    if (intro) {
      wear.visible = false
      shoreActivity(g, actor, dt)
      if (!g.shot) return
      characters.clear()
      cam.aspect = canvas.width / canvas.height
      renderer.setViewport(0, 0, canvas.width, canvas.height)
      const origin = direction(g, cam, set, actor, dt)
      sky.update(g.shot.i < -2 ? 21 : 2.1, origin.x, origin.z, true, 1.28)
      scene.userData.sun = 0
      scene.userData.night = 0.58
      if (previousShotLocation !== origin) {
        stream(origin)
        props.refresh(origin.x, origin.z, cpu ? 0.28 : 0.56)
        previousShotLocation = origin
      }
      pool.sync(g.shot.i < -2 ? [] : [set.auto, set.bus], 1)
      mat.visible =
        lanes.visible =
        plate.visible =
        cones.visible =
        ring.visible =
        rim.visible =
        marker.visible =
          false
      fill.position.copy(cam.position)
      fill.position.y += 0.35
      fill.target.position.set(origin.x, 1.5, origin.z)
      for (const [key, a] of cast) a.body.root.visible = characters.has(key)
      lights?.(origin, sky.night, [set.auto, set.bus], cast)
      if (cpu) scene.userData.shadows = groundShadows(origin, [set.auto, set.bus], cast, false)
      tick = 0
      return renderer.render(scene, cam)
    }
    previousShotLocation = null
    const c = g.car,
      p = g.p,
      cr = camera(g)
    if (
      renderer.domElement.width !== canvas.width ||
      renderer.domElement.height !== canvas.height ||
      cam.aspect !== canvas.width / canvas.height
    )
      cam.aspect = canvas.width / canvas.height
    renderer.setViewport(0, 0, canvas.width, canvas.height)
    cam.fov = cr.fov
    cam.updateProjectionMatrix()
    cam.position.set(cr.eye.x, cr.h, cr.eye.z)
    cam.lookAt(p.x, g.inCar ? 1.48 : 1.22, p.z)
    U.uTime.value = g.time
    sky.update(g.s.hour, p.x, p.z, true, 1.03)
    scene.userData.night = sky.night
    scene.userData.sun = Math.max(0, 1 - Math.abs(g.s.hour - 17.8) / 3)
    const cars = [
      c,
      ...(g.bus ? [g.bus.car] : []),
      ...g.traffic.map((t) => t.car),
      ...g.cops,
      ...g.peers.filter((a) => !a.onFoot),
    ].filter((a) => !cpu || gap(a, p) < 90)
    c.lights = sky.night
    c.brakeLit = c.brk
    pool.sync(cars, sky.night)
    updateWear(g, c)
    plate.visible = c.id === 'rani'
    const rear = shift(c, c.h, -1.366)
    plate.rotation.y = c.h + Math.PI
    plate.position.set(rear.x, 0.983, rear.z)
    if ((tick -= dt) <= 0) {
      stream(p)
      props.refresh(p.x, p.z, cpu ? 0.28 : shadows ? 0.78 : 0.54)
      tick = 0.18
    }
    characters.clear()
    if (
      !talking &&
      (!g.inCar || c.id === 'rani' || c.id === 'auto') &&
      !(cpu && g.inCar && Math.cos(g.yaw - c.h) > 0.6)
    )
      actor(
        'me',
        'veer',
        g.inCar ? shift(c, c.h, 0.09) : p,
        g.inCar ? 0.68 : g.jumping > 0 ? Math.sin((g.jumping / 0.65) * Math.PI) * 0.66 : 0,
        p.h,
        g.inCar ? 'sit' : g.jumping > 0 ? 'air' : g.fight || g.guarding ? 'guard' : 'move',
        g.inCar ? 0 : p.speed,
        dt,
      )
    const f = g.fight
    mat.visible = !!f && !talking
    if (f && !talking) {
      mat.position.set(f.origin.x, 0.089, f.origin.z)
      const center = mix(g.man, f.foe, 0.5)
      const back = Math.max(3.45, (gap(g.man, f.foe) * 0.7 + 1.12) / Math.max(0.35, cam.aspect))
      const eye = shift(center, g.yaw, -back)
      cam.position.set(eye.x, 1.65 + back * 0.17, eye.z)
      cam.fov = 54
      cam.lookAt(center.x, 0.92, center.z)
      cam.updateProjectionMatrix()
      actor('fighter', f.id, f.foe, 0, f.foe.h, 'guard', 0, dt)
      fill.position.copy(cam.position)
      fill.target.position.set(center.x, 1.3, center.z)
    }
    shoreActivity(g, actor, dt)
    if (!f && !talking && g.guest && !(g.panel === 'dialog' && g.dialog?.who === g.guest)) {
      const walking = g.board > 0.24 || !g.inCar,
        q =
          g.field?.at.type === 'portrait'
            ? g.field.at
            : g.field?.room
              ? shift(g.field.room, g.field.room.h, -0.42, 0.79)
              : walking
                ? shift(p, p.h, -0.8, 1 + g.board * 1.05)
                : shift(c, c.h, -0.83, 0.19)
      if (walking || c.id === 'rani')
        actor(
          'passenger',
          g.guest,
          q,
          walking ? 0 : 0.74,
          walking ? dir(q, p) : p.h,
          walking ? 'move' : 'sit',
          walking && !g.field?.room ? (g.board > 0 ? 1.6 : p.speed || 0) : 0,
          dt,
        )
    }
    for (const [i, peer] of g.peers.entries())
      if (peer.onFoot)
        actor('peer' + i, i % 2 ? 'riderm' : 'manm', peer, 0, peer.h, 'move', peer.speed || 0, dt)
    if (talking && g.dialog) {
      const q = exchange(g, cam, actor, dt, set)
      fill.position.copy(cam.position)
      fill.position.y += 0.35
      fill.target.position.set(q.x, 1.5, q.z)
      plate.visible = false
      pool.sync(g.dialog.set ? [set.bus, set.auto] : [], sky.night)
    }
    if (g.field?.room && !talking) {
      const room = g.field.room
      const d = Math.max(8.32, 8.58 / cam.aspect)
      const eye = shift(room, room.h, 0, -d)
      cam.position.set(eye.x, Math.min(5.96, 2.38 + 0.27 * d), eye.z)
      cam.lookAt(room.x, 1.1, room.z)
      cam.fov = 52
      cam.updateProjectionMatrix()
      fill.intensity = 2.25
      fill.position.set(eye.x, 4, eye.z)
      fill.target.position.set(room.x, 1, room.z)
    }
    if (g.field && !talking) {
      const item = g.field.at
      if (item.type === 'person')
        actor('client', g.field.kind === 'Swim' ? 'riderf' : 'riderm', item, 0, dir(item, p), 'talk', 0, dt)
      if (g.field.aim) {
        const eye = shift(p, g.yaw, 0.36)
        cam.position.set(eye.x, 1.62, eye.z)
        const look = shift(eye, g.yaw, 12)
        cam.lookAt(look.x, g.field.rescue ? -0.31 : 1.35, look.z)
        cam.fov = 43
        cam.updateProjectionMatrix()
        if (cast.has('me')) cast.get('me').body.root.visible = false
      }
    }
    // Stable walker IDs hold onto both the mesh and the physical skeleton.
    const near = g.walkers
      .filter((w) => gap(w, p) < (cpu ? 29 : 62))
      .sort((a, b) => (b.down > 0) - (a.down > 0) || gap(a, p) - gap(b, p))
      .slice(0, talking || g.field ? 0 : cpu ? 4 : 10)
    for (const w of near) {
      const body = actor(
        'ped' + w.id,
        w.look,
        w,
        0,
        w.h,
        w.down > 0 && w.down <= 1.2 ? 'getup' : 'move',
        w.down > 0 ? 0 : w.pace,
        dt,
      )
      if (!body) continue
      if (w.down > 1.2) {
        if (!body.doll) body.fall(new T.Vector3(w.vx, 1.5 + Math.hypot(w.vx, w.vz) * 0.12, w.vz), 0.58)
        const mid = body.tumble(dt, () => 0.06)
        w.rest = { x: mid.x, z: mid.z }
      } else if (body.doll) {
        w.h = body.getUp()
        // The hips provide the starting point for the get-up animation.
        if (w.rest) Object.assign(w, w.rest)
        body.root.rotation.y = w.h
      }
    }
    for (const [key, a] of cast)
      if (!characters.has(key)) {
        a.body.dispose()
        cast.delete(key)
      }
    let n = 0
    for (let i = 0; i < g.path.length && n < 98; i++) {
      const a = i === 0 ? p : g.path[i - 1],
        b = g.path[i],
        h = dir(a, b)
      if (gap(p, a) > 180) break
      for (let j = i === 0 ? (gap(a, b) % 9) + 4 : 3; j < gap(a, b) && n < 98; j += 9)
        for (const side of [-1, 1]) {
          const q = shift(a, h, j, side * 0.68)
          o.position.set(q.x, 0.079, q.z)
          o.rotation.y = h + side * 0.72
          o.updateMatrix()
          lanes.setMatrixAt(n++, o.matrix)
        }
    }
    lanes.visible = cones.visible = !talking && !f && !g.field
    lanes.count = n
    lanes.instanceMatrix.needsUpdate = true
    n = 0
    for (const q of g.cones)
      if (q.on && n < 400) {
        o.position.set(q.x, 0.49, q.z)
        o.updateMatrix()
        cones.setMatrixAt(n++, o.matrix)
      }
    cones.count = n
    cones.instanceMatrix.needsUpdate = true
    marker.visible = rim.visible = ring.visible = !!g.target && !talking && !f && !g.field?.aim
    marker.scale.setScalar(g.field ? 0.22 : 0.91)
    rim.scale.setScalar(g.field ? 0.28 : 1)
    if (g.field) ring.visible = false
    if (g.target) {
      ring.position.set(g.target.x, 1.4, g.target.z)
      rim.position.set(g.target.x, 0.075, g.target.z)
      marker.position.set(g.target.x, (g.field ? 2.2 : 4.62) + Math.sin(g.time * 2.65) * 0.29, g.target.z)
      marker.rotation.y = g.time
    }
    lights?.(p, sky.night, talking ? [] : cars, cast)
    if (cpu)
      scene.userData.shadows = groundShadows(
        p,
        talking || g.field?.room ? [] : cars,
        cast,
        city.visible && sky.night < 0.68,
      )
    return renderer.render(scene, cam)
  }

  render.dispose = () => {
    for (const a of cast.values()) a.body.dispose()
    cast.clear()
    scene.traverse((o) => {
      o.geometry?.dispose?.()
      if (o.material?.map?.isCanvasTexture) o.material.map.dispose()
      o.material?.dispose?.()
    })
    renderer.dispose()
  }
  return render
}
