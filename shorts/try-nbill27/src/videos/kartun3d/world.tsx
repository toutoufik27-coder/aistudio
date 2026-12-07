// world.tsx — dunia 3D "Si Penyapu" (The Little Sweeper).
// Kartun 3D: karakter 3D di dalam dunia 3D penuh (three.js via @remotion/three).
// 42 shot hard-cut (story.ts SHOTROWS), tiap shot kameranya bergerak.
// Semua prop dibangun dari kode: tidak ada aset eksternal / GLB.

import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { TEX } from "./textures";
import { useThree } from "@react-three/fiber";
import { AbsoluteFill } from "remotion";
import {
  clamp, lerp, smoother, envAt, shotAt,
  SEED_SPOT, CRACK, TREE_SPOT, TOTAL,
} from "./story";
import type { Env } from "./story";
import { Robot, LilRobot } from "./toon";

/* ---------- util deterministik ---------- */
const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const texCache = new Map<string, THREE.CanvasTexture>();
const canvasTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
};

/* ---------- tekstur prosedural ---------- */
const pavementTex = () =>
  canvasTex("k3-pave", 256, 256, (g) => {
    g.fillStyle = "#9d9c96"; g.fillRect(0, 0, 256, 256);
    const r = rng(31);
    for (let i = 0; i < 2600; i++) {
      const v = 140 + Math.floor(r() * 50);
      g.fillStyle = "rgba(" + v + "," + v + "," + (v - 2) + ",0.5)";
      g.fillRect(r() * 256, r() * 256, 2, 2);
    }
    g.strokeStyle = "rgba(120,118,112,0.55)"; g.lineWidth = 2;
    for (let i = 0; i <= 2; i++) {
      g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i * 128); g.lineTo(256, i * 128); g.stroke();
    }
    for (let i = 0; i < 120; i++) {
      g.fillStyle = "rgba(88,86,80," + (0.05 + r() * 0.14) + ")";
      g.beginPath(); g.arc(r() * 256, r() * 256, 2 + r() * 9, 0, Math.PI * 2); g.fill();
    }
  });

const wallTex = (seed: number, tint: string) =>
  canvasTex("k3-wall" + seed + tint, 256, 512, (g) => {
    g.fillStyle = tint; g.fillRect(0, 0, 256, 512);
    const r = rng(seed);
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = "rgba(0,0,0," + (0.02 + r() * 0.05) + ")";
      g.fillRect(r() * 256, r() * 512, 3, 3);
    }
    g.strokeStyle = "rgba(255,255,255,0.06)"; g.lineWidth = 1;
    for (let y = 0; y < 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    g.strokeStyle = "rgba(0,0,0,0.10)";
    for (let y = 60; y < 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  });

const winMaskTex = (seed: number, cols: number, rows: number, lit: number) =>
  canvasTex("k3-win" + seed + cols + rows + lit, 256, 512, (g) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, 256, 512);
    const r = rng(seed + 7);
    const cw = 256 / cols, ch = 512 / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        g.fillStyle = r() < lit ? "#ffd9a0" : "#1a1d24";
        g.fillRect(i * cw + cw * 0.22, j * ch + ch * 0.24, cw * 0.56, ch * 0.5);
      }
    }
  });

const soilTex = () =>
  canvasTex("k3-soil", 128, 128, (g) => {
    g.fillStyle = "#5a4230"; g.fillRect(0, 0, 128, 128);
    const r = rng(77);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r() < 0.5 ? "#6b5039" : "#493525";
      g.fillRect(r() * 128, r() * 128, 3, 3);
    }
  });

const radialTex = (key: string, inner: string, outer: string) =>
  canvasTex(key, 128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.45, outer);
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  });

/* ---------- jenis-jenis prop ---------- */
type Build = { x: number; z: number; w: number; d: number; h: number; seed: number; tint: string; cols: number; rows: number };

const BUILDS: Build[] = [
  { x: -10.5, z: -2.0, w: 3.0, d: 6.0, h: 9.5, seed: 11, tint: "#a9a7a1", cols: 3, rows: 6 },
  { x: -10.5, z: 4.6, w: 3.0, d: 5.4, h: 13.0, seed: 12, tint: "#b3b1aa", cols: 3, rows: 8 },
  { x: -10.5, z: -9.2, w: 3.0, d: 6.0, h: 7.0, seed: 13, tint: "#9e9c96", cols: 3, rows: 4 },
  { x: -6.0, z: -13.4, w: 4.4, d: 3.0, h: 11.0, seed: 14, tint: "#b0aea8", cols: 4, rows: 7 },
  { x: -0.5, z: -13.4, w: 4.6, d: 3.0, h: 16.0, seed: 15, tint: "#a4a29c", cols: 4, rows: 10 },
  { x: 5.4, z: -13.4, w: 4.4, d: 3.0, h: 8.5, seed: 16, tint: "#b6b4ad", cols: 4, rows: 5 },
  { x: 10.4, z: -13.4, w: 4.0, d: 3.0, h: 14.0, seed: 17, tint: "#a1a09a", cols: 4, rows: 9 },
  { x: 10.4, z: -3.0, w: 3.0, d: 6.4, h: 10.5, seed: 18, tint: "#adaba5", cols: 3, rows: 7 },
  { x: 10.4, z: 4.8, w: 3.0, d: 5.6, h: 7.5, seed: 19, tint: "#b8b6af", cols: 3, rows: 5 },
  { x: -10.5, z: 11.5, w: 3.0, d: 4.0, h: 6.0, seed: 20, tint: "#a8a6a0", cols: 3, rows: 4 },
  { x: 10.4, z: 12.0, w: 3.0, d: 4.0, h: 8.0, seed: 21, tint: "#b1afa9", cols: 3, rows: 5 },
];

