/* Run after npm run portable. Optional browser QA needs Playwright and
 * a Chromium executable, supplied by CHROME_PATH if not bundled. */
const { chromium } = require('playwright')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const fs = require('node:fs')
;(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH && { executablePath: process.env.CHROME_PATH }),
    args: [
      '--disable-background-networking',
      ...(process.env.WEBGL
        ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        : ['--disable-webgl', '--disable-gpu']),
      '--autoplay-policy=no-user-gesture-required',
    ],
  })
  const sizes = [
    [390, 844],
    [844, 390],
    [360, 800],
    [412, 915],
    [1280, 720],
  ]
  const file = process.env.GAME_URL || pathToFileURL(resolve('../portable/index.html')).href
  const errors = []
  const out = process.env.WEBGL ? '.playtest/gl' : '.playtest/mobile'
  fs.mkdirSync(out, { recursive: true })
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
    })
    p.setDefaultTimeout(15000)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    p.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 400))
    })
    await p.addInitScript(() => {
      const context = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (...args) {
        const ctx = context.apply(this, args)
        if (args[0] === 'webgl2' && ctx) window.webgl = ctx
        return ctx
      }
      window.linesPlayed = []
      const raw = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...a) {
        if (this.buffer?.numberOfChannels === 1 && this.buffer.duration > 0.56 && this.buffer.duration < 20) {
          const item = {
            duration: this.buffer.duration,
            ended: false,
            line: document.querySelector('.caption p,.speak p')?.innerText,
          }
          window.linesPlayed.push(item)
          this.addEventListener('ended', () => {
            item.ended = true
          })
        }
        return raw.apply(this, a)
      }
    })
    const capture = async (n) => {
      await p.waitForTimeout(380)
      await p.screenshot({ path: out + '/' + n + '.png' })
    }
    await p.goto(file)
    await p.getByRole('button', { name: /story mode/i }).waitFor()
    await capture('menu')
    await p.getByRole('button', { name: /story mode/i }).tap()
    await p.locator('.caption').waitFor({ timeout: 30000 })
    await capture('intro')
    if (process.env.QUICK) await p.getByRole('button', { name: /skip intro/i }).tap()
    await p.locator('.hud').waitFor({ timeout: 150000 })
    if (process.env.WEBGL) {
      await p.waitForFunction(() => window.webgl && !window.webgl.isContextLost())
      console.log('WebGL2 context active, SwiftShader')
    }
    if (!process.env.QUICK) {
      const lines = await p.evaluate(() => window.linesPlayed.filter((l) => l.line && l.ended))
      console.log('Opening lines ended', lines.length)
      assert(new Set(lines.map((q) => q.line)).size >= 18)
    }
    await p.evaluate(() => (document.fullscreenElement ? document.exitFullscreen() : undefined))
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await capture('play' + width)
      const overlaps = await p.evaluate(() => {
        const rect = (q) => document.querySelector(q)?.getBoundingClientRect()
        const groups = [
          '.objective',
          '.mini',
          '.speed',
          '.hudtop',
          '.cruise',
          '.hints .tip',
          '.doorButton',
          '.rideDoor',
          '.padKey.go',
          '.padKey.brake',
          '.padKey.horn',
          '.padKey.drift',
          '.routepill',
        ]
        return groups.flatMap((a, i) =>
          groups.slice(i + 1).flatMap((b) => {
            const r = rect(a),
              t = rect(b)
            return r &&
              t &&
              r.height &&
              t.height &&
              Math.min(r.right, t.right) - Math.max(r.left, t.left) > 1 &&
              Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top) > 1
              ? [a + ' ' + b]
              : []
          }),
        )
      })
      console.log(width, height, 'intersections', overlaps)
      if (overlaps.length) errors.push(width + ' ' + overlaps.join(','))
    }
    if (!process.env.QUICK) {
      await p.setViewportSize({ width: 390, height: 844 })
      await p.locator('button.cruise').tap()
      await p
        .locator('.objective p')
        .filter({ hasText: /Stop at Worli/i })
        .waitFor({ timeout: 40000 })
      await p.locator('button.cruise').tap()
      await p.locator('.speak').waitFor({ timeout: 65000 })
      await capture('shelter')
      console.log('Arrival', await p.locator('.speak p').innerText())
      assert((await p.locator('.speak p').innerText()).includes('yellow coats'))
      // Let the post-rescue debrief and payout play through.
      await p.locator('.rewards').waitFor({ timeout: 60000 })
      await p.waitForTimeout(1400)
      console.log('Reward', await p.locator('.rewards').innerText())
      await p.reload()
      await p.getByRole('button', { name: /^continue$/i }).tap()
      await p.locator('.hud').waitFor()
      assert((await p.locator('.statusMeter').innerText()).includes('5'))
      console.log('Continued from automatic save.')
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
