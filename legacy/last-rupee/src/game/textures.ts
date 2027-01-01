import * as THREE from 'three';
import { mulberry, type Rand } from './util';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function tex(c: HTMLCanvasElement, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Tileable noise: R white, G medium fbm, B broad fbm. */
export function grainTexture() {
  const N = 256;
  const d = new Uint8Array(N * N * 4);
  const r = mulberry(7);
  const lat = (n: number) => ({ n, a: Float32Array.from({ length: n * n }, () => r()) });
  const at = (l: { n: number; a: Float32Array }, x: number, y: number) => {
    const { n, a } = l;
    const fx = x * n;
    const fy = y * n;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    let tx = fx - x0;
    let ty = fy - y0;
    tx = tx * tx * (3 - 2 * tx);
    ty = ty * ty * (3 - 2 * ty);
    const p = (i: number, j: number) => a[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
    return (p(x0, y0) * (1 - tx) + p(x0 + 1, y0) * tx) * (1 - ty) + (p(x0, y0 + 1) * (1 - tx) + p(x0 + 1, y0 + 1) * tx) * ty;
  };
  const A = [8, 16, 32, 64].map(lat);
  const B = [4, 9, 18].map(lat);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const u = x / N;
      const v = y / N;
      d[i] = r() * 255;
      d[i + 1] = (at(A[0], u, v) * 0.4 + at(A[1], u, v) * 0.28 + at(A[2], u, v) * 0.2 + at(A[3], u, v) * 0.12) * 255;
      d[i + 2] = (at(B[0], u, v) * 0.55 + at(B[1], u, v) * 0.3 + at(B[2], u, v) * 0.15) * 255;
      d[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function asphalt(g: CanvasRenderingContext2D, w: number, h: number, r: Rand) {
  g.fillStyle = '#56565b';
  g.fillRect(0, 0, w, h);
  const im = g.getImageData(0, 0, w, h);
  for (let i = 0; i < im.data.length; i += 4) {
    const n = (r() - 0.5) * 22 + (r() < 0.02 ? 24 : 0);
    im.data[i] += n;
    im.data[i + 1] += n;
    im.data[i + 2] += n;
  }
  g.putImageData(im, 0, 0);
}

function cracks(g: CanvasRenderingContext2D, w: number, h: number, r: Rand, n: number) {
  for (let k = 0; k < n; k++) {
    let x = r() * w;
    let y = r() * h;
    let a = r() * 6.28;
    g.strokeStyle = `rgba(30,30,34,${0.25 + r() * 0.35})`;
    g.lineWidth = 1 + r() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < 9; i++) {
      a += (r() - 0.5) * 1.1;
      x += Math.cos(a) * 22;
      y += Math.sin(a) * 22;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

/** One repeating length of road. Width runs across the canvas. */
export function roadTexture(avenue: boolean) {
  const N = 1024;
  const W = avenue ? 22 : 14;
  const [c, g] = canvas(N, N);
  const r = mulberry(avenue ? 21 : 11);
  const m = N / W;
  asphalt(g, N, N, r);
  for (let k = 0; k < 7; k++) {
    g.fillStyle = r() < 0.5 ? 'rgba(30,30,34,.16)' : 'rgba(140,138,136,.10)';
    g.fillRect(r() * N, r() * N, 60 + r() * 160, 80 + r() * 260);
  }
  // polished wheel tracks
  const lanes = avenue ? [2.4, 6] : [2.1];
  for (const o of lanes) {
    for (const s of [-1, 1]) {
      for (const t of [-0.75, 0.75]) {
        const x = (W / 2 + s * o + t) * m;
        const gr = g.createLinearGradient(x - 0.4 * m, 0, x + 0.4 * m, 0);
        gr.addColorStop(0, 'rgba(25,25,28,0)');
        gr.addColorStop(0.5, 'rgba(25,25,28,.2)');
        gr.addColorStop(1, 'rgba(25,25,28,0)');
        g.fillStyle = gr;
        g.fillRect(x - 0.4 * m, 0, 0.8 * m, N);
      }
    }
  }
  cracks(g, N, N, r, 16);
  // gutters
  for (const x of [0, W - 0.38]) {
    g.fillStyle = 'rgba(168,162,150,.55)';
    g.fillRect(x * m, 0, 0.38 * m, N);
  }
  const rect = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(x * m, y * m, w * m, h * m);
  };
  const yellow = 'rgba(240,184,54,.92)';
  const white = 'rgba(236,234,226,.86)';
  if (avenue) {
    for (let k = 0; k < 3; k++) {
      const y = 2 + k * (W / 3);
      rect(W / 2 + 4.2 - 0.07, y, 0.14, 3, white);
      rect(W / 2 - 4.2 - 0.07, y, 0.14, 3, white);
    }
    rect(W / 2 + 0.72, 0, 0.13, W, yellow);
    rect(W / 2 - 0.85, 0, 0.13, W, yellow);
    rect(W / 2 + 7.9, 0, 0.1, W, white);
    rect(W / 2 - 8, 0, 0.1, W, white);
  } else {
    for (let k = 0; k < 2; k++) rect(W / 2 - 0.08, 2 + k * 7, 0.16, 3, yellow);
    for (let k = 0; k < 2; k++) {
      rect(W - 2.6, 0.4 + k * 7, 2.1, 0.1, white);
      rect(0.5, 0.4 + k * 7, 2.1, 0.1, white);
    }
  }
  // manhole
  g.fillStyle = 'rgba(38,38,42,.9)';
  g.beginPath();
  g.arc((W / 2 + 1.6) * m, 0.62 * N, 0.36 * m, 0, 6.3);
  g.fill();
  g.strokeStyle = 'rgba(120,118,114,.8)';
  g.lineWidth = 3;
  g.stroke();
  return tex(c);
}

export function plainAsphalt() {
  const [c, g] = canvas(512, 512);
  const r = mulberry(5);
  asphalt(g, 512, 512, r);
  cracks(g, 512, 512, r, 9);
  return tex(c);
}

/** Five metres of crossing plus stop line; the incoming lane is on the left half. */
export function crossingTexture(avenue: boolean) {
  const W = avenue ? 22 : 14;
  const [c, g] = canvas(1024, 256);
  const r = mulberry(33);
  asphalt(g, 1024, 256, r);
  const m = 1024 / W;
  const v = 256 / 5;
  g.fillStyle = 'rgba(238,236,228,.9)';
  const n = avenue ? 18 : 11;
  const gap = (W - 1.2) / n;
  // canvas y runs down while v runs up
  for (let k = 0; k < n; k++) g.fillRect((0.6 + gap * (k + 0.22)) * m, 256 - 3.4 * v, gap * 0.56 * m, 2.8 * v);
  g.fillRect(0.5 * m, 256 - 4.6 * v, (W / 2 - (avenue ? 1.4 : 0.7)) * m, 0.42 * v);
  g.globalAlpha = 0.25;
  g.globalCompositeOperation = 'destination-out';
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#4c4c50';
  for (let k = 0; k < 220; k++) g.fillRect(r() * 1024, r() * 256, 2 + r() * 9, 1 + r() * 4);
  g.globalAlpha = 1;
  return tex(c, false);
}

export function pavingTexture() {
  const N = 512;
  const [c, g] = canvas(N, N);
  const r = mulberry(17);
  g.fillStyle = '#d4d0c8';
  g.fillRect(0, 0, N, N);
  const k = 3;
  const s = N / k;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      const v = 200 + r() * 30;
      g.fillStyle = `rgb(${v},${v - 3},${v - 10})`;
      g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
    }
  }
  const im = g.getImageData(0, 0, N, N);
  for (let i = 0; i < im.data.length; i += 4) {
    const n = (r() - 0.5) * 16;
    im.data[i] += n;
    im.data[i + 1] += n;
    im.data[i + 2] += n;
  }
  g.putImageData(im, 0, 0);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = 'rgba(60,56,54,.2)';
    g.beginPath();
    g.arc(r() * N, r() * N, 2 + r() * 4, 0, 6.3);
    g.fill();
  }
  return tex(c);
}

/** Portuguese-style wave paving for the beach promenade. */
export function wavePaving() {
  const N = 512;
  const [c, g] = canvas(N, N);
  const r = mulberry(3);
  const im = g.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const w = (y / N) * 2 + 0.2 * Math.sin((x / N) * Math.PI * 4);
      const dark = ((w % 1) + 1) % 1 < 0.42;
      const n = (r() - 0.5) * 18 + ((x % 13 < 1 || y % 13 < 1) && !dark ? -16 : 0);
      const i = (y * N + x) * 4;
      im.data[i] = (dark ? 92 : 224) + n;
      im.data[i + 1] = (dark ? 98 : 214) + n;
      im.data[i + 2] = (dark ? 108 : 197) + n;
      im.data[i + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  return tex(c);
}

export function planks() {
  const N = 512;
  const [c, g] = canvas(N, N);
  const r = mulberry(9);
  for (let i = 0; i < 16; i++) {
    const v = 0.8 + r() * 0.35;
    g.fillStyle = `rgb(${168 * v},${132 * v},${98 * v})`;
    g.fillRect(0, i * 32, N, 32);
    g.fillStyle = 'rgba(40,26,18,.75)';
    g.fillRect(0, i * 32, N, 2);
    g.strokeStyle = 'rgba(70,48,32,.22)';
    for (let k = 0; k < 5; k++) {
      const y = i * 32 + 4 + r() * 24;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(N * 0.3, y + r() * 5, N * 0.6, y - r() * 5, N, y);
      g.stroke();
    }
  }
  return tex(c);
}

export function glowTexture() {
  const [c, g] = canvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,.5)');
  gr.addColorStop(0.6, 'rgba(255,255,255,.12)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return tex(c, false);
}

/** Headlight throw, lamp end at the bottom of the canvas. */
export function beamTexture() {
  const [c, g] = canvas(128, 256);
  const im = g.createImageData(128, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 128; x++) {
      const t = 1 - y / 255;
      const w = 0.16 + t * 0.34;
      const u = (x / 127 - 0.5) / w;
      const a = Math.max(0, 1 - u * u) ** 1.6 * Math.min(1, t * 9) * (1 - t) ** 1.5;
      const i = (y * 128 + x) * 4;
      im.data[i] = 255;
      im.data[i + 1] = 240;
      im.data[i + 2] = 205;
      im.data[i + 3] = a * 255;
    }
  }
  g.putImageData(im, 0, 0);
  return tex(c, false);
}

export function shadowTexture() {
  const [c, g] = canvas(64, 128);
  const im = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 64; x++) {
      const dx = Math.max(0, Math.abs(x - 31.5) / 32 - 0.5) / 0.5;
      const dy = Math.max(0, Math.abs(y - 63.5) / 64 - 0.62) / 0.38;
      const a = Math.max(0, 1 - Math.hypot(dx, dy));
      im.data[(y * 64 + x) * 4 + 3] = a * a * (3 - 2 * a) * 185;
    }
  }
  g.putImageData(im, 0, 0);
  return tex(c, false);
}

