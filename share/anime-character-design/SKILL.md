---
name: anime-character-design
description: Designs anime-style 3D toon characters in code (three.js) from one free base body and a short settings block, and renders a turnaround sheet (front, 3/4, side, back, face close-up) to check them. Use when asked to design, change, or add a character for an anime video or Short: hair, clothes, colours, scars, glasses, belts, weapons, outline, or a new character that resembles a type. Not for animation or camera work.
---

# Anime character design in code

Every character is one settings block in `scripts/design.js` (`DESIGNS`), built on one free base body:
- flat toon colour in three light bands;
- a black ink outline;
- clothes coloured on the body itself;
- hair built from simple shapes;
- accessories attached to bones.

## Workflow

1. **Set up once**, in `scripts/`:
   - run `npm install --ignore-scripts three@0.180`; Playwright with Chromium is needed for the sheet;
   - put the models in `scripts/models/` (see Models below).
2. **Write the design.** Copy the closest block in `DESIGNS` (`hero` or `rival`), give it a new name, and change the values. The fields are in the table below.
3. **Render the sheet:** `node render.cjs <name>` writes `out/<name>-sheet.png`.
4. **Look at the sheet, above all the face close-up,** and fix what is wrong. Common problems and fixes:
   - **A gap of skin at the forehead:** make the front cap larger, or tilt it further forward (`cap2` in `buildHair`).
   - **Fringe hidden or on the eyes:** move the fringe position up or down, or forward along z.
   - **Glasses behind the eyes or too low:** raise y, and bring z forward (about 0.12 to 0.125 from the head bone).
   - **A detail sticking out in profile:** sink it slightly into the skin, or shorten it.
   - **Clothes look like skin:** the bone-name rule missed that region. Add the bone name to the rule in `dress()`.
5. **Repeat** steps 3 and 4 until the close-up and all four turnaround views are clean.
6. **Show the sheet to the user** before using the character in a video.

## The settings

| Field | Meaning |
|---|---|
| `skin` | RGB multiplier on the skin texture (above 1 = lighter) |
| `eyes` | eye tint (white keeps the original colour) |
| `shirt`, `pants`, `shoes` | RGB colours, 0 to 1 |
| `sleeves`, `collar` | long sleeves; high collar |
| `loose` | wide trousers gathered at the ankle |
| `hair.color`, `hair.style`, `hair.spikes`, `hair.fringe` | style `messy` = short and lying down; `spiky` = tall and swept up |
| `scar` | a short pale line at the right corner of the mouth, placed on the skin by raycast |
| `belt` | colour, or `null` for none |
| `glasses` | `'round'` or `null` |
| `staff` | a long staff on the back |
| `outline` | ink width; 0.012 is the default |

## How the look is made (in `design.js`)

1. **Toon shading:** `MeshToonMaterial` with a 3-texel gradient map (90, 170, 255, nearest filter). See `grad` and `toon()`.
2. **Outline for skinned bodies:** an inverted hull, pushed along the normal after skinning (`inkSkinned()`). It is scaled per vertex by `ow`: 0.15 on the head and neck, so the face stays clean.
3. **Outline for small parts:** a slightly bigger black copy drawn from inside (`inked()`).
4. **Clothes:**
   - Each body vertex takes the colour of its strongest bone: feet = shoes; pelvis, thighs and calves = trousers; spine, clavicles and upper arms = shirt.
   - Lower arms are added for long sleeves, and the neck for a high collar.
   - The colour is mixed in after `color_fragment` (`dress()`). Never multiply-tint the skin texture.
5. **Wide trousers:** a `loose` vertex weight pushes the trouser vertices outward (`looseGLSL()`).
6. **Hair:**
   - a sphere cap, a tilted front cap, cone spikes, and a parted fringe, all attached to the head bone (`buildHair()`);
   - build dark messy hair in the bind pose, and spiky hair after the idle pose; both orders are already handled.
7. **Accessories:**
   - Build with the body facing +z. Pose the body first, then `scene.add(obj); bone.attach(obj)` (`buildGear()`).
   - Use `makeCharacter(scene, design)` to put the finished character into any three.js scene.

## Models

These are not included. Check each licence yourself.
- `models/male/Superhero_Male_FullBody.gltf` + `.bin` + textures: Quaternius "Universal Base Characters", stated CC0. Copy found at github.com/ryanfitzpatrickio/threejs-playground (`assets-source/universal-base-characters/gltf`).
- `models/ual.glb`: Quaternius "Universal Animation Library", stated CC0, used for the idle pose. Copy found at github.com/hh-hang/three-player-controller.

Install with `--ignore-scripts`, and never run scripts from downloaded repositories.

## Rules

- Make original characters, or characters that only resemble an existing one in general traits: hair colour and style, clothing colours, a scar, glasses. Do not copy a copyrighted character's exact design.
- Check every design with a sheet before it goes into a video.

Example sheets of the two built-in designs are in `examples/`.
