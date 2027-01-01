import { BEACH_Z, BLOCKS, DOCK_X, DOCK_Z, EAST, HZ, NORTH, PIER, PLACES, SOUTH, VX, WEST, footprints, streets, type PlaceId } from './layout';
import type { Pt } from './util';

/** World rectangle covered by the drawn map. */
export const MAP = { x0: -640, z0: -520, x1: 640, z1: 640, k: 1.3 };

let base: HTMLCanvasElement | null = null;

/** The folded paper map from Veer's pocket, drawn once. */
export function baseMap(): HTMLCanvasElement {
  if (base) return base;
  const { x0, z0, x1, z1, k } = MAP;
  const c = document.createElement('canvas');
  c.width = (x1 - x0) * k;
  c.height = (z1 - z0) * k;
  const g = c.getContext('2d')!;
  g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k);
  g.fillStyle = '#9fcad4';
  g.fillRect(x0, z0, x1 - x0, z1 - z0);
  g.fillStyle = '#c3cf9f';
  g.fillRect(WEST - 10, z0, EAST - WEST + 24, NORTH - z0);
  g.fillStyle = '#f2dfb0';
  g.fillRect(WEST - 10, SOUTH, DOCK_X - WEST + 10, BEACH_Z + 32 - SOUTH);
  g.fillStyle = '#fbfaf5';
  g.fillRect(WEST - 10, NORTH - 9, EAST - WEST + 24, SOUTH - NORTH + 9);
  g.fillRect(DOCK_X, SOUTH, EAST + 14 - DOCK_X, DOCK_Z - SOUTH);
  const land: Record<string, string> = { P: '#bdd79c', V: '#dfe6c4', C: '#e6e1cf', W: '#dcdad2', Y: '#d4d3cc', D: '#e2e0da', H: '#f1e3cd', M: '#f0e3c6' };
  for (const b of BLOCKS) {
    g.fillStyle = land[b.kind] ?? '#e8e4d6';
    g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
  }
  g.fillStyle = '#c9c2ae';
  for (const [a, b, d, e] of footprints) if (e < DOCK_Z) g.fillRect(a, b, d - a, e - b);
  g.fillStyle = '#9fcad4';
  g.beginPath();
  g.ellipse(-56, -254, 30, 22, 0, 0, 7);
  g.fill();
  g.strokeStyle = '#f6d873';
  g.lineWidth = 9;
  for (const e of streets) {
    if (e.w < 20) continue;
    g.beginPath();
    g.moveTo(e.a.x, e.a.z);
    g.lineTo(e.b.x, e.b.z);
    g.stroke();
  }
  g.fillStyle = '#d9b98a';
  g.fillRect(PIER.x0, SOUTH, PIER.x1 - PIER.x0, PIER.z1 - SOUTH);
  g.fillRect(PIER.X0, PIER.z1, PIER.X1 - PIER.X0, PIER.Z1 - PIER.z1);
  base = c;
  return c;
}

export interface Blip {
  x: number;
  z: number;
  color: string;
  icon: Icon;
  /** clamp to the edge of the minimap when out of range */
  pin?: boolean;
  id?: string;
  label?: string;
  r?: number;
}
export type Icon = 'dot' | 'goal' | 'cop' | 'car' | 'shop' | 'heart' | 'home' | 'flag' | 'rival' | 'hide';

export const SHOP_BLIPS: [PlaceId, string][] = [
  ['garage', 'Garage'],
  ['threads', 'Tailor and barber'],
  ['dealer', 'Apex Motors'],
  ['motel', 'Home'],
];