const Building: React.FC<{ b: Build; env: Env }> = ({ b, env }) => {
  const wall = useMemo(() => wallTex(b.seed, b.tint), [b.seed, b.tint]);
  const win = useMemo(() => winMaskTex(b.seed, b.cols, b.rows, 0.42), [b.seed, b.cols, b.rows]);
  const roof = useMemo(() => new THREE.MeshStandardMaterial({ color: "#7c7a75", roughness: 0.95 }), []);
  const roofG = useMemo(() => new THREE.BoxGeometry(b.w + 0.35, 0.26, b.d + 0.35), [b.w, b.d]);
  return (
    <group position={[b.x, b.h / 2, b.z]}>
      <mesh>
        <boxGeometry args={[b.w, b.h, b.d]} />
        <meshStandardMaterial
          map={wall}
          emissiveMap={win}
          emissive={"#ffc98a"}
          emissiveIntensity={env.night * 1.5}
          roughness={0.94}
          metalness={0}
        />
      </mesh>
      <mesh position={[0, b.h / 2 + 0.12, 0]} material={roof} geometry={roofG} />
    </group>
  );
};

const Ground: React.FC = () => {
  const pave = pavementTex();
  pave.repeat.set(26, 26);
  const soil = soilTex();
  soil.repeat.set(3, 3);
  const soilM = useMemo(() => new THREE.MeshStandardMaterial({ map: soil, roughness: 1 }), [soil]);
  const m = useMemo(() => new THREE.MeshStandardMaterial({ map: pave, roughness: 0.98 }), [pave]);
  const tileG = useMemo(() => new THREE.BoxGeometry(1.02, 0.06, 1.02), []);
  const tileM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#aeaca6", roughness: 0.95 }), []);
  const tileM2 = useMemo(() => new THREE.MeshStandardMaterial({ color: "#a09e98", roughness: 0.95 }), []);
  const tiles = useMemo(() => {
    const r = rng(5);
    const out: { x: number; z: number; y: number; alt: boolean }[] = [];
    for (let i = -4; i <= 4; i++) {
      for (let j = -4; j <= 3; j++) {
        const x = i * 1.08, z = j * 1.08;
        if (Math.abs(x - CRACK[0]) < 0.7 && Math.abs(z - CRACK[2]) < 0.7) continue;
        out.push({ x, z, y: 0.03 + r() * 0.012, alt: r() < 0.35 });
      }
    }
    return out;
  }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={m} receiveShadow>
        <planeGeometry args={[90, 90]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.014, 0]} receiveShadow>
        <planeGeometry args={[90, 90]} />
        <meshStandardMaterial map={TEX.asphalt()} roughness={0.92} color="#cfcac2" />
      </mesh>
      {tiles.map((t, i) => (
        <mesh key={i} geometry={tileG} material={t.alt ? tileM : tileM2} position={[t.x, t.y, t.z]} receiveShadow />
      ))}
      {/* celah + tanah: tempat biji ditanam */}
      <mesh position={[CRACK[0], 0.028, CRACK[2]]} rotation={[0, 0.12, 0]}>
        <boxGeometry args={[1.5, 0.05, 0.26]} />
        <meshStandardMaterial color="#4d4b48" roughness={1} />
      </mesh>
      <mesh position={[CRACK[0], 0.03, CRACK[2]]} material={soilM}>
        <boxGeometry args={[1.35, 0.05, 0.19]} />
      </mesh>
      {/* celah tipis lain supaya trotoar tidak terasa rata kosong */}
      {[[-3.2, -2.4], [2.8, 1.9], [-1.9, 2.6], [3.6, -1.2]].map((p, i) => (
        <mesh key={"cr" + i} position={[p[0], 0.028, p[1]]} rotation={[0, i * 0.3, 0]}>
          <boxGeometry args={[1.1, 0.045, 0.12]} />
          <meshStandardMaterial color="#55534f" roughness={1} />
        </mesh>
      ))}
      {/* atau sampah kecil kelabu: menguatkan tema "kota bersih" */}
      {[[1.9, 0.9], [-2.6, -1.5], [0.6, 2.2]].map((p, i) => (
        <mesh key={"tr" + i} position={[p[0], 0.075, p[1]]} rotation={[0, i * 0.7, 0]}>
          <boxGeometry args={[0.16, 0.1, 0.13]} />
          <meshStandardMaterial color="#8d8b86" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
};

/* ---------- langit, matahari, bintang, awan ---------- */
const Sky: React.FC<{ env: Env }> = ({ env }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTop: { value: new THREE.Color("#8ea3b8") },
          uMid: { value: new THREE.Color("#b6c3cd") },
          uBot: { value: new THREE.Color("#d8dbd5") },
        },
        vertexShader:
          "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader:
          "varying vec3 vP; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBot;\n" +
          "void main(){ float t = clamp(normalize(vP).y*0.5+0.5, 0.0, 1.0);\n" +
          " vec3 c = t < 0.5 ? mix(uBot, uMid, t*2.0) : mix(uMid, uTop, (t-0.5)*2.0);\n" +
          " gl_FragColor = vec4(c, 1.0); }",
        side: THREE.BackSide,
        depthWrite: false,
        toneMapped: false,
      }),
    []
  );
  (mat.uniforms.uTop.value as THREE.Color).set(env.skyTop);
  (mat.uniforms.uMid.value as THREE.Color).set(env.skyMid);
  (mat.uniforms.uBot.value as THREE.Color).set(env.skyBot);
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[140, 32, 16]} />
    </mesh>
  );
};