/* ---------- signs ---------- */

interface Sign {
  t: string;
  bg: string;
  fg: string;
  f?: 's' | 'a';
}

/** Named businesses first, then the anonymous ones the generator sprinkles around. */
export const SIGNS: Record<string, Sign> = {
  bo: { t: "BHAU FINANCE", bg: '#5a1f1c', fg: '#f7c948', f: 's' },
  garage: { t: "D'Souza Motors", bg: '#e2703a', fg: '#1b1a1a', f: 's' },
  motel: { t: "SITARAM CHAWL", bg: '#ef8354', fg: '#fff3dc', f: 's' },
  taco: { t: "Bunty's Chai", bg: '#d8432f', fg: '#ffe9b8', f: 's' },
  threads: { t: "RANGREZ TAILORS", bg: '#f4f1ea', fg: '#17181a' },
  laundry: { t: "Dhobi Express", bg: '#2b7fb8', fg: '#ffffff', f: 's' },
  law: { t: "HIGH COURT OF NAVSAGAR", bg: '#d9d2c2', fg: '#4a4336' },
  precinct: { t: "POLICE", bg: '#1d3a63', fg: '#f3f5f8' },
  studio: { t: "SANJEEVANI HOSPITAL", bg: '#2c55b8', fg: '#f5ead6' },
  dealer: { t: 'APEX MOTORS', bg: '#111214', fg: '#ffd21f' },
  tower: { t: "SETHIA", bg: '#15171b', fg: '#d8b56a' },
  teatro: { t: "Regal Cinema", bg: '#7a1533', fg: '#ffd98a', f: 's' },
  arcade: { t: 'Akhada Gym', bg: '#141a3c', fg: '#59f0d8', f: 's' },
  radio: { t: "DHADKAN 98.6", bg: '#1f8f8a', fg: '#fff4d6' },
  hotel: { t: "Hotel Samudra", bg: '#f3a7a0', fg: '#5b1f3a', f: 's' },
  carwash: { t: "Lehar Car Wash", bg: '#1a6fa3', fg: '#fff27a', f: 's' },
  diner: { t: "Irani Café", bg: '#c5303a', fg: '#fdf3e0', f: 's' },
  marlow: { t: "RANE NIWAS", bg: '#6c5a48', fg: '#efe2c6' },
  h1: { t: "SEA GREEN", bg: '#2f9e97', fg: '#fff6e0' },
  h2: { t: "The Marigold", bg: '#f2b632', fg: '#3c2413', f: 's' },
  h3: { t: "OCEANA", bg: '#e86f5b', fg: '#fff7ea' },
  h4: { t: "The Lighthouse", bg: '#3b6fb5', fg: '#fff1c9', f: 's' },
  m1: { t: "MISHTI HOUSE", bg: '#f0d9a8', fg: '#8a3b1c' },
  m2: { t: "Udupi Corner", bg: '#b3202a', fg: '#ffe7a3', f: 's' },
  m3: { t: "CHAABI WALA", bg: '#ffce2e', fg: '#1d1d1d' },
  m4: { t: "Purana Vinyl", bg: '#20242c', fg: '#ff9466', f: 's' },
  m5: { t: "NEW BOMBAY SALON", bg: '#f5f2ec', fg: '#b3262e' },
  m6: { t: "DOSA 88", bg: '#256d4c', fg: '#fbe8b0' },
  m7: { t: "Phool Mahal", bg: '#e8a0b4', fg: '#4a1830', f: 's' },
  m8: { t: "HARDWARE", bg: '#c1552b', fg: '#fff2da' },
  m9: { t: "Raddi Books", bg: '#33533f', fg: '#f3e6c4', f: 's' },
  m10: { t: "KULFI", bg: '#f7b9a8', fg: '#35506e' },
  m11: { t: "MEDICAL STORE", bg: '#f4f6f1', fg: '#1b8a4b' },
  m12: { t: "Vada Pav", bg: '#c9302c', fg: '#fff4d9', f: 's' },
  m13: { t: "CUTTING CHAI", bg: '#3d2a20', fg: '#f1dcb7' },
  m14: { t: "SUPER BAZAAR", bg: '#e4572e', fg: '#fff9e6' },
  m15: { t: "Kathak Classes", bg: '#6b3e75', fg: '#ffe3a9', f: 's' },
  m16: { t: "MACHHI MARKET", bg: '#1f5f7a', fg: '#f3f0df' },
  m17: { t: "Jalebi", bg: '#f49ac1', fg: '#5a2036', f: 's' },
  m18: { t: "CARROM CLUB", bg: '#e9e2d0', fg: '#1f1f1f' },
  m19: { t: "RADIO REPAIR", bg: '#364b5e', fg: '#ffd56b' },
  m20: { t: "Lassi Ghar", bg: '#8aa968', fg: '#23301b', f: 's' },
  w1: { t: "KOLI FREIGHT", bg: '#3e4a50', fg: '#f3b53f' },
  w2: { t: "NAVSAGAR COLD STORE", bg: '#d7dde0', fg: '#274b63' },
  w3: { t: "SETHIA LOGISTICS", bg: '#15171b', fg: '#d8b56a' },
  o1: { t: "BANK OF NAVSAGAR", bg: '#17364a', fg: '#e8edf0' },
  o2: { t: "LIFE MUTUAL", bg: '#e6e1d6', fg: '#3d3a34' },
  o3: { t: "SAGAR TELECOM", bg: '#1c6e8c', fg: '#ffffff' },
};

