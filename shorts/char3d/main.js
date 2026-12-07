// char3d: a 3D anime character (VRM, MToon toon shading) driven by CC0 motion clips, cut with the
// approved 9-shot multi-angle edit. Poses step at 12 fps (anime "on twos"); camera and hair physics run at 60 fps.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

const W = 1080, H = 1920, HERO_H = 1.78;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t), easeOut = t => 1 - Math.pow(1 - t, 3);
const back = t => { const c = 2.2; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };
function rnd(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer, output canvas ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.SRGBColorSpace;
const out = document.getElementById('c'), g = out.getContext('2d');
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc9786a, 45, 230);
const cam = new THREE.PerspectiveCamera(45, W / H, 0.03, 2000);
const SUN = V3(0.75, 0.42, -0.52).normalize();
const sunLight = new THREE.DirectionalLight(0xffe2c0, 2.4); sunLight.position.copy(SUN).multiplyScalar(50); scene.add(sunLight, sunLight.target);
scene.add(new THREE.HemisphereLight(0x8fa0ff, 0x7a4a2a, 1.1));

// ---------- world (toon materials + inked outlines) ----------
const INK = 0x16110f;
const grad = (() => { const d = new Uint8Array([90, 170, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = c => new THREE.MeshToonMaterial({ color: c, gradientMap: grad });
const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
function inked(geo, mat, k = 1.04) { const grp = new THREE.Group(); const m = new THREE.Mesh(geo, mat); const o = new THREE.Mesh(geo, inkMat); o.scale.setScalar(k); grp.add(o, m); return grp; }

const TAKE = 4.25, LANDT = 5.25;
function rootX(s) {
  if (s < 1.15) return 0; const d = s - 1.15;
  const x = d < 0.4 ? 0.5 * 17.5 * d * d : 1.4 + 7 * (d - 0.4);
  if (s <= LANDT) return x;
  const x0 = 1.4 + 7 * (LANDT - 1.55), e = s - LANDT; return x0 + 7 * (1 - Math.exp(-6 * e)) / 6;
}
const airY = s => (s > TAKE && s < LANDT) ? 4 * 1.4 * (s - TAKE) * (1 - (s - TAKE)) : 0;
const XT = rootX(TAKE) + 3.5, TW = 1.7;

{ // sky dome
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: SUN } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; uniform vec3 sun;
      void main(){ float h = vD.y; vec3 top = vec3(.09,.11,.29), mid = vec3(.43,.17,.38), low = vec3(.96,.43,.25), hor = vec3(1.,.72,.42);
        vec3 c = h > .35 ? mix(mid, top, clamp((h-.35)/.5,0.,1.)) : h > .08 ? mix(low, mid, (h-.08)/.27) : mix(hor, low, clamp(h/.08,0.,1.));
        float sd = max(dot(normalize(vD), sun), 0.); c += vec3(1.,.8,.55) * (pow(sd, 18.) * .6 + smoothstep(.9985,.999,sd) * .8);
        gl_FragColor = vec4(c, 1.); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m); sky.renderOrder = -1; scene.add(sky);
}
{ // ground with a real trench
  const sand = toon(0xc99d64), dark = toon(0x3a2618), wall = toon(0x5a3b24);
  const a = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), sand); a.rotation.x = -Math.PI / 2;
  // cut: two big planes either side of the trench
  const left = new THREE.Mesh(new THREE.PlaneGeometry(500, 1000), sand); left.rotation.x = -Math.PI / 2; left.position.set(XT - TW - 250, 0, 0);
  const right = left.clone(); right.position.set(XT + TW + 250, 0, 0);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(TW * 2, 1000), dark); floor.rotation.x = -Math.PI / 2; floor.position.set(XT, -1.6, 0);
  const w1 = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1.6), wall); w1.rotation.y = Math.PI / 2; w1.position.set(XT - TW, -0.8, 0);
  const w2 = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1.6), wall); w2.rotation.y = -Math.PI / 2; w2.position.set(XT + TW, -0.8, 0);
  scene.add(left, right, floor, w1, w2);
  const grid = new THREE.GridHelper(200, 100, 0x7a5530, 0x7a5530); grid.material.transparent = true; grid.material.opacity = 0.18; grid.position.set(XT, 0.005, 0); scene.add(grid);
  // sandbags on both lips
  const bagGeo = new THREE.SphereGeometry(1, 10, 6); bagGeo.scale(0.3, 0.13, 0.17);
  const r = rnd(4), bagMat = toon(0xb08c5a), N = 2 * 2 * 40, im = new THREE.InstancedMesh(bagGeo, bagMat, N), io = new THREE.InstancedMesh(bagGeo, inkMat, N);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sx = new THREE.Vector3(); let i = 0;
  for (const x of [XT - TW - 0.2, XT + TW + 0.2]) for (let row = 0; row < 2; row++) for (let k = 0; k < 40; k++) {
    const p = V3(x, 0.12 + row * 0.22, -12 + k * 0.62 + row * 0.31); Q.setFromAxisAngle(V3(0, 1, 0), Math.PI / 2 + (r() - 0.5) * 0.3);
    M.compose(p, Q, Sx.set(1, 1, 1)); im.setMatrixAt(i, M); M.compose(p, Q, Sx.set(1.08, 1.15, 1.12)); io.setMatrixAt(i, M); i++; }
  scene.add(io, im);
}
{ // paper-cut pines, mountains
  const r = rnd(7);
  const trunkG = new THREE.CylinderGeometry(0.1, 0.14, 1, 6), coneG = new THREE.ConeGeometry(1, 1, 7);
  const greens = [toon(0x2f5d3a), toon(0x3b6e43), toon(0x294f35)], brown = toon(0x5b3a24);
  for (let n = 0; n < 80; n++) {
    const side = r() < 0.6 ? -1 : 1, x = -25 + r() * 90, z = side * (side < 0 ? 6 + r() * 26 : 9 + r() * 20), h = 2.6 + r() * 4, gm = greens[Math.floor(r() * 3)];
    if (Math.abs(x - XT) < TW + 1 && Math.abs(z) < 14) continue;
    const t = new THREE.Group(); const tr = inked(trunkG, brown, 1.25); tr.scale.set(1, h * 0.3, 1); tr.position.y = h * 0.15; t.add(tr);
    for (let k = 0; k < 3; k++) { const c = inked(coneG, gm, 1.06); const w = h * (0.34 - k * 0.08); c.scale.set(w, h * 0.42, w); c.position.y = h * (0.22 + k * 0.25) + h * 0.21; c.rotation.y = r() * 3; t.add(c); }
    t.position.set(x, 0, z); scene.add(t);
  }
  const mg = new THREE.ConeGeometry(1, 1, 5), mm = [toon(0x6b4a78), toon(0x82597f), toon(0x5d4470)];
  for (let n = 0; n < 30; n++) { const a = n / 30 * Math.PI * 2 + r() * 0.2, d = 120 + r() * 50, h = 22 + r() * 34;
    const m = new THREE.Mesh(mg, mm[n % 3]); m.material.flatShading = true; m.scale.set(h * (0.9 + r() * 0.7), h, h * (0.9 + r() * 0.7)); m.position.set(25 + Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d); m.rotation.y = r() * 3; scene.add(m); }
}
// soft sprite for dust / smoke
const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const PUFFS = []; for (let i = 0; i < 160; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xe9cfa0, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); PUFFS.push(s); }
const SMOKE = []; for (const [x, z] of [[70, -45], [-25, -60], [45, 55], [5, 70], [95, 20]]) for (let i = 0; i < 7; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x4a3640, transparent: true, opacity: 0.75 - i * 0.07, depthWrite: false, fog: false })); s.userData = { x, z, i }; scene.add(s); SMOKE.push(s); }

