// Exercise Three.js scene construction without a GPU. No rendering or screenshot claims.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdir, readFile } from 'node:fs/promises'
await mkdir('.playtest', { recursive: true })
globalThis.localStorage = { getItem: () => null }
const context = new Proxy(
  {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  },
  { get: (t, k) => (k in t ? t[k] : () => {}) },
)
globalThis.document = { createElement: () => ({ getContext: () => context }) }
await build({
  stdin: {
    contents: `import * as T from 'three'
export {T}; export * from './src/drive/scene';export * from './src/game/cars';export * from './src/drive/engine'
export * from './src/game/humans';export * from './src/game/people';export * from './src/drive/world'`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: '.playtest/scene.mjs',
  loader: { '.mp3': 'empty', '.bin': 'dataurl' },
  plugins: [
    {
      name: 'no-gpu',
      setup(b) {
        b.onLoad({ filter: /people\.ts$/ }, async (a) => ({
          loader: 'ts',
          contents: (await readFile(a.path, 'utf8'))
            .replace(/import\.meta\.glob\(.*\) as Record<string, string>/, '{} as Record<string, string>')
            .replace(/const pm = new THREE.PMREMGenerator\(renderer\);[\s\S]*?pm.dispose\(\);/, ''),
        }))
      },
    },
  ],
})
const { T, buildMumbai, CarPool, Engine, loadPeople, Human, places, model } =
  await import('../.playtest/scene.mjs')
const scene = new T.Scene(),
  g = new Engine()
g.begin()
const props = buildMumbai(scene)
props.refresh(g.p.x, g.p.z, 0.75)
const pool = new CarPool(true)
scene.add(pool.group)
pool.sync([g.car], 0)
let vertices = 0
const checked = new Set()
function scan(node) {
  const a = node.geometry?.attributes.position
  if (a && !checked.has(a)) {
    checked.add(a)
    vertices += a.count
    if (!a.array.every(Number.isFinite)) throw Error('Invalid vertices in ' + node.name)
  }
}
scene.traverse(scan)
assert(vertices > 100000)
console.log(
  'City geometry',
  vertices,
  'unique vertices in',
  checked.size,
  'buffers. Heap',
  Math.round(process.memoryUsage().heapUsed / 1e6),
  'MB.',
)
await loadPeople(null, () => {})
const kit = ['sports', 'swim', 'evening']
let n = 0
for (const id of [
  'sunita',
  'asha',
  'meena',
  'damle',
  'veer',
  'bunty',
  'meher',
  'roxy',
  'tanya',
  'gauri',
  'ananya',
  'kiara',
  'rohan',
  'dada',
]) {
  const extra = ['asha', 'meena', 'damle', 'veer', 'bunty', 'rohan', 'dada'].includes(id) ? 0 : 3
  for (let i = 0; i <= extra; i++) {
    g.s.styles[id] = { outfit: i, kit: kit[i - 1], hair: i % 3, ink: 1, pierce: 1 }
    const a = new Human(model(id, g.s))
    for (const pose of ['move', 'sit', 'talk', 'guard']) a.pose(0.03, pose, 1, 0.7)
    a.root.traverse(scan)
    n++
    a.dispose()
  }
}
console.log('Loaded and posed', n, 'character variants.')
