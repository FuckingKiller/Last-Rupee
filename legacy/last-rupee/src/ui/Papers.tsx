import { useEffect, useState, type ReactNode } from 'react';
import { sound } from '../game/audio';
import { game } from '../game/game';
import { SLOTS, loadSave, ui, useUI, type Quality, type Slot } from '../game/store';
import { clock, dateOf } from '../game/story';
import { cash } from '../game/util';
import { hasVoices } from '../game/voice';
import { Icon } from './icons';
import { StatRows } from './Phone';

function useGo(fn: () => void, ready = true) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (ready && !e.repeat && ['Enter', 'Space', 'KeyE'].includes(e.code)) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
}

function Center({ children, dim = true }: { children: ReactNode; dim?: boolean }) {
  return (
    <div className={`scroll absolute inset-0 ${dim ? 'bg-ink/55' : ''}`}>
      <div className="flex min-h-full items-center justify-center p-4">{children}</div>
    </div>
  );
}

function Barcode() {
  return <div aria-hidden="true" className="mx-auto mt-4 h-11 w-52" style={{ background: 'repeating-linear-gradient(90deg,#14171b 0 2px,transparent 2px 5px,#14171b 5px 9px,transparent 9px 11px,#14171b 11px 12px,transparent 12px 16px)' }} />;
}

export function Receipt() {
  const r = useUI((s) => s.receipt);
  const end = useUI((s) => s.screen) === 'ending';
  const [n, setN] = useState(0);
  const count = r?.lines.length ?? 0;
  useEffect(() => {
    const id = window.setInterval(() => setN((q) => (q > count ? q : (q <= count && sound.printer(), q + 1))), 150);
    return () => window.clearInterval(id);
  }, [count]);
  const done = n > count;
  useGo(() => (done ? game.nextLevel() : setN(count + 1)));
  if (!r) return null;
  return (
    <Center>
      <div className="slip-both a-rise w-full max-w-[430px] px-7 pt-9 pb-8">
        {end ? (
          <>
            <h2 className="font-display text-[42px] leading-[1.02]">Keep the change</h2>
            <p className="mt-3 text-[17px] leading-snug">{game.endingText()}</p>
            <p className="mt-2 text-[17px] leading-snug font-semibold">The city is still open. So are the people in it.</p>
          </>
        ) : (
          <>
            <p className="text-[16px] text-fade">Chapter {r.level}</p>
            <h2 className="font-display text-[40px] leading-[1.02]">{r.title}</h2>
          </>
        )}
        <div className="dash mt-5 pt-3 text-[16px] leading-[1.8]">
          {r.lines.map(([a, b], i) => (
            <div key={a} className={`flex justify-between gap-3 ${i < n ? 'a-print' : 'invisible'}`}>
              <span>{a}</span>
              <b>{b}</b>
            </div>
          ))}
        </div>
        <p className={`dash mt-2 pt-3 text-[15px] font-bold text-cash ${done ? '' : 'invisible'}`}>Game saved</p>
        <div className={`mt-3 ${done ? 'a-rise' : 'invisible'}`}>
          <p className="text-[15px] leading-snug">
            <b>Next: {r.next.title}.</b> {r.next.note}
          </p>
          <button className="go mt-3 w-full py-3.5 text-[18px]" onClick={() => game.nextLevel()}>
            {end ? 'Keep driving' : 'Next chapter'}
          </button>
        </div>
        <Barcode />
      </div>
    </Center>
  );
}

const TICKET = {
  busted: { t: 'Arrested', b: 'Central Police Station. Released after a lecture, a form in triplicate and a fine. Reputation −4.', c: '#f7c9d2', go: 'Walk out' },
  wrecked: { t: 'Wrecked', b: 'Towed to D’Souza Motors. Roxy has seen worse. Roxy has seen worse from you.', c: '#ffd59a', go: 'Collect it' },
  soaked: { t: 'In the sea', b: 'Koli Anna pulled you out with a net. He is telling everyone.', c: '#bfe3ea', go: 'Back to dry land' },
  hurt: { t: 'Hospital', b: 'Sanjeevani Hospital. Two stitches and a very disappointed nurse.', c: '#c9e8d2', go: 'Check out' },
};

export function Ticket() {
  const t = useUI((s) => s.ticket);
  useGo(() => game.closeTicket());
  if (!t) return null;
  const k = TICKET[t.kind];
  return (
    <Center>
      <div className="a-punch w-full max-w-[400px] rounded-[4px] p-6 text-ink shadow-[0_20px_50px_rgb(0_0_0/.5)]" style={{ background: k.c }}>
        <div className="border-2 border-ink/70 p-5">
          <h2 className="font-display text-[50px] leading-none">{k.t}</h2>
          <p className="mt-3 text-[16px] leading-snug">{k.b}</p>
          <div className="mt-4 space-y-1 border-t-2 border-ink/40 pt-3 text-[15.5px]">
            <div className="flex justify-between">
              <span>Amount due</span>
              <b>{cash(t.fine)}</b>
            </div>
            {t.lost && (
              <div className="flex justify-between gap-4">
                <span>Job lost</span>
                <b className="text-right">{t.lost}</b>
              </div>
            )}
          </div>
          <button className="mt-5 w-full rounded-[7px] bg-ink py-3.5 text-[17px] font-bold text-slip hover:bg-black" onClick={() => game.closeTicket()}>
            {k.go}
          </button>
        </div>
      </div>
    </Center>
  );
}

