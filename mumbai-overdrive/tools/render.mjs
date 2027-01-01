// Offline rendering smoke tests, same Three.js geometry & rasterizer as normal play.
import { build } from 'esbuild'
import { createCanvas, Image } from '@napi-rs/canvas'
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
globalThis.document = { createElement: () => createCanvas(128, 128) }
globalThis.localStorage = { getItem: () => null }
globalThis.Image = Image
await mkdir('.playtest', { recursive: true })
const images = 'src/assets/people/tex'
const files = Object.fromEntries((await readdir(images)).map((n) => [n, resolve(images, n)]))
await build({
  stdin: {
    contents: `export * from './src/game/input';export * from './src/drive/scene';export * from './src/drive/engine';export * from './src/drive/world';export { default as scenes } from './src/drive/cast.json'`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: '.playtest/render.mjs',
  loader: { '.mp3': 'empty', '.bin': 'dataurl' },
  plugins: [
    {
      name: 'texture-paths',
      setup(b) {
        b.onLoad({ filter: /people\.ts$/ }, async (a) => ({
          loader: 'ts',
          contents: (await readFile(a.path, 'utf8')).replace(
            /import\.meta\.glob\(.*\) as Record<string, string>/,
            JSON.stringify(files),
          ),
        }))
      },
    },
  ],
})
const { webGL, Engine, places: P, scenes } = await import('../.playtest/render.mjs')
const g = new Engine(),
  canvas = createCanvas(896, 504)
g.begin()
console.time('renderer')
const render = await webGL(canvas, null, g)
console.timeEnd('renderer')
assert(g.models)
async function capture(name, n = 5) {
  let stats
  for (let i = 0; i < 2; i++) {
    g.time += 0.05
    stats = render(g, 0.05)
  }
  const start = performance.now()
  for (let i = 0; i < n; i++) {
    g.time += 0.03
    stats = render(g, 0.03)
  }
  console.log(name, stats, Math.round((performance.now() - start) / n), 'ms')
  assert(stats[1] > 150)
  await writeFile('.playtest/' + name + '.jpg', canvas.toBuffer('image/jpeg', 92))
}
await capture('road')
g.show('intro')
for (const idx of [0, 2, 3, 4, 5, 7, 9, 10]) {
  g.shot = scenes.intro[idx]
  g.progress = 0.3
  g.amp = 0.4
  await capture('line' + idx, 2)
}
g.show('play')
g.carAt(P.rang, 'rani', P.home)
await capture('street')
g.vehicle()
await capture('foot')
g.say('meher', 'hello')
await capture('talk')