const Sun: React.FC<{ env: Env }> = ({ env }) => {
  const glowMap = radialTex("k3-sunglow", "rgba(255,244,214,0.95)", "rgba(255,186,110,0.30)");
  const discM = useMemo(() => new THREE.MeshBasicMaterial({ color: "#fff4d8", transparent: true, toneMapped: false }), []);
  const glowM = useMemo(
    () => new THREE.SpriteMaterial({ map: glowMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    [glowMap]
  );
  const d = Math.hypot(env.sunPos[0], env.sunPos[1], env.sunPos[2]) || 1;
  const p: [number, number, number] = [(env.sunPos[0] / d) * 74, (env.sunPos[1] / d) * 74, (env.sunPos[2] / d) * 74];
  const vis = clamp((env.sun - 0.15) * 1.3, 0, 1);
  discM.color.set(env.sunCol);
  discM.opacity = vis * 0.95;
  glowM.opacity = vis * 0.8;
  return (
    <group position={p} renderOrder={-9}>
      <mesh material={discM}>
        <sphereGeometry args={[3.4, 20, 12]} />
      </mesh>
      <sprite material={glowM} scale={[22, 22, 1]} />
    </group>
  );
};

const Stars: React.FC<{ env: Env; frame: number }> = ({ env, frame }) => {
  const geo = useMemo(() => {
    const r = rng(9);
    const n = 420;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = r() * Math.PI * 2;
      const ph = Math.acos(0.08 + r() * 0.92);
      a[i * 3] = Math.sin(ph) * Math.cos(th) * 118;
      a[i * 3 + 1] = Math.cos(ph) * 118;
      a[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 118;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, []);
  const m = useMemo(
    () => new THREE.PointsMaterial({ color: "#e6ecff", size: 2.6, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false }),
    []
  );
  m.opacity = env.star * (0.75 + 0.25 * Math.sin(frame * 0.3));
  return <points geometry={geo} material={m} renderOrder={-8} frustumCulled={false} />;
};

const Clouds: React.FC<{ env: Env; frame: number }> = ({ env, frame }) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: "#cfd3d2", roughness: 1, transparent: true }), []);
  const m2 = useMemo(() => new THREE.MeshStandardMaterial({ color: "#9aa1a6", roughness: 1, transparent: true }), []);
  const opacity = clamp(0.85 - env.green * 0.75, 0.06, 0.85) * clamp(env.fog, 0, 1);
  m.opacity = opacity;
  m2.opacity = opacity * 0.9;
  const drops = [[-16, 17, -40, 5.2], [10, 15, -46, 4.0], [24, 19, -30, 3.4], [-28, 14, -22, 3.0], [2, 21, -52, 4.6]];
  return (
    <group>
      {drops.map((c, i) => (
        <group key={i} position={[c[0] + Math.sin(frame * 0.004 + i) * 1.4, c[1], c[2]]}>
          <mesh material={m} scale={[c[3], c[3] * 0.42, c[3] * 0.7]}>
            <sphereGeometry args={[1, 12, 8]} />
          </mesh>
          <mesh material={m2} scale={[c[3] * 0.62, c[3] * 0.34, c[3] * 0.5]} position={[c[3] * 0.7, -c[3] * 0.16, 0]}>
            <sphereGeometry args={[1, 12, 8]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/* ---------- bayangan kontak ---------- */
const ShadowDisc: React.FC<{ r: number; o: number; pos?: [number, number, number] }> = ({ r, o, pos = [0, 0.012, 0] }) => {
  const map = radialTex("k3-shadow", "rgba(30,30,28,0.55)", "rgba(30,30,28,0.22)");
  const m = useMemo(
    () => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
    [map]
  );
  m.opacity = o;
  return (
    <mesh material={m} rotation={[-Math.PI / 2, 0, 0]} position={pos} scale={[r, r, 1]}>
      <circleGeometry args={[1, 20]} />
    </mesh>
  );
};

/* ---------- pohon ---------- */
const Tree: React.FC<{ s: number; grow: number; seed: number; foliage?: number }> = ({ s, grow, seed, foliage = 1 }) => {
  const g = useMemo(() => {
    const r = rng(seed);
    const blobs = [] as { p: [number, number, number]; r: number; green: number }[];
    for (let i = 0; i < 7; i++) {
      const th = (i / 7) * Math.PI * 2 + r() * 0.5;
      const rad = (0.45 + r() * 0.75) * 1.15;
      blobs.push({
        p: [Math.cos(th) * rad, 2.65 + r() * 1.15, Math.sin(th) * rad * 0.85],
        r: 0.78 + r() * 0.55,
        green: r(),
      });
    }
    blobs.push({ p: [0, 3.15, 0], r: 1.05, green: r() });
    return blobs;
  }, [seed]);
  const trunkM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6b4a2f", roughness: 0.95 }), []);
  const branchG = useMemo(() => new THREE.CylinderGeometry(0.07, 0.12, 1.15, 6), []);
  const greens = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: "#4f9e46", roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: "#6cbb54", roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: "#3d8a3d", roughness: 0.9 }),
    ],
    []
  );
  if (grow <= 0.02) return null;
  const e = smoother(grow);
  return (
    <group scale={[s, s * (0.35 + 0.65 * e), s]}>
      <mesh material={trunkM} position={[0, 1.3 * (0.3 + 0.7 * e), 0]}>
        <cylinderGeometry args={[0.17, 0.3, 2.6 * (0.3 + 0.7 * e), 10]} />
      </mesh>
      <group scale={[0.6 + 0.4 * e, 0.3 + 0.7 * e, 0.6 + 0.4 * e]}>
        {[[-0.55, 1.85, 0.2, -0.5], [0.5, 2.1, -0.3, 0.45], [0.1, 2.4, 0.5, 0.2]].map((b, i) => (
          <mesh key={"br" + i} material={trunkM} position={[b[0], b[1], b[2]]} rotation={[0.5 * (i === 1 ? -1 : 1), 0, b[3]]}
            geometry={branchG} />
        ))}
      </group>
      {g.map((b, i) => {
        const th = 0.2 + (i / g.length) * 0.75;
        const bs = clamp((e - th) / 0.3, 0, 1);
        if (bs <= 0.01) return null;
        return (
          <mesh key={"cn" + i} material={greens[i % 3]} position={[b.p[0], b.p[1] * (0.55 + 0.45 * e), b.p[2]]}
            scale={[(b.r * bs * foliage), b.r * bs * foliage * 0.85, b.r * bs * foliage]}>
            <sphereGeometry args={[1, 12, 9]} />
          </mesh>
        );
      })}
    </group>
  );
};

/* ---------- rumput, bunga, sulur ---------- */
const Grass: React.FC<{ env: Env }> = ({ env }) => {
  const tufts = useMemo(() => {
    const r = rng(41);
    const out: { x: number; z: number; d: number; sc: number; rot: number; alt: boolean }[] = [];
    for (let i = 0; i < 96; i++) {
      const x = (r() * 2 - 1) * 10.5;
      const z = -7.4 + r() * 9.6;
      const d = Math.hypot(x - TREE_SPOT[0], z - TREE_SPOT[2]) / 12;
      out.push({ x, z, d, sc: 0.7 + r() * 0.7, rot: r() * 3.14, alt: r() < 0.4 });
    }
    return out;
  }, []);
  const g1 = useMemo(() => new THREE.ConeGeometry(0.07, 0.38, 5), []);
  const m1 = useMemo(() => new THREE.MeshStandardMaterial({ color: "#5aa54c", roughness: 0.9 }), []);
  const m2 = useMemo(() => new THREE.MeshStandardMaterial({ color: "#79bf5a", roughness: 0.9 }), []);
  return (
    <group>
      {tufts.map((t, i) => {
        const gr = clamp((env.green - t.d * 0.55) / 0.45, 0, 1);
        if (gr <= 0.02) return null;
        const y = 0.19 * t.sc * gr;
        return (
          <group key={i} position={[t.x, y, t.z]} rotation={[0, t.rot, 0]} scale={[t.sc * gr, t.sc * gr, t.sc * gr]}>
            <mesh geometry={g1} material={t.alt ? m1 : m2} rotation={[0.16, 0, 0]} />
            <mesh geometry={g1} material={t.alt ? m2 : m1} position={[0.06, -0.03, 0.05]} rotation={[-0.22, 0, -0.16]} scale={0.8} />
          </group>
        );
      })}
    </group>
  );
};

const Flowers: React.FC<{ env: Env }> = ({ env }) => {
  const items = useMemo(() => {
    const r = rng(63);
    const out: { x: number; z: number; d: number; h: number; c: number }[] = [];
    for (let i = 0; i < 40; i++) {
      const x = (r() * 2 - 1) * 9.4;
      const z = -6.8 + r() * 8.6;
      out.push({ x, z, d: Math.hypot(x - TREE_SPOT[0], z - TREE_SPOT[2]) / 12, h: 0.22 + r() * 0.2, c: Math.floor(r() * 3) });
    }
    return out;
  }, []);
  const stemG = useMemo(() => new THREE.CylinderGeometry(0.012, 0.016, 0.3, 5), []);
  const headG = useMemo(() => new THREE.SphereGeometry(0.055, 8, 6), []);
  const stemM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#4e8f45", roughness: 0.9 }), []);
  const headM = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: "#f4e08a", roughness: 0.7, emissive: "#3a2f0a", emissiveIntensity: 0.3 }),
      new THREE.MeshStandardMaterial({ color: "#f2a4b8", roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: "#f2f0ea", roughness: 0.7 }),
    ],
    []
  );
  return (
    <group>
      {items.map((f, i) => {
        const gr = clamp((env.green - 0.15 - f.d * 0.5) / 0.35, 0, 1);
        if (gr <= 0.02) return null;
        return (
          <group key={i} position={[f.x, 0.02, f.z]} scale={[gr, gr, gr]}>
            <mesh geometry={stemG} material={stemM} position={[0, f.h / 2, 0]} />
            <mesh geometry={headG} material={headM[f.c]} position={[0, f.h + 0.02, 0]} />
          </group>
        );
      })}
    </group>
  );
};

