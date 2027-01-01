import Peer from 'peerjs'
import { Car } from '../game/cars'
import { places, race, shift, dir, route, gap } from './world'
import { wrapAngle } from '../game/util'
import { fresh } from './engine'
export const modes = ['City nights', 'Last local', 'Coast Run']
export const rescue = ['tea', 'home', 'garage', 'beach', 'mall', 'dadar', 'drive', 'jetty']
export const calls = ['Meet here', 'On my way', 'Wait for me', 'Good run']
const makeId = (n = 6) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v % 32]).join(
    '',
  )
const clean = (s) =>
  String(s || 'Driver')
    .replace(/[^a-zA-Z 0-9_.-]/g, '')
    .slice(0, 16) || 'Driver'
const tint = ['#feac25', '#54dcc7', '#fa545f', '#577cfe', '#d479ef', '#dce960', '#e9e3ee', '#6ab6e2']
const valid = (a) =>
  a &&
  typeof a.id === 'string' &&
  /^[A-Z0-9]{10}$/.test(a.id) &&
  Number.isFinite(a.x) &&
  Number.isFinite(a.z) &&
  Math.abs(a.x) < 1600 &&
  Math.abs(a.z) < 3200 &&
  Number.isFinite(a.h) &&
  Number.isInteger(a.idx) &&
  a.idx >= 1 &&
  a.idx <= race.length &&
  Number.isFinite(a.finish) &&
  a.finish >= 0
