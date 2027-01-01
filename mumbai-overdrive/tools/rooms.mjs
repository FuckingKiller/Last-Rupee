import { build } from 'esbuild'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
await mkdir('.playtest', { recursive: true })
globalThis.window = { BroadcastChannel }
globalThis.document = { exitPointerLock() {} }
globalThis.localStorage = {
  getItem() {
    return null
  },
}
await build({
  stdin: {
    contents: `export * from './src/drive/engine';export * from './src/drive/world';export * from './src/drive/convoy'`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: '.playtest/rooms.mjs',
  loader: { '.mp3': 'empty' },
})
const { Engine, places: P, Convoy, modes, rescue } = await import('../.playtest/rooms.mjs')
Convoy.prototype.open = function () {
  this.localAfter = 0
}
async function wait(f) {
  for (let i = 0; i < 60; i++) {
    if (f()) return
    await sleep(60)
  }
  throw Error('Peer state did not arrive')
}
for (const mode of modes) {
  const players = [new Convoy(new Engine(), 'host', '', mode)]
  const host = players[0]
  try {
    for (let i = 1; i <= 3; i++) players.push(new Convoy(new Engine(), 'Driver' + i, host.code))
    await wait(() => players.every((p) => p.members.length === 4 && p.mode === mode))
    host.launch(Date.now() - 50)
    await wait(() => players.every((p) => p.g.multi))
    await wait(() => players.every((p) => p.members.every((m) => Math.abs(m.x) > 1)))
    for (const p of players) {
      p.render(0.1)
      assert.equal(p.g.peers.length, 3)
    }
    if (mode === 'City nights') {
      players[1].say(0, P.garage)
      await wait(() => players.every((p) => p.g.pin?.id === 'garage'))
      players[2].g.vehicle()
      await wait(() => host.members.some((m) => m.onFoot))
      host.render(0.04)
      assert(host.g.peers.some((c) => c.onFoot))
    } else if (mode === 'Last local') {
      for (let i = 0; i < 8; i += 4) {
        players.forEach((p, j) => Object.assign(p.g.car, { x: P[rescue[i + j]].x, z: P[rescue[i + j]].z }))
        await wait(() => players.every((p) => p.stops.length === i + 4))
      }
      await wait(() => players.every((p) => p.g.panel === 'podium'))
      assert.equal(
        host.members.reduce((v, a) => v + a.saved, 0),
        8,
      )
    } else {
      for (const p of players) for (let k = 0; k < 6; k++) p.g.multistep()
      await wait(() => host.members.every((m) => m.finish))
    }
    console.log('4 local clients synchronized •', mode)
  } finally {
    for (const p of players) p.close()
  }
}
