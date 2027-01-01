import * as THREE from 'three'

// Fit the wardrobe and bind the skeleton to the same reshaped rest mesh. The
// face, ankles and fingers retain their source coordinates and rig weights.
const profiles: Record<string, [number, number, number]> = {
  // Shoulder span, torso depth and waist. Values are fractions of neutral.
  veer: [1.059, 1.025, 0.99],
  bunty: [0.972, 1.055, 1.035],
  asha: [0.966, 0.975, 1.025],
  sunita: [1.014, 1.059, 1.045],
  meena: [1.08, 1.05, 1.04],
  damle: [1.04, 1.07, 1.068],
  meher: [0.955, 0.987, 1.016],
  gauri: [1.098, 1.05, 1.036],
  roxy: [1.058, 0.975, 0.964],
  kiara: [0.979, 1.01, 0.981],
  ananya: [0.962, 1.013, 0.978],
  tanya: [1.03, 1.026, 1.018],
}
const rest = new Map<string, Float32Array>()
export function sculpt(vertices: Float32Array, role?: string) {
  if (!role || !profiles[role]) return vertices
  const saved = rest.get(role)
  if (saved) return saved
  const result = vertices.slice(),
    [span, depth, waist] = profiles[role]
  let low = Infinity,
    high = -Infinity
  for (let j = 1; j < 13380 * 3; j += 3) {
    low = Math.min(low, vertices[j])
    high = Math.max(high, vertices[j])
  }
  const height = high - low
  const bell = (q: number) => Math.max(0, 1 - q * q) ** 2
  for (let j = 0; j < result.length; j += 3) {
    const y = (vertices[j + 1] - low) / height,
      x = vertices[j] / height
    const torso = bell((y - 0.723) / 0.152)
    const shoulder = bell((y - 0.787) / 0.101)
    const core = bell((y - 0.594) / 0.136)
    const centre = bell(x / 0.239)
    result[j] *= 1 + (span - 1) * shoulder * bell(x / 0.4) + (waist - 1) * core * centre
    result[j + 2] *= 1 + centre * ((depth - 1) * torso + (waist - 1) * core)
  }
  rest.set(role, result)
  return result
}
type Free = { dispose(): void }
// Rig-mounted accessories also follow hand and face motion in the CPU renderer.
export function costume(
  role: string | undefined,
  eyes: THREE.Mesh[],
  bones: THREE.Bone[],
  at: Record<string, number>,
  joints: THREE.Vector3[],
  own: Free[],
) {
  if (!role || !profiles[role]) return
  const head = bones[at.Head]
  const center = eyes[0].position.clone().lerp(eyes[1].position, 0.5)
  const origin = new THREE.Group()
  origin.position.copy(center)
  head.add(origin)
  const pigments = new Map<string, THREE.MeshStandardMaterial>()
  const add = (
    root: THREE.Object3D,
    geo: THREE.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
  ) => {
    if (!pigments.has(color)) {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.46, metalness: 0.24 })
      own.push(mat)
      pigments.set(color, mat)
    }
    const mesh = new THREE.Mesh(geo, pigments.get(color))
    root.add(mesh)
    mesh.position.set(x, y, z)
    own.push(geo)
    return mesh
  }
  function cord(points: number[][], radius: number, color: string) {
    const arc = new THREE.CatmullRomCurve3(points.map((v) => new THREE.Vector3(...v)))
    add(origin, new THREE.TubeGeometry(arc, 20, radius, 6, false), color, 0, 0, 0)
  }
  if (role === 'asha') {
    cord(
      [
        [-0.085, -0.009, -0.078],
        [-0.077, 0.084, -0.072],
        [0, 0.119, -0.073],
        [0.077, 0.084, -0.072],
        [0.085, -0.009, -0.078],
      ],
      0.0068,
      '#151b20',
    )
    for (const side of [-1, 1]) {
      for (const [x, r, d, col] of [
        [0.086, 0.037, 0.021, '#202635'],
        [0.099, 0.029, 0.01, '#d29f5a'],
        [0.106, 0.023, 0.008, '#214759'],
      ] as const)
        add(origin, new THREE.CylinderGeometry(r, r, d, 18), col, side * x, -0.014, -0.076).rotation.z =
          Math.PI / 2
    }
    cord(
      [
        [-0.1, -0.03, -0.07],
        [-0.094, -0.06, -0.018],
        [-0.065, -0.068, 0.024],
        [-0.034, -0.065, 0.042],
      ],
      0.0028,
      '#25292e',
    )
    add(origin, new THREE.SphereGeometry(0.008, 10, 7), '#141820', -0.033, -0.065, 0.042).scale.x = 1.45
  }
  if (role === 'damle' || role === 'ananya') {
    const c = role === 'damle' ? '#483526' : '#bc6e44'
    for (const e of eyes) {
      const x = e.position.x - center.x
      add(origin, new THREE.TorusGeometry(0.024, 0.0017, 6, 26), c, x, -0.004, 0.026).scale.set(
        1.19,
        role === 'damle' ? 0.76 : 1,
        1,
      )
      const s = Math.sign(x)
      cord(
        [
          [x + s * 0.028, 0, 0.025],
          [s * 0.066, 0.003, 0.012],
          [s * 0.076, 0.002, -0.064],
          [s * 0.073, -0.017, -0.087],
        ],
        0.0018,
        c,
      )
    }
    cord(
      [
        [-0.011, 0.004, 0.026],
        [0, 0.01, 0.033],
        [0.011, 0.004, 0.026],
      ],
      0.0019,
      c,
    )
  }
  if (['gauri', 'veer', 'roxy', 'meena', 'bunty'].includes(role)) {
    const colors: Record<string, string> = {
      gauri: '#a91d26',
      veer: '#352320',
      roxy: '#282437',
      meena: '#055569',
      bunty: '#d86621',
    }
    for (const side of role === 'gauri' ? ['Right', 'Left'] : ['Left']) {
      const i = at[side + 'ForeArm'],
        hand = at[side + 'Hand']
      const dir = joints[hand].clone().sub(joints[i]).normalize()
      const band = new THREE.Group()
      band.position.copy(joints[hand]).sub(joints[i]).addScaledVector(dir, -0.031)
      band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
      bones[i].add(band)
      const wrap = role === 'gauri'
      add(band, new THREE.CylinderGeometry(0.034, 0.037, wrap ? 0.071 : 0.025, 16), colors[role], 0, 0, 0)
      if (wrap) {
        for (const y of [-0.021, -0.014, 0.023])
          add(band, new THREE.CylinderGeometry(0.037, 0.037, 0.003, 16), '#eee0c2', 0, y, 0)
      } else if (role !== 'bunty') {
        add(band, new THREE.BoxGeometry(0.032, 0.033, 0.011), '#b9a571', 0, 0, 0.035)
        add(band, new THREE.BoxGeometry(0.026, 0.026, 0.012), '#1d292d', 0, 0, 0.036)
      }
    }
  }
  if (role === 'meher' || role === 'meena' || role === 'sunita') {
    add(
      origin,
      new THREE.SphereGeometry(0.0037, 8, 6),
      role === 'meher' ? '#972f18' : '#7e2024',
      0,
      0.042,
      0.018,
    )
  }
}