// ---------- character ----------
const loader = new GLTFLoader(); loader.register(p => new VRMLoaderPlugin(p));
const MALE = location.search.includes('hero=male'); let MB = {};
let vrm, charRoot, ual, mixer, CL, UB = {}, REST = {}, hipScale = 1, ualHipRest;
const MAP = { pelvis: 'hips', spine_01: 'spine', spine_02: 'chest', spine_03: 'upperChest', neck_01: 'neck', Head: 'head' };
for (const [s, S] of [['l', 'left'], ['r', 'right']]) {
  Object.assign(MAP, { [`clavicle_${s}`]: `${S}Shoulder`, [`upperarm_${s}`]: `${S}UpperArm`, [`lowerarm_${s}`]: `${S}LowerArm`, [`hand_${s}`]: `${S}Hand`,
    [`thigh_${s}`]: `${S}UpperLeg`, [`calf_${s}`]: `${S}LowerLeg`, [`foot_${s}`]: `${S}Foot`, [`ball_${s}`]: `${S}Toes`,
    [`thumb_01_${s}`]: `${S}ThumbMetacarpal`, [`thumb_02_${s}`]: `${S}ThumbProximal`, [`thumb_03_${s}`]: `${S}ThumbDistal` });
  for (const [f, F] of [['index', 'Index'], ['middle', 'Middle'], ['ring', 'Ring'], ['pinky', 'Little']])
    Object.assign(MAP, { [`${f}_01_${s}`]: `${S}${F}Proximal`, [`${f}_02_${s}`]: `${S}${F}Intermediate`, [`${f}_03_${s}`]: `${S}${F}Distal` });
}
const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
function sample(name, t) { // one CC0 clip at time t -> pose in VRM normalized space
  const clip = CL[name]; mixer.stopAllAction(); const a = mixer.clipAction(clip); a.play(); a.time = clamp(t, 0, clip.duration - 1e-4); a.weight = 1; mixer.update(0);
  ual.scene.updateMatrixWorld(true);
  const pose = { q: {}, p: null };
  for (const n in UB) pose.q[MAP[n]] = UB[n].quaternion.clone().premultiply(REST[n].pW).multiply(REST[n].wInv);
  pose.p = UB.pelvis.getWorldPosition(new THREE.Vector3()).multiplyScalar(hipScale);
  pose.lq = {}; for (const n in UB) pose.lq[n] = UB[n].quaternion.clone(); pose.lp = UB.pelvis.position.clone();
  return pose;
}
const loopT = (name, t) => ((t % CL[name].duration) + CL[name].duration) % CL[name].duration;
function mixPose(a, b, t) { const o = { q: {}, p: a.p.clone().lerp(b.p, t), lq: {}, lp: a.lp.clone().lerp(b.lp, t) }; for (const k in a.q) o.q[k] = a.q[k].clone().slerp(b.q[k], t); for (const k in a.lq) o.lq[k] = a.lq[k].clone().slerp(b.lq[k], t); return o; }
function poseAt(s) {
  const idle = t => sample('Idle_Loop', loopT('Idle_Loop', t)), sprint = t => sample('Sprint_Loop', loopT('Sprint_Loop', t * 1.05));
  if (s < 1.0) return idle(s + 0.4);
  if (s < 1.15) return mixPose(idle(1.4), sprint(0), ease((s - 1) / 0.15));
  if (s < 4.0) return sprint(s - 1.15);
  const JS = CL.Jump_Start.duration, JL = CL.Jump_Land.duration, PC = CL.Punch_Cross.duration;
  if (s < TAKE) return mixPose(sprint(4.0 - 1.15), sample('Jump_Start', JS * 0.35 + (s - 4) / 0.25 * JS * 0.65), ease((s - 4) / 0.12));
  if (s < LANDT) return sample('Jump_Loop', loopT('Jump_Loop', s - TAKE));
  const land = (s - LANDT) * 1.2;
  if (land < JL) return sample('Jump_Land', land);
  const P0 = 6.45, hit = PC * 0.5;
  if (s < P0) return mixPose(sample('Jump_Land', JL), idle(s), ease((s - LANDT - JL / 1.2) / 0.3));
  return sample('Punch_Cross', Math.min((s - P0) * 1.1, hit));
}
let lastS = 0;
function applyPose(pose, s) {
  if (MALE) { for (const n in pose.lq) if (MB[n]) MB[n].quaternion.copy(pose.lq[n]); MB.pelvis.position.copy(pose.lp); return; }
  for (const k in pose.q) { const nb = vrm.humanoid.getNormalizedBoneNode(k); if (nb) nb.quaternion.copy(pose.q[k]); }
  const hips = vrm.humanoid.getNormalizedBoneNode('hips'); hips.position.copy(pose.p);
  const em = vrm.expressionManager;
  em.setValue('blink', s < 0.38 ? 1 : s < 0.45 ? 1 - (s - 0.38) / 0.07 : 0);
  em.setValue('angry', s < 0.45 ? 0.3 : 0.85);
  em.setValue('aa', s > 6.5 && s < 7.6 ? 0.9 : (s > 1.15 && s < 4.3 ? 0.35 : 0));
  const dt = clamp(Math.abs(s - lastS), 1 / 400, 1 / 30); lastS = s; vrm.update(dt);
}
const J = {};
const MJ = { head: 'Head', chest: 'spine_03', hips: 'pelvis', rightHand: 'hand_r', leftFoot: 'foot_l', neck: 'neck_01' };
function readJoints() { if (MALE) { for (const k in MJ) J[k] = MB[MJ[k]].getWorldPosition(new THREE.Vector3()); J.head.y += 0.085; return; } for (const k of ['head', 'chest', 'hips', 'rightHand', 'leftFoot']) J[k] = vrm.humanoid.getRawBoneNode(k).getWorldPosition(new THREE.Vector3()); }

