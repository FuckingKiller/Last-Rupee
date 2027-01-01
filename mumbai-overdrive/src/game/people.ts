import {sculpt,costume} from './roles'
import * as THREE from 'three';
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import binUrl from '../assets/people/people.bin?url';
import { U } from './shared';

/**
 * Real human bodies. One anatomical mesh is shaped into every person, clothes and hair are fitted to
 * that shape, and each face is bent to match its own portrait. Built by the scripts in tools/.
 */
const TEX = import.meta.glob('../assets/people/tex/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

type Ref = [number, number, 'i16' | 'u16' | 'u8'];
interface Item {
  k: 'hair' | 'cloth' | 'shoe' | 'metal' | 'lash' | 'teeth';
  i: Ref;
  w: Ref;
  ws: number;
  d: Ref;
  ds: number;
  sc: ([number, number, number] | null)[];
  rv: Ref;
  uv: Ref;
  idx: Ref;
  idx1: Ref;
  z?: Ref;
  dl: [number, number][];
  t?: number;
  n?: number;
  a?: number;
}
interface Shape {
  g: 'female' | 'male';
  d: Ref;
  s: number;
  tint: [number, number, number];
  fm: number[];
  eye: [number, number, number, number][];
}
interface Clip {
  f: number;
  o: number;
  loop: number;
  speed: number;
  rest: string;
}
interface Meta {
  bones: { n: string; p: number; j: number[] }[];
  wi: Ref;
  ww: Ref;
  body: { rv: Ref; uv: Ref; idx: Ref; idx1: Ref };
  morphs: Record<string, { i: Ref; d: Ref; s: number }>;
  mean_female: { d: Ref; s: number };
  mean_male: { d: Ref; s: number };
  shapes: Record<string, Shape>;
  items: Record<string, Item>;
  anim: { clips: Record<string, Clip>; rest: Record<string, Record<string, [number, number, number]>>; bn: string[]; fps: number; data: Ref };
}

let M: Meta;
let raw: Uint8Array;
let base = 0;
const cache = new Map<number, Int16Array | Uint16Array | Uint8Array>();
function get(r: Ref) {
  const hit = cache.get(r[0]);
  if (hit) return hit;
  const [o, n, t] = r;
  const p = base + o;
  let out: Int16Array | Uint16Array | Uint8Array;
  if (t === 'u8') out = raw.subarray(p, p + n);
  else {
    out = t === 'i16' ? new Int16Array(n) : new Uint16Array(n);
    for (let i = 0; i < n; i++) out[i] = raw[p + i] | (raw[p + n + i] << 8);
  }
  cache.set(o, out);
  return out;
}
export const meta = () => M;
export const clipData = () => get(M.anim.data) as Int16Array;

/** Data links are read by hand: some browsers refuse to fetch them. */
export async function bytes(url: string): Promise<Uint8Array> {
  if (!url.startsWith('data:')) return new Uint8Array(await (await fetch(url)).arrayBuffer());
  const s = atob(url.slice(url.indexOf(',') + 1));
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

const images = new Map<string, HTMLImageElement>();
const textures = new Map<string, THREE.Texture>();
let env: THREE.Texture | null = null;

export async function loadPeople(renderer: THREE.WebGLRenderer | null, progress: (t: number) => void) {
  raw = unzlibSync(await bytes(binUrl));
  const n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true);
  M = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n)));
  base = 4 + n;
  progress(0.3);
  let done = 0;
  const all = Object.entries(TEX);
  await Promise.all(
    all.map(
      ([k, url]) =>
        new Promise<void>((ok) => {
          const im = new Image();
          const fin = () => {
            progress(0.3 + (0.7 * ++done) / all.length);
            ok();
          };
          im.onload = fin;
          im.onerror = fin;
          im.src = url;
          images.set(k.slice(k.lastIndexOf('/') + 1, -5), im);
        }),
    ),
  );
  if (!renderer) return;
  // a soft sky and three light panels: what skin, hair and satin reflect
  const room = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(10, 24, 16),
    new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ vec3 c=mix(vec3(.32,.27,.23),vec3(.62,.72,.9),smoothstep(-.25,.65,d.y)); c+=vec3(1.,.86,.66)*pow(max(dot(normalize(d),normalize(vec3(.6,.35,.7))),0.),7.)*2.6; c+=vec3(.75,.85,1.)*pow(max(dot(normalize(d),normalize(vec3(-.9,.3,.1))),0.),14.)*2.2; gl_FragColor=vec4(c,1.); }' }),
  );
  room.add(dome);
  const pm = new THREE.PMREMGenerator(renderer);
  env = pm.fromScene(room, 0.03).texture;
  pm.dispose();
}
export const image = (n: string) => images.get(n);

function tex(name: string, srgb = true) {
  const key = name + srgb;
  let t = textures.get(key);
  if (!t) {
    t = new THREE.Texture(images.get(name));
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    t.wrapS = t.wrapT = name.startsWith('face_') ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.needsUpdate = true;
    textures.set(key, t);
  }
  return t;
}

/* ---------- shaping ---------- */