function drawBlip(g: CanvasRenderingContext2D, b: Blip, x: number, y: number, s: number, t: number) {
  g.save();
  g.translate(x, y);
  g.lineWidth = 1.6 * s;
  g.strokeStyle = '#14171b';
  g.fillStyle = b.color;
  switch (b.icon) {
    case 'goal': {
      const p = 1 + Math.sin(t * 5) * 0.12;
      g.scale(p, p);
      g.rotate(Math.PI / 4);
      g.beginPath();
      g.rect(-5.4 * s, -5.4 * s, 10.8 * s, 10.8 * s);
      g.fill();
      g.stroke();
      break;
    }
    case 'cop':
      g.fillStyle = Math.sin(t * 14) > 0 ? '#e0342b' : '#2a6bff';
      g.beginPath();
      g.arc(0, 0, 4.6 * s, 0, 7);
      g.fill();
      g.stroke();
      break;
    case 'rival':
      g.beginPath();
      g.moveTo(0, -6 * s);
      g.lineTo(5.4 * s, 4.6 * s);
      g.lineTo(-5.4 * s, 4.6 * s);
      g.closePath();
      g.fill();
      g.stroke();
      break;
    case 'heart':
      g.beginPath();
      g.arc(0, 0, 6 * s, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(0, -1.6 * s, 1.9 * s, 0, 7);
      g.arc(0, 4 * s, 3 * s, Math.PI, 0);
      g.fill();
      break;
    case 'car':
      g.beginPath();
      g.roundRect(-3.6 * s, -5.6 * s, 7.2 * s, 11.2 * s, 2 * s);
      g.fill();
      g.stroke();
      break;
    case 'hide':
      g.beginPath();
      g.arc(0, 0, 7 * s, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = '#fff';
      g.font = `800 ${10 * s}px "Archivo Variable", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('H', 0, 0.5);
      break;
    case 'flag':
    case 'shop':
    case 'home':
      g.beginPath();
      g.roundRect(-4.8 * s, -4.8 * s, 9.6 * s, 9.6 * s, 2.2 * s);
      g.fill();
      g.stroke();
      break;
    default:
      g.beginPath();
      g.arc(0, 0, 3.8 * s, 0, 7);
      g.fill();
      g.stroke();
  }
  g.restore();
}

function strokeRoute(g: CanvasRenderingContext2D, path: Pt[], w: number) {
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = '#d92b2b';
  g.lineWidth = w;
  g.beginPath();
  path.forEach((p, i) => (i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z)));
  g.stroke();
}

export interface MapView {
  x: number;
  z: number;
  h: number;
  path: Pt[] | null;
  blips: Blip[];
  t: number;
  /** where the police are looking */
  zone?: { x: number; z: number; r: number; hot: boolean } | null;
}

function search(g: CanvasRenderingContext2D, v: MapView, k: number) {
  const z = v.zone;
  if (!z) return;
  g.beginPath();
  g.arc(z.x, z.z, z.r, 0, 7);
  g.fillStyle = z.hot ? 'rgba(217,43,43,.28)' : 'rgba(217,43,43,.15)';
  g.fill();
  g.lineWidth = 3 / k;
  g.strokeStyle = '#d92b2b';
  g.stroke();
}

function arrow(g: CanvasRenderingContext2D, s: number) {
  g.beginPath();
  g.moveTo(0, -9 * s);
  g.lineTo(6.6 * s, 7 * s);
  g.lineTo(0, 3.6 * s);
  g.lineTo(-6.6 * s, 7 * s);
  g.closePath();
  g.fillStyle = '#14171b';
  g.fill();
  g.lineWidth = 1.8 * s;
  g.strokeStyle = '#fff';
  g.stroke();
}

/** Heading-up minimap. `yaw` is the camera heading. */
export function drawMini(g: CanvasRenderingContext2D, w: number, h: number, v: MapView, yaw: number, zoom: number, dpr: number) {
  const m = baseMap();
  const cx = w / 2;
  const cy = h * 0.62;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#9fcad4';
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(cx, cy);
  // heading h points along (sin h, cos h) in x,z; turn that to screen-up
  g.rotate(yaw + Math.PI);
  g.scale(zoom, zoom);
  g.translate(-v.x, -v.z);
  g.drawImage(m, MAP.x0, MAP.z0, MAP.x1 - MAP.x0, MAP.z1 - MAP.z0);
  search(g, v, zoom);
  if (v.path) strokeRoute(g, [{ x: v.x, z: v.z }, ...v.path.slice(1)], 5.2 / zoom);
  g.restore();
  const s = Math.sin(yaw + Math.PI);
  const c = Math.cos(yaw + Math.PI);
  for (const b of v.blips) {
    const dx = (b.x - v.x) * zoom;
    const dz = (b.z - v.z) * zoom;
    let x = cx + dx * c - dz * s;
    let y = cy + dx * s + dz * c;
    const pad = 9;
    const out = x < pad || x > w - pad || y < pad || y > h - pad;
    if (out) {
      if (!b.pin) continue;
      const k = Math.min(...[(x < cx ? pad - cx : w - pad - cx) / (x - cx || 1e-6), (y < cy ? pad - cy : h - pad - cy) / (y - cy || 1e-6)].map(Math.abs));
      x = cx + (x - cx) * k;
      y = cy + (y - cy) * k;
    }
    drawBlip(g, b, x, y, b.r ?? 1, v.t);
  }
  g.save();
  g.translate(cx, cy);
  g.rotate(yaw - v.h);
  arrow(g, 0.95);
  g.restore();
}

/** North-up full map. Returns the transform so taps can be turned into places. */
export function drawFull(g: CanvasRenderingContext2D, w: number, h: number, v: MapView, view: { x: number; z: number; k: number }, dpr: number, hover: string | null) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#9fcad4';
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h / 2);
  g.scale(view.k, view.k);
  g.translate(-view.x, -view.z);
  g.drawImage(baseMap(), MAP.x0, MAP.z0, MAP.x1 - MAP.x0, MAP.z1 - MAP.z0);
  search(g, v, view.k);
  if (v.path) strokeRoute(g, [{ x: v.x, z: v.z }, ...v.path.slice(1)], 5 / view.k);
  g.restore();
  const X = (x: number) => w / 2 + (x - view.x) * view.k;
  const Y = (z: number) => h / 2 + (z - view.z) * view.k;
  // fold lines
  g.strokeStyle = 'rgba(20,23,27,.09)';
  g.lineWidth = 1;
  for (const f of [-320, 0, 320]) {
    g.beginPath();
    g.moveTo(X(f), 0);
    g.lineTo(X(f), h);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const names: [string, number, number][] = [
    ['Girgaon Lanes', -386, -330], ['Crawford Bazaar', -386, 70], ['Marine Drive', -340, 340], ['Rani Bagh', -56, -310], ['Fort', 60, -385], ['Mint District', 92, -20], ['Malabar Heights', 400, -300], ['Koli Docks', 428, 170], ['Chowpatty', -330, 432],
  ];
  g.font = `${Math.max(12, 21 * view.k)}px Shrikhand, serif`;
  for (const [n, x, z] of names) {
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(251,250,245,.85)';
    g.strokeText(n, X(x), Y(z));
    g.fillStyle = '#3c4a57';
    g.fillText(n, X(x), Y(z));
  }
  if (view.k > 0.95) {
    g.font = '600 10px "Archivo Variable", sans-serif';
    g.fillStyle = '#7b7768';
    for (const l of HZ) g.fillText(l.name, X((VX[2].p + VX[3].p) / 2), Y(l.p));
    for (const l of VX) {
      g.save();
      g.translate(X(l.p), Y((HZ[6].p + HZ[7].p) / 2));
      g.rotate(-Math.PI / 2);
      g.fillText(l.name, 0, 0);
      g.restore();
    }
  }
  for (const b of v.blips) {
    const x = X(b.x);
    const y = Y(b.z);
    drawBlip(g, b, x, y, (b.r ?? 1) * 1.35, v.t);
    if (b.label && (hover === b.id || view.k > 0.85)) {
      g.font = '700 12px "Archivo Variable", sans-serif';
      g.lineWidth = 3.5;
      g.strokeStyle = '#fbfaf5';
      g.strokeText(b.label, x, y - 16);
      g.fillStyle = '#14171b';
      g.fillText(b.label, x, y - 16);
    }
  }
  g.save();
  g.translate(X(v.x), Y(v.z));
  g.rotate(Math.PI - v.h);
  arrow(g, 1.25);
  g.restore();
  return { toWorld: (px: number, py: number) => ({ x: (px - w / 2) / view.k + view.x, z: (py - h / 2) / view.k + view.z }) };
}

export const placePoint = (id: PlaceId) => ({ x: PLACES[id].x, z: PLACES[id].z });
