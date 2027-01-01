import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { input } from '../game/input'

import { Icon } from './icons'

const R = 58

/** Floating stick: it appears wherever the thumb lands on the left side. */
function Stick() {
  const id = useRef<number | null>(null)
  const from = useRef<[number, number]>([0, 0])
  const [at, setAt] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)

  const move = (e: PointerEvent) => {
    if (id.current !== e.pointerId) return
    let dx = e.clientX - from.current[0]
    let dy = e.clientY - from.current[1]
    const l = Math.hypot(dx, dy)
    if (l > R) {
      dx *= R / l
      dy *= R / l
    }
    const dead = (v: number) => (Math.abs(v) < 0.1 ? 0 : v)
    input.touch.x = dead(dx / R)
    input.touch.y = dead(-dy / R)
    const r = box.current!.getBoundingClientRect()
    setAt({ x: from.current[0] - r.left, y: from.current[1] - r.top, dx, dy })
  }
  const end = (e: PointerEvent) => {
    if (id.current !== e.pointerId) return
    id.current = null
    input.touch.x = input.touch.y = 0
    setAt(null)
  }
  return (
    <div
      ref={box}
      className="thumbZone"
      onPointerDown={(e) => {
        if (id.current !== null) return
        id.current = e.pointerId
        from.current = [e.clientX, e.clientY]
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <div
        className="thumbCircle"
        style={{
          width: R * 2,
          height: R * 2,
          left: at ? at.x - R : 26,
          top: at ? at.y - R : undefined,
          bottom: at ? undefined : 24,
        }}
      >
        <div
          className="thumbKnob"
          style={{ transform: `translate(calc(-50% + ${at?.dx ?? 0}px), calc(-50% + ${at?.dy ?? 0}px))` }}
        />
      </div>
    </div>
  )
}

function Hold({
  on,
  label,
  children,
  className,
  size,
}: {
  on: (v: boolean) => void
  label: string
  children: ReactNode
  className: string
  size: number
}) {
  const [down, setDown] = useState(false)
  const set = (v: boolean) => {
    setDown(v)
    on(v)
  }
  return (
    <button
      aria-label={label}
      className={`padKey ${down ? 'pressed' : ''} ${className}`}
      style={{ width: size, height: size }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        set(true)
      }}
      onPointerUp={() => set(false)}
      onLostPointerCapture={() => set(false)}
      onPointerCancel={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  )
}

const Word = ({ children }: { children: string }) => <span className="padWord">{children}</span>

export function TouchControls({ inCar, kit, nitro }: { inCar: boolean; kit: number; nitro: number }) {
  const t = input.touch
  return (
    <div className="touchSafe">
      <div className="padArea">
        <Stick />
        <div className="padKeys">
          {inCar ? (
            <>
              <Hold label="Go" size={92} on={(v) => (t.gas = v ? 1 : 0)} className="go">
                <Icon name="up" size={34} />
                <Word>GO</Word>
              </Hold>
              <Hold label="Brake, then reverse" size={78} on={(v) => (t.brake = v ? 1 : 0)} className="brake">
                <Icon name="down" size={26} />
                <Word>BRAKE</Word>
              </Hold>
              <Hold label="Drift" size={64} on={(v) => (t.hand = v)} className="drift">
                <Icon name="drift" size={24} />
                <Word>DRIFT</Word>
              </Hold>
              <Hold label="Horn" size={52} on={(v) => (t.horn = v)} className="horn">
                <Icon name="horn" size={22} />
              </Hold>
              {kit > 0 && (
                <div
                  className="nitroRing"
                  style={{ background: `conic-gradient(#8fdcff ${nitro * 360}deg, rgb(20 23 27 / .7) 0)` }}
                >
                  <Hold label="Nitro" size={62} on={(v) => (t.boost = v)} className="nitro">
                    <Icon name="bolt" size={24} />
                    <Word>NITRO</Word>
                  </Hold>
                </div>
              )}
            </>
          ) : (
            <>
              <button aria-label="Punch" onPointerDown={() => input.press('punch')} className="padKey punch">
                <Icon name="fist" size={34} />
                <Word>PUNCH</Word>
              </button>
              <button aria-label="Jump" onPointerDown={() => input.press('jump')} className="padKey jump">
                <Icon name="jump" size={25} />
                <Word>JUMP</Word>
              </button>
              <Hold label="Block" size={66} on={(v) => (t.block = v)} className="block">
                <Icon name="shield" size={24} />
                <Word>BLOCK</Word>
              </Hold>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
