# AIVZA 3D Shorts Skills

**5 free agent skills that study any viral 3D Shorts style and rebuild it in code (Three.js).**
They work in Google Antigravity, Claude Code and other agents that read `SKILL.md` files.
No Blender, no After Effects and no graphics card needed.

Made by **AIVZA**. Watch the video: [AI 3D Animation for Free: Copy Any Viral Style](https://www.youtube.com/watch?v=Dzj5Qn0BHCU) · [AIVZA on YouTube](https://www.youtube.com/channel/UCQbynLeXpzu_2AysvKvLLdQ)

| # | Skill | What it does |
|---|---|---|
| 1 | `watch-reference` | Saves a reference video, finds every cut, grabs frames, makes contact sheets and a transcript |
| 2 | `shot-breakdown` | Writes `STYLE.md`: pacing, shot list, camera, look, characters, text, sound and script pattern |
| 3 | `shot-director` | Plans the video as `SHOTS.json` with real camera language (no random zooms) |
| 4 | `threejs-scenes` | Builds the video as one Three.js HTML file with toon, pixel or realistic looks and a frame-exact `seek(t)` |
| 5 | `render-check` | Renders 1080x1920 MP4 at 30 fps, catches errors, blank and frozen frames, and makes a contact sheet |

## Install (2 minutes)
1. Click **Code**, then **Download ZIP**, and unzip it.
2. Copy the `.agents` folder into your project folder (the folder you open in Antigravity).
3. Antigravity finds the skills automatically. Check them under **Customize > Skills**.
4. Install the helpers once:
   ```
   pip install yt-dlp pillow playwright faster-whisper
   python -m playwright install chromium
   ```
   and make sure `ffmpeg` is installed.

## Use it
Open `prompts/STYLE_PROMPT.md` and follow the 4 steps:
1. Study 2-3 references and write `STYLE.md`.
2. Make a 10-second demo.
3. Say what looks off.
4. Make the full video.

## Good to know
- Copy a **style**, never someone's characters, logos, footage or story.
- If you use textures, only use CC0 sources (Poly Haven, ambientCG) and list them in `CREDITS.md`.
- `render-check` uses a software renderer by default, so it works without a graphics card (slower).

MIT License © 2026 AIVZA. Written from scratch for AIVZA.
