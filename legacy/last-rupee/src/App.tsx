import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { game } from './game/game';
import { ui, useUI, writeSettings } from './game/store';
import { Hud, Shout } from './ui/Hud';
import { MapScreen } from './ui/MapScreen';
import { Graphics, Pause, Quit, Receipt, Ticket } from './ui/Papers';
import { Phone } from './ui/Phone';
import { Shop } from './ui/Shop';
import { Talk } from './ui/Talk';
import { Title } from './ui/Title';
import { TouchControls } from './ui/Touch';

let booting: Promise<void> | null = null;

function Broken({ why }: { why: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-ink p-6">
      <div className="slip-both w-full max-w-[430px] px-7 py-9">
        <h1 className="font-display text-[34px] leading-tight">The city didn't load</h1>
        <p className="mt-3 text-[16px] leading-snug">This game needs 3D graphics (WebGL). Turn on hardware acceleration, close other heavy tabs, or try Chrome or Firefox.</p>
        <p className="mt-3 font-receipt text-[12px] break-words text-fade">{why}</p>
        <button
          className="go mt-5 w-full py-3.5 text-[17px]"
          onClick={() => {
            writeSettings({ ...useUI.getState().settings, quality: 'low' });
            location.reload();
          }}
        >
          Try again on Smooth graphics
        </button>
      </div>
    </div>
  );
}

class Guard extends Component<{ children: ReactNode }, { why: string | null }> {
  state = { why: null };
  static getDerivedStateFromError(e: unknown) {
    return { why: e instanceof Error ? e.message : String(e) };
  }
  render() {
    return this.state.why ? <Broken why={this.state.why} /> : this.props.children;
  }
}

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [load, setLoad] = useState(0.02);
  const [why, setWhy] = useState<string | null>(null);
  const screen = useUI((s) => s.screen);
  const touch = useUI((s) => s.touch);
  const fade = useUI((s) => s.fade);

  useEffect(() => {
    booting ??= game.boot(canvas.current!, setLoad);
    booting.catch((e: unknown) => {
      console.error(e);
      setWhy(e instanceof Error ? e.message : String(e));
    });
    // hybrid laptops: switch layouts to whatever was used last
    const seen = (e: PointerEvent) => {
      const t = e.pointerType === 'touch';
      if (e.pointerType !== 'pen' && useUI.getState().touch !== t) ui({ touch: t });
    };
    window.addEventListener('pointerdown', seen, true);
    return () => window.removeEventListener('pointerdown', seen, true);
  }, []);

  if (why) return <Broken why={why} />;
  const play = screen === 'play';
  return (
    <Guard>
      <main className="fixed inset-0 overflow-hidden bg-ink">
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
        {play && touch && <TouchControls />}
        {play && <Hud />}
        {play && <Shout />}
        {screen === 'talk' && <Talk />}
        {screen === 'phone' && <Phone />}
        {screen === 'shop' && <Shop />}
        {screen === 'map' && <MapScreen />}
        {screen === 'pause' && <Pause />}
        {screen === 'quit' && <Quit />}
        {screen === 'graphics' && <Graphics />}
        {screen === 'ticket' && <Ticket />}
        {(screen === 'receipt' || screen === 'ending') && <Receipt />}
        {screen === 'title' && <Title load={load} />}
        <div className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-500" style={{ opacity: fade ? 1 : 0 }} />
      </main>
    </Guard>
  );
}
