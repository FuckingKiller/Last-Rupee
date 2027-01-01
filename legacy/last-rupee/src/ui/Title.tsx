import { useEffect, useState } from 'react';
import { PORTRAIT } from '../assets/portraits';
import { sound } from '../game/audio';
import { game } from '../game/game';
import { bestScore, points } from '../game/score';
import { SLOTS, loadSave, ui, useUI } from '../game/store';
import { Icon } from './icons';
import { Controls, SettingsPanel, Slots } from './Papers';

/** Phones play better full screen and sideways; harmless where that is not allowed. */
function goWide(touch: boolean) {
  if (!touch) return;
  const el = document.documentElement;
  Promise.resolve(el.requestFullscreen?.({ navigationUI: 'hide' }))
    .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.('landscape'))
    .catch(() => undefined);
}

/** The last rupee is the Play button. */
function Note({ load, ready, onPlay }: { load: number; ready: boolean; onPlay: () => void }) {
  return (
    <button onClick={onPlay} disabled={!ready} aria-label={ready ? 'Play' : 'Loading'} className="note block h-[132px] w-[min(330px,86vw)] text-left [@media(max-height:480px)]:h-[104px] [@media(max-height:480px)]:w-[262px]">
      <span className="absolute top-3.5 left-4 font-display text-[21px] leading-none">₹1</span>
      <span className="absolute right-4 bottom-3.5 rotate-180 font-display text-[21px] leading-none">₹1</span>
      <span className="absolute top-1/2 left-[17%] block h-[74%] w-[25%] -translate-y-1/2 overflow-hidden rounded-[50%] border-2 border-[#1d7a50] bg-[#dbe6c5]">
        <img src={PORTRAIT.veer} alt="" className="h-full w-full object-cover object-top" style={{ filter: 'grayscale(1) contrast(1.35) brightness(1.12)', mixBlendMode: 'multiply', opacity: 0.86 }} />
      </span>
      <span className="absolute inset-y-0 right-[9%] left-[47%] flex flex-col items-center justify-center text-center">
        <span className="font-display text-[46px] leading-none [@media(max-height:480px)]:text-[36px]">{ready ? 'Play' : `${Math.round(load * 100)}%`}</span>
        <span className="mt-1 text-[13px] leading-tight font-bold">{ready ? 'New game' : 'Building the city'}</span>
      </span>
      {!ready && <span className="absolute bottom-0 left-0 h-[6px] bg-[#1d7a50]" style={{ width: `${load * 100}%` }} />}
    </button>
  );
}

export function Title({ load }: { load: number }) {
  const ready = useUI((s) => s.ready);
  const has = useUI((s) => s.hasSave);
  const touch = useUI((s) => s.touch);
  const [sheet, setSheet] = useState<'settings' | 'controls' | 'load' | null>(null);

  const start = () => {
    if (!useUI.getState().ready) return;
    // open first: sound and full screen must never stand in the way of Play
    const picked = useUI.getState().settings.chosen;
    if (!picked) ui({ screen: 'graphics' });
    try {
      sound.start();
      sound.tap();
      goWide(touch);
    } catch {
      /* silent and windowed is still playable */
    }
    if (picked) game.begin(false);
  };
  const cont = () => {
    if (!useUI.getState().ready) return;
    game.begin(true);
    try {
      goWide(touch);
    } catch {
      /* windowed is fine */
    }
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Enter' && !sheet && !(document.activeElement instanceof HTMLButtonElement)) start();
      if (e.code === 'Escape') setSheet(null);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  return (
    <div className="absolute inset-0 bg-[linear-gradient(78deg,rgb(15_17_22/.86),rgb(15_17_22/.5)_38%,transparent_66%)]">
      <div className="absolute inset-0 flex flex-col justify-end" style={{ padding: 'max(20px,env(safe-area-inset-top)) max(24px,env(safe-area-inset-right)) max(26px,env(safe-area-inset-bottom)) max(clamp(22px,5vw,76px),env(safe-area-inset-left))' }}>
        <h1 className="font-display text-[clamp(44px,min(13vw,21vh),176px)] leading-[0.88] text-taxi [text-shadow:0_6px_0_#14171b]">
          Last
          <br />
          Rupee
        </h1>
        <p className="over mt-4 max-w-[34ch] text-[clamp(15px,1.7vw,21px)] leading-snug font-medium [@media(max-height:480px)]:mt-2">
          She left you on the hotel steps. He threw you a coin. You have thirty days to walk back in through the front door.
        </p>
        <div className="mt-6 flex flex-wrap items-end gap-x-7 gap-y-4 [@media(max-height:480px)]:mt-3">
          <Note load={load} ready={ready} onPlay={start} />
          <div className="flex flex-col items-start gap-0.5 text-[18px] font-bold [@media(max-height:480px)]:grid [@media(max-height:480px)]:grid-cols-2 [@media(max-height:480px)]:gap-x-5">
            {has && (
              <button disabled={!ready} onClick={cont} className="over min-h-11 px-1 hover:text-marker disabled:opacity-50">
                Continue
              </button>
            )}
            {SLOTS.filter((q) => loadSave(q)).length > 1 && (
              <button onClick={() => setSheet('load')} disabled={!ready} className="over min-h-11 px-1 hover:text-marker disabled:opacity-50">
                Load game
              </button>
            )}
            <button onClick={() => setSheet('controls')} className="over min-h-11 px-1 hover:text-marker">
              How to play
            </button>
            <button onClick={() => setSheet('settings')} className="over min-h-11 px-1 hover:text-marker">
              Settings
            </button>
          </div>
        </div>
        <p className="over mt-4 text-[14px] [@media(max-height:480px)]:mt-2">
          {has ? `Saved: ${loadSave()?.label ?? ''}` : ''}
          {bestScore() > 0 && <b>{has ? ' · ' : ''}Best score {points(bestScore())}</b>}
          <span className="portrait:inline landscape:hidden">{touch ? ' Turn your phone sideways for a wider view.' : ''}</span>
        </p>
      </div>
      {sheet && (
        <div className="scroll absolute inset-0 bg-ink/60" onClick={() => setSheet(null)}>
          <div className="flex min-h-full items-center justify-center p-4">
            <div onClick={(e) => e.stopPropagation()} className="slip-both a-rise w-full max-w-[430px] px-7 pt-8 pb-8">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-[34px] leading-none">{sheet === 'settings' ? 'Settings' : sheet === 'load' ? 'Load game' : 'How to play'}</h2>
                <button aria-label="Close" onClick={() => setSheet(null)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-ink/10">
                  <Icon name="close" />
                </button>
              </div>
              {sheet === 'settings' ? <SettingsPanel /> : sheet === 'load' ? <Slots mode="load" onDone={() => setSheet(null)} /> : <Controls />}
              {sheet === 'settings' && <p className="mt-5 text-[13.5px] leading-snug text-fade">Music by Kevin MacLeod (incompetech.com): Eastern Thought, Dreamy Flashback, Funkorama, Mystery Bazaar, Backbay Lounge, Voltaic. Licensed under Creative Commons Attribution 4.0. Tracks are excerpted. Character bodies, clothes and hair from MakeHuman and its community (CC0). Motion from Mixamo and the CMU mocap database. Voices: Kokoro-82M (Apache 2.0).</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
