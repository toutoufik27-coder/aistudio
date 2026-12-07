---
name: render-check
description: Open the Three.js video page in a real browser, catch errors, check frames for blank/black/frozen shots, make a contact sheet you must look at, and export a 1080x1920 MP4 at 30 fps. Use before showing any demo or video to the user.
---

# Check and render

```
python .agents/skills/render-check/scripts/render.py out/demo.html out/demo.mp4
```
Needs: `pip install playwright pillow`, `python -m playwright install chromium`, and ffmpeg on PATH.

It will:
1. Load the page with `?render`, stop on any JavaScript error and print it.
2. Step through every frame with `window.seek(t)` (30 fps) and save the video.
3. Flag problems: black or empty frames, frames that never change (frozen shot), text outside the frame.
4. Write `out/demo_sheet.jpg`: one frame per second.

## You must
- Open `demo_sheet.jpg` and compare it with the reference contact sheets. Fix what looks different (colours, framing, character size, pace) BEFORE telling the user.
- Report honestly: "3 problems fixed, 1 left: ...". Never say "done" when the check printed warnings.