const Vines: React.FC<{ env: Env }> = ({ env }) => {
  const items = useMemo(() => {
    const r = rng(88);
    const out: { x: number; z: number; h: number; side: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1;
      out.push({ x: side * 8.92, z: -3.2 + r() * 7.6, h: 3.4 + r() * 3.6, side });
    }
    return out;
  }, []);
  const stemG = useMemo(() => new THREE.CylinderGeometry(0.035, 0.05, 1, 5), []);
  const leafG = useMemo(() => new THREE.SphereGeometry(0.11, 7, 5), []);
  const stemM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#4d8a42", roughness: 0.9 }), []);
  const leafM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#69b355", roughness: 0.9 }), []);
  return (
    <group>
      {items.map((v, i) => {
        const gr = clamp((env.green - 0.25) / 0.5, 0, 1);
        if (gr <= 0.02) return null;
        return (
          <group key={i} position={[v.x, 0, v.z]}>
            <mesh geometry={stemG} material={stemM} position={[0, (v.h * gr) / 2, 0]} scale={[1, v.h * gr, 1]} />
            {[0, 1, 2, 3, 4, 5].map((k) => {
              const ly = (k / 6) * v.h * gr;
              if (ly <= 0.02) return null;
              return (
                <mesh key={k} geometry={leafG} material={leafM} position={[v.side * 0.08, ly, (k % 2 ? 0.1 : -0.1)]}
                  scale={[1, 0.55, 1.1]} rotation={[0, k * 0.8, 0.2]} />
              );
            })}
          </group>
        );
      })}
    </group>
  );
};

