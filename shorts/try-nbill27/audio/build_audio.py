#!/usr/bin/env python3
# build_audio.py - voice (edge-tts), procedural score + SFX, mix for "Si Penyapu".
# Standard mix (cartoon-3d-short): music +3 dB, SFX -6 dB, voice unchanged.
import json, os, subprocess, sys
import numpy as np

SR = 48000
FPS = 30
TOTAL_F = 1800
DUR = TOTAL_F / FPS           # 60.0 s
N = int(round(DUR * SR))
OUT = os.path.dirname(os.path.abspath(__file__))

VOICE = "en-US-GuyNeural"
RATE = "+14%"
PITCH = "+3Hz"
LINES = [
    (6,    "Nobody plants anything in this city."),
    (84,   "This guy sweeps dust. All day long."),
    (170,  "Then one day, he found something in the dust."),
    (330,  "A seed. The last one in the whole city."),
    (500,  "So he did the one thing this city never does."),
    (672,  "He planted it. Right in a crack. The city laughed."),
    (920,  "Then the sky opened. Rain. All night."),
    (1085, "Next morning, that crack was green."),
    (1295, "Then the street. Then the whole city."),
    (1500, "Turns out one tiny seed beats a whole city."),
    (1682, "One seed. That is all it took."),
]


def sh(cmd):
    return subprocess.run(cmd, shell=True, capture_output=True, text=True)


def dur_of(path):
    r = sh('ffprobe -v error -show_entries format=duration -of csv=p=0 "%s"' % path)
    return float(r.stdout.strip())


def read_wav48(path):
    raw = os.path.join(OUT, "lines", ".tmp.raw")
    sh('ffmpeg -y -loglevel error -i "%s" -ar %d -ac 1 -f s16le "%s"' % (path, SR, raw))
    a = np.fromfile(raw, dtype="<i2").astype(np.float64) / 32768.0
    os.remove(raw)
    return a


print(">> voice lines")
voice = np.zeros(N)
timeline = []
for i, (f0, text) in enumerate(LINES):
    mp3 = os.path.join(OUT, "lines", "L%02d.mp3" % i)
    if not os.path.exists(mp3):
        sh('edge-tts --voice %s --rate=%s --pitch=%s --text "%s" --write-media "%s"' % (VOICE, RATE, PITCH, text, mp3))
    if not os.path.exists(mp3):
        sys.exit("voice line %d failed: %s" % (i, text))
    d = dur_of(mp3)
    a = read_wav48(mp3)
    # trim leading/trailing near-silence (keep 60 ms pad)
    env = np.abs(a)
    thr = max(env.max() * 0.02, 0.002)
    idx = np.where(env > thr)[0]
    if len(idx):
        a = a[max(0, idx[0] - int(0.05 * SR)): min(len(a), idx[-1] + int(0.06 * SR))]
    s = int(round(f0 / FPS * SR))
    e = min(N, s + len(a))
    voice[s:e] += a[: e - s]
    timeline.append({"i": i, "text": text, "start": f0, "end": round((e / SR) * FPS, 1),
                     "dur": round(len(a) / SR, 3)})
    print("   L%02d f%-5d %-62s %5.2fs" % (i, f0, text[:60], len(a) / SR))

json.dump(timeline, open(os.path.join(OUT, "timeline.json"), "w"), indent=1)

# ---- caption chunks (2-3 words, timed by character weight inside each line) ----
GLUE = {"the", "of", "with", "and", "a", "an", "to", "in", "it", "was", "is"}
chunks = []
for t in timeline:
    words = [w for w in t["text"].replace("-", " ").split() if w]
    span = (t["end"] - t["start"]) / FPS
    # split into groups of <=3 words, never ending on a glue word / punctuation break
    groups, cur = [], []
    for w in words:
        cur.append(w)
        tail = w.rstrip(".,;:").lower()
        if len(cur) >= 3 or (len(cur) == 2 and w.endswith((".", ",", ";", ":")) == False and tail not in GLUE and len(cur) == 3):
            groups.append(cur); cur = []
    if cur:
        if groups and len(cur) == 1 and cur[0].rstrip(".,;:").lower() in GLUE:
            groups[-1] += cur
        else:
            groups.append(cur)
    tot = sum(len(g) + sum(len(x) for x in g) for g in groups) or 1
    tt = t["start"] / FPS
    for g in groups:
        weight = (len(g) + sum(len(x) for x in g)) / tot
        d = span * weight
        chunks.append({"text": " ".join(g), "start": round(tt, 3), "end": round(tt + d, 3)})
        tt += d
