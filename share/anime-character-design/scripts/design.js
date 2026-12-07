// Character designer: builds an anime toon character from one free base body and a DESIGN settings block.
// Open index.html?design=hero (or rival) through a local server, or run `node render.cjs hero` for a turnaround sheet.
// Everything a character looks like is in DESIGNS below: copy a block, change the values, give it a new name.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ===================== 1. THE DESIGNS (edit these) =====================
const DESIGNS = {
  hero: {                                   // dark-haired fighter: black tight shirt, wide light trousers, navy belt, scar, staff
    skin: [1.1, 1.04, 1.0],                 // multiplies the skin texture (above 1 = lighter)
    eyes: 0x8fe0a0,                         // eye tint (white = original brown)
    shirt: [0.035, 0.035, 0.045], pants: [0.72, 0.72, 0.7], shoes: [0.06, 0.06, 0.07],
    sleeves: false, collar: false,          // long sleeves / high collar
    loose: true,                            // wide trousers gathered at the ankle
    hair: { color: 0x1c1c22, style: 'messy', spikes: 70, fringe: true },
    scar: true, belt: 0x1c2448, glasses: null, staff: true, outline: 0.012,
  },
  rival: {                                  // white spiky hair, round black glasses, navy uniform with long sleeves and high collar
    skin: [1.1, 1.04, 1.0], eyes: 0x9fd4ff,
    shirt: [0.08, 0.09, 0.19], pants: [0.09, 0.1, 0.2], shoes: [0.05, 0.05, 0.07],
    sleeves: true, collar: true, loose: false,
    hair: { color: 0xeef2fa, style: 'spiky', spikes: 80, fringe: true },
    scar: false, belt: null, glasses: 'round', staff: false, outline: 0.012,
  },
};

