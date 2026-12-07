/* toon.tsx - 2D canvas cartoon characters as camera-facing cards inside the 3D world.
   House style (bible/characters.md): 600x1000 design canvas, soles at y=975, bean head
   (wide v3), stick limbs ~0.055 of head width, ink-dot hands, plum variable-width outline
   (thicker on the bottom/shadow side), face set high with the eyes on the head's middle
   line and a big chin below, flat fills, cards lit by the scene light (no emissive). */
import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Env, robotAt, blinkAt, sweepAt, clamp, smoother } from "./story";

const DW = 600;
const DH = 1000;
const SOLE = 975;
const INK = "#1b1b1f";        // near-black ink outline (reference style)
const HEAD = "#f4f1ea";       // white egg head
const HEAD_SH = "#d9d4c8";    // soft rim shade
const SKIN = "#f4f1ea";       // hands/legs read as paper-white
const SHOE = "#26262b";
const STRAW = "#d9a94e";
const WOOD = "#8f6a44";
const SEEDC = "#7fd05a";
// outfit variants: tiny bodies in flat coats + a cap (lead wears the sweeper's teal)
const OUTFITS = [
  { coat: "#3f9187", cap: "#2b3a44", band: "#8fe0d2" },
  { coat: "#c96448", cap: "#332622", band: "#f0b48a" },
  { coat: "#4a63a0", cap: "#252b42", band: "#aec6f5" },
  { coat: "#c99a36", cap: "#3a3624", band: "#f5df9a" },
  { coat: "#6f8a5e", cap: "#28301f", band: "#bcd8a4" },
];

type Pose = {
  stride: number;   // -1..1 leg swing
  armL: number;     // shoulder pitch, rad (+ forward/up)
  armR: number;
  lean: number;     // body lean forward (deg)
  headTurn: number; // -1..1
  blink: number;    // 0 open .. 1 closed
  sweep: number;    // 0..1 broom swing
  seed: boolean;
  smile: number;    // 0 deadpan .. 1 smile
  bob: number;      // px, breathing
  broom: boolean;   // right hand holds the broom

};

const mk = () => {
  const c = document.createElement("canvas");
  c.width = DW;
  c.height = DH;
  return c;
};

/** stroke the path in plum ink (thicker offset copy = thicker on the bottom/shadow side), then flat fill */
const inkShape = (c: CanvasRenderingContext2D, fill: string, w: number, path: () => void, bias = 1) => {
  if (bias > 0) {
    c.save();
    c.translate(0, 2.4);
    c.strokeStyle = INK;
    c.lineWidth = w * 1.6;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.beginPath();
    path();
    c.stroke();
    c.restore();
  }
  c.strokeStyle = INK;
  c.lineWidth = w;
  c.lineJoin = "round";
  c.lineCap = "round";
  c.beginPath();
  path();
  c.stroke();
  c.fillStyle = fill;
  c.beginPath();
  path();
  c.fill();
};

const limb = (c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, t: number, fill: string) => {
  c.strokeStyle = INK;
  c.lineWidth = t + 7;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
  c.strokeStyle = fill;
  c.lineWidth = t;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
};

const rrect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
};

