import { sets } from './locations'
// Local objectives use a short, surveyed length of the same street as the
// mission. All coordinates are world coordinates, never a screen-space test.
import { places, nodes, shift, dir, gap } from './world'
import { wrapAngle } from '../game/util'
import { input } from '../game/input'
import { sound } from '../game/audio'

const jobs = {
  Fit: [
    ['case', 'Pick up tools'],
    ['panel', 'Open panel'],
    ['switch', 'Connect lead'],
  ],
  Trace: [
    ['case', 'Collect pattern'],
    ['bench', 'Cut to size'],
    ['bench', 'Finish seam'],
  ],
  Beat: [
    ['case', 'Unpack cable'],
    ['speaker', 'Connect speaker'],
    ['switch', 'Go live'],
  ],
  Collect: [
    ['case', 'Pick up parcel'],
    ['person', 'Find the contact'],
    ['proof', 'Collect receipt'],
  ],
  Stroll: [
    ['walk', 'Meet up'],
    ['walk', 'Walk together'],
    ['walk', 'Return'],
  ],
  Swim: [
    ['float', 'Take life ring'],
    ['swimmer', 'Throw life ring'],
    ['person', 'Meet lifeguard'],
  ],
  Pour: [
    ['flask', 'Fill flask'],
    ['person', 'Serve porter'],
    ['person', 'Serve driver'],
    ['person', 'Serve guard'],
  ],
  Listen: [
    ['case', 'Pick up receiver'],
    ['speaker', 'Record alarm'],
  ],
  Focus: [
    ['lens', 'Find an angle'],
    ['proof', 'Take photo'],
  ],
}
const names = {
  garage: ['Find Roxy’s kit', 'Undo mounting', 'Fit regulator'],
  depot: ['Get spare badge', 'Read contacts', 'Test reader'],
  dock: ['Get wrench', 'Reverse pump', 'Lock wheel'],
  stand: ['Unpack radio', 'Wire aerial', 'Transmit'],
  room: ['Grab patch lead', 'Inspect desk', 'Restore signal'],
  ink: ['Collect design', 'Check stencil', 'Approve design'],
  beach: ['Get receiver', 'Capture alarm'],
}
export const actionName = (st) =>
  st?.action ||
  {
    Fit: 'Open kit',
    Focus: 'Investigate',
    Listen: 'Find signal',
    Trace: 'Prepare pattern',
    Beat: 'Set up sound',
    Swim: 'Join rescue',
    Pour: 'Start tea run',
  }[st?.test]
