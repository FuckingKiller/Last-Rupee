import { useEffect, useRef } from 'react';
import { game } from '../game/game';
import { useUI } from '../game/store';
import { CAST } from '../game/story';

/** Subtitles and choices. The scene itself plays in 3D behind them, at the pace of the voices. */
export function Talk() {
  const talk = useUI((s) => s.talk);
  const list = useRef<HTMLUListElement>(null);
  const choices = talk?.choices ?? null;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = Number(e.key);
      if (choices && k >= 1 && k <= choices.length) return game.choose(k - 1);
      if (e.code === 'Escape' || e.code === 'Tab') {
        e.preventDefault();
        return game.skipScene();
      }
      if (['Enter', 'Space', 'KeyE'].includes(e.code) && !(choices && document.activeElement instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (!choices) game.nextBeat();
      }
      if (choices && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) {
        e.preventDefault();
        const b = [...(list.current?.querySelectorAll('button') ?? [])];
        const i = b.indexOf(document.activeElement as HTMLButtonElement);
        b[(i + (e.code === 'ArrowDown' ? 1 : -1) + b.length) % b.length]?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  if (!talk) return <div className="bars absolute inset-0" />;
  const c = CAST[talk.who];
  return (
    <div className="bars absolute inset-0" onClick={() => !choices && game.nextBeat()}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          game.skipScene();
        }}
        className="absolute z-20 min-h-11 rounded-full px-4 text-[14px] font-semibold text-slip/85 hover:text-marker"
        style={{ top: 'max(4px,env(safe-area-inset-top))', right: 'max(8px,env(safe-area-inset-right))' }}
      >
        {choices ? '' : 'Skip scene'}
      </button>
      <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3 px-4" style={{ paddingBottom: 'max(18px,env(safe-area-inset-bottom))' }}>
        <div key={talk.key} className="a-sub flex max-w-[min(860px,92vw)] flex-col items-center text-center">
          <span className="rounded-[5px] px-2 py-0.5 font-display text-[17px] leading-tight max-sm:text-[15px]" style={{ background: c.color, color: c.ink }}>
            {c.name}
            {talk.far ? ', on the phone' : ''}
          </span>
          <p className="stamp-sm mt-2 text-[clamp(17px,2.1vw,25px)] leading-[1.32] font-semibold text-balance text-white">{talk.text}</p>
        </div>
        {choices && (
          <ul ref={list} className={`a-rise w-full max-w-[640px] space-y-1.5 ${choices.length > 3 ? '[@media(max-height:480px)]:grid [@media(max-height:480px)]:max-w-[780px] [@media(max-height:480px)]:grid-cols-2 [@media(max-height:480px)]:gap-1.5 [@media(max-height:480px)]:space-y-0' : ''}`}>
            {choices.map((o, i) => (
              <li key={o.text}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    game.choose(i);
                  }}
                  className="flex min-h-11 w-full items-baseline gap-3 rounded-[8px] bg-ink/80 px-4 py-2.5 text-left text-[17px] leading-snug font-semibold text-slip hover:bg-marker hover:text-ink focus-visible:bg-marker focus-visible:text-ink max-sm:text-[15.5px] [@media(max-height:480px)]:py-2 [@media(max-height:480px)]:text-[14.5px]"
                >
                  <span className="text-[14px] opacity-60">{i + 1}</span>
                  {o.text}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
