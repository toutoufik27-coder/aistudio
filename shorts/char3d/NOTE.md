# char3d: 3D anime character test (2026-12-07)

The approved 9-shot multi-angle edit from `shorts/char-lab`, with a 3D toon character instead of the code-drawn one.

- Render: `npm install --ignore-scripts three@0.180 @pixiv/three-vrm`, then `node render.cjs out/test.mp4` (60 fps, 1080x1920, about 3 minutes, no GPU).
- Character: `models/hero.vrm` = `VRM1_Constraint_Twist_Sample.vrm` from github.com/pixiv/three-vrm (examples). Its VRM meta: commercial use by corporations allowed, modification and redistribution allowed, credit not required, (c) 2022 pixiv Inc. Outfit recoloured in `main.js`.
- Motion: `models/ual.glb` from github.com/hh-hang/three-player-controller (example assets). It is the Universal Animation Library mannequin (Quaternius, stated CC0 by its author); licence not verified from this repo. Clips are retargeted to the VRM humanoid in `main.js`.
- Models are not in git (`.gitignore`); copy them again from those repositories.
- Found in the research of the 20 newest 3D-character repos with 100+ stars (safety-scanned, nothing run).
