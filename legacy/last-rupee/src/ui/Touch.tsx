import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { input } from '../game/input';
import { useUI } from '../game/store';
import { Icon } from './icons';

const R = 58;

/** Floating stick: it appears wherever the thumb lands on the left side. */
function Stick() {
  const id = useRef<number | null>(null);
  const from = useRef<[number, number]>([0, 0]);
  const [at, setAt] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const move = (e: PointerEvent) => {
    if (id.current !== e.pointerId) return;
    let dx = e.clientX - from.current[0];
    let dy = e.clientY - from.current[1];
    const l = Math.hypot(dx, dy);
    if (l > R) {
      dx *= R / l;
      dy *= R / l;
    }
    const dead = (v: number) => (Math.abs(v) < 0.1 ? 0 : v);
    input.touch.x = dead(dx / R);
    input.touch.y = dead(-dy / R);
    const r = box.current!.getBoundingClientRect();
    setAt({ x: from.current[0] - r.left, y: from.current[1] - r.top, dx, dy });
  };
  const end = (e: PointerEvent) => {
    if (id.current !== e.pointerId) return;
    id.current = null;
    input.touch.x = input.touch.y = 0;
    setAt(null);
  };
  return (
    <div
      ref={box}
      className="pointer-events-auto absolute bottom-0 left-0 h-[58%] w-[34%] portrait:h-[34%] portrait:w-[50%] touch-none"
      onPointerDown={(e) => {
        if (id.current !== null) return;
        id.current = e.pointerId;
        from.current = [e.clientX, e.clientY];
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="absolute rounded-full border-[3px] border-slip/55 bg-ink/25"
        style={{ width: R * 2, height: R * 2, left: at ? at.x - R : 26, top: at ? at.y - R : undefined, bottom: at ? undefined : 24 }}
      >
        <div className="absolute top-1/2 left-1/2 h-14 w-14 rounded-full bg-slip/85" style={{ transform: `translate(calc(-50% + ${at?.dx ?? 0}px), calc(-50% + ${at?.dy ?? 0}px))` }} />
      </div>
    </div>
  );
}

function Hold({ on, label, children, className, size }: { on: (v: boolean) => void; label: string; children: ReactNode; className: string; size: number }) {
  const [down, setDown] = useState(false);
  const set = (v: boolean) => {
    setDown(v);
    on(v);
  };
  return (
    <button
      aria-label={label}
      className={`pointer-events-auto absolute grid touch-none justify-items-center rounded-full font-bold ${down ? 'scale-95 brightness-125' : ''} ${className}`}
      style={{ width: size, height: size }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

const Word = ({ children }: { children: string }) => <span className="text-[12px] leading-none font-extrabold">{children}</span>;

export function TouchControls() {
  const inCar = useUI((s) => s.inCar);
  const kit = useUI((s) => s.kit);
  const nitro = useUI((s) => s.nitro);
  const t = input.touch;
  return (
    <div className="pointer-events-none absolute inset-0 select-none" style={{ padding: '0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)' }}>
      <div className="relative h-full w-full">
        <Stick />
        {inCar ? (
          <>
            <Hold label="Go" size={92} on={(v) => (t.gas = v ? 1 : 0)} className="right-4 bottom-4 content-center gap-0.5 border-[3px] border-white/40 bg-cash text-white">
              <Icon name="up" size={34} />
              <Word>GO</Word>
            </Hold>
            <Hold label="Brake, then reverse" size={78} on={(v) => (t.brake = v ? 1 : 0)} className="right-[118px] bottom-3 content-center gap-0.5 border-[3px] border-white/40 bg-pen text-white">
              <Icon name="down" size={26} />
              <Word>BRAKE</Word>
            </Hold>
            <Hold label="Drift" size={64} on={(v) => (t.hand = v)} className="right-[108px] bottom-[96px] content-center gap-0.5 border-2 border-white/30 bg-ink/85 text-slip">
              <Icon name="drift" size={24} />
              <Word>DRIFT</Word>
            </Hold>
            <Hold label="Horn" size={52} on={(v) => (t.horn = v)} className="right-[184px] bottom-[96px] content-center border-2 border-white/30 bg-ink/85 text-slip">
              <Icon name="horn" size={22} />
            </Hold>
            {kit > 0 && (
              <div className="absolute right-6 bottom-[120px] h-[70px] w-[70px] rounded-full p-[4px]" style={{ background: `conic-gradient(#8fdcff ${nitro * 360}deg, rgb(20 23 27 / .7) 0)` }}>
                <Hold label="Nitro" size={62} on={(v) => (t.boost = v)} className="top-[4px] left-[4px] content-center gap-0.5 bg-[#1668a0] text-white">
                  <Icon name="bolt" size={24} />
                  <Word>NITRO</Word>
                </Hold>
              </div>
            )}
          </>
        ) : (
          <>
            <button aria-label="Punch" onPointerDown={() => input.press('punch')} className="pointer-events-auto absolute right-4 bottom-4 grid h-[92px] w-[92px] touch-none content-center justify-items-center gap-0.5 rounded-full border-[3px] border-white/40 bg-pen text-white active:scale-95">
              <Icon name="fist" size={34} />
              <Word>PUNCH</Word>
            </button>
            <button aria-label="Jump" onPointerDown={() => input.press('jump')} className="pointer-events-auto absolute right-[118px] bottom-4 grid h-[70px] w-[70px] touch-none content-center justify-items-center gap-0.5 rounded-full border-2 border-white/30 bg-ink/85 text-slip active:scale-95">
              <Icon name="jump" size={25} />
              <Word>JUMP</Word>
            </button>
            <Hold label="Block" size={66} on={(v) => (t.block = v)} className="right-[62px] bottom-[112px] content-center gap-0.5 border-2 border-white/30 bg-ink/85 text-slip">
              <Icon name="shield" size={24} />
              <Word>BLOCK</Word>
            </Hold>
          </>
        )}
      </div>
    </div>
  );
}
