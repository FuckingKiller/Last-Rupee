import assert from 'node:assert/strict'
const memory = new Map()
globalThis.document = { exitPointerLock() {} }
globalThis.localStorage = { getItem: (k) => memory.get(k), setItem: (k, v) => memory.set(k, v) }
const { Engine, story, places: P, load, input, date } = await import('../.playtest/test.mjs')
const { bill, tender, affinity, styleResult, confidence } = await import('../src/drive/wedding.js')
const g = new Engine()
g.begin(null, true)
Object.assign(g.s, { cash: 15001, rep: 50 })
g.fileBid()
assert(!g.s.fleetDay)
g.s.owned.push('tea')
assert(tender(g.s).can)
g.fileBid()
g.fileBid()
assert.equal(g.s.cash, 1)
g.begin('auto')
assert.equal(g.s.fleetDay, 1)
assert(!tender(g.s).can)
g.carAt(P.hotel, 'rani', P.home)
g.start(story.find((m) => m.id === 'invitation'))
assert.equal(g.panel, 'conference')
g.confirmInvitation()
assert.equal(g.s.day, 30)
assert.equal(g.s.hour, 18)
assert.equal(g.task.id, 'invitation')
g.skipScene()
g.quitRun(false)
assert.equal(g.s.day, 1)
assert.equal(g.s.cash, 1)
g.s.done.push('invitation')
assert(bill(g.s).includes('Salvi Motors'))
assert(g.payout({ job: true, pay: 100, night: false }) >= 130)
g.begin(null, true)
assert(affinity(g.s, 'kiara'))
assert(affinity(g.s, 'tanya'))
g.s.day = 31
Object.assign(g.s, { cash: 23000, rep: 95, owned: ['home', 'tea'] })
assert(tender(g.s).closed && !tender(g.s).can)
for (const [id, pick] of [
  ['meher', 0],
  ['roxy', 1],
]) {
  g.start(date(id, 0), true)
  g.skipScene()
  g.index = g.task.steps.length - 1
  assert(g.step.choices)
  g.choose(pick)
  g.skipScene()
  assert.equal(g.s.dates[id], 1)
  assert(confidence(g.s, id) > 18 && styleResult(g.s, id))
  assert.equal(g.s.xp[id], pick === 0 ? 35 : 23)
  g.show('play')
}
g.begin(null, true)
g.start(
  story.find((m) => m.id === 'rings'),
  true,
)
g.skipScene()
g.interact()
for (let i = 0; i < 240 && g.fight && g.playing; i++) {
  if (i % 5 === 0) input.press('punch')
  g.tick(1 / 30)
}
assert(g.fight && g.fight.counters === 0 && g.fight.enemy > 0)
console.log(
  'Business eligibility, one deposit, save/reload, hotel confirmation, rollback, late bid, income bonus, two relationship paths and eight seconds of unguarded punch spam verified.',
)

const { portraits, photoAt, keepPortrait } = await import('../src/drive/portraits.js')
for (const [id, story] of Object.entries(portraits)) {
  g.begin(null, true)
  g.carAt(P[story.at], 'rani', P.sea)
  g.s.styles[id] = { outfit: 1 }
  g.companion = id
  assert(!photoAt(g, id))
  g.s.dates[id] = 1
  g.portrait = { id, angle: 2, wide: false, shoot: true }
  g.show('portrait')
  g.heat = 1
  assert(!keepPortrait(g, 'private'))
  g.heat = 0
  assert(photoAt(g, id))
  const path = ['meher', 'ananya', 'tanya'].includes(id) ? 'private' : 'public'
  assert(keepPortrait(g, path))
  assert.equal(g.s.xp[id] || 0, path === 'private' ? 12 : 0)
  assert.equal(g.s.rep, path === 'public' ? 4 : 0)
  g.s.styles[id].outfit = 3
  assert.equal(g.s.album[id].style.outfit, 1)
  assert(!keepPortrait(g, 'public'))
  g.begin('auto')
  assert.equal(g.s.album[id].choice, path)
  assert.equal(g.s.album[id].angle, 2)
}
console.log(
  'Six personal shoots, gates on first outing and pursuit, exclusive trust or reputation reward, frozen style and reload passed.',
)
