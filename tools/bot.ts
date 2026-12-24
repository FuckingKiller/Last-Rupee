// Plays the whole story with the same controls a player has, faster than real time, and writes down everything odd.
import { Driver, lineOfSight } from '../src/game/ai';
import { game } from '../src/game/game';
import { input } from '../src/game/input';
import { nearestStreet, nodes, route, groundY } from '../src/game/layout';
import { useUI, ui } from '../src/game/store';
import { GLOW, LEVELS, PEOPLE, levelAt, type StarId } from '../src/game/story';
const g: any = game; const U = () => useUI.getState(); const D = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z);
export const log: string[] = []; const T0 = performance.now();
const say = (s: string) => { const l = `[d${g.save.day} ${g.save.hour.toFixed(1)}h L${g.save.level} ₹${g.save.cash} r${g.save.respect}] ${s}`; log.push(l); console.log('BOT ' + l); };
let drv: Driver | null = null, proxy: any = {}, plan = 0, goal: any = null, best = 1e9, since = 0, lastKey = '', picks = 0, busy = '', simT = 0, tStep = 0, lastMission = '', mT = 0, talkT = 0, runAway: any = null, tried: Record<string, number> = {}, shopTry = 0, waitT = 0;
export const stats: Record<string, any> = { fails: {}, tickets: [], stuck: [], missions: {}, talks: 0, lines: 0, nan: 0, frames: 0 };
const press = (a: any) => input.press(a);
const stop = () => { Object.assign(input.touch, { x: 0, y: 0, gas: 0, brake: 0, hand: false, boost: false, run: false, horn: false, block: false }); };
function drive(t: any, mode: 'stop' | 'fly' | 'ram' | 'tail', dt: number) {
  const c = g.car; Object.assign(proxy, { x: c.x, z: c.z, h: c.h, f: c.f, spec: c.spec, thr: 0, brk: 0, str: 0, hand: false, boost: false });
  if (!drv) drv = new Driver(proxy); drv.car = proxy;
  plan -= dt; if (plan <= 0 || !goal || D(goal, t) > 12) { plan = 1.2; goal = { x: t.x, z: t.z }; drv.path = route(c.x, c.z, t.x, t.z); drv.i = Math.min(1, drv.path.length - 1); }
  const d = D(c, t); const max = mode === 'fly' || mode === 'ram' ? 60 : Math.min(26, c.spec.top);
  if (mode === 'tail') { const want = d < 26 ? 2 : d < 38 ? 9 : 17; drv.follow(want, dt); }
  else if (mode === 'ram' && d < 45) drv.steer(t.x, t.z, 60, dt);
  else if (mode === 'stop' && d < 24) drv.steer(t.x, t.z, Math.max(0, Math.min(11, (d - 2.5) * 0.7)), dt);
  else if (mode === 'fly' && d < 20) drv.steer(t.x, t.z, 60, dt); else drv.follow(max, dt);
  if (d < 135 && d > 6 && Math.abs(t.z) + Math.abs(t.x) < 9e3 && (c.z > 403 || t.z > 403 || d < 40) && lineOfSight(c.x, c.z, t.x, t.z) && mode === 'stop') drv.steer(t.x, t.z, Math.max(0, Math.min(14, (d - 2.5) * 0.7)), dt);
  const i = input.touch; i.gas = proxy.thr; i.brake = proxy.brk; i.x = proxy.str; i.hand = proxy.hand; i.boost = mode !== 'stop' && mode !== 'tail' && proxy.thr > 0.9 && Math.abs(proxy.str) < 0.2;
  // progress watchdog
  if (d < best - 3 || mode === 'ram' || mode === 'tail') { best = d; since = 0; } else since += dt;
  if (since > 14) { stats.stuck.push([Math.round(c.x), Math.round(c.z), busy]); say(`STUCK car at ${c.x.toFixed(0)},${c.z.toFixed(0)} going to ${t.x.toFixed(0)},${t.z.toFixed(0)} (${busy}) d=${d.toFixed(0)} v=${c.speed.toFixed(1)}`); const s = nearestStreet(c.x, c.z); c.put(s.x, s.z, c.h); best = 1e9; since = 0; plan = 0; }
}
function walk(t: any, dt: number, near = 0.6) { const p = g.p; const d = D(p, t); const i = input.touch; if (d < near) { i.x = i.y = 0; return true; } const a = Math.atan2(t.x - p.x, t.z - p.z) - g.yaw; i.x = -Math.sin(a); i.y = Math.cos(a); i.run = d > 5; if (d < best - 0.6) { best = d; since = 0; } else since += dt; if (since > 7) { stats.stuck.push(['walk', Math.round(p.x), Math.round(p.z), busy]); say(`STUCK walking at ${p.x.toFixed(0)},${p.z.toFixed(0)} to ${t.x.toFixed(0)},${t.z.toFixed(0)} (${busy})`); const s = nearestStreet(p.x, p.z); g.stand(s.x, s.z, 0); if (D(s, t) < 14) g.stand(t.x, t.z, 0); best = 1e9; since = 0; } return false; }
const reset = (k: string) => { if (k !== lastKey) { lastKey = k; best = 1e9; since = 0; plan = 0; tStep = 0; } };
function intoCar(dt: number) { busy = 'to car'; if (!g.own || D(g.own, g.p) > 45) g.callCar(); if (!g.own) return; const c = g.own; const k = Math.cos(c.h), s = Math.sin(c.h); const side = (g.p.x - c.x) * k - (g.p.z - c.z) * s > 0 ? 1 : -1; const w = c.spec.W / 2 + 0.8; reset('car' + Math.round(c.x) + Math.round(c.z)); if (g.prompts.find((q: any) => q.act === 'vehicle' && /Drive/.test(q.text))) { stop(); press('vehicle'); return; } walk({ x: c.x + k * w * side, z: c.z - s * w * side }, dt, 0.4); }
function get(t: any, dt: number, foot = false) { if (g.car) { if (foot && D(g.car, t) < 9) { if (g.speed > 5) { input.touch.gas = 0; input.touch.brake = 1; } else press('vehicle'); } else drive(t, 'stop', dt); } else if (D(g.p, t) > 40 && g.save.cars.length) intoCar(dt); else walk(t, dt, 0.5); }
function fight(dt: number) { if (g.car) { input.touch.gas = 0; if (g.speed > 5) input.touch.brake = 1; else { stop(); press('vehicle'); } return; } const f = g.fighters.filter((q: any) => !q.out).sort((a: any, b: any) => D(a, g.p) - D(b, g.p))[0]; if (!f) return; busy = 'fight'; const d = D(f, g.p); input.touch.block = f.st === 'wind' && d < 1.8 && Math.random() < 0.8; if (d > 1.5) { best = 1e9; walk(f, dt, 1.2); } else { input.touch.x = input.touch.y = 0; press('punch'); } }
function mission(dt: number) {
  const M = g.missions; const m = M.active; const st = M.step; if (!st) return; const text = typeof st.text === 'function' ? st.text() : st.text; const key = m.id + M.i; reset(key); tStep += dt; mT += dt; busy = `${m.id}#${M.i} ${text}`;
  if (tStep > 420) { say(`TOO LONG in ${busy}`); stats.stuck.push(['long', busy]); M.quit(); return; }
  if (g.fighters.some((f: any) => !f.out) || /Get out/.test(text)) return fight(dt);
  if (/pads/.test(text)) { const n = st.to(); if (g.car) return get(n, dt, true); if (D(n, g.p) > 1.8) return void walk(n, dt, 1.5); input.touch.x = input.touch.y = 0; return press('punch'); }
  const t = st.to?.();
  if (!g.car && !st.foot) return intoCar(dt);
  if (/Get ready/.test(text)) return stop();
  if (/Stay|Stay back|noticing|losing him/i.test(text) && st.meter && /suspicion/.test(st.meter()?.label ?? '')) return drive(t, 'tail', dt);
  if (/police/i.test(text) && !t || /Lose|Shake/i.test(text)) { if (!runAway || D(runAway, g.car) < 30 || tStep % 25 < dt) runAway = [...nodes].map((n) => ({ x: n.x, z: n.z })).filter((n) => D(n, g.car) > 260)[Math.floor(Math.random() * 20)]; if (g.prompts.find((q: any) => /Hide/.test(q.text))) return press('interact'); return drive(runAway, 'fly', dt); }
  if (/Ram|Stop Rohan/.test(text) || (/losing him/.test(text))) { const e = [...g.extras].filter((x: any) => !x.car.dead).sort((a: any, b: any) => D(a.car, g.car) - D(b.car, g.car))[0]; if (e) return drive({ x: e.car.x + e.car.vx * 0.4, z: e.car.z + e.car.vz * 0.4 }, 'ram', dt); }
  if (!t) return stop();
  drive(t, /gate|NITRO/i.test(text) ? 'fly' : 'stop', dt);
}
function hubPick() { // choose what to do with somebody
  const ch = U().talk!.choices!; const by = (a: string) => ch.findIndex((c) => c.act === a); const id = g.dlg.opts.with; const r = g.save.people[id];
  if (by('yes') >= 0) return by('yes');
  for (const a of ['ep', 'gift', 'ask', 'date', 'flirt']) { const k = by(a); if (k >= 0 && !(a === 'gift' && g.save.cash < 2500) && !(a === 'flirt' && r.wink >= g.save.day)) return k; }
  const w = by('glow'); if (w >= 0 && (g.save.flags.glows ?? 0) < 8 && g.save.cash > 1500 && (tried['glow' + g.save.day + g.save.flags.glows] ?? 0) < 3) { tried['glow' + g.save.day + g.save.flags.glows] = (tried['glow' + g.save.day + g.save.flags.glows] ?? 0) + 1; return w; } return by('bye');
}
let court = 0, lastTalk = -1;
function free(dt: number) {
  if (g.fighters.some((f: any) => !f.out)) return fight(dt);
  if (g.law.stars) { busy = 'police'; if (!g.car) return intoCar(dt); if (g.prompts.find((q: any) => /Hide/.test(q.text))) return press('interact'); if (!runAway || D(runAway, g.car) < 30) runAway = { x: nodes[Math.floor(Math.random() * nodes.length)].x, z: nodes[Math.floor(Math.random() * nodes.length)].z }; return drive(runAway, 'fly', dt); }
  const L = levelAt(g.save.level); const q: any = L.goals.find((x) => !g.goalDone(x).done); if (!q) { busy = 'level up'; stop(); if (g.car && g.speed > 2) input.touch.brake = 1; return; }
  const it = g.prompts.find((x: any) => x.act === 'interact');
  const work = () => { if (!g.save.cars.length) return; const o = ['taxi', 'courier', 'fight', 'race'].filter((k) => ({ taxi: 0, courier: 0, fight: 15, race: 70 } as any)[k] <= g.save.respect && (stats.fails['gig-' + k] ?? 0) < 4); const k = o[picks++ % o.length]; stop(); g.startGig(k); };
  const court1 = () => { const id = g.star() as StarId; const n = g.npcAt(id); busy = 'see ' + id; reset(busy); if (g.save.people[id].met && it && new RegExp('Talk to ' + id, 'i').test(it.text)) { stop(); return press('interact'); } if (g.car && D(g.car, n) < 9) return get(n, dt, true); get({ x: n.x + Math.sin(n.h) * 1.2, z: n.z + Math.cos(n.h) * 1.2 }, dt, true); };
  if (q.kind === 'story') { const p = g.goalPoint(); busy = 'to ' + q.ref; reset(busy); if (it && (/^(Talk to|Walk up|Go up)/.test(it.text) && !g.armed || /^Wait/.test(it.text))) { stop(); if ((waitT += dt) > 0.6) { waitT = 0; press('interact'); } return; } return get(p, dt); }
  if (q.kind === 'outfit') { const price = q.n === 3 ? 40000 : q.n === 2 ? 7000 : 1500; if (g.save.cash < price) return work(); busy = 'shop'; reset('threads'); const p = g.goalPoint(); if (it && /Rangrez/.test(it.text)) { stop(); return press('interact'); } if (it && /Talk to Meher/.test(it.text)) { g.shop('threads'); return; } return get(p, dt); }
  if (q.kind === 'respect' || q.kind === 'cash') { if (q.kind === 'cash' && ++court % 4 === 0) { /* keep the evenings for people */ } return work(); }
  if (q.kind === 'gig') { stop(); return void g.startGig(q.ref); }
  if (q.kind === 'glow' && g.save.cash < 3000) return work();
  if (q.kind === 'trust' || q.kind === 'glow') { const id = g.star() as StarId; const r = g.save.people[id]; if (r.wink >= g.save.day && !g.nextEpisode(id)?.ok && !(q.kind === 'glow' && r.p >= 10 && (tried['glow' + g.save.day + g.save.flags.glows] ?? 0) < 3)) { if (g.save.cash < 6000) return work(); say(`next day (${id} trust ${r.p.toFixed(0)} spark ${r.s.toFixed(0)} conf ${r.conf})`); g.pass(24 - g.save.hour + 9); return; } return court1(); }
}
function screens(dt: number) {
  const u = U(); const s = u.screen; stop();
  if (s === 'talk') { if (u.talk && u.talk.key !== lastTalk) { lastTalk = u.talk.key; talkT = 0; stats.lines++; } talkT += dt; if (u.talk?.choices) { talkT = 0; stats.talks++; const ch = u.talk.choices; const hub = ch.some((c) => c.act); const k = hub && g.dlg.opts.with in PEOPLE && ch.some((c) => c.act === 'bye') ? hubPick() : hub ? 0 : (picks++ * 7) % ch.length; game.choose(Math.max(0, k)); } else if (talkT > 14) { say(`TALK STALLED: ${u.talk?.who} ${u.talk?.text}`); stats.stuck.push(['talk', u.talk?.text]); talkT = 0; game.nextBeat(); } }
  else if (s === 'receipt' || s === 'ending') { say(`LEVEL DONE: ${u.receipt?.title} ${s === 'ending' ? '=== ENDING: ' + game.endingText().slice(0, 60) : ''}`); game.nextLevel(); }
  else if (s === 'ticket') { say(`TICKET ${u.ticket?.kind} fine ${u.ticket?.fine} lost ${u.ticket?.lost} (${busy})`); stats.tickets.push(u.ticket?.kind + ':' + busy.slice(0, 40)); game.closeTicket(); }
  else if (s === 'shop') { if (u.shop?.id === 'threads') { const w = g.save.level >= 10 ? 'ivory' : g.save.cash >= 7000 && !g.save.outfits.includes('suit') ? 'suit' : 'clean'; say('buys ' + w + ' ' + game.buyOutfit(w)); game.resume(); } else if (u.shop?.id === 'glow') { const id = u.shop.who as StarId; const r = g.save.people[id]; const o = GLOW.filter((q) => q.n && !r.have.includes(q.id) && q.price <= g.save.cash).sort((a, b) => a.bold - b.bold)[0]; if (!o || shopTry++ > 2) { shopTry = 0; game.resume(); } else say(`${id} (conf ${r.conf}) ${o.name}: ${game.buyGlow(id, o)}`); if (U().screen === 'shop' && o && shopTry) game.resume(); } else game.resume(); }
  else if (s !== 'play') game.resume();
}
export async function run(o: { secs: number; stop?: number; fast?: boolean; seed?: number }) {
  if (!g.botOn) { g.botOn = true; const st = window.setTimeout.bind(window); (window as any).setTimeout = (f: any, ms = 0, ...a: any[]) => st(f, ms / 22, ...a); g.loop = () => undefined; g.renderer.render = () => undefined; g.composer = null; g.bloom = null; g.govern = () => undefined; if (o.fast) g.crowd.update = () => ({ hits: [] }); g.renderer.shadowMap.enabled = false; picks = o.seed ?? 0; }
  const end = performance.now() + o.secs * 1000; let now = g.last;
  while (performance.now() < end) {
    for (let k = 0; k < 24; k++) {
      const dt = 1 / 30; now += dt * 1000; simT += dt; stats.frames++;
      const m = g.missions.active?.id ?? ''; if (m !== lastMission) { if (lastMission) { const ok = g.save.done.includes(lastMission) || !g.missions.retry; if (!ok || U().big?.sub?.match(/easier|No pay/)) { stats.fails[lastMission] = (stats.fails[lastMission] ?? 0) + 1; say(`FAILED ${lastMission} after ${mT.toFixed(0)}s: ${U().big?.text ?? ''}`); } else { (stats.missions[lastMission] ??= []).push(Math.round(mT)); if (!lastMission.startsWith('gig')) say(`finished ${lastMission} in ${mT.toFixed(0)}s`); } } lastMission = m; mT = 0; drv = null; }
      if (!Number.isFinite(g.at.x + g.at.z + g.p.y + g.cam.position.x) && !stats.nan++) say('NaN position ' + busy);
      if (U().screen === 'play') { stop(); if (g.lock) stop(); else if (g.missions.active) mission(dt); else if (g.missions.retry && g.prompts.find((x: any) => x.text === 'Try again')) press('interact'); else free(dt); } else screens(dt);
      g.last = now - dt * 1000; g.frame(now);
      if (g.p.y < groundY(g.p.x, g.p.z) - 2 && !g.car && U().screen === 'play') say('UNDER GROUND ' + busy);
    }
    if (g.save.done.includes('roof') && U().screen === 'play') { say('THE END'); break; }
    await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  }
  return { sim: Math.round(simT / 60), real: Math.round((performance.now() - T0) / 1000), day: g.save.day, level: g.save.level, of: LEVELS.length, done: g.save.done, people: Object.fromEntries(Object.entries(g.save.people).map(([k, v]: any) => [k, [v.met, Math.round(v.p), Math.round(v.s), v.conf, v.ep, v.steady]])), stats, busy, screen: U().screen };
}
void ui;