/** the sweeper: bean head + cap, stick limbs, broom. All design-px, soles at y=SOLE. */
export const drawToon = (c: CanvasRenderingContext2D, p: Pose, night: number, variant = 0) => {
  c.clearRect(0, 0, DW, DH);
  const O = OUTFITS[variant % OUTFITS.length];
  const cx = DW / 2;
  const breathe = p.bob;                     // design px
  const turn = p.headTurn * 18;
  const hx0 = cx + turn;
  const hy = 250 + breathe;                  // head centre
  const HRX = 152;                           // egg head, taller than wide
  const HRY = 180;
  const hipY = 676 + breathe * 0.3;
  const footY = 957;

  // ---- legs: short, thin, black boots ----
  const swing = p.stride * 16;
  limb(c, cx - 26, hipY, cx - 30 - swing, footY - 40, 24, SKIN);
  limb(c, cx + 26, hipY, cx + 30 + swing, footY - 40, 24, SKIN);
  inkShape(c, SHOE, 8, () => { rrect(c, cx - 74 - swing, footY - 44, 70, 44, 16); });
  inkShape(c, SHOE, 8, () => { rrect(c, cx + 4 + swing, footY - 44, 70, 44, 16); });

  // ---- tiny body: flat coat + collar ----
  inkShape(c, O.coat, 9, () => { rrect(c, cx - 64, 424, 128, 258, 44); });
  inkShape(c, "#efe9dc", 6, () => { rrect(c, cx - 40, 424, 80, 34, 14); });
  limb(c, cx, 458, cx, 640, 2, "#00000022");

  // ---- arms: thin, hands are small ink dots ----
  const shY = 470 + breathe * 0.3;
  const arm = (side: number, ang: number, prop: "broom" | "seed" | "none") => {
    const sx = cx + side * 66;
    const elx = sx + Math.sin(ang) * 52 + side * 3;
    const ely = shY + 58;
    const hx = sx + Math.sin(ang) * 96 + side * 6;
    const hy2 = shY + 104 - Math.cos(ang) * 34;
    limb(c, sx, shY, elx, ely, 22, SKIN);
    limb(c, elx, ely, hx, hy2, 20, SKIN);
    c.fillStyle = INK;
    c.beginPath();
    c.arc(hx, hy2, 15, 0, Math.PI * 2);
    c.fill();
    if (prop === "broom") {
      const sa = 0.5 + p.sweep * 0.8;
      const bx = hx + Math.sin(sa) * 150;
      const by = hy2 + Math.cos(sa) * 150;
      limb(c, hx, hy2, bx, by, 13, WOOD);
      inkShape(c, STRAW, 8, () => { rrect(c, bx - 54, by - 4, 108, 34, 12); });
      c.strokeStyle = "#b8893a";
      c.lineWidth = 4;
      for (let i = -4; i <= 4; i++) {
        c.beginPath();
        c.moveTo(bx + i * 11, by + 3);
        c.lineTo(bx + i * 13, by + 29);
        c.stroke();
      }
    } else if (prop === "seed") {
      inkShape(c, SEEDC, 7, () => { c.ellipse(hx + 14, hy2 - 18, 17, 21, 0.2, 0, Math.PI * 2); });
    }
  };
  arm(-1, p.armL + 0.12, "none");
  arm(1, p.armR, p.broom ? "broom" : p.seed ? "seed" : "none");

  // ---- neck: the head sits low and heavy on the tiny body ----
  limb(c, hx0 * 0.35 + cx * 0.65, hy + HRY * 0.72, cx, 452, 34, SKIN);

  // ---- huge white egg head ----
  inkShape(c, HEAD, 10, () => { c.ellipse(hx0, hy, HRX, HRY, 0, 0, Math.PI * 2); });
  c.save();
  c.globalAlpha = 0.5 + night * 0.25;
  c.fillStyle = HEAD_SH;
  c.beginPath();
  c.ellipse(hx0 - HRX * 0.34, hy + HRY * 0.30, HRX * 0.30, HRY * 0.30, -0.3, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // ---- cap: dark peaked cap + band (everyone in this world wears one) ----
  inkShape(c, O.cap, 8, () => { c.ellipse(hx0, hy - HRY * 0.52, HRX * 0.98, HRY * 0.52, 0, Math.PI, Math.PI * 2); });
  inkShape(c, O.cap, 7, () => { c.ellipse(hx0, hy - HRY * 0.50, HRX * 1.26, HRY * 0.20, 0, Math.PI, Math.PI * 2); });
  inkShape(c, O.band, 5, () => { rrect(c, hx0 - HRX * 0.62, hy - HRY * 0.62, HRX * 1.24, 15, 6); });

  // ---- eyes: white sclera, thick black ring, black pupil (the wide deadpan stare) ----
  const eyeDX = 62;
  const eyeY = hy + 12;
  const eyeR = 44;
  const open = clamp(1 - p.blink, 0.1, 1);
  [-1, 1].forEach((sd) => {
    const ex = hx0 + sd * eyeDX;
    c.save();
    c.translate(ex, eyeY);
    c.scale(1, open);
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(0, 0, eyeR, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 12;
    c.beginPath();
    c.arc(0, 0, eyeR - 6, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(sd * 3, eyeR * 0.14, eyeR * 0.40, 0, Math.PI * 2);
    c.fill();
    c.restore();
  });

  // ---- mouth: a tiny deadpan line (a small flat frown) ----
  c.strokeStyle = INK;
  c.lineWidth = 7;
  c.beginPath();
  if (p.smile > 0.5) c.arc(hx0, eyeY + 66, 26, 0.12 * Math.PI, 0.88 * Math.PI);
  else {
    c.moveTo(hx0 - 17, eyeY + 74);
    c.lineTo(hx0 + 17, eyeY + 74);
  }
  c.stroke();
};

/** camera-facing card, lit by the scene light (cardshade: no emissive) */
const Card: React.FC<{ h: number; pose: Pose; night: number; variant?: number; flip?: number }> = ({ h, pose, night, variant = 0, flip = 0 }) => {
  const mesh = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => {
    const cv = mk();
    drawToon(cv.getContext("2d")!, pose, night, variant);   // draw at mount so stills never show a blank card
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 2;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, color: night > 0.45 ? "#ccd9ec" : "#fdfbf6", transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }), [tex, night]);
  const geo = useMemo(() => new THREE.PlaneGeometry(h * 0.6, h), [h]);
  useFrame(({ camera }) => {
    const cv = tex.image as HTMLCanvasElement;
    const c = cv.getContext("2d")!;
    drawToon(c, pose, night, variant);
    tex.needsUpdate = true;
    const m = mesh.current;
    if (m) {
      m.quaternion.copy(camera.quaternion);
      if (flip) m.rotateY(flip);
    }
  });
  return <mesh ref={mesh} castShadow geometry={geo} material={mat} position={[0, SOLE / DH * h - h * 0.5, 0]} />;
};

/** long fake ground shadow along the low sun, offset away from it */
const LongShadow: React.FC<{ w: number; o: number; rot?: number }> = ({ w, o, rot = -0.5 }) => {
  const tex = useMemo(() => {
    const cv = mk();
    const c = cv.getContext("2d")!;
    const g = c.createRadialGradient(300, 500, 8, 300, 500, 290);
    g.addColorStop(0, "rgba(0,0,0,0.85)");
    g.addColorStop(0.55, "rgba(0,0,0,0.42)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, DW, DH);
    const t = new THREE.CanvasTexture(cv);
    return t;
  }, []);
  return (
    <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, rot]} scale={[w * 2.9, w * 1.1, 1]}>
      <planeGeometry args={[0.62, 0.62]} />
      <meshBasicMaterial map={tex} transparent opacity={o} depthWrite={false} color="#000000" />
    </mesh>
  );
};

