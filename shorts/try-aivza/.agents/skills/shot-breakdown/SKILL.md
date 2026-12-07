---
name: shot-breakdown
description: Turn watched reference videos into a STYLE.md recipe - shot list, pacing, camera, look, characters, text, sound and script pattern - detailed enough that a new video made from it looks one-to-one with the style. Use after watch-reference, before writing any 3D code.
---

# Break a style down into STYLE.md

## Input
The `refs/<name>/` folders from `watch-reference` (contact sheets, cuts.txt, info.json, transcript.txt).

## Write `STYLE.md` with these sections, in this order
1. **One-line summary**: "Flat 2D stickmen walking through a painted 3D world, 9:16, cuts every 1.4 s."
2. **Format**: aspect ratio, length, average shot length (from info.json), music or voice, captions yes/no.
3. **Script pattern**: how the hook works in the first 2 seconds, how each sentence maps to a shot, how it ends. Quote 2-3 real lines from the transcripts as examples of tone.
4. **Shot list of one reference**: a table with time | framing (wide/medium/close) | camera move | what is on screen | on-screen text | why the cut happens (beat, sentence, reveal).
5. **Look**: background, lighting direction and colour, materials (toon, pixel, PBR), colour palette as 5 hex codes, depth of field, grain.
6. **Characters**: shape, proportions, face, how they move, how many per shot. Must stay identical in every shot.
7. **Text and graphics**: font feel, size, position, colour, animation.
8. **Sound**: music tempo (BPM guess), whether cuts land on beats, sound effects.
9. **Do / Don't**: 5 rules each that make or break the style.
10. **Recreate it in code**: how each part maps to Three.js (camera, lights, materials, geometry) for the `threejs-scenes` skill.

## Rules
- Describe what is really in the frames. If you are unsure, say "unclear".
- Be specific: numbers, colours, seconds. "Nice lighting" is useless; "warm key light from top-left, soft blue fill, no shadows" is useful.
- The goal is the STYLE, not a copy of someone's characters, logos or story. Invent your own characters and topics.
