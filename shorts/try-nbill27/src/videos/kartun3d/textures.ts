import * as THREE from "three";

const cv = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
};
const finish = (c: HTMLCanvasElement, rx: number, ry: number) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** asphalt: dense speckle + tar stains (pavement reads as a real surface, not flat grey) */
const asphaltCanvas = () => {
  const c = cv(256, 256); const g = c.getContext("2d")!;
  g.fillStyle = "#43413e"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, s = Math.random() * 2.4;
    const v = Math.random();
    g.fillStyle = v > 0.42
      ? `rgba(${150 + Math.random() * 60},${146 + Math.random() * 58},${132 + Math.random() * 54},${0.04 + Math.random() * 0.28})`
      : `rgba(14,13,12,${0.05 + Math.random() * 0.3})`;
    g.fillRect(x, y, s, s);
  }
  for (let k = 0; k < 30; k++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 10 + Math.random() * 46;
    const grd = g.createRadialGradient(x, y, 1, x, y, r);
    grd.addColorStop(0, "rgba(18,16,14,0.18)"); grd.addColorStop(1, "rgba(18,16,14,0)");
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // hairline cracks
  g.strokeStyle = "rgba(24,22,20,0.55)"; g.lineWidth = 1;
  for (let k = 0; k < 9; k++) {
    let x = Math.random() * 256, y = Math.random() * 256;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 7; s++) { x += (Math.random() - 0.5) * 26; y += (Math.random() - 0.5) * 26; g.lineTo(x, y); }
    g.stroke();
  }
  return c;
};
/** concrete / stucco wall: mottled noise + vertical weather streaks */
const concreteCanvas = () => {
  const c = cv(256, 256); const g = c.getContext("2d")!;
  g.fillStyle = "#b9b2a4"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, s = Math.random() * 3;
    const v = Math.random();
    g.fillStyle = v > 0.5 ? `rgba(230,224,212,${0.05 + Math.random() * 0.2})` : `rgba(120,112,100,${0.05 + Math.random() * 0.22})`;
    g.fillRect(x, y, s, s);
  }
  for (let k = 0; k < 22; k++) {
    const x = Math.random() * 256;
    const grd = g.createLinearGradient(x, 0, x, 256);
    grd.addColorStop(0, "rgba(90,84,74,0.14)"); grd.addColorStop(1, "rgba(90,84,74,0)");
    g.fillStyle = grd; g.fillRect(x, Math.random() * 60, 2 + Math.random() * 6, 256);
  }
  return c;
};
/** brick facade: courses, mortar, per-brick tone variation */
const brickCanvas = () => {
  const c = cv(256, 256); const g = c.getContext("2d")!;
  g.fillStyle = "#6e5f52"; g.fillRect(0, 0, 256, 256);
  const bw = 32, bh = 14;
  for (let row = 0; row * bh < 256; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let col = -1; col * bw < 256; col++) {
      const x = col * bw + off + 1.5, y = row * bh + 1.5;
      const t = Math.random();
      const r = 120 + t * 55, gr = 74 + t * 42, b = 60 + t * 34;
      g.fillStyle = `rgb(${r},${gr},${b})`;
      g.fillRect(x, y, bw - 3, bh - 3);
      g.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.16})`;
      g.fillRect(x, y + bh - 6, bw - 3, 3);
    }
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${Math.random() * 60},${Math.random() * 50},${Math.random() * 40},${0.03 + Math.random() * 0.12})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, Math.random() * 2.6, Math.random() * 2.6);
  }
  return c;
};

export const TEX = {
  asphalt: () => finish(asphaltCanvas(), 22, 22),
  concrete: () => finish(concreteCanvas(), 1.6, 1.6),
  brick: () => finish(brickCanvas(), 1.2, 1.2),
};
