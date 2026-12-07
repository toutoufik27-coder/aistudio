"""AIVZA render-check: render a Three.js page that exposes window.seek(t) to MP4 and check the frames.
usage: python render.py page.html out.mp4 [--fps 30] [--dur SECONDS]
"""
import io, os, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat

page_path, out = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
arg = lambda k, d: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
fps = int(arg("--fps", 30))
out.parent.mkdir(parents=True, exist_ok=True)
problems, sheet = [], []

with sync_playwright() as p:
    flags = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"]
    try:
        b = p.chromium.launch(args=flags)
    except Exception:  # no bundled Chromium: use the installed Edge or Chrome
        b = None
        for ch in ("msedge", "chrome"):
            try:
                b = p.chromium.launch(channel=ch, args=flags); break
            except Exception:
                pass
        if b is None:
            sys.exit("no browser: run  python -m playwright install chromium")
    pg = b.new_page(viewport={"width": 1080, "height": 1920})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(page_path.as_uri() + "?render")
    try:
        pg.wait_for_function("window.READY===true", timeout=60000)
    except Exception:
        sys.exit("page never became READY. JS errors:\n" + "\n".join(errs[:5]))
    if errs:
        sys.exit("JavaScript errors:\n" + "\n".join(errs[:5]))
    dur = arg("--dur", pg.evaluate("window.DURATION||10"))
    n = int(dur * fps)
    ff = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "image2pipe", "-c:v", "png", "-r", str(fps), "-i", "-",
                           "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", str(out)], stdin=subprocess.PIPE)
    prev, still = None, 0
    for i in range(n):
        t = i / fps
        pg.evaluate("t=>window.seek(t)", t)
        png = pg.screenshot(type="png")
        ff.stdin.write(png)
        im = Image.open(io.BytesIO(png)).convert("RGB").resize((270, 480))
        lum = ImageStat.Stat(im.convert("L"))
        if lum.mean[0] < 6 or lum.stddev[0] < 2:
            problems.append(f"{t:5.2f}s blank/black frame")
        if prev is not None and not ImageChops.difference(im, prev).getbbox():
            still += 1
            if still == fps * 2:
                problems.append(f"{t:5.2f}s frozen for 2 s")
        else:
            still = 0
        prev = im
        if i % fps == 0:
            sheet.append((t, im))
    ff.stdin.close(); ff.wait(); b.close()

cols = 5
S = Image.new("RGB", (cols * 270, ((len(sheet) + cols - 1) // cols) * 480), "black")
for k, (t, im) in enumerate(sheet):
    S.paste(im, ((k % cols) * 270, (k // cols) * 480))
sp = out.with_name(out.stem + "_sheet.jpg"); S.save(sp, quality=85)
print(f"rendered {out} ({n} frames), sheet {sp}")
print("PROBLEMS:\n  " + "\n  ".join(dict.fromkeys(problems)) if problems else "CHECK OK: no blank or frozen frames")
