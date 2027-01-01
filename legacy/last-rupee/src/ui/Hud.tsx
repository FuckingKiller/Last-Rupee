import { useEffect, useRef, useState } from 'react';
import { game } from '../game/game';
import { input } from '../game/input';
import { drawMini } from '../game/map';
import { useUI, type GoalLine } from '../game/store';
import { points } from '../game/score';
import { GALA, clock, dateOf, rankOf } from '../game/story';
import { cash, mmss } from '../game/util';
import { Icon } from './icons';

function Minimap({ w, h }: { w: number; h: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr;
    c.height = h * dpr;
    const g = c.getContext('2d')!;
    let id = 0;
    let last = 0;
    const tick = (t: number) => {
      id = requestAnimationFrame(tick);
      if (t - last < 40) return;
      last = t;
      drawMini(g, w, h, game.mapView(false), game.camYaw, game.zoomOut * (w < 150 ? 0.72 : 1), dpr);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [w, h]);
  return (
    <button aria-label="Open map" onClick={() => game.open('map')} className="pointer-events-auto block overflow-hidden rounded-[10px] border-[3px] border-slip shadow-[0_6px_18px_rgb(0_0_0/.45)]">
      <canvas ref={ref} style={{ width: w, height: h }} />
    </button>
  );
}

function Meter({ v, color, className = '' }: { v: number; color: string; className?: string }) {
  return (
    <div className={`h-[8px] overflow-hidden rounded-full bg-ink/60 ${className}`}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color, transition: 'width .12s linear' }} />
    </div>
  );
}