const shapes = new Map<string, Float32Array>();
function shape(id: string) {
  let V = shapes.get(id);
  if (V) return V;
  const S = M.shapes[id];
  const m = S.g === 'female' ? M.mean_female : M.mean_male;
  const a = get(m.d);
  const d = get(S.d);
  V = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) V[i] = a[i] * m.s + d[i] * S.s;
  shapes.set(id, V);
  return V;
}
const dense = new Map<string, Float32Array>();
export const MORPHS = ['blink', 'open', 'smile', 'sad', 'pucker', 'wide', 'browUp', 'browDown', 'innerUp', 'squint', 'press'] as const;
export type Morph = (typeof MORPHS)[number];
function morph(n: string) {
  let D = dense.get(n);
  if (D) return D;
  const m = M.morphs[n];
  const i = get(m.i);
  const d = get(m.d);
  D = new Float32Array(19158 * 3);
  for (let k = 0; k < i.length; k++) for (let c = 0; c < 3; c++) D[i[k] * 3 + c] = d[k * 3 + c] * m.s;
  dense.set(n, D);
  return D;
}

function fit(it: Item, V: Float32Array, scale = true) {
  const i = get(it.i);
  const w = get(it.w);
  const d = get(it.d);
  const n = i.length / 3;
  const P = new Float32Array(n * 3);
  const s = [0, 1, 2].map((c) => {
    const q = it.sc[c];
    return q && scale ? Math.abs(V[q[0] * 3 + c] - V[q[1] * 3 + c]) / q[2] : 1;
  });
  for (let k = 0; k < n; k++)
    for (let c = 0; c < 3; c++) {
      let x = scale ? d[k * 3 + c] * it.ds * s[c] : 0;
      for (let q = 0; q < 3; q++) x += V[i[k * 3 + q] * 3 + c] * w[k * 3 + q] * it.ws;
      P[k * 3 + c] = x;
    }
  return P;
}
function normals(P: Float32Array, rv: ArrayLike<number>, idx: ArrayLike<number>) {
  const N = new Float32Array(P.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = rv[idx[t]] * 3;
    const b = rv[idx[t + 1]] * 3;
    const c = rv[idx[t + 2]] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const q of [a, b, c]) (N[q] += x), (N[q + 1] += y), (N[q + 2] += z);
  }
  for (let i = 0; i < N.length; i += 3) {
    const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
    (N[i] /= l), (N[i + 1] /= l), (N[i + 2] /= l);
  }
  return N;
}

/* ---------- materials ---------- */

export interface Wear {
  id: string;
  color?: string;
  /** trousers, when they come with the shirt */
  color2?: string;
  rough?: number;
  /** millimetres pushed out, to sit over what is underneath */
  puff?: number;
}
export interface Look {
  role?: string;
  shape: string;
  /** face texture, when it is not the shape's own */
  face?: string;
  iris?: string;
  hair?: string;
  hairColor?: string;
  wear: Wear[];
  ink?: 0 | 1 | 2;
  pin?: boolean;
  bangles?: string;
  tall?: number;
}

