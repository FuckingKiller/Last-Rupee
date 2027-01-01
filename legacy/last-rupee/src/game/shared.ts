import * as THREE from 'three';

/** Uniforms every custom material reads, so the whole city shares one sky and one clock. */
export const U = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uSkyTop: { value: new THREE.Color('#3b82cc') },
  uSkyHor: { value: new THREE.Color('#f6dcae') },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color('#ffffff') },
  uGroundCol: { value: new THREE.Color('#555555') },
  uGrain: { value: null as THREE.Texture | null },
};

export const GLSL_SKY = /* glsl */ `
uniform float uTime; uniform float uNight;
uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uGroundCol;
uniform sampler2D uGrain;
float hash21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 skyRefl(vec3 d){
  float t=clamp(d.y*1.35+.06,0.,1.);
  vec3 c=mix(uSkyHor,uSkyTop,pow(t,.62));
  c=mix(uGroundCol,c,smoothstep(-.14,.05,d.y));
  float s=max(dot(d,uSunDir),0.);
  c+=uSunCol*(pow(s,20.)*.3+pow(s,380.)*2.4);
  return c;
}
`;

const V_PARS = /* glsl */ `
varying vec3 vWP; varying vec3 vWN;
`;
const V_WORLD = /* glsl */ `
#include <project_vertex>
{ vec4 wq=vec4(transformed,1.); vec3 wn=objectNormal;
#ifdef USE_INSTANCING
  wq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;
#endif
  vWP=(modelMatrix*wq).xyz; vWN=normalize(mat3(modelMatrix)*wn); }
`;

type Shader = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };

function hook(mat: THREE.Material, key: string, fn: (s: Shader) => void) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + V_PARS)
      .replace('#include <project_vertex>', V_WORLD);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + V_PARS + GLSL_SKY);
    fn(s as unknown as Shader);
  };
  mat.customProgramCacheKey = () => key;
}

/* ---------- buildings: windows are drawn in the shader, so one material covers the whole city ---------- */

