import * as THREE from 'three';
import { Model } from './geo';
import { groundY } from './layout';
import type { Prop } from './props';
import { propMat } from './shared';
import { glowTexture } from './textures';
import { TAU, dist, smooth, type Pt } from './util';

export interface Puff {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life: number;
  size: number;
  grow?: number;
  color: string;
  a?: number;
  /** glows instead of covering */
  add?: boolean;
  grav?: number;
}

export interface Mark {
  x: number;
  z: number;
  r: number;
  color: string;
  h?: number;
  beam?: boolean;
}

const N = 640;
const SK = 900;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const srgb = new Map<string, [number, number, number]>();
function hex(c: string) {
  let v = srgb.get(c);
  if (!v) {
    const n = parseInt(c.slice(1), 16);
    v = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    srgb.set(c, v);
  }
  return v;
}

const PREMUL = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;

/** Everything decorative and short-lived: smoke, sparks, skids, markers, lamp glow, money. */
export class Fx {
  group = new THREE.Group();
  private pos = new Float32Array(N * 3);
  private col = new Float32Array(N * 4);
  private siz = new Float32Array(N);
  private vel = new Float32Array(N * 3);
  private meta = new Float32Array(N * 5); // life, max, grow, grav, alpha
  private add = new Uint8Array(N);
  private head = 0;
  private pts: THREE.Points;
  private ptMat: THREE.ShaderMaterial;

  private skPos = new Float32Array(SK * 12);
  private skCol = new Float32Array(SK * 16);
  private skHead = 0;
  private skGeo = new THREE.BufferGeometry();
  private last = new Map<string, number[]>();

  private marks: THREE.InstancedMesh;
  private markMat: THREE.ShaderMaterial;
  private arrows: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;

  private glow!: THREE.Points;
  private pools!: THREE.InstancedMesh;
  private lamps: { p: Prop }[] = [];
  private lampA!: THREE.BufferAttribute;

  bills: THREE.InstancedMesh;
  private bill: { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; w: number; t: number }[] = [];
  stacks: THREE.InstancedMesh;
  coins: THREE.InstancedMesh;

