import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
await build({
  stdin: {
    contents:
      "export * from './src/drive/voices';export * from './src/drive/night';export {sound} from './src/game/audio'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: '.playtest/voice.mjs',
  banner: { js: 'import.meta.glob=()=>({})' },
  loader: { '.mp3': 'empty', '.bin': 'dataurl' },
})
const { voice, speaking, silence, captionsOnly, opening, story, aftermath, sound } = await import(
  '../.playtest/voice.mjs'
)
const bank = await readFile('src/assets/drive/dialogue.bin')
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
  for (const [who, text] of [...m.scene, ...(m.exchange || []), ...(aftermath(m, { flags: [] })?.scene || [])])
    lines.push({ who, text })
}
for (const line of lines) {
  const rec = cast.find((r) => r.who === line.who && r.text === line.text)
  await voice(line, settings)
  assert(speaking(line))
  if (rec) {
    used.add(rec.offset)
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
console.log(
  'Mocked audio events:',
  started,
  'recording matches,',
  device,
  'device-speech lines,',
  lines.length,
  'completed.',
)
await voice(opening[0], settings)
const stale = current
await voice(opening[2], settings)
stale.onend()
assert(speaking(opening[2]))
current.onerror()
assert(!speaking(opening[2]))
await voice(opening[0], settings)
silence()
assert(!speaking(opening[0]))
await voice(opening[0], { voices: false })
assert(!speaking(opening[0]))
await voice(opening[0], settings)
await new Promise((resolve) => setTimeout(resolve, 2550))
assert(captionsOnly(opening[0]) && !speaking(opening[0]))
console.log('Missing device speech startup recovered to subtitles in less than 2.6 seconds.')
delete globalThis.speechSynthesis
await voice(opening[0], settings)
assert(!speaking(opening[0]))
console.log('Skip, stale event, engine error, no engine and mute checks passed.')
if (spawnSync('ffmpeg', ['-version']).status === 0) {
  for (const r of cast) {
    const pcm = spawnSync(
      'ffmpeg',
      ['-loglevel', 'error', '-i', 'pipe:0', '-ar', '24000', '-ac', '1', '-f', 's16le', '-'],
      { input: bank.subarray(r.offset, r.offset + r.size) },
    )
    assert.equal(pcm.status, 0)
    assert(pcm.stdout.length > 24000)
    assert(pcm.stdout.some((v) => v > 80))
  }
  console.log('FFmpeg decoded every original recording to non-silent PCM.')
}
