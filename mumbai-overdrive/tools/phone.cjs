// The fixture selects a story lead and parks at its starting street. No
// browser runtime globals or game internals are used to advance the scene.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert/strict')
;(async () => {
  const memory = new Map()
  globalThis.localStorage = { getItem: (k) => memory.get(k), setItem: (k, v) => memory.set(k, v) }
  globalThis.document = { exitPointerLock() {} }
  const { Engine, story, places: P } = await import('../.playtest/test.mjs')
  const g = new Engine()
  g.begin(null, true)
  g.s.done = ['rain']
  g.s.rep = 5
  g.s.cash = 851
  g.s.score = 1200
  g.carAt(P.rang, 'rani', P.tea)
  const m = story.find((q) => q.id === 'thread')
  g.selected = m
  g.navigate(P.rang)
  assert(g.save())
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH && { executablePath: process.env.CHROME_PATH }),
    args: ['--disable-webgl', '--disable-gpu', '--disable-background-networking'],
  })
  const errors = []
  try {
    const p = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript((pairs) => {
      for (const [key, value] of pairs) localStorage.setItem(key, value)
      window.ended = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        const line = document.querySelector('.speak p')?.innerText
        if (line && this.buffer?.numberOfChannels === 1 && this.buffer.duration > 1) {
          const len = this.buffer.duration,
            time = this.context.currentTime
          this.addEventListener('ended', () =>
            window.ended.push({ line, elapsed: this.context.currentTime - time, len }),
          )
        }
        return start.apply(this, args)
      }
    }, Array.from(memory))
    await p.goto(process.env.GAME_URL || pathToFileURL(resolve('../portable/index.html')).href)
    await p.getByRole('button', { name: /^continue$/i }).tap()
    await p.locator('.hud .act').tap({ timeout: 30000 })
    const lines = [...m.scene, ...m.exchange]
    fs.mkdirSync('.playtest/mobile', { recursive: true })
    for (const [n, [who, text]] of lines.entries()) {
      const row = p.locator('.speak p')
      await row.waitFor()
      await p.waitForFunction((t) => document.querySelector('.speak p')?.innerText === t, text, {
        timeout: 9000,
      })
      const read = await p
        .locator('.speak')
        .evaluate((q) => [
          q.scrollWidth - q.clientWidth,
          q.scrollHeight - q.clientHeight,
          q.getBoundingClientRect().bottom <= innerHeight,
        ])
      assert(read[0] <= 1 && read[1] <= 1 && read[2], JSON.stringify(read))
      await p.waitForFunction((t) => window.ended.some((l) => l.line === t), text, { timeout: 20000 })
      const play = await p.evaluate((t) => window.ended.find((l) => l.line === t), text)
      assert(play.elapsed >= play.len - 0.1)
      console.log(
        n + 1,
        who,
        play.len.toFixed(2),
        'seconds, ended with controls and subtitles inside 360 × 800.',
      )
      if (!n) await p.screenshot({ path: '.playtest/mobile/meher.png' })
      await p.locator('.speak button:last-child').tap()
    }
    await p.locator('.hud .guest').waitFor()
    await p.waitForTimeout(3200)
    await p.locator('.doorButton').tap()
    await p
      .locator('.speed')
      .filter({ hasText: /on foot/i })
      .waitFor({ timeout: 10000 })
    await p.screenshot({ path: '.playtest/mobile/on-foot.png' })
    const keys = await p
      .locator('button.padKey')
      .evaluateAll((a) => a.map((b) => b.getAttribute('aria-label')))
    console.log('Foot controls', keys)
    assert(keys.some((k) => /punch/i.test(k)))
    await p.getByRole('button', { name: /pause/i }).tap()
    await p.getByRole('button', { name: /playtest notes/i }).tap()
    await p.getByPlaceholder(/What did you try/i).fill('Test note')
    const summary = await p.getByLabel('Playtest details').inputValue()
    assert(
      summary.includes('A sleeve full of rain') &&
        summary.includes('Test note') &&
        summary.includes('On foot'),
    )
    await p.getByRole('button', { name: 'Copy details' }).tap()
    await p.getByRole('status').filter({ hasText: /Cop/i }).waitFor()
    console.log('Playtest notes kept the selected mission, vehicle state and manual comment.')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
