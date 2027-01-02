// Start from the same state as a player who has just finished the rescue.
const { chromium } = require('playwright')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const fs = require('node:fs')
;(async () => {
  const memory = new Map()
  globalThis.localStorage = { getItem: (k) => memory.get(k), setItem: (k, v) => memory.set(k, v) }
  globalThis.document = { exitPointerLock() {} }
  const { Engine, places: P, story } = await import('../.playtest/test.mjs')
  const briefs = await import('../src/drive/briefings.js')
  for (const m of story) assert(briefs.why[m.id], m.id)
  const g = new Engine()
  g.begin(null, true)
  g.s.done = ['rain']
  g.s.rep = 5
  g.s.cash = 851
  g.s.score = 1200
  g.carAt(P.worli, 'rani', P.rang)
  g.s.condition.rani = 27
  g.save()
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ['--disable-webgl', '--disable-background-networking'],
  })
  try {
    const errors = []
    const p = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true })
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    await p.addInitScript((pairs) => {
      for (const [k, v] of pairs) localStorage.setItem(k, v)
    }, Array.from(memory))
    await p.goto(process.env.GAME_URL || pathToFileURL(resolve('../portable/index.html')).href)
    const btn = (name) => p.getByRole('button', { name, exact: true })
    await p.locator('.studio').waitFor()
    fs.mkdirSync('.playtest/mobile', { recursive: true })
    const snap = async (name) => p.screenshot({ path: '.playtest/mobile/' + name + '.png' })
    await p.waitForTimeout(1400)
    await snap('ident')
    await btn('How to play').tap()
    await p.getByText(/M takes you to Meher/).waitFor()
    await p.getByText(/deposit ₹15,000 by day 30/).waitFor()
    assert.equal(await p.getByText(/exclamation mark/).count(), 0)
    await snap('first-stops')
    await btn('Close').tap()
    await btn('Continue').tap()
    await btn('Open city map').tap({ timeout: 40000 })
    await p.locator('.missionPin').first().waitFor()
    await snap('map')
    assert.equal(await p.locator('.missionPin').count(), 3)
    await btn('Jobs').tap()
    await p.locator('.workPin').first().waitFor()
    assert.equal(await p.locator('.workPin').count(), 10)
    await btn('Places').tap()
    await p
      .locator('.bigmap summary')
      .filter({ hasText: /City views/ })
      .tap()
    await p.getByText('Chhatrapati Shivaji Maharaj Terminus', { exact: true }).tap()
    await p.locator('.cityView h2').waitFor()
    await p.waitForTimeout(360)
    await snap('city-terminal')
    await btn('Next landmark').tap()
    await p
      .locator('.cityView h2')
      .filter({ hasText: /Taj Mahal Palace/ })
      .waitFor()
    await p.waitForTimeout(360)
    await snap('city-jetty')
    await btn('Back to map').tap()
    await p.locator('.bigmap input').fill('Phoenix')
    await p.getByText(/Invite someone through Phone/).waitFor()
    await btn('Story 3').tap()
    await btn('Fit whole city').tap()
    await btn('Zoom in').tap()
    await btn('Zoom out').tap()
    await btn('Mission A sleeve full of rain').tap()
    await p
      .locator('.objective')
      .filter({ hasText: /Meet Meher/ })
      .waitFor()
    await p.waitForTimeout(3600)
    await snap('damage')
    await btn('Phone').tap()
    await p.getByText('Roadside repair', { exact: true }).tap()
    await p
      .locator('.statusMeter')
      .filter({ hasText: /Basanti\s*100/ })
      .waitFor({ timeout: 5000 })
    await p.locator('.rideDoor').tap()
    await p
      .locator('.speed')
      .filter({ hasText: /on foot/i })
      .waitFor()
    await p.locator('.rideDoor').tap()
    await p
      .locator('.speed')
      .filter({ hasText: /Basanti/i })
      .waitFor()
    await p.keyboard.press('m')
    await p.locator('.bigmap').waitFor()
    await btn('Mission The woman on channel six').tap()
    await p.locator('.speak').waitFor()
    await btn('Pause auto').tap()
    const line = await p.locator('.speak p').innerText()
    await p.waitForTimeout(8200)
    assert.equal(await p.locator('.speak p').innerText(), line)
    await btn('Resume auto').tap()
    await p.waitForFunction((t) => document.querySelector('.speak p')?.innerText !== t, line)
    await btn('Skip scene').tap()
    await p.locator('.hud').waitFor()
    assert.deepEqual(errors, [])
    console.log(
      'Studio, first three letters and bid in How to play, all 50 briefings, city views, three active story pins, ten job pins, venue guide, zoom, marker selection, roadside repair, Exit/Enter, keyboard map, nearby start, pause and automatic resume passed.',
    )
  } finally {
    await browser.close()
  }
})()