/* ---------- hujan + cipratan ---------- */
const Rain: React.FC<{ env: Env; frame: number }> = ({ env, frame }) => {
  const geo = useMemo(() => {
    const r = rng(17);
    const n = 900;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = (r() * 2 - 1) * 22;
      a[i * 3 + 1] = r() * 16;
      a[i * 3 + 2] = (r() * 2 - 1) * 22;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, []);
  const m = useMemo(() => new THREE.PointsMaterial({ color: "#d6e6f2", size: 3.0, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false }), []);
  m.opacity = env.rain * 0.85;
  const fall = (frame * 0.55) % 16;
  if (env.rain <= 0.02) return null;
  return (
    <points geometry={geo} material={m} position={[0, 6 - fall, 0]} frustumCulled={false} />
  );
};

const Splashes: React.FC<{ env: Env; frame: number }> = ({ env, frame }) => {
  const items = useMemo(() => {
    const r = rng(23);
    const out: { x: number; z: number; ph: number }[] = [];
    for (let i = 0; i < 14; i++) out.push({ x: (r() * 2 - 1) * 6, z: -5 + r() * 7, ph: r() });
    return out;
  }, []);
  const map = radialTex("k3-splash", "rgba(220,235,245,0.55)", "rgba(200,225,240,0.20)");
  const m = useMemo(() => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }), [map]);
  if (env.rain <= 0.25) return null;
  return (
    <group>
      {items.map((s, i) => {
        const t = ((frame * 0.11 + s.ph) % 1);
        const sc = 0.1 + t * 0.42;
        m.opacity = env.rain * 0.5 * (1 - t);
        return (
          <mesh key={i} material={m} rotation={[-Math.PI / 2, 0, 0]} position={[s.x, 0.035, s.z]} scale={[sc, sc, 1]}>
            <circleGeometry args={[1, 12]} />
          </mesh>
        );
      })}
    </group>
  );
};

/* ---------- daun jatuh, burung, kupu-kupu ---------- */
const win2 = (frame: number, a: number, b: number) => (frame >= a && frame <= b ? 1 : 0);

const FallenLeaves: React.FC<{ frame: number }> = ({ frame }) => {
  const items = useMemo(() => {
    const r = rng(101);
    const out: { x: number; z: number; ph: number; sp: number; rot: number }[] = [];
    for (let i = 0; i < 44; i++) out.push({ x: (r() * 2 - 1) * 3.4, z: -3 + r() * 4, ph: r(), sp: 0.16 + r() * 0.2, rot: r() * 3.14 });
    return out;
  }, []);
  const geom = useMemo(() => new THREE.PlaneGeometry(0.2, 0.11), []);
  const ms = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: "#6cbb54", roughness: 0.9, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ color: "#d9c268", roughness: 0.9, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ color: "#9ec96a", roughness: 0.9, side: THREE.DoubleSide }),
    ],
    []
  );
  const active = win2(frame, 1120, 1260) + win2(frame, 1680, 1800);
  if (active === 0) return null;
  return (
    <group>
      {items.map((l, i) => {
        const t = ((frame * l.sp + l.ph * 9) % 4.6);
        const y = 4.7 - t;
        if (y < 0.05) return null;
        return (
          <mesh key={i} geometry={geom} material={ms[i % 3]} position={[l.x + Math.sin(t * 1.6 + l.ph) * 0.5, y, l.z]}
            rotation={[l.rot + t * 1.2, t * 0.8, l.rot * 0.5]} />
        );
      })}
    </group>
  );
};

