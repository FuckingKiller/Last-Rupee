import { useEffect, useState, type ReactNode } from 'react';
import { SPECS } from '../game/cars';
import { game } from '../game/game';
import { toast, useUI } from '../game/store';
import { BIZ, CARS, CAST, CUTS, GLOW, GLOW_CATS, OUTFITS, PAINTS, UPGRADES, carName, clock, type GlowCat, type StarId, type UpId } from '../game/story';
import { cash } from '../game/util';
import { Icon } from './icons';

const TITLES = { threads: 'Rangrez Tailors', garage: 'D’Souza Motors', dealer: 'Apex Motors', home: 'Room 7, home', biz: 'For sale', glow: 'Her look' };

function Row({ name, note, price, state, lock, onBuy, onPeek, children }: { name: string; note: string; price: number; state?: string; lock?: string; onBuy: () => void; onPeek?: () => void; children?: ReactNode }) {
  const money = useUI((s) => s.cash);
  const can = money >= price;
  return (
    <li className="dash py-3 first:border-0" onPointerEnter={onPeek} onFocus={onPeek}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-[17px] leading-tight font-bold">{name}</h3>
          <p className="mt-0.5 text-[14px] leading-snug text-fade">{note}</p>
          {children}
        </div>
        <button
          onClick={() => {
            onPeek?.();
            onBuy();
          }}
          disabled={state === 'on' || state === 'max' || !!lock || (!state && !can)}
          className="go min-h-11 min-w-[92px] shrink-0 px-3 text-[15px] tabular-nums"
        >
          {lock ? lock : state === 'on' ? 'In use' : state === 'own' ? 'Use' : state === 'max' ? 'Maxed' : price ? cash(price) : 'Free'}
        </button>
      </div>
    </li>
  );
}

function Bar({ label, v }: { label: string; v: number }) {
  return (
    <div className="flex items-center gap-2 text-[12.5px]">
      <span className="w-14 text-fade">{label}</span>
      <span className="h-[6px] flex-1 overflow-hidden rounded-full bg-ink/12">
        <span className="block h-full rounded-full bg-ink" style={{ width: `${Math.min(100, v * 100)}%` }} />
      </span>
    </div>
  );
}

function Threads() {
  const S = game.save;
  return (
    <>
      <h3 className="mt-2 text-[15px] font-bold text-fade">Clothes</h3>
      <ul>
        {OUTFITS.map((o) => (
          <Row key={o.id} name={o.name} note={o.note + (o.respect && !S.outfits.includes(o.id) ? ` Reputation +${o.respect}.` : '')} price={game.wearPrice(o.price)} state={S.outfit === o.id ? 'on' : S.outfits.includes(o.id) ? 'own' : undefined} onPeek={() => game.tryOn(o.id, S.cut)} onBuy={() => game.buyOutfit(o.id)} />
        ))}
      </ul>
      <h3 className="mt-3 text-[15px] font-bold text-fade">The barber at the back</h3>
      <ul>
        {CUTS.map((o) => (
          <Row key={o.id} name={o.name} note={o.note + (o.respect && !S.cuts.includes(o.id) ? ` Reputation +${o.respect}.` : '')} price={o.price} state={S.cut === o.id ? 'on' : S.cuts.includes(o.id) ? 'own' : undefined} onPeek={() => game.tryOn(S.outfit, o.id)} onBuy={() => game.buyCut(o.id)} />
        ))}
      </ul>
    </>
  );
}

function Dealer() {
  const S = game.save;
  return (
    <ul>
      {CARS.filter((c) => c.id !== 'rani' || S.cars.includes('rani')).map((c) => {
        const q = SPECS[c.id];
        return (
          <Row key={c.id} name={c.name} note={c.note} price={c.price} lock={!S.cars.includes(c.id) && S.respect < c.rep ? `${c.rep} rep` : undefined} state={S.car === c.id ? 'on' : S.cars.includes(c.id) ? 'own' : undefined} onPeek={() => game.showCar(c.id)} onBuy={() => game.buyCar(c.id)}>
            {!S.cars.includes(c.id) && <p className="mt-0.5 text-[14px] font-semibold">{c.price.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}</p>}
            <div className="mt-2 w-44 space-y-1">
              <Bar label="Speed" v={q.top / 60} />
              <Bar label="Pull" v={q.acc / 23} />
              <Bar label="Grip" v={q.grip / 34} />
            </div>
          </Row>
        );
      })}
    </ul>
  );
}

