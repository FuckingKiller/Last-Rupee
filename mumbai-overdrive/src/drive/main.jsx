import { portraits, photoAt, keepPortrait } from './portraits'
import { tender, bill, recap, styleResult, confidence, affinity, background } from './wedding'
import { why, guide, unlocks, symbol, placePins } from './briefings'
import { yes, merchandise, inviteLine, sunitaLines, lastRide } from './side'
import { actionName, fieldStatus } from './field'
import { TouchControls } from './Touch'
import React, { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Play,
  Users,
  Settings,
  Gamepad2,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Save,
  Pause,
  Map,
  MapPin,
  Smartphone,
  Flag,
  Radio,
  CarFront,
  Clock,
  ScanLine,
  BookOpen,
  ClipboardCopy,
  Check,
  Lock,
  X,
  Home,
  BriefcaseBusiness,
  UserRound,
  Star,
  Compass,
  ShoppingBag,
  Camera,
  Footprints,
  MapPinned,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsUp,
  ChevronsDown,
  Navigation,
  RotateCcw,
  LogOut,
  SlidersHorizontal,
  Music2,
  Plus,
  Minus,
  LocateFixed,
  Disc3,
  HelpCircle,
  Heart,
} from 'lucide-react'
import { game as g, settings, settingsWrite, load, vehicleNames } from './engine'
import {
  people,
  story,
  contacts,
  outings,
  jobs,
  gig,
  date,
  venues,
  nameOf,
  together,
  memories,
} from './campaign'
import { race, places as P, all, district, meters, gap, dir, closest, shift, road } from './world'
import { input } from '../game/input'
import { sound } from '../game/audio'
import { clamp, wrapAngle, cash, mmss } from '../game/util'
import { points, bestScore, startOf } from '../game/score'
import { Convoy, modes, rescue, calls } from './convoy'
import { drawMap } from './map'
import { opening, ending, aftermath } from './night'
import { amplitude, prepareVoice, voice, silence, speaking, captionsOnly } from './voices'
import { webGL } from './scene'
import { guidePoint } from './scenery'
import { landmarks } from './blocks'
import './style.css'
import fanfare from '../assets/drive/fare.mp3'
import mapData from '../assets/drive/map-data.zip?url'

function Badge({ id }) {
  const monogram = (people[id]?.[0] || id || 'V')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
  return (
    <span className={'monogram ' + id} aria-hidden="true">
      {monogram}
    </span>
  )
}
const clock = (n) =>
  String(Math.floor(n)).padStart(2, '0') + ':' + String(Math.floor((n % 1) * 60)).padStart(2, '0')
const onTap = () => {
  try {
    sound.start()
    sound.wake()
    sound.tap()
  } catch {}
}
const name = (id) => people[id]?.[0] ?? 'Dispatch'
g.touch = matchMedia('(pointer:coarse)').matches
settingsWrite()
let lastKey = '',
  mounted = false
