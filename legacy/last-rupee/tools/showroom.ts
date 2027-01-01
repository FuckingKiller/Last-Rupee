import * as THREE from 'three';
import { loadPeople, buildStranger } from '../src/game/people';
import { Human, LOOKS, starLook, veerLook } from '../src/game/humans';
import { Rig } from '../src/game/motion';
import { U } from '../src/game/shared';
import { grainTexture } from '../src/game/textures';
const c = document.getElementById('c') as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
const s = new THREE.Scene(); s.background = new THREE.Color('#b9c4cf');
const sun = new THREE.DirectionalLight('#fff1da', 2.9); sun.position.set(2.2, 4, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -2 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; s.add(sun, new THREE.HemisphereLight('#dfeaff', '#8d7a66', 1.5));
const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a9a39a' })); fl.receiveShadow = true; s.add(fl);
U.uGrain.value = grainTexture(); U.uSunDir.value.copy(sun.position).normalize(); U.uSunCol.value.set('#fff1da');
const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
const w: any = window; w.THREE = THREE;
const size = () => { r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
await loadPeople(r, () => {});
let hs: Human[] = [];
w.show = (specs: any[], o: any) => {
  if (o.bg) s.background = new THREE.Color(o.bg); size(); hs.forEach((h) => h.dispose()); hs = [];
  specs.forEach((q, i) => {
    const look = q.raw ? { ...LOOKS[q.id as 'veer'], ...q.raw } : q.glow ? starLook(q.id, q.glow) : q.veer ? veerLook(q.veer[0], q.veer[1], !!q.ink) : LOOKS[q.id as 'veer'];
    const h = new Human(look); h.root.position.set((i % (o.cols ?? 99) - (Math.min(specs.length, o.cols ?? 99) - 1) / 2) * (o.gap ?? 0.8), 0, -Math.floor(i / (o.cols ?? 99)) * 1.2); h.root.rotation.y = q.h ?? 0; s.add(h.root); h.mood = q.mood ?? 'calm'; h.amp = q.amp ?? 0; h.gaze = q.gaze === false ? null : cam.position; hs.push(h);
  });
  const L = new THREE.Vector3(...(o.look as [number, number, number])); cam.position.set(...(o.pos as [number, number, number])); cam.fov = o.fov ?? 30; cam.updateProjectionMatrix(); cam.lookAt(L);
  for (let k = 0; k < 45; k++) hs.forEach((h, i) => { h.pose(0.033, specs[i].pose ?? 'move', specs[i].speed ?? 0, 3 + k * 0.033 + i, 0); h.face(0.033, !!specs[i].amp); if (specs[i].blinkless !== false) h['blink' as never] = 9 as never; });
  if (o.punch) { hs.forEach((h, i) => { h.punch(i); for (let k = 0; k < 7; k++) h.pose(0.033, 'guard', 0, 4 + k * 0.033); }); }
  if (o.fall) { hs.forEach((h, i) => { h.fall(new THREE.Vector3(1.5, 2.5, 5), 0.5); for (let k = 0; k < (o.fall as number[])[i]; k++) h.tumble(1 / 30, () => 0); if ((o.up as number[])?.[i]) { const m = h.doll!.mid; const y = h.getUp(); h.root.position.set(m.x, 0, m.z); h.root.rotation.y = y; for (let k = 0; k < (o.up as number[])[i]; k++) h.pose(1 / 30, 'getup', 0, k / 30); } }); }
  r.render(s, cam); return hs.map((h) => [h.rig.H.toFixed(2), r.info.render.triangles]);
};
w.crowd = (looks: any[], o: any) => { hs.forEach((h) => h.dispose()); hs = []; size(); const t0 = performance.now(); const out = looks.map((l, i) => { const g = buildStranger(l); const bones = g.J.map(() => new THREE.Bone()); return [g.geo.index!.count / 3, i]; }); return [out, performance.now() - t0]; };
w.clips = () => ['idle', 'walk', 'run', 'dance', 'talk1', 'getup'].map((n) => [n, Rig.secs(n), Rig.pace(n)]);
w.ready = true;
