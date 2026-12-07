---
name: threejs-scenes
description: Build a vertical 3D Short as ONE Three.js HTML file from STYLE.md and SHOTS.json - consistent characters, lighting and material presets (toon, pixel, realistic), a scripted camera per shot, on-screen text, and a frame-exact seek(t) so it can be rendered to MP4. Use when making the 10-second demo or the full video.
---

# Build the video in Three.js

Start from `scripts/template.html`. Copy it to `out/demo.html` and fill in the scene. Keep everything in that one file.

## The template gives you
- A 1080 x 1920 (9:16) canvas, Three.js loaded from a pinned CDN version.
- `SHOTS`: paste the shots from SHOTS.json. The camera, text and visible objects switch per shot.
- `window.seek(t)`: draws the exact frame at time `t` seconds. Never use `Date.now()` or random numbers without a seed, or renders won't match previews.
- Live preview: open the file in a browser and it plays in real time.
- Three looks, set with `LOOK`:
  - `toon`: flat colours, hard light, outline. For stickman and cartoon styles.
  - `pixel`: low-resolution render target scaled up with nearest-neighbour, chunky blocky shapes. For pixel 3D explainers.
  - `real`: physical materials, soft shadows, environment light. For realistic close-ups.

## How to build a scene
1. **Characters first:** make each character ONE function (`makeStickman()`, `makeRobot()`), built from simple meshes, so it looks the same in every shot.
2. **Set:** one ground, one background, 2-3 props. Don't over-fill.
3. **Light:** key light + fill + rim. Copy colours and direction from STYLE.md.
4. **Animate with time only:** everything is a function of `t` (walk cycle = `Math.sin(t*8)`, door = `ease(clamp((t-1.2)/0.5))`).
5. **Text:** big, centred, in the top or middle third, max 3 words, timed to the line.
6. **Pace:** follow the shot lengths in SHOTS.json exactly.

## Real textures (optional, for the realistic look)
Only use free CC0 sources (Poly Haven, ambientCG). Download into `assets/` and write the source of every file into `CREDITS.md`.

## When done
Run the `render-check` skill. Never tell the user it is done before it passes.
