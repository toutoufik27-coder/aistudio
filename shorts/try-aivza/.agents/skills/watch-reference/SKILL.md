---
name: watch-reference
description: Watch a reference video (YouTube/Shorts link or a local file) the way an editor would - saves it, pulls frames at every cut, builds contact sheets and a transcript, so you can actually SEE the style before you copy it. Use when the user gives you example videos of a style to study.
---

# Watch a reference video

You cannot learn a visual style from a title. Look at the frames.

## Steps
1. For every link or file the user gives you, run:
   ```
   python .agents/skills/watch-reference/scripts/watch.py <url-or-file> refs/<short-name>
   ```
   It writes into `refs/<short-name>/`:
   - `video.mp4`: the reference (max 1080p)
   - `cuts.txt`: the time of every hard cut (scene change)
   - `frames/`: one frame per cut, plus one every 2 seconds
   - `sheet_01.jpg`, `sheet_02.jpg` ...: contact sheets with timestamps
   - `transcript.txt`: the spoken words with timestamps (if captions or Whisper are available)
2. Open EVERY contact sheet and read the transcript. Do not skip sheets.
3. Write down what you see, not what you expect: colours, camera distance, how often it cuts, text on screen, how characters look and move, how the story is told.
4. Hand your notes to the `shot-breakdown` skill.

## Rules
- Watch at least 2-3 references of the same style. One video can mislead you.
- Never re-upload or reuse the reference footage itself. You study it to make something new.
- If a download fails, ask the user to download the file and give you the path.