const Bird: React.FC<{ frame: number; k: number; op: number }> = ({ frame, k, op }) => {
  const bodyM = useMemo(() => new THREE.MeshStandardMaterial({ color: k % 2 ? "#4a4e57" : "#7a6a54", roughness: 0.85 }), [k]);
  const wingM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#33373d", roughness: 0.85, side: THREE.DoubleSide }), []);
  const wingG = useMemo(() => new THREE.BoxGeometry(0.3, 0.015, 0.13), []);
  const ang = frame * 0.055 + k * 1.7;
  const rad = 3.8 - k * 0.45;
  const y = 3.15 + Math.sin(frame * 0.05 + k) * 0.5;
  const flap = Math.sin(frame * 0.55 + k) * 0.85;
  return (
    <group position={[Math.cos(ang) * rad, y, -0.6 + Math.sin(ang) * rad * 0.85]} rotation={[0, -ang + Math.PI / 2, 0]} scale={[op, op, op]}>
      <mesh material={bodyM} scale={[0.8, 0.8, 1.6]}>
        <sphereGeometry args={[0.11, 8, 6]} />
      </mesh>
      <mesh material={wingM} geometry={wingG} position={[-0.16, 0.03, 0]} rotation={[0, 0, flap]} />
      <mesh material={wingM} geometry={wingG} position={[0.16, 0.03, 0]} rotation={[0, 0, -flap]} />
      <mesh material={bodyM} position={[0, 0.01, -0.2]} rotation={[0.4, 0, 0]}>
        <coneGeometry args={[0.05, 0.16, 5]} />
      </mesh>
      <mesh material={bodyM} position={[0, 0.02, 0.17]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.035, 0.11, 5]} />
      </mesh>
    </group>
  );
};

const Birds: React.FC<{ env: Env; frame: number }> = ({ env, frame }) => {
  if (env.bird <= 0.12) return null;
  const base = clamp((env.bird - 0.12) / 0.4, 0, 1);
  return (
    <group>
      {[0, 1, 2, 3].map((k) => (
        <Bird key={k} frame={frame} k={k} op={base} />
      ))}
    </group>
  );
};