// ---------- signature red scarf (ring + two flying tails), ink outlines ----------
const SCARF_RED = toon(0xc8161f); SCARF_RED.side = THREE.DoubleSide;
const scarfRing = inked(new THREE.TorusGeometry(0.075, 0.035, 8, 20), SCARF_RED, 1.0);
scarfRing.children[0].scale.setScalar(1.12); scene.add(scarfRing);
const TAILS = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), SCARF_RED), o = new THREE.Mesh(new THREE.BufferGeometry(), inkMat); scene.add(o, m); return { m, o }; });
const RING = 8, NPT = 12;
function ribbon(geo, pts, w0, th, grow) {
  const pos = new Float32Array(pts.length * RING * 3), idx = [];
  for (let i = 0; i < pts.length; i++) {
    const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    let side = new THREE.Vector3(0, 1, 0).cross(t); if (side.lengthSq() < 1e-4) side.set(0, 0, 1); side.normalize(); const nrm = t.clone().cross(side).normalize();
    const w = w0 * (1 - 0.55 * i / (pts.length - 1)) + grow, h = th + grow;
    for (let k = 0; k < RING; k++) { const a = k / RING * Math.PI * 2, p = pts[i].clone().addScaledVector(side, Math.cos(a) * w).addScaledVector(nrm, Math.sin(a) * h); pos.set([p.x, p.y, p.z], (i * RING + k) * 3); }
  }
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < RING; k++) { const a = i * RING + k, b = i * RING + (k + 1) % RING; idx.push(a, b, a + RING, b, b + RING, a + RING); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); geo.attributes.position.needsUpdate = true; geo.computeBoundingSphere();
}
const speedAt = s => Math.abs(rootX(s + 0.02) - rootX(s - 0.02)) / 0.04;
function updateScarf(s) {
  if (MALE) { scarfRing.visible = false; TAILS.forEach(t => { t.m.visible = t.o.visible = false; }); return; }
  const neck = vrm.humanoid.getRawBoneNode('neck').getWorldPosition(new THREE.Vector3()), chest = J.chest, up = neck.clone().sub(chest).normalize();
  const c = neck.clone().lerp(chest, 0.25); scarfRing.position.copy(c); scarfRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
  const sp = clamp(speedAt(s) / 7 + (airY(s) > 0 ? 0.7 : 0)), wind = 0.6 + 0.5 * sp, droop = lerp(0.85, 0.08, sp);
  TAILS.forEach(({ m, o }, n) => {
    const off = n ? -0.035 : 0.035, pts = [c.clone().add(V3(-0.07, -0.01, off))];
    for (let i = 1; i < NPT; i++) { const a = droop + 0.42 * wind * Math.sin(s * 14 - i * 0.8 + n * 1.7) * (i / NPT);
      const d = V3(-Math.cos(a), -Math.sin(a), 0.28 * Math.sin(s * 8.5 - i * 0.65 + n * 2.3) * (i / NPT) + off * 1.5).normalize();
      pts.push(pts[i - 1].clone().addScaledVector(d, n ? 0.105 : 0.125)); }
    ribbon(m.geometry, pts, 0.07, 0.012, 0); ribbon(o.geometry, pts, 0.07, 0.012, 0.011); o.renderOrder = 0; m.renderOrder = 1;
  });
}
// inked outline for skinned meshes (inverted hull pushed along the skinned normal)
const LOOSE_SH = [];
const looseGLSL = sh => { sh.uniforms.uT = { value: 0 }; LOOSE_SH.push(sh);
  sh.vertexShader = 'uniform float uT; attribute float loose;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * loose * (0.05 + 0.014 * sin(uT * 17.0 + position.y * 22.0));'); };