export function SettingsPanel() {
  const s = useUI((q) => q.settings);
  return (
    <div className="space-y-4 text-[15px]">
      <label className="block">
        <span className="font-bold">Volume</span>
        <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => game.settings({ volume: +e.target.value })} className="mt-1.5 block w-full accent-[#1d7a50]" />
      </label>
      <label className="flex items-center justify-between">
        <span className="font-bold">Music</span>
        <input type="checkbox" checked={s.music} onChange={(e) => game.settings({ music: e.target.checked })} className="h-6 w-6 accent-[#1d7a50]" />
      </label>
      <label className="flex items-center justify-between gap-4">
        <span>
          <b>Spoken dialogue</b>
          {!hasVoices() && <span className="block text-[13.5px] text-fade">This device has no voices installed</span>}
        </span>
        <input type="checkbox" checked={s.voices} onChange={(e) => game.settings({ voices: e.target.checked })} className="h-6 w-6 accent-[#1d7a50]" />
      </label>
      <label className="flex items-center justify-between">
        <span className="font-bold">Camera shake</span>
        <input type="checkbox" checked={s.shake} onChange={(e) => game.settings({ shake: e.target.checked })} className="h-6 w-6 accent-[#1d7a50]" />
      </label>
      <div>
        <span className="font-bold">Graphics</span>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          {(['low', 'medium', 'high'] as Quality[]).map((q) => (
            <button key={q} onClick={() => game.settings({ quality: q })} aria-pressed={s.quality === q} className={`rounded-[7px] border-2 py-2 font-semibold ${s.quality === q ? 'border-ink bg-marker' : 'border-ink/20 hover:border-ink'}`}>
              {{ low: 'Smooth', medium: 'Balanced', high: 'Best' }[q]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Controls() {
  const touch = useUI((s) => s.touch);
  const rows: [string, string][] = touch
    ? [
        ['Left stick', 'Walk or steer. Push it all the way to run.'],
        ['Drag the view', 'Look around. Pinch to zoom.'],
        ['Go and Brake', 'Hold Brake when stopped to reverse'],
        ['Drift', 'Hold through a corner'],
        ['Nitro', 'Hold it once Roxy fits a kit. Drifting refills it.'],
        ['Punch, Block', 'On foot. Every third punch is the big one.'],
        ['Phone', 'Jobs, people, dates and your stats'],
        ['Minimap', 'Tap it to open the full map'],
        ['Score', 'Jobs, escapes and tricks. Chain tricks up to ×5; a crash ends the chain.'],
        ['Levels', 'More score, harder city, better pay.'],
      ]
    : [
        ['W A S D', 'Walk or drive. Arrows work too.'],
        ['Shift', 'Run. In a car, nitro (N works too)'],
        ['J, X, click', 'Punch. Every third one is the big one.'],
        ['K', 'Hold to block'],
        ['Space', 'Jump, or drift in a car'],
        ['E', 'Talk, shop, try again'],
        ['F', 'Get in or out'],
        ['Q', 'Phone: jobs, people, dates, stats'],
        ['M', 'Map. Click to set a route.'],
        ['H, R, C', 'Horn, radio, camera'],
        ['Mouse drag', 'Look around. Scroll to zoom.'],
        ['Score', 'Jobs, escapes and tricks. Chain tricks up to ×5; a crash ends the chain.'],
        ['Levels', 'More score, harder city, better pay.'],
      ];
  return (
    <dl className="space-y-1.5 text-[15px]">
      {rows.map(([a, b]) => (
        <div key={a} className="flex gap-3">
          <dt className="w-32 shrink-0 font-bold">{a}</dt>
          <dd className="text-fade">{b}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Three saves of your own, plus the one the game keeps. */
export function Slots({ mode, onDone }: { mode: 'save' | 'load'; onDone: () => void }) {
  const [, bump] = useState(0);
  const name = (q: Slot) => (q === 'auto' ? 'Autosave' : `Save ${q}`);
  return (
    <div className="space-y-2">
      {SLOTS.filter((q) => mode === 'load' || q !== 'auto').map((q) => {
        const s = loadSave(q);
        return (
          <button
            key={q}
            disabled={mode === 'load' && !s}
            onClick={() => {
              if (mode === 'load') {
                game.begin(true, q);
                return onDone();
              }
              game.saveTo(q);
              sound.gate();
              bump((n) => n + 1);
            }}
            className="w-full rounded-[9px] border-2 border-ink/20 px-4 py-3 text-left hover:border-ink hover:bg-marker disabled:opacity-45"
          >
            <span className="block text-[17px] font-bold">{name(q)}</span>
            <span className="block text-[14.5px] leading-snug text-fade">{s ? s.label : 'Empty'}</span>
          </button>
        );
      })}
      {mode === 'save' && <p className="text-[14px] leading-snug text-fade">Saving takes no time in the game. It also saves itself after every mission, date and purchase.</p>}
    </div>
  );
}

export function Pause() {
  const task = useUI((s) => s.task);
  const [tab, setTab] = useState<'menu' | 'settings' | 'controls' | 'stats' | 'save' | 'load'>('menu');
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') game.resume();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const Btn = ({ children, on }: { children: ReactNode; on: () => void }) => (
    <button onClick={on} className="dash block w-full py-3.5 text-left text-[20px] font-bold first:border-0 hover:bg-marker">
      {children}
    </button>
  );
  return (
    <Center>
      <div className="slip-both a-rise w-full max-w-[420px] px-7 pt-8 pb-8">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[38px] leading-none">{{ menu: 'Paused', settings: 'Settings', controls: 'Controls', stats: 'Stats', save: 'Save game', load: 'Load game' }[tab]}</h2>
          <button aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full hover:bg-ink/10" onClick={() => (tab === 'menu' ? game.resume() : setTab('menu'))}>
            <Icon name="close" />
          </button>
        </div>
        <div className="mt-4">
          {tab === 'menu' && (
            <>
              <Btn on={() => game.resume()}>Back to the street</Btn>
              {!task && <Btn on={() => setTab('save')}>Save game</Btn>}
              <Btn on={() => setTab('load')}>Load game</Btn>
              {task && (
                <Btn
                  on={() => {
                    game.missions.quit();
                    game.resume();
                  }}
                >
                  Drop this job
                </Btn>
              )}
              <Btn on={() => setTab('stats')}>Stats</Btn>
              <Btn on={() => setTab('controls')}>Controls</Btn>
              <Btn on={() => setTab('settings')}>Settings</Btn>
              <Btn on={() => {
                if (task) return ui({ screen: 'quit' });
                game.saveTo('auto');
                game.toTitle();
              }}>Quit to title</Btn>
            </>
          )}
          {tab === 'save' && <Slots mode="save" onDone={() => setTab('menu')} />}
          {tab === 'load' && <Slots mode="load" onDone={() => undefined} />}
          {tab === 'settings' && <SettingsPanel />}
          {tab === 'controls' && <Controls />}
          {tab === 'stats' && <StatRows />}
        </div>
      </div>
    </Center>
  );
}

/** Nothing is saved behind your back, so say so before leaving. */
export function Quit() {
  const S = game.save;
  return (
    <Center>
      <div className="slip-both a-rise w-full max-w-[430px] px-7 pt-9 pb-8">
        <h2 className="font-display text-[34px] leading-tight">Leave in the middle of a job?</h2>
        <p className="mt-3 text-[17px] leading-snug">
          It’s {dateOf(S.day).text}, {clock(S.hour)}. You’ll come back to just before it started.
        </p>
        <button className="go mt-5 w-full py-3.5 text-[18px]" onClick={() => game.resume()}>
          Keep playing
        </button>
        <button className="mt-2 w-full rounded-[8px] border-2 border-pen py-3 text-[17px] font-bold text-pen hover:bg-pen hover:text-white" onClick={() => game.toTitle()}>
          Leave anyway
        </button>
      </div>
    </Center>
  );
}

const LEVELS: [Quality, string, string][] = [
  ['high', 'Best', 'Long shadows, glow, sharpest picture. For gaming PCs and recent phones.'],
  ['medium', 'Balanced', 'Shadows on, softer picture. For most laptops and phones.'],
  ['low', 'Smooth', 'No shadows, fastest. For older phones.'],
];

/** Asked once, before the first game. */
export function Graphics() {
  const s = useUI((q) => q.settings);
  const [guess] = useState(s.quality);
  return (
    <Center>
      <div className="slip-both a-rise w-full max-w-[480px] px-7 pt-9 pb-8 max-sm:px-5">
        <h2 className="font-display text-[34px] leading-tight">How should it look?</h2>
        <div className="mt-4 space-y-2">
          {LEVELS.map(([q, name, note]) => (
            <button
              key={q}
              onClick={() => {
                game.settings({ quality: q, chosen: true });
                game.begin(false);
              }}
              className="w-full rounded-[9px] border-2 border-ink/20 px-4 py-3 text-left hover:border-ink hover:bg-marker"
            >
              <span className="text-[19px] font-bold">{name}</span>
              {q === guess && <span className="ml-2 rounded-[4px] bg-cash px-1.5 py-0.5 text-[13px] font-bold text-white">Suggested for this device</span>}
              <span className="block text-[15px] leading-snug text-fade">{note}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[14.5px] text-fade">You can change this any time in Settings.</p>
      </div>
    </Center>
  );
}
