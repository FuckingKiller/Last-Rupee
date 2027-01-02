import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
await build({
  stdin: {
    contents:
      "export {sideLines} from './src/drive/side';export * from './src/drive/voices';export * from './src/drive/night';export {sound} from './src/game/audio'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: '.playtest/voice.mjs',
  banner: { js: 'import.meta.glob=()=>({})' },
  loader: { '.mp3': 'empty', '.bin': 'dataurl' },
})
const { sideLines, voice, speaking, silence, captionsOnly, opening, story, aftermath, sound } =
  await import('../.playtest/voice.mjs')
const banks = await Promise.all(
  Array.from({ length: 12 }, (_, i) => readFile('src/assets/drive/dialogue' + (i || '') + '.bin')),
)
const cast = JSON.parse(await readFile('src/drive/cast.json', 'utf8'))
const used = new Set()
let settings = { voices: true, volume: 0.68 },
  started = 0,
  device = 0,
  clip,
  current
globalThis.SpeechSynthesisUtterance = class {
  constructor(text) {
    this.text = text
  }
}
globalThis.speechSynthesis = {
  getVoices: () => [{ lang: 'en-IN', localService: true }],
  speak(u) {
    current = u
    device++
  },
  cancel() {},
}
sound.c = {
  state: 'running',
  decodeAudioData: async (buffer) => buffer,
  createAnalyser() {
    return { context: this, connect() {} }
  },
  createBufferSource() {
    return (clip = {
      start() {
        started++
      },
      connect() {},
      stop() {},
    })
  },
}
const lines = [...opening]
for (const m of story) {
  for (const [who, text] of aftermath(m, { flags: ['decoy', 'cooperative', 'manual', 'redacted'] })?.scene ||
    [])
    lines.push({ who, text })
  for (const [who, text] of [
    ...m.scene,
    ...(m.exchange || []),
    ...(aftermath(m, { flags: [] })?.scene || []),
  ])
    lines.push({ who, text })
}
for (const [who, script] of Object.entries(sideLines())) {
  for (const text of script) lines.push({ who, text })
}
console.log(
  'Unique recorded lines:',
  cast.length,
  'speakers:',
  new Set(cast.map((r) => r.who)).size,
  'total seconds:',
  cast.reduce((total, r) => total + r.secs, 0).toFixed(1),
)
for (const line of lines) {
  const rec = cast.find((r) => r.who === line.who && r.text === line.text)
  await voice(line, settings)
  assert(speaking(line))
  if (rec) {
    const bank = banks[rec.bank]
    used.add(rec.bank + '-' + rec.offset)
    assert.equal(clip.buffer.byteLength, rec.size)
    assert(bank.subarray(rec.offset, rec.offset + rec.size).equals(Buffer.from(clip.buffer)))
    clip.onended()
  } else {
    assert.equal(current.text, line.text)
    current.onstart()
    current.onend()
  }
  assert(!speaking(line))
}
assert.equal(used.size, cast.length)
assert.equal(new Set(cast.map((r) => r.who)).size, 12)
assert.equal(device, 0, 'unrecorded scripted line')
console.log(
  'Mocked audio events:',
  started,
  'recording matches,',
  device,
  'device-speech lines,',
  lines.length,
  'completed.',
)
const sample = [
  { who: 'asha', text: 'Independent error test.' },
  { who: 'meena', text: 'Independent cancellation test.' },
]
await voice(sample[0], settings)
const stale = current
await voice(sample[1], settings)
stale.onend()
assert(speaking(sample[1]))
current.onerror()
assert(!speaking(sample[1]))
await voice(sample[0], settings)
silence()
assert(!speaking(sample[0]))
await voice(sample[0], { voices: false })
assert(!speaking(sample[0]))
await voice(sample[0], settings)
await new Promise((resolve) => setTimeout(resolve, 2550))
assert(captionsOnly(sample[0]) && !speaking(sample[0]))
console.log('Missing device speech startup recovered to subtitles in less than 2.6 seconds.')
delete globalThis.speechSynthesis
await voice(sample[0], settings)
assert(!speaking(sample[0]))
console.log('Skip, stale event, engine error, no engine and mute checks passed.')
if (spawnSync('ffmpeg', ['-version']).status === 0) {
  for (const r of cast) {
    const bank = banks[r.bank]
    const pcm = spawnSync(
      'ffmpeg',
      ['-loglevel', 'error', '-i', 'pipe:0', '-ar', '24000', '-ac', '1', '-f', 's16le', '-'],
      { input: bank.subarray(r.offset, r.offset + r.size) },
    )
    assert.equal(pcm.status, 0)
    assert(pcm.stdout.length > 24000)
    const decoded = new Int16Array(pcm.stdout.buffer, pcm.stdout.byteOffset, pcm.stdout.length / 2)
    assert(Math.abs(decoded.length / 24000 - r.secs) < 0.05)
    assert(decoded.some((v) => Math.abs(v) > 1400))
  }
  console.log('FFmpeg decoded every original recording to non-silent PCM.')
}
