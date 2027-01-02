import bank11 from '../assets/drive/dialogue11.bin?url'
import bank10 from '../assets/drive/dialogue10.bin?url'
import bank1 from '../assets/drive/dialogue1.bin?url'
import bank2 from '../assets/drive/dialogue2.bin?url'
import bank3 from '../assets/drive/dialogue3.bin?url'
import bank4 from '../assets/drive/dialogue4.bin?url'
import bank5 from '../assets/drive/dialogue5.bin?url'
import bank6 from '../assets/drive/dialogue6.bin?url'
import bank7 from '../assets/drive/dialogue7.bin?url'
import bank8 from '../assets/drive/dialogue8.bin?url'
import bank9 from '../assets/drive/dialogue9.bin?url'
import url from '../assets/drive/dialogue.bin?url'
import records from './cast.json'
import { bytes } from '../game/people'
import { sound } from '../game/audio'

let unavailable = null
export const captionsOnly = (line) => !!line && line === unavailable
const files = [url, bank1, bank2, bank3, bank4, bank5, bank6, bank7, bank8, bank9, bank10, bank11]
const buffers = []
function fetchBank(index) {
  if (!buffers[index])
    buffers[index] = bytes(files[index]).catch(() => {
      buffers[index] = null
      return null
    })
  return buffers[index]
}
let active,
  analyser,
  ticket = 0,
  mouth = 0,
  spoken = null,
  current,
  watchdog
const wave = new Uint8Array(512)
const roles = {
  veer: [0, 0.93, 0.98],
  sunita: [11, 0.94, 0.98],
  asha: [1, 1.04, 1],
  meena: [2, 0.98, 0.9],
  meher: [3, 1.07, 0.94],
  gauri: [4, 0.97, 0.97],
  roxy: [5, 1.01, 1.09],
  kiara: [6, 1.03, 0.93],
  ananya: [7, 1.1, 0.96],
  tanya: [8, 1.05, 1.04],
  damle: [9, 0.81, 0.91],
  bunty: [10, 0.91, 1.06],
}
const synth = () => globalThis.speechSynthesis
function available() {
  try {
    return (
      synth()
        ?.getVoices()
        .filter((v) => v.localService !== false && /^en/i.test(v.lang))
        .sort((a, b) => Number(/IN/i.test(b.lang)) - Number(/IN/i.test(a.lang))) || []
    )
  } catch {
    return []
  }
}
export function prepareVoice() {
  available()
  return Promise.all(
    [
      10,
      11,
      ...new Set(
        records.filter((r) => ['asha', 'veer', 'meena'].includes(r.who) && r.bank < 6).map((r) => r.bank),
      ),
    ].map(fetchBank),
  )
}
export const speaking = (line) => spoken === line
export function silence() {
  ticket++
  clearTimeout(watchdog)
  try {
    active?.stop()
  } catch {}
  if (current)
    try {
      synth()?.cancel()
    } catch {}
  active = current = spoken = null
  mouth = 0
}
function device(line, settings, turn) {
  if (turn !== ticket) return
  const finish = () => {
    if (ticket !== turn) return
    clearTimeout(watchdog)
    current = spoken = null
  }
  try {
    const failed = () => {
      if (ticket === turn) {
        unavailable = line
        finish()
      }
    }
    const engine = synth()
    if (!engine || typeof SpeechSynthesisUtterance === 'undefined') return failed()
    const u = (current = new SpeechSynthesisUtterance(line.text))
    const [id, pitch, rate] = roles[line.who] || [0, 1, 1]
    const voices = available()
    if (voices.length) u.voice = voices[id % voices.length]
    u.lang = u.voice?.lang || 'en-IN'
    u.pitch = pitch
    u.rate = rate
    u.volume = settings.volume ?? 0.8
    u.onend = finish
    u.onerror = failed
    // Some browsers expose a speech API but have no usable speech engine.
    // A missing start must not hold an entire scene on the first subtitle.
    const lost = () => {
      if (turn === ticket && current === u) {
        unavailable = line
        silence()
      }
    }
    watchdog = setTimeout(lost, 2450)
    u.onstart = () => {
      if (turn !== ticket || current !== u) return
      clearTimeout(watchdog)
      watchdog = setTimeout(lost, Math.max(14000, line.text.length * 190 + 5000))
    }
    if (engine.paused) engine.resume()
    engine.speak(u)
  } catch {
    if (turn === ticket) unavailable = line
    finish()
  }
}
export async function voice(line, settings) {
  silence()
  unavailable = null
  if (!line?.text || settings.voices === false || settings.volume === 0) return
  const turn = ticket,
    c = sound.ctx
  spoken = line
  const rec = records.find((r) => r.who === line.who && r.text === line.text)
  if (rec && c && c.state === 'running') {
    try {
      const timeout = new Promise((_, reject) => {
        watchdog = setTimeout(() => reject(new Error('Voice loading timeout')), 10000)
      })
      const all = await Promise.race([fetchBank(rec.bank), timeout])
      if (turn !== ticket) return
      const buffer = await Promise.race([
        c.decodeAudioData(all.slice(rec.offset, rec.offset + rec.size).buffer),
        timeout,
      ])
      if (turn !== ticket) return
      clearTimeout(watchdog)
      if (!analyser || analyser.context !== c) {
        analyser = c.createAnalyser()
        analyser.fftSize = 512
        analyser.connect(sound.voiceBus)
      }
      active = c.createBufferSource()
      active.buffer = buffer
      active.connect(analyser)
      active.onended = () => {
        if (ticket === turn) {
          clearTimeout(watchdog)
          active = spoken = null
        }
      }
      watchdog = setTimeout(
        () => {
          if (turn === ticket && active) silence()
        },
        (rec.secs + 2.5) * 1000,
      )
      active.start()
      return
    } catch {}
  }
  if (turn === ticket) clearTimeout(watchdog)
  device(line, settings, turn)
}
export function amplitude() {
  if (current && synth()?.speaking) return 0.26 + 0.24 * Math.sin(performance.now() * 0.032)
  if (!active) return (mouth *= 0.68)
  analyser.getByteTimeDomainData(wave)
  let v = 0
  for (let i = 0; i < wave.length; i += 2) v += (wave[i] - 128) ** 2
  return (mouth += 0.58 * (Math.min(1, Math.sqrt(v / 256) / 22) - mouth))
}
