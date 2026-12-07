# Character designer

Builds anime toon characters in code from one free base body. Each character is one settings block in `design.js` (DESIGNS): skin, eye tint, shirt, trousers, and shoe colours; long sleeves; high collar; wide trousers; hair (colour, `messy` or `spiky`, number of spikes, fringe); scar; belt colour; round glasses; staff; outline width.

## Run

1. `npm install --ignore-scripts three@0.180` (and Playwright with Chromium for the sheet renderer).
2. Put the models in `models/` (see below).
3. `node render.cjs hero` writes `out/hero-sheet.png`: front, 3/4, side, and back views, plus a face close-up. `node render.cjs rival` does the same for the second design.
4. New character: copy a block in DESIGNS, rename it, change the values, and run `node render.cjs <name>`.

## How it looks anime

- **Toon shading:** three hard light bands.
- **Ink outline:** black, thinner on the face.
- **Clothes:** coloured by the bone each body vertex follows, so no new meshes are needed.
- **Hair:** two caps plus cones.
- **Accessories:** attached to bones.
- **Scar:** stuck onto the skin with a raycast.

Every step is commented in `design.js`.

## Models (not included; check each licence yourself)

- `models/male/Superhero_Male_FullBody.gltf` + `.bin` + textures: Quaternius "Universal Base Characters", stated CC0. Found at github.com/ryanfitzpatrickio/threejs-playground, `assets-source/universal-base-characters/gltf`.
- `models/ual.glb`: Quaternius "Universal Animation Library", stated CC0. Found at github.com/hh-hang/three-player-controller.

Make original characters, or ones that only resemble existing characters in general traits; do not copy a copyrighted design exactly.