let inkTex: THREE.Texture | null = null;
/** Tattoo flash: a full sleeve of roses, waves and leaves on the left, one small piece on the right. */
function inkArt() {
  if (inkTex) return inkTex;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d')!;
  let seed = 11;
  const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = '#0e1418';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const rose = (x: number, y: number, r: number) => {
    const turn = R() * 6;
    for (let k = 5; k >= 1; k--) {
      const q = (r * k) / 5;
      const n = 4 + k;
      for (let i = 0; i < n; i++) {
        const a = turn + k * 0.7 + (i / n) * 6.283;
        const px = x + Math.cos(a) * q * 0.55;
        const py = y + Math.sin(a) * q * 0.55;
        const G = g.createRadialGradient(px, py, 0, px, py, q * 0.62);
        G.addColorStop(0, 'rgba(14,20,24,.62)');
        G.addColorStop(0.75, k % 2 ? 'rgba(24,30,38,.6)' : 'rgba(20,26,32,.34)');
        G.addColorStop(1, 'rgba(14,20,24,.1)');
        g.fillStyle = G;
        g.lineWidth = 2.4;
        g.beginPath();
        g.ellipse(px, py, q * 0.6, q * 0.42, a + 1.57, 0, 6.29);
        g.fill();
        g.stroke();
      }
    }
  };
  const leaf = (x: number, y: number, a: number, l: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(l * 0.5, -l * 0.34, l, 0);
    g.quadraticCurveTo(l * 0.5, l * 0.34, 0, 0);
    g.fillStyle = 'rgba(14,34,34,.62)';
    g.fill();
    g.lineWidth = 2.6;
    g.stroke();
    g.lineWidth = 1.4;
    for (let i = 1; i < 5; i++) {
      g.beginPath();
      g.moveTo((l * i) / 6, 0);
      g.lineTo((l * i) / 6 + l * 0.12, -l * 0.12);
      g.moveTo((l * i) / 6, 0);
      g.lineTo((l * i) / 6 + l * 0.12, l * 0.12);
      g.stroke();
    }
    g.restore();
  };
  for (let y = 40; y < 1000; y += 118)
    for (let k = 0; k < 3; k++) {
      const x = ((k + (Math.round(y / 118) % 2) * 0.5) * 171 + 60) % 512;
      for (let i = 0; i < 5; i++) leaf(x, y, i * 1.26 + R(), 62 + R() * 26);
      rose(x, y, 46 + R() * 12);
    }
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(14,20,24,${0.12 + R() * 0.3})`;
    g.beginPath();
    g.arc(R() * 512, R() * 1024, 1 + R() * 3, 0, 7);
    g.fill();
  }
  // the small one: a wave under a thin moon
  g.save();
  g.translate(768, 512);
  g.lineWidth = 9;
  g.beginPath();
  g.arc(0, -40, 120, 0.5, 2.64);
  g.stroke();
  for (let k = 0; k < 3; k++) {
    g.lineWidth = 9 - k * 2;
    g.beginPath();
    for (let x = -150; x <= 150; x += 6) g.lineTo(x, 40 + k * 34 + Math.sin(x * 0.042 + k * 0.7) * 22);
    g.stroke();
  }
  leaf(-10, -150, -0.9, 90);
  leaf(10, -150, -2.2, 90);
  g.restore();
  inkTex = new THREE.CanvasTexture(c);
  inkTex.colorSpace = THREE.SRGBColorSpace;
  inkTex.anisotropy = 4;
  return inkTex;
}

function skinMat(l: Look) {
  const S = M.shapes[l.shape];
  const m = new THREE.MeshStandardMaterial({ map: tex('skin_' + S.g), roughness: 0.56, envMap: env, envMapIntensity: 0.42 });
  const face = tex(l.face ?? 'face_' + l.shape);
  m.userData.face=face; m.userData.tint=S.tint;
  const tint = new THREE.Vector3(...(S.tint.map((v) => Math.pow(v, 2.2)) as [number, number, number]));
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFace: { value: face }, uTint: { value: tint }, uInkT: { value: l.ink ? inkArt() : face }, uInkOn: { value: l.ink ? 1 : 0 }, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyHor: U.uSkyHor, uNight: U.uNight });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aFc; attribute vec3 aInk; varying vec3 vFc; varying vec3 vInk; varying vec3 vNW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFc=aFc; vInk=aInk;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvNW=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uFace; uniform sampler2D uInkT; uniform vec3 uTint; uniform float uInkOn; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyHor; uniform float uNight; varying vec3 vFc; varying vec3 vInk; varying vec3 vNW;')
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
{ diffuseColor.rgb*=uTint; vec4 fc=texture2D(uFace,vFc.xy); float k=fc.a*smoothstep(.08,.5,vFc.z);
  diffuseColor.rgb=mix(diffuseColor.rgb,fc.rgb,k); diffuseColor.rgb*=.8;
  if(uInkOn>.5&&vInk.z>.01){ vec4 ik=texture2D(uInkT,vInk.xy); diffuseColor.rgb=mix(diffuseColor.rgb,ik.rgb*.55+diffuseColor.rgb*.08,ik.a*.9*smoothstep(0.,.35,vInk.z)); } }`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `{ // light bleeds red through skin where it turns away from the sun
  float nl=dot(vNW,uSunDir); float soft=clamp((nl+.4)/1.4,0.,1.)-clamp(nl,0.,1.); float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  outgoingLight+=diffuseColor.rgb*(uSunCol*vec3(.5,.17,.09)*soft*(1.-uNight*.7)+uSkyHor*pow(1.-nv,3.)*.22+vec3(.03,.018,.014)); }
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'skin';
  return m;
}

const irisCache = new Map<string, THREE.Texture>();
function irisTex(col: string) {
  let t = irisCache.get(col);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const w = g.createRadialGradient(128, 128, 40, 128, 128, 128);
  w.addColorStop(0, '#f4efe9');
  w.addColorStop(0.62, '#ece2da');
  w.addColorStop(1, '#c79a8c');
  g.fillStyle = w;
  g.fillRect(0, 0, 256, 256);
  const r = 62;
  const k = new THREE.Color(col);
  const css = (q: number) => '#' + k.clone().multiplyScalar(q).getHexString();
  const i = g.createRadialGradient(128, 128, 14, 128, 128, r);
  i.addColorStop(0, css(0.55));
  i.addColorStop(0.45, css(1.5));
  i.addColorStop(0.82, css(0.9));
  i.addColorStop(1, '#0c0807');
  g.fillStyle = i;
  g.beginPath();
  g.arc(128, 128, r, 0, 7);
  g.fill();
  g.globalAlpha = 0.3;
  for (let a = 0; a < 90; a++) {
    const q = (a / 90) * 6.283 + Math.sin(a * 7) * 0.03;
    g.strokeStyle = a % 3 ? css(2.2) : '#120a08';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(128 + Math.cos(q) * 24, 128 + Math.sin(q) * 24);
    g.lineTo(128 + Math.cos(q) * (r - 7), 128 + Math.sin(q) * (r - 7));
    g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = '#050303';
  g.beginPath();
  g.arc(128, 128, 25, 0, 7);
  g.fill();
  // the shadow the upper lid throws
  const s = g.createLinearGradient(0, 40, 0, 128);
  s.addColorStop(0, 'rgba(40,18,14,.75)');
  s.addColorStop(1, 'rgba(40,18,14,0)');
  g.fillStyle = s;
  g.fillRect(0, 0, 256, 128);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  irisCache.set(col, t);
  return t;
}

/* ---------- building somebody ---------- */

export interface Body {
  root: THREE.Group;
  bones: THREE.Bone[];
  at: Record<string, number>;
  /** joints at rest, metres, feet on zero */
  J: THREE.Vector3[];
  faces: THREE.SkinnedMesh[];
  eyes: THREE.Mesh[];
  fem: boolean;
  hip: number;
  dispose(): void;
}

const BALL = new THREE.SphereGeometry(1, 22, 16);
{
  const p = BALL.attributes.position;
  const uv = BALL.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) * 0.5, 0.5 + p.getY(i) * 0.5);
}
const SPH = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.5);
let headVerts: Uint8Array | null = null;

export function buildBody(l: Look): Body {
  const V = sculpt(shape(l.shape),l.role);
  const S = M.shapes[l.shape];
  const fem = S.g === 'female';
  const root = new THREE.Group();
  const own: { dispose(): void }[] = [];
  const wi = get(M.wi);
  const ww = get(M.ww);
  const at: Record<string, number> = {};
  M.bones.forEach((b, i) => (at[b.n] = i));
  if (!headVerts) {
    headVerts = new Uint8Array(13380);
    for (let v = 0; v < 13380; v++) {
      let s = 0;
      for (let k = 0; k < 4; k++) if (wi[v * 4 + k] === at.Head || wi[v * 4 + k] === at.Neck) s += ww[v * 4 + k];
      headVerts[v] = s > 140 ? 1 : 0;
    }
  }
  const wear = [...l.wear];
  if (l.hair) wear.push({ id: l.hair, color: l.hairColor ?? '#1a1210' });
  wear.push({ id: 'lash' }, { id: 'teeth' }, { id: 'tongue' });
  const fitted = wear.filter((w) => M.items[w.id]).map((w) => ({ w, it: M.items[w.id], P: fit(M.items[w.id], V) }));

  // stand on whatever is lowest: bare feet, or the heel of a shoe
  let floor = 1e9;
  for (let v = 0; v < 13380; v++) floor = Math.min(floor, V[v * 3 + 1]);
  for (const f of fitted) if (f.it.k === 'shoe') for (let i = 1; i < f.P.length; i += 3) floor = Math.min(floor, f.P[i]);

  const J = M.bones.map((b) => {
    const p = new THREE.Vector3();
    for (const v of b.j) p.add(new THREE.Vector3(V[v * 3], V[v * 3 + 1] - floor, V[v * 3 + 2]));
    return p.multiplyScalar(0.1 / b.j.length);
  });
  const bones = M.bones.map((b) => {
    const o = new THREE.Bone();
    o.name = b.n;
    return o;
  });
  M.bones.forEach((b, i) => {
    if (b.p < 0) root.add(bones[i]);
    else bones[b.p].add(bones[i]);
    bones[i].position.copy(J[i]);
    if (b.p >= 0) bones[i].position.sub(J[b.p]);
  });
  root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones);
  own.push(skel);

  const faces: THREE.SkinnedMesh[] = [];
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => {
    const s = new THREE.SkinnedMesh(g, m);
    s.boundingSphere = SPH;
    s.castShadow = shadow;
    s.receiveShadow = true;
    s.bind(skel, new THREE.Matrix4());
    root.add(s);
    own.push(g);
    return s;
  };
  const geo = (P: Float32Array, N: Float32Array, rv: ArrayLike<number>, uv: ArrayLike<number>, idx: ArrayLike<number>, si: Uint8Array, sw: Uint8Array) => {
    const n = rv.length;
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3);
    const q = new Float32Array(n * 3);
    const a = new Uint8Array(n * 4);
    const b = new Uint8Array(n * 4);
    const t = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const v = rv[i];
      p[i * 3] = P[v * 3] * 0.1;
      p[i * 3 + 1] = (P[v * 3 + 1] - floor) * 0.1;
      p[i * 3 + 2] = P[v * 3 + 2] * 0.1;
      for (let c = 0; c < 3; c++) q[i * 3 + c] = N[v * 3 + c];
      for (let c = 0; c < 4; c++) (a[i * 4 + c] = si[v * 4 + c]), (b[i * 4 + c] = sw[v * 4 + c]);
      t[i * 2] = uv[i * 2] / 65535;
      t[i * 2 + 1] = uv[i * 2 + 1] / 65535;
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(t, 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(a, 4));
    // Quantization can lose a unit at a shoulder or seam. A non-unit weight
    // sum lets world translation distort clothes kilometres from the origin.
    const normalized = new Float32Array(b.length);
    for (let j=0;j<b.length;j+=4) {
      const total = b[j]+b[j+1]+b[j+2]+b[j+3];
      for (let h=0;h<4;h++) normalized[j+h]=total ? b[j+h]/total : +(h===0);
    }
    g.setAttribute('skinWeight', new THREE.BufferAttribute(normalized, 4));
    g.setIndex(Array.isArray(idx) ? (idx as number[]) : new THREE.BufferAttribute(idx as Uint16Array, 1));
    return g;
  };

  /* skin */
  const B = M.body;
  const rv = get(B.rv);
  const idx = get(B.idx);
  const N = normals(V, rv, idx);
  const hide = new Uint8Array(13380);
  for (const f of fitted) for (const [a, b] of f.it.dl) hide.fill(1, a, b + 1);
  const headI: number[] = [];
  const restI: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [rv[idx[t]], rv[idx[t + 1]], rv[idx[t + 2]]];
    if (hide[a] && hide[b] && hide[c]) continue;
    (headVerts[a] && headVerts[b] && headVerts[c] ? headI : restI).push(idx[t], idx[t + 1], idx[t + 2]);
  }
  const skin = skinMat(l);
  own.push(skin);
  const part = (I: number[], face: boolean) => {
    // keep only the vertices this part uses
    const map = new Map<number, number>();
    const R: number[] = [];
    const uv = get(B.uv);
    const T: number[] = [];
    const ix = I.map((i) => {
      let k = map.get(i);
      if (k === undefined) {
        k = R.length;
        map.set(i, k);
        R.push(rv[i]);
        T.push(uv[i * 2], uv[i * 2 + 1]);
      }
      return k;
    });
    const g = geo(V, N, R, T, ix, wi as Uint8Array, ww as Uint8Array);
    const fc = new Float32Array(R.length * 3);
    const ink = new Float32Array(R.length * 3);
    const f = S.fm;
    for (let i = 0; i < R.length; i++) {
      const v = R[i];
      const x = V[v * 3];
      const y = V[v * 3 + 1];
      if (face) {
        fc[i * 3] = f[0] * x + f[1] * y + f[4];
        fc[i * 3 + 1] = 1 - (f[2] * x + f[3] * y + f[5]);
        fc[i * 3 + 2] = V[v * 3 + 2] > J[at.Head].z * 10 ? N[v * 3 + 2] : 0;
      } else if (l.ink) {
        const left = l.ink === 2;
        const A = J[at[left ? 'LeftArm' : 'RightArm']];
        const E = J[at[left ? 'LeftForeArm' : 'RightForeArm']];
        const H = J[at[left ? 'LeftHand' : 'RightHand']];
        let w = 0;
        for (let k = 0; k < 4; k++) if ([at[left ? 'LeftArm' : 'RightArm'], at[left ? 'LeftForeArm' : 'RightForeArm']].includes(wi[v * 4 + k])) w += ww[v * 4 + k] / 255;
        if (w > 0.05) {
          const p = new THREE.Vector3(x * 0.1, (y - floor) * 0.1, V[v * 3 + 2] * 0.1);
          const ax = H.clone().sub(A);
          const len = ax.length();
          ax.normalize();
          const t = p.clone().sub(A).dot(ax) / len;
          const c = t < 0.5 ? A.clone().lerp(E, Math.max(0, t * 2)) : E.clone().lerp(H, Math.min(1, t * 2 - 1));
          const o = p.sub(c);
          const ang = Math.atan2(o.z, o.dot(new THREE.Vector3(-ax.y, ax.x, 0)));
          if (left) {
            ink[i * 3] = 0.25 + (ang / Math.PI) * 0.245;
            ink[i * 3 + 1] = 0.98 - t * 0.94;
            ink[i * 3 + 2] = w * THREE.MathUtils.smoothstep(t, 0.0, 0.08) * (1 - THREE.MathUtils.smoothstep(t, 0.9, 0.98));
          } else {
            const u = (Math.abs(ang) > 1.6 ? Math.sign(ang) * Math.PI - ang : ang) / 1.9;
            const q = (t - 0.22) / 0.16;
            ink[i * 3] = 0.75 + u * 0.24;
            ink[i * 3 + 1] = 0.5 - q * 0.22;
            ink[i * 3 + 2] = Math.abs(q) < 1.1 && Math.abs(ang) > 1.6 ? 1 : 0;
          }
        }
      }
    }
    g.setAttribute('aFc', new THREE.BufferAttribute(fc, 3));
    g.setAttribute('aInk', new THREE.BufferAttribute(ink, 3));
    if (face) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = MORPHS.map((m) => {
        const D = morph(m);
        const o = new Float32Array(R.length * 3);
        for (let i = 0; i < R.length; i++) for (let c = 0; c < 3; c++) o[i * 3 + c] = D[R[i] * 3 + c] * 0.1;
        return new THREE.BufferAttribute(o, 3);
      });
    }
    const s = mesh(g, skin);
    if (face) faces.push(s);
  };
  if (restI.length) part(restI, false);
  part(headI, true);

  /* clothes, hair, lashes, teeth */
  for (const { w, it, P } of fitted) {
    const irv = get(it.rv);
    const iix = get(it.idx);
    const NN = normals(P, irv, iix);
    const n = P.length / 3;
    const ib = get(it.i);
    const iw = get(it.w);
    const si = new Uint8Array(n * 4);
    const sw = new Uint8Array(n * 4);
    const head = J[at.Head];
    for (let v = 0; v < n; v++) {
      const acc = new Map<number, number>();
      for (let q = 0; q < 3; q++) {
        const r = ib[v * 3 + q];
        const k = Math.max(0, iw[v * 3 + q] * it.ws);
        for (let c = 0; c < 4; c++) if (ww[r * 4 + c]) acc.set(wi[r * 4 + c], (acc.get(wi[r * 4 + c]) ?? 0) + ww[r * 4 + c] * k);
      }
      const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = top.reduce((a, b) => a + b[1], 0) || 1;
      top.forEach(([b, k], c) => ((si[v * 4 + c] = b), (sw[v * 4 + c] = Math.round((k / sum) * 255))));
      if (it.k === 'hair') {
        // cards light badly one by one; shade the whole head of hair as one volume
        const x = P[v * 3] * 0.1 - head.x, y = (P[v * 3 + 1] - floor) * 0.1 - head.y - 0.07, z = P[v * 3 + 2] * 0.1 - head.z;
        const L = Math.hypot(x, y * 0.6, z) || 1;
        const d = NN[v * 3] * x + NN[v * 3 + 1] * y + NN[v * 3 + 2] * z < 0 ? -0.35 : 0.35;
        NN[v * 3] = NN[v * 3] * d + (x / L) * 0.75;
        NN[v * 3 + 1] = NN[v * 3 + 1] * d + ((y * 0.6) / L) * 0.75;
        NN[v * 3 + 2] = NN[v * 3 + 2] * d + (z / L) * 0.75;
      }
      const puff = w.puff ?? (it.k === 'cloth' ? (w.id === 'shirtM' ? 6 : 3) : 0);
      if (puff) for (let c = 0; c < 3; c++) P[v * 3 + c] += NN[v * 3 + c] * puff * 0.01;
    }
    const g = geo(P, NN, irv, get(it.uv), iix as unknown as number[], si, sw);
    const c1 = new THREE.Color(w.color ?? '#ffffff');
    const c2 = new THREE.Color(w.color2 ?? '#ffffff');
    const col = new Float32Array(irv.length * 3);
    const z = it.z ? get(it.z) : null;
    for (let i = 0; i < irv.length; i++) (z && z[i] ? c2 : c1).toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const hair = it.k === 'hair';
    const lash = it.k === 'lash';
    const m = new THREE.MeshStandardMaterial({
      map: it.t ? tex(w.id) : null,
      normalMap: it.n ? tex(w.id + '_n', false) : null,
      vertexColors: true,
      side: it.k === 'teeth' ? THREE.FrontSide : THREE.DoubleSide,
      roughness: it.k === 'metal' ? 0.24 : hair ? 0.62 : it.k === 'teeth' ? 0.3 : (w.rough ?? 0.82),
      metalness: it.k === 'metal' ? 1 : 0,
      envMap: env,
      envMapIntensity: it.k === 'metal' ? 1.1 : hair ? 0.2 : 0.4,
      alphaTest: it.a ? (lash ? 0.06 : hair ? 0.38 : 0.4) : 0,
      transparent: lash,
      depthWrite: !lash,
      alphaToCoverage: !!it.a && !lash,
    });
    if (hair) {
      // strands are lit as one mass, whichever way a card happens to face
      m.onBeforeCompile = (q) => {
        q.fragmentShader = q.fragmentShader
          .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); { vec3 vv=normalize(vViewPosition); float nv=dot(normal,vv); if(nv<.3) normal=normalize(normal+vv*(.3-nv)); } vec3 nonPerturbedNormal=normal;')
          .replace('#include <common>', '#include <common>\nfloat hh(float n){ return fract(sin(n*91.17)*43758.5); }')
          // fine strands, running the way the card runs
          .replace('#include <map_fragment>', '#include <map_fragment>\n{ float u=vMapUv.x*300.; float a=mix(hh(floor(u)),hh(floor(u)+1.),smoothstep(0.,1.,fract(u))); float u2=vMapUv.x*90.; float b=mix(hh(floor(u2)+7.),hh(floor(u2)+8.),smoothstep(0.,1.,fract(u2))); diffuseColor.rgb*=.5+.55*a+.45*b; }').replace('#include <opaque_fragment>', 'outgoingLight*=.55+.75*smoothstep(.12,.75,diffuseColor.a);\n#include <opaque_fragment>');
      };
      m.customProgramCacheKey = () => 'hair';
    }
    if (lash) g.attributes.color.array.fill(0.02);
    own.push(m);
    if (lash || it.k === 'teeth') {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = MORPHS.map((k) => {
        const D = fit(it, morph(k), false);
        const o = new Float32Array(irv.length * 3);
        for (let i = 0; i < irv.length; i++) for (let c = 0; c < 3; c++) o[i * 3 + c] = D[irv[i] * 3 + c] * 0.1;
        return new THREE.BufferAttribute(o, 3);
      });
    }
    const s = mesh(g, m, it.k !== 'lash' && it.k !== 'teeth');
    if (lash || it.k === 'teeth') faces.push(s);
    if (it.k === 'teeth') s.name = 'mouth';
  }

  /* eyes */
  const eyeM = new THREE.MeshStandardMaterial({ map: irisTex(l.iris ?? '#4a2a16'), roughness: 0.07, envMap: env, envMapIntensity: 0.9 });
  own.push(eyeM);
  const hb = bones[at.Head];
  const eyes = S.eye.map(([x, y, z, r]) => {
    const e = new THREE.Mesh(BALL, eyeM);
    e.scale.setScalar(r * 0.1 * 0.99);
    e.position.set(x * 0.1, (y - floor) * 0.1, z * 0.1).sub(J[at.Head]);
    hb.add(e);
    return e;
  });

  costume(l.role,eyes,bones,at,J,own);

  /* small metal things that need no fitting */
  const gold = new THREE.MeshStandardMaterial({ color: '#f0c063', metalness: 1, roughness: 0.2, envMap: env, envMapIntensity: 1.2 });
  own.push(gold);
  if (l.pin) {
    const e = S.eye[0];
    const n = new THREE.Mesh(BALL, gold);
    n.scale.setScalar(0.0019);
    // beside the nostril: a little in from the eye, one and a bit eye-widths down
    let best = 1e9;
    const want = [e[0] * 0.56, e[1] - 0.4, 2];
    let hit = 0;
    for (let v = 0; v < 13380; v++) {
      if (V[v * 3 + 2] < e[2]) continue;
      const q = (V[v * 3] - want[0]) ** 2 * 3 + (V[v * 3 + 1] - want[1]) ** 2;
      if (q < best) (best = q), (hit = v);
    }
    n.position.set(V[hit * 3] * 0.1 + N[hit * 3] * 0.001, (V[hit * 3 + 1] - floor) * 0.1, V[hit * 3 + 2] * 0.1 + N[hit * 3 + 2] * 0.001).sub(J[at.Head]);
    hb.add(n);
  }
  if (l.bangles) {
    const bm = new THREE.MeshStandardMaterial({ color: l.bangles, metalness: 0.9, roughness: 0.25, envMap: env, envMapIntensity: 1 });
    const tg = new THREE.TorusGeometry(0.0315, 0.0022, 8, 26);
    own.push(bm, tg);
    const [e, h] = [J[at.LeftForeArm], J[at.LeftHand]];
    const d = h.clone().sub(e).normalize();
    for (let k = 0; k < 4; k++) {
      const r = new THREE.Mesh(tg, bm);
      r.position.copy(h).addScaledVector(d, -0.018 - k * 0.0068).sub(e);
      r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
      bones[at.LeftForeArm].add(r);
    }
  }
  const ratios: Record<string, number[]> = {
    meher:[.979,.952,1.012], ananya:[.94,1.005,.967], gauri:[1.08,1.028,1.05],
    roxy:[.99,.974,.98], tanya:[1.015,1.048,1.01], kiara:[.958,1.032,.98], veer:[1.03,1.014,1.02]
  };
  const [sx,sy,sz] = ratios[l.shape] ?? [1,1,1];
  root.scale.set(sx,sy,sz).multiplyScalar(l.tall || 1);
  return { root, bones, at, J, faces, eyes, fem, hip: J[at.Hips].y, dispose: () => own.forEach((o) => o.dispose()) };
}

/* ---------- strangers: the same bodies, lighter, one draw each ---------- */

export interface Stranger {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  J: THREE.Vector3[];
  fem: boolean;
}
export function buildStranger(l: Look): Stranger {
  const V = shape(l.shape);
  const S = M.shapes[l.shape];
  const at: Record<string, number> = {};
  M.bones.forEach((b, i) => (at[b.n] = i));
  const wi = get(M.wi);
  const ww = get(M.ww);
  const parts = [...l.wear, { id: l.hair ?? 'crop', color: l.hairColor ?? '#1a1210' }].filter((w) => M.items[w.id]).map((w) => ({ w: w as Wear, it: M.items[w.id], P: fit(M.items[w.id], V) }));
  let floor = 1e9;
  for (let v = 0; v < 13380; v++) floor = Math.min(floor, V[v * 3 + 1]);
  for (const f of parts) if (f.it.k === 'shoe') for (let i = 1; i < f.P.length; i += 3) floor = Math.min(floor, f.P[i]);
  // atlas: skin and face on top, clothes and hair below
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  const tint = `rgb(${S.tint.map((t) => Math.round(Math.min(1, t) * 255)).join(',')})`;
  g.drawImage(images.get('skin_' + S.g)!, 0, 0, 256, 256);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = tint;
  g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'source-over';
  const cheek = new THREE.Color(...(S.tint.map((t, i) => Math.min(1, t * [0.86, 0.68, 0.58][i])) as [number, number, number]));
  g.fillStyle = `rgb(${[cheek.r, cheek.g, cheek.b].map((v) => Math.round(v * 255)).join(',')})`;
  g.fillRect(256, 0, 256, 256);
  g.drawImage(images.get(l.face ?? 'face_' + l.shape)!, 256, 0, 256, 256);
  g.fillStyle = '#fff';
  g.fillRect(0, 256, 1024, 256);
  g.clearRect(512, 0, 512, 512);
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], col: number[] = [], ix: number[] = [], si: number[] = [], sw: number[] = [];
  const vert = (P: Float32Array, N: Float32Array, v: number, u: number, q: number, k: THREE.Color, a: ArrayLike<number>, b: ArrayLike<number>) => {
    pos.push(P[v * 3] * 0.1, (P[v * 3 + 1] - floor) * 0.1, P[v * 3 + 2] * 0.1);
    nor.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]);
    uvs.push(u, q);
    col.push(k.r, k.g, k.b);
    for (let c2 = 0; c2 < 4; c2++) (si.push(a[v * 4 + c2]), sw.push(b[v * 4 + c2]));
    return pos.length / 3 - 1;
  };
  const white = new THREE.Color('#ffffff');
  const rv = get(M.body.rv);
  const uv = get(M.body.uv);
  const N = normals(V, rv, get(M.body.idx));
  const hide = new Uint8Array(13380);
  for (const f of parts) for (const [a, b] of f.it.dl) hide.fill(1, a, b + 1);
  const id = get(M.body.idx1);
  const seen = new Map<number, number>();
  const headZ = J0(V, M.bones[at.Head].j, 2);
  for (let t = 0; t < id.length; t += 3) {
    const T = [id[t], id[t + 1], id[t + 2]];
    if (T.every((q) => hide[rv[q]])) continue;
    const inFace = T.every((q) => {
      const v = rv[q];
      const y = S.fm[2] * V[v * 3] + S.fm[3] * V[v * 3 + 1] + S.fm[5];
      const x = S.fm[0] * V[v * 3] + S.fm[1] * V[v * 3 + 1] + S.fm[4];
      return V[v * 3 + 2] > headZ && N[v * 3 + 2] > 0.12 && x > 0.05 && x < 0.95 && y > 0.05 && y < 0.95 && headVertsOf(wi, ww, at, v);
    });
    for (const q of T) {
      const key = q * 2 + +inFace;
      let k = seen.get(key);
      if (k === undefined) {
        const v = rv[q];
        const u = inFace ? 0.25 + (S.fm[0] * V[v * 3] + S.fm[1] * V[v * 3 + 1] + S.fm[4]) * 0.25 : (uv[q * 2] / 65535) * 0.25;
        const y = inFace ? 1 - (S.fm[2] * V[v * 3] + S.fm[3] * V[v * 3 + 1] + S.fm[5]) * 0.5 : 0.5 + (uv[q * 2 + 1] / 65535) * 0.5;
        k = vert(V, N, v, u, y, white, wi, ww);
        seen.set(key, k);
      }
      ix.push(k);
    }
  }
  let slot = 0;
  for (const { w, it, P } of parts) {
    const irv = get(it.rv);
    const iuv = get(it.uv);
    const NN = normals(P, irv, get(it.idx));
    let cell: [number, number, number, number]; // in atlas uv: x, y, w, h
    const im = images.get(w.id);
    if (it.k === 'hair') {
      cell = [0.5, 0, 0.5, 1];
      if (im) g.drawImage(im, 512, 0, 512, 512);
    } else if (it.k === 'shoe' || slot > 1 || !im) cell = [0.499, 0.02, 0, 0];
    else {
      cell = [slot * 0.25, 0, 0.25, 0.5];
      g.drawImage(im, slot * 256, 256, 256, 256);
      slot++;
    }
    const ib = get(it.i);
    const iw = get(it.w);
    const c1 = new THREE.Color(w.color ?? '#ffffff');
    const c2 = new THREE.Color(w.color2 ?? '#ffffff');
    if (cell[2] === 0) c1.multiplyScalar(0.6);
    const z = it.z ? get(it.z) : null;
    const jd = get(it.idx1);
    const mp = new Map<number, number>();
    for (let t = 0; t < jd.length; t++) {
      const q = jd[t];
      let k = mp.get(q);
      if (k === undefined) {
        const v = irv[q];
        const big = [0, 1, 2].reduce((a, b) => (iw[v * 3 + b] > iw[v * 3 + a] ? b : a), 0);
        const r = ib[v * 3 + big];
        if (w.puff) for (let c3 = 0; c3 < 3; c3++) P[v * 3 + c3] += NN[v * 3 + c3] * w.puff * 0.01;
        pos.push(P[v * 3] * 0.1, (P[v * 3 + 1] - floor) * 0.1, P[v * 3 + 2] * 0.1);
        nor.push(NN[v * 3], NN[v * 3 + 1], NN[v * 3 + 2]);
        uvs.push(cell[0] + (iuv[q * 2] / 65535) * cell[2], cell[1] + (iuv[q * 2 + 1] / 65535) * cell[3]);
        const cc = z && z[q] ? c2 : c1;
        col.push(cc.r, cc.g, cc.b);
        for (let c4 = 0; c4 < 4; c4++) (si.push(wi[r * 4 + c4]), sw.push(ww[r * 4 + c4]));
        k = pos.length / 3 - 1;
        mp.set(q, k);
      }
      ix.push(k);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(sw), 4, true));
  geo.setIndex(ix);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  const mat = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4 });
  const J = M.bones.map((b) => new THREE.Vector3(J0(V, b.j, 0), J0(V, b.j, 1) - floor, J0(V, b.j, 2)).multiplyScalar(0.1));
  return { geo, mat, J, fem: S.g === 'female' };
}
const J0 = (V: Float32Array, j: number[], c: number) => j.reduce((a, v) => a + V[v * 3 + c], 0) / j.length;
const headVertsOf = (wi: ArrayLike<number>, ww: ArrayLike<number>, at: Record<string, number>, v: number) => {
  let s = 0;
  for (let k = 0; k < 4; k++) if (wi[v * 4 + k] === at.Head) s += ww[v * 4 + k];
  return s > 120;
};
