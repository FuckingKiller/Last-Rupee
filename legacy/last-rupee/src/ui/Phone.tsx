import { useEffect, useState } from 'react';
import { game } from '../game/game';
import { PLACES } from '../game/layout';
import { bestScore, points } from '../game/score';
import { toast, useUI } from '../game/store';
import { BIZ, CAST, CHAPTERS, EVENTS, GIGS, LEVELS, PEOPLE, PEOPLE_IDS, RANKS, carName, clock, dateOf, levelAt, rankOf, sparkWord, trustWord, type GigId, type PersonId, type StoryId } from '../game/story';
import { cash } from '../game/util';
import { Face } from './Face';
import { Icon } from './icons';

const GIG_ICON: Record<GigId, string> = { courier: 'box', taxi: 'taxi', stunt: 'camera', fight: 'fist', race: 'flag', hot: 'bag' };

function Jobs() {
  const rep = useUI((s) => s.respect);
  const task = useUI((s) => s.task);
  const own = game.save.cars.length > 0;
  return (
    <div className="space-y-2">
      {task && (
        <div className="flex items-center justify-between gap-3 rounded-[8px] bg-pen px-3 py-2.5 text-[15px] font-semibold text-white">
          {task.title}
          <button
            className="shrink-0 rounded-[6px] bg-white px-3 py-1.5 text-pen"
            onClick={() => {
              game.missions.quit();
              game.resume();
            }}
          >
            Drop it
          </button>
        </div>
      )}
      {!own && <p className="px-1 text-[15px]">You need wheels first. Bunty has an auto for you.</p>}
      {(Object.keys(GIGS) as GigId[]).map((id) => {
        const g = GIGS[id];
        const locked = rep < g.rep;
        return (
          <button key={id} disabled={locked || !!task || !own} onClick={() => game.startGig(id)} className="flex w-full items-center gap-3 rounded-[9px] bg-white p-2.5 text-left text-ink disabled:opacity-55 enabled:hover:bg-marker">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[8px] text-white" style={{ background: g.color }}>
              <Icon name={locked ? 'lock' : GIG_ICON[id]} size={25} />
            </span>
            <span className="min-w-0">
              <span className="block text-[17px] leading-tight font-bold">{g.name}</span>
              <span className="block text-[14px] leading-snug text-fade">{locked ? `Needs ${g.rep} reputation. You have ${rep}.` : g.note}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Trust({ p, color }: { p: number; color: string }) {
  return (
    <div className="relative h-[9px] overflow-hidden rounded-full bg-ink/12" role="img" aria-label={`Trust ${Math.round(p)} of 100`}>
      <div className="h-full rounded-full" style={{ width: `${p}%`, background: color }} />
      {[6, 25, 50, 75].map((m) => (
        <span key={m} className="absolute top-0 h-full w-[2px] bg-white" style={{ left: `${m}%` }} />
      ))}
    </div>
  );
}

function PersonCard({ id }: { id: PersonId }) {
  const [open, setOpen] = useState(false);
  const r = game.save.people[id];
  const c = CAST[id];
  const P = PEOPLE[id];
  if (!r.met)
    return (
      <div className="flex min-h-[70px] items-center gap-3 rounded-[9px] border-2 border-dashed border-slip/25 px-4 text-[15px] text-slip/75">
        <Icon name="lock" size={18} />
        {P.tier > 1 ? (
          <span>
            <b className="text-slip">{c.name}.</b> She hasn’t given you a second look. {game.wants(id).length ? `What she’d notice: ${game.wants(id).join(', ')}.` : 'She might, now.'}
          </span>
        ) : (
          'Someone you haven’t met yet'
        )}
      </div>
    );
  const e = game.nextEpisode(id);
  return (
    <div className="overflow-hidden rounded-[9px] bg-white text-ink">
      <div className="flex">
        <Face id={id} className="w-[104px] shrink-0" />
        <div className="min-w-0 flex-1 px-3 py-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-[19px] leading-tight">{c.name}</h3>
            {r.steady && (
              <span className="rounded-[4px] px-1.5 py-0.5 text-[12.5px] font-bold" style={{ background: c.color, color: c.ink }}>
                Together
              </span>
            )}
          </div>
          <p className="text-[13.5px] text-fade">{c.role}</p>
          <p className="mt-1.5 mb-1 text-[14px] font-bold">{trustWord(r.p)}</p>
          <Trust p={r.p} color={c.color} />
          <p className="mt-1.5 mb-1 text-[14px] font-bold">{sparkWord(r.s)}</p>
          <Trust p={r.s} color="#e0447c" />
          <p className={`mt-2 text-[13.5px] leading-snug ${r.p >= 50 ? 'font-semibold text-cash' : 'text-fade'}`}>{r.p >= 50 ? P.perk : `When you’re close: ${P.perk[0].toLowerCase()}${P.perk.slice(1)}`}</p>
        </div>
      </div>
      <div className="border-t-2 border-ink/8 px-3 py-2.5 text-[14px]">
        <p className="leading-snug">{P.about}</p>
        {e && (
          <p className="mt-2">
            <b>Next: {e.title}.</b> <span className="text-fade">{e.ok ? 'She’s free now.' : e.why}</span>
          </p>
        )}
        {r.notes.length > 0 && (
          <>
            <p className="mt-2 font-bold">What she remembers</p>
            <ul className="mt-1 space-y-1">
              {(open ? r.notes : r.notes.slice(0, 2)).map((q) => (
                <li key={q.text} className="flex gap-2 leading-snug">
                  <span className={`shrink-0 font-bold ${q.up ? 'text-cash' : 'text-pen'}`}>{q.up ? '+' : '−'}</span>
                  <span>
                    {q.text} <span className="text-fade">{dateOf(q.day).short}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-2 flex gap-5 font-bold">
          <button
            className="min-h-9 underline decoration-2 underline-offset-2 hover:bg-marker"
            onClick={() => {
              game.setWaypoint({ x: PLACES[P.at].x, z: PLACES[P.at].z });
              toast(`Route set to ${PLACES[P.at].name}`);
              game.resume();
            }}
          >
            Show me the way
          </button>
          {r.notes.length > 2 && (
            <button className="min-h-9 underline decoration-2 underline-offset-2 hover:bg-marker" onClick={() => setOpen(!open)}>
              {open ? 'Show less' : 'Show all'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Calendar() {
  const S = game.save;
  const items: { day: number; text: string; now?: boolean }[] = EVENTS.map((e) => ({ ...e }));
  for (const g of levelAt(S.level).goals)
    if (g.kind === 'story' && !S.done.includes(g.ref!)) {
      const c = CHAPTERS[g.ref as StoryId];
      items.push({ day: Math.max(c.day, S.day), text: `${g.text}${c.day >= S.day ? `, from ${clock(c.hour)}` : ''}`, now: true });
    }
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-1 text-center">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i} className="text-[12.5px] font-bold text-slip/70">
            {d}
          </span>
        ))}
        {Array.from({ length: Math.max(35, Math.ceil(S.day / 7) * 7) }, (_, i) => i + 1).map((d) => (
          <span key={d} className={`relative grid h-10 place-items-center rounded-[6px] text-[16px] font-bold ${d === S.day ? 'bg-marker text-ink' : d === 30 ? 'bg-pen text-white' : d < S.day ? 'bg-white/8 text-slip/45 line-through' : 'bg-white text-ink'}`}>
            {d > 61 ? d - 61 : d > 30 ? d - 30 : d}
            {items.some((e) => e.day === d && e.now) && <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-cash" />}
          </span>
        ))}
      </div>
      <ul className="overflow-hidden rounded-[9px] bg-white text-[15px] text-ink">
        {items
          .filter((e) => e.day >= S.day)
          .sort((a, b) => a.day - b.day)
          .map((e) => (
            <li key={e.day + e.text} className="dash flex gap-3 px-3 py-2.5 first:border-0">
              <span className="w-[62px] shrink-0 font-bold">{dateOf(e.day).short.replace(/ (Jun|Jul)$/, '')}</span>
              <span className={e.now ? 'font-semibold' : 'text-fade'}>{e.text}</span>
            </li>
          ))}
      </ul>
    </div>
  );
}

export function StatRows() {
  const S = game.save;
  const rows: [string, string][] = [
    ['Score', points(S.score)],
    ['Best score', points(Math.max(S.score, bestScore()))],
    ['City level', String(game.heat)],
    ['Money', cash(S.cash)],
    ['Earned in all', cash(S.stats.earned)],
    ['Spent', cash(S.stats.spent)],
    ['Jobs done', String(S.stats.gigs)],
    ['Races won', String(S.stats.races)],
    ['Distance driven', `${S.stats.km.toFixed(1)} km`],
    ['Top speed', `${Math.round(S.stats.best)} km/h`],
    ['Police lost', String(S.stats.escapes)],
    ['Arrests', String(S.stats.busts)],
    ['Dents', String(S.stats.crashes)],
    ['Silver rupees found', `${S.lucky.length} of 24`],
    ['Stunt jumps', `${S.jumps.length} of 8`],
    ['Time played', `${Math.floor(S.stats.minutes / 60)}h ${Math.round(S.stats.minutes % 60)}m`],
  ];
  return (
    <dl className="text-[15px] leading-[1.8]">
      {rows.map(([a, b]) => (
        <div key={a} className="flex justify-between gap-3">
          <dt>{a}</dt>
          <dd className="font-bold">{b}</dd>
        </div>
      ))}
    </dl>
  );
}

function Me() {
  const S = game.save;
  const rank = rankOf(S.respect);
  const per = Math.round(S.biz.reduce((a, b) => a + BIZ[b].per, 0) * (game.perk('tanya') ? 1.33 : 1));
  return (
    <div className="space-y-3">
      <div className="flex overflow-hidden rounded-[9px] bg-white text-ink">
        <Face id="veer" className="w-[104px] shrink-0" />
        <div className="min-w-0 flex-1 p-3">
          <h3 className="font-display text-[20px] leading-tight">{rank.name}</h3>
          <p className="text-[14px] text-fade">Reputation {S.respect}</p>
          <div className="mt-2">
            <div className="h-[9px] overflow-hidden rounded-full bg-ink/12">
              <div className="h-full rounded-full bg-[#d98a1f]" style={{ width: `${rank.t * 100}%` }} />
            </div>
            {rank.next && (
              <p className="mt-1.5 text-[13.5px] leading-snug">
                <b>
                  {rank.next[1]} at {rank.next[0]}:
                </b>{' '}
                {rank.next[2]}
              </p>
            )}
          </div>
        </div>
      </div>
      {S.cars.length > 0 && (
        <div className="rounded-[9px] bg-white p-3 text-ink">
          <h3 className="text-[16px] font-bold">Vehicles</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {S.cars.map((c) => (
              <button
                key={c}
                onClick={() => {
                  if (S.car === c) return;
                  S.car = c;
                  if (!game.car) game.callCar();
                  game.sync(true);
                }}
                disabled={!!game.car}
                className={`min-h-10 rounded-[6px] border-2 px-2.5 text-[14.5px] font-semibold ${S.car === c ? 'border-ink bg-marker' : 'border-ink/20 enabled:hover:border-ink'}`}
              >
                {carName(c)}
              </button>
            ))}
          </div>
          <button
            className="go mt-3 w-full py-2.5 text-[16px]"
            disabled={!!game.car}
            onClick={() => {
              toast(game.callCar(), 'good');
              game.resume();
            }}
          >
            {game.car ? 'You’re driving' : 'Bring it here'}
          </button>
        </div>
      )}
      <div className="rounded-[9px] bg-white p-3 text-ink">
        <h3 className="text-[16px] font-bold">Businesses</h3>
        {S.biz.length ? <p className="mt-1 text-[15px]">{S.biz.map((b) => BIZ[b].name).join(', ')}. They pay {cash(per)} every midnight.</p> : <p className="mt-1 text-[15px] text-fade">None yet. Dhobi Express is for sale: look for the grey squares on the map.</p>}
      </div>
      <div className="rounded-[9px] bg-white p-3 text-ink">
        <StatRows />
      </div>
      <p className="px-1 text-[13.5px] text-slip/70">
        Chapter {Math.min(S.level, LEVELS.length)} of {LEVELS.length}. {RANKS.length - 1 - rank.i} names still to earn.
      </p>
    </div>
  );
}

const TABS = ['Jobs', 'People', 'Dates', 'Me'] as const;

export function Phone() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Jobs');
  const hour = useUI((s) => s.hour);
  const day = useUI((s) => s.day);
  useUI((s) => s.rev);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (['Escape', 'KeyQ', 'Tab'].includes(e.code)) {
        e.preventDefault();
        game.resume();
      }
      const k = Number(e.key);
      if (k >= 1 && k <= TABS.length) setTab(TABS[k - 1]);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <div className="absolute inset-0 flex items-end justify-end bg-ink/35 p-5 max-sm:p-0 [@media(max-height:560px)]:p-0" onClick={() => game.resume()}>
      <div onClick={(e) => e.stopPropagation()} className="a-rise relative flex h-[min(760px,100%)] w-[430px] flex-col overflow-hidden rounded-[34px] border-[9px] border-[#0b0d10] bg-[#262c33] text-slip shadow-[0_24px_60px_rgb(0_0_0/.55)] max-sm:h-full max-sm:w-full max-sm:rounded-none max-sm:border-0 [@media(max-height:560px)]:h-full [@media(max-height:560px)]:w-[min(560px,100%)] [@media(max-height:560px)]:rounded-none [@media(max-height:560px)]:border-0">
        <div className="flex items-center justify-between px-5 pt-3 pb-2 text-[16px] font-bold">
          <span className="tabular-nums">
            {dateOf(day).text}, {clock(hour)}
          </span>
          <button aria-label="Close phone" onClick={() => game.resume()} className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10">
            <Icon name="close" />
          </button>
        </div>
        <div className="scroll flex-1 px-4 pb-4">
          {tab === 'Jobs' && <Jobs />}
          {tab === 'People' && (
            <div className="space-y-2.5">
              {PEOPLE_IDS.map((p) => (
                <PersonCard key={p} id={p} />
              ))}
            </div>
          )}
          {tab === 'Dates' && <Calendar />}
          {tab === 'Me' && <Me />}
        </div>
        <div role="tablist" className="grid grid-cols-4 bg-[#0b0d10]">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-14 text-[16px] font-bold ${tab === t ? 'bg-marker text-ink' : 'hover:bg-white/10'}`}>
              {t}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
