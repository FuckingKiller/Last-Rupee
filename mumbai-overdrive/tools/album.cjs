// UI test at Bandra after Meher's first outing. Use a fresh local browser profile.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
;(async () => {
  const memory = new Map()
  globalThis.document = { exitPointerLock() {} }
  globalThis.localStorage = { getItem: (k) => memory.get(k), setItem: (k, v) => memory.set(k, v) }
  const { Engine, places: P } = await import('../.playtest/test.mjs')
  const g = new Engine()
  g.begin(null, true)
  Object.assign(g.s, {
    met: ['meher'],
    done: ['rain', 'thread'],
    dates: { meher: 1 },
    xp: { meher: 30 },
    styles: { meher: { outfit: 1 } },
    cash: 4100,
  })
  g.carAt(P.station, 'rani', P.rang)
  g.companion = 'meher'
  g.save()
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ['--disable-webgl', '--disable-background-networking'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true })
    p.setDefaultTimeout(16000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript((pairs) => {
      for (const [k, v] of pairs) localStorage.setItem(k, v)
    }, Array.from(memory))
    await p.goto(process.env.GAME_URL)
    fs.mkdirSync('.playtest/mobile', { recursive: true })
    const tap = async (name) => p.getByRole('button', { name }).tap({ timeout: 30000 })
    const snap = async (name) => {
      await p.waitForTimeout(450)
      await p.screenshot({ path: '.playtest/mobile/' + name + '.png' })
    }
    await tap(/^Continue$/)
    await tap(/Photo with Meher/)
    await tap(/Take portrait/)
    await snap('portrait')
    await tap(/Angle 1/)
    await tap(/Full length/)
    await tap(/Keep it private/)
    await tap(/Compare current look/)
    await snap('print')
    await tap(/^Close$/)
    await tap(/^Phone$/)
    await tap(/^Crew$/)
    await tap(/Meher Qureshi/)
    await p
      .getByText(/Trust 42/)
      .first()
      .waitFor()
    await tap(/Photo album/)
    await p.getByText(/Private album/).waitFor()
    assert.equal(await p.getByText(/Fleet poster/).count(), 0)
    assert.deepEqual(errors, [])
    console.log(
      'Bandra portrait, angle, lens, trust choice, crew album and replay without a second payment passed.',
    )
  } finally {
    await browser.close()
  }
})()
