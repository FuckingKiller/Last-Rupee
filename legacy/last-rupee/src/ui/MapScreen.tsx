import { useEffect, useRef, useState } from 'react';
import { game } from '../game/game';
import { drawFull } from '../game/map';
import { clamp, dist } from '../game/util';
import { Icon } from './icons';

export function MapScreen() {
  const ref = useRef<HTMLCanvasElement>(null);
  const view = useRef({ x: 0, z: 40, k: 0.6 });
  const [hover, setHover] = useState<string | null>(null);
  const hov = useRef<string | null>(null);
  const conv = useRef<((x: number, y: number) => { x: number; z: number }) | null>(null);
  const [set, setSet] = useState(!!game.waypoint);

  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let id = 0;
    const size = () => {
      c.width = c.clientWidth * dpr;
      c.height = c.clientHeight * dpr;
    };
    size();
    const fit = Math.min(c.clientWidth / 1180, c.clientHeight / 1100);
    const k = Math.max(fit, 0.62);
    view.current = { x: k > fit ? game.at.x : 0, z: k > fit ? game.at.z : 45, k };
    const t0 = performance.now();
    const tick = () => {
      id = requestAnimationFrame(tick);
      const v = game.mapView(true);
      v.t = (performance.now() - t0) / 1000;
      conv.current = drawFull(g, c.clientWidth, c.clientHeight, v, view.current, dpr, hov.current).toWorld;
    };
    tick();
    window.addEventListener('resize', size);
    const key = (e: KeyboardEvent) => {
      if (['Escape', 'KeyM'].includes(e.code)) game.resume();
    };
    window.addEventListener('keydown', key);

    const pts = new Map<number, [number, number]>();
    let moved = 0;
    const local = (e: PointerEvent | WheelEvent) => {
      const r = c.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top] as [number, number];
    };
    const nearest = (x: number, y: number) => {
      const w = conv.current?.(x, y);
      if (!w) return null;
      return (
        game
          .mapView(true)
          .blips.filter((b) => b.label && dist(b.x, b.z, w.x, w.z) * view.current.k < 20)
          .sort((a, b) => dist(a.x, a.z, w.x, w.z) - dist(b.x, b.z, w.x, w.z))[0] ?? null
      );
    };
    const zoom = (f: number, x: number, y: number) => {
      const v = view.current;
      const a = conv.current!(x, y);
      v.k = clamp(v.k * f, 0.32, 2.6);
      v.x = a.x - (x - c.clientWidth / 2) / v.k;
      v.z = a.z - (y - c.clientHeight / 2) / v.k;
    };
    const down = (e: PointerEvent) => {
      pts.set(e.pointerId, local(e));
      moved = 0;
    };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      const [x, y] = local(e);
      if (!p) {
        const b = nearest(x, y);
        hov.current = b?.id ?? null;
        setHover(b?.label ?? null);
        return;
      }
      if (pts.size === 2) {
        const o = [...pts.entries()].find(([i]) => i !== e.pointerId)![1];
        const a = Math.hypot(p[0] - o[0], p[1] - o[1]);
        const b = Math.hypot(x - o[0], y - o[1]);
        if (a > 10) zoom(b / a, (x + o[0]) / 2, (y + o[1]) / 2);
      } else {
        view.current.x -= (x - p[0]) / view.current.k;
        view.current.z -= (y - p[1]) / view.current.k;
      }
      moved += Math.abs(x - p[0]) + Math.abs(y - p[1]);
      pts.set(e.pointerId, [x, y]);
    };
    const up = (e: PointerEvent) => {
      const had = pts.delete(e.pointerId);
      if (!had || moved > 8 || pts.size) return;
      const [x, y] = local(e);
      const b = nearest(x, y);
      const w = b ?? conv.current?.(x, y);
      if (!w) return;
      game.setWaypoint({ x: w.x, z: w.z });
      setSet(true);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const [x, y] = local(e);
      zoom(Math.exp(-e.deltaY * 0.0014), x, y);
    };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', wheel, { passive: false });
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', size);
      window.removeEventListener('keydown', key);
    };
  }, []);

  return (
    <div className="absolute inset-0 bg-[#9fcad4]">
      <canvas ref={ref} className="h-full w-full touch-none" />
      <div className="absolute top-3 left-3 rounded-[9px] bg-ink/85 px-4 py-2.5" style={{ marginLeft: 'env(safe-area-inset-left)' }}>
        <h2 className="font-display text-[24px] leading-none">Navsagar</h2>
        <p className="mt-1 text-[14px]">{hover ?? (set ? 'Route set. Tap elsewhere to change it.' : 'Tap anywhere to set a route.')}</p>
      </div>
      <div className="absolute top-3 right-3 flex gap-2" style={{ marginRight: 'env(safe-area-inset-right)' }}>
        {set && (
          <button
            className="rounded-[9px] bg-ink/85 px-4 text-[15px] font-semibold"
            onClick={() => {
              game.setWaypoint(null);
              setSet(false);
            }}
          >
            Clear route
          </button>
        )}
        <button aria-label="Close map" onClick={() => game.resume()} className="go grid h-12 w-12 place-items-center">
          <Icon name="close" />
        </button>
      </div>
    </div>
  );
}
