// Kartun3D.tsx — the finished look: 2D ink characters in a lit 3D world,
// low sun + haze, dark cinematic grade, and word-by-word burned-in captions
// (the reference channel's signature). Captions sit inside the Shorts safe zone
// (top 8 / right 16 / bottom 25 / left 4 %).

import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { World3D } from "./world";
import { envAt, isCut, FPS } from "./story";
import { CAPS } from "./captions";

const VIGNETTE =
  "radial-gradient(120% 78% at 50% 44%, rgba(0,0,0,0) 38%, rgba(8,10,16,0.36) 76%, rgba(4,6,10,0.66) 100%)";

type Word = { w: string; s: number; e: number };

const measure = (text: string, size: number) => {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  g.font = "900 " + size + "px 'Arial Black', Arial, sans-serif";
  return g.measureText(text).width;
};

export const Kartun3D: React.FC = () => {
  const frame = useCurrentFrame();
  const env = envAt(frame);
  const warm = env.warm;
  const punch = 1 + isCut(frame) * 0.006;

  const words: Word[] = useMemo(
    () =>
      CAPS.flatMap((c) => {
        const ws = c.text.split(" ");
        const tot = ws.reduce((a, w) => a + w.length + 1, 0);
        let t = c.start;
        return ws.map((w) => {
          const d = ((c.end - c.start) * (w.length + 1)) / tot;
          const o = { w, s: t, e: t + d };
          t += d;
          return o;
        });
      }),
    []
  );

  const t = frame / FPS;
  const gi = words.findIndex((w) => t >= w.s && t < w.e);
  let group: { words: Word[]; active: number } | null = null;
  if (gi >= 0) {
    // group = the 1-3 word chunk this word belongs to (captions.ts is already chunked 2-3 words)
    let a = gi;
    while (a > 0 && words[a].s > words[a - 1].e) a--;
    let b = gi;
    while (b < words.length - 1 && words[b + 1].s <= words[b].e) b++;
    group = { words: words.slice(a, b + 1), active: gi - a };
  }

  let size = 0.031 * 1920;        // reference captions are small and clean
  if (group) {
    const line = group.words.map((w) => w.w).join(" ");
    while (measure(line, size) > 0.66 * 1080 && size > 22) size -= 2;
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#070a0e" }}>
      <AbsoluteFill style={{ transform: "scale(" + punch + ")", filter: "contrast(1.2) saturate(1.42) brightness(1.16)" }}>
        <World3D frame={frame} />
      </AbsoluteFill>

      {/* dark cinematic grade: crush the shadows cool, keep the low sun warm */}
      <AbsoluteFill style={{ backgroundColor: "#0a1420", opacity: 0.20 - warm * 0.05, pointerEvents: "none" }} />
      <AbsoluteFill
        style={{
          backgroundImage: "linear-gradient(to bottom, rgba(255,164,86," + (0.14 + warm * 0.12).toFixed(3) + "), rgba(0,0,0,0) 62%)",
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill style={{ backgroundImage: VIGNETTE, pointerEvents: "none" }} />
      <AbsoluteFill
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.05) 1px, rgba(0,0,0,0) 1px)",
          backgroundSize: "3px 3px",
          opacity: 0.4,
          mixBlendMode: "overlay",
          pointerEvents: "none",
        }}
      />
      {/* subtle flash on the few cuts */}
      <AbsoluteFill style={{ backgroundColor: "#ffffff", opacity: isCut(frame) * 0.035, pointerEvents: "none" }} />

      {/* word-by-word captions, burned in (reference style) */}
      {group ? (
        <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 0.665 * 1920 }}>
          <div
            style={{
              display: "flex",
              gap: size * 0.28,
              fontFamily: "Helvetica, Arial, sans-serif",
              fontWeight: 700,
              fontSize: size,
              lineHeight: 1,
              letterSpacing: size * 0.01,
              whiteSpace: "nowrap",
            }}
          >
            {group.words.map((w, i) => (
              <span
                key={i}
                style={{
                  color: "#ffffff",
                  textShadow: "0 " + size * 0.06 + "px " + size * 0.16 + "px rgba(0,0,0,0.85)",
                  transform: "scale(" + (i === group!.active ? 1.04 : 1) + ")",
                  opacity: i === group!.active ? 1 : 0.9,
                  display: "inline-block",
                }}
              >
                {w.w.toLowerCase()}
              </span>
            ))}
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
