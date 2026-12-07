# char3d: 3D anime character test (2026-12-07)

The approved 9-shot multi-angle edit from `shorts/char-lab`, with a 3D toon character instead of the code-drawn one.

- Render: `npm install --ignore-scripts three@0.180 @pixiv/three-vrm`, then `node render.cjs out/test.mp4` (60 fps, 1080x1920, about 3 minutes, no GPU).
- Character: `models/hero.vrm` = `VRM1_Constraint_Twist_Sample.vrm` from github.com/pixiv/three-vrm (examples). Its VRM meta: commercial use by corporations allowed, modification and redistribution allowed, credit not required, (c) 2022 pixiv Inc. Outfit recoloured in `main.js`.
- Motion: `models/ual.glb` from github.com/hh-hang/three-player-controller (example assets). It is the Universal Animation Library mannequin (Quaternius, stated CC0 by its author); licence not verified from this repo. Clips are retargeted to the VRM humanoid in `main.js`.
- Models are not in git (`.gitignore`); copy them again from those repositories.
- Found in the research of the 20 newest 3D-character repos with 100+ stars (safety-scanned, nothing run).

## Male hero (2026-12-07)

- `HERO=male node render.cjs out/hero-male.mp4` renders the original male fighter (tall, muscular, black tight shirt, charcoal trousers, short messy black hair built in code).
- Body: `models/male/` = Quaternius "Universal Base Characters", `Superhero_Male_FullBody` (gltf + textures), copied from github.com/ryanfitzpatrickio/threejs-playground (`assets-source/universal-base-characters/gltf`). Quaternius states these are CC0; not verified from that repo. Same skeleton as the motion library, so the clips play without retargeting.
- Rejected male sources (licence metadata forbids commercial use, modification or violence): memelotsqui/character-assets "neurohacker" (Webaverse), m3-org/loot-assets "anata". VRoid AvatarSample_B is permissive but female.
- The design is an original archetype, not a copy of any anime character (the user asked for a known character; declined for copyright).

## Explainer cut (2026-12-07)

- `HERO=male CUT=explain node render.cjs out/explain.mp4`: ability-explainer test with on-screen Arabic text (no voice), an energy meter at 0%, a bullet-time freeze with labelled arrows, and the same punch ending.

## Episode cut (`CUT=episode`, 62 s)

An original explainer of a power from an anime character, with the real science behind it (no voice; Algerian-darija on-screen captions, word by word).
Inspired by a reference video the user supplied (`IMG_9146.MP4`, not stored); script, order, and visuals are our own. Our fighter stands in; the character is named in text only, and Gojo appears only as a black silhouette.
Render: `HERO=male CUT=episode node render.cjs out/episode-toji.mp4`.
Sources checked 2026-12-07: Schuelke et al. 2004, NEJM (pubmed 15215484); MedlinePlus, myostatin-related muscle hypertrophy; Grobet 1997 and Kambadur 1997 (Belgian Blue myostatin, pubmed 9314496, 9356471); Toji's Heavenly Restriction (The Mary Sue, Dexerto, Sportskeeda).

## Remake cut (`CUT=remake`, 78.66 s)

The user's own channel video (`IMG_9146.MP4`, not stored), re-made on our 3D look with the user's own voice.
Captions are the user's own words, read from that video with their timing (`PAIRS` in `main.js`).
Features follow the user's video: the hero has a navy belt; the rival has white spiky hair, round black glasses, and a navy uniform.
Render: `HERO=male CUT=remake node render.cjs out/remake.mp4`, then mux the user's audio track:
`ffmpeg -i out/remake.mp4 -i voice.m4a -map 0:v -map 1:a -c:v copy -c:a aac -shortest out/remake-voice.mp4`.