function Goals({ goals }: { goals: GoalLine[] }) {
  const level = useUI((s) => s.level);
  const title = useUI((s) => s.levelTitle);
  const next = goals.findIndex((g) => !g.done);
  return (
    <div className="slip w-[300px] px-4 pt-3 pb-5 text-[14px] leading-[1.35]">
      <div className="flex justify-between gap-3 font-bold">
        <span>{title}</span>
        <span className="shrink-0 text-fade">Chapter {level}</span>
      </div>
      <div className="dash my-2" />
      <ul className="space-y-1.5">
        {goals.map((g, i) => (
          <li key={g.id} className={`flex justify-between gap-3 ${g.done ? 'text-fade line-through decoration-pen decoration-2' : i > next ? 'text-fade' : 'font-semibold'}`}>
            <span className={i === next ? 'hl -mx-1 px-1' : ''}>{g.text}</span>
            {g.count && <span className="shrink-0 font-bold">{g.count}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TaskSlip({ compact }: { compact: boolean }) {
  const task = useUI((s) => s.task)!;
  const low = task.time !== undefined && task.time < 10;
  return (
    <div className={`slip ${compact ? 'max-w-[min(320px,38vw)] px-3 pt-2 pb-3.5' : 'w-[300px] px-4 pt-3 pb-5'}`}>
      {!compact && (
        <>
          <div className="flex justify-between gap-3 text-[14px] font-bold">
            <span>{task.title}</span>
            {task.place && <span className="shrink-0 text-fade">{task.place}</span>}
          </div>
          <div className="dash my-2" />
        </>
      )}
      <div className="flex items-end justify-between gap-3">
        <p className={`min-w-0 leading-snug font-semibold ${compact ? 'text-[13px]' : 'text-[16px]'}`}>
          <span className="hl -mx-1 px-1">{task.text || 'Hold on'}</span>
        </p>
        {task.time !== undefined && <span className={`font-display leading-none ${compact ? 'text-[23px]' : 'text-[34px]'} ${low ? 'text-pen' : ''}`}>{mmss(task.time)}</span>}
      </div>
      {(task.count || (compact && task.place)) && (
        <p className={`mt-1 flex gap-3 font-bold ${compact ? 'text-[12px]' : 'text-[14px]'}`}>
          <span>{task.count}</span>
          {compact && <span className="font-medium text-fade">{task.place}</span>}
        </p>
      )}
      {task.meter && (
        <div className="mt-1.5">
          {!compact && <div className="mb-1 text-[13px]">{task.meter.label}</div>}
          <Meter v={task.meter.v} color={/suspicion/.test(task.meter.label) ? (task.meter.v > 0.5 ? '#d92b2b' : '#d98a1f') : task.meter.v < 0.35 ? '#d92b2b' : '#1d7a50'} className="bg-ink/15!" />
        </div>
      )}
    </div>
  );
}

/** Money, date and name: always in the top right corner. */
function Corner({ touch }: { touch: boolean }) {
  const money = useUI((s) => s.cash);
  const respect = useUI((s) => s.respect);
  const day = useUI((s) => s.day);
  const hour = useUI((s) => s.hour);
  const stars = useUI((s) => s.stars);
  const hiding = useUI((s) => s.hiding);
  const score = useUI((s) => s.score);
  const heat = useUI((s) => s.heat);
  const heatT = useUI((s) => s.heatT);
  const combo = useUI((s) => s.combo);
  const r = rankOf(respect);
  const left = GALA - day;
  return (
    <div className="flex flex-col items-end">
      <div className={`font-display leading-none tracking-wide text-mint ${touch ? 'stamp-sm text-[25px]' : 'stamp text-[42px]'}`}>{cash(money)}</div>
      <div className={`over mt-1 font-bold tabular-nums ${touch ? 'text-[12.5px]' : 'text-[16px]'}`}>
        {dateOf(day).short}, {clock(hour)}
        {touch && left >= 0 && <span className={left <= 3 ? 'text-[#ffb0a4]' : ''}> · {left ? `${left}d left` : 'Today!'}</span>}
      </div>
      {!touch && <div className={`over font-semibold text-[14px] ${left <= 3 && left >= 0 ? 'text-[#ffb0a4]' : ''}`}>{left > 0 ? `${left} ${left === 1 ? 'day' : 'days'} left` : left === 0 ? 'Today is the day' : ''}</div>}
      <div className={`over mt-1 flex items-center gap-2 font-semibold ${touch ? 'text-[11.5px]' : 'text-[14px]'}`}>
        <span>{r.name}</span>
        <Meter v={r.t} color="#ffe03d" className={touch ? 'w-12' : 'w-24'} />
      </div>
      <div className={`over mt-1 flex items-baseline gap-2 font-semibold ${touch ? 'text-[11.5px]' : 'text-[14px]'}`}>
        {combo > 1 && (
          <span key={combo} className={`a-punch stamp-sm font-display leading-none text-marker ${touch ? 'text-[17px]' : 'text-[23px]'}`}>
            ×{combo}
          </span>
        )}
        {touch ? <span>Lv {heat}</span> : <span>Score</span>}
        {touch && <Meter v={heatT} color="#ff9d5c" className="w-10 self-center" />}
        <b className={`tabular-nums ${touch ? 'text-[14px]' : 'text-[19px]'}`}>{points(score)}</b>
      </div>
      {!touch && (
        <div className="over mt-0.5 flex items-center gap-2 text-[14px] font-semibold">
          <span>Level {heat}</span>
          <Meter v={heatT} color="#ff9d5c" className="w-24" />
        </div>
      )}
      {stars > 0 && (
        <div className="mt-1.5 flex flex-col items-end">
          <div className={`flex ${hiding ? 'a-blink' : ''}`}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Icon key={i} name="star" size={touch ? 18 : 27} className={i <= stars ? 'text-marker drop-shadow-[0_1px_0_#14171b]' : 'text-ink/55'} />
            ))}
          </div>
          {hiding > 0 && (
            <div className="mt-1 flex items-center gap-2">
              <span className="over text-[12.5px] font-semibold">Losing them</span>
              <Meter v={1 - hiding} color="#8ff0b0" className="w-20" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Bars({ w }: { w: number }) {
  const health = useUI((s) => s.health);
  const body = useUI((s) => s.body);
  const inCar = useUI((s) => s.inCar);
  return (
    <div className="mt-2 space-y-1.5" style={{ width: w }}>
      <div className="flex items-center gap-2" role="img" aria-label={`Health ${Math.round(health * 100)}%`}>
        <Icon name="heart" size={16} className={health < 0.35 ? 'a-blink text-[#ff5a4a]' : 'text-[#ff8a7a]'} />
        <Meter v={health} color={health < 0.35 ? '#ff5a4a' : '#ff8a7a'} className="flex-1" />
      </div>
      {inCar && (
        <div className="flex items-center gap-2" role="img" aria-label={`Vehicle ${Math.round(body * 100)}%`}>
          <Icon name="car" size={16} className="text-mint" />
          <Meter v={body} color={body < 0.35 ? '#ff5a4a' : '#8ff0b0'} className="flex-1" />
        </div>
      )}
    </div>
  );
}

function Dash() {
  const speed = useUI((s) => s.speed);
  const nitro = useUI((s) => s.nitro);
  const kit = useUI((s) => s.kit);
  const name = useUI((s) => s.carName);
  return (
    <div className="flex flex-col items-end">
      <div className="flex items-baseline gap-2">
        <span className="stamp font-display text-[66px] leading-[0.9] tabular-nums">{speed}</span>
        <span className="over text-[15px] font-semibold">km/h</span>
      </div>
      <div className="over mt-1 text-[15px] font-semibold">{name}</div>
      {kit > 0 && (
        <button
          aria-label="Nitro (hold Shift or N)"
          className="pointer-events-auto mt-2 flex w-56 items-center gap-2.5 rounded-[9px] bg-[#0f4d78]/90 px-3 py-2 text-white hover:bg-[#1668a0] active:scale-95"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            input.touch.boost = true;
          }}
          onPointerUp={() => (input.touch.boost = false)}
          onPointerCancel={() => (input.touch.boost = false)}
        >
          <Icon name="bolt" size={20} />
          <span className="text-[14.5px] font-extrabold">Nitro</span>
          <Meter v={nitro} color="#8fdcff" className="flex-1" />
          <kbd className="rounded-[5px] bg-white/18 px-1.5 text-[12.5px] font-bold">Shift</kbd>
        </button>
      )}
    </div>
  );
}

const TONE = { cash: 'bg-cash text-white', good: 'bg-slip text-ink', bad: 'bg-pen text-white', info: 'bg-ink/90 text-slip' };

function Toasts() {
  const toasts = useUI((s) => s.toasts);
  return (
    <div className="flex flex-col items-center gap-1.5">
      {toasts.slice(-3).map((t) => (
        <div key={t.id} className={`a-print max-w-[min(420px,44vw)] rounded-[7px] px-3 py-1.5 text-center text-[14px] leading-tight font-semibold ${TONE[t.kind]}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

function RoundBtn({ icon, label, act }: { icon: string; label: string; act: 'phone' | 'pause' | 'map' }) {
  return (
    <button aria-label={label} title={label} onClick={() => game.open(act)} className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full bg-ink/75 text-slip hover:bg-ink">
      <Icon name={icon} />
    </button>
  );
}

export function Prompts() {
  const prompts = useUI((s) => s.prompts);
  const touch = useUI((s) => s.touch);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      {prompts.map((p) => (
        <button
          key={p.act + p.text}
          onClick={() => input.press(p.act)}
          className={`a-rise pointer-events-auto flex min-h-[52px] items-center gap-3 rounded-[11px] px-5 text-[17px] font-bold ${p.act === 'interact' ? 'a-pulse bg-marker text-ink' : 'bg-slip text-ink shadow-[0_4px_14px_rgb(0_0_0/.4)]'}`}
        >
          {touch ? p.act === 'vehicle' && <Icon name="car" /> : <kbd className="grid h-8 min-w-8 place-items-center rounded-[6px] bg-ink px-2 font-sans text-[15px] font-extrabold text-slip">{p.act === 'interact' ? 'E' : 'F'}</kbd>}
          {p.text}
        </button>
      ))}
    </div>
  );
}

/** Who is left standing, and how much fight the freshest one has. */
function Fight() {
  const f = useUI((s) => s.fight);
  if (!f) return null;
  return (
    <div className="flex items-center gap-2.5 rounded-[8px] bg-ink/80 px-3 py-1.5">
      <Icon name="fist" size={18} className="text-marker" />
      <span className="text-[14px] font-bold">{f.left} standing</span>
      <Meter v={f.hp} color="#ff6a5a" className="w-24" />
    </div>
  );
}

/** Blinks once, so you know it is safe to stop. */
function Saved() {
  const n = useUI((s) => s.saved);
  return n ? (
    <span key={n} className="a-saved over pointer-events-none text-[13px] font-semibold">
      Saved
    </span>
  ) : null;
}

function Caption() {
  const c = useUI((s) => s.caption);
  if (!c) return null;
  return (
    <div key={c.key} className="a-print max-w-[min(620px,52vw)] rounded-[9px] bg-ink/85 px-4 py-2 text-center text-[16px] leading-snug max-sm:max-w-[80vw]">
      <b className="text-marker">{c.who}:</b> {c.text}
    </div>
  );
}

export function Hud() {
  const touch = useUI((s) => s.touch);
  const goals = useUI((s) => s.goals);
  const task = useUI((s) => s.task);
  const inCar = useUI((s) => s.inCar);
  const area = useUI((s) => s.area);
  const tip = useUI((s) => s.tip);
  const station = useUI((s) => s.station);
  const trick = useUI((s) => s.trick);
  const shout = useUI((s) => !!s.big);
  const bust = useUI((s) => s.bust);
  const speed = useUI((s) => s.speed);
  const boosting = useUI((s) => s.boosting);
  const caption = useUI((s) => s.caption);
  const [open, setOpen] = useState(false);
  const next = goals.find((g) => !g.done);
  const pad = { padding: 'max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))' };

  return (
    <div className="pointer-events-none absolute inset-0 select-none" style={pad}>
      {boosting && <div className="rush absolute inset-0" />}
      <div className="relative h-full w-full">
        {/* left column: where you are, what to do, how you are */}
        <div className="absolute top-0 left-0 flex items-start gap-2.5">
          {touch && (
            <div>
              <Minimap w={104} h={82} />
              <Bars w={104} />
            </div>
          )}
          {task ? (
            <TaskSlip compact={touch} />
          ) : !touch || open ? (
            <button onClick={() => setOpen(false)} className="pointer-events-auto text-left">
              <Goals goals={goals} />
            </button>
          ) : (
            next && (
              <button onClick={() => setOpen(true)} className="slip pointer-events-auto max-w-[min(290px,36vw)] px-3 pt-2 pb-3.5 text-left text-[13px] leading-tight font-semibold">
                <span className="hl -mx-1 px-1">{next.text}</span>
                {next.count && <div className="mt-1 text-[12px] font-bold">{next.count}</div>}
              </button>
            )
          )}
        </div>

        {/* right column */}
        <div className="absolute top-0 right-0 flex flex-col items-end gap-2">
          {touch && (
            <div className="flex gap-1.5 portrait:max-w-[96px] portrait:flex-wrap portrait:justify-end">
              {inCar &&
                (['camera', 'radio'] as const).map((a) => (
                  <button key={a} aria-label={a === 'camera' ? 'Change camera' : 'Change station'} onClick={() => input.press(a)} className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full bg-ink/60 text-slip">
                    <Icon name={a} size={20} />
                  </button>
                ))}
              <RoundBtn icon="phone" label="Phone" act="phone" />
              <RoundBtn icon="pause" label="Pause" act="pause" />
            </div>
          )}
          <Corner touch={touch} />
          <Saved />
        </div>

        {/* centre top: short messages only */}
        <div className={`absolute left-1/2 flex w-max max-w-[92vw] -translate-x-1/2 flex-col items-center gap-2 ${touch ? 'top-[86px] portrait:top-[232px]' : 'top-1'}`}>
          <Fight />
          <Toasts />
          {station && <div className="a-print rounded-[7px] bg-ink/85 px-3 py-1 text-[14px] font-semibold">{station}</div>}
          {trick && !shout && (
            <div className="a-punch flex items-baseline gap-3">
              <span className="stamp-sm font-display text-[26px] leading-none text-marker">{trick.text}</span>
              <span className="stamp-sm font-display text-[22px] leading-none">+{trick.pts}</span>
            </div>
          )}
          {bust > 0.05 && (
            <div className="w-52 text-center">
              <div className="stamp-sm a-blink font-display text-[28px] text-[#ff6a5a]">Move!</div>
              <Meter v={bust} color="#d92b2b" />
            </div>
          )}
        </div>

        {!touch && (
          <div className="absolute bottom-0 left-0">
            {area && (
              <div key={area.key} className="a-area over mb-2 pl-1">
                <div className="font-display text-[26px] leading-tight">{area.name}</div>
                <div className="text-[14px] font-semibold">{area.street}</div>
              </div>
            )}
            <Minimap w={228} h={164} />
            <Bars w={228} />
          </div>
        )}
        {!touch && (
          <div className="absolute right-0 bottom-0 flex flex-col items-end gap-3">
            {inCar && <Dash />}
            <div className="flex gap-2">
              <RoundBtn icon="phone" label="Phone (Q)" act="phone" />
              <RoundBtn icon="map" label="Map (M)" act="map" />
              <RoundBtn icon="pause" label="Pause (Esc)" act="pause" />
            </div>
          </div>
        )}

        {/* centre bottom: speech, then the big button, then help */}
        <div className={`absolute left-1/2 flex w-max max-w-[94vw] -translate-x-1/2 flex-col items-center gap-2.5 ${touch ? 'bottom-0 max-w-[46vw]! portrait:bottom-[230px] portrait:max-w-[90vw]!' : 'bottom-1 max-w-[calc(100vw-560px)]!'}`}>
          <Caption />
          <Prompts />
          {tip && !caption && <div className={`rounded-[8px] bg-ink/85 px-3.5 py-2 text-center font-semibold ${touch ? 'text-[13px]' : 'text-[15px]'}`}>{tip}</div>}
          {touch && inCar && <span className="stamp-sm font-display text-[22px] leading-none tabular-nums">{speed} km/h</span>}
        </div>
      </div>
    </div>
  );
}

/** Big centre-screen words: countdowns, payouts, chapter names. */
export function Shout() {
  const b = useUI((s) => s.big);
  if (!b) return null;
  return (
    <div key={b.key} className="a-punch pointer-events-none absolute inset-x-0 top-[31%] portrait:top-[36%] flex flex-col items-center px-4 text-center">
      <div className="stamp font-display text-[clamp(32px,6.4vw,80px)] leading-[1.02] text-marker">{b.text}</div>
      {b.sub && <div className="stamp-sm mt-1 max-w-[44ch] text-[clamp(15px,2vw,22px)] font-bold">{b.sub}</div>}
    </div>
  );
}