function Garage() {
  const S = game.save;
  const own = game.own;
  const money = useUI((s) => s.cash);
  const fix = game.repairPrice();
  const paint = game.price(700, 'garage');
  if (!S.cars.length) return <p className="py-6 text-[16px]">Bring something with wheels and Roxy will take a look.</p>;
  return (
    <>
      <div className="flex items-center justify-between gap-4 py-3">
        <div>
          <h3 className="text-[17px] font-bold">{carName(S.car)}</h3>
          <p className="text-[14px] text-fade">Bodywork {Math.round(own ? (own.hp / own.spec.hp) * 100 : 100)}%. A repair also loses the police.</p>
        </div>
        <button className="go min-h-11 min-w-[92px] px-3 text-[15px]" disabled={!own || fix > money || (fix < 1 && !useUI.getState().stars)} onClick={() => game.repair()}>
          {fix < 1 ? 'Good' : `Fix ${cash(fix)}`}
        </button>
      </div>
      <ul>
        {(Object.keys(UPGRADES) as UpId[]).map((u) => {
          const n = S.ups[S.car]?.[u] ?? 0;
          return (
            <Row key={u} name={UPGRADES[u].name} note={UPGRADES[u].note} price={game.upgradePrice(u)} state={n >= 3 ? 'max' : undefined} onBuy={() => game.upgrade(u)}>
              <div className="mt-1.5 flex gap-1" role="img" aria-label={`Stage ${n} of 3`}>
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`h-2 w-7 rounded-[2px] ${i < n ? 'bg-cash' : 'bg-ink/15'}`} />
                ))}
              </div>
            </Row>
          );
        })}
      </ul>
      <div className="dash py-3">
        <h3 className="text-[17px] font-bold">Respray, {cash(paint)}</h3>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {PAINTS.map((p) => (
            <button key={p} aria-label={`Paint ${p}`} disabled={money < paint} onPointerEnter={() => game.showCar(S.car, p)} onClick={() => game.repaint(p)} className="h-10 w-10 rounded-[7px] border-2 border-ink/25 hover:border-ink disabled:opacity-40" style={{ background: p }} />
          ))}
        </div>
      </div>
      {S.people.roxy.met && (
        <button className="dash w-full py-3 text-left text-[15px] font-bold underline underline-offset-2" onClick={() => game.greet('roxy')}>
          Talk to Roxy
        </button>
      )}
    </>
  );
}

function Home() {
  const hour = useUI((s) => s.hour);
  const morning = hour < 6 ? 7 - hour : 31 - hour;
  return (
    <div className="space-y-3 py-3 text-[16px] leading-snug">
      <p>One bed, one window, and a wall that knows all your business. It’s {clock(hour)}.</p>
      <button className="go w-full py-4 text-[18px]" onClick={() => game.sleep(morning)}>
        Sleep till seven
      </button>
      <button className="w-full rounded-[8px] border-2 border-ink py-3 text-[16.5px] font-bold hover:bg-marker" onClick={() => game.sleep(3)}>
        Rest for three hours
      </button>
      <p className="text-fade">Either one heals you and gets your ride repaired. You don’t have to sleep to save: the game saves itself as you play, and you can keep three saves of your own from the pause menu.</p>
    </div>
  );
}

