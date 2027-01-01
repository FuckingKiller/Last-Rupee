import * as THREE from 'three';
import { BEACH_Z, DOCK_X, WATER_Y } from './layout';
import { GLSL_SKY, U } from './shared';
import { clamp, lerp, smooth } from './util';

interface Key {
  h: number;
  top: string;
  hor: string;
  sun: string;
  si: number;
  hs: string;
  hg: string;
  hi: number;
  night: number;
}

const KEYS: Key[] = [
  { h: 0, top: '#0a1230', hor: '#25335c', sun: '#a9bdf0', si: 1.15, hs: '#4a62a8', hg: '#20202e', hi: 2.1, night: 1 },
  { h: 5, top: '#121d49', hor: '#54486f', sun: '#a9bdf0', si: 0.9, hs: '#5060a0', hg: '#262433', hi: 2, night: 0.95 },
  { h: 6.4, top: '#2f5cb0', hor: '#ffae74', sun: '#ffb27a', si: 1.9, hs: '#9fb0d8', hg: '#705a4a', hi: 1.9, night: 0.35 },
  { h: 8, top: '#1f74d6', hor: '#ffdcae', sun: '#ffdfae', si: 3.4, hs: '#b4cdf0', hg: '#8a7a66', hi: 2, night: 0 },
  { h: 12, top: '#0f66cc', hor: '#b5dff8', sun: '#fff3dd', si: 4.2, hs: '#bcd8f5', hg: '#94866f', hi: 2.2, night: 0 },
  { h: 16, top: '#1a70d0', hor: '#ffe3b0', sun: '#ffe0a6', si: 4, hs: '#b9d0ec', hg: '#94826a', hi: 2, night: 0 },
  { h: 17.8, top: '#2663c4', hor: '#ffb868', sun: '#ffb25a', si: 4, hs: '#b0bfe4', hg: '#90735a', hi: 1.8, night: 0 },
  { h: 18.9, top: '#2f459c', hor: '#ff8648', sun: '#ff7f3a', si: 3.1, hs: '#ab95bc', hg: '#785340', hi: 1.7, night: 0.3 },
  { h: 19.8, top: '#1f2a70', hor: '#e65f55', sun: '#e06a52', si: 1.2, hs: '#8472aa', hg: '#46343c', hi: 1.8, night: 0.75 },
  { h: 20.8, top: '#111b4c', hor: '#4f3e6c', sun: '#a9bdf0', si: 0.8, hs: '#5464a4', hg: '#25222f', hi: 2, night: 1 },
  { h: 24, top: '#0a1230', hor: '#25335c', sun: '#a9bdf0', si: 1.15, hs: '#4a62a8', hg: '#20202e', hi: 2.1, night: 1 },
];

const _a = new THREE.Color();
const _b = new THREE.Color();
const mixTo = (out: THREE.Color, a: string, b: string, t: number) => out.copy(_a.set(a)).lerp(_b.set(b), t);

/** Same curve three uses for ACES, so fog matches the tone-mapped sky. */
function aces(c: THREE.Color, exposure: number, out: THREE.Color) {
  const e = exposure / 0.6;
  const r = c.r * e;
  const g = c.g * e;
  const b = c.b * e;
  const i = [0.59719 * r + 0.35458 * g + 0.04823 * b, 0.076 * r + 0.90834 * g + 0.01566 * b, 0.0284 * r + 0.13383 * g + 0.83777 * b];
  const f = i.map((v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081));
  return out.setRGB(
    clamp(1.60475 * f[0] - 0.53108 * f[1] - 0.07367 * f[2], 0, 1),
    clamp(-0.10208 * f[0] + 1.10813 * f[1] - 0.00605 * f[2], 0, 1),
    clamp(-0.00327 * f[0] - 0.07276 * f[1] + 1.07602 * f[2], 0, 1),
  );
}

const FOG_UNI = { uFog: { value: 0.0012 } };