export const facadeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
hook(facadeMat, 'facade', (s) => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 aFac; flat varying vec2 vFac; varying vec2 vCell;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFac=aFac; vCell=uv;');
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      /* glsl */ `#include <common>
flat varying vec2 vFac; varying vec2 vCell;
float rectM(vec2 f, vec4 r, vec2 aa){
  vec2 lo=smoothstep(r.xy-aa,r.xy+aa,f), hi=1.-smoothstep(r.zw-aa,r.zw+aa,f);
  return lo.x*lo.y*hi.x*hi.y;
}`,
    )
    .replace(
      '#include <color_fragment>',
      /* glsl */ `#include <color_fragment>
float gGlass=0., gLit=0., gRef=1.; vec3 gLitC=vec3(0.); vec2 gJit=vec2(0.);
{
  float st=floor(vFac.x+.5);
  vec3 wall=diffuseColor.rgb;
  float side=1.-abs(vWN.y);
  float g1=texture2D(uGrain, vec2((vWP.x+vWP.z)*.045, vWP.y*.03+vWP.x*.02*abs(vWN.y))).g;
  float g2=texture2D(uGrain, vec2((vWP.x+vWP.z)*.31, (vWP.y+vWP.z*abs(vWN.y))*.31)).g;
  wall*=.86+.2*g1+.1*g2;
  wall*=mix(1., mix(.7,1.,smoothstep(0.,4.5,vWP.y)), side);
  if(st>6.5){
    diffuseColor.rgb=wall*.9; gLit=1.; gLitC=diffuseColor.rgb*(uNight*3.2+.06);
  } else if(st>.5){
    vec2 cell=floor(vCell), f=fract(vCell), fw=fwidth(vCell);
    vec2 aa=clamp(fw*.8,vec2(.002),vec2(.45));
    float far=smoothstep(.3,1.05,max(fw.x,fw.y));
    float rnd=hash21(cell+vFac.y*173.1+vec2(11.7,3.1)), rnd2=fract(rnd*57.31);
    vec4 r=vec4(.27,.22,.73,.8); float p=.42; vec3 tint=vec3(.045,.06,.075); float day=0.;
    if(st<1.5){
      float fr=rectM(f,r+vec4(-.06,-.05,.06,.05),aa);
      wall=mix(wall,wall*1.2+.025,fr*(1.-far));
      wall=mix(wall,wall*.66,rectM(f,vec4(r.x-.1,r.y-.12,r.z+.1,r.y-.055),aa)*(1.-far));
      tint=mix(tint,vec3(.34,.3,.24),step(.7,rnd2)*step(.45,f.y)*.8);
      float cross_=1.-rectM(vec2(f.x,.5),vec4(.485,0.,.515,1.),aa); tint*=mix(1.,cross_*.4+.6,1.-far);
    } else if(st<2.5){ r=vec4(.02,.3,.98,.86); p=.5; gRef=1.3; wall=mix(wall,wall*.8,rectM(f,vec4(0.,.24,1.,.3),aa)*(1.-far));
    } else if(st<3.5){ r=vec4(.02,.045,.98,.97); p=.36; tint=wall*.3; gRef=2.3; rnd=mix(rnd,hash21(vec2(floor(cell.x/3.),cell.y)+vFac.y*91.),.65);
    } else if(st<4.5){ r=vec4(.045,.1,.955,.74); p=.94; tint=vec3(.09,.085,.08); day=.22; gRef=1.2; wall*=mix(1.,.62,step(.78,f.y)*(1.-far));
    } else if(st<5.5){
      float c=abs(fract(dot(vWP.xz,abs(vWN.zx))*1.4)-.5)*2.; wall*=mix(.8+.24*c,.92,clamp(far*3.,0.,1.));
      r=vec4(.14,.74,.86,.88); p=.3;
    } else {
      r=vec4(.15,.24,.85,.8); p=.46;
      wall=mix(wall,wall*1.14+.05,rectM(f,vec4(-1.,0.,2.,.1),aa)*(1.-far));
      wall=mix(wall,wall*.72,rectM(f,vec4(.08,.83,.92,.9),aa)*(1.-far));
      tint=mix(tint,vec3(.42,.38,.32),step(.62,rnd2)*step(.35,abs(f.x-.5)*2.)*.7);
    }
    float cov=(r.z-r.x)*(r.w-r.y);
    float m=mix(rectM(f,r,aa),cov,far);
    float lvl=max(uNight,day);
    float on=step(rnd,p*lvl);
    gLit=mix(m*on,p*lvl*cov,far)*side;
    gLitC=mix(vec3(1.,.66,.3),vec3(.72,.86,1.),step(.76,rnd2));
    gLitC*=(.45+.75*fract(rnd*91.7))*(.6+.55*f.y)*mix(.35,1.5,uNight);
    gGlass=m*mix(1.-on*.8,1.,far)*side;
    gJit=vec2(rnd-.5,rnd2-.5);
    diffuseColor.rgb=mix(wall,tint,m*side);
  } else diffuseColor.rgb=wall;
}`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
if(gGlass>.001){
  vec3 V=normalize(vWP-cameraPosition); vec3 N=normalize(vWN+vec3(gJit.y,gJit.x,gJit.y)*.05);
  vec3 R=reflect(V,N); float fr=.1*gRef+.75*pow(1.-max(dot(-V,N),0.),3.5);
  totalEmissiveRadiance+=skyRefl(R)*fr*gGlass*.85;
}
totalEmissiveRadiance+=gLitC*gLit;`,
    );
});

/* ---------- ground: textured, broken up with world-space grain so tiling never shows ---------- */

export function groundMat(map: THREE.Texture | null, amount = 1, opts: THREE.MeshLambertMaterialParameters = {}) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, ...opts });
  hook(m, 'ground' + amount, (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      /* glsl */ `#include <color_fragment>
{ float a=texture2D(uGrain,vWP.xz*.011).b, b=texture2D(uGrain,vWP.xz*.07+.3).g, c=texture2D(uGrain,vWP.xz*.9).r;
  diffuseColor.rgb*=mix(1.,.62+.42*a+.3*b+.12*c,${amount.toFixed(2)}); }`,
    );
  });
  return m;
}

/* ---------- props and people ---------- */

const PAINT = /* glsl */ `
vColor=vec4(color,1.);
#ifdef USE_INSTANCING_COLOR
  vColor.rgb=mix(vColor.rgb,vColor.rgb*instanceColor.rgb,aMat.z);
#endif
`;

function modelMat(key: string, side: THREE.Side, sway: boolean) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side });
  hook(m, key, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying float vEm; uniform float uTime; uniform float uNight;')
      .replace('#include <color_vertex>', PAINT + 'vEm=aMat.x>1.5?aMat.x-1.:aMat.x*(uNight*2.6+.02);');
    if (sway)
      s.vertexShader = s.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
{ float ph=0.;
#ifdef USE_INSTANCING
  ph=instanceMatrix[3].x*.21+instanceMatrix[3].z*.13;
#endif
  float k=position.y*position.y*.0016;
  transformed.x+=(sin(uTime*1.1+ph)+.4*sin(uTime*2.7+ph*2.+position.x))*k;
  transformed.z+=cos(uTime*.9+ph*1.3+position.z*.5)*k; }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vEm;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*vEm;');
  });
  return m;
}

export const propMat = modelMat('prop', THREE.FrontSide, false);
export const leafMat = modelMat('leaf', THREE.DoubleSide, true);

/** Soft wrap light plus a sky-coloured rim, so people read as round and warm. */
const skinLight = (vertexTint: boolean) => (s: Shader) => {
  s.fragmentShader = s.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    /* glsl */ `#include <emissivemap_fragment>
{ vec3 V=normalize(cameraPosition-vWP), W=normalize(vWN); float nv=abs(dot(V,W)); float rim=pow(1.-nv,3.);
  float wrap=clamp(dot(W,uSunDir)*.5+.5,0.,1.);
  totalEmissiveRadiance+=diffuseColor.rgb*(uSunCol*wrap*wrap*.2*(1.-uNight*.4)+rim*mix(uSkyHor*.6,vec3(.2,.25,.4),uNight)+vec3(.1,.085,.075)); }`,
  );
  if (vertexTint) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=.9+.2*texture2D(uGrain,vWP.xy*7.+vWP.zz*3.).r;');
};
export const humanMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
hook(humanMat, 'human', skinLight(true));
export function faceMaterial(map: THREE.Texture) {
  const m = new THREE.MeshLambertMaterial({ map });
  hook(m, 'face', skinLight(false));
  return m;
}

/* ---------- cars: gloss, lamps, brake lights and sirens all from vertex data ---------- */

export const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0 });
hook(carMat, 'car', (s) => {
  s.vertexShader = s.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nattribute vec3 aMat; attribute vec2 aCar; varying vec2 vM; uniform float uTime; uniform float uNight;',
    )
    .replace(
      '#include <color_vertex>',
      PAINT +
        /* glsl */ `
float em=0.;
if(aMat.x>5.5) em=aCar.y*7.*step(fract(uTime*2.8),.5);
else if(aMat.x>4.5) em=aCar.y*7.*step(.5,fract(uTime*2.8));
else if(aMat.x>2.5) em=.45+1.8*uNight;
else if(aMat.x>1.5) em=.12+uNight*.9*min(aCar.y,1.)+aCar.x*3.;
else if(aMat.x>.5) em=min(aCar.y,1.)*(.3+2.6*uNight);
vM=vec2(em,aMat.y);`,
    );
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vM;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vM.y,.08,1.);')
    .replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
{ vec3 V=normalize(vWP-cameraPosition), N=normalize(vWN); vec3 R=reflect(V,N);
  float fr=.05+.8*pow(1.-max(dot(-V,N),0.),4.);
  totalEmissiveRadiance+=skyRefl(R)*fr*(1.-vM.y)*.95+vColor.rgb*vM.x; }`,
    );
});