export type UV4 = [number, number, number, number];

export function signAtlas() {
  const [c, g] = canvas(2048, 2048);
  const uv: Record<string, UV4> = {};
  Object.entries(SIGNS).forEach(([id, s], k) => {
    const x = (k % 4) * 512;
    const y = Math.floor(k / 4) * 128;
    g.fillStyle = s.bg;
    g.fillRect(x, y, 512, 128);
    g.strokeStyle = s.fg;
    g.globalAlpha = 0.55;
    g.lineWidth = 4;
    g.strokeRect(x + 9, y + 9, 494, 110);
    g.globalAlpha = 1;
    g.fillStyle = s.fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = s.f === 's' ? 84 : 86;
    const font = (px: number) => (s.f === 's' ? `${px}px Shrikhand, Georgia, serif` : `800 ${px}px "Archivo Variable", Impact, sans-serif`);
    g.font = font(size);
    const w = g.measureText(s.t).width;
    if (w > 452) size *= 452 / w;
    g.font = font(size);
    g.fillText(s.t, x + 256, y + 66);
    uv[id] = [x / 2048, 1 - (y + 128) / 2048, (x + 512) / 2048, 1 - y / 2048];
  });
  return { tex: tex(c, false), uv };
}

export interface Ad {
  img?: string;
  bg: string;
  fg: string;
  a: string;
  b: string;
}