// Host owns the roster, countdown, grid and leaderboard. Positions are interpolated
// locally. Duplicate tab and WebRTC packets share IDs and cannot double-register.
export class Convoy {
  constructor(g, nickname, code, mode = 'Coast Run') {
    this.mode = modes.includes(mode) ? mode : modes[2]
    this.stops = []
    this.ping = null
    this.result = ''
    this.total = 0
    this.g = g
    this.id = makeId(10)
    this.code = code || makeId()
    this.host = !code
    this.nickname = clean(nickname)
    this.prefix = 'mumbai-od-713-v2-' + this.code
    this.connections = new Map()
    this.cars = new Map()
    this.closed = false
    this.members = []
    this.status = 'Connecting…'
    this.start = 0
    this.live = false
    this.last = Date.now()
    this.localAfter = this.last + 3500
    this.msg = { id: this.id, name: this.nickname, x: 0, z: 0, h: 0, idx: 1, finish: 0 }
    if (this.host) this.members = [{ ...this.msg, time: Date.now() }]
    if ('BroadcastChannel' in window) {
      this.bc = new BroadcastChannel(this.prefix)
      this.bc.onmessage = (e) => {
        if (this.host || !this.connections.size) this.receive(e.data)
      }
    }
    this.open()
    this.interval = setInterval(() => this.pulse(), 85)
  }
  open() {
    try {
      const p = (this.peer = new Peer(this.host ? this.prefix : this.prefix + '-' + this.id, {
        debug: 0,
        secure: true,
      }))
      p.on('open', () => {
        this.status = this.host ? 'Online · Waiting for drivers' : 'Finding crew…'
        if (!this.host) this.bind(p.connect(this.prefix, { reliable: true }))
      })
      p.on('connection', (c) => {
        if (this.host && this.connections.size < 8) this.bind(c)
        else c.close()
      })
      p.on('disconnected', () => {
        if (!this.closed) this.status = 'Signalling offline · Connected drivers can continue'
      })
      p.on('error', (e) => {
        if (!this.live || this.host)
          this.status =
            e.type === 'peer-unavailable'
              ? 'Room not found. Verify the code.'
              : 'Online relay unavailable · Local tabs still work'
      })
    } catch {
      this.status = 'Online relay unavailable · Local tabs still work'
    }
  }
  bind(c) {
    c.on('open', () => {
      this.connections.set(c.peer, c)
      this.pulse()
    })
    c.on('data', (v) => this.receive(v))
    c.on('close', () => this.connections.delete(c.peer))
    c.on('error', () => this.connections.delete(c.peer))
  }
  send(v) {
    if (this.host || (!this.connections.size && Date.now() >= this.localAfter)) this.bc?.postMessage(v)
    for (const c of this.connections.values()) if (c.open && c.dataChannel?.bufferedAmount < 48000) c.send(v)
  }
  say(index, place) {
    if (!calls[index]) return
    const event = { type: 'ping', id: this.id, index, p: place?.id || null }
    if (this.host) this.acceptPing(event)
    else this.send(event)
  }
  acceptPing(v) {
    const m = this.members.find((a) => a.id === v.id)
    if (!m || !Number.isInteger(v.index) || !calls[v.index]) return
    this.ping = { name: m.name, index: v.index, p: Object.hasOwn(places, v.p) ? v.p : null, seq: Date.now() }
  }
  applyPing() {
    const e = this.ping
    if (!e || e.seq === this.seen || !calls[e.index]) return
    this.seen = e.seq
    const p = Object.hasOwn(places, e.p) ? places[e.p] : null
    this.g.msg(clean(e.name) + ' · ' + calls[e.index] + (p ? ' · ' + p.name : ''), 4)
    if (p && this.mode === 'City nights') {
      this.g.pin = p
      this.g.repath()
    }
  }
  objectives() {
    const g = this.g
    if (!g.multi || !this.start) return
    if (this.host && this.mode === 'Last local' && !this.result && Date.now() >= this.start) {
      for (const m of this.members) {
        for (const id of rescue)
          if (!this.stops.includes(id) && gap(places[id], m) < 14) {
            this.stops.push(id)
            m.saved = (m.saved || 0) + 1
            this.ping = { index: 3, p: id, name: m.name, seq: Date.now() }
          }
      }
      if (this.stops.length === rescue.length) this.result = 'All eight passengers home'
      else if (Date.now() - this.start > 420000) this.result = 'Last train departed'
    }
    this.applyPing()
    if (this.mode !== 'Last local') return
    if (this.result && !g.multi.finish) {
      g.multi.finish = Date.now() - this.start
      g.show('podium')
      return
    }
    if (!g.pin || this.stops.includes(g.pin.id)) {
      const left = rescue.filter((n) => !this.stops.includes(n)).map((n) => places[n])
      const byDistance = left.sort((a, b) => gap(g.p, a) - gap(g.p, b))
      g.pin =
        byDistance[
          Math.max(
            0,
            this.members.findIndex((m) => m.id === this.id),
          ) % Math.max(1, byDistance.length)
        ] || null
      g.repath()
    }
  }
  receive(v) {
    if (this.closed || !v) return
    const now = Date.now()
    if (this.host && v.type === 'ping') return this.acceptPing(v)
    if (this.host && v.type === 'driver' && valid(v.p)) {
      const p = v.p
      if (p.id === this.id) return
      let m = this.members.find((m) => m.id === p.id)
      if (!m) {
        if (this.members.length >= 8 || this.start) {
          this.send({ type: 'full', to: p.id })
          return
        }
        this.members.push((m = { id: p.id, name: clean(p.name) }))
      }
      if (!m.finish)
        Object.assign(m, { x: p.x, z: p.z, h: p.h, idx: p.idx, finish: p.finish, onFoot: p.onFoot === true })
      m.time = now
    } else if (this.host && v.type === 'leave')
      this.members = this.members.filter((m) => m.id !== v.id || v.id === this.id)
    else if (!this.host) {
      if (v.type === 'full' && v.to === this.id) this.status = 'This room is full or already underway.'
      if (v.type === 'end') {
        this.status = 'Host left the room'
        this.live = false
        this.g.show('lobby')
        this.close()
        return
      }
      if (
        v.type !== 'grid' ||
        !Array.isArray(v.m) ||
        !v.m.some((m) => m.id === this.id) ||
        !v.m.every(valid) ||
        !Number.isFinite(v.now) ||
        !Number.isFinite(v.start)
      )
        return
      this.members = v.m.slice(0, 8).map((m) => ({ ...m, name: clean(m.name) }))
      if (modes.includes(v.mode)) this.mode = v.mode
      this.stops = Array.isArray(v.stops) ? rescue.filter((id) => v.stops.includes(id)) : []
      this.ping = v.ping
      this.result = typeof v.result === 'string' ? v.result.slice(0, 50) : ''
      this.last = now
      this.live = true
      this.status = (this.connections.size ? 'WebRTC connected' : 'Local tab connected') + ' · Waiting for host'
      if (v.start && !this.start) {
        this.launch(v.start + now - v.now)
      }
    }
  }
  pulse() {
    const g = this.g,
      now = Date.now()
    if (this.closed) return
    if (g.multi)
      Object.assign(this.msg, {
        x: g.p.x,
        z: g.p.z,
        h: g.p.h,
        onFoot: !g.inCar,
        idx: g.multi.idx,
        finish: g.multi.finish,
      })
    if (this.host) {
      Object.assign(this.members[0], this.msg, { time: now })
      this.members = this.members.filter((m) => now - m.time < 15000 || m.finish)
      this.objectives()
      this.send({
        type: 'grid',
        m: this.members,
        start: this.start,
        now,
        mode: this.mode,
        ping: this.ping,
        stops: this.stops,
        result: this.result,
      })
    } else {
      this.objectives()
      this.send({ type: 'driver', p: this.msg })
      if (!this.live && now - this.last > 8500)
        this.status = 'No host found. Check your code or try a new room.'
      if (this.live && now - this.last > 16000) {
        this.status = 'Lost the host connection'
        this.live = false
        g.show('lobby')
        this.close()
      }
    }
  }
  launch(time = Date.now() + 4500) {
    if (this.start) return
    this.start = time
    const g = this.g
    g.reset()
    g.net = this
    g.s = fresh()
    g.s.car = 'sport'
    const i = this.members.findIndex((a) => a.id === this.id)
    const from = places.sea,
      to = places.span,
      h = dir(from, route(from, to)[1])
    g.carAt(shift(from, h, -Math.floor(i / 4) * 5, ((i % 4) - 1.5) * 3.3), 'sport', to)
    g.yaw = g.car.h = h
    g.car.color.set(tint[i])
    g.multi = { start: time, idx: 1, finish: 0, mode: this.mode, roam: this.mode !== 'Coast Run' }
    if (g.multi.roam)
      g.msg(
        this.mode === 'Last local'
          ? 'Split up and collect eight passengers. Check M for open stops.'
          : 'Open M to share a meeting spot. F to walk.',
        6,
      )
    g.repath()
    g.show('play')
  }
  render(dt) {
    if (!this.g.multi) return
    const me = this.id
    this.g.peers = this.members.flatMap((m, i) => {
      if (m.id === me || (!m.x && !m.z)) return []
      if (!this.cars.has(m.id)) this.cars.set(m.id, new Car('sport', tint[i]).put(m.x, m.z, m.h))
      const c = this.cars.get(m.id),
        t = 1 - Math.exp(-dt * 15)
      c.onFoot = m.onFoot === true
      c.vx = (m.x - c.x) * 10
      c.vz = (m.z - c.z) * 10
      c.x += (m.x - c.x) * t
      c.z += (m.z - c.z) * t
      c.h += wrapAngle(m.h - c.h) * t
      c.lights = 1
      return [c]
    })
  }
  close() {
    if (this.closed) return
    this.closed = true
    clearInterval(this.interval)
    this.send({ type: this.host ? 'end' : 'leave', id: this.id })
    this.connections.forEach((c) => c.close())
    this.bc?.close()
    this.peer?.destroy()
  }
}