function init() {
  if (mounted) return
  mounted = true
  const root = document.getElementById('world')
  let canvas,
    render = null,
    loading = false,
    quality = '',
    cpu = false
  const build = async () => {
    loading = true
    g.loadError = false
    render?.dispose?.()
    render = null
    g.models = false
    quality = settings.quality
    canvas = document.createElement('canvas')
    canvas.className = 'render'
    root.replaceChildren(canvas)
    canvas.addEventListener('pointerdown', (e) => {
      if (g.playing && e.pointerType === 'touch') {
        g.touch = true
      }
    })
    const gl =
      cpu || quality === 'CPU'
        ? null
        : canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' })
    if (gl) {
      try {
        render = await webGL(canvas, gl, g)
        g.view = 'WebGL 3D'
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault()
          if (canvas === root.firstChild) {
            cpu = true
            build()
          }
        })
      } catch (e) {
        console.error(e)
        cpu = true
        return build()
      }
    } else {
      try {
        render = await webGL(canvas, null, g)
        g.view = 'CPU 3D'
      } catch (err) {
        console.error(err)
        g.loadError = true
      }
    }
    loading = false
    g.notify()
  }
  input.attach(root)
  const clear = () => {
    if (g.playingLine) {
      silence()
      g.playingLine = null
    }
    input.reset()
    sound.suspend(true)
    if (g.playing && !g.multi) {
      if (!g.heat && !g.task?.race && !g.fight && !g.board) g.save()
      g.show('pause')
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear()
    else {
      sound.suspend(false)
      g.playingLine = null
    }
  })
  window.addEventListener('pagehide', () => {
    if (g.playing && !g.multi && !g.heat && !g.task?.race && !g.fight && !g.board) g.save()
    g.net?.close()
  })
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch') g.touch = true
      else if (e.pointerType === 'mouse') g.touch = false
      onTap()
    },
    { capture: true },
  )
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return
    if (e.repeat) return
    const k = e.key.toLowerCase()
    if (k === 'tab') e.preventDefault()
    if (g.playing) {
      if (k === 'v' && !g.multi) g.assist()
      if (k === 'r' && g.multi) g.resetGate()
      return
    }
    if (g.panel === 'title') return
    if (k === 'escape') {
      if (g.panel === 'intro') return finishFilm()
      if (g.panel === 'dialog') return g.skipScene()
      if (g.panel === 'lobby') return leave()
      if (g.panel === 'result') return g.show('play')
      if (g.panel === 'podium') return leave()
      g.back()
      return
    }
    if (
      ((k === 'q' || k === 'tab') && g.panel === 'phone') ||
      (k === 'm' && g.panel === 'map') ||
      (k === 'p' && g.panel === 'pause')
    )
      g.show('play')
    if (!['enter', 'e', ' '].includes(k)) return
    if (['intro', 'dialog', 'result', 'fail'].includes(g.panel)) {
      e.preventDefault()
      if (g.panel === 'intro') finishFilm()
      else if (g.panel === 'dialog') g.next()
      else if (g.panel === 'result') g.show('play')
      else if (g.panel === 'fail') g.retry()
    }
  })
  let last = performance.now(),
    frameMs = 16.7,
    uiT = 0
  const frame = (now) => {
    const dt = clamp((now - last) * 0.001, 0.001, 0.08)
    if (g.playing && now - last < 1200) {
      frameMs = 0.93 * frameMs + 0.07 * (now - last)
      g.fps = Math.round(1000 / Math.max(1, frameMs))
    }
    last = now
    requestAnimationFrame(frame)
    if (document.hidden || g.loadError) return
    const title = g.panel === 'title',
      intro = g.panel === 'intro',
      lobby = g.panel === 'lobby'
    const live = !title && !intro && !lobby
    if ((live || intro) && (!render || quality !== settings.quality) && !loading) build()
    if (g.multi) g.net?.render(dt)
    if (live && render) {
      const steps = Math.ceil(dt * 30)
      for (let i = 0; i < steps; i++) g.tick(dt / steps)
    }
    if (intro && render) g.time += dt
    g.amp = amplitude()
    const spoken = g.panel === 'dialog' ? g.dialog : intro ? g.shot : null
    if (spoken !== g.playingLine) {
      g.readSince = now
      g.endedAt = 0
      g.hold = false
      g.playingLine = spoken
      if (spoken) voice(spoken, settings)
      else silence()
    }
    if (g.panel === 'dialog' && spoken && !speaking(spoken)) {
      g.endedAt ||= now
      const read = Math.max(1450, spoken.text.split(/\s+/).length * 320)
      if (!g.hold && now - g.endedAt > 350 && now - g.readSince > read) {
        g.next()
        return
      }
    }
    const track = g.heat || g.multi || g.task?.race ? 'chase' : 'night'
    sound.play(
      track,
      g.panel === 'result' ? 0.09 : g.panel === 'dialog' || (intro && g.shot) ? 0.23 : g.playing ? 0.61 : 1,
      dt,
    )
    if (
      (live || intro) &&
      render &&
      (intro || g.playing || ['dialog'].includes(g.panel) || lastKey !== g.panel)
    ) {
      const dpr =
        settings.quality === 'Ultra'
          ? Math.min(devicePixelRatio, 2.5)
          : settings.quality === 'High'
            ? Math.min(devicePixelRatio, 2)
            : Math.min(devicePixelRatio, 1.55)
      const scale = Math.min(
        dpr,
        Math.sqrt(
          (g.view === 'CPU 3D'
            ? intro || g.panel === 'dialog'
              ? 340000
              : g.touched
                ? 500000
                : 950000
            : quality === 'Ultra'
              ? 8200000
              : quality === 'High'
                ? 4400000
                : quality === 'CPU'
                  ? 1150000
                  : intro || g.panel === 'dialog'
                    ? 1250000
                    : g.touched
                      ? 1500000
                      : 2450000) /
            (innerWidth * innerHeight),
        ),
      )
      const w = Math.ceil(innerWidth * scale),
        h = Math.ceil(innerHeight * scale)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      try {
        render(g, dt)
      } catch (e) {
        if (!cpu && g.view === 'WebGL 3D') {
          console.warn(e)
          cpu = true
          build()
        } else {
          console.error(e)
          g.loadError = true
          g.notify()
        }
      }
    }
    lastKey = g.panel
    if ((uiT -= dt) < 0 && !title) {
      g.notify()
      uiT = 0.085
    }
  }
  requestAnimationFrame(frame)
}
function leave() {
  g.net?.close()
  if (!g.multi && !g.net && !['intro', 'title', 'fail', 'result'].includes(g.panel) && !g.heat) g.save()
  g.reset()
  g.show('title')
}
const Logo = () => (
  <div className="brand">
    <svg viewBox="-6 -7 71 58" fill="currentColor" aria-hidden="true">
      <path d="M-4 32L4-4H53M11 48H58L54 35" stroke="currentColor" strokeWidth="1.6" fill="none" />
      <path d="M9 2H21L11 42H0ZM23 2H30L27 14L41 2H56L31 23L43 42H28L19 27L15 42H13Z" fillRule="evenodd" />
      <path fill="#fff2c9" d="M37 25L46 17L56 42H47Z" />
    </svg>
    <div>
      KILLER ABHI<span>GAMING</span>
    </div>
  </div>
)
function Wordmark() {
  return (
    <h1 className="wordmark" aria-label="Mumbai Overdrive">
      <svg aria-hidden="true" className="sealSpan" viewBox="0 0 480 60">
        <defs>
          <linearGradient id="sealEdge">
            <stop stopColor="#ff712e" />
            <stop offset="1" stopColor="#ffd067" />
          </linearGradient>
        </defs>
        <path
          fill="url(#sealEdge)"
          d="M0 53L22 51V41H29V33H34V50H42V19H50V14H54V20H60V50H70V27H84V49H89V37H100V26H107V46H119V39H136V50H343V37H354V50H366V32H375V22H381V31H389V49H395V10H401V4H404V10H413V49H423V21H439V41H446V34H452V50L480 53V57H0Z"
        />
        <path
          fill="none"
          stroke="#ffd16c"
          strokeWidth="2.8"
          d="M101 52L194 12L278 52M129 52L194 15L251 52M152 52L194 19L228 52M174 52L194 21L210 52M205 52L287 12L371 52M230 52L287 15L346 52M253 52L287 19L324 52M273 52L287 21L302 52"
        />
        <path
          d="M180 53L192 1H197L205 53H197L194 11L188 53ZM273 53L285 1H290L298 53H290L287 11L281 53Z"
          fill="#ffe2a0"
        />
      </svg>
      <span>MUMBAI</span>
      <em>
        Overdrive
        <svg viewBox="0 0 500 45" preserveAspectRatio="none">
          <path
            d="M6 39 Q117 7 395 4 L485 6 470 8 498 10 492 11 443 13 458 15 Q240 14 23 40 L53 32 21 36Z"
            fill="currentColor"
          />
          <path d="M20 41Q222 10 433 16Q153 24 20 41Z" fill="currentColor" />
        </svg>
      </em>
    </h1>
  )
}
function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
  else
    document.documentElement
      .requestFullscreen?.({ navigationUI: 'hide' })
      .then(() => {
        // Leave orientation under player control.
      })
      .catch(() => {})
}
function Sheet({ title, kicker, back = () => g.show('play'), children, cls = '' }) {
  return (
    <div className={'veil ' + cls}>
      <section className="sheet">
        <header>
          <div>
            <small>{kicker || 'Mumbai Overdrive'}</small>
            <h2>{title}</h2>
          </div>
          {back && (
            <button className="round" aria-label="Close" onClick={back}>
              <X />
            </button>
          )}
        </header>
        <div className="scroll">{children}</div>
      </section>
    </div>
  )
}
function Row({ marker, icon: Icon, face: id, label, detail, end, onClick, disabled, active }) {
  return (
    <button className={'row ' + (active ? 'lit' : '')} disabled={disabled} onClick={onClick}>
      {marker ? (
        <span className="mapLetter">{marker}</span>
      ) : id ? (
        <Badge id={id} />
      ) : Icon ? (
        <Icon size={22} />
      ) : null}
      <div>
        <strong>{label}</strong>
        {detail && <p>{detail}</p>}
      </div>
      {end != null && <b>{end}</b>}
    </button>
  )
}
function Controls() {
  const list = [
    [
      'First stops',
      'After the rescue, tap the minimap and pick a gold letter. M takes you to Meher at Rangrez, B to Bunty at the tea counter and A to Asha at Worli Sea Face.',
    ],
    [
      'Your bid',
      'Map → Story → Salvi Motors shows the case so far. Own a business, earn 50 rep and deposit ₹15,000 by day 30. The investigation stays open if you miss the bid.',
    ],
    ['WASD / Arrows', 'Walk or drive. On touch, use the left stick and pedals.'],
    ['Mouse / Swipe', 'Look around. Click to punch on foot. C resets the view and changes zoom.'],
    ['E / Enter', 'Interact or talk. Follow the gold marker on foot. Turn with A/D or swipe to aim.'],
    ['J or X / K', 'Punch in reach. Hold K to guard. Punch after blocking for a counter.'],
    ['F', 'Enter or exit a stopped vehicle. Use your phone to call it back.'],
    ['M', 'Open the city map. Tap a marker or select a destination to follow the gold route.'],
    ['Q / Tab', 'Phone for repairs, jobs, the crew and your log.'],
    [
      'Gold letters',
      'Tap the minimap. Choose a gold letter or walk up to the matching location. A blue V is your car. Green V marks a stopped car you can drive.',
    ],
    [
      'Progress',
      'Story missions start at 1,200 points and 5 rep, jobs at 500 points and 2 rep. Points raise difficulty and pay. Rep opens new contacts. Outings build trust. Hurting pedestrians costs up to 3 rep.',
    ],
    [
      'Clock',
      'Start a job between 22:00 and 06:00 for 25% more. Business income arrives at midnight. Sleeping never expires a story mission.',
    ],
    [
      'Repair',
      'Visit Roxy’s garage or use Phone for a roadside repair. If the engine stops on a mission, the first patch is free.',
    ],
    [
      'Retry',
      'Retry checkpoint restores the current leg. Restart resets the entire run. Abandon returns you to its starting street.',
    ],
    [
      'Crew',
      'After a first outing, check Phone → Crew for a photo invitation. A private print builds trust. A fleet poster earns reputation.',
    ],
    [
      'City views',
      'Between jobs, open Map → Places → City views. Preview a landmark, then set GPS to visit it.',
    ],
    ['V', 'Cruise to a tracked stop outside races and chases. Steer to take over.'],
    ['Shift / Space', 'Sprint or use installed nitro. Space jumps on foot and drifts while driving.'],
    ['H / R', 'Horn and radio. During multiplayer R returns to the last gate.'],
    ['Esc / P', 'Pause. Rest six hours at an owned home to save manually.'],
  ]
  return (
    <div className="controls">
      {g.panel === 'title' && (
        <div className="practice">
          <button
            className="secondary"
            onClick={() => {
              g.replay = true
              start()
            }}
          >
            Watch opening
          </button>
          <button
            className="secondary"
            onClick={() => {
              start(null, true)
              g.practice = true
              g.carAt(P.rang, 'rani', P.tea)
              g.navigate(P.tea)
            }}
          >
            Practice drive
          </button>
          <button
            className="secondary"
            onClick={() => {
              start(null, true)
              g.practice = true
              g.wanted(1)
              g.navigate(P.span)
            }}
          >
            Practice escape
          </button>
        </div>
      )}
      {list.map(([key, v]) => (
        <div key={key}>
          <kbd>{key}</kbd>
          <p>{v}</p>
        </div>
      ))}
    </div>
  )
}
function Preferences() {
  const update = (key, value) => {
    settings[key] = value
    settingsWrite()
    g.notify()
  }
  return (
    <>
      <div className="prefs">
        {[
          ['quality', 'Graphics', ['Auto', 'CPU', 'High', 'Ultra']],
          ['touch', 'Touch controls', ['auto', 'on', 'off']],
          ['look', 'Mouse look', [true, false]],
          ['music', 'Music', [true, false]],
          ['voices', 'Recorded dialogue', [true, false]],
        ].map(([key, t, options]) => (
          <div key={key}>
            <strong>{t}</strong>
            <div className="seg">
              {options.map((o) => (
                <button
                  key={String(o)}
                  className={settings[key] === o ? 'active' : ''}
                  onClick={() => update(key, o)}
                >
                  {o === true ? 'On' : o === false ? 'Off' : o}
                </button>
              ))}
            </div>
          </div>
        ))}
        {['volume', 'sensitivity'].map((k) => (
          <div key={k}>
            <strong>{k === 'volume' ? 'Volume' : 'Look sensitivity'}</strong>
            <input
              aria-label={k}
              type="range"
              min={k === 'volume' ? 0 : 0.2}
              max={k === 'volume' ? 1 : 2}
              step=".02"
              value={settings[k]}
              onChange={(e) => update(k, +e.target.value)}
            />
          </div>
        ))}
      </div>
      <p className="muted">
        Auto selects WebGL or CPU 3D. Both draw the same models. High and Ultra increase resolution and
        shadows on WebGL. {g.view && 'Current renderer · ' + g.view}
      </p>
      <details>
        <summary>Credits & map data</summary>
        <p>
          Created by Abhishek Gupta · Killer Abhi Gaming. Built from Last Rupee with Three.js and MakeHuman
          character assets. Motion from Mixamo and CMU. Original game score and production art made for Mumbai
          Overdrive.
        </p>
        <p>
          Compressed driving map using{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank">
            © OpenStreetMap contributors
          </a>{' '}
          via{' '}
          <a href="https://urbanplan-seven.vercel.app/data/" target="_blank">
            UrbanPlan
          </a>{' '}
          under ODbL. Land outline adapted from DataMeet via Urbanmorph, CC BY-SA 2.5 IN.{' '}
          <a href={mapData} download="map-data.zip">
            Map data and credits
          </a>
          .
        </p>
      </details>
    </>
  )
}
function start(slot, free = false) {
  onTap()
  if (g.touched && !document.fullscreenElement) toggleFull()
  if (slot || free) g.begin(slot, free)
  else {
    g.shot = null
    g.models = !!g.view && g.models
    prepareVoice()
    g.show('intro')
  }
}
function Title() {
  const [sheet, set] = useState(null),
    [sel, select] = useState(0),
    cont = load()
  const [full, setF] = useState(!!document.fullscreenElement)
  const choices = [
    ...(cont ? [[Play, 'Continue', () => start('auto')]] : []),
    [cont ? RotateCcw : Play, cont ? 'New story' : 'Story mode', () => (cont ? set('new') : start())],
    [Users, 'Multiplayer', () => g.show('lobby')],
    ...(cont || load('1') || load('2') || load('3') ? [[Save, 'Load game', () => set('load')]] : []),
    [Gamepad2, 'How to play', () => set('help')],
    [Settings, 'Settings', () => set('settings')],
  ]
  useEffect(() => {
    const resize = () => setF(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', resize)
    const handler = (e) => {
      if (e.key === 'Escape') {
        set(null)
        return
      }
      if (sheet || e.repeat) return
      if (['ArrowUp', 'ArrowDown', 'w', 's'].includes(e.key)) {
        e.preventDefault()
        select((sel + (['w', 'ArrowUp'].includes(e.key) ? -1 : 1) + choices.length) % choices.length)
        onTap()
      }
      if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) {
        e.preventDefault()
        choices[sel][2]()
      }
    }
    window.addEventListener('keydown', handler)
    return () => {
      window.removeEventListener('keydown', handler)
      document.removeEventListener('fullscreenchange', resize)
    }
  })
  return (
    <div className="title">
      <div className="keyart" />
      <div className="shading" />
      <div className="specks">
        {Array.from({ length: 18 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 117) % 97) + '%',
              animationDelay: -i * 2.97 + 's',
              animationDuration: 9 + (i % 7) + 's',
            }}
          />
        ))}
      </div>
      <div className="topline">
        <Logo />
        <div className="linebuttons">
          <button
            aria-label={settings.music ? 'Mute music' : 'Play music'}
            className="round"
            onClick={() => {
              settings.music = !settings.music
              settingsWrite()
              g.notify()
            }}
          >
            {settings.music ? <Volume2 /> : <VolumeX />}
          </button>
          <button className="round" aria-label={full ? 'Exit fullscreen' : 'Fullscreen'} onClick={toggleFull}>
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      <div className={'menu ' + (choices.length > 4 ? 'long' : '')}>
        <Wordmark />
        <nav aria-label="Main menu" onMouseLeave={() => select(0)}>
          {choices.map(([I, t, fn], i) => (
            <button
              key={t}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') select(i)
              }}
              onFocus={() => select(i)}
              onClick={fn}
              className={sel === i ? 'chosen' : ''}
            >
              <I fill={I === Play ? 'currentColor' : 'none'} strokeWidth={2.45} />
              <span>{t}</span>
            </button>
          ))}
        </nav>
      </div>
      <div className="base">
        <div className="credit">
          Created by <strong>Abhishek Gupta</strong> <small className="buildNo">0.5.1</small>
        </div>
        {!g.touched && (
          <div className="keys">
            <kbd>W</kbd>
            <kbd>S</kbd> Navigate <kbd className="enter">Enter</kbd> Select
          </div>
        )}
      </div>
      {sheet && (
        <Sheet
          title={{ help: 'How to play', settings: 'Settings', load: 'Load game', new: 'Start over?' }[sheet]}
          back={() => set(null)}
        >
          {sheet === 'help' ? (
            <>
              <p className="lead">
                Rohan gave you ₹1 and offered you a valet job at his wedding to Kiara. You have 30 days to win
                the hotel’s transport contract. Your first fare is a rescue. Follow bus 27 across the Sea Link
                in Basanti.
              </p>
              <Controls />
            </>
          ) : sheet === 'settings' ? (
            <Preferences />
          ) : sheet === 'new' ? (
            <>
              <p>Starting over replaces the autosave. Your three manual slots stay intact.</p>
              <button className="primary" onClick={() => start()}>
                Start a new story
              </button>
            </>
          ) : (
            ['auto', '1', '2', '3'].map((k) => {
              const a = load(k)
              return (
                <Row
                  key={k}
                  icon={Save}
                  label={k === 'auto' ? 'Autosave' : 'Slot ' + k}
                  detail={
                    a ? 'Day ' + a.s.day + ' · ' + a.label + ' · ' + points(a.s.score) + ' pts' : 'Empty'
                  }
                  disabled={!a}
                  onClick={() => start(k)}
                />
              )
            })
          )}
        </Sheet>
      )}
    </div>
  )
}
function finishFilm() {
  silence()
  g.shot = null
  if (g.replay) {
    g.replay = false
    g.show('title')
    return
  }
  g.begin()
}
function Intro() {
  const [index, set] = useState(-1)
  const line = opening[index]
  useEffect(() => {
    let cancel = false,
      handle
    let last = performance.now(),
      elapsed = 0
    const resume = () => {
      last = performance.now()
    }
    document.addEventListener('visibilitychange', resume)
    const next = (now) => {
      if (cancel || g.panel !== 'intro') return
      if (!document.hidden) elapsed += Math.max(0, now - last)
      last = now
      if (!line && (!g.models || elapsed < 260)) {
        handle = requestAnimationFrame(next)
        return
      }
      const duration = (line?.secs || 0) * 1000
      g.progress = Math.min(1, elapsed / duration)
      if (!line || (elapsed >= duration && g.playingLine === line && !speaking(line))) {
        if (index === opening.length - 1) return finishFilm()
        g.shot = opening[index + 1]
        g.progress = 0
        set(index + 1)
      } else handle = requestAnimationFrame(next)
    }
    handle = requestAnimationFrame(next)
    return () => {
      cancel = true
      document.removeEventListener('visibilitychange', resume)
      cancelAnimationFrame(handle)
    }
  }, [index])
  return (
    <section className={'intro ' + (line ? 'film' : '')}>
      {!line ? (
        <div className="rolling">
          <span>COLABA</span>
          <b>Five hours earlier</b>
          <i />
        </div>
      ) : (
        <>
          <div className="location" key={line.where || (line.i === 8 ? 'bus' : 'sea')}>
            {line.where ||
              (line.i === 8 ? 'Worli   ·   Relief bus 27' : 'Bandra   /   Night Service   ·   02:06')}
          </div>
          <div key={index} className="caption">
            <b>
              {name(line.who)} · {people[line.who]?.[2]}
            </b>
            <p>{line.text}</p>
            {captionsOnly(line) && <small>Subtitles · Device voice unavailable</small>}
          </div>
        </>
      )}
      <button className="skip" onClick={finishFilm}>
        Skip intro <kbd>Enter</kbd>
      </button>
    </section>
  )
}
function Lobby() {
  const [mode, chooseMode] = useState('City nights')
  const [nick, setN] = useState(''),
    [code, setC] = useState(''),
    [error, err] = useState(''),
    net = g.net
  function open(host) {
    onTap()
    if (!host && !/^[A-Z0-9]{6}$/.test(code)) {
      err('Enter the six characters shown on the host’s screen.')
      return
    }
    g.net = new Convoy(g, nick, host ? '' : code, mode)
    g.notify()
  }
  return (
    <div className="title">
      <div className="keyart" />
      <Sheet title={net?.mode || 'Play together'} kicker="Multiplayer    /    2–8 friends" back={leave}>
        {!net ? (
          <>
            <div className="tabs">
              {modes.map((m) => (
                <button className={m === mode ? 'active' : ''} key={m} onClick={() => chooseMode(m)}>
                  {m}
                </button>
              ))}
            </div>
            <p className="lead">
              {
                {
                  'City nights':
                    'Explore Mumbai together. Walk or drive, share meeting spots and send crew calls.',
                  'Last local':
                    'The train has stopped. Split up and reach eight stranded passengers in seven minutes. Your whole crew wins together.',
                  'Coast Run':
                    'Race from Bandra to Apollo Bunder through six gates. First across the line wins.',
                }[mode]
              }
            </p>
            <label>
              Driver name
              <input maxLength={16} value={nick} onChange={(e) => setN(e.target.value)} placeholder="Veer" />
            </label>
            <button className="primary" onClick={() => open(true)}>
              Create room
            </button>
            <div className="join">
              <input
                aria-label="Room code"
                value={code}
                onChange={(e) =>
                  setC(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, '')
                      .slice(0, 6),
                  )
                }
                placeholder="Room code"
              />
              <button className="secondary" onClick={() => open(false)}>
                Join room
              </button>
            </div>
            <p className="muted">
              {error ||
                'Every driver needs a copy of the game or access to this site. Online rooms use WebRTC and PeerJS. Keep your host tab open.'}
            </p>
          </>
        ) : (
          <>
            <div className="roomcode">
              <small>Room code</small>
              <strong>{net.code}</strong>
            </div>
            <p className="muted">{net.status}</p>
            {net.members.map((m, i) => (
              <Row
                key={m.id}
                icon={CarFront}
                label={m.name + (m.id === net.id ? '  ·  You' : '')}
                end={i === 0 ? 'Host' : 'Ready'}
                disabled
              />
            ))}
            {net.host && (
              <button className="primary" disabled={net.members.length < 2} onClick={() => net.launch()}>
                {net.members.length < 2 ? 'Waiting for drivers' : 'Start ' + net.mode}
              </button>
            )}
            <button
              className="secondary"
              onClick={() => {
                net.close()
                g.net = null
                g.multi = null
                g.notify()
              }}
            >
              Leave room
            </button>
          </>
        )}
      </Sheet>
    </div>
  )
}
function Podium() {
  if (g.multi?.roam)
    return (
      <Sheet
        title={g.net.result}
        kicker={'Last local   /   ' + g.net.stops.length + ' of 8 pickups'}
        back={leave}
      >
        {g.net.members.map((m) => (
          <Row key={m.id} label={m.name} end={(m.saved || 0) + ' picked up'} />
        ))}
        <button className="primary" onClick={leave}>
          Leave room
        </button>
      </Sheet>
    )
  const roster = g.net.members.slice().sort((a, b) => (a.finish || Infinity) - (b.finish || Infinity))
  return (
    <Sheet title="Finish line" kicker="Coast Run" back={leave}>
      {roster.map((m, i) => (
        <Row
          key={m.id}
          label={i + 1 + '   ' + m.name}
          end={m.finish ? (m.finish / 1000).toFixed(2) + ' s' : 'Racing'}
        />
      ))}
      <button className="primary" onClick={leave}>
        {g.net.host ? 'End room' : 'Leave race'}
      </button>
    </Sheet>
  )
}
function StudioIdent({ done }) {
  useEffect(() => {
    const id = setTimeout(done, 2850)
    const skip = (e) => {
      if (['Escape', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        done()
      }
    }
    window.addEventListener('keydown', skip)
    return () => {
      clearTimeout(id)
      window.removeEventListener('keydown', skip)
    }
  }, [])
  return (
    <button className="intro studio" aria-label="Skip studio intro" onClick={done}>
      <div className="ident">
        <svg className="signal" viewBox="0 0 620 96" aria-hidden="true">
          <path d="M4 76H134L229 28L327 76L425 28L520 76H616" />
          <path d="M4 76H615M167 76L229 28L267 76M208 76L229 6L251 76M361 76L425 28L490 76M404 76L425 6L447 76" />
          <path d="M9 83H613" />
        </svg>
        <Logo />
      </div>
      <div className="creditRoll">
        Created by <strong>Abhishek Gupta</strong>
      </div>
    </button>
  )
}
function App() {
  const [studio, setStudio] = useState(true)
  const [, refresh] = useState(0)
  useEffect(() => {
    init()
    const f = () => refresh((n) => n + 1)
    g.listeners.add(f)
    return () => g.listeners.delete(f)
  }, [])
  const a = g.panel
  if (g.loadError)
    return (
      <div className="overlay">
        <Sheet title="Couldn’t load the 3D city" kicker="Renderer" back={null}>
          <p>The scene couldn’t finish loading. Close unused tabs to free memory, then try again.</p>
          <button className="primary" onClick={() => location.reload()}>
            Reload game
          </button>
        </Sheet>
      </div>
    )
  if (studio) return <StudioIdent done={() => setStudio(false)} />
  if (a === 'title') return <Title />
  if (a === 'intro') return <Intro />
  if (a === 'lobby') return <Lobby />
  return (
    <>
      <div className="overlay">
        {!g.view ? (
          <div className="loading">Loading 3D city…</div>
        ) : a === 'play' ? (
          g.fight ? (
            <Brawl />
          ) : (
            <Hud />
          )
        ) : a === 'podium' ? (
          <Podium />
        ) : (
          <Panels />
        )}
      </div>
      {g.toasting > 0 && !['map', 'lookout', 'portrait', 'dialog'].includes(a) && (
        <div className="toast">{g.toast}</div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
function Touch() {
  const race = g.multi && !g.multi.roam,
    far = !g.inCar && gap(g.p, g.car) > 5 && (!g.nearbyRide || g.lockedRide)
  return (
    <>
      <TouchControls inCar={g.inCar} kit={g.canBoost ? 1 : 0} nitro={g.boost} />
      {g.multi && !g.fight && !g.field && !g.task?.race && !g.board && (
        <button
          className="doorButton"
          aria-label={race ? 'Reset at gate' : g.inCar ? 'Step out' : far ? 'Call vehicle' : 'Enter vehicle'}
          onClick={() => (race ? g.resetGate() : far ? g.call() : g.vehicle())}
        >
          {race ? <RotateCcw size={20} /> : g.inCar ? <Footprints size={20} /> : <CarFront size={20} />}
          <span>{race ? 'Reset' : g.inCar ? 'Exit' : far ? 'Call' : 'Drive'}</span>
        </button>
      )}
    </>
  )
}
function Brawl() {
  const f = g.fight
  const message = f.ending
    ? f.hp
      ? 'Bout won'
      : 'Down'
    : f.wind
      ? 'Block now'
      : f.counter
        ? 'Release Block · punch now!'
        : f.linger
          ? f.feedback
          : f.guard
            ? 'Guard up'
            : g.touched
              ? f.id === 'gauri'
                ? 'Block her swing, then punch · 3 counters'
                : 'Close in · tap Punch'
              : 'Move with WASD · hold K to guard · release and hit J'
  const bar = (name, v) => (
    <div>
      <b>{name}</b>
      <span>
        <i style={{ width: v + '%' }} />
      </span>
    </div>
  )
  return (
    <div className={'hud sparring ' + (g.touched ? 'mobile' : '')}>
      <div className="fighters">
        {bar('Veer', f.hp)}
        {bar(
          f.id === 'gauri'
            ? 'Gauri · ' + Math.min(3, f.counters) + '/3 counters'
            : g.step.p === 'gym'
              ? 'Akhara'
              : 'Collector',
          f.enemy,
        )}
      </div>
      <button className="round pauseFight" aria-label="Pause" onClick={() => g.show('pause')}>
        <Pause size={18} />
      </button>
      <b className={'fHint ' + (f.wind ? 'warning' : '')}>{message}</b>
      {g.touched && <Touch />}
    </div>
  )
}
function turnCue(path, p) {
  let d = 0,
    last = p
  for (let i = 0; i + 1 < path.length; i++) {
    const n = path[i],
      segment = gap(last, n)
    d += segment
    if (d > 65) break
    if (segment < 1.6) continue
    const turn = wrapAngle(dir(n, path[i + 1]) - dir(last, n))
    if (Math.abs(turn) > 0.58 && d >= 3) {
      const side = Math.abs(turn) > 2.56 ? 'U-turn' : turn > 0 ? 'Left' : 'Right'
      return side + ' in ' + Math.max(5, Math.round(d / 5) * 5) + ' m'
    }
    last = n
  }
  return ''
}
function Hud() {
  const mm = useRef(),
    s = g.s,
    t = g.task,
    m = g.multi,
    taskPoint = g.target
  useEffect(() => {
    if (mm.current) drawMap(mm.current, g)
  })
  const text = g.field
    ? g.field.i + 1 + '/' + g.field.stops.length + ' · ' + fieldStatus(g).hint
    : m
      ? m.roam
        ? m.mode === 'City nights'
          ? taskPoint
            ? 'Meet at ' + taskPoint.name
            : 'M for meeting spots · F to walk'
          : g.net.stops.length +
            '/8 · ' +
            mmss(Math.max(0, 420 - (Date.now() - m.start) / 1000)) +
            ' · ' +
            (taskPoint?.name || 'Waiting for dispatch')
        : 'Gate ' + m.idx + ' of 6 · ' + taskPoint.name
      : g.board
        ? nameOf(g.guest) + ' is getting in…'
        : g.pin
          ? (g.selected ? 'Meet ' + nameOf(g.selected.who) + ' at ' : 'Go to ') +
            (g.pin.name || 'dropped pin')
          : g.step?.stunts
            ? 'Stunts   ' + g.stunt + ' / ' + g.stuntGoal
            : g.step?.choices && !g.here
              ? 'Reach ' + taskPoint.name + ' to decide what happens next.'
              : g.step?.t ||
                (g.available.length
                  ? 'Tap the map. Choose a gold letter to meet your next contact.'
                  : 'Open the map for jobs, shops and places to visit.')
  const street = g.road?.e?.name || district(g.p),
    here = g.here && taskPoint
  const theta = taskPoint ? wrapAngle(g.yaw - dir(g.p, guidePoint(g, 16))) : 0
  const level = g.lvl,
    progress = (s.score - startOf(level)) / (startOf(level + 1) - startOf(level))
  const prompt = g.field
    ? g.here
      ? g.field.at.name
      : null
    : !g.selected && photoAt(g, g.companion) && (!g.pin || here)
      ? 'Photo with ' + nameOf(g.companion)
      : here && g.pin?.id === 'garage' && t
        ? 'Visit workshop'
        : here && !g.step?.stunts
          ? g.step?.walk && !g.pin
            ? g.inCar
              ? 'Step out'
              : 'Inspect'
            : g.step?.test
              ? g.step.test === 'Box'
                ? 'Enter fight'
                : actionName(g.step)
              : g.step?.buy
                ? 'Visit Rangrez'
                : g.step?.choices
                  ? 'Make a choice'
                  : g.pin
                    ? g.selected
                      ? 'Start ' + g.selected.title
                      : g.pin.id
                        ? 'Visit ' + g.pin.name
                        : 'Clear pin'
                    : 'Interact'
          : !t && !taskPoint && g.near
            ? g.selectedMission && !venues[g.near.id] && g.near.id !== 'garage'
              ? 'Start ' + g.selectedMission.title
              : 'Visit ' + g.near.name
            : null
  const tip =
    g.introTip > 0
      ? g.touched
        ? 'Use the left stick to steer. Hold GO. Swipe to look.'
        : 'WASD to drive   ·   Follow the gold line   ·   V for cruise'
      : !g.inCar && g.lockedRide
        ? g.lockedRide + ' required for this trip.'
        : !g.inCar && !t && !m
          ? 'Green V · Approach a stopped car to drive it.'
          : null
  return (
    <div className={'hud ' + (g.touched ? 'mobile' : '')}>
      <div className="objective">
        <div>
          <Flag size={18} fill="currentColor" />
          <b>{m ? m.mode : t?.title || g.selected?.title || 'Free roam'}</b>
          {g.timer > 0 && <em>{mmss(g.timer)}</em>}
        </div>
        <p>{text}</p>
        {g.heat > 0 && (
          <div className="heat">
            {'★'.repeat(g.heat)}{' '}
            {g.arrest
              ? 'Escape in ' + Math.ceil(5 - g.arrest) + 's'
              : g.cool
                ? 'Stay clear · ' + Math.ceil((s.dates.kiara >= 3 ? 4 : 6) - g.cool) + 's'
                : 'Leave the red search zone'}
          </div>
        )}
      </div>
      <div className="hudtop">
        <div className="wallet">
          {m ? (
            <>
              <strong>{Math.max(0, (Date.now() - m.start) / 1000).toFixed(1)} s</strong>
              <span>{g.net.members.length} drivers</span>
            </>
          ) : (
            <>
              <strong>{cash(s.cash)}</strong>
              <span>
                {points(s.score)} PTS · LV {level}
              </span>
              <div className="xp">
                <i style={{ width: progress * 100 + '%' }} />
              </div>
            </>
          )}
        </div>
        {!m && (
          <div className="statusMeter">
            <header>
              <time>
                D{s.day} · {clock(s.hour)}
              </time>
              <b>REP {s.rep}</b>
            </header>
            {[
              [s.hp, 'Veer'],
              [g.condition, vehicleNames[g.car.id]],
            ].map(([v, label], i) => (
              <div key={i} className={'meter ' + (v < 30 ? 'critical' : i ? 'vehicle' : '')}>
                <span>{label}</span>
                <progress aria-label={label + ' health'} max="100" value={v} />
                <b>{Math.ceil(v)}</b>
              </div>
            ))}
            {g.savedFor > 0 && <small role="status">✓ {g.saveLabel}</small>}
          </div>
        )}
        <div className="quick">
          {g.touched && (
            <button aria-label="Camera" className="round" onClick={() => input.press('camera')}>
              <Camera size={19} />
            </button>
          )}
          {g.touched && !m && (
            <button aria-label="Radio" className="round" onClick={() => input.press('radio')}>
              {settings.music ? <Radio size={19} /> : <VolumeX size={19} />}
            </button>
          )}
          {m?.roam && (
            <button className="phonebtn" onClick={() => g.show('map')}>
              <Users size={19} /> Crew
            </button>
          )}
          {!m && (
            <button className="phonebtn" aria-label="Phone" onClick={() => g.show('phone')}>
              <Smartphone size={20} />
              {g.touched ? (
                <small>Phone</small>
              ) : (
                <>
                  Phone <kbd>Q</kbd>
                </>
              )}
            </button>
          )}
          <button className="round" aria-label="Pause" onClick={() => g.show('pause')}>
            <Pause size={19} fill="currentColor" />
          </button>
        </div>
      </div>
      {g.field?.aim && <div className={'visor ' + (here ? 'locked' : '')}>＋</div>}
      {g.flash > 0 && <div className="shutter" style={{ opacity: g.flash * 3 }} />}
      {taskPoint && !here && !g.field?.aim && (
        <div className="routepill">
          <Navigation
            size={21}
            fill="currentColor"
            style={{ transform: 'rotate(' + (theta - Math.PI * 0.25) + 'rad)' }}
          />
          {g.field
            ? g.field.at.name
            : g.inCar && Math.cos(g.car.h - dir(g.p, guidePoint(g, 12))) < -0.74 && g.routeD > 18
              ? 'Turn around'
              : turnCue(g.path, g.p) || meters(g.routeD || gap(g.p, taskPoint))}
        </div>
      )}
      <div className="corner">
        <button aria-label="Open city map" className="mini" onClick={() => g.show('map')}>
          <canvas width="334" height={g.touched ? 263 : 334} ref={mm} />
          <span>
            <Map size={15} />
            {!g.touched && ' M'}
          </span>
        </button>
        <div className="roadname">
          <small>
            {district(g.p)} · {clock(s.hour)}
          </small>
          <strong>{street}</strong>
        </div>
      </div>
      <div className="speed">
        <div>
          {g.inCar ? (
            <>
              <b>{String(Math.round(g.car.speed * 3.6)).padStart(2, '0')}</b> km/h
            </>
          ) : (
            <Footprints />
          )}
        </div>
        <small>{g.inCar ? vehicleNames[g.car.id] : 'On foot'}</small>
        {g.canBoost && g.inCar && (
          <div className="xp nos">
            <i style={{ width: g.boost * 100 + '%' }} />
          </div>
        )}
      </div>
      {g.guest && !g.field && (
        <div className="guest">
          <Badge id={g.guest} />
          {nameOf(g.guest)}
        </div>
      )}
      {m && Date.now() < m.start && (
        <div className="countdown">{Math.ceil((m.start - Date.now()) / 1000)}</div>
      )}
      {!g.board && !m && !g.field && !t?.race && (
        <button
          className="rideDoor"
          onClick={() =>
            g.inCar || gap(g.p, g.car) <= 5 || (g.nearbyRide && !g.lockedRide) ? g.vehicle() : g.call()
          }
        >
          {g.inCar ? <Footprints size={16} /> : <CarFront size={16} />}
          {g.inCar
            ? 'Exit'
            : g.nearbyRide && !g.lockedRide
              ? 'Drive ' + vehicleNames[g.nearbyRide.car.id]
              : gap(g.p, g.car) <= 5
                ? 'Enter ' + vehicleNames[g.car.id]
                : 'Call ' + vehicleNames[g.borrowed ? s.car : g.car.id]}
          {!g.touched && <kbd>F</kbd>}
        </button>
      )}
      <div className="hints">
        {prompt && !m && !g.board ? (
          <button
            className="act"
            onClick={() => (g.step?.walk && g.inCar && !g.pin ? g.vehicle() : g.interact())}
          >
            {!g.touched && <kbd>E</kbd>}
            {prompt}
          </button>
        ) : !m && !g.heat && g.inCar && taskPoint && !t?.race && !g.step?.stunts && !g.board ? (
          <button onClick={() => g.assist()} className={'cruise ' + (g.cruise ? 'on' : '')}>
            <Compass size={17} />
            {g.cruise ? 'Cancel cruise' : 'Cruise'}
            {!g.touched && <kbd>V</kbd>}
          </button>
        ) : null}
        {tip && !prompt && !g.cruise && <div className="tip">{tip}</div>}
        {!g.touched && !tip && !prompt && !m && (
          <div className="tip">
            <kbd>F</kbd> {g.inCar ? 'Exit' : 'Drive'} <kbd>E</kbd> Interact <kbd>M</kbd> Map
          </div>
        )}
      </div>
      {g.touched && <Touch />}
    </div>
  )
}
function portrait(id, shoot = false) {
  lastKey = ''
  const previous = g.s.album?.[id]
  g.portrait = previous
    ? { ...previous }
    : {
        id,
        shoot: shoot && photoAt(g, id),
        wide: (shoot && g.portrait?.wide) || false,
        angle: (shoot && g.portrait?.angle) || 0,
      }
  g.sight = portraits[id].at
  g.show('portrait')
}
function Portrait() {
  const q = g.portrait,
    { id, choice } = q,
    m = portraits[id],
    history = g.s.album?.[id]
  function edit(change) {
    Object.assign(q, change)
    lastKey = ''
    g.notify()
  }
  const current = g.companion === id && photoAt(g, id)
  return (
    <aside className="cityView portrait">
      <header>
        <span>
          {nameOf(id)}　/　{m.title}
        </span>
        <button onClick={() => g.show('play')}>Close</button>
      </header>
      <footer>
        <strong>
          {P[m.at].name} · {choice ? 'Day ' + history.day : q.shoot ? 'On location' : 'Photo invitation'}
        </strong>
        <p>{m[choice || 'brief']}</p>
        {!choice && (
          <div className="lens">
            <button onClick={() => edit({ angle: (q.angle + 1) % 3 })}>Angle {q.angle + 1} / 3</button>
            <button onClick={() => edit({ wide: !q.wide })}>{q.wide ? 'Portrait' : 'Full length'}</button>
          </div>
        )}
        {choice ? (
          <>
            <b>{choice === 'private' ? 'Private album · Trust +12' : 'On the fleet · Rep +4'}</b>
            <div className="lens">
              <button onClick={() => edit({ today: !q.today })}>
                {q.today ? 'View original print' : 'Compare current look'}
              </button>
            </div>
          </>
        ) : q.shoot ? (
          <>
            <small>Choose one print · 30 min</small>
            <div className="prints">
              <button onClick={() => keepPortrait(g, 'private')}>Keep it private · +12 trust</button>
              <button onClick={() => keepPortrait(g, 'public')}>Fleet poster · +4 rep</button>
            </div>
          </>
        ) : (
          <button className="expose" onClick={() => (current ? portrait(id, true) : g.invite(id, P[m.at]))}>
            {current ? 'Take portrait' : 'Invite & set GPS'}
          </button>
        )}
      </footer>
    </aside>
  )
}
function lookAtSite(id) {
  g.sight = id
  lastKey = ''
  g.show('lookout')
}
function CityView() {
  const ids = Object.keys(landmarks),
    i = ids.indexOf(g.sight)
  const [name, area, copy] = landmarks[g.sight]
  return (
    <aside className="cityView">
      <header>
        <span>
          City views　{String(i + 1).padStart(2, '0')} / {ids.length}
        </span>
        <button
          onClick={() => {
            g.returnToPlaces = true
            g.show('map')
          }}
        >
          Back to map
        </button>
      </header>
      <footer>
        <strong>{area}</strong>
        <h2>{name}</h2>
        <p>{copy}</p>
        <nav>
          <button
            aria-label="Previous landmark"
            onClick={() => lookAtSite(ids[(i + ids.length - 1) % ids.length])}
          >
            ←
          </button>
          <button
            onClick={() => {
              g.selected = null
              g.navigate(P[g.sight])
            }}
          >
            Set GPS · {meters(gap(g.p, P[g.sight]))}
          </button>
          <button aria-label="Next landmark" onClick={() => lookAtSite(ids[(i + 1) % ids.length])}>
            →
          </button>
        </nav>
      </footer>
    </aside>
  )
}
function BigMap() {
  const ref = useRef(),
    drag = useRef(),
    [zoom, z] = useState(0.52),
    [center, pan] = useState({ x: g.p.x, z: g.p.z }),
    [filter, search] = useState(''),
    [view, setView] = useState(
      !g.returnToPlaces && !g.task && !g.multi && g.available.length ? 'Story' : 'Places',
    ),
    [size, resize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    g.returnToPlaces = false
  }, [])
  const missions = view === 'Jobs' ? jobs.map(([id]) => makeJob(id)) : g.available
  const active = !g.multi && !g.task && view !== 'Places'
  const matches = (text) => text.toLowerCase().includes(filter.trim().toLowerCase())
  const visible = active
    ? missions.filter((m) =>
        matches(m.title + ' ' + name(m.who) + ' ' + P[m.from].name + ' ' + district(P[m.from])),
      )
    : []
  const pins = placePins(
    visible.map((m) => ({ ...m, at: P[m.from] })),
    g.p,
    center,
    zoom,
    size.w,
    size.h,
  )
  const select = (m) => {
    if (g.heat) return g.msg('Clear the police search first.')
    g.start(m)
  }
  const frame = (list, w, h) => {
    const q = [g.p, ...list.map((m) => P[m.from])]
    const xs = q.map((p) => p.x),
      zs = q.map((p) => p.z)
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minZ = Math.min(...zs),
      maxZ = Math.max(...zs)
    const k = clamp(Math.min((w - 138) / (maxX - minX || 1), (h - 100) / (maxZ - minZ || 1)), 0.043, 0.63)
    pan({ x: (maxX + minX) / 2 + 24 / k, z: (maxZ + minZ) / 2 })
    z(k)
  }
  React.useLayoutEffect(() => {
    const c = ref.current
    const update = () => {
      const w = c.clientWidth,
        h = c.clientHeight
      resize({ w, h })
      if (active) frame(missions, w, h)
      else if (!g.multi && g.target) city()
    }
    const ob = new ResizeObserver(update)
    ob.observe(c)
    update()
    return () => ob.disconnect()
  }, [view])
  const near = [...all].sort((a, b) => gap(a, g.p) - gap(b, g.p))
  const pin = (p) => {
    if (g.multi?.roam) {
      if (g.multi.mode === 'City nights' && p) g.net.say(0, p.id ? p : closest(p))
      if (g.multi.mode === 'Last local' && (!p || !rescue.includes(p.id) || g.net.stops.includes(p.id)))
        return g.msg('Pick an open rescue stop.')
      g.navigate(p && !p.id ? closest(p) : p)
      return
    }
    if (g.multi) return g.show('play')
    g.selected = null
    g.navigate(p)
  }
  useEffect(() => {
    const c = ref.current,
      w = (c.clientWidth * 1.5) | 0,
      h = (c.clientHeight * 1.5) | 0
    if (c.width !== w || c.height !== h) {
      c.width = w
      c.height = h
    }
    drawMap(c, g, true, { center, scale: zoom * 1.5, showMissions: active && view === 'Story' })
  })
  const loc = (e) => {
    const r = ref.current.getBoundingClientRect()
    return {
      x: center.x + (e.clientX - r.left - r.width / 2) / zoom,
      z: center.z + (e.clientY - r.top - r.height / 2) / zoom,
    }
  }
  const fit = () => Math.min(ref.current.clientWidth / 2530, ref.current.clientHeight / 5930)
  const city = () => {
    pan({ x: -55, z: -90 })
    z(fit())
  }
  const mag = (d) => {
    if (zoom * d <= fit()) return city()
    z(clamp(zoom * d, fit(), 3.15))
  }
  return (
    <div className="bigmap">
      <div className="mapbox">
        <canvas
          ref={ref}
          onWheel={(e) => mag(e.deltaY < 0 ? 1.22 : 0.82)}
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY, center }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!drag.current) return
            const d = drag.current
            pan({ x: d.center.x + (d.x - e.clientX) / zoom, z: d.center.z + (d.y - e.clientY) / zoom })
          }}
          onPointerCancel={() => (drag.current = null)}
          onPointerUp={(e) => {
            const d = drag.current
            drag.current = null
            if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return
            const p = loc(e),
              a = closest(p),
              n = road(p).pt
            pin(gap(p, a) * zoom < 23 ? a : { x: n.x, z: n.z, name: 'Dropped pin' })
          }}
        />
        {pins.length > 0 && (
          <svg className="markerStems" aria-hidden="true">
            {pins.map(({ x, y, anchor, m }) => (
              <g key={m.id}>
                <path d={'M' + anchor.x + ' ' + anchor.y + ' L' + x + ' ' + y} />
                <circle cx={anchor.x} cy={anchor.y} r={3} />
              </g>
            ))}
          </svg>
        )}
        {pins.map(({ x, y, m }) => (
          <button
            key={m.id}
            style={{ left: x, top: y }}
            className={'missionPin ' + (m.job ? 'workPin' : '')}
            aria-label={(m.job ? 'Job ' : 'Mission ') + m.title}
            title={m.title + ' · ' + P[m.from].name}
            onClick={() => select(m)}
          >
            {m.job ? '₹' : symbol(m)}
          </button>
        ))}
        <div className="mapCtrl">
          <button className="round" aria-label="Fit whole city" onClick={city}>
            Fit
          </button>
          <button className="round" aria-label="Zoom in" onClick={() => mag(1.5)}>
            <Plus />
          </button>
          <button className="round" aria-label="Zoom out" onClick={() => mag(0.66)}>
            <Minus />
          </button>
          <button
            aria-label="Centre map"
            className="round"
            onClick={() => {
              pan({ x: g.p.x, z: g.p.z })
              z(0.6)
            }}
          >
            <LocateFixed />
          </button>
        </div>
        <div className="attrib">© OpenStreetMap contributors · UrbanPlan · DataMeet</div>
      </div>
      <section>
        <header>
          <h2>Mumbai</h2>
          <button className="round" aria-label="Close map" onClick={() => g.show('play')}>
            <X />
          </button>
        </header>
        <p className="muted">
          {g.multi?.roam
            ? g.multi.mode === 'Last local'
              ? 'Pick a stop. Your crew can split up.'
              : 'Select a place to share GPS with everyone.'
            : active
              ? view === 'Jobs'
                ? 'Tap ₹ for paid work. Night shifts pay 25% more.'
                : 'Tap a gold letter to start nearby or set a route.'
              : 'Drag to pan. Tap for GPS. H Home · ◆ Stop'}
        </p>
        {!g.multi && !g.task && (
          <div className="mapViews">
            {['Story', 'Jobs', 'Places'].map((k) => (
              <button
                key={k}
                onClick={() => {
                  setView(k)
                  search('')
                  if (k === 'Places') {
                    pan({ x: g.p.x, z: g.p.z })
                    z(0.44)
                  }
                }}
                aria-pressed={view === k}
              >
                {k}
                {k === 'Story' ? ' ' + g.available.length : ''}
              </button>
            ))}
          </div>
        )}
        {!g.multi && (
          <input
            value={filter}
            placeholder="Search places or missions"
            onChange={(e) => search(e.target.value)}
          />
        )}
        <div className="scroll" key={view}>
          {!g.multi && !g.task && view === 'Places' && (
            <details className="fleet" open={filter ? true : undefined}>
              <summary>City views · {Object.keys(landmarks).length} landmarks</summary>
              {Object.entries(landmarks)
                .filter(([id, info]) => matches(info.join(' ')))
                .map(([id, [title, area]]) => (
                  <Row
                    key={id}
                    icon={Camera}
                    label={title}
                    detail={area + ' · Preview & GPS'}
                    onClick={() => lookAtSite(id)}
                  />
                ))}
            </details>
          )}
          {!g.multi && !filter && view === 'Story' && <Plan />}
          {g.multi?.roam && (
            <>
              {calls.slice(1).map((c, i) => (
                <button
                  key={c}
                  className="crewCall"
                  onClick={() => {
                    g.net.say(i + 1)
                    g.show('play')
                  }}
                >
                  {c}
                </button>
              ))}
              <p>{g.net.members.map((m) => m.name).join(' · ')}</p>
            </>
          )}
          {g.pin && !g.multi && <Row icon={X} label="Clear waypoint" onClick={() => pin(null)} />}
          {g.task && (
            <>
              <Row icon={Flag} label={g.task.title} detail={g.step.t} onClick={() => pin(null)} active />
              <p className="howHere">{why[g.task.id] || g.task.pitch}</p>
            </>
          )}
          {active && visible.map((m) => <MissionRow m={m} key={m.id} />)}
          {active && !visible.length && (
            <p className="muted">
              {filter
                ? 'No matching stops.'
                : g.s.done.includes('end')
                  ? 'Story complete. The city is yours.'
                  : 'Build reputation through paid jobs to open more stories.'}
            </p>
          )}
          {view === 'Story' &&
            !g.task &&
            !g.multi &&
            story
              .filter(
                (m) =>
                  m.respect > g.s.rep &&
                  !g.s.done.includes(m.id) &&
                  m.need.every((k) => g.s.done.includes(k)),
              )
              .map((m) => (
                <p key={m.id}>
                  {m.title} · Needs {m.respect} rep. Take a job for +2.
                </p>
              ))}
          {!active &&
            near
              .filter(
                (a) =>
                  g.multi?.mode !== 'Last local' || (rescue.includes(a.id) && !g.net.stops.includes(a.id)),
              )
              .filter((a) => (a.name + ' ' + a.kind).toLowerCase().includes(filter.toLowerCase()))
              .map((a) => (
                <Row
                  key={a.id}
                  icon={a.kind === 'Home' ? Home : MapPin}
                  label={a.name}
                  end={meters(gap(g.p, a))}
                  detail={a.kind + ' · ' + district(a) + (guide[a.id] ? ' — ' + guide[a.id] : '')}
                  onClick={() => pin(a)}
                />
              ))}
        </div>
      </section>
    </div>
  )
}
function Plan({ open = false }) {
  const s = g.s,
    f = tender(s)
  return (
    <details className="fleet" open={open || undefined}>
      <summary>
        Salvi Motors <span>{f.bid ? 'Bid filed' : f.closed ? 'Outcome' : 'Day ' + s.day + ' / 30'}</span>
      </summary>
      <p>{recap(s)}</p>
      {s.done.includes('invitation') ? (
        <p>
          {bill(s)} {f.bid ? 'Your deposit was returned. Jobs now pay 30% more.' : ''}
        </p>
      ) : (
        <>
          <h4>Win the hotel transport contract</h4>
          <p>
            Rohan offered you a valet uniform. Start a competing fleet before the wedding. The case continues
            even if you miss the bid.
          </p>
          <ul>
            {[
              [f.shops.length > 0, 'Own one business · ' + f.shops.length + ' owned'],
              [s.rep >= 50, 'Earn 50 rep · ' + s.rep + ' now'],
              [s.cash >= 15000 || f.bid, 'Deposit ₹15,000 · ' + cash(s.cash) + ' on hand'],
            ].map(([ok, text]) => (
              <li key={text} className={ok ? 'met' : ''}>
                {ok ? '✓' : '○'} {text}
              </li>
            ))}
          </ul>
          {f.bid || f.closed ? (
            <strong>{f.status}</strong>
          ) : (
            <>
              {!f.shops.length && !g.task && (
                <button className="secondary" onClick={() => g.navigate(P.tea)}>
                  Visit Bunty’s · counter ₹2,500
                </button>
              )}
              <p>
                Jobs pay extra after 10 pm. Businesses pay at midnight. After the first four cases, allow six
                hours per story assignment plus travel.
              </p>
              <button
                className="primary"
                disabled={!f.can || !!g.task || g.practice}
                onClick={() => g.fileBid()}
              >
                {g.task ? 'Finish your run to file' : 'File bid · pay ₹15,000'}
              </button>
              <p>The deposit comes back after the hotel meeting. Winning adds 30% to paid jobs.</p>
            </>
          )}
        </>
      )}
      {s.flags.includes('fairpay') && <p>Your drivers get first cut. Roxy charges ₹4 per repair point.</p>}
      {s.flags.includes('commission') && <p>Dispatch commission adds 10% to job income.</p>}
    </details>
  )
}
function MissionRow({ m }) {
  const at = gap(P[m.from], g.p) < 15
  return (
    <Row
      marker={!m.date && (m.job ? '₹' : symbol(m))}
      face={g.s.met.includes(m.who) ? m.who : null}
      icon={Flag}
      label={m.job || m.date ? m.title : nameOf(m.who) + ' · ' + m.title}
      detail={
        <>
          {!m.job &&
            !m.date &&
            !g.s.done.some((k) => story.find((x) => x.id === k)?.who === m.who) &&
            background[m.who] && <span className="contactIntro">{background[m.who]}</span>}
          {!m.date && <span className="why">{why[m.id] || m.pitch}</span>}
          {P[m.from].name +
            ' · ' +
            (m.date ? 'Outing' : cash(g.payout(m))) +
            (m.auto ? ' · Basanti' : m.loan ? ' · Nitro' : '')}
        </>
      }
      end={at ? 'Start' : meters(gap(P[m.from], g.p))}
      active={at}
      onClick={() => g.start(m)}
    />
  )
}
function makeJob(id) {
  return gig(
    id,
    Math.min(5, Math.floor(g.lvl / 2)),
    ['tea', 'beach', 'club', 'home', 'radio', 'mall', 'jetty', 'gym'][g.s.gigs % 8],
  )
}
function Crew({ id }) {
  const s = g.s,
    who = people[id],
    n = s.dates[id] || 0,
    rep = s.rep,
    xp = s.xp[id] || 0
  const stage = outings[id][n],
    enough = who[4] <= rep && !affinity(s, id),
    look = s.styles[id] || {}
  const perks = {
    gauri: 'Steadier hands when aiming',
    roxy: 'Quicker nitro recharge',
    meher: '200 extra points on story missions',
    kiara: 'Two seconds faster police escape',
    tanya: '12% more pay on jobs',
    ananya: 'Lower Reel Shoot target',
  }
  const unlock = ['A first invitation', 'Joined the crew', 'Trusted friend', 'Close friend'][n]
  return (
    <>
      <div className="profile">
        <Badge id={id} />
        <div>
          <small>
            {who[2]} / {who[1]}
          </small>
          <h3>{name(id)}</h3>
          <p>
            {s.partner === id ? 'Partner' : unlock} · Trust {xp}
          </p>
          <div className="xp">
            <i style={{ width: xp + '%' }} />
          </div>
        </div>
      </div>
      <p className="lead">“{who[5]}”</p>
      <p className="howHere">
        Confidence {confidence(s, id)} / 100 ·{' '}
        {styleResult(s, id) || 'Your first outing ends with a choice between trust and a public opportunity.'}
      </p>
      {n > 0 && (
        <p className="muted">
          {[
            look.hair && 'New hairstyle',
            look.ink && 'Tattoo',
            look.pierce && 'Piercing',
            look.kit || (look.outfit && 'New wardrobe'),
          ]
            .filter(Boolean)
            .join(' · ') || 'Original look'}
        </p>
      )}
      <p className="muted">
        {n === 3 ? 'Crew benefit' : 'After three outings'} · {perks[id]}
      </p>
      {enough ? (
        stage ? (
          <>
            <p>{stage[2]}</p>
            <MissionRow m={date(id, n)} />
          </>
        ) : s.partner === id ? (
          <p>You chose each other. Your ending together is in the log.</p>
        ) : (
          <Row
            icon={Heart}
            label={'Ask ' + nameOf(id) + ' to be your partner'}
            detail={
              s.partner
                ? 'You are already committed to ' + nameOf(s.partner)
                : xp < 80
                  ? 'Build 80 trust together. Shop together or help with a story mission.'
                  : 'Choosing one partner changes Veer’s ending.'
            }
            disabled={!!s.partner || !!g.task || xp < 80}
            onClick={() => {
              s.partner = id
              g.save()
              g.say(id, yes[id], null, 'Together')
            }}
          />
        )
      ) : (
        <Row
          icon={Lock}
          label={affinity(s, id) || 'Earn ' + who[4] + ' reputation'}
          detail={'Current reputation   ' + rep + ' · Help people and complete jobs.'}
          disabled
        />
      )}
      {n > 0 && (
        <>
          <Row
            icon={Camera}
            label={(s.album?.[id] ? 'Photo album · ' : 'Photo invitation · ') + portraits[id].title}
            detail={s.album?.[id] ? 'See your saved print and compare today’s look.' : portraits[id].brief}
            disabled={!!g.task || !!g.heat || g.practice}
            onClick={() => portrait(id)}
          />
          <details>
            <summary>Shared memories · {n}</summary>
            {memories[id].slice(0, n).map((line, i) => (
              <p key={i}>
                <b>{outings[id][i][1]}</b> · {line}
              </p>
            ))}
          </details>
          <h3 className="minor">Meet in town</h3>
          <p className="muted">
            Visit a shop together after an outing. Each piece unlocks a different activity.
          </p>
          {['mall', 'salon', 'ink', 'beach', 'rang', 'club', 'gym'].map((k) => (
            <Row
              key={k}
              icon={ShoppingBag}
              label={P[k].name}
              detail={P[k].kind}
              disabled={!!g.task || !!g.heat}
              onClick={() => g.invite(id, P[k])}
            />
          ))}
          <p className="muted">
            {Object.keys(look).length
              ? 'Personal style · ' +
                Object.entries(look)
                  .filter(([, v]) => v)
                  .map(([k, v]) => (k === 'kit' ? v : k))
                  .join(' · ')
              : 'First fitting available'}
          </p>
        </>
      )}
    </>
  )
}
function Phone() {
  const [tab, set] = useState('Driver'),
    [id, person] = useState(null),
    s = g.s
  return (
    <Sheet
      cls="handset"
      title={id ? nameOf(id) : 'Veer’s phone'}
      kicker={'Day ' + s.day + '   /   ' + clock(s.hour) + '   /   Rep ' + s.rep + '   /   ' + cash(s.cash)}
      back={() => (id ? person(null) : g.back())}
    >
      <div className="tabs">
        {['Driver', 'Jobs', 'Crew', 'Log'].map((t) => (
          <button
            className={!id && tab === t ? 'active' : ''}
            key={t}
            onClick={() => {
              person(null)
              set(t)
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {id ? (
        <Crew id={id} />
      ) : tab === 'Driver' ? (
        <>
          {g.task ? (
            <>
              <Row
                icon={Flag}
                label={g.task.title}
                detail={g.step.t}
                end="Track"
                active
                onClick={() => g.navigate(null)}
              />
              <p className="muted">{why[g.task.id] || g.task.pitch}</p>
              <Row
                icon={RotateCcw}
                label="Retry last checkpoint"
                detail={'Leg ' + (g.index + 1) + ' of ' + g.task.steps.length}
                onClick={() => g.retry()}
              />
              <Row icon={RotateCcw} label="Restart from the beginning" onClick={() => g.quitRun(true)} />
              <Row icon={X} label="Abandon this run" onClick={() => g.quitRun(false)} />
            </>
          ) : (
            <>
              <p className="muted">
                {g.available.length
                  ? 'Tap a gold letter on the map to follow a story.'
                  : 'Check the map for work, friends and properties.'}
              </p>
            </>
          )}
          <Row
            icon={Map}
            label="City map"
            detail="Places, businesses, homes and shops"
            onClick={() => g.show('map')}
          />
          {g.condition < 100 && !g.field && !g.heat && (
            <>
              <Row
                icon={CarFront}
                label="Roxy’s garage"
                detail="Route to the workshop · ₹4–6 per condition point"
                end="GPS"
                disabled={!!g.timer}
                onClick={() => g.navigate(P.garage)}
              />
              <Row
                icon={CarFront}
                label="Roadside repair"
                detail={'Restore ' + (100 - g.condition) + '% · 15 minutes'}
                disabled={s.cash < (100 - g.condition) * 8}
                end={cash((100 - g.condition) * 8)}
                onClick={() => g.repair()}
              />
            </>
          )}
          <Row
            icon={CarFront}
            label={'Call ' + vehicleNames[g.borrowed ? s.car : g.car.id]}
            detail={
              g.heat || g.task?.race || g.step?.stunts
                ? 'Unavailable during chases, stunts and races'
                : 'Bring your vehicle to the nearest road.'
            }
            disabled={!!(g.heat || g.task?.race || g.step?.stunts)}
            onClick={() => g.call()}
          />
          {!g.task && (
            <Row
              icon={Home}
              label="Nearest owned home"
              detail="Sleep six hours and make a manual save."
              onClick={() =>
                g.navigate(
                  all
                    .filter((p) => p.kind === 'Home' && s.owned.includes(p.id))
                    .sort((a, b) => gap(g.p, a) - gap(g.p, b))[0],
                )
              }
            />
          )}
        </>
      ) : tab === 'Jobs' ? (
        <>
          {g.task && <p className="lead">Finish or abandon the active run to take a job.</p>}
          {jobs.map(([id, t, p, from, pay]) => (
            <Row
              key={id}
              icon={BriefcaseBusiness}
              label={t}
              detail={P[from].name + ' · ' + p}
              end={cash(g.payout({ job: true, pay }))}
              disabled={!!g.task}
              onClick={() => g.start(makeJob(id))}
            />
          ))}
        </>
      ) : tab === 'Crew' ? (
        !s.met.length ? (
          <p className="lead">Meet your contacts in the city first. Follow the gold letters on the map.</p>
        ) : (
          contacts
            .filter((k) => s.met.includes(k))
            .map((k) => (
              <Row
                key={k}
                face={k}
                label={name(k)}
                detail={people[k][2] + ' · ' + (s.dates[k] || 0) + '/3 outings'}
                end={
                  s.rep < people[k][4]
                    ? people[k][4] + ' REP'
                    : s.partner === k
                      ? 'Partner'
                      : 'Trust ' + (s.xp[k] || 0)
                }
                onClick={() => person(k)}
              />
            ))
        )
      ) : (
        <>
          <Plan open />
          <div className="stats">
            {[
              ['Story', s.done.length + ' / ' + story.length],
              ['Jobs', s.gigs],
              ['Driven', meters(s.distance)],
              ['Best', points(bestScore())],
              ['Real estate', s.owned.length],
              ['Income', cash(s.earnings)],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <h3>{v}</h3>
              </div>
            ))}
          </div>
          {s.done.includes('end') && <p className="lead">{epilogue()}</p>}
          {s.done
            .slice()
            .reverse()
            .map((k) => {
              const m = story.find((m) => m.id === k)
              return (
                <details key={k}>
                  <summary>{m.title}</summary>
                  <p>{m.closing}</p>
                  {aftermath(m, s) && (
                    <button
                      className="secondary"
                      onClick={() => g.conversation(aftermath(m, s), () => g.show('phone'))}
                    >
                      Replay conversation
                    </button>
                  )}
                </details>
              )
            })}
        </>
      )}
    </Sheet>
  )
}
function Outfit() {
  const s = g.s,
    needed = g.step?.buy && g.here && !g.pin
  return (
    <>
      <p className="lead">
        Meher checks the fit.{' '}
        {needed
          ? 'Try the white shirt while I unpick the ticket from the cuff.'
          : 'Your purchases stay in your wardrobe.'}
      </p>
      {Object.entries({
        clean: ['White cotton shirt', 400],
        worn: ['Sea green shirt', 0],
        leather: ['Biker jacket', 1100],
        suit: ['Midnight suit', 2400],
        ivory: ['Ivory dinner jacket', 4200],
      }).map(([id, [label, price]]) => {
        const have = s.closet.includes(id),
          loan = needed && id === 'clean' && !have && s.cash < price
        return (
          <Row
            key={id}
            active={s.outfit === id}
            icon={ShoppingBag}
            label={label}
            disabled={!!needed && id !== 'clean'}
            detail={
              loan
                ? 'Meher offers you a sample in exchange for a lift.'
                : needed && id === 'clean'
                  ? 'Mission item'
                  : have
                    ? 'Owned'
                    : 'Rangrez collection'
            }
            end={loan ? 'Accept' : have ? (s.outfit === id ? 'Wearing' : 'Equip') : cash(price)}
            onClick={() =>
              g.shop(label, have || loan ? 0 : price, () => {
                if (!have) s.closet.push(id)
                s.outfit = id
                if (needed) g.advance()
              })
            }
          />
        )
      })}
    </>
  )
}
function Studio({ k, id }) {
  const s = g.s,
    look = (s.styles[id] ??= {}),
    xp = s.xp[id] || 0,
    n = s.dates[id] || 0
  const items = merchandise[k] || []
  return (
    <>
      <h3 className="minor">With {nameOf(id)}</h3>
      <p className="muted">
        Trust {xp} · {n} outings. {nameOf(id)} decides when to try a new look.
      </p>
      {items.map(([title, key, v, price, need, text]) => {
        const token = id + '-' + key + '-' + v,
          owned = s.gear.includes(token)
        return (
          <Row
            key={token}
            icon={n >= need ? ShoppingBag : Lock}
            label={title}
            disabled={n < need}
            detail={
              n < need
                ? 'Unlock after ' + need + ' outings'
                : look[key] === v
                  ? 'Current look'
                  : owned
                    ? 'Owned'
                    : 'Available here'
            }
            end={owned ? 'Wear' : cash(price)}
            onClick={() =>
              g.shop(title, owned ? 0 : price, () => {
                if (!owned) {
                  s.gear.push(token)
                  s.xp[id] = Math.min(100, xp + 5)
                }
                if (key === 'outfit') delete look.kit
                look[key] = v
                g.say(id, text, null, P[k].name)
              })
            }
          />
        )
      })}
    </>
  )
}
function Venue() {
  const a = g.near || closest(g.p),
    k = a.id,
    s = g.s,
    asset = venues[k],
    own = s.owned.includes(k),
    house = a.kind === 'Home'
  const runs = g.available.filter((m) => m.from === k)
  const person = contacts.find((id) => g.s.met.includes(id) && people[id][3] === k)
  const crew = g.companion,
    free = !g.task && !g.multi && !g.heat
  const style = crew && s.styles[crew],
    activity = {
      gym: ['sports', 'Pad session', 'Box'],
      club: ['evening', 'Dance together', 'Beat'],
      beach: ['swim', 'Swim together', 'Swim'],
    }[k]
  return (
    <Sheet title={a.name} kicker={district(a) + '   /   ' + cash(s.cash) + '    /    ' + a.kind}>
      {(guide[k] || house) && <p className="howHere">{guide[k] || guide.home}</p>}
      {!free && (
        <p className="lead">
          Finish the active run and clear your wanted level before starting another activity.
        </p>
      )}
      {photoAt(g, crew) && (
        <Row
          icon={Camera}
          label={'Take portrait · ' + nameOf(crew)}
          detail={portraits[crew].brief}
          onClick={() => portrait(crew, true)}
        />
      )}
      {free && runs.map((m) => <MissionRow key={m.id} m={m} />)}
      {free &&
        jobs
          .filter((j) => j[3] === k)
          .map(([id, t, p, , pay]) => (
            <Row
              key={id}
              icon={BriefcaseBusiness}
              label={t}
              detail={p}
              end={cash(g.payout({ job: true, pay }))}
              onClick={() => g.start(makeJob(id))}
            />
          ))}
      {k === 'room' && !s.done.includes('encore') && (
        <p className="lead">The sound desk opens for investment after The woman on the bill.</p>
      )}
      {asset && !own && free && (k !== 'room' || s.done.includes('encore')) && (
        <Row
          icon={Home}
          label={'Buy ' + asset[0]}
          end={cash(asset[1])}
          detail={
            house ? 'Unlock sleep and a manual save point.' : 'Earn ' + cash(asset[2]) + ' every midnight.'
          }
          onClick={() => g.shop('Purchased ' + asset[0], asset[1], () => s.owned.push(k))}
        />
      )}
      {asset && own && !house && <p className="lead">You earn {cash(asset[2])} here each midnight.</p>}
      {house && own && free && (
        <>
          <p className="lead">
            Rest six hours for full health and 20 vehicle condition. Choose a manual slot. The autosave is
            separate. Story missions stay open.
          </p>
          {['1', '2', '3'].map((n) => (
            <Row
              key={n}
              icon={Save}
              label={'Sleep & save · Slot ' + n}
              detail={load(n) ? 'Replace Day ' + load(n).s.day + ' · ' + load(n).label : 'Empty'}
              end="+6 hours"
              onClick={() => g.sleep(n)}
            />
          ))}
        </>
      )}
      {k === 'rang' && free && <Outfit />}
      {k === 'garage' && !g.heat && !g.multi && (
        <>
          <h3 className="minor">Workshop</h3>
          <Row
            icon={CarFront}
            label={'Repair ' + vehicleNames[g.car.id]}
            detail={'Condition ' + g.condition + '% · Full service'}
            disabled={g.condition >= 100}
            end={cash((100 - g.condition) * g.repairRate)}
            onClick={() =>
              g.shop('Repairs complete', (100 - g.condition) * g.repairRate, () => {
                s.condition[g.car.id] = 100
              })
            }
          />
          {free && (
            <>
              {' '}
              {['engine', 'tires', 'nitro'].map((v, i) => (
                <Row
                  key={v}
                  icon={CarFront}
                  label={['Engine tune', 'Sports tyres', 'Basanti nitro'][i]}
                  detail={
                    ['Acceleration and top speed', 'Tighter cornering', 'Complete Pressure test to install'][
                      i
                    ]
                  }
                  end={s.gear.includes(v) ? 'Installed' : i === 2 ? 'Story' : cash(i ? 1200 : 2200)}
                  disabled={s.gear.includes(v) || i === 2}
                  onClick={() =>
                    g.shop('Upgrade fitted', i ? 1200 : 2200, () => {
                      s.gear.push(v)
                      g.carAt(a, s.car, g.target)
                    })
                  }
                />
              ))}
              <h3 className="minor">Your garage</h3>
              {Object.entries(vehicleNames)
                .slice(0, 5)
                .map(([v, label], i) => {
                  const have = s.cars.includes(v),
                    cost = [0, 0, 3500, 16800, 7200][i]
                  return (
                    <Row
                      key={v}
                      icon={CarFront}
                      label={label}
                      detail={
                        i === 1 && !have ? 'Win Borrowed thunder to unlock' : have ? 'Owned' : 'Buy vehicle'
                      }
                      disabled={!have && !cost}
                      end={have ? (s.car === v ? 'Active' : 'Drive') : cost ? cash(cost) : 'Story'}
                      onClick={() =>
                        g.shop(label, have ? 0 : cost, () => {
                          if (!have) s.cars.push(v)
                          s.car = v
                          g.carAt(a, v, g.target)
                        })
                      }
                    />
                  )
                })}
            </>
          )}
        </>
      )}
      {free && k === 'salon' && !s.gear.includes('fade') && (
        <Row
          label="Veer · Fade"
          end="₹200"
          onClick={() => g.shop('Fresh cut', 200, () => s.gear.push('fade'))}
        />
      )}
      {free && k === 'ink' && !s.gear.includes('ink') && (
        <Row
          label="Veer · Forearm tattoo"
          end="₹600"
          onClick={() => g.shop('New ink', 600, () => s.gear.push('ink'))}
        />
      )}
      {free && crew && ['mall', 'salon', 'ink', 'beach', 'rang'].includes(k) && <Studio k={k} id={crew} />}
      {free && crew && activity && (
        <Row
          icon={Heart}
          label={activity[1] + ' with ' + nameOf(crew)}
          detail={
            confidence(s, crew) < (k === 'club' ? 45 : 30)
              ? 'Build confidence on another outing together.'
              : style?.kit === activity[0]
                ? 'Ready'
                : 'Pick up a ' +
                  activity[0] +
                  ' outfit at ' +
                  (k === 'beach' ? 'the beach shop.' : 'the mall.')
          }
          disabled={style?.kit !== activity[0] || confidence(s, crew) < (k === 'club' ? 45 : 30)}
          onClick={() =>
            g.start({
              id: 'visit',
              title: activity[1],
              from: k,
              who: crew,
              job: true,
              pay: 0,
              pitch: inviteLine,
              steps: [{ p: k, t: activity[1], test: activity[2], n: 5 }],
              closing: 'Same time next week?',
            })
          }
        />
      )}
      {free && k === 'room' && s.done.includes('encore') && (
        <>
          <Row
            face="sunita"
            label="Backstage with Sunita"
            detail="Talk after the show"
            onClick={() => {
              const i = s.clubVisit || 0
              s.clubVisit = (i + 1) % sunitaLines.length
              g.save()
              g.say('sunita', sunitaLines[i], null, 'Monsoon Room · After hours')
            }}
          />
          <Row
            icon={CarFront}
            label="Last ride home"
            detail="Ferry the night shift from the cabaret to the terminus and the station."
            end={cash(g.payout({ job: true, pay: 1400 }))}
            onClick={() => g.start(lastRide)}
          />
        </>
      )}
      {free && person && (
        <Row
          face={person}
          label={'Call ' + nameOf(person)}
          detail={people[person][2]}
          onClick={() => g.say(person, people[person][5], () => g.show('phone'), 'Crew')}
        />
      )}
      {free && (
        <Row
          icon={Smartphone}
          label="Choose a mission or job"
          detail="Follow a gold letter on the map."
          onClick={() => g.show('map')}
        />
      )}
      {free && crew && (
        <Row
          icon={Footprints}
          label={'Say goodbye to ' + nameOf(crew)}
          onClick={() => {
            g.companion = g.guest = null
            g.show('play')
            g.save()
          }}
        />
      )}
      {g.task && (
        <Row icon={Flag} label="Return to the mission" detail={g.step.t} onClick={() => g.navigate(null)} />
      )}
    </Sheet>
  )
}
function epilogue() {
  return (
    ending(g.s) +
    ' ' +
    (g.s.partner
      ? together[g.s.partner] + ' ' + styleResult(g.s, g.s.partner)
      : 'Veer takes the empty seat beside his driver for once.')
  )
}
function PlaytestNotes() {
  const [note, setNote] = useState('')
  const [feedback, status] = useState('')
  const output = useRef(null)
  const point = g.p
  const title = g.task?.title || g.multi?.mode || 'Free roam'
  const details = [
    'Mumbai Overdrive 0.5.1 · ' + title + (g.task ? ' · ' + (g.index + 1) + '/' + g.task.steps.length : ''),
    g.field?.at.name || g.step?.t || g.pin?.name,
    district(point) +
      ' · ' +
      (g.road?.e?.name || closest(point).name) +
      ' · X ' +
      point.x.toFixed(1) +
      ' Z ' +
      point.z.toFixed(1),
    'Day ' +
      g.s.day +
      ' · ' +
      clock(g.s.hour) +
      ' · ' +
      (g.inCar ? vehicleNames[g.car.id] : 'On foot') +
      ' · HP ' +
      Math.ceil(g.s.hp) +
      ' · Vehicle ' +
      Math.round(g.condition) +
      '%',
    g.view +
      ' / ' +
      settings.quality +
      ' · ' +
      innerWidth +
      ' × ' +
      innerHeight +
      ' · ' +
      (g.touched ? 'Touch' : 'Keyboard') +
      (g.fps ? ' · ~' + g.fps + ' fps' : ''),
    note.trim(),
  ]
    .filter(Boolean)
    .join('\n')
  async function copy() {
    try {
      await navigator.clipboard.writeText(details)
      status('Copied. Paste it with your review.')
    } catch {
      output.current.focus()
      output.current.select()
      status('Copy the selected text to share it.')
    }
  }
  return (
    <Sheet title="Playtest notes" kicker="Mumbai Overdrive 0.5.1" back={() => g.show('pause')}>
      <p className="lead">Capture the spot where you found a problem. Nothing is sent automatically.</p>
      <label className="reviewNote">
        What happened?
        <textarea
          value={note}
          rows={3}
          placeholder="What did you try and what did you see?"
          onChange={(e) => {
            status('')
            setNote(e.target.value)
          }}
          onKeyDown={(e) => e.stopPropagation()}
        />
      </label>
      <textarea
        className="reviewSummary"
        aria-label="Playtest details"
        ref={output}
        value={details}
        rows={7}
        readOnly
        onKeyDown={(e) => e.stopPropagation()}
      />
      <button className="primary" onClick={copy}>
        <ClipboardCopy />
        Copy details
      </button>
      <p role="status" className="lead">
        {feedback}
      </p>
    </Sheet>
  )
}
function Rewards({ result }) {
  const [fraction, set] = useState(0)
  const { pts, earned, gain } = result
  useEffect(() => {
    let raf
    const then = performance.now()
    function animate(at) {
      const t = clamp((at - then) / 1100, 0, 1)
      set(1 - (1 - t) ** 3)
      if (t < 1) raf = requestAnimationFrame(animate)
    }
    raf = requestAnimationFrame(animate)
    const stinger = new Audio(fanfare)
    stinger.volume = Math.min(1, settings.volume * 0.78)
    if (settings.music && settings.volume > 0) stinger.play().catch(() => sound.win())
    else sound.cash()
    return () => {
      stinger.pause()
      cancelAnimationFrame(raf)
    }
  }, [result])
  return (
    <div className="rewards">
      <b>+{points(Math.round(pts * fraction))} pts</b>
      <b>+{cash(Math.round(earned * fraction))}</b>
      <b>
        {gain >= 0 ? '+' : ''}
        {gain} rep
      </b>
    </div>
  )
}
function Panels() {
  const a = g.panel,
    t = g.task,
    d = g.dialog
  if (a === 'portrait') return <Portrait />
  if (a === 'lookout') return <CityView />
  if (a === 'conference')
    return (
      <Sheet kicker="Hotel Samudra · Day 30" title="Enter the ballroom?" back={() => g.show('play')}>
        <p>
          {g.s.day <= 30
            ? 'The city clock will advance to the evening of day 30.'
            : 'The conference is waiting for you.'}{' '}
          This closes the transport bid. You can stay in the city and come back later.
        </p>
        <Plan open />
        <button className="primary" onClick={() => g.confirmInvitation()}>
          Go to the conference
        </button>
        <button className="secondary" onClick={() => g.show('play')}>
          Stay in the city
        </button>
      </Sheet>
    )
  if (a === 'review') return <PlaytestNotes />
  if (a === 'phone') return <Phone />
  if (a === 'map') return <BigMap />
  if (a === 'venue') return <Venue />
  if (a === 'shop')
    return (
      <Sheet title="Rangrez" kicker={'Wardrobe   /   ' + cash(g.s.cash)}>
        <Outfit />
      </Sheet>
    )
  if (a === 'dialog')
    return (
      <div
        className="dialogue film"
        onKeyDown={(e) => {
          if (e.target.tagName === 'BUTTON' && e.key === 'Enter') e.stopPropagation()
        }}
      >
        <div className="location">{d.caption}</div>
        <button
          className="autoFilm"
          onClick={() => {
            g.hold = !g.hold
            g.notify()
          }}
        >
          {g.hold ? 'Resume auto' : 'Pause auto'}
        </button>
        <button
          className="skip"
          onClick={(e) => {
            e.stopPropagation()
            g.skipScene()
          }}
        >
          Skip scene
        </button>
        <div className="speak" key={d.sequence}>
          <div>
            <small>{d.sequence ? d.sequence + ' / ' + d.count : ''}</small>
            <h3>{name(d.who)}</h3>
            <span className="speakerRole">{people[d.who]?.[2]}</span>
            <p>{d.text}</p>
            {captionsOnly(d) && <span className="speechNote">Device voice unavailable</span>}
          </div>
          <button
            className="replayVoice"
            onClick={(e) => {
              e.stopPropagation()
              g.readSince = performance.now()
              g.endedAt = 0
              voice(d, settings)
            }}
          >
            Replay
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              g.next()
            }}
          >
            {d.remaining ? 'Next' : 'Continue'} <kbd>E</kbd>
          </button>
        </div>
      </div>
    )
  if (a === 'decision')
    return (
      <Sheet title="Your call" kicker={t.title} back={null}>
        <p className="lead">{g.step.t}</p>
        {g.step.choices.map(([choice], i) => (
          <button key={i} className={i ? 'secondary' : 'primary'} onClick={() => g.choose(i)}>
            {choice}
          </button>
        ))}
      </Sheet>
    )
  if (a === 'result') {
    const { t, pts, earned } = g.result
    return (
      <Sheet
        title={t.title}
        kicker={
          t.final
            ? 'Story complete'
            : t.date
              ? 'Outing complete'
              : t.id === 'visit'
                ? 'Activity complete'
                : t.job
                  ? 'Job complete'
                  : 'Mission complete'
        }
      >
        <div className="summary">
          <Badge id={t.who} />
          <div>
            <small>{name(t.who)}</small>
            <p>{t.closing}</p>
          </div>
        </div>
        {t.final && <p className="lead">{epilogue()}</p>}
        <Rewards result={g.result} />
        {t.date === 1 && (
          <p className="howHere">
            Photo invitation from {nameOf(t.who)} · Visit Phone → Crew to choose a portrait for the fleet or a
            private print.
          </p>
        )}
        {t.date && styleResult(g.s, t.who) && (
          <p className="howHere">
            {styleResult(g.s, t.who)} · Trust {g.s.xp[t.who]} · Confidence {confidence(g.s, t.who)}
          </p>
        )}
        {t.id === 'invitation' && Object.keys(g.s.album || {}).length > 0 && (
          <p className="howHere">
            {Object.values(g.s.album)
              .map((q) =>
                q.choice === 'public'
                  ? nameOf(q.id) + '’s poster hangs beside the hotel rank.'
                  : nameOf(q.id) + '’s print is tucked inside your fare book.',
              )
              .join(' ')}
          </p>
        )}
        {t.id === 'invitation' && (
          <p className="howHere">
            {bill(g.s)} {g.s.fleetDay ? '₹15,000 deposit returned. +30% on jobs.' : ''}
          </p>
        )}
        {!t.job && !t.date && !t.final && t.id !== 'invitation' && (
          <p className="caseNote">
            <b>Veer’s next move · Day {g.s.day}</b>
            {recap(g.s)}
          </p>
        )}
        {t.night && <p className="muted">Includes the 25% night shift bonus.</p>}
        {g.result.bonus > 0 && (
          <p>
            Includes {g.result.bonus} bonus points for {g.result.safe ? 'passenger safety, ' : ''}route length
            and reputation.
          </p>
        )}
        <p role="status" className="saveResult">
          {g.saveLabel
            ? '✓ ' + g.saveLabel + ' · ' + clock(g.s.hour)
            : 'Save unavailable · Check browser storage'}
        </p>
        {t.look && t.look !== 'sunita' && (
          <p>{nameOf(t.look)} has a new style. Check in through Crew to continue her story.</p>
        )}
        {unlocks[t.id] && <p className="howHere">{unlocks[t.id]}</p>}
        {t.id === 'rain' && (
          <p className="muted">
            Points raise your level and pay. Rep unlocks people and missions. Protect passengers to earn more.
            Injuring a pedestrian costs up to 3 rep.
          </p>
        )}
        <button className="primary" onClick={() => g.show('map')}>
          <Map />
          {g.available.length ? 'Choose next mission' : 'Explore Mumbai'}
        </button>
        <button className="secondary" onClick={() => g.show('play')}>
          Free roam
        </button>
      </Sheet>
    )
  }
  if (a === 'fail')
    return (
      <Sheet title="Run failed" kicker={t.title} back={null}>
        <p className="lead">{g.reason}</p>
        {g.condition === 0 && g.s.hp > 0 && (
          <button className="primary" onClick={() => g.repair()}>
            Roadside patch · free · continue here
          </button>
        )}
        <button className="primary" onClick={() => g.retry()}>
          Retry checkpoint {(g.retryPoint?.index ?? 0) + 1} / {t.steps.length}
        </button>
        <button className="secondary" onClick={() => g.quitRun(true)}>
          Restart from {P[t.from].name}
        </button>
        <button className="secondary" onClick={() => g.quitRun(false)}>
          Abandon run
        </button>
      </Sheet>
    )
  if (a === 'guide' || a === 'settings')
    return (
      <Sheet title={a === 'settings' ? 'Settings' : 'How to play'} back={() => g.show('pause')}>
        {a === 'guide' ? <Controls /> : <Preferences />}
      </Sheet>
    )
  return (
    <Sheet
      title={g.multi ? g.multi.mode : g.practice ? 'Practice' : 'Paused'}
      kicker={district(g.p) + '   /   ' + clock(g.s.hour) + '   /   ' + g.view}
    >
      <Row icon={Play} active label="Resume" onClick={() => g.show('play')} />
      {!g.multi && !g.practice && <Plan />}
      {!g.multi && g.inCar && !g.board && (
        <Row
          icon={CarFront}
          label="Return to road"
          detail="Stop first to move out of a tight corner."
          disabled={g.car.speed > 3}
          onClick={() => {
            g.unstick()
            g.show('play')
          }}
        />
      )}
      {!g.multi && (
        <>
          <Row icon={Smartphone} label="Phone" onClick={() => g.show('phone')} />
          <Row icon={Map} label="City map" onClick={() => g.show('map')} />
        </>
      )}
      {t && <Row icon={RotateCcw} label="Restart mission" detail={t.title} onClick={() => g.quitRun(true)} />}
      {!g.multi && !t && (
        <Row
          icon={Home}
          label="Track a safehouse"
          detail="Manual saves require sleeping at home."
          onClick={() =>
            g.navigate(
              g.s.owned
                .filter((i) => P[i]?.kind === 'Home')
                .map((i) => P[i])
                .sort((a, b) => gap(g.p, a) - gap(g.p, b))[0],
            )
          }
        />
      )}
      <Row
        icon={ClipboardCopy}
        label="Playtest notes"
        detail="Copy your location, objective and display settings."
        onClick={() => g.show('review')}
      />
      <Row icon={Settings} label="Settings" onClick={() => g.show('settings')} />
      <Row icon={Gamepad2} label="How to play" onClick={() => g.show('guide')} />
      <Row
        icon={LogOut}
        label={g.multi ? 'Leave room' : 'Main menu'}
        detail={
          g.multi
            ? 'Disconnect from your crew.'
            : g.practice
              ? 'Practice leaves story saves untouched.'
              : 'Progress autosaves on this device.'
        }
        onClick={leave}
      />
    </Sheet>
  )
}