  constructor(lamps: { x: number; y: number; z: number; p: Prop }[]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    this.ptMat = new THREE.ShaderMaterial({
      ...PREMUL,
      uniforms: { uScale: { value: 600 }, uDim: { value: 1 } },
      vertexShader: `attribute vec4 aCol; attribute float aSize; varying vec4 vC; uniform float uScale;
        void main(){ vC=aCol; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=aSize<=0.?0.:clamp(aSize*uScale/-mv.z,1.,260.); }`,
      fragmentShader: `varying vec4 vC; uniform float uDim;
        void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; float a=1.-r; a*=a;
          float ad=step(1.5,vC.a); float al=(vC.a-2.*ad)*a; gl_FragColor=vec4(vC.rgb*al*mix(uDim,1.,ad),al*(1.-ad)); }`,
    });
    this.pts = new THREE.Points(g, this.ptMat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 6;

    this.skGeo.setAttribute('position', new THREE.BufferAttribute(this.skPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.skGeo.setAttribute('color', new THREE.BufferAttribute(this.skCol, 4).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < SK; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    this.skGeo.setIndex(idx);
    const sk = new THREE.Mesh(
      this.skGeo,
      new THREE.MeshBasicMaterial({ color: '#0d0d0f', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    );
    sk.frustumCulled = false;
    sk.renderOrder = 1;

    this.markMat = new THREE.ShaderMaterial({
      ...PREMUL,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uNight: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying vec3 vC; varying float vTall;
        void main(){ vUv=uv; vC=instanceColor; vTall=step(8.,instanceMatrix[1][1]); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vC; varying float vTall; uniform float uTime; uniform float uNight;
        void main(){ float v=vUv.y;
          float base=pow(1.-v,2.2)*.62+smoothstep(.09,.0,v)*.38;
          float band=smoothstep(.42,.5,fract(v*3.-uTime*.9))*(1.-v)*.22;
          float a=mix(base+band,pow(1.-v,1.3)*.34,vTall);
          gl_FragColor=vec4(vC*a,a*mix(.55,.25,uNight)); }`,
    });
    this.marks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0), this.markMat, 40);
    this.marks.setColorAt(0, _c);
    const ch = new THREE.BufferGeometry();
    ch.setAttribute('position', new THREE.Float32BufferAttribute([-0.9, 0, -0.5, 0, 0, 0.55, 0, 0, 0.05, -0.9, 0, -0.5, 0, 0, 0.05, -0.9, 0, -1, 0.9, 0, -0.5, 0, 0, 0.05, 0, 0, 0.55, 0.9, 0, -0.5, 0.9, 0, -1, 0, 0, 0.05], 3));
    this.arrows = new THREE.InstancedMesh(ch, new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 16);
    this.heads = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.15).scale(1, 1.5, 1), new THREE.MeshBasicMaterial(), 16);
    this.heads.setColorAt(0, _c);

    const note = new Model();
    for (let i = 0; i < 3; i++) note.box(0.62, 0.07, 0.3, i % 2 ? '#5fae78' : '#3f8f5e', 0, i * 0.08, 0, { e: 0.25 }, { ry: i * 0.12 - 0.1 });
    note.box(0.12, 0.26, 0.32, '#f3ead2', 0, 0.08, 0, { e: 0.25 });
    this.stacks = new THREE.InstancedMesh(note.build(), propMat, 60);
    const coin = new Model();
    coin.add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 22), '#dfe5ea', { e: 1.35 }, { rx: Math.PI / 2 });
    coin.add(new THREE.TorusGeometry(0.4, 0.05, 6, 24), '#ffffff', { e: 1.4 });
    coin.box(0.1, 0.42, 0.12, '#9aa6b0', 0, 0, 0, { e: 1.2 });
    this.coins = new THREE.InstancedMesh(coin.build(), propMat, 24);
    this.bills = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.42, 0.19),
      new THREE.MeshBasicMaterial({ color: '#7fd39a', side: THREE.DoubleSide }),
      70,
    );
    for (const m of [this.marks, this.arrows, this.heads, this.stacks, this.coins, this.bills]) {
      m.frustumCulled = false;
      m.count = 0;
    }
    this.marks.renderOrder = 5;
    this.arrows.renderOrder = 4;
    this.group.add(sk, this.pts, this.marks, this.arrows, this.heads, this.stacks, this.coins, this.bills);
    this.lampLight(lamps);
  }

  private lampLight(lamps: { x: number; y: number; z: number; p: Prop }[]) {
    this.lamps = lamps;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap((l) => [l.x, l.y, l.z]), 3));
    this.lampA = new THREE.BufferAttribute(new Float32Array(lamps.length).fill(1), 1);
    g.setAttribute('aOn', this.lampA);
    this.glow = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uScale: { value: 600 }, uA: { value: 0 } },
        vertexShader: `attribute float aOn; varying float vA; uniform float uScale; uniform float uA;
          void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); float d=-mv.z; vA=aOn*uA*exp(-d*.0028)*smoothstep(1.,6.,d); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(3.4*uScale/d,2.,190.); }`,
        fragmentShader: `varying float vA; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p); float a=pow(max(0.,1.-r),2.6)+.7*smoothstep(.16,.0,r); gl_FragColor=vec4(vec3(1.,.77,.45)*a*vA,1.); }`,
      }),
    );
    this.glow.frustumCulled = false;
    this.glow.renderOrder = 7;
    this.pools = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ffb866', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }),
      lamps.length,
    );
    lamps.forEach((l, i) => this.pools.setMatrixAt(i, _m.makeScale(17, 1, 17).setPosition(l.x, groundY(l.x, l.z) + 0.07, l.z)));
    this.pools.frustumCulled = false;
    this.pools.renderOrder = 2;
    this.group.add(this.glow, this.pools);
  }

  puff(p: Puff) {
    const i = this.head;
    this.head = (this.head + 1) % N;
    this.pos.set([p.x, p.y, p.z], i * 3);
    this.vel.set([p.vx ?? 0, p.vy ?? 0, p.vz ?? 0], i * 3);
    const c = hex(p.color);
    this.col.set([c[0], c[1], c[2], 0], i * 4);
    this.siz[i] = p.size;
    this.add[i] = p.add ? 1 : 0;
    this.meta.set([p.life, p.life, p.grow ?? 0, p.grav ?? 0, p.a ?? 0.5], i * 5);
  }

  sparks(x: number, y: number, z: number, n: number, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = (2 + Math.random() * 6) * power;
      this.puff({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1 + Math.random() * 4 * power, life: 0.25 + Math.random() * 0.4, size: 0.12, color: i % 2 ? '#ffb347' : '#ffe9a8', a: 1, add: true, grav: 14 });
    }
  }

  dust(x: number, y: number, z: number, n: number, color = '#cdb58c', spread = 1) {
    for (let i = 0; i < n; i++)
      this.puff({ x: x + (Math.random() - 0.5) * spread, y: y + 0.15, z: z + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, vy: 0.4 + Math.random() * 0.8, life: 0.6 + Math.random() * 0.6, size: 0.5, grow: 2.2, color, a: 0.32 });
  }

  splash(x: number, y: number, z: number) {
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * TAU;
      const v = 1.5 + Math.random() * 5;
      this.puff({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 5 + Math.random() * 8, life: 0.9 + Math.random() * 0.6, size: 0.4 + Math.random() * 0.5, grow: 0.8, color: '#dff3f6', a: 0.6, grav: 15 });
    }
  }

  cash(x: number, y: number, z: number, n: number) {
    for (let i = 0; i < n && this.bill.length < 70; i++) {
      const a = Math.random() * TAU;
      const v = 0.8 + Math.random() * 2.6;
      this.bill.push({ x, y: y + Math.random() * 0.6, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 3.5 + Math.random() * 4, r: Math.random() * 6, w: 3 + Math.random() * 7, t: 0 });
    }
  }

  /** Lays rubber behind one wheel; `key` identifies the wheel. */
  skid(key: string, x: number, y: number, z: number, h: number, w: number, a: number) {
    const rx = Math.cos(h) * w;
    const rz = -Math.sin(h) * w;
    const now = [x - rx, y, z - rz, x + rx, y, z + rz, a];
    const l = this.last.get(key);
    if (l) {
      const d = dist(x, z, (l[0] + l[3]) / 2, (l[2] + l[5]) / 2);
      if (d < 0.28) return;
      if (d < 3.2) {
        const i = this.skHead;
        this.skHead = (this.skHead + 1) % SK;
        this.skPos.set([l[0], l[1], l[2], l[3], l[4], l[5], now[3], y, now[5], now[0], y, now[2]], i * 12);
        this.skCol.set([1, 1, 1, l[6], 1, 1, 1, l[6], 1, 1, 1, a, 1, 1, 1, a], i * 16);
        this.skGeo.attributes.position.needsUpdate = true;
        this.skGeo.attributes.color.needsUpdate = true;
      }
    }
    this.last.set(key, now);
  }
  liftSkid(key: string) {
    this.last.delete(key);
  }

  setMarks(list: Mark[]) {
    let n = 0;
    for (const m of list) {
      const y = groundY(m.x, m.z);
      if (n >= 38) break;
      _m.makeScale(m.r, m.h ?? 1.9, m.r).setPosition(m.x, y + 0.03, m.z);
      this.marks.setMatrixAt(n, _m);
      this.marks.setColorAt(n++, _c.setStyle(m.color, THREE.LinearSRGBColorSpace));
      if (m.beam) {
        _m.makeScale(m.r * 0.3, 70, m.r * 0.3).setPosition(m.x, y, m.z);
        this.marks.setMatrixAt(n, _m);
        this.marks.setColorAt(n++, _c);
      }
    }
    this.marks.count = n;
    this.marks.instanceMatrix.needsUpdate = true;
    this.marks.instanceColor!.needsUpdate = true;
  }

  setHeads(list: { x: number; y: number; z: number; color: string }[], t: number) {
    list.slice(0, 16).forEach((p, i) => {
      _m.compose(_p.set(p.x, p.y + Math.sin(t * 3 + i) * 0.07, p.z), _q.setFromEuler(_e.set(0, t * 1.8, 0)), _s.set(1, 1, 1));
      this.heads.setMatrixAt(i, _m);
      this.heads.setColorAt(i, _c.set(p.color));
    });
    this.heads.count = Math.min(16, list.length);
    this.heads.instanceMatrix.needsUpdate = true;
    if (this.heads.instanceColor) this.heads.instanceColor.needsUpdate = true;
  }

  /** Chevrons painted along the next stretch of the route. */
  setRoute(path: Pt[] | null, x: number, z: number, t: number) {
    let n = 0;
    if (path && path.length > 1) {
      const gap = 10;
      let next = 9 + ((t * 7) % gap);
      let done = 0;
      let px = x;
      let pz = z;
      // start from the projection on the first leg so arrows never point backwards
      for (let i = 0; i < path.length && n < 14; i++) {
        const q = path[i];
        const l = dist(px, pz, q.x, q.z);
        while (l > 0.01 && next <= done + l && n < 14) {
          const k = (next - done) / l;
          const ax = px + (q.x - px) * k;
          const az = pz + (q.z - pz) * k;
          if (i > 0) {
            _m.compose(_p.set(ax, groundY(ax, az) + 0.07, az), _q.setFromEuler(_e.set(0, Math.atan2(q.x - px, q.z - pz), 0)), _s.setScalar(smooth(0, 5, dist(ax, az, path[path.length - 1].x, path[path.length - 1].z)) * 1.05));
            this.arrows.setMatrixAt(n++, _m);
          }
          next += gap;
        }
        done += l;
        px = q.x;
        pz = q.z;
      }
    }
    this.arrows.count = n;
    this.arrows.instanceMatrix.needsUpdate = true;
  }

  setPickups(cash: { x: number; z: number; on: boolean }[], coins: { x: number; z: number; on: boolean }[], t: number, x: number, z: number) {
    let n = 0;
    for (const c of cash) {
      if (!c.on || n >= 60 || Math.abs(c.x - x) > 110 || Math.abs(c.z - z) > 110) continue;
      _m.compose(_p.set(c.x, groundY(c.x, c.z) + 0.75 + Math.sin(t * 2.4 + c.x) * 0.1, c.z), _q.setFromEuler(_e.set(0.25, t * 2 + c.x, 0)), _s.setScalar(1.25));
      this.stacks.setMatrixAt(n++, _m);
    }
    this.stacks.count = n;
    this.stacks.instanceMatrix.needsUpdate = true;
    n = 0;
    for (const c of coins) {
      if (!c.on || Math.abs(c.x - x) > 160 || Math.abs(c.z - z) > 160) continue;
      _m.compose(_p.set(c.x, groundY(c.x, c.z) + 1.1, c.z), _q.setFromEuler(_e.set(0, t * 2.2, 0)), _s.setScalar(1.15));
      this.coins.setMatrixAt(n++, _m);
    }
    this.coins.count = n;
    this.coins.instanceMatrix.needsUpdate = true;
  }

  update(dt: number, t: number, night: number, scale: number) {
    const { pos, vel, meta, col, siz } = this;
    for (let i = 0; i < N; i++) {
      const o = i * 5;
      if (meta[o] <= 0) continue;
      meta[o] -= dt;
      const k = meta[o] / meta[o + 1];
      if (k <= 0) {
        siz[i] = 0;
        continue;
      }
      const j = i * 3;
      vel[j + 1] -= meta[o + 3] * dt;
      pos[j] += vel[j] * dt;
      pos[j + 1] += vel[j + 1] * dt;
      pos[j + 2] += vel[j + 2] * dt;
      siz[i] += meta[o + 2] * dt;
      col[i * 4 + 3] = meta[o + 4] * Math.min(1, k * 1.6) + (this.add[i] ? 2 : 0);
    }
    const a = this.pts.geometry.attributes;
    a.position.needsUpdate = a.aCol.needsUpdate = a.aSize.needsUpdate = true;
    this.ptMat.uniforms.uScale.value = scale;
    this.ptMat.uniforms.uDim.value = 1 - night * 0.6;
    this.markMat.uniforms.uTime.value = t;
    this.markMat.uniforms.uNight.value = night;

    const on = smooth(0.25, 0.8, night);
    const gm = this.glow.material as THREE.ShaderMaterial;
    gm.uniforms.uA.value = on;
    gm.uniforms.uScale.value = scale;
    this.glow.visible = this.pools.visible = on > 0.01;
    (this.pools.material as THREE.MeshBasicMaterial).opacity = on * 0.42;

    for (let i = this.bill.length - 1; i >= 0; i--) {
      const b = this.bill[i];
      b.t += dt;
      b.vy = Math.max(-1.3, b.vy - 9 * dt);
      b.vx *= 1 - 1.2 * dt;
      b.vz *= 1 - 1.2 * dt;
      b.x += (b.vx + Math.sin(b.t * 5 + b.r) * 0.6) * dt;
      b.z += b.vz * dt;
      b.y += b.vy * dt;
      if (b.t > 3.2) this.bill.splice(i, 1);
    }
    this.bill.forEach((b, i) => {
      _m.compose(_p.set(b.x, b.y, b.z), _q.setFromEuler(_e.set(b.r + b.t * b.w, b.r * 2, b.t * b.w * 0.6)), _s.setScalar(Math.min(1, (3.2 - b.t) * 3)));
      this.bills.setMatrixAt(i, _m);
    });
    this.bills.count = this.bill.length;
    this.bills.instanceMatrix.needsUpdate = true;
  }

  /** Turn off the glow of lamps that have been run over. */
  checkLamps() {
    let dirty = false;
    this.lamps.forEach((l, i) => {
      const v = l.p.state === 0 ? 1 : 0;
      if (this.lampA.getX(i) === v) return;
      dirty = true;
      this.lampA.setX(i, v);
      this.pools.getMatrixAt(i, _m);
      _p.setFromMatrixPosition(_m);
      this.pools.setMatrixAt(i, _m.makeScale(v ? 17 : 0.001, 1, v ? 17 : 0.001).setPosition(_p));
    });
    if (dirty) {
      this.lampA.needsUpdate = true;
      this.pools.instanceMatrix.needsUpdate = true;
    }
  }
}