json.dump(chunks, open(os.path.join(OUT, "captions.json"), "w"), indent=1)
print(">> captions chunks:", len(chunks))

# ---- helpers ----------------------------------------------------------------
rng = np.random.default_rng(7)


def lowpass(x, fc):
    n = max(1, int(SR / (2 * np.pi * fc) * 1.6))
    k = np.exp(-np.arange(n) / (n * 0.45))
    k /= k.sum()
    return np.convolve(x, k)[: len(x)]


def band(x, lo, hi):
    return lowpass(x, hi) - lowpass(x, lo)


def env_ad(n, a, d, sus=0.0):
    a = int(a * SR); d = int(d * SR)
    e = np.zeros(n)
    e[:a] = np.linspace(0, 1, a)**1.6
    tail = n - a
    e[a:] = np.exp(-np.arange(tail) / max(1, d)) * (1 + (sus - 1) * np.linspace(0, 1, tail))
    return e


def tone(f, dur, amp=1.0, harm=(1.0, 0.42, 0.2, 0.1), detune=0.0, ad=(0.02, 0.4)):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for k, h in enumerate(harm, start=1):
        d = detune * (k - 1) * f
        y += h * np.sin(2 * np.pi * (f * k + d) * t)
    y /= sum(harm)
    vib = 1.0 + 0.0016 * np.sin(2 * np.pi * 4.8 * t)
    return amp * y * vib * env_ad(n, ad[0], ad[1])


def pluck(f, dur, amp=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2 * f * t) + 0.22 * np.sin(2 * np.pi * 3 * f * t)
    return amp * y * np.exp(-t / (dur * 0.32)) * np.minimum(1, t * 400)


def place(buf, sig, start_s, gain=1.0):
    s = int(round(start_s * SR))
    off = 0
    if s < 0:
        off = -s
        s = 0
    e = min(len(buf), s + len(sig) - off)
    if e > s:
        buf[s:e] += gain * sig[off: off + (e - s)]


def taps(x, delays, gains):
    y = x.copy()
    for d, g in zip(delays, gains):
        k = int(d * SR)
        y[k:] += g * x[: len(x) - k]
    return y


# ---- music -----------------------------------------------------------------
print(">> music")
mus = np.zeros(N)
f = lambda fr: 440.0 * 2 ** ((fr - 69) / 12.0)      # noqa: E731

# A: grey city (0-20 s) - low drone + slow ticking pulse + sparse minor plucks
place(mus, tone(f(38), 21.0, 0.20, (1, 0.3, 0.12), ad=(3.5, 12.0)), 0.2)
place(mus, tone(f(45), 21.0, 0.12, (1, 0.25), detune=0.4, ad=(4.5, 12.0)), 0.2)
for i in range(38):
    fr = 57 if i % 4 else 50
    place(mus, tone(f(fr), 0.9, 0.030, (1, 0.2), ad=(0.012, 0.5)), 1.0 + i * 0.5)
for k, fr in enumerate([62, 65, 69, 65, 62, 60]):
    st = 2.6 + k * 2.9
    place(mus, pluck(f(fr), 1.6, 0.10), st)
    place(mus, pluck(f(fr), 1.4, 0.045), st + 0.42)