/** She stands there while you both decide. What she isn’t ready for, she’ll tell you. */
function Glow() {
  const id = useUI((s) => s.shop?.who) as StarId;
  const [cat, setCat] = useState<GlowCat>('outfit');
  const r = game.save.people[id];
  return (
    <>
      <div className="mt-1 flex items-center gap-2 text-[13.5px]">
        <span className="shrink-0 text-fade">How ready {CAST[id].name.split(' ')[0]} feels</span>
        <span className="h-[7px] flex-1 overflow-hidden rounded-full bg-ink/12">
          <span className="block h-full rounded-full bg-[#e0447c]" style={{ width: `${Math.max(3, r.conf)}%` }} />
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(Object.keys(GLOW_CATS) as GlowCat[]).map((c) => (
          <button key={c} disabled={(c === 'ink' || c === 'pierce') && !game.save.people.roxy.met} title={(c === 'ink' || c === 'pierce') && !game.save.people.roxy.met ? 'You need to know Roxy first' : undefined} onClick={() => setCat(c)} aria-pressed={cat === c} className={`min-h-10 rounded-[7px] border-2 px-2.5 text-[14px] font-semibold disabled:opacity-40 ${cat === c ? 'border-ink bg-marker' : 'border-ink/20 hover:border-ink'}`}>
            {GLOW_CATS[c]}
          </button>
        ))}
      </div>
      {!game.save.people.roxy.met && <p className="mt-2 text-[13.5px] text-fade">Tattoos and piercings open once you know Roxy.</p>}
      <ul className="mt-1">
        {GLOW.filter((g) => g.cat === cat).map((g) => {
          const mine = g.n === 0 || r.have.includes(g.id);
          return (
            <Row key={g.id} name={g.name} note={g.note} price={game.glowPrice(g)} state={r.glow[cat] === g.n ? 'on' : mine ? 'own' : undefined} onPeek={() => game.tryGlow(id, g)} onBuy={() => game.buyGlow(id, g)}>
              {!mine && r.conf < g.bold && <p className="mt-0.5 text-[13.5px] font-semibold text-pen">She may not be ready for this</p>}
            </Row>
          );
        })}
      </ul>
    </>
  );
}

function Business() {
  const b = useUI((s) => s.shop?.biz)!;
  const own = game.save.biz.includes(b);
  const q = BIZ[b];
  return own ? (
    <p className="py-6 text-[16px] leading-snug">
      {q.name} is yours. It pays {cash(q.per)} every midnight.
    </p>
  ) : (
    <ul>
      <Row name={q.name} note={`${q.note} Pays ${cash(q.per)} every midnight.`} price={q.price} onBuy={() => game.buyBiz(b) && toast(`${q.name} is yours`, 'good')} />
    </ul>
  );
}

export function Shop() {
  const shop = useUI((s) => s.shop);
  const money = useUI((s) => s.cash);
  useUI((s) => s.rev);
  const [, force] = useState(0);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') game.resume();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  if (!shop) return null;
  return (
    <div className="pointer-events-none absolute inset-0 flex justify-end p-5 max-sm:items-end max-sm:p-0 [@media(max-height:560px)]:p-0">
      <div className="slip-both a-slide pointer-events-auto flex h-full w-[430px] flex-col px-6 pt-7 pb-6 max-sm:h-[60%] max-sm:w-full max-sm:px-4 [@media(max-height:560px)]:w-[min(430px,56%)] [@media(max-height:560px)]:px-4 [@media(max-height:560px)]:pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[30px] leading-none max-sm:text-[24px]">{TITLES[shop.id]}</h2>
            <p className="mt-1.5 text-[15px] font-semibold">You have {cash(money)}</p>
          </div>
          <button aria-label="Leave" onClick={() => game.resume()} className="grid h-11 w-11 place-items-center rounded-full hover:bg-ink/10">
            <Icon name="close" />
          </button>
        </div>
        <div className="scroll mt-2 flex-1 pr-1" onClick={() => force((n) => n + 1)}>
          {shop.id === 'threads' && <Threads />}
          {shop.id === 'dealer' && <Dealer />}
          {shop.id === 'garage' && <Garage />}
          {shop.id === 'home' && <Home />}
          {shop.id === 'biz' && <Business />}
          {shop.id === 'glow' && <Glow />}
        </div>
      </div>
    </div>
  );
}
