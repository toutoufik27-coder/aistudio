// CaptionsGreen.tsx - green-screen caption layer (skill `captions`).
// Captions are NEVER burned into the film: this is a separate clip on pure
// green (#00FF00) for keying in After Effects. White uppercase Arial Black,
// black outline + hard black drop shadow, 2-3 words at a time, centred
// horizontally with the middle of the capitals at 71.5% of the frame height
// (Shorts-safe), 3.2% of frame height (61.5 px at 1080x1920 -> 82 px at 1440x2560).

import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { CAPS } from "./captions";

const H = 1920;
const MAXW = 0.68 * 1080;

const measure = (text: string, size: number): number => {
  const key = text + "|" + size;
  const cache = (measure as unknown as { c?: Map<string, number> }).c ?? ((measure as unknown as { c?: Map<string, number> }).c = new Map());
  if (cache.has(key)) return cache.get(key)!;
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  g.font = "900 " + size + "px 'Arial Black', Arial, sans-serif";
  const w = g.measureText(text).width;
  cache.set(key, w);
  return w;
};

export const CaptionsGreen: React.FC = () => {
  const frame = useCurrentFrame();
  const cap = useMemo(() => {
    let hit: (typeof CAPS)[number] | null = null;
    for (const c of CAPS) {
      const s = c.start * 30;
      const e = c.end * 30;
      if (frame >= s && frame < e) hit = c;
    }
    return hit;
  }, [frame]);
  if (!cap) return <AbsoluteFill style={{ backgroundColor: "#00FF00" }} />;

  const startF = Math.round(cap.start * 30);
  const age = frame - startF;
  const pop = age <= 5 ? (age <= 1 ? 0.85 : age <= 2 ? 1.06 : 1.0) : 1.0;
  let size = 0.032 * H;
  while (measure(cap.text, size) > MAXW && size > 24) size -= 2;
  const top = 0.715 * H - size * 0.62;
  return (
    <AbsoluteFill style={{ backgroundColor: "#00FF00" }}>
      <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: top }}>
        <div
          style={{
            transform: "scale(" + pop + ")",
            fontFamily: "'Arial Black', Arial, sans-serif",
            fontWeight: 900,
            fontSize: size,
            lineHeight: 1,
            color: "#ffffff",
            WebkitTextStroke: size * 0.055 + "px #000000",
            textShadow: size * 0.05 + "px " + size * 0.05 + "px 0 #000000",
            letterSpacing: size * 0.01,
            whiteSpace: "nowrap",
          }}
        >
          {cap.text}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
