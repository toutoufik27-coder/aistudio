---
name: shot-director
description: Plan a short video like a director - a shot plan (SHOTS.json) with framing, camera move, duration and the line each shot shows - so 3D code gets purposeful camera work instead of random zooms. Use before building scenes, and whenever a demo "looks random".
---

# Direct the shots

## Camera language (use these words in the plan)
| Framing | Use it for |
|---|---|
| Extreme wide | where we are, scale, the start of a new place |
| Wide | who is there and what they do |
| Medium | a character talking or acting |
| Close-up | an emotion, an object, the key detail |
| Extreme close-up | the one detail the sentence is about (a gear, a crack, an eye) |

| Move | Feels like |
|---|---|
| Static | calm, readable, lets text land |
| Slow push-in | "pay attention to this" |
| Pull-out | reveal, surprise, scale |
| Orbit | show a thing from all sides, explainers |
| Track / follow | energy, a character going somewhere |
| Whip pan | fast transition between ideas |

## Rules
1. One idea per shot. Every shot must show the sentence being said at that moment.
2. Shot length follows the reference pace (see STYLE.md). Most viral 3D Shorts: 1-2.5 s.
3. Every move has a reason. If you can't say why the camera moves, keep it static.
4. Cut on a beat or at the end of a sentence, never in the middle of a word.
5. Change framing at every cut (wide -> close is good, close -> close of the same thing is a jump cut).
6. Keep characters on the same side of the screen between cuts (180-degree rule).
7. Start strong: the first shot is the most surprising image of the whole video.

## Output: `SHOTS.json`
```json
[{"id": 1, "start": 0.0, "dur": 1.6, "line": "This is what happens inside a jet engine",
  "framing": "extreme wide", "move": "pull-out", "subject": "engine floating in dark space",
  "camera": {"from": [0, 1, 3], "to": [0, 2, 9], "lookAt": [0, 0, 0], "fov": 35}, "text": "JET ENGINE", "beat": true}]
```
`threejs-scenes` reads this file shot by shot.