/** the lead: hovering sweeper, now a 2D card in the 3D world */
export const Robot: React.FC<{ frame: number; env: Env }> = ({ frame, env }) => {
  const r = robotAt(frame);
  const bob = Math.sin(frame * 0.09) * 5 + Math.sin(frame * 0.21) * 2;   // design px
  const next = robotAt(Math.min(frame + 1, 1799));
  const speed = Math.hypot(next.x - r.x, next.z - r.z) * 30;
  const moving = smoother(clamp(speed / 0.02, 0, 1));
  return (
    <group position={[r.x, 0, r.z]} rotation={[0, r.ry, 0]}>
      <Card
        h={0.88}
        night={env.night}
        pose={{
          stride: Math.sin(frame * 0.34) * moving,
          armL: r.armA,
          armR: r.armB,
          lean: -r.lean * 40 + 6,
          headTurn: r.eye - 1,
          blink: blinkAt(frame),
          sweep: sweepAt(frame) * clamp(r.broom, 0, 1),
          seed: r.seed > 0.5,
          smile: 0,
          bob,
          broom: true,
        }}
        variant={0}
      />
      <LongShadow w={0.9} o={0.34} rot={-0.55} />
      {env.night > 0.4 ? <pointLight position={[0, 1.05, 0.35]} color="#9ecbff" intensity={env.night * 0.42} distance={3.2} decay={2} /> : null}
    </group>
  );
};

/** extras that show up once the city turns green */
export const LilRobot: React.FC<{ env: Env; frame: number; x: number; z: number; ry: number; delay: number; k: number; from?: number }> = ({ env, frame, x, z, ry, delay, k, from }) => {
  // crowd shows up for the mockery beat (from) or for the green finale (env.robots)
  const win = from === undefined ? 0 : clamp((frame - from) / 26, 0, 1);
  const mocking = from !== undefined && frame >= from && frame < from + 340;
  const show = Math.max(win, clamp((env.robots - delay) / 0.35, 0, 1));
  if (show <= 0.02) return null;
  const planting = frame > 1560 + k * 12;
  const arms = mocking ? (frame - from) % 40 < 20 ? 2.15 : 1.85 : planting ? 0.5 : 0.35;
  return (
    <group position={[x, 0, z]} rotation={[0, ry, 0]} scale={[show, show, show]}>
      <Card
        h={0.86}
        night={env.night}
        pose={{
          stride: Math.sin((frame + k * 9) * 0.3) * 0.35,
          armL: arms,
          armR: mocking ? 2.3 : planting ? 1.35 : 0.5,
          lean: planting ? 7 : 3,
          headTurn: 0.2,
          blink: blinkAt(frame + k * 7),
          sweep: planting ? 0 : 0.5,
          seed: !planting,
          smile: mocking ? 1 : 0.6,
          bob: Math.sin(frame * 0.1 + k) * 4,
          broom: k % 2 === 0,
        }}
        variant={(k % 4) + 1}
      />
      <LongShadow w={0.9} o={0.3 * show} rot={-0.5} />
    </group>
  );
};