export const ADS: Ad[] = [
  { img: 'kiara', bg: '#7a1d55', fg: '#fff0f8', a: 'Kiara Mehta', b: 'Aakhri Raat. In cinemas now.' },
  { img: 'rohan', bg: '#4a4e57', fg: '#f4efe4', a: 'Khurana Group', b: 'We are building your view.' },
  { img: 'ananya', bg: '#123c9a', fg: '#eef4ff', a: 'Midnight Ananya', b: 'Radio Dhadkan 98.6' },
  { img: 'bunty', bg: '#e0b24c', fg: '#221a06', a: 'Chai kya?', b: 'Bunty’s. Behind Tilak Road.' },
  { bg: '#131417', fg: '#ffd21f', a: 'Apex Motors', b: 'You can’t afford it. Yet.' },
  { bg: '#e0701a', fg: '#fff6e3', a: 'Limbu Cola', b: 'Tastes like summer exams.' },
  { img: 'tanya', bg: '#0d5a40', fg: '#f0fbf6', a: 'Hotel Samudra', b: 'You’ll want to be let in.' },
  { bg: '#1d6f9c', fg: '#fff0cf', a: 'Navsagar', b: 'Horn OK Please' },
];

export function adAtlas(images: Record<string, HTMLImageElement>) {
  const [c, g] = canvas(1024, 1024);
  const uv: UV4[] = [];
  ADS.forEach((ad, k) => {
    const x = (k % 2) * 512;
    const y = Math.floor(k / 2) * 256;
    let bg = ad.bg;
    const im = ad.img ? images[ad.img] : undefined;
    if (im && im.naturalWidth) {
      g.drawImage(im, 0, 0, im.naturalWidth, im.naturalWidth, x + 256, y, 256, 256);
      const d = g.getImageData(x + 262, y + 6, 1, 1).data;
      bg = `rgb(${d[0]},${d[1]},${d[2]})`;
      g.fillStyle = bg;
      g.fillRect(x, y, 258, 256);
    } else {
      g.fillStyle = bg;
      g.fillRect(x, y, 512, 256);
    }
    const wide = im ? 236 : 460;
    g.fillStyle = ad.fg;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const words = im ? ad.a.split(' ') : [ad.a];
    const lines: string[] = [];
    for (const w of words) {
      const last = lines[lines.length - 1];
      if (last && (last + ' ' + w).length < 9) lines[lines.length - 1] = last + ' ' + w;
      else lines.push(w);
    }
    let size = im ? 62 : 88;
    g.font = `${size}px Shrikhand, Georgia, serif`;
    const mw = Math.max(...lines.map((l) => g.measureText(l).width));
    if (mw > wide) size *= wide / mw;
    g.font = `${size}px Shrikhand, Georgia, serif`;
    lines.forEach((l, i) => g.fillText(l, x + 22, y + (im ? 74 : 128) + i * size * 0.98));
    let sub = 28;
    g.font = `600 ${sub}px "Archivo Variable", Arial, sans-serif`;
    const sw = g.measureText(ad.b).width;
    if (sw > wide) sub *= wide / sw;
    g.font = `600 ${sub}px "Archivo Variable", Arial, sans-serif`;
    g.fillText(ad.b, x + 24, y + 222);
    uv.push([x / 1024, 1 - (y + 256) / 1024, (x + 512) / 1024, 1 - y / 1024]);
  });
  return { tex: tex(c, false), uv };
}

/** White letters on nothing, for the hillside. */
export function hillLetters() {
  const [c, g] = canvas(1024, 160);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 150px "Archivo Variable", Impact, sans-serif';
  const w = g.measureText('NAVSAGAR').width;
  g.setTransform(980 / w, 0, 0, 1, 512, 86);
  g.fillText('NAVSAGAR', 0, 0);
  return tex(c, false);
}