// ===================== 2. TOON LOOK =====================
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
function rnd(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const INK = 0x16110f;
// three hard light bands = the anime look
const grad = (() => { const t = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = c => new THREE.MeshToonMaterial({ color: c, gradientMap: grad });
const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
// ink outline for a static mesh: a slightly bigger black copy seen from inside
function inked(geo, mat, k = 1.06) { const g = new THREE.Group(), m = new THREE.Mesh(geo, mat), o = new THREE.Mesh(geo, inkMat); o.scale.setScalar(k); g.add(o, m); return g; }
// wide trousers: push vertices out along the normal where the 'loose' attribute says so
const looseGLSL = sh => { sh.vertexShader = 'attribute float loose;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * loose * 0.05;'); };
// ink outline for a skinned body: push the hull after skinning; 'ow' thins it on the face
function inkSkinned(mesh, width) {
  const mat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\n transformed += normalize(objectNormal) * ${width.toFixed(4)} * ow;`).replace('void main() {', 'attribute float ow;\nvoid main() {'); if (mesh.geometry.attributes.loose) looseGLSL(sh); };
  const o = new THREE.SkinnedMesh(mesh.geometry, mat); o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false;
  mesh.parent.add(o); o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale);
}

// ===================== 3. CLOTHES: colour the body by the bone each vertex follows =====================
function dress(root, D) {
  const meshes = []; root.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  for (const m of meshes) {
    const old = m.material, name = old.name;
    if (/Hair/.test(name)) { m.material = new THREE.MeshToonMaterial({ color: D.hair.color, map: old.map, gradientMap: grad }); continue; }   // brows use the hair colour
    if (/Eye/.test(name)) { m.material = new THREE.MeshToonMaterial({ map: old.map, gradientMap: grad, color: D.eyes }); continue; }
    const bones = m.skeleton.bones.map(x => x.name), si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, N = si.count;
    const col = new Float32Array(N * 3), cl = new Float32Array(N), ow = new Float32Array(N), lo = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      const n = bones[best] || ''; let c = null;
      if (/^(foot|ball)/.test(n)) c = D.shoes;
      else if (/^(pelvis|thigh|calf)/.test(n)) c = D.pants;
      else if (/^(spine|clavicle|upperarm)/.test(n) || (D.sleeves && /^lowerarm/.test(n)) || (D.collar && /^neck/.test(n))) c = D.shirt;
      if (c) { col.set(c, i * 3); cl[i] = 1; }
      ow[i] = /^(Head|neck)/.test(n) ? 0.15 : 1;
      const y = m.geometry.attributes.position.getY(i);
      lo[i] = !D.loose ? 0 : /^calf/.test(n) ? clamp((y - 0.1) / 0.12) : /^thigh/.test(n) ? 0.8 : /^pelvis/.test(n) ? 0.35 : 0;
    }
    const G = m.geometry; G.setAttribute('clothCol', new THREE.BufferAttribute(col, 3)); G.setAttribute('cloth', new THREE.BufferAttribute(cl, 1)); G.setAttribute('ow', new THREE.BufferAttribute(ow, 1)); G.setAttribute('loose', new THREE.BufferAttribute(lo, 1));
    m.material = new THREE.MeshToonMaterial({ map: old.map, color: new THREE.Color(...D.skin), gradientMap: grad });
    m.material.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute vec3 clothCol; attribute float cloth; varying vec3 vCC; varying float vCl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCC = clothCol; vCl = cloth;');
      looseGLSL(sh);
      sh.fragmentShader = 'varying vec3 vCC; varying float vCl;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vCC, vCl);'); };
  }
  meshes.filter(o => o.visible && !/Eye/.test(o.name)).forEach(o => inkSkinned(o, D.outline));
}

// ===================== 4. HAIR AND GEAR (built with the body facing +z, attached to bones) =====================
const add = (obj, bone, scene) => { scene.add(obj); bone.attach(obj); };
function buildHair(B, D, scene) {
  const H = B.Head.getWorldPosition(new THREE.Vector3()), up = V3(0, 1, 0), hair = toon(D.hair.color), r = rnd(21), spiky = D.hair.style === 'spiky';
  const c = H.clone().add(V3(0, spiky ? 0.1 : 0.115, 0)), R = 0.112, cone = new THREE.ConeGeometry(1, 1, 5); cone.translate(0, 0.5, 0);
  const cap = inked(new THREE.SphereGeometry(R, 24, 14, 0, Math.PI * 2, 0, 1.28), hair); cap.position.copy(c).add(V3(0, 0.012, -0.01)); cap.rotation.x = spiky ? 0.25 : -0.2; add(cap, B.Head, scene);
  const cap2 = inked(new THREE.SphereGeometry(spiky ? 0.135 : R * 1.1, 24, 10, 0, Math.PI * 2, 0, 0.92), hair); cap2.position.copy(c).add(V3(0, spiky ? 0.01 : 0, 0.008)); cap2.rotation.x = spiky ? 0.6 : 0.55; add(cap2, B.Head, scene);   // front cap: no forehead gap
  for (let i = 0; i < D.hair.spikes; i++) {
    const th = r() * 1.35, ph = r() * Math.PI * 2, n = V3(Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
    let dir, L, w;
    if (spiky) { dir = n.clone().add(n.z > 0.45 ? V3(0, 0.55, 0.25) : V3(0, 0.9, -0.15)).normalize(); L = 0.07 + r() * 0.08; w = 0.024 + r() * 0.014; }   // tall, swept up
    else { if (n.z > 0.55) continue; dir = n.clone().add(V3(0, -0.2, -0.35)).normalize(); L = 0.035 + r() * 0.035; w = 0.026 + r() * 0.014; }      // short, messy, lying down
    const m = inked(cone, hair, 1.1); m.scale.set(w, L, w); m.position.copy(c).addScaledVector(n, R * 0.92); m.quaternion.setFromUnitVectors(up, dir); add(m, B.Head, scene);
  }
  if (D.hair.fringe) for (const x of [-0.07, -0.05, -0.03, -0.012, 0.012, 0.03, 0.05, 0.07]) {   // fringe parted in the middle, hanging to the brows
    const m = inked(cone, hair, 1.1); m.scale.set(0.024, (spiky ? 0.07 : 0.05) + Math.abs(Math.sin(x * 90)) * 0.025, 0.022);
    m.position.copy(c).add(V3(x, spiky ? 0.05 : 0.07, spiky ? 0.105 : 0.085)); m.quaternion.setFromUnitVectors(up, V3(Math.sign(x) * (0.25 + Math.abs(x) * 4), -1, spiky ? 0.45 : 0.3).normalize()); add(m, B.Head, scene);
  }
}
function buildGear(B, D, scene, body) {
  const H = B.Head.getWorldPosition(new THREE.Vector3()), up = V3(0, 1, 0);
  if (D.scar) { // a short pale line stuck on the skin at the right corner of the mouth (raycast onto the face)
    const scar = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.003, 0.02, 6), new THREE.MeshBasicMaterial({ color: 0xe8ab9b }));
    const rc = new THREE.Raycaster(H.clone().add(V3(-0.03, 0.004, 0.6)), V3(0, 0, -1), 0, 1); let best = null;
    body.traverse(m => { if (m.isSkinnedMesh && m.visible && !/Eye/.test(m.name)) for (const h of rc.intersectObject(m, false)) if (!best || h.distance < best.distance) best = h; });
    scar.position.copy(best ? best.point.add(V3(0, 0, -0.0008)) : H.clone().add(V3(-0.03, 0.004, 0.118))); scar.quaternion.setFromUnitVectors(up, V3(0.25, 1, -0.4).normalize()); add(scar, B.Head, scene);
  }
  if (D.glasses === 'round') { const blk = toon(0x050507);
    for (const sx of [-0.04, 0.04]) { const l = inked(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 24), blk, 1.15); l.rotation.x = Math.PI / 2; l.position.copy(H).add(V3(sx, 0.078, 0.124)); add(l, B.Head, scene); }
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.004), blk); br.position.copy(H).add(V3(0, 0.085, 0.124)); add(br, B.Head, scene);
    for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.11), blk); arm.position.copy(H).add(V3(sx * 0.07, 0.082, 0.065)); add(arm, B.Head, scene); } }
  if (D.belt != null) { const P = B.pelvis.getWorldPosition(new THREE.Vector3()), mat = toon(D.belt);
    const belt = inked(new THREE.TorusGeometry(0.165, 0.028, 8, 28), mat, 1.08); belt.rotation.x = Math.PI / 2; belt.scale.set(0.78, 1, 1); belt.position.copy(P).add(V3(0, 0.1, 0)); add(belt, B.pelvis, scene);
    for (const k of [-1, 1]) { const end = inked(new THREE.BoxGeometry(0.032, 0.11, 0.012), mat, 1.1); end.position.copy(P).add(V3(k * 0.03, 0.04, 0.165)); end.rotation.z = k * 0.12; add(end, B.pelvis, scene); } }
  if (D.staff) { const C = B.spine_03.getWorldPosition(new THREE.Vector3()), staff = new THREE.Group();
    staff.add(inked(new THREE.CylinderGeometry(0.017, 0.017, 1.7, 8), toon(0x15151a), 1.25));
    const wrap = inked(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 8), toon(0xa81e22), 1.2); wrap.position.y = -0.35; staff.add(wrap);
    const bg = new THREE.ConeGeometry(0.035, 0.3, 4); bg.scale(1, 1, 0.25); const blade = inked(bg, toon(0xc9d3de), 1.12); blade.position.y = 1.0; staff.add(blade);
    staff.position.copy(C).add(V3(0, 0.02, -0.17)); staff.quaternion.setFromUnitVectors(up, V3(0.75, 1, 0).normalize()); add(staff, B.spine_03, scene); }
}

// ===================== 5. BUILD: body + idle pose + design =====================
export async function makeCharacter(scene, D) {
  const [gm, gu] = await Promise.all([new GLTFLoader().loadAsync('models/male/Superhero_Male_FullBody.gltf'), new GLTFLoader().loadAsync('models/ual.glb')]);
  const body = gm.scene, B = {}; body.traverse(o => { o.frustumCulled = false; if (o.name) B[o.name] = B[o.name] || o; });
  dress(body, D); scene.add(body); body.updateMatrixWorld(true);
  body.scale.multiplyScalar(1.86 * 0.92 / B.Head.getWorldPosition(new THREE.Vector3()).y);   // head bone at about 1.7 m
  body.updateMatrixWorld(true); if (D.hair.style !== 'spiky') buildHair(B, D, scene);   // dark messy hair is placed in the bind pose, as in the video project
  // idle pose from the CC0 animation library (same skeleton: copy the local rotations)
  const mixer = new THREE.AnimationMixer(gu.scene), clip = gu.animations.find(c => c.name === 'Idle_Loop'); mixer.clipAction(clip).play(); mixer.update(0.4);
  gu.scene.traverse(o => { if (o.isBone && B[o.name]?.isBone) B[o.name].quaternion.copy(o.quaternion); }); B.pelvis.position.copy(gu.scene.getObjectByName('pelvis').position);
  body.updateMatrixWorld(true);
  if (D.hair.style === 'spiky') buildHair(B, D, scene);   // spiky hair is placed after the idle pose
  buildGear(B, D, scene, body);
  return { body, bones: B };
}

// ===================== 6. VIEWER: turnaround of the chosen design =====================
const W = 1080, H = 1920, canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false); const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd9cfc0);
const cam = new THREE.PerspectiveCamera(30, W / H, 0.03, 100);
const sun = new THREE.DirectionalLight(0xffe2c0, 2.4); sun.position.set(3, 4, 5); scene.add(sun, new THREE.HemisphereLight(0x8fa0ff, 0x7a4a2a, 1.1));
const floor = new THREE.Mesh(new THREE.CircleGeometry(1.2, 48), toon(0xb9ad9a)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const name = (location.search.match(/design=(\w+)/) || [])[1] || 'hero';
// view(angle in degrees around the body, close = face close-up)
window.view = (deg, close) => { const a = deg * Math.PI / 180, r = close ? 0.9 : 5.6, y = close ? 1.68 : 1.0;
  cam.position.set(Math.sin(a) * r, y + (close ? 0.02 : 0.1), Math.cos(a) * r); cam.lookAt(0, y, 0); renderer.render(scene, cam); return canvas.toDataURL('image/png'); };
makeCharacter(scene, DESIGNS[name]).then(() => { window.view(30); window.READY = true; }).catch(e => { window.LOADERR = String(e.stack || e); });