export const waterMat = new THREE.ShaderMaterial({
  uniforms: { ...U, ...FOG_UNI, uShore: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec3 vWP;
    void main(){ vec4 w=modelMatrix*vec4(position,1.); vWP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */ `
    varying vec3 vWP; uniform float uFog; uniform float uShore;
    ${GLSL_SKY}
    void main(){
      vec2 p=vWP.xz; float t=uTime; vec3 toC=vWP-cameraPosition; float dist=length(toC); vec3 V=toC/dist;
      vec2 a=texture2D(uGrain,p*.013+vec2(t*.006,t*.004)).gb-.5;
      vec2 b=texture2D(uGrain,p*.05+vec2(-t*.013,t*.011)).bg-.5;
      vec2 c=texture2D(uGrain,p*.21+vec2(t*.03,-t*.024)).gb-.5;
      float near=1./(1.+dist*.012);
      vec2 g=(a*.5+b*.34+c*.2*near)*mix(.35,1.,near);
      vec3 N=normalize(vec3(g.x,1.,g.y));
      vec3 R=reflect(V,N); R.y=abs(R.y)+.02;
      float F=.03+.97*pow(1.-max(dot(-V,N),0.),5.);
      float shore=uShore*smoothstep(95.,0.,p.y-${(BEACH_Z + 33).toFixed(1)})*(1.-smoothstep(${(DOCK_X - 30).toFixed(1)},${DOCK_X.toFixed(1)},p.x));
      vec3 deep=mix(vec3(.012,.15,.23),vec3(.006,.018,.045),uNight);
      vec3 shal=mix(vec3(.09,.5,.5),vec3(.012,.06,.09),uNight);
      vec3 col=mix(deep,shal,shore*shore)*(.75+.5*g.x+.25);
      col=mix(col,skyRefl(R),clamp(F,0.,.85));
      float z=p.y-${(BEACH_Z + 33).toFixed(1)};
      float n=texture2D(uGrain,p*.06+t*.004).g;
      float surf=smoothstep(.55,1.,sin(z*.42+t*.9+n*7.))*smoothstep(26.,1.,z)*uShore*(1.-smoothstep(${(DOCK_X - 30).toFixed(1)},${DOCK_X.toFixed(1)},p.x));
      surf+=smoothstep(3.5,0.,z+sin(t*.7+p.x*.05)*1.6)*uShore*(1.-smoothstep(${(DOCK_X - 30).toFixed(1)},${DOCK_X.toFixed(1)},p.x));
      col=mix(col,mix(vec3(.95),vec3(.2,.25,.34),uNight),clamp(surf*(.45+n),0.,.85));
      float f=1.-exp(-uFog*uFog*dist*dist);
      col=mix(col,uSkyHor,f);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

const domeMat = new THREE.ShaderMaterial({
  uniforms: { ...U },
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main(){ vDir=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
  fragmentShader: /* glsl */ `
    varying vec3 vDir;
    ${GLSL_SKY}
    void main(){
      vec3 d=normalize(vDir);
      float t=pow(clamp(d.y*1.3,0.,1.),.6);
      vec3 c=mix(uSkyHor,uSkyTop,t);
      float s=max(dot(d,uSunDir),0.); float day=1.-uNight;
      float low=1.-smoothstep(.05,.5,uSunDir.y);
      c+=uSunCol*(pow(s,5.)*.1*low+pow(s,48.)*.22)*(.25+.75*day);
      if(d.y>.01){
        vec2 uv=d.xz/(d.y+.14);
        float n=texture2D(uGrain,uv*vec2(.03,.05)+uTime*.0005).g*.62+texture2D(uGrain,uv*vec2(.085,.13)-uTime*.0008).g*.38;
        float cl=smoothstep(.5,.72,n)*smoothstep(.01,.2,d.y);
        float n2=texture2D(uGrain,(uv+uSunDir.xz*.7)*vec2(.03,.05)+uTime*.0005).g;
        vec3 lit=mix(uSkyHor*1.02,uSkyHor*.7+uSunCol*.55,day);
        vec3 cc=mix(lit,mix(uSkyTop,uSkyHor,.45),smoothstep(.35,.75,n2)*.7);
        c=mix(c,cc,cl*mix(.35,.8,day));
        if(uNight>.15){ vec3 q=floor(d*330.); float h=hash21(q.xy+q.z*17.3); vec3 w=fract(d*330.)-.5; c+=vec3(.9,.95,1.)*step(.9972,h)*smoothstep(.5,.1,length(w))*uNight*(1.-cl)*smoothstep(.02,.3,d.y)*(.25+.75*fract(h*913.)); }
      }
      c+=uSunCol*smoothstep(.99935,.99965,s)*mix(1.1,9.,day);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

export class Sky {
  sun = new THREE.DirectionalLight('#fff', 3);
  hemi = new THREE.HemisphereLight('#fff', '#888', 1.5);
  fog: THREE.FogExp2;
  night = 0;
  private lin = new THREE.Color();
  private range: number;

  constructor(
    scene: THREE.Scene,
    private o: { shadow: number; range: number; fog: number },
  ) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), domeMat);
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    scene.add(dome);

    const water = new THREE.Mesh(new THREE.PlaneGeometry(18000, 18000).rotateX(-Math.PI / 2), waterMat);
    water.position.set(0, WATER_Y, 0);
    scene.add(water);

    this.fog = new THREE.FogExp2('#fff', o.fog);
    FOG_UNI.uFog.value = o.fog;
    scene.fog = this.fog;
    this.range = o.range;
    if (o.shadow) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(o.shadow, o.shadow);
      const c = this.sun.shadow.camera;
      c.left = c.bottom = -o.range;
      c.right = c.top = o.range;
      c.near = 10;
      c.far = 560;
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.06;
    }
    scene.add(this.sun, this.sun.target, this.hemi);
  }

  setQuality(size: number, range: number, fog: number) {
    this.o = { shadow: size, range, fog };
    this.range = range;
    this.fog.density = fog;
    FOG_UNI.uFog.value = fog;
    this.sun.castShadow = size > 0;
    if (!size) return;
    const s = this.sun.shadow;
    s.map?.dispose();
    s.map = null;
    s.mapSize.set(size, size);
    s.camera.left = s.camera.bottom = -range;
    s.camera.right = s.camera.top = range;
    s.camera.near = 10;
    s.camera.far = 560;
    s.camera.updateProjectionMatrix();
    s.bias = -0.0006;
    s.normalBias = 0.06;
  }

  /** `direct` is true when three tone-maps in the material rather than in a post pass. */
  update(hour: number, x: number, z: number, direct: boolean, exposure: number) {
    let i = 0;
    while (i < KEYS.length - 2 && hour >= KEYS[i + 1].h) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = smooth(0, 1, (hour - a.h) / (b.h - a.h));
    mixTo(U.uSkyTop.value, a.top, b.top, t);
    mixTo(U.uSkyHor.value, a.hor, b.hor, t);
    mixTo(this.sun.color, a.sun, b.sun, t);
    mixTo(this.hemi.color, a.hs, b.hs, t);
    mixTo(this.hemi.groundColor, a.hg, b.hg, t);
    this.sun.intensity = lerp(a.si, b.si, t);
    this.hemi.intensity = lerp(a.hi, b.hi, t);
    this.night = lerp(a.night, b.night, t);
    U.uNight.value = this.night;
    U.uSunCol.value.copy(this.sun.color).multiplyScalar(clamp(this.sun.intensity / 3, 0.1, 1.3));
    U.uGroundCol.value.copy(this.hemi.groundColor).multiplyScalar(0.55);

    // sun crosses east to west and hangs over the sea; the moon takes the night shift
    const d = U.uSunDir.value;
    if (hour > 5.4 && hour < 20.1) {
      const k = ((hour - 5.7) / 13.9) * Math.PI;
      d.set(Math.cos(k), Math.max(0.1, Math.sin(k) * 0.95), 0.42).normalize();
    } else d.set(0.35, 0.72, -0.42).normalize();

    this.lin.copy(U.uSkyHor.value);
    if (direct) aces(this.lin, exposure, this.fog.color);
    else this.fog.color.copy(this.lin);

    // snap the shadow camera to texels so edges do not crawl
    const step = this.o.shadow ? (this.range * 2) / this.o.shadow : 1;
    const sx = Math.round(x / step) * step;
    const sz = Math.round(z / step) * step;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx + d.x * 260, d.y * 260, sz + d.z * 260);
  }
}
