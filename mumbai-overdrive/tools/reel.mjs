// Optional offline capture. Run npm test first to create the headless engine bundle.
// Requires FFmpeg with libx264 and AAC. The camera and actors are driven by scene.js.
import { createCanvas, Image } from '@napi-rs/canvas'
import { readFile, writeFile } from 'node:fs/promises'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
globalThis.document = { createElement: () => createCanvas(128, 128), exitPointerLock() {} }
globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.Image = Image
const { webGL, Engine, places: P, shots, input } = await import('../.playtest/render.mjs')
let seed = 423
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const g = new Engine()
const fps = 24,
  dt = 1 / fps,
  rate = 24000,
  samples = rate / fps
const banks = await Promise.all(
  Array.from({ length: 11 }, (_, i) => readFile('src/assets/drive/dialogue' + (i || '') + '.bin')),
)
const records = JSON.parse(await readFile('src/drive/cast.json', 'utf8'))
const takes = shots.map((shot) => {
  const record = records.find((r) => r.who === shot.who && r.text === shot.text)
  const line = { ...shot, ...record, secs: Math.max(shot.secs || 0, record?.secs || 0) }
  const n = Math.ceil((line.secs + 0.56) * fps)
  const pcm = Buffer.alloc(n * samples * 2)
  if (!line.size) return { line, n, pcm }
  const clip = spawnSync(
    'ffmpeg',
    ['-loglevel', 'error', '-i', 'pipe:0', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-'],
    { input: banks[line.bank].subarray(line.offset, line.offset + line.size) },
  )
  assert.equal(clip.status, 0)
  clip.stdout.copy(pcm)
  return { line, n, pcm }
})
const gameplay = 15 * fps
const frames = takes.reduce((n, t) => n + t.n, gameplay)
const end = frames / fps
await writeFile(
  '.playtest/voice.pcm',
  Buffer.concat([...takes.map((t) => t.pcm), Buffer.alloc(gameplay * 2 * samples)]),
)
const ff = spawn(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-r',
    String(fps),
    '-vcodec',
    'mjpeg',
    '-i',
    'pipe:0',
    '-f',
    's16le',
    '-ac',
    '1',
    '-ar',
    String(rate),
    '-i',
    '.playtest/voice.pcm',
    '-i',
    'src/assets/drive/title.mp3',
    '-filter_complex',
    '[2:a]volume=0.14[m];[1:a][m]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=' +
      (end - 1.2) +
      ':d=1.2[a]',
    '-map',
    '0:v',
    '-map',
    '[a]',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '17',
    '-threads',
    '3',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-movflags',
    '+faststart',
    '.playtest/Overdrive.mp4',
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
)
const close = once(ff, 'exit')
const W = 1280,
  H = 720
const canvas = createCanvas(W, H),
  ctx = canvas.getContext('2d')
g.begin()
const render = await webGL(canvas, null, g)
async function frame(heading, line) {
  render(g, dt)
  ctx.save()
  const shade = ctx.createLinearGradient(0, 598, 0, H)
  shade.addColorStop(0, '#070e1600')
  shade.addColorStop(1, '#070e16eb')
  ctx.fillStyle = shade
  ctx.fillRect(0, 598, W, 122)
  ctx.textAlign = line ? 'center' : 'left'
  ctx.font = 'bold 20px sans-serif'
  ctx.fillStyle = '#ffd060'
  ctx.fillText(heading, line ? 640 : 40, 644)
  ctx.fillStyle = 'white'
  ctx.font = 'bold 26px sans-serif'
  ctx.fillText(line || 'MUMBAI OVERDRIVE    /    0.2', line ? 640 : 40, 683, 1188)
  ctx.restore()
  if (!ff.stdin.write(canvas.toBuffer('image/jpeg', 95))) await once(ff.stdin, 'drain')
}
g.show('intro')
for (const { line, n, pcm } of takes) {
  g.shot = line
  for (let i = 0; i < n; i++) {
    g.progress = i / n
    g.time += dt
    let rms = 0
    for (let j = 0; j < samples; j++) rms += (pcm.readInt16LE((i * samples + j) * 2) / 32768) ** 2
    g.amp = Math.min(1, Math.sqrt(rms / samples) * 12)
    await frame(line.who.toUpperCase(), line.text)
  }
  console.log(line.who, n)
}
g.begin(null, true)
g.carAt(P.rang, 'rani', P.tea)
g.s.hour = 15.2
const h = g.car.h
g.vehicle()
for (let i = 0; i < fps * 4; i++) {
  if (i < fps * 1.55) input.touch.y = 0.65
  else {
    input.touch.y = 0
    g.yaw = h + 1.65 * (1 - Math.cos((Math.PI * (i / fps - 1.55)) / 2.45))
  }
  g.tick(dt)
  await frame('BANDRA     /     ON FOOT')
}
g.vehicle()
assert(g.inCar)
g.yaw = h - 1.65
for (let i = 0; i < fps * 5; i++) {
  if (i < fps * 1.6) {
    input.idleLook = 0
    g.yaw = h - 1.65 * Math.cos((i / (fps * 1.6)) * Math.PI * 0.5)
  }
  if (i > fps * 0.55) input.touch.gas = 1
  g.tick(dt)
  await frame('BANDRA     /     BASANTI')
}
console.log('Bandra', g.car.speed)
input.reset()
g.begin()
input.touch.gas = 1
for (let i = 0; i < fps * 6; i++) {
  g.tick(dt)
  await frame('BANDRA–WORLI SEA LINK     /     THE LAST FARE')
}
ff.stdin.end()
assert.equal((await close)[0], 0)
console.log('frames', frames, 'duration', end)