function inkSkinned(mesh, width) {
  const mat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\n transformed += normalize(objectNormal) * ${width.toFixed(4)} * OWV;`).replace('void main() {', (mesh.geometry.attributes.ow ? 'attribute float ow;\n#define OWV ow\n' : '#define OWV 1.0\n') + 'void main() {'); if (mesh.geometry.attributes.loose) looseGLSL(sh); };
  const o = new THREE.SkinnedMesh(mesh.geometry, mat); o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false;
  if (mesh.morphTargetInfluences) o.morphTargetInfluences = mesh.morphTargetInfluences;
  mesh.parent.add(o); o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale);
}

// ---------- the approved cut: 9 shots in 10 s (cameras from char-lab) ----------
const SHOTS = [
  { a: 0.0, b: 1.1, s0: 0.0, rate: 0.9, fx: 'glint', cam: (u, x) => [J.head.clone().add(MALE ? V3(0.95 - 0.15 * u, -0.04, 0.22) : V3(0.62 - 0.12 * u, -0.05, 0.16)), J.head.clone().add(V3(0, 0.0, 0)), 30, -0.07] },
  { a: 1.1, b: 2.1, s0: 0.95, rate: 1.0, cam: (u, x) => [V3(x * 0.6 + 1.4, 0.8, 5.0), V3(x + 1.0, 0.95, 0), 46, 0.03] },
  { a: 2.1, b: 2.9, s0: 1.95, rate: 1.0, cam: (u, x) => [V3(rootX(1.95) + 5.8 + 2.4 * u, 0.2, 0.95), V3(x, 0.8, 0), 56, 0.04] },
  { a: 2.9, b: 3.9, s0: 2.75, rate: 1.0, fx: 'speed', cam: (u, x) => [V3(x + 0.5, 1.2, 2.5), V3(x + 0.1, 1.05, 0), 50, 0.13] },
  { a: 3.9, b: 4.5, s0: 3.75, rate: 0.75, cam: (u, x) => [V3(x - 2.3, 0.75, 0.85), V3(x + 6, 0.45, -0.2), 52, -0.05] },
  { a: 4.5, b: 6.0, s0: 4.2, rate: 0.5, fx: 'focus', cam: (u, x) => [V3(XT + 0.5, 0.14, 1.75), J.chest.clone().add(V3(0, 0.1, 0)), 62, lerp(-0.16, 0.12, ease(u))] },
  { a: 6.0, b: 6.6, s0: 4.95, rate: 0.45, cam: (u, x) => [V3(x - 2.2, 6.6, 3.0), V3(x + 1.2, 0.5, 0), 44, 0] },
  { a: 6.6, b: 7.6, s0: 5.22, rate: 0.8, cam: (u, x) => [V3(rootX(5.25) + 4.0 - 0.5 * u, 0.35, 3.2), V3(rootX(5.25) + 1.3, 0.7, 0.3), 48, -0.04] },
  { a: 7.6, b: 10.0, s0: 6.02, rate: 1.0, fx: 'hero', cam: (u, x) => { const e = ease(u); return [V3(x + lerp(2.4, 1.5, e), lerp(0.35, 0.85, e), lerp(2.6, 1.6, e)), V3(x + 0.35, lerp(1.2, 1.35, e), 0), lerp(46, 38, e), lerp(0.06, -0.03, e)]; } },
];
// explainer cut: same grammar, plus a bullet-time freeze with arrows and on-screen text (no voice)
const AR = '"DejaVu Sans", sans-serif';
const EXPL = [
  { a: 0.0, b: 1.2, s0: 0.0, rate: 0.8, fx: 'glint', txt: ['قوة بلا طاقة', 'شرح القدرة'], cam: SHOTS[0].cam },
  { a: 1.2, b: 2.2, s0: 0.95, rate: 1.0, fx: 'meter', cam: SHOTS[1].cam },
  { a: 2.2, b: 3.6, s0: 1.95, rate: 1.0, fx: 'speed meter', txt: ['١ — الجسد وحده', 'لا تقنية ولا طاقة'], cam: SHOTS[3].cam },
  { a: 3.6, b: 5.6, s0: 3.0, rate: 0.0, fx: 'freeze', txt: ['٢ — كيف يتحرك؟', 'لقطة مجمّدة'], cam: (u, x) => { const a = lerp(Math.PI * 0.5, Math.PI * 0.12, ease(u)), r = lerp(3.4, 2.6, ease(u));
    return [V3(x + r * Math.cos(a), lerp(1.3, 0.9, u), r * Math.sin(a)), J.chest.clone(), 44, 0]; } },
  { a: 5.6, b: 6.4, s0: 4.3, rate: 0.5, fx: 'focus', txt: ['٣ — قفزة واحدة', ''], cam: SHOTS[5].cam },
  { a: 6.4, b: 7.2, s0: 5.22, rate: 0.8, cam: SHOTS[7].cam },
  { a: 7.2, b: 10.0, s0: 6.02, rate: 1.0, fx: 'hero', txt: ['٤ — ضربة قبل أن تُرى', ''], cam: SHOTS[8].cam },
];
const CUT = location.search.includes('cut=explain') ? EXPL : SHOTS;
const filmAt = sv => { for (const x of CUT) if (x.rate > 0) { const f = x.a + (sv - x.s0) / x.rate; if (f >= x.a && f < x.b) return f; } return -9; };
const IMPACT = filmAt(LANDT), PUNCH_F = filmAt(6.45 + 0.25 / 1.1);
const BANNER = CUT === EXPL ? { t: 8.6, text: 'قوة خالصة', font: `bold 150px ${AR}` } : { t: 8.35, text: 'LEAP.', font: '900 230px "Inter Display", Inter, sans-serif' };
function paperText(f, sh) {
  if (!sh.txt) return; const t = f - sh.a, k = back(clamp(t / 0.25)), [big, small] = sh.txt;
  g.save(); g.translate(W / 2, H * 0.115); g.rotate(-0.025); g.scale(lerp(0.6, 1, k), lerp(0.6, 1, k)); g.globalAlpha = clamp(t / 0.08);
  g.fillStyle = '#f3e6c8'; g.strokeStyle = '#16110f'; g.lineWidth = 7; g.beginPath(); g.moveTo(-470, -95); g.lineTo(465, -88); g.lineTo(478, small ? 120 : 70); g.lineTo(-462, small ? 128 : 78); g.closePath(); g.fill(); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#16110f'; g.font = `bold 92px ${AR}`; const bw = g.measureText(big).width; if (bw > 860) g.font = `bold ${Math.floor(92 * 860 / bw)}px ${AR}`; g.fillText(big, 0, -14);
  if (small) { g.fillStyle = '#b3141f'; g.font = `bold 50px ${AR}`; g.fillText(small, 0, 78); }
  g.restore();
}
function meter(f) {
  const x = W - 330, y = H * 0.26; g.save(); g.translate(x + 290, y); g.scale(1.45, 1.45); g.translate(-(x + 290), -y); g.fillStyle = 'rgba(15,12,20,.78)'; g.strokeStyle = '#f3e6c8'; g.lineWidth = 4; g.fillRect(x, y, 290, 120); g.strokeRect(x, y, 290, 120);
  g.fillStyle = '#f3e6c8'; g.font = `bold 40px ${AR}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('الطاقة', x + 270, y + 34);
  g.strokeRect(x + 20, y + 70, 250, 30); const on = Math.floor(f * 4) % 2 === 0;
  g.fillStyle = on ? '#ff3b30' : '#7a1a14'; g.font = 'bold 44px "Inter Display", sans-serif'; g.textAlign = 'left'; g.fillText('0%', x + 22, y + 34); g.restore();
}
function arrowTo(ax, ay, bx, by, label, alpha) {
  g.save(); g.globalAlpha = alpha; g.lineCap = 'round';
  for (const [c, w] of [['#16110f', 16], ['#fffaf0', 8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    const a = Math.atan2(by - ay, bx - ax); g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - 40 * Math.cos(a - 0.5), by - 40 * Math.sin(a - 0.5)); g.moveTo(bx, by); g.lineTo(bx - 40 * Math.cos(a + 0.5), by - 40 * Math.sin(a + 0.5)); g.stroke(); }
  g.font = `bold 46px ${AR}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(label).width + 40, lx = clamp(ax, tw / 2 + 20, W - tw / 2 - 20), ly = ay;
  g.fillStyle = '#16110f'; g.fillRect(lx - tw / 2, ly - 38, tw, 76); g.fillStyle = '#ffd34d'; g.fillText(label, lx, ly + 2); g.restore();
}
function freezeOverlay(f, sh) {
  const t = f - sh.a;
  g.save(); g.strokeStyle = 'rgba(220,240,255,.12)'; g.lineWidth = 2; for (let x = 0; x < W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.restore();
  const foot = scr(J.leftFoot), hip = scr(J.hips), head = scr(J.head), hand = scr(J.rightHand);
  if (foot) arrowTo(foot.x + 220, foot.y - 230, foot.x + 10, foot.y - 10, 'دفع القدم', clamp((t - 0.2) / 0.2));
  if (hip && head) arrowTo(hip.x - 200, hip.y - 260, head.x + (head.x - hip.x) * 0.3, head.y + (head.y - hip.y) * 0.3, 'الوزن للأمام', clamp((t - 0.7) / 0.2));
  if (hand) arrowTo(hand.x - 140, hand.y + 260, hand.x, hand.y + 20, 'الذراع للتوازن', clamp((t - 1.2) / 0.2));
}

// ---------- 2D overlays (from char-lab) ----------
const scr = p => { const v = p.clone().project(cam); return v.z > 1 ? null : { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; };
const NOISE = document.createElement('canvas'); NOISE.width = NOISE.height = 512;
{ const c = NOISE.getContext('2d'), d = c.createImageData(512, 512), r = rnd(3); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }
function speedLines(f) { const r = rnd(Math.floor(f * 30) + 11); g.strokeStyle = 'rgba(255,248,235,.7)'; g.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const y = r() * H, x = r() * W * 1.4 - W * 0.2, L = 150 + r() * 650; g.lineWidth = 2 + r() * 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x - L, y - L * 0.12); g.stroke(); } }
function focusLines(f, cx, cy, inner, alpha) { const r = rnd(Math.floor(f * 20) + 5); g.fillStyle = `rgba(20,12,10,${alpha})`;
  for (let i = 0; i < 90; i++) { const a = r() * Math.PI * 2, w = 0.004 + r() * 0.012, r0 = inner * (0.9 + r() * 0.6), r1 = 2000;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a - w) * r1, cy + Math.sin(a - w) * r1); g.lineTo(cx + Math.cos(a + w) * r1, cy + Math.sin(a + w) * r1); g.closePath(); g.fill(); } }
function banner(f) {
  const t = f - BANNER.t; if (t < 0) return; const k = back(clamp(t / 0.35)), y = H * 0.87;
  g.save(); g.translate(W / 2, y); g.rotate(-0.07); g.scale(lerp(1.6, 1, k), lerp(1.6, 1, k)); g.globalAlpha = clamp(t / 0.08);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-470, -120, 960, 260);
  g.fillStyle = '#f3e6c8'; g.strokeStyle = '#16110f'; g.lineWidth = 8; g.beginPath(); g.moveTo(-500, -140); g.lineTo(490, -128); g.lineTo(505, 118); g.lineTo(-488, 132); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#d42a2a'; g.fillRect(-470, 70, 940, 26);
  g.font = BANNER.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#16110f'; g.fillText(BANNER.text, 0, -18);
  g.restore(); if (t < 2 / 60) { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(0, 0, W, H); }
}

// ---------- frame ----------
function frame(f) {
  f = clamp(f, 0, 9.999); const sh = CUT.find(x => f >= x.a && f < x.b) || CUT[CUT.length - 1];
  const s = sh.s0 + (f - sh.a) * sh.rate, fq = sh.a + Math.floor((f - sh.a) * 12 + 1e-6) / 12, sq = sh.s0 + (fq - sh.a) * sh.rate;
  const x = rootX(s); charRoot.position.set(x, airY(s), 0);
  applyPose(poseAt(sq), s); charRoot.updateMatrixWorld(true); readJoints();
  const u = (f - sh.a) / (sh.b - sh.a); let [pos, tgt, fov, roll] = sh.cam(u, x);
  fov *= 1 - 0.09 * (1 - easeOut(clamp((f - sh.a) / 0.13)));
  let shake = f >= IMPACT && f < IMPACT + 0.6 ? 0.09 * Math.exp(-(f - IMPACT) * 7) : 0;
  if (f >= PUNCH_F && f < PUNCH_F + 0.5) shake += 0.06 * Math.exp(-(f - PUNCH_F) * 8);
  if ((sh.fx || '').includes('speed')) shake += 0.012;
  if (shake) pos.add(V3(Math.sin(f * 91) * shake, Math.sin(f * 77 + 1) * shake, Math.sin(f * 63 + 2) * shake));
  cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.rotateZ(roll); cam.fov = fov; cam.updateProjectionMatrix();
  // dust
  let pi = 0; const put = (p, size, op) => { if (pi >= PUFFS.length) return; const sp = PUFFS[pi++]; sp.visible = true; sp.position.copy(p); sp.scale.setScalar(size); sp.material.opacity = op; };
  if (s > 1.15 && s < TAKE + 0.4) for (let k = 0; k < 40; k++) { const sk = 1.15 + (0.25 + 0.5 * k) / 2.6, a = s - sk; if (a < 0 || a > 0.45 || sk > TAKE) continue;
    for (let j = 0; j < 3; j++) put(V3(rootX(sk) + 0.2 - a * 0.6 - j * 0.18, 0.1 + a * 0.5 * (j + 1), (k % 2 ? 0.1 : -0.1) + (j - 1) * 0.12), 0.25 + a * 1.0, 0.6 * (1 - a / 0.45)); }
  if (s >= LANDT) { const a = s - LANDT, rr = rnd(9); for (let j = 0; j < 22; j++) { const ang = j / 22 * Math.PI * 2 + rr() * 0.2, d = (0.4 + 3.2 * (1 - Math.exp(-3.5 * a))) * (0.7 + rr() * 0.5);
    const op = 0.5 * clamp(1 - a / 1.1); if (op > 0) put(V3(rootX(LANDT) + Math.cos(ang) * d, 0.12 + a * 0.4 * rr(), Math.sin(ang) * d * 0.5), 0.3 + a * 0.7, op); } }
  for (; pi < PUFFS.length; pi++) PUFFS[pi].visible = false;
  for (const sm of SMOKE) { const { x: sx, z, i } = sm.userData; sm.position.set(sx + Math.sin(s * 0.6 + i * 0.9) * i * 0.8 + i * 1.2, 2 + i * 4.2, z); sm.scale.setScalar(6 + i * 2.2); }
  updateScarf(s); for (const sh of LOOSE_SH) sh.uniforms.uT.value = s;
  renderer.render(scene, cam);
  const FX = sh.fx || '';
  if (FX.includes('freeze')) g.filter = 'grayscale(1) sepia(.5) hue-rotate(170deg) saturate(1.8) contrast(1.15) brightness(.95)';
  g.drawImage(renderer.domElement, 0, 0); g.filter = 'none';
  // overlays
  if ((sh.fx || '').includes('speed')) speedLines(f);
  if (sh.fx === 'focus') { const c = scr(J.chest); if (c) focusLines(f, c.x, c.y, 520, 0.22); }
  if (f >= PUNCH_F && f < PUNCH_F + 0.45) { const c = scr(J.rightHand); if (c) { const t = (f - PUNCH_F) / 0.45; focusLines(f, c.x, c.y, 260 + 500 * t, 0.45 * (1 - t));
    g.strokeStyle = `rgba(255,250,235,${0.9 * (1 - t)})`; g.lineWidth = 26 * (1 - t) + 4; g.beginPath(); g.ellipse(c.x, c.y, 60 + 520 * easeOut(t), 40 + 360 * easeOut(t), -0.3, 0, 7); g.stroke(); } }
  if (sh.fx === 'hero' && f < 8.2) { const c = scr(J.head); if (c) focusLines(f, c.x, c.y, 600, 0.3 * clamp((8.2 - f) / 0.3)); }
  if (sh.fx === 'glint') { const t = s - 0.45; if (t > 0 && t < 0.3) { const E = scr(J.head.clone().add(MALE ? V3(0.1, -0.012, 0.035) : V3(0.08, 0.02, 0.03))); if (E) { const k = Math.sin(t / 0.3 * Math.PI) * 260;
    g.fillStyle = '#fffdf0'; g.beginPath(); g.moveTo(E.x - k, E.y); g.lineTo(E.x, E.y - k * 0.12); g.lineTo(E.x + k, E.y); g.lineTo(E.x, E.y + k * 0.12); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(E.x, E.y - k * 0.6); g.lineTo(E.x + k * 0.08, E.y); g.lineTo(E.x, E.y + k * 0.6); g.lineTo(E.x - k * 0.08, E.y); g.closePath(); g.fill(); } } }
  const inv = (f >= IMPACT && f < IMPACT + 0.06) || (f >= PUNCH_F && f < PUNCH_F + 0.05);
  if (inv) { g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  else if ((f >= IMPACT + 0.06 && f < IMPACT + 0.12) || (f >= PUNCH_F + 0.05 && f < PUNCH_F + 0.1)) { g.fillStyle = 'rgba(255,240,210,.5)'; g.fillRect(0, 0, W, H); }
  if (FX.includes('meter')) meter(f);
  if (FX.includes('freeze')) freezeOverlay(f, sh);
  paperText(f, sh);
  banner(f);
  g.globalAlpha = 0.06; const o = rnd(Math.floor(f * 60) + 1); g.drawImage(NOISE, -o() * 512, -o() * 512, W + 1024, H + 1024); g.globalAlpha = 1;
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,5,10,.5)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

// ---------- load ----------
(async () => {
  if (MALE) return loadMale();
  const [gv, gu] = await Promise.all([loader.loadAsync('models/hero.vrm'), new GLTFLoader().loadAsync('models/ual.glb')]);
  vrm = gv.userData.vrm; VRMUtils.rotateVRM0(vrm);
  vrm.scene.traverse(o => { o.frustumCulled = false; });
  // our outfit: navy jacket top, dark olive shorts (MToon lit + shade colours)
  const TINT = { Hair: [0x7a4a3c, 0x3a1c18], Tops_01_CLOTH: [0x2c4f86, 0x15243f], Bottoms_01_CLOTH: [0x3d3a2c, 0x1f1d15], Shoes_01_CLOTH: [0x7a2a1e, 0x3a120c] };
  vrm.scene.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { const k = Object.keys(TINT).find(n => m.name.startsWith(n)); if (!k) continue;
    m.color?.setHex(TINT[k][0]); if (m.shadeColorFactor) m.shadeColorFactor.setHex(TINT[k][1]); if (m.map && m.color && k !== 'Hair') m.map = null; m.needsUpdate = true; } });
  vrm.scene.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { if (m.parametricRimColorFactor) { m.parametricRimColorFactor.setRGB(1.0, 0.55, 0.3); m.parametricRimFresnelPowerFactor = 3.5; m.parametricRimLiftFactor = 0.05; } } });
  const skinned = []; vrm.scene.traverse(o => { if (o.isSkinnedMesh && ![].concat(o.material).some(m => /FACE|EYE|Face_/.test(m.name))) skinned.push(o); });
  skinned.forEach(o => inkSkinned(o, 0.0055));
  charRoot = new THREE.Group(); charRoot.add(vrm.scene); charRoot.rotation.y = Math.PI / 2; scene.add(charRoot);
  vrm.scene.updateMatrixWorld(true);
  const headY = vrm.humanoid.getNormalizedBoneNode('head').getWorldPosition(new THREE.Vector3()).y;
  vrm.scene.scale.setScalar(HERO_H * 0.93 / headY);
  setupUal(gu);
  hipScale = vrm.humanoid.normalizedRestPose.hips.position[1] / ualHipRest.y;
  window.DEBUG = { hipScale, headY };
  await document.fonts.load('900 100px "Inter Display"');
  window.seek = frame; window.READY = true;
  if (!location.search.includes('render')) { const t0 = performance.now(); (function loop() { frame(((performance.now() - t0) / 1000) % 10); requestAnimationFrame(loop); })(); }
})().catch(e => { window.LOADERR = String(e && e.stack || e); console.error(e); });

function setupUal(gu) {
  ual = gu; mixer = new THREE.AnimationMixer(ual.scene); CL = Object.fromEntries(ual.animations.map(c => [c.name, c]));
  ual.scene.traverse(o => { if (MAP[o.name]) UB[o.name] = o; });
  const a = mixer.clipAction(CL.A_TPose); a.play(); a.time = 0; mixer.update(0); ual.scene.updateMatrixWorld(true);
  for (const n in UB) REST[n] = { wInv: UB[n].getWorldQuaternion(new THREE.Quaternion()).invert(), pW: UB[n].parent.getWorldQuaternion(new THREE.Quaternion()) };
  ualHipRest = UB.pelvis.getWorldPosition(new THREE.Vector3());
}

// short messy black hair, built from inked toon cones and attached to the head bone
function buildHair() {
  const H = MB.Head.getWorldPosition(new THREE.Vector3()), up = V3(0, 1, 0), fw = V3(1, 0, 0), sd = V3(0, 0, 1);
  const c = H.clone().addScaledVector(up, 0.115).addScaledVector(fw, 0.0), R = 0.112, hair = toon(0x1c1c22), r = rnd(21);
  const cap = inked(new THREE.SphereGeometry(R, 24, 14, 0, Math.PI * 2, 0, 1.25), hair, 1.06);
  cap.position.copy(c).addScaledVector(up, 0.012).addScaledVector(fw, -0.012); cap.rotation.z = 0.32; scene.add(cap); MB.Head.attach(cap);
  const cone = new THREE.ConeGeometry(1, 1, 5); cone.translate(0, 0.5, 0);
  for (let i = 0; i < 46; i++) {
    const th = r() * 1.35, ph = r() * Math.PI * 2, d = V3(Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
    const n = d.x * 1 > 0.55 ? null : d; if (!n) continue;                                  // keep the face clear
    const dir = n.clone().add(V3(-0.55, 0.25, 0)).normalize(), L = 0.05 + r() * 0.06, w = 0.022 + r() * 0.014;
    const m = inked(cone, hair, 1.12); m.scale.set(w, L, w);
    m.position.copy(c).addScaledVector(n, R * 0.92); m.quaternion.setFromUnitVectors(up, dir); scene.add(m); MB.Head.attach(m);
  }
  for (const z of [-0.05, -0.015, 0.02, 0.055]) {                                         // a few strands over the forehead
    const m = inked(cone, hair, 1.12); m.scale.set(0.018, 0.045, 0.018);
    m.position.copy(c).addScaledVector(fw, 0.08).addScaledVector(up, 0.06).addScaledVector(sd, z); m.quaternion.setFromUnitVectors(up, V3(0.45, -1, z * 3).normalize()); scene.add(m); MB.Head.attach(m);
  }
}

// scar across the right side of the mouth; a long black staff with a short blade, slung across the back
function buildGear() {
  const H = MB.Head.getWorldPosition(new THREE.Vector3()), up = V3(0, 1, 0);
  const scarM = new THREE.MeshBasicMaterial({ color: 0xd7a08f });
  const scar = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.034, 6), scarM);
  scar.position.copy(H).add(V3(0.1, 0.018, -0.02)); scar.quaternion.setFromUnitVectors(up, V3(-0.1, 1, 0.3).normalize()); scene.add(scar); MB.Head.attach(scar);
  const C = MB.spine_03.getWorldPosition(new THREE.Vector3()), staff = new THREE.Group();
  const pole = inked(new THREE.CylinderGeometry(0.017, 0.017, 1.7, 8), toon(0x15151a), 1.25); staff.add(pole);
  const wrap = inked(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 8), toon(0xa81e22), 1.2); wrap.position.y = -0.35; staff.add(wrap);
  const bladeG = new THREE.ConeGeometry(0.035, 0.3, 4); bladeG.scale(1, 1, 0.25);
  const blade = inked(bladeG, toon(0xc9d3de), 1.12); blade.position.y = 1.0; staff.add(blade);
  staff.position.copy(C).add(V3(-0.17, 0.02, 0)); staff.quaternion.setFromUnitVectors(up, V3(0, 1, -0.75).normalize()); scene.add(staff); MB.spine_03.attach(staff);
}

// ---------- original male hero (Quaternius CC0 base body, same skeleton as the motion library) ----------
// Look: tall muscular fighter, black tight short-sleeve shirt, loose charcoal trousers, black shoes, black hair, scar at the mouth.
async function loadMale() {
  const [gm, gu] = await Promise.all([new GLTFLoader().loadAsync('models/male/Superhero_Male_FullBody.gltf'), new GLTFLoader().loadAsync('models/ual.glb')]);
  setupUal(gu);
  const root = gm.scene; root.traverse(o => { o.frustumCulled = false; if (o.isBone || o.name) MB[o.name] = MB[o.name] || o; });
  const meshes = []; root.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  for (const m of meshes) {
    const old = m.material, name = old.name;
    if (/Hair/.test(name)) { m.material = new THREE.MeshToonMaterial({ color: 0x2a2a30, map: old.map, gradientMap: grad }); continue; }
    if (/Eye/.test(name)) { m.material = new THREE.MeshToonMaterial({ map: old.map, gradientMap: grad }); continue; }
    // body: colour regions by the dominant bone of each vertex
    const bones = m.skeleton.bones.map(x => x.name), si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, col = new Float32Array(si.count * 3), cl = new Float32Array(si.count), ow = new Float32Array(si.count), lo = new Float32Array(si.count);
    for (let i = 0; i < si.count; i++) {
      let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      const n = bones[best] || '';
      let c = null;
      if (/^(foot|ball)/.test(n)) c = [0.06, 0.06, 0.07];                               // black shoes
      else if (/^(pelvis|thigh|calf)/.test(n)) c = [0.2, 0.21, 0.24];                   // loose charcoal trousers
      else if (/^(spine|clavicle|upperarm)/.test(n)) c = [0.035, 0.035, 0.045];         // tight black shirt, short sleeves
      if (c) { col.set(c, i * 3); cl[i] = 1; }
      ow[i] = /^(Head|neck)/.test(n) ? 0.15 : 1;
      const y = m.geometry.attributes.position.getY(i);                                 // wide trousers, gathered at the ankle
      lo[i] = /^calf/.test(n) ? clamp((y - 0.1) / 0.12) : /^thigh/.test(n) ? 0.8 : /^pelvis/.test(n) ? 0.35 : 0;                                        // thin outline on the face
    }
    m.geometry.setAttribute('clothCol', new THREE.BufferAttribute(col, 3)); m.geometry.setAttribute('cloth', new THREE.BufferAttribute(cl, 1)); m.geometry.setAttribute('ow', new THREE.BufferAttribute(ow, 1)); m.geometry.setAttribute('loose', new THREE.BufferAttribute(lo, 1));
    m.material = new THREE.MeshToonMaterial({ map: old.map, color: new THREE.Color(1.1, 1.04, 1.0), gradientMap: grad });
    m.material.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute vec3 clothCol; attribute float cloth; varying vec3 vCC; varying float vCl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCC = clothCol; vCl = cloth;');
      looseGLSL(sh);
      sh.fragmentShader = 'varying vec3 vCC; varying float vCl;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vCC, vCl);'); };
  }
  meshes.filter(o => !/Eye/.test(o.name)).forEach(o => inkSkinned(o, 0.012));
  charRoot = new THREE.Group(); charRoot.add(root); charRoot.rotation.y = Math.PI / 2; scene.add(charRoot);
  root.updateMatrixWorld(true);
  const headY = MB.Head.getWorldPosition(new THREE.Vector3()).y; root.scale.multiplyScalar(1.86 * 0.92 / headY);
  charRoot.updateMatrixWorld(true); buildHair(); applyPose(sample('Idle_Loop', 0), 0); charRoot.updateMatrixWorld(true); buildGear();
  window.DEBUG = { male: true, headY, meshes: meshes.map(m => m.material.name || m.name) };
  await document.fonts.load('900 100px "Inter Display"');
  window.seek = frame; window.READY = true;
  if (!location.search.includes('render')) { const t0 = performance.now(); (function loop() { frame(((performance.now() - t0) / 1000) % 10); requestAnimationFrame(loop); })(); }
}