/** Crowd: one draw call per body type, limbs swing in the vertex shader. */
export const crowdMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
hook(crowdMat, 'crowd', (s) => {
  s.vertexShader = s.vertexShader
    .replace(
      '#include <common>',
      /* glsl */ `#include <common>
attribute vec4 aLimb; attribute vec2 aAnim; attribute vec3 iSkin; attribute vec3 iTop; attribute vec3 iBot; attribute vec3 iHair;
vec3 rotAt(vec3 p,float piv,float a){ float c=cos(a),s=sin(a); p.y-=piv; p=vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z); p.y+=piv; return p; }
vec3 rotN(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z); }
void limb(out float a1,out float a2){
  float ph=aAnim.x+(aLimb.w>0.?0.:3.14159); a1=0.; a2=0.;
  if(aLimb.x>.5&&aLimb.x<2.5){ a1=-aAnim.y*sin(ph); if(aLimb.x>1.5) a2=aAnim.y*1.5*max(0.,cos(ph)); }
  else if(aLimb.x>2.5){ a1=aAnim.y*.75*sin(ph); if(aLimb.x>3.5) a2=-.3-aAnim.y*.7; }
}`,
    )
    .replace(
      '#include <color_vertex>',
      /* glsl */ `vColor=vec4(color,1.);
{ float sl=floor(color.r*8.+.5); vec3 tint=vec3(color.g);
  if(sl<.5) vColor.rgb=iSkin*tint; else if(sl<1.5) vColor.rgb=iTop*tint; else if(sl<2.5) vColor.rgb=iBot*tint;
  else if(sl<3.5) vColor.rgb=iHair*tint; else vColor.rgb=vec3(.05)*tint; }`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
float la1,la2; limb(la1,la2); objectNormal=rotN(rotN(objectNormal,la2),la1);`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
transformed=rotAt(rotAt(transformed,aLimb.z,la2),aLimb.y,la1);`,
    );
});