# B+C: dusk, night, rain (25-31 s)
place(mus, tone(f(36), 6.5, 0.22, (1, 0.35, 0.14), ad=(2.4, 4.0)), 24.8)
place(mus, band(rng.normal(0, 1, int(5.0 * SR)), 300, 2600), 25.0, 0.045)
place(mus, tone(f(43), 6.6, 0.18, (1, 0.3), detune=0.5, ad=(3.0, 4.0)), 28.2)
place(mus, band(rng.normal(0, 1, int(6.2 * SR)), 700, 6000), 28.4, 0.070)

# D: dawn (30.2-36.4 s) - bright open-fifth swell
place(mus, tone(f(50), 6.6, 0.24, (1, 0.3, 0.16, 0.08), ad=(3.2, 5.0)), 30.2)
place(mus, tone(f(57), 6.6, 0.20, (1, 0.3, 0.14), ad=(3.6, 5.0)), 30.2)
place(mus, tone(f(62), 6.0, 0.16, (1, 0.25), ad=(4.0, 5.0)), 31.4)

# E: growth / green (36-45 s) - warm major pad, gentle pulse, rising plucks
for (st, fr, a) in [(36.0, 50, 0.20), (36.0, 57, 0.17), (36.0, 62, 0.15),
                    (40.0, 54, 0.16), (40.0, 61, 0.14), (43.5, 57, 0.15)]:
    place(mus, tone(f(fr), 9.6, a, (1, 0.32, 0.16, 0.07), detune=0.3, ad=(2.2, 7.0)), st)
for i in range(18):
    place(mus, pluck(f(74 if i % 3 else 69), 1.2, 0.085), 36.4 + i * 0.5)
for i in range(18):
    place(mus, tone(f(38), 1.1, 0.095, (1, 0.25), ad=(0.012, 0.6)), 36.0 + i * 0.5)

# F: celebration / golden (45-55 s) - fuller major chords, higher plucks
for (st, fr, a) in [(45.0, 50, 0.22), (45.0, 57, 0.20), (45.0, 62, 0.19), (45.0, 66, 0.13),
                    (50.0, 52, 0.20), (50.0, 59, 0.18), (50.0, 64, 0.16),
                    (53.0, 57, 0.20), (53.0, 64, 0.18), (53.0, 69, 0.14)]:
    place(mus, tone(f(fr), 6.1, a, (1, 0.34, 0.18, 0.08), detune=0.3, ad=(1.6, 4.5)), st)
for i in range(28):
    place(mus, pluck(f([78, 81, 86, 84][i % 4]), 1.1, 0.075), 45.3 + i * 0.35)
for i in range(20):
    place(mus, tone(f(45), 0.9, 0.075, (1, 0.25), ad=(0.01, 0.5)), 45.0 + i * 0.5)

# G: resolve (55-60 s) - warm D chord, fades on the last frame
for fr, a in [(50, 0.24), (57, 0.22), (62, 0.20), (66, 0.16)]:
    place(mus, tone(f(fr), 5.6, a, (1, 0.3, 0.15, 0.06), ad=(1.2, 3.4)), 54.6)
place(mus, tone(f(38), 5.6, 0.18, (1, 0.3), ad=(0.7, 3.6)), 54.7)
mus = lowpass(mus, 9000)
mus = taps(mus, [0.055, 0.11, 0.17, 0.24], [0.25, 0.16, 0.09, 0.05])

# ---- SFX -------------------------------------------------------------------
print(">> sfx")
sfx = np.zeros(N)
shots = []
for line in open(os.path.join("src", "videos", "kartun3d", "story.ts")):
    l = line.strip()
    if l.startswith("[") and l.count(",") >= 13:
        try:
            shots.append(int(float(l.strip("[]").split(",")[0])))
        except ValueError:
            pass
cuts = sorted(set(shots))
print("   cuts:", len(cuts))
for c in cuts:
    n = int(0.26 * SR)
    x = rng.normal(0, 1, n)
    y = (lowpass(x, 900) - lowpass(x, 180)) * np.hanning(n)
    place(sfx, y, (c - 6) / FPS, 0.55 if c else 0.3)