export function fieldStart(g, st) {
  if (g.inCar && g.car.speed > 3) return g.msg('Brake first to work on foot.')
  if (g.inCar) g.vehicle()
  if (g.inCar) return
  const place = places[st.p],
    link = nodes[place.i].links.reduce((a, b) => (a.e.d > b.e.d ? a : b))
  const h = dir(place, link.v),
    side = Math.min(3.8, link.e.w - 0.92),
    d = Math.min(12, link.e.d - 0.4)
  const seq = jobs[st.test] || jobs.Fit
  const offsets = [
    [0.12, -1],
    [0.87, 1],
    [0.56, -1],
    [0.07, 1],
  ]
  const stops = seq.map(([type, verb], i) => {
    const [along, across] = offsets[i]
    let label = names[st.p]?.[i] || verb
    if (st.test === 'Focus' || st.test === 'Pour' || st.test === 'Swim' || g.task.date) label = verb
    if (g.task.id === 'house') label = names.room[i]
    if (st.labels?.[i]) label = st.labels[i]
    if (g.task.id === 'date-ananya0' && i === 1) type = 'portrait'
    if (g.task.id === 'date-kiara1' && i === 1) type = 'portrait'
    return { ...shift(place, h, along * d, across * side), h: h + across * Math.PI * 0.5, type, name: label }
  })
  // Photographs and radio samples require a real sightline from the first
  // position. The correct direction can be found with a swipe, mouse or walk.
  if (stops.length && g.task.steps[g.index + 1]?.heat)
    stops.push({ x: g.car.x, z: g.car.z, type: 'return', name: 'Get back in' })
  g.field = { kind: st.test, stops, i: 0, origin: place.id }
  if (st.test === 'Swim' || st.test === 'Stroll') {
    const f = g.field
    f.room = { x: place.x, z: place.z, h: 0 }
    f.door = { ...g.man, speed: 0 }
    f.shore = true
    f.rescue = g.task.id === 'job-swim'
    if (!f.rescue && st.test === 'Swim') {
      stops[1].type = 'walk'
      stops[1].name = st.labels?.[1] || 'Meet at the red flag'
      stops[2].type = 'walk'
      stops[2].name = st.labels?.[2] || 'Finish the lap'
    }
    const at = [
      [-2.64, -1.61],
      [2.53, f.rescue ? 5.7 : 0.77],
      [0.68, -2.21],
    ]
    stops.forEach((q, i) => Object.assign(q, shift(place, 0, ...at[i]), { h: Math.PI / 2 }))
    g.man = { ...shift(place, 0, 0, -2.53), speed: 0, h: -Math.PI / 2 }
  } else if (sets[place.id]) {
    const f = g.field
    f.room = { x: place.x, z: place.z, h }
    f.door = { ...g.man, speed: 0 }
    const positions = [
      [-2.54, 0.31],
      [2.66, 0.28],
      [0.42, -1.6],
      [-1.35, -1.72],
    ]
    stops.forEach((q, i) => {
      if (q.type === 'return') return
      const [along, across] = positions[i]
      Object.assign(q, shift(place, h, along, across), { h: i === 1 ? h + Math.PI : h + Math.PI / 2 })
    })
    g.man = { ...shift(place, h, 0, -2.35), speed: 0, h: h - Math.PI / 2 }
  }
  g.cruise = false
  g.traffic = []
  input.reset()
  fieldNext(g)
  g.recordStep()
  g.save()
}
export function fieldNext(g) {
  const f = g.field
  if (!f) return
  f.at = f.stops[f.i]
  f.aim = f.i === 1 && (f.kind === 'Listen' || f.kind === 'Focus' || f.rescue)
  if (f.room && f.at.type === 'return') leaveRoom(g)
  g.yaw = f.room && !f.aim ? f.room.h - Math.PI / 2 : dir(g.p, f.at) + (f.aim ? 0.77 : 0)
  g.pitch = 0
  g.repath()
  g.notify()
}
function leaveRoom(g) {
  g.man = { ...g.field.door }
  g.yaw = g.man.h
  delete g.field.room
}
export function keepInside(g) {
  const room = g.field.room
  const { h } = room
  if (!g.field.aim) g.yaw = h - Math.PI / 2
  const dx = g.p.x - room.x,
    dz = g.p.z - room.z
  const z = dx * Math.sin(h) + dz * Math.cos(h)
  const x = dx * Math.cos(h) - dz * Math.sin(h)
  Object.assign(g.p, shift(room, h, Math.max(-3.34, Math.min(3.34, z)), Math.max(-2.86, Math.min(1.01, -x))))
}
export function fieldStatus(g) {
  const f = g.field,
    d = gap(g.p, f.at),
    a = wrapAngle(dir(g.p, f.at) - g.yaw)
  if (f.rescue && f.i === 2 && f.elapsed < 3.37)
    return { ready: false, hint: f.elapsed < 0.97 ? 'Throwing the ring…' : 'Pulling the swimmer in…' }
  if (!f.aim) return { ready: d < 1.75, hint: f.at.name + ' · ' + Math.ceil(d) + ' m' }
  if (d > 17 || d < 2.6)
    return { ready: false, hint: d < 2.6 ? 'Back up for a wider view' : 'Move closer to the signal' }
  const tolerance = g.s.dates.gauri >= 3 ? 0.32 : 0.22
  return {
    ready: Math.abs(a) < tolerance,
    hint:
      Math.abs(a) < tolerance ? f.at.name : (a > 0 ? 'Look left' : 'Look right') + ' · swipe, mouse or A/D',
  }
}
export function fieldAct(g) {
  const f = g.field,
    check = fieldStatus(g)
  if (!check.ready) return g.msg(check.hint, 1.2)
  sound.gate()
  if (f.kind === 'Focus' && f.aim) g.flash = 0.24
  if (f.aim && f.rescue) {
    f.throwAt = { x: g.man.x, z: g.man.z }
    f.elapsed = 0
  }
  if (++f.i < f.stops.length) {
    fieldNext(g)
    g.recordStep()
    g.save()
    return
  }
  if (f.room) leaveRoom(g)
  g.field = null
  if (f.at.type === 'return') g.vehicle()
  g.msg(f.kind === 'Focus' ? 'Evidence captured' : f.kind === 'Listen' ? 'Signal recorded' : 'Work complete')
  g.advance()
}
