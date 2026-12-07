# kartun-3d-1menit - "Si Penyapu" (The Little Sweeper)

An original 60 s vertical 3D cartoon short (1080x1920 @30fps, exported 1440x2560),
built with Remotion + three.js and rendered in CI by **15 parallel jobs** (120 frames each).

- Story, characters, score and voice: original for this project. No third-party scripts,
  characters or shots are reused.
- No captions, labels or title cards inside the film (the caption layer ships as a separate
  green-screen clip for compositing).
- Editing: 42 hard-cut shots (~1.4 s each), always-moving camera, cut flash + punch,
  macro inserts between wide beats.

## Layout
- `src/videos/kartun3d/story.ts` - timing, environment phases, shot table (`SHOTROWS`), robot pose keys
- `src/videos/kartun3d/world.tsx` - the 3D world (sky, city, pavement, trees, grass, rain, wildlife, robot)
- `src/videos/kartun3d/Kartun3D.tsx` - composition + grade, vignette, grain, cut flash
- `src/videos/kartun3d/CaptionsGreen.tsx` + `captions.ts` - green-screen caption layer (voice-synced)
- `audio/build_audio.py` - voice (edge-tts), procedural score, SFX, mix (music +3 dB, SFX -6 dB)
- `.github/workflows/render-kartun3d.yml` - 15 parallel chunk jobs, captions job, concat/audio/verify publish job

## Render
CI (recommended): Actions -> `render-kartun3d` -> Run workflow.

Local single frame: `npx remotion still Kartun3D stills/f200.png --frame=200`

Local full film: `npx remotion render Kartun3D out.mp4 --scale=1.3333333333333333`

## Third-party notice
Rendered with Remotion. Remotion is licensed under the Remotion License (free for
individuals and small teams; see https://www.remotion.dev/license). three.js is MIT.