for fr, amp in [(546, 0.9), (610, 0.8), (625, 0.7), (641, 0.75), (656, 0.7), (1372, 0.6), (1428, 1.0)]:
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * 58 * t) * np.exp(-t / 0.16) + 0.4 * np.sin(2 * np.pi * 92 * t) * np.exp(-t / 0.09)
    place(sfx, y, fr / FPS, amp)

for fr, fr1, amp in [(177, 1480, 0.5), (352, 1760, 0.6), (861, 1320, 0.75),
                     (1091, 1560, 0.5), (1216, 1980, 0.4), (1746, 880, 0.6)]:
    for k, mul in enumerate([1.0, 1.5, 2.0]):
        place(sfx, tone(fr1 * mul, 1.0, 0.16 * amp / (k + 1), (1, 0.15), ad=(0.004, 0.5)), fr / FPS + k * 0.012)

n = int(6.6 * SR)
place(sfx, band(rng.normal(0, 1, n), 1200, 9000) * np.minimum(1, np.arange(n) / (0.4 * SR)), 801 / FPS, 0.22)
n = int(2.4 * SR); t = np.arange(n) / SR
place(sfx, (np.sin(2 * np.pi * 42 * t) * np.exp(-t / 0.9) + 0.3 * lowpass(rng.normal(0, 1, n), 400) * np.exp(-t / 0.7)),
      801 / FPS - 0.1, 0.5)
for fr in [1216, 1230, 1466, 1480, 1494]:
    for k in range(4):
        n = int(0.09 * SR); t = np.arange(n) / SR
        nm = (2400 + k * 350) + 900 * np.sin(2 * np.pi * 12 * t)
        place(sfx, np.sin(2 * np.pi * nm * t) * np.exp(-t / 0.035), fr / FPS + k * 0.11, 0.16)
for i in range(24):
    n = int(0.05 * SR)
    place(sfx, rng.normal(0, 1, n) * np.hanning(n), 1420 / FPS + i * 0.09, 0.05)
sfx = taps(sfx, [0.04, 0.09], [0.18, 0.08])

# ---- mix -------------------------------------------------------------------
print(">> mix")


def peak(x):
    return float(np.max(np.abs(x))) or 1.0


vo = voice / peak(voice) * 10 ** (-3.0 / 20)
mu = mus / peak(mus) * 10 ** (-1.0 / 20) * 10 ** (3.0 / 20)
sx = sfx / peak(sfx) * 10 ** (-1.0 / 20) * 10 ** (-6.0 / 20)
mix = vo + mu + sx
# soft limiter to keep the peaks honest without squash
mx = peak(mix)
if mx > 0.92:
    mix = np.tanh(mix / mx * 1.15) / np.tanh(1.15)
mix = mix / peak(mix) * 10 ** (-1.5 / 20)
print("   bus gain peaks -> voice %.2f  music %.2f  sfx %.2f (pre-limit peak %.3f)" % (peak(vo), peak(mu), peak(sx), mx))

def wav(path, x, stereo=True):
    x = np.clip(x, -1, 1)
    if stereo:
        x = np.stack([x, x], axis=1).reshape(-1)
    d = (x * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", str(2 if stereo else 1),
                    "-i", "pipe:0", "-c:a", "pcm_s16le", path], input=d, check=True)


wav(os.path.join(OUT, "mix.wav"), mix)
sh('ffmpeg -y -loglevel error -i "%s" -c:a libmp3lame -b:a 192k "%s"' % (os.path.join(OUT, "mix.wav"), os.path.join(OUT, "mix.mp3")))
for nm, bus in (("stem_voice", vo), ("stem_music", mu), ("stem_sfx", sx)):
    wav(os.path.join(OUT, nm + ".wav"), bus)
    sh('ffmpeg -y -loglevel error -i "%s" -c:a libmp3lame -b:a 192k "%s"' % (os.path.join(OUT, nm + ".wav"), os.path.join(OUT, nm + ".mp3")))
print(">> wrote mix.wav / mix.mp3")
print(sh('ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,sample_rate,channels -of default=nw=1 "%s"' % os.path.join(OUT, "mix.mp3")).stdout)
