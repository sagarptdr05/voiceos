"""Synthesizes an original 180 s ambient-electronic music bed plus UI sound effects (no samples, no downloads)."""
import os
import wave

import numpy as np

SR = 48000
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "audio")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def write(name, x):
    x = np.asarray(x, dtype=np.float64)
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    peak = np.max(np.abs(x)) or 1.0
    x = x / peak * 0.89
    data = (x * 32767).astype(np.int16)
    with wave.open(os.path.join(OUT, name), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print("wrote", name, f"{len(x) / SR:.1f}s")


def onepole_lp(x, cutoff):
    """Simple one-pole low-pass; cutoff may be scalar or per-sample array."""
    cutoff = np.broadcast_to(np.asarray(cutoff, dtype=np.float64), x.shape)
    a = 1.0 - np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


# ---------------------------------------------------------------- music
BPM = 96
BEAT = 60 / BPM
BAR = BEAT * 4
DUR = 180.0
N = int(DUR * SR)
t = np.arange(N) / SR
L = np.zeros(N)
R = np.zeros(N)

# A minor: Am – F – C – G  (root notes in octave 3/4)
CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
bars = int(np.ceil(DUR / BAR))

# Section intensity envelope (0..1) by time
def intensity(sec):
    if sec < 11:
        return 0.0
    if sec < 24:
        return 0.35
    if sec < 160:
        return 1.0
    if sec < 173:
        return 0.45
    return 0.0

# Pads: detuned saw-ish stacks per bar with crossfades
for b in range(bars):
    start = b * BAR
    s0 = int(start * SR)
    seg = int((BAR + 0.6) * SR)
    s1 = min(N, s0 + seg)
    if s0 >= N:
        break
    tt = np.arange(s1 - s0) / SR
    env = np.minimum(1, tt / 0.6) * np.minimum(1, np.maximum(0, (BAR + 0.6 - tt) / 0.6))
    chord = CHORDS[b % 4]
    padL = np.zeros(s1 - s0)
    padR = np.zeros(s1 - s0)
    for n in chord + [chord[0] + 12]:
        f = midi(n)
        for det, pan in ((-0.12, 0.8), (0.0, 0.5), (0.13, 0.2)):
            ff = f * 2 ** (det / 12)
            ph = rng.random() * 2 * np.pi
            wave_ = (np.sin(2 * np.pi * ff * tt + ph) + 0.35 * np.sin(4 * np.pi * ff * tt + ph) + 0.15 * np.sin(6 * np.pi * ff * tt + ph))
            padL += wave_ * (1 - pan)
            padR += wave_ * pan
    L[s0:s1] += padL * env * 0.05
    R[s0:s1] += padR * env * 0.05

# Slow filter sweep on pads for movement
sweep = 900 + 700 * np.sin(2 * np.pi * t / 32) + 500 * np.array([intensity(s) for s in t[:: SR // 10]]).repeat(SR // 10)[:N]
L = onepole_lp(L, sweep)
R = onepole_lp(R, sweep)

# Sub bass on roots
bass = np.zeros(N)
for b in range(bars):
    for beat in (0, 2.5):
        st = b * BAR + beat * BEAT
        i0 = int(st * SR)
        if i0 >= N:
            continue
        ln = int(BEAT * 1.4 * SR)
        i1 = min(N, i0 + ln)
        tt = np.arange(i1 - i0) / SR
        k = intensity(st)
        f = midi(CHORDS[b % 4][0] - 24)
        bass[i0:i1] += np.sin(2 * np.pi * f * tt) * np.exp(-tt * 2.2) * np.minimum(1, tt / 0.01) * 0.22 * k

# Arpeggio plucks (16ths when full, 8ths otherwise)
arpL = np.zeros(N)
arpR = np.zeros(N)
pattern = [0, 1, 2, 3, 2, 1, 0, 2]
step = BEAT / 2
steps = int(DUR / step)
for s in range(steps):
    st = s * step
    k = intensity(st)
    if k < 0.3:
        continue
    b = int(st // BAR)
    chord = CHORDS[b % 4]
    notes = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 24]
    n = notes[pattern[s % 8]]
    i0 = int(st * SR)
    ln = int(0.45 * SR)
    i1 = min(N, i0 + ln)
    tt = np.arange(i1 - i0) / SR
    f = midi(n)
    pl = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt * 7) * 0.07 * k
    pan = 0.3 if s % 2 else 0.7
    arpL[i0:i1] += pl * (1 - pan)
    arpR[i0:i1] += pl * pan
# ping-pong echo
d = int(step * 1.5 * SR)
for src, dst, g in ((arpL, arpR, 0.35), (arpR, arpL, 0.35)):
    dst[d:] += src[:-d] * g

# Drums: soft kick on 1 & 3, hats on offbeats (only at full intensity)
kick = np.zeros(N)
hat = np.zeros(N)
for b in range(bars):
    for beat in range(4):
        st = b * BAR + beat * BEAT
        k = intensity(st)
        if k < 0.9:
            continue
        i0 = int(st * SR)
        if beat in (0, 2):
            ln = int(0.35 * SR)
            i1 = min(N, i0 + ln)
            tt = np.arange(i1 - i0) / SR
            fsweep = 45 + 90 * np.exp(-tt * 30)
            kick[i0:i1] += np.sin(2 * np.pi * np.cumsum(fsweep) / SR) * np.exp(-tt * 9) * 0.45
        ho = int((st + BEAT / 2) * SR)
        ln = int(0.06 * SR)
        h1 = min(N, ho + ln)
        if ho < N:
            nz = rng.standard_normal(h1 - ho)
            nz = nz - onepole_lp(nz, 6000)
            hat[ho:h1] += nz * np.exp(-np.arange(h1 - ho) / SR * 60) * 0.05

mixL = L + bass + arpL + kick + hat * 0.9
mixR = R + bass + arpR + kick + hat * 1.1

# Master fade in/out
fade = np.minimum(1, t / 3.0) * np.minimum(1, np.maximum(0, (DUR - t) / 4.0))
mix = np.stack([mixL * fade, mixR * fade], axis=1)
mix = np.tanh(mix * 1.6) / np.tanh(1.6)  # gentle saturation / glue
write("music.wav", mix)

# ---------------------------------------------------------------- sfx
def whoosh(dur=0.9, up=True):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    nz = rng.standard_normal(n)
    prog = tt / dur
    cut = (300 + 6000 * (prog if up else 1 - prog) ** 2)
    y = onepole_lp(nz, cut) - onepole_lp(nz, cut * 0.25)
    env = np.sin(np.pi * prog) ** 1.5
    return y * env


write("whoosh.wav", whoosh())

n = int(0.12 * SR)
tt = np.arange(n) / SR
write("pop.wav", np.sin(2 * np.pi * (900 + 600 * np.exp(-tt * 40)) * tt) * np.exp(-tt * 35))

n = int(0.05 * SR)
tt = np.arange(n) / SR
click = rng.standard_normal(n) * np.exp(-tt * 180) + np.sin(2 * np.pi * 2400 * tt) * np.exp(-tt * 120) * 0.6
write("click.wav", click)

# Shimmer chime for logo reveal / success
n = int(2.4 * SR)
tt = np.arange(n) / SR
ch = sum(np.sin(2 * np.pi * midi(m) * tt) * np.exp(-tt * (1.4 + i * 0.4)) for i, m in enumerate([81, 84, 88, 93]))
write("chime.wav", ch)

# Riser (2 s)
n = int(2.0 * SR)
tt = np.arange(n) / SR
nz = rng.standard_normal(n)
ris = onepole_lp(nz, 200 + 7000 * (tt / 2.0) ** 2) * (tt / 2.0) ** 2
ris += np.sin(2 * np.pi * np.cumsum(200 + 800 * (tt / 2) ** 2) / SR) * 0.15 * (tt / 2)
write("riser.wav", ris)
