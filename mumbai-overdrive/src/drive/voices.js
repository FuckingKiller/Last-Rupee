import url from '../assets/drive/dialogue.bin?url'
import { bytes } from '../game/people'
import { sound } from '../game/audio'
let bank,
  active,
  analyser,
  ticket = 0,
  mouth = 0
const wave = new Uint8Array(512)
export function prepareVoice() {
  bank ??= bytes(url).catch(() => null)
  return bank
}
export function silence() {
  ticket++
  try {
    active?.stop()
  } catch {}
  active = null
  mouth = 0
}
export async function voice(line, settings) {
  silence()
  if (!line?.size || settings.voices === false || !sound.ctx) return
  const turn = ticket,
    c = sound.ctx,
    all = await prepareVoice()
  if (!all || turn !== ticket) return
  try {
    const buffer = await c.decodeAudioData(all.slice(line.offset, line.offset + line.size).buffer)
    if (turn !== ticket) return
    if (!analyser) {
      analyser = c.createAnalyser()
      analyser.fftSize = 512
      analyser.connect(sound.voiceBus)
    }
    active = c.createBufferSource()
    active.buffer = buffer
    active.connect(analyser)
    active.onended = () => {
      if (ticket === turn) active = null
    }
    active.start()
  } catch (err) {
    console.warn('Dialogue playback', err)
  }
}
export function amplitude() {
  if (!active) return (mouth *= 0.68)
  analyser.getByteTimeDomainData(wave)
  let v = 0
  for (let i = 0; i < wave.length; i += 2) v += (wave[i] - 128) ** 2
  return (mouth += 0.58 * (Math.min(1, Math.sqrt(v / 256) / 22) - mouth))
}
