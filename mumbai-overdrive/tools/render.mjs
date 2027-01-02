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
    contents: `export * from './src/drive/portraits';export * from './src/drive/blocks';export * from './src/game/input';export * from './src/drive/scene';export * from './src/drive/engine';export * from './src/drive/world';export {aftermath,opening as shots} from './src/drive/night'`,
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
const {
  portraits,
  landmarks,
  webGL,
  Engine,
  places: P,
  shots,
  aftermath,
} = await import('../.playtest/render.mjs')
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
for (const [id, card] of Object.entries(portraits)) {
  g.portrait = { id, angle: 0, wide: false }
  g.sight = card.at
  g.show('portrait')
  await capture('print-' + id, 1)
}
g.show('play')

for (const id of Object.keys(landmarks)) {
  g.sight = id
  g.show('lookout')
  await capture('view-' + id, 1)
}
g.show('play')
const before = g.s.condition.rani
const victim = { id: 1101, down: 2.4, look: 'manm', pace: 1.3, h: 0, x: g.p.x - 2, z: g.p.z, vx: 1, vz: -2 }
g.walkers = [victim]
g.s.condition.rani = 22
await capture('impact05', 6)
assert(Number.isFinite(victim.rest?.x) && Number.isFinite(victim.rest.z))
victim.down = 0.9
await capture('stand05', 3)
assert(Number.isFinite(victim.h))
g.walkers = []
g.s.condition.rani = before
g.show('intro')
for (const idx of shots.keys()) {
  g.shot = shots[idx]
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
canvas.width = 396
canvas.height = 866
await capture('portrait-meher', 3)
g.next()
g.carAt(P.gym, 'rani', P.tea)
g.task = { id: 'test-spar', steps: [{ p: 'gym', test: 'Box', n: 3 }] }
g.index = 0
g.interact()
assert(g.fight)
g.strike = 0.63
await capture('portrait-spar', 4)
canvas.width = 896
canvas.height = 504
await capture('spar', 3)
g.clearRun()
g.s.hour = 6.45
g.carAt(P.station, 'rani', P.tea)
g.conversation(aftermath({ id: 'end', final: true }, g.s), () => {})
await capture('morning')
g.next()
await capture('morning-two')
g.skipScene()
for (const id of ['sunita', 'asha', 'damle', 'meher', 'roxy', 'tanya', 'ananya', 'kiara', 'meena']) {
  g.say(id, 'On location')
  g.dialog.sequence = 2
  await capture('cast-' + id, 2)
  g.next()
}

g.s.styles.sunita = { outfit: 2, hair: 1 }
g.say('sunita', 'Why are you staring?')
g.dialog.sequence = 2
await capture('cast-sunita-host', 2)
g.next()
g.s.hour = 16
for (const [k, who] of [
  ['rang', 'meher'],
  ['room', 'sunita'],
  ['garage', 'roxy'],
  ['radio', 'ananya'],
  ['gym', 'gauri'],
]) {
  g.carAt(P[k], 'rani', P.tea)
  g.say(who, 'Sound check')
  await capture('set-' + k, 2)
  g.next()
}
for (const [k, kind] of [
  ['garage', 'Fit'],
  ['rang', 'Trace'],
  ['room', 'Beat'],
  ['ink', 'Trace'],
  ['mall', 'Focus'],
  ['salon', 'Focus'],
]) {
  g.carAt(P[k], 'rani', P.tea)
  g.task = { id: 'on-site', steps: [{ p: k, test: kind }] }
  g.index = 0
  g.interact()
  assert(g.field?.room)
  await capture('work-' + k, 2)
  g.clearRun()
}
g.carAt(P.beach, 'rani', P.tea)
g.task = { id: 'job-swim', steps: [{ p: 'beach', test: 'Swim' }] }
g.index = 0
g.interact()
assert(g.field.shore)
await capture('beach', 2)
g.man.x = g.target.x
g.man.z = g.target.z
g.interact()
g.yaw = Math.atan2(g.target.x - g.p.x, g.target.z - g.p.z)
await capture('throw', 2)
g.interact()
g.field.elapsed = 0.73
await capture('lifering', 2)
