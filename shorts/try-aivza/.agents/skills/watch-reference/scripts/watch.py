"""AIVZA watch-reference: save a reference video, find its cuts, grab frames, make contact sheets and a transcript.
usage: python watch.py <url-or-file> <out_dir> [--every 2] [--cut 0.32]
needs: ffmpeg on PATH; optional: yt-dlp (for links), Pillow (for sheets), faster-whisper (for a transcript)
"""
import json, os, re, shutil, subprocess, sys

src, out = sys.argv[1], sys.argv[2]
arg = lambda k, d: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
every, cut_thr = arg("--every", 2.0), arg("--cut", 0.32)
os.makedirs(os.path.join(out, "frames"), exist_ok=True)
video = os.path.join(out, "video.mp4")


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


# 1) get the video
if os.path.exists(src):
    shutil.copy(src, video)
else:
    opts = ["-q", "-f", "bv*[height<=1080]+ba/b", "--merge-output-format", "mp4", "--write-auto-subs", "--sub-langs", "en.*",
            "--convert-subs", "srt", "--ignore-errors", "-o", os.path.join(out, "video.%(ext)s"), src]
    # the yt-dlp program if it is on PATH, otherwise the Python module
    exe = shutil.which("yt-dlp")
    r = run(([exe] if exe else [sys.executable, "-m", "yt_dlp"]) + opts)
    if not os.path.exists(video):
        sys.exit("download failed - install yt-dlp (pip install yt-dlp) or pass a local file\n" + r.stderr[-400:])

dur = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video]).stdout.strip() or 0)

# 2) hard cuts: ffmpeg scene score above the threshold
r = run(["ffmpeg", "-hide_banner", "-i", video, "-vf", f"select='gt(scene,{cut_thr})',showinfo", "-an", "-f", "null", "-"])
cuts = [round(float(m), 2) for m in re.findall(r"pts_time:([\d.]+)", r.stderr)]
with open(os.path.join(out, "cuts.txt"), "w") as f:
    f.write("\n".join(f"{c:.2f}" for c in cuts))
avg = dur / (len(cuts) + 1) if dur else 0

# 3) frames: one at every cut (+0.15 s) and one every `every` seconds
times = sorted(set([round(c + .15, 2) for c in cuts] + [round(i * every, 2) for i in range(int(dur // every) + 1)]))
shots = []
for i, t in enumerate(times):
    p = os.path.join(out, "frames", f"{i:04d}_{t:07.2f}.jpg")
    run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", video, "-frames:v", "1", "-vf", "scale=480:-2", p])
    if os.path.exists(p):
        shots.append((t, p))

# 4) contact sheets, 6 x 5, with the time written on each frame
try:
    from PIL import Image, ImageDraw
    per = 30
    for s in range(0, len(shots), per):
        part = shots[s:s + per]
        ims = [Image.open(p).convert("RGB") for _, p in part]
        w, h = ims[0].size
        sheet = Image.new("RGB", (6 * w, ((len(ims) + 5) // 6) * h), "black")
        for k, (im, (t, _)) in enumerate(zip(ims, part)):
            d = ImageDraw.Draw(im)
            d.rectangle((0, 0, 92, 26), fill="black")
            d.text((6, 6), f"{t:6.2f}s", fill="yellow")
            sheet.paste(im, ((k % 6) * w, (k // 6) * h))
        sheet.save(os.path.join(out, f"sheet_{s // per + 1:02d}.jpg"), quality=85)
except ImportError:  # no Pillow: let ffmpeg tile the frames instead (no timestamps on the frames)
    per = 30
    for s in range(0, len(shots), per):
        lst = os.path.join(out, f"_sheet{s // per}.txt")
        with open(lst, "w") as f:
            for _, p in shots[s:s + per]:
                f.write("file '" + os.path.abspath(p).replace(os.sep, "/") + "'\n")
        run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-vf", "tile=6x5", "-frames:v", "1",
             os.path.join(out, f"sheet_{s // per + 1:02d}.jpg")])
        os.remove(lst)
    print("Pillow missing: contact sheets made with ffmpeg (times are in the frame file names)")

# 5) transcript: captions first, Whisper as a fallback
srt = next((os.path.join(out, f) for f in os.listdir(out) if f.endswith(".srt")), None)
lines = []
if srt:
    txt = open(srt, encoding="utf-8", errors="ignore").read()
    for block in txt.split("\n\n"):
        b = block.strip().splitlines()
        if len(b) >= 3:
            lines.append(f"[{b[1][:8]}] " + " ".join(b[2:]))
else:
    try:
        from faster_whisper import WhisperModel
        segs, _ = WhisperModel("small", device="cpu", compute_type="int8").transcribe(video)
        lines = [f"[{s.start:7.1f}] {s.text.strip()}" for s in segs]
    except Exception as e:
        lines = [f"(no transcript: {e})"]
open(os.path.join(out, "transcript.txt"), "w", encoding="utf-8").write("\n".join(lines))

info = {"duration_s": round(dur, 2), "cuts": len(cuts), "avg_shot_s": round(avg, 2), "frames": len(shots)}
json.dump(info, open(os.path.join(out, "info.json"), "w"), indent=1)
print(json.dumps(info))