const Butterflies: React.FC<{ env: Env; frame: number }> = ({ env, frame }) => {
  const items = useMemo(() => {
    const r = rng(131);
    const out: { x: number; z: number; ph: number; c: number }[] = [];
    for (let i = 0; i < 7; i++) out.push({ x: (r() * 2 - 1) * 5, z: -4 + r() * 6, ph: r() * 6.28, c: Math.floor(r() * 3) });
    return out;
  }, []);
  const wingM = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: "#ffd166", roughness: 0.7, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ color: "#ef7fa4", roughness: 0.7, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ color: "#8ad4ff", roughness: 0.7, side: THREE.DoubleSide }),
    ],
    []
  );
  const bodyM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3a3a3a", roughness: 0.8 }), []);
  if (env.green < 0.6) return null;
  const op = clamp((env.green - 0.6) / 0.3, 0, 1);
  return (
    <group>
      {items.map((b, i) => {
        const px = b.x + Math.sin(frame * 0.03 + b.ph) * 1.1;
        const pz = b.z + Math.cos(frame * 0.025 + b.ph * 1.4) * 0.9;
        const py = 0.75 + Math.sin(frame * 0.06 + b.ph) * 0.32;
        const fl = Math.sin(frame * 1.0 + b.ph) * 0.95;
        return (
          <group key={i} position={[px, py, pz]} scale={[op, op, op]} rotation={[0, frame * 0.02 + b.ph, 0]}>
            <mesh material={bodyM} rotation={[0, 0, Math.PI / 2]}>
              <capsuleGeometry args={[0.012, 0.05, 3, 5]} />
            </mesh>
            <mesh material={wingM[b.c]} position={[-0.05, 0, 0]} rotation={[0, fl * 0.6, 0]}>
              <circleGeometry args={[0.075, 8]} />
            </mesh>
            <mesh material={wingM[b.c]} position={[0.05, 0, 0]} rotation={[0, -fl * 0.6, 0]} scale={[-1, 1, 1]}>
              <circleGeometry args={[0.075, 8]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/* ---------- tunas & biji yang sudah ditanam ---------- */
const Sprout: React.FC<{ env: Env; frame: number }> = ({ env, frame }) => {
  const leafM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6cc45a", roughness: 0.85, side: THREE.DoubleSide }), []);
  const stemM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#4f9b45", roughness: 0.9 }), []);
  const seedM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#5cd34c", roughness: 0.5, emissive: "#2a7a1c", emissiveIntensity: 0.8 }), []);
  if (frame < 548) return null;
  const s0 = clamp((env.sprout - 0.04) / 0.45, 0, 1);
  const s = frame < 855 ? 0 : s0;
  return (
    <group position={[CRACK[0], 0.03, CRACK[2]]}>
      {frame < 862 ? (
        <mesh material={seedM} position={[0, 0.03, 0]} scale={0.8}>
          <sphereGeometry args={[0.055, 10, 8]} />
        </mesh>
      ) : null}
      {s > 0.02 ? (
        <group scale={[s, s, s]}>
          <mesh material={stemM} position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.014, 0.02, 0.18, 6]} />
          </mesh>
          <mesh material={leafM} position={[-0.06, 0.19, 0]} rotation={[0, 0, 0.55]} scale={[1, 1, 1.5]}>
            <sphereGeometry args={[0.055, 9, 7]} />
          </mesh>
          <mesh material={leafM} position={[0.06, 0.22, 0]} rotation={[0, 0, -0.5]} scale={[1, 1, 1.5]}>
            <sphereGeometry args={[0.055, 9, 7]} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
};

/* ---------- dunia lengkap ---------- */
const World: React.FC<{ frame: number; env: Env }> = ({ frame, env }) => {
  const rowTrees = useMemo(() => {
    const r = rng(303);
    const xs = [-6.6, -4.4, -2.2, 2.6, 4.8, 7.0];
    return xs.map((x, i) => ({ x, z: -1.9 + (i % 2) * 0.3, s: 0.72 + r() * 0.34, seed: 900 + i, delay: i * 0.07 }));
  }, []);
  const backTrees = useMemo(() => {
    const r = rng(404);
    return [-7.5, -3.0, 1.5, 6.0, 9.0].map((x, i) => ({ x, z: -5.4 - r() * 1.4, s: 0.55 + r() * 0.25, seed: 800 + i }));
  }, []);
  return (
    <group>
      <Sky env={env} />
      <Stars env={env} frame={frame} />
      <Sun env={env} />
      <Clouds env={env} frame={frame} />
      <Ground />
      {BUILDS.map((b, i) => (
        <Building key={i} b={b} env={env} />
      ))}
      <Vines env={env} />
      {/* pohon pahlawan tumbuh di celah */}
      <group position={TREE_SPOT}>
        <Tree s={1.0} grow={env.tree} seed={77} />
        <ShadowDisc r={1.7} o={0.3 * env.tree} />
      </group>
      {rowTrees.map((t, i) => (
        <group key={"rt" + i} position={[t.x, 0, t.z]} rotation={[0, i * 0.7, 0]}>
          <Tree s={t.s} grow={clamp((env.green - t.delay) / 0.5, 0, 1)} seed={t.seed} />
          <ShadowDisc r={1.1} o={0.22 * env.green} />
        </group>
      ))}
      {backTrees.map((t, i) => (
        <group key={"bt" + i} position={[t.x, 0, t.z]}>
          <Tree s={t.s} grow={clamp((env.green - 0.25) / 0.6, 0, 1)} seed={t.seed} />
        </group>
      ))}
      <Grass env={env} />
      <Flowers env={env} />
      <Sprout env={env} frame={frame} />
      <Rain env={env} frame={frame} />
      <Splashes env={env} frame={frame} />
      <FallenLeaves frame={frame} />
      <Birds env={env} frame={frame} />
      <Butterflies env={env} frame={frame} />
      <LilRobot env={env} frame={frame} x={-4.2} z={-1.1} ry={-0.8} delay={0.05} k={0} />
      <LilRobot env={env} frame={frame} x={2.2} z={-0.6} ry={1.2} delay={0.3} k={1} />
      <LilRobot env={env} frame={frame} x={4.6} z={-1.4} ry={0.4} delay={0.55} k={2} />
      {/* set dressing: street lamps, bins, wires, puddles, posters (a lived-in street) */}
      <group>
        {([[-2.5, 0.55], [0.6, 0.4], [2.9, 0.5]] as [number, number][]).map((lp, i) => (
          <group key={"lp" + i} position={[lp[0], 0, -0.95]}>
            <mesh position={[0, 1.35, 0]}>
              <cylinderGeometry args={[0.045, 0.06, 2.7, 8]} />
              <meshStandardMaterial color="#3a3d42" roughness={0.7} metalness={0.2} />
            </mesh>
            <mesh position={[0, 2.72, 0.14]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[0.3, 0.14, 0.42]} />
              <meshStandardMaterial color="#4a4e54" roughness={0.6} />
            </mesh>
            <mesh position={[0, 2.64, 0.3]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[0.26, 0.06, 0.3]} />
              <meshStandardMaterial color="#ffd9a0" emissive="#ffb85c" emissiveIntensity={lp[1] * (0.6 + env.night * 2.4)} />
            </mesh>
          </group>
        ))}
        {([[-1.75, "#5a4b46"], [2.15, "#4b5a52"]] as [number, string][]).map((bp, i) => (
          <mesh key={"bn" + i} position={[bp[0], 0.26, -0.62]}>
            <cylinderGeometry args={[0.17, 0.15, 0.52, 12]} />
            <meshStandardMaterial color={bp[1]} roughness={0.85} />
          </mesh>
        ))}
        <mesh position={[1.15, 0.44, -0.92]}>
          <boxGeometry args={[0.34, 0.86, 0.26]} />
          <meshStandardMaterial color="#6d3f3a" roughness={0.8} />
        </mesh>
        {([[-2.4, -0.9], [3.0, -0.9]] as [number, number][]).map((wp, i) => (
          <mesh key={"wr" + i} position={[wp[0], 2.35, wp[1]]} rotation={[0, 0, 1.5708]}>
            <cylinderGeometry args={[0.012, 0.012, 5.4, 6]} />
            <meshStandardMaterial color="#20242a" />
          </mesh>
        ))}
        {([[-0.5, 0.35, 0.42], [1.75, 0.12, 0.55], [-1.95, 0.05, 0.48]] as [number, number, number][]).map((pp, i) => (
          <mesh key={"pd" + i} position={[pp[0], 0.012, pp[1]]} rotation={[-1.5708, 0, 0]}>
            <circleGeometry args={[pp[2], 20]} />
            <meshStandardMaterial color="#2b3a4a" roughness={0.15} metalness={0.4} transparent opacity={0.5} />
          </mesh>
        ))}
        {([[-3.15, 1.5, "#b8555a"], [-3.15, 1.02, "#c9a227"], [3.35, 1.38, "#3f7f9c"]] as [number, number, string][]).map((po, i) => (
          <mesh key={"po" + i} position={[po[0], po[1], -1.05]}>
            <boxGeometry args={[0.42, 0.6, 0.03]} />
            <meshStandardMaterial color={po[2]} roughness={0.9} />
          </mesh>
        ))}
      </group>
      {/* city folk watching the mockery beat */}
      <LilRobot env={env} frame={frame} x={-2.35} z={-0.85} ry={0.5} delay={0} k={5} from={690} />
      <LilRobot env={env} frame={frame} x={2.05} z={-0.78} ry={-0.6} delay={0} k={6} from={706} />
      <LilRobot env={env} frame={frame} x={-0.8} z={-1.1} ry={0.2} delay={0} k={7} from={722} />
      <Robot frame={frame} env={env} />
      {/* biji yang berkilau di debu, sebelum diambil (adegan 1-3) */}
      {frame < 352 ? (
        <group position={SEED_SPOT}>
          <mesh>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color="#5cd34c" roughness={0.45} emissive="#2f8a1e" emissiveIntensity={1.1} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.34, 14]} />
            <meshBasicMaterial color="#8ff07a" transparent opacity={0.22 + 0.1 * Math.sin(frame * 0.3)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
};

/* ---------- kamera + cahaya ---------- */
const Rig: React.FC<{ frame: number; env: Env }> = ({ frame, env }) => {
  const { camera, scene, gl } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const s = shotAt(frame);
  const j = s.shake;
  const nx = j === 0 ? 0 : (Math.sin(frame * 2.7) + Math.sin(frame * 5.1)) * 0.02 * j;
  const ny = j === 0 ? 0 : (Math.sin(frame * 3.3 + 1.2) + Math.sin(frame * 6.7)) * 0.02 * j;
  cam.position.set(s.pos[0] + nx, s.pos[1] + ny, s.pos[2]);
  cam.up.set(Math.sin(s.roll * 0.017), Math.cos(s.roll * 0.017), 0);
  cam.lookAt(s.look[0], s.look[1], s.look[2]);
  cam.fov = s.fov;
  cam.updateProjectionMatrix();
  gl.toneMapping = THREE.NoToneMapping;
  gl.outputColorSpace = THREE.SRGBColorSpace;
  if (!scene.fog) scene.fog = new THREE.Fog(env.fogCol, env.fogNear, env.fogFar);
  const fog = scene.fog as THREE.Fog;
  fog.color.set(env.fogCol);
  fog.near = env.fogNear;
  fog.far = lerp(env.fogFar, 160, 1 - clamp(env.fog, 0, 1));
  return (
    <group>
      {/* reference look: low warm sun (long shadows), cool blue shade, hazy horizon */}
      <ambientLight intensity={env.amb * 0.8} color="#8eb2da" />
      <hemisphereLight args={["#8fb0d4" as unknown as THREE.ColorRepresentation, "#39362f", env.hem * 0.68]} />
      <directionalLight
        position={[env.sunPos[0] * 2.6, 2.1, env.sunPos[2] * 2.6]}
        intensity={env.sun * 1.75}
        color={env.night > 0.45 ? "#a9c6ff" : "#ffc98a"}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0006}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
        shadow-camera-near={0.5}
        shadow-camera-far={46}
      />
      {/* warm counter-fill so the blue night keeps some warm skin on the set */}
      <directionalLight position={[-2.4, 1.3, -3.2]} intensity={0.38 + env.sun * 0.2} color="#ff9c5c" />
    </group>
  );
};

/** Dunia 3D satu frame penuh. Dipakai komposisi Kartun3D. */
export const World3D: React.FC<{ frame: number }> = ({ frame }) => {
  const env = envAt(frame);
  const f = clamp(frame, 0, TOTAL - 1);
  return (
    <AbsoluteFill>
      <ThreeCanvas
        width={1080}
        height={1920}
        shadows
        gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ fov: 50, near: 0.1, far: 400, position: [3, 2, 5] }}
      >
        <Rig frame={f} env={env} />
        <World frame={f} env={env} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
